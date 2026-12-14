import { local, type City, type Geo, type Offer, type XY } from './offers'
import type { Means, Router, Trip } from './route'
import { RATES, stateOf } from './finance'
import { CH, draw, normal, pick } from './draw'
import { DEPOSITS } from './rules'

export type UnitKind = 'room' | 'studio' | 'one' | 'two' | 'three' | 'house'
export const unitKinds: UnitKind[] = ['room', 'studio', 'one', 'two', 'three', 'house']
export const unitNames: Record<UnitKind, string> = {
  room: 'Room in a shared home',
  studio: 'Studio',
  one: 'One-bedroom',
  two: 'Two-bedroom',
  three: 'Three-bedroom',
  house: 'Family house',
}
export const bedroomsOf: Record<UnitKind, number> = { room: 1, studio: 0, one: 1, two: 2, three: 3, house: 3 }

/** Every listing is synthetic: authored scenario homes or hedonic-model listings placed on real OSM building
 * footprints. None is an actual vacancy, price or address. */
export interface Listing {
  id: string
  synthetic: true
  origin: 'authored' | 'hedonic'
  provenance: string
  name: string
  kind: UnitKind
  bedrooms: number
  /** Housemates sharing the home besides the renter (rooms only). */
  shared: number
  sqm: number
  /** Monthly rent paid by the renter, integer cents. */
  rent: number
  /** Security deposit asked before credit adjustments, cents. */
  deposit: number
  /** Lease length in months. */
  lease: number
  furnished: boolean
  utilities: boolean
  parking: boolean
  building: { index: number; height: number; floors: number; footprint: number }
  point: XY
  lonlat: XY
  node: number
  /** Straight-line metres to the nearest transit stop, park and water; jobs is a 0–1 accessibility index. */
  access: { transit: number; line: string; park: number; water: number; jobs: number }
  /** Hedonic decomposition: ln(rent) = ln(base) + Σ terms. For authored homes the rent is the scenario's and
   * `model` is what the hedonic model would have asked. */
  hedonic: { base: number; model: number; terms: { factor: string; log: number }[] }
  /** Index in Offer.homes for authored homes. */
  home?: number
}

/** Hedonic rent model, version 1 — authored coefficients, not fitted to market data:
 * ln R = ln B[city][kind] + size·ln(m²/typical) + jobs·(J − ½) − transit·min(1, d_stop/800 m)
 *      + park·exp(−d_park/150 m) + water·exp(−d_water/250 m) + storey·min(floors − 1, 40)·[floors ≥ 4]
 *      + building·clamp(ln(footprint / 500 m²), −1, 2)
 *      + furnished·[furnished] + lease[months] + σ·ε,   ε ~ N(0, 1) seeded per listing.
 * J is floor area (footprint × storeys, a proxy for jobs and activity, not employment data) within an
 * exponential 800 m kernel, scaled 0–1 over the city. Base rents are monthly dollars at typical size. */
export const HEDONIC = {
  version: 1,
  typical: { room: 14, studio: 36, one: 55, two: 85, three: 115, house: 140 } as Record<UnitKind, number>,
  base: {
    seattle: { room: 1150, studio: 1750, one: 2250, two: 3100, three: 3900, house: 4200 },
    dallas: { room: 800, studio: 1250, one: 1550, two: 2000, three: 2500, house: 2600 },
    nyc: { room: 1700, studio: 3100, one: 4100, two: 5600, three: 7000, house: 7500 },
    sf: { room: 1500, studio: 2500, one: 3200, two: 4400, three: 5600, house: 6000 },
    chicago: { room: 1000, studio: 1500, one: 2000, two: 2700, three: 3300, house: 3500 },
  } as Record<City, Record<UnitKind, number>>,
  size: 0.55,
  jobs: 0.18,
  transit: 0.06,
  park: 0.05,
  water: 0.08,
  storey: 0.004,
  building: 0.03,
  furnished: 0.07,
  lease: { 1: 0.15, 3: 0.08, 6: 0.03, 12: 0 } as Record<number, number>,
  sigma: 0.07,
  kernel: 800,
  /** Unit mix by building form, furnished share and lease mix: authored. */
  mix: {
    tower: [0.1, 0.28, 0.34, 0.22, 0.06, 0],
    small: [0.3, 0, 0, 0.15, 0.2, 0.35],
    low: [0.2, 0.2, 0.3, 0.3, 0, 0],
  },
  furnishedShare: { room: 0.7, studio: 0.35, one: 0.2, two: 0.1, three: 0.05, house: 0.05 } as Record<
    UnitKind,
    number
  >,
  parkingShare: { seattle: 0.3, dallas: 0.7, nyc: 0.05, sf: 0.2, chicago: 0.25 } as Record<City, number>,
}

