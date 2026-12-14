import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createAnthropicProvider,
  createOpenAICompatibleProvider,
  createToolbox,
  FINAL_TOOL,
  ROLES,
  runAgent,
  TOOL_SPECS,
  type ProviderRequest,
} from '../../src/agents/index.ts'
import { parseIntent } from '../../src/agents/planner.ts'
import { parseAction } from '../../src/agents/protocol.ts'
import { call, scripted, sse, stubServer } from './fakes.ts'

// Regression tests from the wave 4 bug hunt: each failed before its fix.

const request: ProviderRequest = {
  agent: 'housing-scout',
  system: 'You are a test.',
  messages: [{ role: 'user', text: 'Find homes' }],
  tools: [TOOL_SPECS.get_context, { name: FINAL_TOOL, description: 'finish', schema: { type: 'object' } }],
}
// A stream index is untrusted wire data. As a sparse-array subscript, 2^28 made filter() walk 268 million holes
// (seconds; 4294967294 took minutes and froze the page), and -1 or 0.5 dropped the call without a word.
const HOSTILE = [-1, 0.5, 3, 2 ** 28]

test('OpenAI-compatible stream: tool-call indices from the wire never drop a call or stall the page', async () => {
  const stub = await stubServer((_req, res) =>
    sse(
      res,
      [
        ...HOSTILE.map((index, k) => ({
          choices: [{ index: 0, delta: { tool_calls: [{ index, id: `call_${k}`, type: 'function', function: { name: 'get_context', arguments: '{}' } }] } }],
        })),
        { choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] },
        '[DONE]',
      ],
      false,
    ),
  )
  try {
    const provider = createOpenAICompatibleProvider({ apiKey: 'sk-test-0123456789abcdef', baseUrl: `${stub.url}/v1`, model: 'm', retries: 0 })
    const t0 = performance.now()
    const r = await provider.complete(request)
    assert.ok(performance.now() - t0 < 1000, 'parsing is not proportional to the largest index')
    assert.deepEqual(
      r.calls.map((c) => c.id),
      ['call_0', 'call_1', 'call_2', 'call_3'],
    )
    assert.equal(r.stop, 'tool')
  } finally {
    await stub.close()
  }
})

test('Anthropic stream: content-block indices from the wire never drop a block or stall the page', async () => {
  const stub = await stubServer((_req, res) =>
    sse(res, [
      { type: 'message_start', message: { model: 'claude-test', usage: { input_tokens: 1, output_tokens: 1 } } },
      ...HOSTILE.flatMap((index, k) => [
        { type: 'content_block_start', index, content_block: { type: 'tool_use', id: `toolu_${k}`, name: 'get_context', input: {} } },
        { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: '{}' } },
        { type: 'content_block_stop', index },
      ]),
      { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 9 } },
      { type: 'message_stop' },
    ]),
  )
  try {
    const provider = createAnthropicProvider({ apiKey: 'sk-ant-api03-test-0123456789abcdef', baseUrl: stub.url, retries: 0 })
    const t0 = performance.now()
    const r = await provider.complete(request)
    assert.ok(performance.now() - t0 < 1000, 'parsing is not proportional to the largest index')
    assert.deepEqual(
      r.calls.map((c) => c.id),
      ['toolu_0', 'toolu_1', 'toolu_2', 'toolu_3'],
    )
  } finally {
    await stub.close()
  }
})

test('the time budget and abort reach between the tool calls of one step, even when tools compute synchronously', async () => {
  // Engine tools compute synchronously. Awaiting them only queued microtasks, so neither the budget timer nor an abort
  // posted by the interface could run until every call of the step had finished: 40 calls of 25 ms ran for 1 s
  // against a 200 ms budget, and Stop did nothing meanwhile.
  const busy = () => {
    let runs = 0
    const toolbox = createToolbox({ id: 'busy', label: 'busy', synthetic: true }, [
      {
        ...TOOL_SPECS.get_context,
        run: () => {
          runs++
          const until = performance.now() + 25
          while (performance.now() < until);
          return { ok: true }
        },
      },
    ])
    return { toolbox, runs: () => runs }
  }
  const many = () => scripted([() => ({ calls: Array.from({ length: 40 }, () => call('get_context')) })])
  const role = ROLES['housing-scout']

  const a = busy()
  let t0 = performance.now()
  const timed = await runAgent({ role, request: 'x', provider: many(), toolbox: a.toolbox, limits: { timeoutMs: 200 } })
  assert.equal(timed.status, 'time-budget')
  assert.ok(performance.now() - t0 < 500, `ran ${Math.round(performance.now() - t0)} ms against a 200 ms budget`)
  assert.ok(a.runs() < 20, `${a.runs()} of 40 calls ran`)

  const b = busy()
  const ctrl = new AbortController()
  setTimeout(() => ctrl.abort(), 100)
  t0 = performance.now()
  const stopped = await runAgent({ role, request: 'x', provider: many(), toolbox: b.toolbox, signal: ctrl.signal })
  assert.equal(stopped.status, 'aborted')
  assert.ok(performance.now() - t0 < 400, `ran ${Math.round(performance.now() - t0)} ms after an abort at 100 ms`)
  assert.ok(b.runs() < 20, `${b.runs()} of 40 calls ran`)
})

test('the local planner reads "$2,000 keeping…" as $2,000, not $2 million', () => {
  // The thousands suffix matched the k of the next word, and the amount swallowed a trailing comma.
  const cases: [string, number][] = [
    ['Find me a home in Seattle under $2,000 keeping my commute under 30 minutes', 200_000],
    ['under $1,500, keep the commute within 25 min', 150_000],
    ['budget $1,800 kitchen included', 180_000],
    ['under $2k please', 200_000],
    ['max $1.9k a month', 190_000],
    ['Rent under $1,500/mo', 150_000],
    ['no more than $2,250.50 per month', 225_050],
  ]
  for (const [text, cents] of cases) assert.equal(parseIntent(text).maxRentCents, cents, text)
})

test('the JSON action parser stays linear on degenerate replies and still finds an action after stray braces', () => {
  // Every unclosed brace started a scan to the end of the reply: 50,000 of them took 10 s, synchronously, in the
  // engine worker that also runs every simulation.
  for (const reply of ['{'.repeat(30_000), '{"a":'.repeat(20_000), 'x{'.repeat(25_000)]) {
    const t0 = performance.now()
    const r = parseAction(reply)
    assert.equal(r.ok, false)
    assert.ok(performance.now() - t0 < 300, `${reply.length} characters took ${Math.round(performance.now() - t0)} ms`)
  }
  const noisy = parseAction('{'.repeat(500) + ' then {"action":"final","answer":{"summary":"done"}}')
  assert.ok(noisy.ok && noisy.action.action === 'final')
})
