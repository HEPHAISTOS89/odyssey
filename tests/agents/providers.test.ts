import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ANTHROPIC_VERSION,
  checkBridge,
  createAnthropicProvider,
  createBridgeProvider,
  createMockToolbox,
  createOpenAICompatibleProvider,
  FINAL_TOOL,
  ProviderError,
  ROLES,
  runAgent,
  TOOL_SPECS,
  type AgentMessage,
  type ProviderRequest,
} from '../../src/agents/index.ts'
import { echoContent } from '../../src/agents/providers/anthropic.ts'
import { sse, stubServer } from './fakes.ts'

const KEY = 'sk-ant-api03-test-0123456789abcdefABCDEF'
const OKEY = 'sk-test-openai-compat-0123456789abcdef'

const request = (messages: AgentMessage[], extra: Partial<ProviderRequest> = {}): ProviderRequest => ({
  agent: 'housing-scout',
  system: 'You are a test.',
  messages,
  tools: [TOOL_SPECS.search_listings, { name: FINAL_TOOL, description: 'finish', schema: { type: 'object', properties: { summary: { type: 'string' } } } }],
  ...extra,
})

const toolUseStream = (id: string, name: string, json: string[], stop = 'tool_use') => [
  { type: 'message_start', message: { id: 'msg_1', model: 'claude-opus-5-5', usage: { input_tokens: 100, cache_read_input_tokens: 50, output_tokens: 1 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig-abc' } },
  { type: 'content_block_stop', index: 0 },
  { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Checking ' } },
  { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'listings.' } },
  { type: 'content_block_stop', index: 1 },
  { type: 'content_block_start', index: 2, content_block: { type: 'tool_use', id, name, input: {} } },
  ...json.map((partial_json) => ({ type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json } })),
  { type: 'content_block_stop', index: 2 },
  { type: 'ping' },
  { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 40 } },
  { type: 'message_stop' },
]

test('Anthropic provider: request shape, SSE parsing, thinking preserved for replay (stub server)', async () => {
  const stub = await stubServer((_req, res, i) => {
    if (i === 0) return sse(res, toolUseStream('toolu_01', 'search_listings', ['{"ci', 'ty": "sea', 'ttle", "limit"', ': 3}']))
    sse(res, [
      { type: 'message_start', message: { model: 'claude-opus-5-5', usage: { input_tokens: 300 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Done.' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 3 } },
      { type: 'message_stop' },
    ])
  })
  try {
    const provider = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, browser: true, retries: 0 })
    assert.equal(provider.info.toolMode, 'native')
    const deltas: string[] = []
    const first = await provider.complete(request([{ role: 'user', text: 'Find homes' }], { onDelta: (d) => deltas.push(d.type === 'text' ? d.text : d.type) }))
    const sent = stub.seen[0]
    assert.equal(sent.method, 'POST')
    assert.equal(sent.url, '/v1/messages')
    assert.equal(sent.headers['x-api-key'], KEY)
    assert.equal(sent.headers['anthropic-version'], ANTHROPIC_VERSION)
    assert.equal(ANTHROPIC_VERSION, '2026-10-21')
    assert.equal(sent.headers['anthropic-beta'], 'server-side-fallback-2026-07-01')
    assert.equal(sent.headers['anthropic-dangerous-direct-browser-access'], 'true')
    assert.match(String(sent.headers['content-type']), /application\/json/)
    const body = JSON.parse(sent.body)
    assert.equal(body.model, 'claude-opus-5-5')
    assert.equal(body.max_tokens, 64000)
    assert.equal(body.stream, true)
    assert.equal(body.system, 'You are a test.')
    assert.deepEqual(body.messages, [{ role: 'user', content: 'Find homes' }])
    assert.deepEqual(body.tool_choice, { type: 'auto' })
    assert.deepEqual(body.output_config, { effort: 'medium' })
    assert.deepEqual(body.cache_control, { type: 'ephemeral' })
    assert.equal(body.fallbacks, 'default')
    assert.equal(body.tools[0].name, 'search_listings')
    assert.deepEqual(body.tools[0].input_schema, TOOL_SPECS.search_listings.schema)
    assert.equal(body.tools[0].eager_input_streaming, true)
    for (const banned of ['temperature', 'top_p', 'top_k', 'thinking']) assert.equal(banned in body, false, banned)

    assert.equal(first.stop, 'tool')
    assert.equal(first.text, 'Checking listings.')
    assert.deepEqual(first.calls, [{ id: 'toolu_01', name: 'search_listings', args: { city: 'seattle', limit: 3 } }])
    assert.deepEqual(first.usage, { inputTokens: 150, outputTokens: 40, cacheReadTokens: 50 })
    assert.deepEqual(deltas, ['thinking', 'Checking ', 'listings.', 'call'])
    const native = first.native!.content as Record<string, unknown>[]
    assert.deepEqual(native[0], { type: 'thinking', thinking: '', signature: 'sig-abc' })
    assert.deepEqual(native[2], { type: 'tool_use', id: 'toolu_01', name: 'search_listings', input: { city: 'seattle', limit: 3 } })

    await provider.complete(
      request([
        { role: 'user', text: 'Find homes' },
        { role: 'assistant', text: first.text, calls: first.calls, native: first.native },
        {
          role: 'tool',
          results: [{ callId: 'toolu_01', name: 'search_listings', ok: false, content: '{"error":"x"}' }],
          note: 'one more thing',
        },
      ]),
    )
    const replay = JSON.parse(stub.seen[1].body).messages
    assert.deepEqual(replay[1], { role: 'assistant', content: native })
    assert.deepEqual(replay[2], {
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 'toolu_01', content: '{"error":"x"}', is_error: true },
        { type: 'text', text: 'one more thing' },
      ],
    })
  } finally {
    await stub.close()
  }
})

