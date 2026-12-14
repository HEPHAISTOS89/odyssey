import { spawn } from 'node:child_process'
import { accessSync, constants, statSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import {
  BRIDGE_BASE,
  BRIDGE_EFFORTS,
  BRIDGE_HEADER,
  BRIDGE_LIMITS,
  BRIDGE_MODEL_PATTERN,
  type BridgeCompleteResponse,
  type BridgeErrorCode,
  type BridgeHealth,
  type BridgeUsage,
} from '../src/agents/bridge-contract.ts'

/**
 * Loopback bridge to the locally installed Claude Code CLI. The CLI runs with every tool
 * disabled, no MCP servers, no slash commands, no session persistence, in a fresh temporary
 * directory, with a timeout and a concurrency limit. Request content never reaches a shell or
 * the argument list: the prompt goes through stdin, the system prompt through a file, and the
 * model name must match a strict pattern. File mentions (`@path`) in the prompt are disabled
 * through the environment, since print mode would otherwise attach the named files.
 *
 * Scope of the origin guard: it stops browsers (other sites, DNS rebinding, other local ports)
 * and proxied traffic. Like any loopback server it does not stop other programs or other OS
 * users on the same machine, who could spend the person's Claude subscription through it.
 */

export interface RunSpec {
  command: string
  args: string[]
  cwd: string
  input: string
  env: Record<string, string>
  timeoutMs: number
  signal: AbortSignal
}

export interface RunOutcome {
  code: number | null
  stdout: string
  stderr: string
  timedOut: boolean
  /** The command does not exist. */
  missing: boolean
  error?: string
}

export type ProcessRunner = (spec: RunSpec) => Promise<RunOutcome>

export interface BridgeOptions {
  command?: string
  basePath?: string
  timeoutMs?: number
  maxConcurrent?: number
  maxQueue?: number
  maxBodyBytes?: number
  maxPromptChars?: number
  maxSystemChars?: number
  defaultModel?: string
  runner?: ProcessRunner
  /**
   * Environment variables passed to the CLI; everything else is dropped. ANTHROPIC_* and cloud
   * credentials are left out on purpose: the bridge uses the person's Claude Code sign-in.
   */
  envAllow?: string[]
  log?: (line: string) => void
  tmpRoot?: string
}

export type Middleware = (req: IncomingMessage, res: ServerResponse, next?: (err?: unknown) => void) => void
export interface BridgeHandler extends Middleware {
  stats(): { running: number; queued: number }
}

const MAX_STDOUT = 4 * 1024 * 1024
const MAX_STDERR = 64 * 1024

export const DEFAULT_ENV_ALLOW = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'TERM',
  'XDG_CONFIG_HOME',
  'XDG_DATA_HOME',
  'XDG_CACHE_HOME',
  'CLAUDE_CONFIG_DIR',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'NODE_EXTRA_CA_CERTS',
  'SystemRoot',
  'APPDATA',
  'LOCALAPPDATA',
  'USERPROFILE',
]

/** Always set for the CLI: no `@file` attachments from prompt text. */
export const FORCED_ENV: Readonly<Record<string, string>> = {
  CLAUDE_CODE_DISABLE_ATTACHMENTS: '1',
  CLAUDE_CODE_DISABLE_FILE_MENTIONS: '1',
}

const GROUP_KILL = process.platform !== 'win32'

