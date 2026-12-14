import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, request as httpRequest, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createServer as createViteServer } from 'vite'
import {
  buildArgs,
  createBridgeHandler,
  DEFAULT_ENV_ALLOW,
  FORCED_ENV,
  isLoopbackAddress,
  resolveCommand,
  spawnRunner,
  type BridgeOptions,
  type RunOutcome,
  type RunSpec,
} from '../../server/bridge.ts'
import { createAppServer, startServer } from '../../server/index.ts'
import { reachBridge } from '../../server/vite.ts'

const CLI_OK = JSON.stringify({
  type: 'result',
  subtype: 'success',
  is_error: false,
  result: 'pong',
  duration_ms: 1400,
  total_cost_usd: 0.00012,
  usage: { input_tokens: 2, output_tokens: 4, cache_creation_input_tokens: 588 },
  modelUsage: { 'claude-haiku-5-5': {} },
})

interface Seen extends RunSpec {
  systemText: string | null
}

function stubRunner(reply: (spec: RunSpec) => Partial<RunOutcome> | Promise<Partial<RunOutcome>> = () => ({ code: 0, stdout: CLI_OK })) {
  const seen: Seen[] = []
  const runner = async (spec: RunSpec): Promise<RunOutcome> => {
    const file = spec.args[spec.args.indexOf('--system-prompt-file') + 1]
    seen.push({ ...spec, systemText: spec.args.includes('--system-prompt-file') && existsSync(file) ? readFileSync(file, 'utf8') : null })
    const r = await reply(spec)
    return { code: 0, stdout: '', stderr: '', timedOut: false, missing: false, ...r }
  }
  return { runner, seen }
}