const area = (p: XY[]) => {
  let a = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1])
  return Math.abs(a / 2)
}
const centroid = (p: XY[]): XY => {
  let x = 0,
    y = 0,
    a = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]
    x += (p[j][0] + p[i][0]) * f
    y += (p[j][1] + p[i][1]) * f
    a += f
  }
  if (Math.abs(a) < 1e-9)
    return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
  return [x / (3 * a), y / (3 * a)]
}
function inside(q: XY, p: XY[]) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i][1] > q[1] !== p[j][1] > q[1] &&
      q[0] < ((p[j][0] - p[i][0]) * (q[1] - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
    )
      c = !c
  return c
}
/** Distance in metres from q to the nearest polygon (0 inside one). */
export function distanceTo(q: XY, polys: XY[][]) {
  let best = Infinity
  for (const p of polys) {
    if (p.length >= 3 && inside(q, p)) return 0
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j][0],
        ay = p[j][1],
        dx = p[i][0] - ax,
        dy = p[i][1] - ay
      const l = dx * dx + dy * dy
      const t = l > 0 ? Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / l)) : 0
      const d = (q[0] - ax - t * dx) ** 2 + (q[1] - ay - t * dy) ** 2
      if (d < best) best = d
    }
  }
  return Math.sqrt(best)
}
export function lonlat(center: XY, p: XY): XY {
  return [center[0] + p[0] / (111320 * Math.cos((center[1] * Math.PI) / 180)), center[1] - p[1] / 111320]
}

export interface HousingContext {
  offer: Offer
  geo: Geo
  router: Router
  /** Transit stops in local metres with a line name. */
  stops: { point: XY; line: string }[]
}
interface Footprint {
  index: number
  point: XY
  footprint: number
  height: number
  floors: number
}
/** Jobs accessibility surface: floor area on a 120 m grid convolved with exp(−d / kernel), scaled to 0–1. */
function jobsSurface(buildings: Footprint[]) {
  const cell = 120,
    half = 24,
    side = half * 2
  const mass = new Float64Array(side * side)
  for (const b of buildings) {
    const i = Math.floor(b.point[0] / cell) + half,
      j = Math.floor(b.point[1] / cell) + half
    if (i >= 0 && j >= 0 && i < side && j < side) mass[j * side + i] += b.footprint * b.floors
  }
  const reach = Math.ceil((HEDONIC.kernel * 3) / cell),
    out = new Float64Array(side * side)
  const kernel: number[] = []
  for (let dj = -reach; dj <= reach; dj++)
    for (let di = -reach; di <= reach; di++)
      kernel.push(Math.exp(-(Math.hypot(di, dj) * cell) / HEDONIC.kernel))
  let max = 0
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      let s = 0,
        k = 0
      for (let dj = -reach; dj <= reach; dj++)
        for (let di = -reach; di <= reach; di++, k++) {
          const x = i + di,
            y = j + dj
          if (x >= 0 && y >= 0 && x < side && y < side) s += mass[y * side + x] * kernel[k]
        }
      out[j * side + i] = s
      if (s > max) max = s
    }
  return (p: XY) => {
    const i = Math.min(side - 1, Math.max(0, Math.floor(p[0] / cell) + half)),
      j = Math.min(side - 1, Math.max(0, Math.floor(p[1] / cell) + half))
    return max > 0 ? out[j * side + i] / max : 0
  }
}

