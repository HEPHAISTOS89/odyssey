import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FINAL_TOOL, parseAction, protocolInstructions, renderTranscript, TOOL_SPECS, type AgentMessage } from '../../src/agents/index.ts'

const ok = (text: string) => {
  const r = parseAction(text)
  assert.ok(r.ok, `expected a valid action from: ${text}\n${r.ok ? '' : r.error}`)
  return r.action
}
const bad = (text: string) => {
  const r = parseAction(text)
  assert.ok(!r.ok, `expected a parse failure from: ${text}`)
  return r.error
}

test('the JSON action parser accepts the strict form', () => {
  assert.deepEqual(ok('{"action":"call","calls":[{"name":"search_listings","arguments":{"city":"seattle"}}]}'), {
    action: 'call',
    calls: [{ name: 'search_listings', arguments: { city: 'seattle' } }],
  })
  assert.deepEqual(ok('{"action":"final","answer":{"summary":"done"}}'), { action: 'final', answer: { summary: 'done' } })
})

test('the parser survives noisy model output', () => {
  const noisy = [
    'Sure! Here is my action:\n```json\n{"action":"call","calls":[{"name":"get_context","arguments":{}}]}\n```\nLet me know.',
    'Thinking about it... {"action":"call","calls":[{"name":"get_context","arguments":{}}]} That should work.',
    '```\n{"action": "call", "calls": [{"name": "get_context", "arguments": {},},],}\n```',
    '{“action”: “call”, “calls”: [{“name”: “get_context”, “arguments”: {}}]}',
    'I will use {curly} words first. {"action":"call","calls":[{"name":"get_context","arguments":"{}"}]}',
    '﻿  {"action":"call","name":"get_context","arguments":{}}  ',
    '{"tool":"x"} {"action":"call","calls":[{"name":"get_context","args":{}}]}',
  ]
  for (const text of noisy) {
    const action = ok(text)
    assert.equal(action.action, 'call', text)
    assert.deepEqual(action.action === 'call' && action.calls, [{ name: 'get_context', arguments: {} }], text)
  }
})

test('braces and quotes inside strings do not confuse the parser', () => {
  const action = ok('Answer: {"action":"final","answer":{"summary":"Use {braces} and \\"quotes\\" freely } {","n":1}}')
  assert.deepEqual(action, { action: 'final', answer: { summary: 'Use {braces} and "quotes" freely } {', n: 1 } })
})

test('a lone final_answer call and a string answer are read as final', () => {
  assert.deepEqual(ok(`{"action":"call","calls":[{"name":"${FINAL_TOOL}","arguments":{"summary":"s"}}]}`), {
    action: 'final',
    answer: { summary: 's' },
  })
  assert.deepEqual(ok('{"action":"final","answer":"plain words"}'), { action: 'final', answer: { summary: 'plain words' } })
})

test('the parser fails with messages the model can act on', () => {
  assert.equal(bad(''), 'empty reply')
  assert.equal(bad('I would search for listings in Seattle.'), 'no JSON object found')
  assert.match(bad('{"action":"call","calls":[{"name":"get_context","arguments":{'), /incomplete/)
  assert.match(bad('{"action":"dance"}'), /expected \{"action":"call"/)
  assert.match(bad('{"action":"call","calls":[]}'), /non-empty array/)
  assert.match(bad('{"action":"call","calls":[{"name":"x","arguments":[1,2]}]}'), /must be a JSON object/)
  assert.match(bad('{"action":"call","calls":[{"arguments":{}}]}'), /string "name"/)
  assert.match(bad('[1,2,3]'), /no JSON object found|not a valid action/)
})

test('instructions list each tool with its schema and the final answer schema', () => {
  const text = protocolInstructions([
    TOOL_SPECS.search_listings,
    { name: FINAL_TOOL, description: 'finish', schema: { type: 'object', properties: { summary: { type: 'string' } } } },
  ])
  assert.match(text, /ACTION PROTOCOL/)
  assert.match(text, /- search_listings: /)
  assert.ok(text.includes(JSON.stringify(TOOL_SPECS.search_listings.schema)))
  assert.match(text, /FINAL ANSWER "answer" schema: \{"type":"object"/)
  assert.doesNotMatch(text, /- final_answer:/)
})

test('the transcript renders request, actions, results, repairs and the final instruction', () => {
  const messages: AgentMessage[] = [
    { role: 'user', text: 'Find a studio' },
    { role: 'assistant', text: '', calls: [{ id: 'b1_0', name: 'search_listings', args: { city: 'seattle' } }] },
    { role: 'tool', results: [{ callId: 'b1_0', name: 'search_listings', ok: true, content: '{"returned":2}' }], note: 'heads up' },
    { role: 'assistant', text: 'not json at all', calls: [] },
    { role: 'user', text: 'Your last reply could not be used' },
  ]
  const text = renderTranscript(messages, true)
  assert.match(text, /^## Request\nFind a studio/)
  assert.match(text, /## Your action 1\n\{"action":"call","calls":\[\{"name":"search_listings","arguments":\{"city":"seattle"\}\}\]\}/)
  assert.match(text, /## Tool results 1\n- search_listings \[ok\]: \{"returned":2\}/)
  assert.match(text, /## Note\nheads up/)
  assert.match(text, /## Your reply 2 \(not a valid action\)\nnot json at all/)
  assert.match(text, /## Note\nYour last reply could not be used/)
  assert.match(text, /No tool calls are left/)
})