async function serve(options: BridgeOptions) {
  const handler = createBridgeHandler(options)
  const server: Server = createServer((req, res) =>
    handler(req, res, () => {
      res.statusCode = 299
      res.end('next')
    }),
  )
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as AddressInfo).port
  const send = (path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
    new Promise<{ status: number; body: string; headers: Record<string, unknown> }>((resolve, reject) => {
      const req = httpRequest(
        { host: '127.0.0.1', port, path, method: o.method ?? 'POST', headers: { host: `127.0.0.1:${port}`, ...o.headers } },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8'), headers: res.headers }))
        },
      )
      req.on('error', reject)
      if (o.body !== undefined) req.write(o.body)
      req.end()
    })
  const good = { 'content-type': 'application/json', 'x-reach-bridge': '1' }
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    send('/api/agents/complete', { headers: { ...good, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
  return { port, send, post, good, handler, close: () => new Promise<void>((r) => server.close(() => r())) }
}

test('a completion runs the CLI with no tools, a temp cwd, stdin prompt and a system prompt file', async () => {
  const { runner, seen } = stubRunner()
  const s = await serve({ runner })
  try {
    const r = await s.post({ prompt: 'Reply with pong', system: 'Be terse.', model: 'claude-haiku-5-5', effort: 'low' })
    assert.equal(r.status, 200, r.body)
    assert.deepEqual(JSON.parse(r.body), {
      ok: true,
      text: 'pong',
      model: 'claude-haiku-5-5',
      usage: { inputTokens: 590, outputTokens: 4, cacheWriteTokens: 588 },
      costUsd: 0.00012,
      durationMs: JSON.parse(r.body).durationMs,
    })
    assert.equal(r.headers['cache-control'], 'no-store')
    assert.equal(r.headers['access-control-allow-origin'], undefined)
    const spec = seen[0]
    assert.match(spec.command, /(^|\/)claude$/)
    assert.equal(spec.command.includes('node_modules'), false)
    assert.deepEqual(spec.args, buildArgs({ model: 'claude-haiku-5-5', effort: 'low', systemFile: join(spec.cwd, 'system.txt') }))
    for (const flag of ['-p', '--strict-mcp-config', '--safe-mode', '--disable-slash-commands', '--no-session-persistence'])
      assert.ok(spec.args.includes(flag), flag)
    assert.equal(spec.args[spec.args.indexOf('--tools') + 1], '')
    assert.equal(spec.args[spec.args.indexOf('--permission-prompts') + 1], 'none')
    assert.equal(spec.input, 'Reply with pong')
    assert.equal(spec.systemText, 'Be terse.')
    assert.ok(spec.cwd.startsWith(tmpdir()) && spec.cwd.includes('reach-bridge-'))
    assert.equal(existsSync(spec.cwd), false, 'temporary directory removed')
    assert.ok(Object.keys(spec.env).every((k) => DEFAULT_ENV_ALLOW.includes(k) || k in FORCED_ENV), Object.keys(spec.env).join(','))
    assert.equal(spec.env.CLAUDE_CODE_DISABLE_ATTACHMENTS, '1', '@file mentions must not attach local files')
    assert.equal(spec.env.CLAUDE_CODE_DISABLE_FILE_MENTIONS, '1')
    assert.equal('OPENAI_API_KEY' in spec.env, false)
    assert.equal(spec.timeoutMs, 120_000)
  } finally {
    await s.close()
  }
})

test('hostile request content never reaches the argument list or a shell', async () => {
  const { runner, seen } = stubRunner()
  const s = await serve({ runner })
  const prompt = '$(touch /tmp/pwned); `rm -rf ~` && echo "x" | sh; --dangerously-skip-permissions \' ; ls'
  const system = '--tools default --allowedTools Bash $(id)'
  try {
    const r = await s.post({ prompt, system })
    assert.equal(r.status, 200, r.body)
    const spec = seen[0]
    for (const arg of spec.args) {
      assert.equal(arg.includes('$('), false)
      assert.equal(arg.includes('rm -rf'), false)
      assert.equal(arg.includes('allowedTools'), false)
    }
    assert.equal(spec.input, prompt)
    assert.equal(spec.systemText, system)
    assert.equal(spec.args.filter((a) => a === '--tools').length, 1)

    for (const model of ['--dangerously-skip-permissions', 'opus; rm -rf /', 'claude opus', '../claude', 'Opus', '-p', 'a'.repeat(80), 'x$(id)'])
      assert.equal((await s.post({ prompt: 'hi', model })).status, 400, model)
    assert.equal((await s.post({ prompt: 'hi', effort: 'ludicrous' })).status, 400)
    assert.equal((await s.post({ prompt: 'hi', tools: ['Bash'] })).status, 400)
    assert.equal((await s.post({ prompt: 'a\u0000b' })).status, 400)
    assert.equal(seen.length, 1, 'rejected requests never run the CLI')
    assert.throws(() => buildArgs({ model: '--evil', systemFile: '/x' }))
  } finally {
    await s.close()
  }
})

test('cross-origin, rebinding and header-less requests are refused', async () => {
  const { runner, seen } = stubRunner()
  const s = await serve({ runner })
  const body = { prompt: 'hi' }
  try {
    const refused: [string, Record<string, string>][] = [
      ['foreign origin', { origin: 'https://evil.example' }],
      ['other local port', { origin: 'http://127.0.0.1:1' }],
      ['localhost other port', { origin: 'http://localhost:3000' }],
      ['opaque origin', { origin: 'null' }],
      ['cross-site fetch', { 'sec-fetch-site': 'cross-site' }],
      ['same-site fetch', { 'sec-fetch-site': 'same-site' }],
      ['dns rebinding host', { host: 'evil.example' }],
      ['rebinding with loopback-looking host', { host: '127.0.0.1.evil.example' }],
      ['tunnel or proxy', { 'x-forwarded-for': '203.0.113.9' }],
      ['forwarded', { forwarded: 'for=203.0.113.9' }],
      ['via proxy', { via: '1.1 tunnel' }],
    ]
    for (const [why, headers] of refused) {
      const r = await s.post(body, headers)
      assert.equal(r.status, 403, why)
      assert.equal(JSON.parse(r.body).error.code, 'forbidden')
    }
    assert.equal((await s.send('/api/agents/complete', { headers: { 'content-type': 'application/json' }, body: '{"prompt":"x"}' })).status, 403)
    assert.equal((await s.send('/api/agents/health', { method: 'GET' })).status, 403)
    assert.equal((await s.post(body, { origin: `http://127.0.0.1:${s.port}`, 'sec-fetch-site': 'same-origin' })).status, 200)
    assert.equal((await s.post(body, { host: `localhost:${s.port}`, origin: `http://localhost:${s.port}` })).status, 200)
    assert.equal(seen.length, 2)
    const preflight = await s.send('/api/agents/complete', { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } })
    assert.equal(preflight.status, 403)
    assert.equal(preflight.headers['access-control-allow-origin'], undefined)
    assert.equal(isLoopbackAddress('::ffff:127.0.0.1'), true)
    assert.equal(isLoopbackAddress('10.0.0.5'), false)
  } finally {
    await s.close()
  }
})

test('oversized, malformed and wrongly typed requests are rejected before the CLI runs', async () => {
  const { runner, seen } = stubRunner()
  const s = await serve({ runner, maxBodyBytes: 2048, maxPromptChars: 500 })
  try {
    const big = await s.post({ prompt: 'x'.repeat(10_000) })
    assert.equal(big.status, 413)
    assert.equal(JSON.parse(big.body).error.code, 'too_large')
    assert.equal((await s.post({ prompt: 'y'.repeat(600) })).status, 413)
    assert.equal((await s.post({ prompt: 'ok', system: 's'.repeat(41_000) })).status, 413)
    assert.equal((await s.post('{not json')).status, 400)
    assert.equal((await s.post('[1,2]')).status, 400)
    assert.equal((await s.post({ prompt: '   ' })).status, 400)
    assert.equal((await s.post({ prompt: 'hi' }, { 'content-type': 'text/plain' })).status, 415)
    assert.equal((await s.send('/api/agents/complete', { method: 'GET', headers: s.good })).status, 405)
    assert.equal((await s.send('/api/agents/elsewhere', { headers: s.good, body: '{}' })).status, 404)
    const outside = await s.send('/index.html', { method: 'GET' })
    assert.equal(outside.status, 299, 'requests outside the bridge path go to next()')
    assert.equal(seen.length, 0)
  } finally {
    await s.close()
  }
})

test('the concurrency limit queues, then refuses with 429', async () => {
  const gates: (() => void)[] = []
  const { runner, seen } = stubRunner(() => new Promise((resolve) => gates.push(() => resolve({ code: 0, stdout: CLI_OK }))))
  const s = await serve({ runner, maxConcurrent: 1, maxQueue: 1 })
  try {
    const first = s.post({ prompt: 'one' })
    const second = s.post({ prompt: 'two' })
    while (seen.length < 1) await new Promise((r) => setTimeout(r, 5))
    await new Promise((r) => setTimeout(r, 20))
    assert.deepEqual(s.handler.stats(), { running: 1, queued: 1 })
    const third = await s.post({ prompt: 'three' })
    assert.equal(third.status, 429)
    assert.equal(third.headers['retry-after'], '5')
    gates.shift()!()
    assert.equal((await first).status, 200)
    while (seen.length < 2) await new Promise((r) => setTimeout(r, 5))
    gates.shift()!()
    assert.equal((await second).status, 200)
    assert.deepEqual(seen.map((x) => x.input), ['one', 'two'])
    assert.deepEqual(s.handler.stats(), { running: 0, queued: 0 })
  } finally {
    await s.close()
  }
})

test('CLI failures map to clear statuses: timeout, missing CLI, CLI error', async () => {
  const outcomes: Partial<RunOutcome>[] = [
    { timedOut: true, code: null },
    { missing: true, code: null },
    { code: 1, stdout: JSON.stringify({ type: 'result', is_error: true, result: 'Not logged in · Please run /login' }) },
    { code: 1, stdout: '', stderr: 'boom with https://user:pass@proxy.example and Bearer abcdefghijklmnop' },
  ]
  const { runner } = stubRunner(() => outcomes.shift()!)
  const logged: string[] = []
  const s = await serve({ runner, timeoutMs: 1000, log: (l) => logged.push(l) })
  try {
    const timeout = await s.post({ prompt: 'x' })
    assert.equal(timeout.status, 504)
    assert.equal(JSON.parse(timeout.body).error.code, 'timeout')
    assert.equal((await s.post({ prompt: 'x' })).status, 503)
    const cliError = await s.post({ prompt: 'x' })
    assert.equal(cliError.status, 502)
    assert.match(JSON.parse(cliError.body).error.message, /Not logged in/)
    const stderr = await s.post({ prompt: 'x' })
    assert.equal(stderr.status, 502)
    assert.equal(JSON.parse(stderr.body).error.message, 'Claude Code exited with code 1')
    assert.ok(logged.some((l) => l.includes('proxy.example') && !l.includes('abcdefghijklmnop')))
  } finally {
    await s.close()
  }
})

test('health reports the CLI version without a model call', async () => {
  const { runner, seen } = stubRunner((spec) => (spec.args[0] === '--version' ? { code: 0, stdout: '2.1.307 (Claude Code)\n' } : { code: 0, stdout: CLI_OK }))
  const s = await serve({ runner })
  try {
    const r = await s.send('/api/agents/health', { method: 'GET', headers: { 'x-reach-bridge': '1' } })
    assert.equal(r.status, 200)
    const body = JSON.parse(r.body)
    assert.deepEqual(body.cli, { present: true, version: '2.1.307' })
    assert.equal(body.ok, true)
    assert.equal(body.bridge, 'claude-code')
    assert.deepEqual(seen.map((x) => x.args), [['--version']])
  } finally {
    await s.close()
  }
  let versions = 0
  const slow = await serve({
    runner: async () => (versions++, await new Promise((r) => setTimeout(r, 50)), { code: 0, stdout: '2.1.307', stderr: '', timedOut: false, missing: false }),
  })
  try {
    const all = await Promise.all(Array.from({ length: 12 }, () => slow.send('/api/agents/health', { method: 'GET', headers: { 'x-reach-bridge': '1' } })))
    assert.ok(all.every((r) => r.status === 200))
    assert.equal(versions, 1, 'concurrent health checks share one CLI process')
  } finally {
    await slow.close()
  }
  const missing = await serve({ runner: async () => ({ code: null, stdout: '', stderr: '', timedOut: false, missing: true }) })
  try {
    const body = JSON.parse((await missing.send('/api/agents/health', { method: 'GET', headers: { 'x-reach-bridge': '1' } })).body)
    assert.deepEqual([body.ok, body.cli.present], [false, false])
  } finally {
    await missing.close()
  }
})

test('the real process runner passes stdin verbatim, enforces the timeout and reports a missing command', async () => {
  const ctrl = new AbortController()
  const hostile = '$(id) `whoami` "quoted" \'single\' ; && | > /tmp/x\n--flag'
  const echo = await spawnRunner({
    command: process.execPath,
    args: ['-e', 'process.stdin.pipe(process.stdout)'],
    cwd: tmpdir(),
    input: hostile,
    env: { PATH: process.env.PATH ?? '' },
    timeoutMs: 10_000,
    signal: ctrl.signal,
  })
  assert.equal(echo.code, 0)
  assert.equal(echo.stdout, hostile)
  const t0 = Date.now()
  const slow = await spawnRunner({
    command: process.execPath,
    args: ['-e', 'setTimeout(() => {}, 20000)'],
    cwd: tmpdir(),
    input: '',
    env: {},
    timeoutMs: 150,
    signal: ctrl.signal,
  })
  assert.equal(slow.timedOut, true)
  assert.ok(Date.now() - t0 < 5000)
  const missing = await spawnRunner({ command: 'definitely-not-a-command-xyz', args: [], cwd: tmpdir(), input: '', env: { PATH: '/nonexistent' }, timeoutMs: 1000, signal: ctrl.signal })
  assert.equal(missing.missing, true)
})

test('a queued request whose client left never runs the CLI', async () => {
  const gates: (() => void)[] = []
  const { runner, seen } = stubRunner(() => new Promise((resolve) => gates.push(() => resolve({ code: 0, stdout: CLI_OK }))))
  const s = await serve({ runner, maxConcurrent: 1, maxQueue: 2 })
  try {
    const first = s.post({ prompt: 'one' })
    while (seen.length < 1) await new Promise((r) => setTimeout(r, 5))
    const leaving = httpRequest({ host: '127.0.0.1', port: s.port, path: '/api/agents/complete', method: 'POST', headers: s.good })
    leaving.on('error', () => {})
    leaving.end(JSON.stringify({ prompt: 'gone' }))
    while (s.handler.stats().queued < 1) await new Promise((r) => setTimeout(r, 5))
    leaving.destroy()
    while (s.handler.stats().queued > 0) await new Promise((r) => setTimeout(r, 5))
    gates.shift()!()
    assert.equal((await first).status, 200)
    const third = s.post({ prompt: 'three' })
    while (seen.length < 2) await new Promise((r) => setTimeout(r, 5))
    gates.shift()!()
    assert.equal((await third).status, 200)
    assert.deepEqual(seen.map((x) => x.input), ['one', 'three'])
    assert.deepEqual(s.handler.stats(), { running: 0, queued: 0 })
  } finally {
    await s.close()
  }
})

test('the process runner ends the whole process group on timeout and refuses a pre-aborted run', async () => {
  const t0 = Date.now()
  const grandchild = await spawnRunner({
    command: '/bin/sh',
    args: ['-c', 'sleep 30 & sleep 30'],
    cwd: tmpdir(),
    input: '',
    env: { PATH: '/bin:/usr/bin' },
    timeoutMs: 200,
    signal: new AbortController().signal,
  })
  assert.equal(grandchild.timedOut, true)
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`)
  const ctrl = new AbortController()
  ctrl.abort()
  const t1 = Date.now()
  const pre = await spawnRunner({ command: '/bin/sh', args: ['-c', 'sleep 30'], cwd: tmpdir(), input: '', env: {}, timeoutMs: 60_000, signal: ctrl.signal })
  assert.ok(Date.now() - t1 < 5000)
  assert.notEqual(pre.code, 0)
})

test('the CLI is resolved to an absolute path outside node_modules', () => {
  const dir = mkdtempSync(join(tmpdir(), 'reach-bin-'))
  const shadow = join(dir, 'node_modules', '.bin')
  const real = join(dir, 'bin')
  for (const d of [shadow, real]) {
    mkdirSync(d, { recursive: true })
    writeFileSync(join(d, 'claude'), '#!/bin/sh\n')
    chmodSync(join(d, 'claude'), 0o755)
  }
  try {
    assert.equal(resolveCommand('claude', `${shadow}:${real}`), join(real, 'claude'))
    assert.equal(resolveCommand('claude', shadow), 'claude')
    assert.equal(resolveCommand('/opt/x/claude', ''), '/opt/x/claude')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('mounted in Vite, a cross-origin call is still refused by the bridge itself', async () => {
  const { runner, seen } = stubRunner()
  const vite = await createViteServer({
    root: tmpdir(),
    configFile: false,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, ws: false },
    plugins: [reachBridge({ runner, log: () => {} })],
  })
  await vite.listen()
  const port = (vite.httpServer!.address() as AddressInfo).port
  const call = (method: string, headers: Record<string, string>, body?: string) =>
    new Promise<{ status: number; headers: Record<string, unknown> }>((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, path: '/api/agents/complete', method, headers }, (res) => {
        res.resume()
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers }))
      })
      req.on('error', reject)
      req.end(body)
    })
  try {
    const evil = 'http://localhost:3000'
    const post = await call('POST', { origin: evil, 'content-type': 'application/json', 'x-reach-bridge': '1' }, '{"prompt":"hi"}')
    assert.equal(post.status, 403)
    assert.equal(post.headers['access-control-allow-origin'], undefined)
    const same = await call('POST', { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json', 'x-reach-bridge': '1' }, '{"prompt":"hi"}')
    assert.equal(same.status, 200)
    assert.equal(seen.length, 1)
  } finally {
    await vite.close()
  }
})

let dist = ''
before(() => {
  dist = mkdtempSync(join(tmpdir(), 'reach-dist-'))
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Odyssey</title>')
})
after(() => rmSync(dist, { recursive: true, force: true }))

test('the app server serves dist/, falls back to index.html, refuses traversal and binds loopback only', async () => {
  const { runner } = stubRunner()
  const { url, close } = await startServer({ root: dist, port: 0, bridge: { runner } })
  const port = Number(new URL(url).port)
  const get = (path: string, accept = '*/*', extra: Record<string, string> = {}) =>
    new Promise<{ status: number; body: string; cache: unknown }>((resolve, reject) => {
      httpRequest({ host: '127.0.0.1', port, path, headers: { accept, ...extra } }, (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body, cache: res.headers['cache-control'] }))
      })
        .on('error', reject)
        .end()
    })
  try {
    assert.match((await get('/')).body, /Odyssey/)
    assert.equal((await get('/plans/seattle', 'text/html')).status, 200)
    assert.equal((await get('/missing.js')).status, 404)
    const fallback = await get('/assets/chunk', 'text/html')
    assert.equal(fallback.status, 200)
    assert.equal(fallback.cache, 'no-cache', 'an index.html fallback is never cached as immutable')
    assert.equal((await get('/', '*/*', { host: 'attacker.example' })).status, 403, 'DNS rebinding cannot read the build')
    const outside = mkdtempSync(join(tmpdir(), 'reach-secret-'))
    writeFileSync(join(outside, 'secret.txt'), 'root:secret')
    symlinkSync(join(outside, 'secret.txt'), join(dist, 'link.txt'))
    const linked = await get('/link.txt')
    assert.equal(linked.status, 403)
    assert.equal(linked.body.includes('secret'), false)
    rmSync(outside, { recursive: true, force: true })
    for (const path of ['/../../../etc/passwd', '/..%2f..%2f..%2fetc%2fpasswd', '/%2e%2e/%2e%2e/etc/passwd', '/a/%00']) {
      const r = await get(path)
      assert.ok([400, 403, 404].includes(r.status), `${path} -> ${r.status}`)
      assert.equal(r.body.includes('root:'), false)
    }
    const health = await new Promise<number>((resolve) =>
      httpRequest({ host: '127.0.0.1', port, path: '/api/agents/health', headers: { 'x-reach-bridge': '1' } }, (res) => resolve(res.statusCode ?? 0)).end(),
    )
    assert.equal(health, 200)
  } finally {
    await close()
  }
  await assert.rejects(startServer({ root: dist, host: '0.0.0.0', port: 0 }), /loopback-only/)
  const empty = mkdtempSync(join(tmpdir(), 'reach-empty-'))
  const server = createAppServer({ root: empty, bridge: { runner } })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  try {
    const status = await new Promise<number>((resolve) =>
      httpRequest({ host: '127.0.0.1', port: (server.address() as AddressInfo).port, path: '/', headers: { accept: 'text/html' } }, (res) =>
        resolve(res.statusCode ?? 0),
      ).end(),
    )
    assert.equal(status, 503)
  } finally {
    await new Promise<void>((r) => server.close(() => r()))
    rmSync(empty, { recursive: true, force: true })
  }
})

test('the Vite plugin mounts the same handler on the dev and preview servers', () => {
  const plugin = reachBridge({ runner: stubRunner().runner })
  const mounted: unknown[] = []
  const fake = { middlewares: { use: (fn: unknown) => mounted.push(fn) } }
  assert.equal(plugin.name, 'reach-agent-bridge')
  ;(plugin.configureServer as (s: unknown) => void)(fake)
  ;(plugin.configurePreviewServer as (s: unknown) => void)(fake)
  assert.equal(mounted.length, 2)
  assert.equal(mounted[0], mounted[1])
  assert.equal(typeof mounted[0], 'function')
})