/** Hedonic terms for one unit; `z` is the seeded unobserved-quality draw. */
export function hedonicRent(
  city: City,
  unit: {
    kind: UnitKind
    sqm: number
    floors: number
    furnished: boolean
    lease: number
    footprint?: number
  },
  access: { transit: number; park: number; water: number; jobs: number },
  z = 0,
) {
  const h = HEDONIC,
    base = h.base[city][unit.kind]
  const terms = [
    { factor: 'size', log: h.size * Math.log(unit.sqm / h.typical[unit.kind]) },
    { factor: 'jobs access', log: h.jobs * (access.jobs - 0.5) },
    { factor: 'transit distance', log: -h.transit * Math.min(1, access.transit / 800) },
    { factor: 'park nearby', log: h.park * Math.exp(-access.park / 150) },
    { factor: 'water nearby', log: h.water * Math.exp(-access.water / 250) },
    { factor: 'storey premium', log: unit.floors >= 4 ? h.storey * Math.min(unit.floors - 1, 40) : 0 },
    {
      factor: 'building size',
      log: unit.footprint ? h.building * Math.max(-1, Math.min(2, Math.log(unit.footprint / 500))) : 0,
    },
    { factor: 'furnished', log: unit.furnished ? h.furnished : 0 },
    { factor: 'short lease', log: h.lease[unit.lease] ?? 0 },
    { factor: 'unobserved quality', log: h.sigma * z },
  ]
  const ln = Math.log(base) + terms.reduce((s, t) => s + t.log, 0)
  return { base: base * 100, rent: Math.round(Math.exp(ln) / 5) * 500, terms }
}

/** Synthesise `count` listings from the city's building footprints (spatially stratified, seeded) plus the
 * offer's authored homes, which keep their scenario rents. Deterministic in (offer, geo, seed). */
