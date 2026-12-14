/** Colours for canvas drawing, read from the CSS tokens in src/base.css so a canvas uses the same values as the
 * stylesheets. `alpha` returns the token as rgba. */
const cache = new Map<string, string>()
export function token(name: string, alpha = 1): string {
  const key = name + alpha
  const hit = cache.get(key)
  if (hit) return hit
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  let out = raw
  if (alpha < 1 && /^#[0-9a-f]{6}$/i.test(raw)) {
    const n = parseInt(raw.slice(1), 16)
    out = `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
  }
  cache.set(key, out)
  return out
}
/** The token's sRGB value as a number, for the 3D layer. */
export function tokenHex(name: string): number {
  const v = token(name)
  const ref = /^var\((--[\w-]+)\)$/.exec(v)
  if (ref) return tokenHex(ref[1])
  return parseInt(v.replace('#', ''), 16)
}
export const lifeTokens = ['--life-a', '--life-b', '--life-c', '--life-d'] as const
export const lifeClass = (i: number) => 'life-' + 'abcd'[i]
