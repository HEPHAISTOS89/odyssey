import { ProviderError, abortError, retryDelay, sleep } from '../util'

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export function defaultFetch(): FetchLike {
  if (typeof globalThis.fetch !== 'function') throw new ProviderError('fetch is not available in this runtime')
  return (input, init) => globalThis.fetch(input, init)
}

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529])

/**
 * POST JSON with bounded retries on transient failures. Error text passes through `redact`
 * before it is placed in a thrown error.
 */
export async function postJson(
  fetcher: FetchLike,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  o: {
    signal?: AbortSignal
    retries: number
    redact: (s: string) => string
    label: string
    parseError: (status: number, text: string) => { code: string; message: string }
  },
): Promise<Response> {
  let attempt = 0
  for (;;) {
    if (o.signal?.aborted) throw abortError(o.signal)
    let res: Response
    try {
      res = await fetcher(url, { method: 'POST', headers, body: JSON.stringify(body), signal: o.signal })
    } catch (err) {
      if (o.signal?.aborted) throw abortError(o.signal)
      const message = o.redact(err instanceof Error ? err.message : String(err))
      if (attempt < o.retries) {
        await sleep(retryDelay(attempt++, null), o.signal)
        continue
      }
      throw new ProviderError(`${o.label}: network error: ${message}`, 0, 'network', true)
    }
    if (res.ok) return res
    const text = await res.text().catch(() => '')
    const { code, message } = o.parseError(res.status, text)
    if (RETRYABLE.has(res.status) && attempt < o.retries) {
      await sleep(retryDelay(attempt++, res.headers.get('retry-after')), o.signal)
      continue
    }
    throw new ProviderError(
      o.redact(`${o.label} ${res.status} ${code}: ${message}`).slice(0, 600),
      res.status,
      code,
      RETRYABLE.has(res.status),
    )
  }
}

export const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
