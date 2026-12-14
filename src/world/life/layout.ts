import { rng } from '../../model/offers'
import type { Link } from './roads'

/** Pure street-layout decisions shared by the surface builder, furniture and parking (no Three.js, runs in Node). */

/** Width of the concrete gutter pan beside each kerb (m). */
export const gutterWidth = 0.42
/** Kerb opening of a driveway and the flare on each side where the kerb drops (m). */
export const drivewayWidth = 3.4
export const drivewayFlare = 0.9
/** Width of a painted bike lane (m), measured from the gutter line. */
export const bikeLaneWidth = 1.55

const cache = new WeakMap<Link, [number, number][][]>()
/** Driveway openings along one side of a residential street (right of a→b = 1): along-distance intervals of the
 * kerb opening, flares excluded, sorted and at least 9 m apart. Only minor streets with room between junctions. */
export function driveways(l: Link, side: 1 | -1): [number, number][] {
  let both = cache.get(l)
  if (!both) cache.set(l, (both = []))
  const k = side > 0 ? 0 : 1
  if (both[k]) return both[k]
  const out: [number, number][] = []
  if (l.cls === 0 && l.a !== l.b) {
    const start = l.setA + 9,
      end = l.length - l.setB - 9
    const r = rng(l.id * 7919 + (side > 0 ? 17 : 29))
    for (let m = start + 4 + r() * 14; m + drivewayWidth < end; m += drivewayWidth + 9 + r() * 24) {
      if (r() < 0.25) continue
      out.push([m, m + drivewayWidth])
    }
  }
  both[k] = out
  return out
}
/** Kerb height factor (0 … 1 of the full kerb) at along-distance m on one side: 0.2 across a driveway, ramping over
 * the flares. */
export function kerbScale(l: Link, side: 1 | -1, m: number) {
  let k = 1
  for (const [a, b] of driveways(l, side)) {
    if (m < a - drivewayFlare || m > b + drivewayFlare) continue
    const t = m < a ? (a - m) / drivewayFlare : m > b ? (m - b) / drivewayFlare : 0
    k = Math.min(k, 0.2 + 0.8 * t)
  }
  return k
}
/** Whether a point along one side lies in a driveway opening (flares included), for parking and furniture. */
export function inDriveway(l: Link, side: 1 | -1, m: number, pad = 0) {
  for (const [a, b] of driveways(l, side)) if (m > a - drivewayFlare - pad && m < b + drivewayFlare + pad) return true
  return false
}
/** Side of a collector carrying a painted bike lane in place of its parking lane (0 = none). Every third collector,
 * on the right of a→b, so cyclists ride with traffic. */
export function bikeLaneSide(l: Link): 0 | 1 | -1 {
  return l.cls === 1 && l.length > 60 && l.id % 3 === 0 ? 1 : 0
}
/** Centre offset of the innermost travel lane from the road centre (m), for tyre wear and oil bands. */
export function laneCentre(l: Link) {
  const a = l.offsets[0][0] ?? 0,
    b = l.offsets[1][0] ?? 0
  if (l.oneway) return 3.4
  return a && b ? (a + b) / 2 : a || b || 1.8
}