export const spawnRunner: ProcessRunner = (spec) =>
  new Promise((resolve) => {
    let stdout = '',
      stderr = '',
      timedOut = false,
      settled = false
    const finish = (outcome: Omit<RunOutcome, 'stdout' | 'stderr' | 'timedOut'>) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      spec.signal.removeEventListener('abort', kill)
      resolve({ ...outcome, stdout, stderr, timedOut })
    }
    let exited = false
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(spec.command, spec.args, {
        cwd: spec.cwd,
        env: spec.env,
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        // Own process group, so a timeout also ends anything the CLI started.
        detached: GROUP_KILL,
      })
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      resolve({ code: null, stdout: '', stderr: '', timedOut: false, missing: code === 'ENOENT', error: String(err) })
      return
    }
    const signalGroup = (sig: NodeJS.Signals) => {
      try {
        if (GROUP_KILL && child.pid) process.kill(-child.pid, sig)
        else child.kill(sig)
      } catch {
        // already gone
      }
    }
    function kill() {
      signalGroup('SIGTERM')
      setTimeout(() => signalGroup('SIGKILL'), 2000).unref()
      // A descendant holding stdout open must not hold the request: give up on the pipes.
      setTimeout(() => {
        child.stdout?.destroy()
        child.stderr?.destroy()
        finish({ code: child.exitCode, missing: false, error: 'killed' })
      }, 3000).unref()
    }
    const timer = setTimeout(() => {
      timedOut = true
      kill()
    }, spec.timeoutMs)
    if (spec.signal.aborted) kill()
    else spec.signal.addEventListener('abort', kill, { once: true })
    child.stdout!.setEncoding('utf8').on('data', (d: string) => {
      if (stdout.length < MAX_STDOUT) stdout += d
    })
    child.stderr!.setEncoding('utf8').on('data', (d: string) => {
      if (stderr.length < MAX_STDERR) stderr += d
    })
    child.on('error', (err: NodeJS.ErrnoException) => finish({ code: null, missing: err.code === 'ENOENT', error: err.message }))
    child.on('exit', () => {
      exited = true
      setTimeout(() => !settled && exited && finish({ code: child.exitCode, missing: false }), 2000).unref()
    })
    child.on('close', (code) => finish({ code, missing: false }))
    child.stdin!.on('error', () => {})
    child.stdin!.end(spec.input)
  })

/** The CLI invocation. Request content never appears here; the model name is pattern-checked. */
export function buildArgs(o: { model: string; systemFile: string; effort?: string }): string[] {
  if (!BRIDGE_MODEL_PATTERN.test(o.model)) throw new Error('invalid model name')
  return [
    '-p',
    '--output-format',
    'json',
    '--model',
    o.model,
    '--tools',
    '',
    '--strict-mcp-config',
    '--safe-mode',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--permission-prompts',
    'none',
    '--system-prompt-file',
    o.systemFile,
    ...(o.effort ? ['--effort', o.effort] : []),
  ]
}

/** Absolute path of a command on PATH, skipping node_modules/.bin so a dependency cannot shadow it. */
export function resolveCommand(name: string, path = process.env.PATH ?? ''): string {
  if (isAbsolute(name) || name.includes('/')) return name
  for (const dir of path.split(delimiter)) {
    if (!dir || /node_modules/.test(dir)) continue
    const candidate = join(dir, name)
    try {
      if (statSync(candidate).isFile()) {
        accessSync(candidate, constants.X_OK)
        return candidate
      }
    } catch {
      // not here
    }
  }
  return name
}

export function isLoopbackAddress(address: string | undefined) {
  if (!address) return false
  const a = address.replace(/^::ffff:/, '')
  return a === '::1' || /^127(?:\.\d{1,3}){3}$/.test(a)
}

const LOOPBACK_NAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

function hostOf(header: string | undefined): string | null {
  if (!header) return null
  try {
    return new URL(`http://${header}`).hostname
  } catch {
    return null
  }
}

