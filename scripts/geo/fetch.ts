import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

/** Raw-tile disk cache: every byte the pipeline reads from the network lands here once, so a rebuild is
 * offline and deterministic. Requests carry a generic agent string and no personal or session data. */
export const CACHE = join(dirname(fileURLToPath(import.meta.url)), '.cache')
export const USER_AGENT = 'OdysseyGeodataPipeline/1.0 (offline open-data build; cached, rate-limited tile fetcher)'

const limits = new Map<string, { active: number; queue: (() => void)[] }>()
const PER_HOST = 4
const ATTEMPTS = 5

async function slot<T>(host: string, task: () => Promise<T>): Promise<T> {
  let s = limits.get(host)
  if (!s) limits.set(host, (s = { active: 0, queue: [] }))
  const gate = s
  // A released slot passes straight to the next waiter, so at most PER_HOST requests are ever in flight.
  if (gate.active >= PER_HOST) await new Promise<void>((resolve) => gate.queue.push(resolve))
  else gate.active++
  try {
    return await task()
  } finally {
    const next = gate.queue.shift()
    if (next) next()
    else gate.active--
  }
}

export const stats = { network: 0, cached: 0, bytes: 0, retries: 0 }
let offline = false
export const setOffline = (value: boolean) => void (offline = value)

/** Fetch `url` through the cache at `key` (a relative path). 404/204 are cached as empty. A 200 whose body fails
 * `validate` (an image service answering with an error page) is retried like a 5xx and never cached. */
export async function cached(url: string, key: string, validate?: (body: Uint8Array) => boolean): Promise<Uint8Array> {
  const file = join(CACHE, key)
  if (existsSync(file)) {
    stats.cached++
    return new Uint8Array(readFileSync(file))
  }
  if (offline) throw Error('Offline and not cached: ' + key)
  const host = new URL(url).host
  const body = await slot(host, async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: '*/*' } })
        if (r.status === 404 || r.status === 204) return new Uint8Array(0)
        if (r.ok) {
          const bytes = new Uint8Array(await r.arrayBuffer())
          if (!validate || validate(bytes)) return bytes
          if (attempt >= ATTEMPTS) throw Error('Invalid body after ' + ATTEMPTS + ' attempts: ' + url)
        } else if (r.status !== 429 && r.status < 500) throw Object.assign(Error(r.status + ' ' + url), { fatal: true })
      } catch (e) {
        if ((e as { fatal?: boolean }).fatal || attempt >= ATTEMPTS) throw e
      }
      if (attempt >= ATTEMPTS) throw Error('Gave up after ' + ATTEMPTS + ' attempts: ' + url)
      stats.retries++
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt))
    }
  })
  const bytes = body.length > 2 && body[0] === 0x1f && body[1] === 0x8b ? new Uint8Array(gunzipSync(body)) : body
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file + '.part', bytes)
  renameSync(file + '.part', file)
  stats.network++
  stats.bytes += bytes.length
  return bytes
}

/** Run `task` over `items` with bounded parallelism, preserving input order in the result. */
export async function mapLimit<T, R>(items: T[], limit: number, task: (item: T, i: number) => Promise<R>) {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await task(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}