export function synthesize(ctx: HousingContext, opts: { count?: number; seed?: number } = {}): Listing[] {
  const { offer, geo, router } = ctx,
    city = offer.id,
    seed = opts.seed ?? 1,
    count = opts.count ?? 300
  const center = offer.center,
    xy = (p: XY) => local(center, p)
  const parks = geo.parks.map((p) => p.map(xy)),
    water = geo.water.map((p) => p.map(xy))
  const all: Footprint[] = geo.buildings.map((b, index) => {
    const p = b.p.map(xy),
      floors = b.h > 0 ? Math.max(1, Math.round(b.h / 3.2)) : 2
    return { index, point: centroid(p), footprint: area(p), height: b.h, floors }
  })
  const jobs = jobsSurface(all)
  const nearestStop = (q: XY) => {
    let best = Infinity,
      line = ''
    for (const s of ctx.stops) {
      const d = Math.hypot(s.point[0] - q[0], s.point[1] - q[1])
      if (d < best) {
        best = d
        line = s.line
      }
    }
    return { transit: best, line }
  }
  const accessAt = (q: XY) => ({
    ...nearestStop(q),
    park: distanceTo(q, parks),
    water: distanceTo(q, water),
    jobs: jobs(q),
  })
  const state = stateOf[city],
    cap = DEPOSITS[city]?.value.months ?? RATES.depositCapMonths.value[state]
  const out: Listing[] = []
  offer.homes.forEach((h, i) => {
    const point = xy(h.point),
      kind: UnitKind = h.kind === 'Studio' ? 'studio' : 'room'
    const sqm = kind === 'studio' ? 38 : h.kind === 'Shared loft' ? 16 : 13
    const access = accessAt(point)
    const model = hedonicRent(city, { kind, sqm, floors: 4, furnished: true, lease: 3 }, access)
    out.push({
      id: `${city}-home-${i}`,
      synthetic: true,
      origin: 'authored',
      provenance: 'Authored scenario home (fictional; not an actual listing).',
      name: h.name + ' · ' + h.kind,
      kind,
      bedrooms: bedroomsOf[kind],
      shared: kind === 'room' ? (h.kind === 'Shared loft' ? 2 : 1) : 0,
      sqm,
      rent: h.rent * 100,
      deposit: h.rent * 100,
      lease: 3,
      furnished: true,
      utilities: false,
      parking: false,
      building: { index: -1, height: 0, floors: 4, footprint: 0 },
      point,
      lonlat: h.point,
      node: router.nearest(point),
      access,
      hedonic: { base: model.base, model: model.rent, terms: model.terms },
      home: i,
    })
  })
  // Spatially stratified sample: shuffle 250 m cells and the footprints inside each, then take one per cell per round.
  const cells = new Map<number, Footprint[]>()
  for (const b of all) {
    if (b.footprint < 40 || b.footprint > 6000 || b.height > 320) continue
    if (Math.hypot(b.point[0], b.point[1]) > 2600) continue
    const node = router.nearest(b.point),
      q = router.nodes[node]
    if (Math.hypot(q[0] - b.point[0], q[1] - b.point[1]) > 150) continue
    const c = Math.floor(b.point[0] / 250 + 64) * 256 + Math.floor(b.point[1] / 250 + 64)
    const list = cells.get(c)
    if (list) list.push(b)
    else cells.set(c, [b])
  }
  const order = [...cells.keys()].sort(
    (a, b) => draw(seed, CH.building, a) - draw(seed, CH.building, b) || a - b,
  )
  for (const c of order)
    cells
      .get(c)!
      .sort((a, b) => draw(seed, CH.listing, a.index) - draw(seed, CH.listing, b.index) || a.index - b.index)
  const chosen: Footprint[] = []
  for (let round = 0; chosen.length < count; round++) {
    let any = false
    for (const c of order) {
      const b = cells.get(c)![round]
      if (!b) continue
      any = true
      chosen.push(b)
      if (chosen.length >= count) break
    }
    if (!any) break
  }
  chosen.forEach((b, n) => {
    const u = (ch: number, k = 0) => draw(seed, ch, b.index, k)
    const form =
      b.floors >= 4
        ? HEDONIC.mix.tower
        : b.floors <= 3 && b.footprint <= 250
          ? HEDONIC.mix.small
          : HEDONIC.mix.low
    const kind = unitKinds[pick(u(CH.kind), form)]
    const sqm = Math.round(
      HEDONIC.typical[kind] * Math.min(1.6, Math.max(0.6, Math.exp(0.15 * normal(seed, CH.size, b.index)))),
    )
    const furnished = u(CH.furnish) < HEDONIC.furnishedShare[kind]
    const lease =
      kind === 'room'
        ? [1, 3, 6, 12][pick(u(CH.lease), [0.15, 0.3, 0.3, 0.25])]
        : kind === 'studio' || kind === 'one'
          ? [3, 6, 12][pick(u(CH.lease), [0.15, 0.25, 0.6])]
          : [6, 12][pick(u(CH.lease), [0.2, 0.8])]
    const access = accessAt(b.point)
    const unit = { kind, sqm, floors: b.floors, furnished, lease, footprint: b.footprint }
    const model = hedonicRent(city, unit, access, normal(seed, CH.noise, b.index))
    const months = cap ?? (u(CH.deposit) < 0.3 ? 1.5 : 1)
    const label = `${unitNames[kind]}, ${sqm} m², ${b.floors}-storey building${access.transit < 600 ? ', ' + Math.round(access.transit / 10) * 10 + ' m to ' + access.line : ''}`
    out.push({
      id: `${city}-${String(n).padStart(3, '0')}`,
      synthetic: true,
      origin: 'hedonic',
      provenance: `Synthetic listing: hedonic rent model v${HEDONIC.version} on OpenStreetMap footprint #${b.index} (© OpenStreetMap contributors). Not an actual vacancy or price.`,
      name: label,
      kind,
      bedrooms: bedroomsOf[kind],
      shared: kind === 'room' ? 1 + Math.floor(u(CH.share) * 3) : 0,
      sqm,
      rent: model.rent,
      deposit: Math.round((model.rent * months) / 100) * 100,
      lease,
      furnished,
      utilities: kind === 'room' && u(CH.utilities) < 0.6,
      parking: u(CH.parking) < HEDONIC.parkingShare[city] * (kind === 'house' ? 1.3 : 1),
      building: { index: b.index, height: b.height, floors: b.floors, footprint: Math.round(b.footprint) },
      point: b.point,
      lonlat: lonlat(center, b.point),
      node: router.nearest(b.point),
      access,
      hedonic: { base: model.base, model: model.rent, terms: model.terms },
    })
  })
  return out
}