function scrub(text: string) {
  return text
    .replace(/sk-ant-[A-Za-z0-9_-]{8,}/g, '[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}/g, '[redacted]')
    .replace(/(Bearer\s+)\S{8,}/gi, '$1[redacted]')
}

function parseCli(stdout: string) {
  const text = stdout.trim()
  const candidates = [text, ...text.split('\n').reverse()]
  for (const c of candidates) {
    try {
      const value = JSON.parse(c)
      const result = Array.isArray(value) ? value.find((v) => v && v.type === 'result') : value
      if (result && typeof result === 'object' && result.type === 'result') return result as Record<string, unknown>
    } catch {
      // try the next candidate
    }
  }
  return null
}

function usageOf(u: unknown): BridgeUsage | null {
  if (!u || typeof u !== 'object') return null
  const r = u as Record<string, unknown>
  const n = (k: string) => (typeof r[k] === 'number' ? (r[k] as number) : 0)
  const read = n('cache_read_input_tokens'),
    write = n('cache_creation_input_tokens')
  return {
    inputTokens: n('input_tokens') + read + write,
    outputTokens: n('output_tokens'),
    ...(read ? { cacheReadTokens: read } : {}),
    ...(write ? { cacheWriteTokens: write } : {}),
  }
}

export function createBridgeHandler(options: BridgeOptions = {}): BridgeHandler {
  const command = resolveCommand(options.command ?? 'claude')
  const base = (options.basePath ?? BRIDGE_BASE).replace(/\/+$/, '')
  const timeoutMs = options.timeoutMs ?? 120_000
  const maxConcurrent = Math.max(1, options.maxConcurrent ?? 2)
  const maxQueue = Math.max(0, options.maxQueue ?? 4)
  const maxBodyBytes = options.maxBodyBytes ?? BRIDGE_LIMITS.maxBodyBytes
  const maxPromptChars = options.maxPromptChars ?? BRIDGE_LIMITS.maxPromptChars
  const maxSystemChars = options.maxSystemChars ?? BRIDGE_LIMITS.maxSystemChars
  const defaultModel = options.defaultModel ?? 'claude-opus-5-5'
  const runner = options.runner ?? spawnRunner
  const log = options.log ?? (() => {})
  const envAllow = options.envAllow ?? DEFAULT_ENV_ALLOW
  const childEnv = () => {
    const env: Record<string, string> = {}
    for (const k of envAllow) if (process.env[k] !== undefined) env[k] = process.env[k]!
    return { ...env, ...FORCED_ENV }
  }

  let running = 0
  const waiters: { go: () => void }[] = []
  const acquire = (signal: AbortSignal): Promise<boolean> | null => {
    if (running < maxConcurrent) {
      running++
      return Promise.resolve(true)
    }
    if (waiters.length >= maxQueue) return null
    return new Promise((resolve) => {
      const waiter = { go: () => resolve(true) }
      waiters.push(waiter)
      signal.addEventListener(
        'abort',
        () => {
          const i = waiters.indexOf(waiter)
          if (i >= 0) waiters.splice(i, 1)
          resolve(false)
        },
        { once: true },
      )
    })
  }
  const release = () => {
    const next = waiters.shift()
    if (next) next.go()
    else running--
  }

  type Health = { at: number; present: boolean; version: string | null }
  let health: Health | null = null
  let checking: Promise<Health> | null = null
  function cliHealth(): Promise<Health> {
    const now = Date.now()
    if (health && now - health.at < (health.present ? 30_000 : 5_000)) return Promise.resolve(health)
    // One `claude --version` at a time, however many health requests arrive.
    checking ??= runner({
      command,
      args: ['--version'],
      cwd: options.tmpRoot ?? tmpdir(),
      input: '',
      env: childEnv(),
      timeoutMs: 15_000,
      signal: new AbortController().signal,
    })
      .then((outcome) => {
        const version = /(\d+\.\d+\.\d+)/.exec(outcome.stdout)?.[1] ?? null
        health = { at: now, present: !outcome.missing && outcome.code === 0 && !!version, version }
        return health
      })
      .finally(() => (checking = null))
    return checking
  }

  const send = (res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) => {
    if (res.headersSent) return
    // A host server's CORS layer (Vite's) may have added these; bridge answers are never shared cross-origin.
    for (const h of ['access-control-allow-origin', 'access-control-allow-credentials', 'access-control-expose-headers'])
      res.removeHeader(h)
    const json = JSON.stringify(body)
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-length': String(Buffer.byteLength(json)),
      ...headers,
    })
    res.end(json)
  }
  const fail = (res: ServerResponse, status: number, code: BridgeErrorCode, message: string, headers?: Record<string, string>) =>
    send(res, status, { ok: false, error: { code, message } }, headers)
  // Bodies of rejected requests are read and discarded up to a bound before answering (closing a
  // socket with unread input resets it and loses the answer); beyond the bound the socket is dropped.
  const drainLimit = Math.max(maxBodyBytes * 4, 1 << 20)
  const reject = (
    req: IncomingMessage,
    res: ServerResponse,
    status: number,
    code: BridgeErrorCode,
    message: string,
    headers: Record<string, string> = {},
  ) => {
    if (req.readableEnded) return fail(res, status, code, message, headers)
    if (Number(req.headers['content-length'] ?? 0) > drainLimit) return void req.destroy()
    let seen = 0
    req.on('data', (chunk: Buffer) => {
      seen += chunk.length
      if (seen > drainLimit) req.destroy()
    })
    req.on('end', () => fail(res, status, code, message, { connection: 'close', ...headers }))
    req.resume()
  }

  /** Same-origin loopback only: guards against other sites, DNS rebinding and proxied traffic. */
  function guard(req: IncomingMessage): string | null {
    if (!isLoopbackAddress(req.socket.remoteAddress)) return 'only loopback clients are served'
    if (Object.keys(req.headers).some((h) => h === 'forwarded' || h === 'via' || h.startsWith('x-forwarded-')))
      return 'proxied requests are not allowed'
    const host = hostOf(req.headers.host)
    if (!host || !LOOPBACK_NAMES.has(host)) return 'host must be a loopback name'
    const origin = req.headers.origin
    if (origin !== undefined) {
      let url: URL
      try {
        url = new URL(origin)
      } catch {
        return 'cross-origin requests are not allowed'
      }
      if (!/^https?:$/.test(url.protocol) || url.host !== req.headers.host || !LOOPBACK_NAMES.has(url.hostname))
        return 'cross-origin requests are not allowed'
    }
    const site = req.headers['sec-fetch-site']
    if (site && site !== 'same-origin' && site !== 'none') return 'cross-site requests are not allowed'
    if (req.headers[BRIDGE_HEADER] !== '1') return `missing ${BRIDGE_HEADER} header`
    return null
  }

  function readBody(req: IncomingMessage): Promise<Buffer | 'too_large' | 'aborted'> {
    return new Promise((resolve) => {
      const declared = Number(req.headers['content-length'] ?? 0)
      if (declared > drainLimit) {
        req.destroy()
        return resolve('aborted')
      }
      let size = 0,
        over = declared > maxBodyBytes
      const chunks: Buffer[] = []
      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > maxBodyBytes) over = true
        if (over) {
          chunks.length = 0
          if (size > drainLimit) req.destroy()
        } else chunks.push(chunk)
      })
      req.on('end', () => resolve(over ? 'too_large' : Buffer.concat(chunks)))
      req.on('error', () => resolve('aborted'))
      req.on('close', () => !req.complete && resolve('aborted'))
    })
  }

  async function complete(req: IncomingMessage, res: ServerResponse) {
    const type = String(req.headers['content-type'] ?? '')
    if (!/^application\/json\b/i.test(type))
      return reject(req, res, 415, 'unsupported_media_type', 'content-type must be application/json')
    const raw = await readBody(req)
    if (raw === 'aborted') return
    if (raw === 'too_large') return fail(res, 413, 'too_large', `request body exceeds ${maxBodyBytes} bytes`, { connection: 'close' })
    let body: Record<string, unknown>
    try {
      const value = JSON.parse(raw.toString('utf8'))
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
      body = value
    } catch {
      return fail(res, 400, 'bad_request', 'body must be a JSON object')
    }
    const unknown = Object.keys(body).filter((k) => !['prompt', 'system', 'model', 'effort'].includes(k))
    if (unknown.length) return fail(res, 400, 'bad_request', `unknown fields: ${unknown.join(', ').slice(0, 120)}`)
    const { prompt, system, model, effort } = body
    if (typeof prompt !== 'string' || !prompt.trim()) return fail(res, 400, 'bad_request', 'prompt must be a non-empty string')
    if (prompt.length > maxPromptChars) return fail(res, 413, 'too_large', `prompt exceeds ${maxPromptChars} characters`)
    if (system !== undefined && typeof system !== 'string') return fail(res, 400, 'bad_request', 'system must be a string')
    if (typeof system === 'string' && system.length > maxSystemChars)
      return fail(res, 413, 'too_large', `system exceeds ${maxSystemChars} characters`)
    if (prompt.includes('\u0000') || (typeof system === 'string' && system.includes('\u0000')))
      return fail(res, 400, 'bad_request', 'NUL characters are not allowed')
    if (model !== undefined && (typeof model !== 'string' || model.length > 64 || !BRIDGE_MODEL_PATTERN.test(model)))
      return fail(res, 400, 'bad_request', 'model must be a model name such as claude-opus-5-5')
    if (effort !== undefined && !(BRIDGE_EFFORTS as readonly unknown[]).includes(effort))
      return fail(res, 400, 'bad_request', `effort must be one of ${BRIDGE_EFFORTS.join(', ')}`)

    const ctrl = new AbortController()
    res.on('close', () => !res.writableFinished && ctrl.abort())
    const slot = acquire(ctrl.signal)
    if (!slot) return fail(res, 429, 'busy', 'the bridge is busy; retry shortly', { 'retry-after': '5' })
    if (!(await slot)) return
    if (ctrl.signal.aborted) return release()
    const started = Date.now()
    let dir: string | null = null
    let reply: [number, unknown, Record<string, string>?] | null = null
    const error = (status: number, code: BridgeErrorCode, message: string): [number, unknown] => [
      status,
      { ok: false, error: { code, message } },
    ]
    try {
      dir = await mkdtemp(join(options.tmpRoot ?? tmpdir(), 'reach-bridge-'))
      const systemFile = join(dir, 'system.txt')
      await writeFile(systemFile, typeof system === 'string' && system.trim() ? system : 'You are a helpful assistant.', {
        mode: 0o600,
      })
      if (ctrl.signal.aborted) return
      const chosen = typeof model === 'string' ? model : defaultModel
      const outcome = await runner({
        command,
        args: buildArgs({ model: chosen, systemFile, ...(typeof effort === 'string' ? { effort } : {}) }),
        cwd: dir,
        input: prompt,
        env: childEnv(),
        timeoutMs,
        signal: ctrl.signal,
      })
      if (ctrl.signal.aborted && !outcome.timedOut) reply = null
      else if (outcome.missing) {
        health = null
        reply = error(503, 'cli_missing', `the "${command}" command was not found on PATH`)
      } else if (outcome.timedOut) reply = error(504, 'timeout', `Claude Code did not answer within ${timeoutMs} ms`)
      else {
        const result = parseCli(outcome.stdout)
        if (outcome.code !== 0 || !result || result.is_error === true || typeof result.result !== 'string') {
          // The CLI's own result text (e.g. "Not logged in") is shown; raw stderr only goes to the server log.
          if (outcome.stderr) log(`bridge cli stderr: ${scrub(outcome.stderr).trim().slice(0, 400)}`)
          const detail = typeof result?.result === 'string' ? scrub(result.result).trim().slice(0, 400) : `Claude Code exited with code ${outcome.code}`
          reply = error(502, 'cli_error', detail)
        } else {
          const models = result.modelUsage && typeof result.modelUsage === 'object' ? Object.keys(result.modelUsage) : []
          const body: BridgeCompleteResponse = {
            ok: true,
            text: result.result,
            model: models.length === 1 ? models[0] : chosen,
            usage: usageOf(result.usage),
            costUsd: typeof result.total_cost_usd === 'number' ? result.total_cost_usd : null,
            durationMs: Date.now() - started,
          }
          reply = [200, body]
        }
      }
    } catch (err) {
      reply = error(500, 'internal', scrub(err instanceof Error ? err.message : String(err)).slice(0, 200))
    } finally {
      release()
      // Removed before answering, so nothing the CLI wrote outlives the request.
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
    }
    if (reply) send(res, reply[0], reply[1], reply[2])
  }

  const handler = ((req: IncomingMessage, res: ServerResponse, next?: (err?: unknown) => void) => {
    let path: string
    try {
      path = new URL(req.url ?? '/', 'http://bridge.invalid').pathname
    } catch {
      path = ''
    }
    if (path !== base && !path.startsWith(`${base}/`)) {
      if (next) return next()
      return fail(res, 404, 'not_found', 'not found')
    }
    const started = Date.now()
    res.on('finish', () => log(`bridge ${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`))
    const blocked = guard(req)
    if (blocked) return reject(req, res, 403, 'forbidden', blocked)
    const route = path.slice(base.length)
    if (route === '/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD')
        return reject(req, res, 405, 'method_not_allowed', 'use GET', { allow: 'GET, HEAD' })
      cliHealth().then(
        (h) => {
          const body: BridgeHealth = {
            ok: h.present,
            bridge: 'claude-code',
            cli: { present: h.present, version: h.version },
            limits: { maxBodyBytes, maxPromptChars, maxSystemChars, timeoutMs },
            queue: { running, queued: waiters.length, maxConcurrent },
          }
          send(res, 200, body)
        },
        () => fail(res, 500, 'internal', 'health check failed'),
      )
      return
    }
    if (route === '/complete') {
      if (req.method !== 'POST') return reject(req, res, 405, 'method_not_allowed', 'use POST', { allow: 'POST' })
      complete(req, res).catch(() => fail(res, 500, 'internal', 'unexpected error'))
      return
    }
    return reject(req, res, 404, 'not_found', 'not found')
  }) as BridgeHandler
  handler.stats = () => ({ running, queued: waiters.length })
  return handler
}