test('Anthropic provider drives a full agent run against the stub', async () => {
  const stub = await stubServer((req, res, i) => {
    if (i === 0) return sse(res, toolUseStream('toolu_a', 'get_context', ['{}']))
    const body = JSON.parse(req.body)
    const result = body.messages.at(-1).content[0]
    assert.equal(result.type, 'tool_result')
    const persona = JSON.parse(result.content).persona.label
    sse(res, toolUseStream('toolu_b', FINAL_TOOL, [JSON.stringify({ summary: `Hello ${persona}`, chapters: [{ title: 'Hi', text: 'Short.' }] })]))
  })
  try {
    const provider = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, retries: 0, browser: false })
    const r = await runAgent({ role: ROLES.narrator, request: 'Who am I?', provider, toolbox: createMockToolbox() })
    assert.equal(r.status, 'done', r.error)
    assert.equal(r.answer?.text, 'Hello F-1 international summer intern')
    assert.equal(stub.seen[0].headers['anthropic-dangerous-direct-browser-access'], undefined)
    assert.deepEqual(r.usage, { inputTokens: 300, outputTokens: 80, cacheReadTokens: 100 })
  } finally {
    await stub.close()
  }
})

test('Anthropic provider: non-streaming mode, refusal, truncated and unreadable tool input', async () => {
  const stub = await stubServer((_req, res, i) => {
    const json = (body: unknown) => (res.writeHead(200, { 'content-type': 'application/json' }), res.end(JSON.stringify(body)))
    if (i === 0)
      return json({
        model: 'claude-opus-5-5',
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'toolu_x', name: 'search_listings', input: { city: 'nyc' } }],
        usage: { input_tokens: 12, output_tokens: 7 },
      })
    if (i === 1) return json({ model: 'claude-opus-5-5', stop_reason: 'refusal', content: [{ type: 'text', text: 'No.' }], usage: {} })
    if (i === 2) return sse(res, toolUseStream('toolu_t', 'search_listings', ['{"city": "nyc", "li'], 'max_tokens'))
    sse(res, toolUseStream('toolu_j', 'search_listings', ['{"city": nyc}']))
  })
  try {
    const plain = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, stream: false, retries: 0, model: 'claude-haiku-5-5' })
    const r1 = await plain.complete(request([{ role: 'user', text: 'x' }]))
    const body = JSON.parse(stub.seen[0].body)
    assert.equal('stream' in body, false)
    assert.equal('eager_input_streaming' in body.tools[0], false)
    assert.equal(body.max_tokens, 16000)
    assert.equal('fallbacks' in body, false, 'no fallback for models that do not accept it')
    assert.equal(stub.seen[0].headers['anthropic-beta'], undefined)
    assert.deepEqual(r1.calls, [{ id: 'toolu_x', name: 'search_listings', args: { city: 'nyc' } }])
    const r2 = await plain.complete(request([{ role: 'user', text: 'x' }]))
    assert.equal(r2.stop, 'refusal')
    assert.deepEqual(r2.calls, [])

    const streaming = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, retries: 0 })
    const r3 = await streaming.complete(request([{ role: 'user', text: 'x' }]))
    assert.equal(r3.stop, 'length')
    assert.match(r3.calls[0].problem!, /max_tokens/)
    const r4 = await streaming.complete(request([{ role: 'user', text: 'x' }]))
    assert.match(r4.calls[0].problem!, /INVALID_JSON/)
    assert.deepEqual((r4.native!.content as Record<string, unknown>[])[2].input, {})
  } finally {
    await stub.close()
  }
})