export interface Weights {
  rent: number
  commute: number
  space: number
  green: number
  transit: number
}
export const defaultWeights: Weights = { rent: 0.4, commute: 0.3, space: 0.15, green: 0.075, transit: 0.075 }
export interface Query {
  maxRent?: number
  minRent?: number
  kinds?: UnitKind[]
  minBedrooms?: number
  minSqm?: number
  furnished?: boolean
  maxLease?: number
  minLease?: number
  /** No housemates. */
  private?: boolean
  parking?: boolean
  maxDeposit?: number
  /** People who will live in the unit; rooms house one. */
  occupants?: number
  origin?: 'authored' | 'hedonic'
  commute?: { to: number; means: Means; maxMinutes?: number; at?: number; trip?: Trip }
  weights?: Partial<Weights>
  limit?: number
}
export interface Part {
  key: keyof Weights
  /** Raw value: cents, minutes, m² per person or metres. */
  value: number
  /** 0–1 utility; higher is better. */
  utility: number
  weight: number
  contribution: number
}
export interface Match {
  listing: Listing
  rank: number
  score: number
  commute: number | null
  parts: Part[]
  why: string
  versus: string
}
export interface Search {
  matches: Match[]
  considered: number
  passed: number
  rejected: Record<string, number>
}
const fields = new WeakMap<Router, Map<string, Float64Array>>()
/** Commute minutes from every listing to node `to`, aligned with `listings`; cached per router and query. */
export function commuteTimes(
  router: Router,
  listings: Listing[],
  to: number,
  means: Means,
  at = 510,
  trip: Trip = {},
) {
  let cache = fields.get(router)
  if (!cache) fields.set(router, (cache = new Map()))
  // Keyed by every listing's node: two lists of one length that start alike are still different questions.
  const nodes = listings.map((l) => l.node)
  const k = [nodes.join(','), to, means, at, JSON.stringify(trip)].join('|')
  let f = cache.get(k)
  if (!f) {
    f = router.field(to, means, { toward: true, at, trip, nodes })
    cache.set(k, f)
  }
  return f
}
const dollars = (c: number) => '$' + Math.round(c / 100).toLocaleString('en-US')
/** Hard filters, then a weighted sum of 0–1 utilities: rent min–max scaled over the matches (cheapest = 1),
 * commute 1 − min/60, space min(1, m² per person / 40), green exp(−park m / 300), transit exp(−stop m / 400).
 * Each match explains its score part by part and against the next-ranked match. */
