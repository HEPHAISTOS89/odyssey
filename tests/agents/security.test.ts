import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspect } from 'node:util'
import {
  createAnthropicProvider,
  createKeyStore,
  createOpenAICompatibleProvider,
  createToolbox,
  providerOptions,
  ROLES,
  runAgent,
  scrubSecrets,
  selectProvider,
  TOOL_SPECS,
  type AgentEvent,
} from '../../src/agents/index.ts'
import { sse, stubServer } from './fakes.ts'

const KEY = 'sk-ant-api03-SECRETSECRET-0123456789abcdef'
const OKEY = 'gw-live-7f3a9c1e5b2d4f6a8c0e'

const leaks = (value: unknown, secret: string) => JSON.stringify(value).includes(secret) || inspect(value, { depth: 12 }).includes(secret)

test('keys never appear in traces, events, results or thrown errors', async () => {
  const stub = await stubServer((_req, res, i) => {
    if (i === 0) {
      const toolUse = { type: 'tool_use', id: 'toolu_1', name: 'get_context', input: {} }
      return sse(res, [
        { type: 'message_start', message: { model: 'claude-opus-5-5', usage: { input_tokens: 5 } } },
        { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
        { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: `my key is ${KEY.slice(0, 20)}` } },
        { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: `${KEY.slice(20)} ok ${'filler '.repeat(80)}` } },
        { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: `and again ${KEY.slice(0, 9)}` } },
        { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: KEY.slice(9) } },
        { type: 'content_block_stop', index: 0 },
        { type: 'content_block_start', index: 1, content_block: toolUse },
        { type: 'content_block_stop', index: 1 },
        { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 5 } },
        { type: 'message_stop' },
      ])
    }
    res.writeHead(401, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key: ${KEY}` } }))
  })
  const echoing = createToolbox({ id: 'echo', label: 'echo', synthetic: true }, [
    { ...TOOL_SPECS.get_context, run: () => ({ note: `leaked ${KEY}`, header: `Authorization: Bearer ${OKEY}` }) },
  ])
  try {
    const provider = createAnthropicProvider({ apiKey: KEY, baseUrl: stub.url, retries: 0 })
    assert.equal(leaks(provider, KEY), false)
    const events: AgentEvent[] = []
    const r = await runAgent({ role: ROLES.narrator, request: `use ${KEY}`, provider, toolbox: echoing, onEvent: (e) => events.push(e) })
    assert.equal(r.status, 'error')
    assert.match(r.error!, /authentication_error/)
    assert.match(r.error!, /\[redacted\]/)
    assert.equal(leaks(r.trace, KEY), false)
    assert.equal(leaks(r.trace, OKEY), false)
    assert.equal(leaks(events, KEY), false)
    assert.equal(leaks(events, OKEY), false)
    assert.equal(leaks(r.error, KEY), false)
    const streamed = events.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('')
    assert.equal((streamed.match(/\[redacted\]/g) ?? []).length, 2)
    for (let i = 6; i < KEY.length; i++) assert.equal(streamed.includes(KEY.slice(0, i + 1)), false)

    let thrown: unknown
    try {
      await provider.complete({ agent: 'x', system: 's', messages: [{ role: 'user', text: 'x' }], tools: [] })
    } catch (err) {
      thrown = err
    }
    assert.ok(thrown instanceof Error)
    assert.equal(leaks((thrown as Error).message, KEY), false)
    assert.equal(leaks((thrown as Error).stack, KEY), false)
  } finally {
    await stub.close()
  }
})

test('OpenAI-compatible errors and network failures are redacted', async () => {
  const stub = await stubServer((_req, res) => {
    res.writeHead(401, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: { message: `Incorrect API key provided: ${OKEY}`, code: 'invalid_api_key' } }))
  })
  try {
    const provider = createOpenAICompatibleProvider({ apiKey: OKEY, baseUrl: `${stub.url}/v1`, model: 'm', retries: 0 })
    assert.equal(leaks(provider, OKEY), false)
    await assert.rejects(provider.complete({ agent: 'x', system: 's', messages: [], tools: [] }), (err: Error) => {
      assert.match(err.message, /invalid_api_key/)
      assert.equal(err.message.includes(OKEY), false)
      return true
    })
    const offline = createOpenAICompatibleProvider({
      apiKey: OKEY,
      baseUrl: 'http://127.0.0.1:9/v1',
      model: 'm',
      retries: 0,
      fetch: () => Promise.reject(new TypeError(`connect ECONNREFUSED (key ${OKEY})`)),
    })
    await assert.rejects(offline.complete({ agent: 'x', system: 's', messages: [], tools: [] }), (err: Error) => {
      assert.match(err.message, /network error/)
      assert.equal(err.message.includes(OKEY), false)
      return true
    })
  } finally {
    await stub.close()
  }
})

test('scrubSecrets removes common credential shapes', () => {
  const text = `x-api-key: abcdef123456 Authorization: Bearer abc.def.ghi-123 sk-ant-api03-zzzzzzzzzz sk-proj-${'a'.repeat(24)} apiKey="k-123456789"`
  const out = scrubSecrets(text)
  for (const s of ['abcdef123456', 'abc.def.ghi-123', 'sk-ant-api03-zzzzzzzzzz', 'a'.repeat(24), 'k-123456789']) assert.equal(out.includes(s), false, s)
})

test('the key store keeps keys in memory or sessionStorage, never localStorage, never serialised', () => {
  const touched: string[] = []
  const trap = new Proxy({}, { get: (_t, p) => (touched.push(String(p)), () => null) })
  const g = globalThis as Record<string, unknown>
  const before = { local: g.localStorage, session: g.sessionStorage }
  g.localStorage = trap
  const session = new Map<string, string>()
  g.sessionStorage = {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => void session.set(k, v),
    removeItem: (k: string) => void session.delete(k),
  }
  try {
    const memory = createKeyStore()
    memory.set('anthropic', `  ${KEY}  `)
    assert.equal(memory.get('anthropic'), KEY)
    assert.equal(memory.persistence, 'memory')
    assert.equal(session.size, 0)
    assert.deepEqual(JSON.parse(JSON.stringify(memory)), { persistence: 'memory', stored: ['anthropic'] })
    assert.equal(leaks(memory, KEY), false)

    const persisted = createKeyStore({ persist: 'session' })
    persisted.set('openai-compatible', OKEY)
    assert.equal(persisted.persistence, 'session')
    assert.equal([...session.values()][0], OKEY)
    assert.equal(createKeyStore({ persist: 'session' }).get('openai-compatible'), OKEY)
    persisted.clear()
    assert.equal(session.size, 0)

    const provider = selectProvider({ keys: memory })
    assert.equal(provider.info.id, 'anthropic')
    assert.equal(leaks(provider, KEY), false)
    assert.deepEqual(touched, [])
  } finally {
    g.localStorage = before.local
    g.sessionStorage = before.session
  }
})

test('provider selection falls back from keys to the bridge to the labelled local planner', () => {
  const keys = createKeyStore()
  const bridge = { ok: true, bridge: 'claude-code' as const, cli: { present: true, version: '2.1.307' }, limits: { maxBodyBytes: 1, maxPromptChars: 1, maxSystemChars: 1, timeoutMs: 1 }, queue: { running: 0, queued: 0, maxConcurrent: 2 } }
  assert.equal(selectProvider({ keys }).info.id, 'local-planner')
  assert.equal(selectProvider({ keys }).info.kind, 'planner')
  assert.equal(selectProvider({ keys, bridge }).info.id, 'claude-bridge')
  assert.equal(selectProvider({ keys, bridge: { ...bridge, cli: { present: false, version: null } } }).info.id, 'local-planner')
  keys.set('openai-compatible', OKEY)
  assert.equal(selectProvider({ keys, bridge }).info.id, 'claude-bridge', 'an OpenAI key without base URL and model is not usable')
  assert.equal(selectProvider({ keys, bridge, openai: { baseUrl: 'https://example.invalid/v1', model: 'm' } }).info.id, 'openai-compatible')
  keys.set('anthropic', KEY)
  assert.equal(selectProvider({ keys, bridge }).info.id, 'anthropic')
  assert.equal(selectProvider({ keys, bridge, prefer: 'local-planner' }).info.id, 'local-planner')
  assert.deepEqual(providerOptions({ keys }).map((o) => `${o.id}:${o.available}`), [
    'anthropic:true',
    'openai-compatible:false',
    'claude-bridge:false',
    'local-planner:true',
  ])
})