test('Anthropic provider: retries transient errors, maps API errors, fails on a stream error event', async () => {
  const stub = await stubServer((_req, res, i) => {
    if (i === 0) {
      res.writeHead(529, { 'content-type': 'application/json', 'retry-after': '0' })
      return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }))
    }
    if (i === 1) return sse(res, toolUseStream('toolu_r', 'search_listings', ['{"city":"nyc"}']))
    if (i === 2) {
      res.writeHead(400, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'max_tokens: too large' } }))
    }
    sse(res, [{ type: 'message_start', message: { usage: {} } }, { type: 'error', error: { type: 'api_error', message: 'boom' } }])
  })
  try {
    const provider = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, retries: 1 })
    const ok = await provider.complete(request([{ role: 'user', text: 'x' }]))
    assert.equal(ok.calls[0].name, 'search_listings')
    assert.equal(stub.seen.length, 2)
    await assert.rejects(provider.complete(request([{ role: 'user', text: 'x' }])), (err: unknown) => {
      assert.ok(err instanceof ProviderError)
      assert.equal(err.status, 400)
      assert.equal(err.code, 'invalid_request_error')
      assert.match(err.message, /max_tokens: too large/)
      return true
    })
    await assert.rejects(provider.complete(request([{ role: 'user', text: 'x' }])), /stream api_error: boom/)
  } finally {
    await stub.close()
  }
})

test('after a mid-output fallback only text and the boundary are echoed before it', () => {
  const content = [
    { type: 'thinking', thinking: '', signature: 'a' },
    { type: 'text', text: 'partial ' },
    { type: 'tool_use', id: 't0', name: 'x', input: {} },
    { type: 'fallback', from: { model: 'claude-opus-5-5' }, to: { model: 'claude-opus-4-8' } },
    { type: 'thinking', thinking: '', signature: 'b' },
    { type: 'tool_use', id: 't1', name: 'y', input: {} },
  ]
  assert.deepEqual(echoContent(content).map((b) => b.type), ['text', 'fallback', 'thinking', 'tool_use'])
  assert.deepEqual(echoContent(content.slice(0, 3)), content.slice(0, 3))
})

test('OpenAI-compatible provider: request shape, streamed tool-call deltas, replay (stub server)', async () => {
  const stub = await stubServer((_req, res, i) => {
    if (i === 0)
      return sse(
        res,
        [
          { model: 'gpt-test', choices: [{ index: 0, delta: { role: 'assistant', content: 'Looking' } }] },
          { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name: 'search_listings', arguments: '' } }] } }] },
          { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: '{"city":' } }] } }] },
          { choices: [{ index: 0, delta: { tool_calls: [{ index: 1, id: 'call_b', type: 'function', function: { name: 'get_context', arguments: '{}' } }] } }] },
          { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: '"dallas"}' } }] } }] },
          { choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] },
          { choices: [], usage: { prompt_tokens: 80, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 64 } } },
          '[DONE]',
        ],
        false,
      )
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ model: 'gpt-test', choices: [{ message: { role: 'assistant', content: 'All done.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 2 } }))
  })
  try {
    const provider = createOpenAICompatibleProvider({ apiKey: OKEY, baseUrl: `${stub.url}/v1`, model: 'gpt-test', retries: 0, headers: { authorization: 'nope', 'x-gateway': 'g1' } })
    const r = await provider.complete(request([{ role: 'user', text: 'Find homes' }]))
    const sent = stub.seen[0]
    assert.equal(sent.url, '/v1/chat/completions')
    assert.equal(sent.headers.authorization, `Bearer ${OKEY}`)
    assert.equal(sent.headers['x-gateway'], 'g1')
    const body = JSON.parse(sent.body)
    assert.equal(body.model, 'gpt-test')
    assert.deepEqual(body.messages, [
      { role: 'system', content: 'You are a test.' },
      { role: 'user', content: 'Find homes' },
    ])
    assert.deepEqual(body.tools[0], {
      type: 'function',
      function: { name: 'search_listings', description: TOOL_SPECS.search_listings.description, parameters: TOOL_SPECS.search_listings.schema },
    })
    assert.equal(body.tool_choice, 'auto')
    assert.equal(body.stream, true)
    assert.deepEqual(body.stream_options, { include_usage: true })
    assert.equal(body.max_tokens, 8192)
    assert.equal(r.stop, 'tool')
    assert.equal(r.text, 'Looking')
    assert.deepEqual(r.calls, [
      { id: 'call_a', name: 'search_listings', args: { city: 'dallas' } },
      { id: 'call_b', name: 'get_context', args: {} },
    ])
    assert.deepEqual(r.usage, { inputTokens: 80, outputTokens: 20, cacheReadTokens: 64 })

    const plain = createOpenAICompatibleProvider({ apiKey: OKEY, baseUrl: `${stub.url}/v1`, model: 'gpt-test', stream: false, retries: 0 })
    const r2 = await plain.complete(
      request([
        { role: 'user', text: 'Find homes' },
        { role: 'assistant', text: 'Looking', calls: r.calls },
        {
          role: 'tool',
          results: [
            { callId: 'call_a', name: 'search_listings', ok: true, content: '{"returned":0}' },
            { callId: 'call_b', name: 'get_context', ok: true, content: '{}' },
          ],
        },
      ]),
    )
    assert.equal(r2.stop, 'end')
    assert.equal(r2.text, 'All done.')
    const replay = JSON.parse(stub.seen[1].body)
    assert.equal('stream' in replay, false)
    assert.deepEqual(replay.messages.slice(2), [
      {
        role: 'assistant',
        content: 'Looking',
        tool_calls: [
          { id: 'call_a', type: 'function', function: { name: 'search_listings', arguments: '{"city":"dallas"}' } },
          { id: 'call_b', type: 'function', function: { name: 'get_context', arguments: '{}' } },
        ],
      },
      { role: 'tool', tool_call_id: 'call_a', content: '{"returned":0}' },
      { role: 'tool', tool_call_id: 'call_b', content: '{}' },
    ])
    const official = createOpenAICompatibleProvider({ apiKey: OKEY, baseUrl: 'https://api.openai.com/v1', model: 'm', fetch: async (_u, init) => {
      const b = JSON.parse(String(init.body))
      assert.equal(b.max_completion_tokens, 8192)
      assert.equal('max_tokens' in b, false)
      return new Response(JSON.stringify({ choices: [{ message: { content: 'x' }, finish_reason: 'stop' }] }))
    }, stream: false })
    await official.complete(request([{ role: 'user', text: 'x' }]))
  } finally {
    await stub.close()
  }
})

