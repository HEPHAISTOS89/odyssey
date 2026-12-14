import type { Poi, PoiKind } from '../../src/model/world'
import { lonlat, type LonLat } from './frame'
import { num, str, type Feature } from './vector'

export const KINDS: PoiKind[] = [
  'grocery',
  'gym',
  'cafe',
  'restaurant',
  'bar',
  'park',
  'school',
  'clinic',
  'pharmacy',
  'library',
  'transit',
]

/** OpenMapTiles poi class/subclass → kind and priority (0 best). The OpenMapTiles schema has no
 * leisure=fitness_centre, so gyms come from sports centres and sport-tagged studios. */
const RULES: [RegExp, PoiKind, number][] = [
  [/^grocery\/supermarket$/, 'grocery', 0],
  [/^grocery\/(greengrocer|marketplace)$/, 'grocery', 1],
  [/^shop\/convenience$/, 'grocery', 2],
  [/^grocery\/deli$/, 'grocery', 3],
  [/^(fitness|fitness_centre|gym|crossfit)\//, 'gym', 0],
  [/^sports_centre\//, 'gym', 1],
  [/^(yoga|pilates|climbing|boxing|judo|karate|taekwondo|martial_arts|gymnastics|multi)\//, 'gym', 1],
  [/^cafe\/cafe$/, 'cafe', 0],
  [/^shop\/coffee$/, 'cafe', 1],
  [/^restaurant\//, 'restaurant', 0],
  [/^fast_food\//, 'restaurant', 1],
  [/^bar\/bar$|^beer\/pub$/, 'bar', 0],
  [/^bar\/nightclub$|^beer\/biergarten$/, 'bar', 1],
  [/^park\/park$/, 'park', 0],
  [/^school\/school$|^college\/(university|college)$/, 'school', 0],
  [/^school\/kindergarten$/, 'school', 2],
  [/^hospital\/(clinic|hospital)$|^doctors\//, 'clinic', 0],
  [/^dentist\//, 'clinic', 2],
  [/^pharmacy\/|^shop\/chemist$/, 'pharmacy', 0],
  [/^library\/library$/, 'library', 0],
  [/^railway\/(station|halt|subway|light_rail)$/, 'transit', 0],
  [/^railway\/tram_stop$|^bus\/bus_station$|^ferry_terminal\//, 'transit', 1],
  [/^entrance\/subway_entrance$|^aerialway\/station$/, 'transit', 2],
  [/^bus\/bus_stop$/, 'transit', 3],
]

/** Per-kind share of the cap; slots a kind cannot fill pass to the others. */
const QUOTA: Record<PoiKind, number> = {
  grocery: 60,
  gym: 45,
  cafe: 70,
  restaurant: 130,
  bar: 50,
  park: 60,
  school: 45,
  clinic: 40,
  pharmacy: 30,
  library: 15,
  transit: 55,
}
const NOT_GYM = /bowling|golf|billiard|skate|kayak|swim school|tennis|pickleball|futsal/i
const MERGE = (k: PoiKind) => (k === 'transit' ? 250 : 80)

export function poiKind(cls: string, subclass: string): [PoiKind, number] | null {
  const key = cls + '/' + subclass
  for (const [re, kind, priority] of RULES) if (re.test(key)) return [kind, priority]
  return null
}

interface Candidate {
  k: PoiKind
  n: string
  x: number
  z: number
  priority: number
  rank: number
}

/** Code-point order: locale collation would make the output depend on the build machine. */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** Named places inside the square, de-duplicated (same kind and name within MERGE metres), then chosen
 * kind by kind, best priority tier first, round-robin over an 8×8 grid of the square within a tier so
 * every district keeps nearby places. */
export function selectPois(center: LonLat, span: number, tiles: Feature[], cap = 600) {
  const half = span / 2
  const raw: Candidate[] = []
  for (const f of tiles) {
    if (f.layer !== 'poi' || f.type !== 1) continue
    const n = (str(f.props, 'name') || str(f.props, 'name:latin') || str(f.props, 'name_en')).trim()
    if (!n) continue
    const hit = poiKind(str(f.props, 'class'), str(f.props, 'subclass'))
    if (!hit || (hit[0] === 'gym' && NOT_GYM.test(n))) continue
    const [x, z] = f.parts[0][0]
    if (Math.abs(x) > half || Math.abs(z) > half) continue
    raw.push({ k: hit[0], n, x, z, priority: hit[1], rank: num(f.props, 'rank') })
  }
  raw.sort((a, b) => a.priority - b.priority || a.rank - b.rank || cmp(a.n, b.n) || a.x - b.x || a.z - b.z)
  const kept: Candidate[] = []
  const seen = new Map<string, Candidate[]>()
  for (const c of raw) {
    const key = c.k + ':' + normal(c.n)
    const same = seen.get(key) ?? []
    if (same.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < MERGE(c.k))) continue
    same.push(c)
    seen.set(key, same)
    kept.push(c)
  }
  const found: Record<string, number> = {}
  for (const c of kept) found[c.k] = (found[c.k] ?? 0) + 1

  const cells = 8,
    tiers = 4
  const queues = new Map<PoiKind, Candidate[][]>()
  for (const k of KINDS) queues.set(k, Array.from({ length: tiers * cells * cells }, () => []))
  for (const c of kept) {
    const ci = Math.min(cells - 1, Math.floor(((c.x + half) / span) * cells)),
      cj = Math.min(cells - 1, Math.floor(((c.z + half) / span) * cells))
    queues.get(c.k)![(c.priority * cells + cj) * cells + ci].push(c)
  }
  const cursor = new Map<PoiKind, number>(KINDS.map((k) => [k, 0]))
  const next = (k: PoiKind) => {
    const q = queues.get(k)!
    for (let t = 0; t < tiers; t++) {
      const tier = q.slice(t * cells * cells, (t + 1) * cells * cells)
      if (!tier.some((cell) => cell.length)) continue
      for (;;) {
        const cell = tier[cursor.get(k)! % tier.length]
        cursor.set(k, cursor.get(k)! + 1)
        if (cell.length) return cell.shift()!
      }
    }
    return null
  }
  const chosen: Candidate[] = []
  for (const k of KINDS)
    for (let i = 0; i < QUOTA[k] && chosen.length < cap; i++) {
      const c = next(k)
      if (!c) break
      chosen.push(c)
    }
  for (let progress = true; progress && chosen.length < cap; ) {
    progress = false
    for (const k of KINDS) {
      if (chosen.length >= cap) break
      const c = next(k)
      if (c) (chosen.push(c), (progress = true))
    }
  }
  const order = new Map(KINDS.map((k, i) => [k, i]))
  chosen.sort((a, b) => order.get(a.k)! - order.get(b.k)! || cmp(a.n, b.n) || a.x - b.x || a.z - b.z)
  const pois: Poi[] = chosen.map((c) => {
    const [lon, lat] = lonlat(center, c.x, c.z)
    return { k: c.k, n: c.n, p: [round6(lon), round6(lat)] }
  })
  return { pois, found }
}

export const round6 = (v: number) => Math.round(v * 1e6) / 1e6