export function search(listings: Listing[], router: Router, q: Query = {}): Search {
  const rejected: Record<string, number> = {}
  const reject = (why: string) => ((rejected[why] = (rejected[why] ?? 0) + 1), false)
  const occupants = q.occupants ?? 1
  const times = q.commute
    ? commuteTimes(router, listings, q.commute.to, q.commute.means, q.commute.at, q.commute.trip)
    : null
  const pass: { l: Listing; commute: number | null }[] = []
  listings.forEach((l, i) => {
    const commute = times ? times[i] : null
    const ok =
      (q.origin === undefined || l.origin === q.origin || reject('origin')) &&
      (q.maxRent === undefined || l.rent <= q.maxRent || reject('rent')) &&
      (q.minRent === undefined || l.rent >= q.minRent || reject('rent')) &&
      (!q.kinds || q.kinds.includes(l.kind) || reject('kind')) &&
      (q.minBedrooms === undefined || l.bedrooms >= q.minBedrooms || reject('bedrooms')) &&
      (q.minSqm === undefined || l.sqm >= q.minSqm || reject('size')) &&
      (q.furnished === undefined || l.furnished === q.furnished || reject('furnished')) &&
      (q.maxLease === undefined || l.lease <= q.maxLease || reject('lease')) &&
      (q.minLease === undefined || l.lease >= q.minLease || reject('lease')) &&
      (!q.private || l.shared === 0 || reject('private')) &&
      (!q.parking || l.parking || reject('parking')) &&
      (q.maxDeposit === undefined || l.deposit <= q.maxDeposit || reject('deposit')) &&
      (occupants <= 1 ||
        (l.kind !== 'room' && Math.max(1, l.bedrooms) * 2 >= occupants) ||
        reject('occupants')) &&
      (commute === null ||
        q.commute?.maxMinutes === undefined ||
        commute <= q.commute.maxMinutes ||
        reject('commute'))
    if (ok) pass.push({ l, commute })
  })
  const w = { ...defaultWeights, ...q.weights }
  const total = w.rent + w.commute + w.space + w.green + w.transit || 1
  const rents = pass.map((p) => p.l.rent)
  const lo = Math.min(...rents),
    hi = Math.max(...rents)
  const scored = pass.map(({ l, commute }) => {
    const parts: Part[] = []
    const add = (key: keyof Weights, value: number, utility: number) =>
      parts.push({ key, value, utility, weight: w[key] / total, contribution: (w[key] / total) * utility })
    add('rent', l.rent, hi > lo ? (hi - l.rent) / (hi - lo) : 1)
    add('commute', commute ?? 0, commute === null ? 0.5 : Math.max(0, 1 - commute / 60))
    const space = l.sqm / (l.kind === 'room' ? 1 : occupants)
    add('space', space, Math.min(1, space / 40))
    add('green', l.access.park, Math.exp(-l.access.park / 300))
    add('transit', l.access.transit, Math.exp(-l.access.transit / 400))
    return { listing: l, commute, parts, score: parts.reduce((s, p) => s + p.contribution, 0) }
  })
  scored.sort(
    (a, b) => b.score - a.score || a.listing.rent - b.listing.rent || (a.listing.id < b.listing.id ? -1 : 1),
  )
  const limit = q.limit ?? 20
  const matches: Match[] = scored.slice(0, limit).map((s, i) => {
    const share = (f: (r: number) => boolean) => rents.filter(f).length / Math.max(1, rents.length)
    const pct = share((r) => r < s.listing.rent),
      above = share((r) => r > s.listing.rent)
    const bits = [
      `${dollars(s.listing.rent)}/mo (${pct < 0.5 ? 'cheaper than ' + Math.round(above * 100) + '%' : 'dearer than ' + Math.round(pct * 100) + '%'} of matches)`,
      s.commute === null ? 'no commute target' : `${s.commute} min ${q.commute!.means} commute`,
      `${s.listing.sqm} m²${s.listing.shared ? ' with ' + s.listing.shared + ' housemate' + (s.listing.shared > 1 ? 's' : '') : ''}`,
      `park ${Math.round(s.listing.access.park)} m`,
      `stop ${Math.round(s.listing.access.transit)} m`,
    ]
    const next = scored[i + 1]
    let versus = 'Lowest-ranked match.'
    if (next) {
      const diffs = s.parts
        .map((p, k) => ({ key: p.key, d: p.contribution - next.parts[k].contribution }))
        .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
      const ahead = diffs.filter((d) => d.d > 0.0005).slice(0, 2),
        behind = diffs.filter((d) => d.d < -0.0005).slice(0, 2)
      versus =
        `Ahead of #${i + 2} by ${(s.score - next.score).toFixed(3)}` +
        (ahead.length ? ' on ' + ahead.map((d) => `${d.key} (+${d.d.toFixed(3)})`).join(', ') : '') +
        (behind.length ? '; behind on ' + behind.map((d) => `${d.key} (${d.d.toFixed(3)})`).join(', ') : '') +
        '.'
    }
    return {
      listing: s.listing,
      rank: i + 1,
      score: s.score,
      commute: s.commute,
      parts: s.parts,
      why: bits.join(' · '),
      versus,
    }
  })
  return { matches, considered: listings.length, passed: pass.length, rejected }
}