test('Claude Code bridge provider: JSON protocol over the bridge endpoint (stub server)', async () => {
  const replies = [
    'Sure — here you go:\n```json\n{"action":"call","calls":[{"name":"search_listings","arguments":{"city":"seattle"}}]}\n```',
    'I am not sure what to do.',
    '{"action":"final","answer":{"summary":"Done."}}',
  ]
  const stub = await stubServer((req, res, i) => {
    if (req.url.endsWith('/health')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ ok: true, bridge: 'claude-code', cli: { present: true, version: '2.1.307' }, limits: {}, queue: {} }))
    }
    res.writeHead(i === 4 ? 502 : 200, { 'content-type': 'application/json' })
    if (i === 4) return res.end(JSON.stringify({ ok: false, error: { code: 'cli_error', message: 'Not logged in' } }))
    res.end(JSON.stringify({ ok: true, text: replies[i - 1], model: 'claude-haiku-5-5', usage: { inputTokens: 900, outputTokens: 30 }, costUsd: 0.0002, durationMs: 1200 }))
  })
  try {
    const health = await checkBridge({ endpoint: `${stub.url}/api/agents` })
    assert.equal(health?.cli.version, '2.1.307')
    assert.equal(stub.seen[0].headers['x-reach-bridge'], '1')
    const provider = createBridgeProvider({ endpoint: `${stub.url}/api/agents`, model: 'claude-haiku-5-5', effort: 'low' })
    assert.equal(provider.info.toolMode, 'json-protocol')
    const r1 = await provider.complete(request([{ role: 'user', text: 'Find homes' }]))
    const sent = stub.seen[1]
    assert.equal(sent.url, '/api/agents/complete')
    assert.equal(sent.headers['x-reach-bridge'], '1')
    const body = JSON.parse(sent.body)
    assert.deepEqual(Object.keys(body).sort(), ['effort', 'model', 'prompt', 'system'])
    assert.match(body.system, /^You are a test\.\n\nACTION PROTOCOL/)
    assert.match(body.prompt, /^## Request\nFind homes/)
    assert.deepEqual(r1.calls, [{ id: 'b1_0', name: 'search_listings', args: { city: 'seattle' } }])
    assert.deepEqual(r1.usage, { inputTokens: 900, outputTokens: 30, costUsd: 0.0002 })
    const r2 = await provider.complete(request([{ role: 'user', text: 'Find homes' }]))
    assert.equal(r2.stop, 'malformed')
    assert.equal(r2.problem, 'no JSON object found')
    const r3 = await provider.complete(request([{ role: 'user', text: 'Find homes' }]))
    assert.deepEqual(r3.calls, [{ id: 'b1_0', name: FINAL_TOOL, args: { summary: 'Done.' } }])
    await assert.rejects(provider.complete(request([{ role: 'user', text: 'x' }])), /cli_error: Not logged in/)
    assert.equal(await checkBridge({ endpoint: 'http://127.0.0.1:9/api/agents', timeoutMs: 500 }), null)
  } finally {
    await stub.close()
  }
})
