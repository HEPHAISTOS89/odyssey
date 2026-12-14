import type { ResultDigest, Usage } from './types'

export const REDACTED = '[redacted]'

// Shapes of credentials that must never reach a trace, a log line or an error message.
const SECRET_PATTERNS: [RegExp, string][] = [
  [/sk-ant-[A-Za-z0-9_-]{8,}/g, REDACTED],
  [/\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}/g, REDACTED],
  [/(\bBearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi, `$1${REDACTED}`],
  [/(\bx-api-key["']?\s*[:=]\s*["']?)[^\s"',}]{4,}/gi, `$1${REDACTED}`],
  [/(\b(?:api[_-]?key|apiKey|authorization)["']?\s*[:=]\s*["']?)[^\s"',}]{8,}/gi, `$1${REDACTED}`],
]

export function scrubSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text
  for (const secret of secrets) if (secret && secret.length >= 6) out = out.split(secret).join(REDACTED)
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement)
  return out
}

/** Applies a string redactor to every string (and key) inside a JSON-like value. */
export function redactDeep<T>(value: T, redact: (s: string) => string, depth = 0): T {
  if (depth > 32) return value
  if (typeof value === 'string') return redact(value) as T
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, redact, depth + 1)) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[redact(k)] = redactDeep(v, redact, depth + 1)
    return out as T
  }
  return value
}

export function fnv1a(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v,
  ) ?? 'null'
}

function previewOf(value: unknown, room: number): string {
  if (value === null || typeof value !== 'object') {
    const s = typeof value === 'string' ? JSON.stringify(value) : String(value)
    return s.length > room ? `${s.slice(0, Math.max(0, room - 1))}…` : s
  }
  if (Array.isArray(value)) return `[${value.length}]`
  const parts: string[] = []
  let used = 2
  for (const [k, v] of Object.entries(value)) {
    const shown =
      v === null || typeof v !== 'object' ? previewOf(v, 40) : Array.isArray(v) ? `[${v.length}]` : '{…}'
    const part = `${k}:${shown}`
    if (used + part.length > room) {
      parts.push('…')
      break
    }
    parts.push(part)
    used += part.length + 1
  }
  return `{${parts.join(' ')}}`
}

export function digest(value: unknown, room = 160): ResultDigest {
  const json = stableJson(value)
  return { hash: fnv1a(json), bytes: json.length, preview: previewOf(value, room) }
}

/** JSON for the model, shrinking long arrays until it fits. */
export function compactJson(value: unknown, maxChars: number): string {
  let json = JSON.stringify(value) ?? 'null'
  for (const cap of [20, 10, 5, 3, 1]) {
    if (json.length <= maxChars) return json
    const shrink = (v: unknown, depth: number): unknown => {
      if (Array.isArray(v))
        return v.length > cap
          ? [...v.slice(0, cap).map((x) => shrink(x, depth + 1)), { truncated: v.length - cap }]
          : v.map((x) => shrink(x, depth + 1))
      if (v && typeof v === 'object' && depth < 12)
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shrink(x, depth + 1)]))
      return v
    }
    json = JSON.stringify(shrink(value, 0))
  }
  return json.length <= maxChars ? json : `${json.slice(0, maxChars)}…(truncated)`
}

export function addUsage(a: Usage, b: Partial<Usage> | undefined): Usage {
  if (!b) return a
  const out: Usage = {
    inputTokens: a.inputTokens + (b.inputTokens ?? 0),
    outputTokens: a.outputTokens + (b.outputTokens ?? 0),
  }
  const read = (a.cacheReadTokens ?? 0) + (b.cacheReadTokens ?? 0)
  const write = (a.cacheWriteTokens ?? 0) + (b.cacheWriteTokens ?? 0)
  const cost = (a.costUsd ?? 0) + (b.costUsd ?? 0)
  if (read) out.cacheReadTokens = read
  if (write) out.cacheWriteTokens = write
  if (a.costUsd !== undefined || b.costUsd !== undefined) out.costUsd = Math.round(cost * 1e6) / 1e6
  return out
}

export const zeroUsage = (): Usage => ({ inputTokens: 0, outputTokens: 0 })

let counter = 0
export function newId(prefix: string) {
  counter = (counter + 1) % 1e9
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(36)
    .padStart(5, '0')
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${rand}`
}

export class ProviderError extends Error {
  readonly status: number
  readonly code: string
  readonly retryable: boolean
  constructor(message: string, status = 0, code = 'provider_error', retryable = false) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
    this.code = code
    this.retryable = retryable
  }
}

export function abortError(signal?: AbortSignal) {
  const reason = signal?.reason
  if (reason instanceof Error) return reason
  const error = new Error(typeof reason === 'string' ? reason : 'aborted')
  error.name = 'AbortError'
  return error
}

export function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError(signal))
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError(signal))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Server-sent events from a fetch body; works in browsers and Node. */
export async function readSSE(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: string, data: string) => void,
  signal?: AbortSignal,
) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = '',
    event = '',
    data: string[] = []
  const dispatch = () => {
    if (data.length) onEvent(event || 'message', data.join('\n'))
    event = ''
    data = []
  }
  const onAbort = () => void reader.cancel().catch(() => {})
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    for (;;) {
      if (signal?.aborted) throw abortError(signal)
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newline: number
      while ((newline = buffer.search(/\r\n|\r|\n/)) >= 0) {
        const line = buffer.slice(0, newline)
        buffer = buffer.slice(newline + (buffer.startsWith('\r\n', newline) ? 2 : 1))
        if (line === '') dispatch()
        else if (line.startsWith(':')) continue
        else {
          const colon = line.indexOf(':')
          const field = colon < 0 ? line : line.slice(0, colon)
          const val = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '')
          if (field === 'event') event = val
          else if (field === 'data') data.push(val)
        }
      }
    }
    if (signal?.aborted) throw abortError(signal)
    buffer += decoder.decode()
    if (buffer.length) {
      for (const line of buffer.split(/\r\n|\r|\n/)) {
        if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
        else if (line.startsWith('event:')) event = line.slice(6).trim()
      }
    }
    dispatch()
  } finally {
    signal?.removeEventListener('abort', onAbort)
    try {
      reader.releaseLock()
    } catch {
      // A pending read after cancel keeps the lock; the stream is discarded either way.
    }
  }
}

export function retryDelay(attempt: number, retryAfter: string | null) {
  const seconds = retryAfter ? Number(retryAfter) : NaN
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 20_000)
  return Math.min(500 * 2 ** attempt, 8_000)
}
