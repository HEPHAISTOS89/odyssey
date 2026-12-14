import { local, type Geo, type Offer, type XY } from './offers'
import { track, type Network, type Track, type Transport } from './graph'
import { departure, type Journey, type Leg } from './sim'
import { elevationAt, type World } from './world'
import { RATES } from './finance'
import { FARES, inside, zonesFor } from './rules'

/** How a trip is made. Combinations: bike or walk to transit; ride-hail is a costed door-to-door fallback. */
export type Means = 'walk' | 'bike' | 'car' | 'transit' | 'bike+transit' | 'ride'
export const allMeans: Means[] = ['walk', 'bike', 'car', 'transit', 'bike+transit', 'ride']
export const meansNames: Record<Means, string> = {
  walk: 'Walk',
  bike: 'Bike',
  car: 'Drive',
  transit: 'Transit',
  'bike+transit': 'Bike + transit',
  ride: 'Ride-hail',
}
/** Street modes with their own shortest-path trees. */
export type Street = 'walk' | 'bike' | 'car'
const streets: Street[] = ['walk', 'bike', 'car']
export const streetOf: Record<Means, Street> = {
  walk: 'walk',
  bike: 'bike',
  car: 'car',
  ride: 'car',
  transit: 'walk',
  'bike+transit': 'bike',
}

/** Level-ground paces in metres per minute. Walk and car without road classes are the original engine's. */
export const WALK = 79
export const BIKE = 248
export const CAR = 382
/** Driving pace by road class (0 minor, 1 collector, 2 arterial, 3 motorway, 4 path, 5 rail), m/min.
 * Paths and rail stay in the graph for connectivity at a crawl, they are not legal drives. */
export const carPace = [330, 420, 520, 900, 60, 60]
/** Time multiplier for walking and cycling on edges without a footway or bikeway (motorway, rail). */
export const offStreet = [1, 1, 1, 3, 1, 3]
export const CAR_READY = 6
export const BIKE_LOCK = 2

/** Tobler's hiking function v = 6·exp(−3.5·|S + 0.05|) km/h, normalised to 1 on level ground, so walking
 * speed is WALK · tobler(S) for grade S = rise / run. */
export function tobler(grade: number) {
  return Math.exp(-3.5 * Math.abs(grade + 0.05)) / Math.exp(-0.175)
}
/** Cycling: steady-state power balance P = v·m·g·(Crr + S) + ½·ρ·CdA·v³ (still air, no drivetrain loss) with
 * m 90 kg, Crr 0.008, ρ 1.2 kg/m³, CdA 0.6 m². P on level ground is set so cruise is 18 km/h; riders raise
 * power linearly to 1.5× by a 3 % climb; descents are capped at 30 km/h. A constant stop overhead per metre
 * makes the level effective pace exactly BIKE. Returns seconds per metre. */
const M = 90,
  G = 9.81,
  CRR = 0.008,
  AIR = 0.5 * 1.2 * 0.6,
  CRUISE = 5,
  CAP = 30 / 3.6
const P_LEVEL = CRUISE * M * G * CRR + AIR * CRUISE ** 3
const STOP = 60 / BIKE - 1 / CRUISE
function cycleSpeed(grade: number) {
  const power = P_LEVEL * (grade > 0 ? 1 + 0.5 * Math.min(1, grade / 0.03) : 1)
  const a = M * G * (CRR + grade)
  let lo = 0.05,
    hi = 40
  for (let i = 0; i < 60; i++) {
    const v = (lo + hi) / 2
    if (a * v + AIR * v ** 3 < power) lo = v
    else hi = v
  }
  return Math.min(CAP, (lo + hi) / 2)
}
const cycleTable = Float64Array.from({ length: 501 }, (_, i) => 1 / cycleSpeed((i - 250) / 1000) + STOP)
export function cycling(grade: number) {
  const x = Math.max(-250, Math.min(250, grade * 1000)) + 250,
    i = Math.min(499, Math.floor(x)),
    f = x - i
  return cycleTable[i] * (1 - f) + cycleTable[i + 1] * f
}

/** Weather-dependent pace multipliers (≥ 1 slows a mode). Rain values match the original engine; the
 * others are authored: FHWA road-weather studies report a few to ~15 % lower free-flow speeds in rain. */
export interface Pace {
  walk: number
  bike: number
  car: number
}
export type Sky = 'clear' | 'rain' | 'storm' | 'snow' | 'heat'
export const skyPace: Record<Sky, Pace> = {
  clear: { walk: 1, bike: 1, car: 1 },
  rain: { walk: 1.24, bike: 1.55, car: 1.1 },
  storm: { walk: 1.4, bike: 2, car: 1.25 },
  snow: { walk: 1.5, bike: 2.5, car: 1.4 },
  heat: { walk: 1.08, bike: 1.1, car: 1 },
}
/** Driving congestion multiplier at minute `t` for a uniform draw `u`: 1 + k(t)·(0.25 + 0.5u), with k = 1 in the
 * 7:00–9:30 and 16:30–19:00 peaks and 0.3 otherwise. */
export function congestion(t: number, u: number) {
  const m = ((t % 1440) + 1440) % 1440
  const peak = (m >= 420 && m < 570) || (m >= 990 && m < 1140) ? 1 : 0.3
  return 1 + peak * (0.25 + 0.5 * u)
}

export interface Tariff {
  /** Transit fare per paid boarding, cents. */
  fare: number
  /** Minutes after the first boarding in which further boardings are free. */
  window: number
  perMeter: number
  ride: { base: number; km: number; minute: number; minimum: number; surcharge: number }
  /** Per-trip ride-hail charges by geography (local metres); a trip whose path touches the zone pays it. */
  zones?: { name: string; charge: number; polygon: XY[] }[]
}
/** The REACH engine's tariff: current fares (./rules FARES, else the scenario's), and in cities with geographic
 * ride-hail surcharges (./rules RIDE_ZONES) those replace the flat per-trip surcharge of RATES.rideHail. */
export function tariffFor(offer: Offer): Tariff {
  const fare = FARES[offer.id]?.value
  const zones = zonesFor(offer.id, offer.center)
  const ride = RATES.rideHail.value[offer.id]
  return {
    fare: fare?.fare ?? offer.fare,
    window: fare?.window ?? RATES.transferWindow.value,
    perMeter: RATES.carPerMeter.value,
    ride: zones.length ? { ...ride, surcharge: 0 } : ride,
    ...(zones.length ? { zones } : {}),
  }
}

export interface Trip {
  pace?: Pace
  /** One shared timetable slip for the whole itinerary keeps arrivals FIFO. */
  slip?: number
  /** All transit (true) or the named lines are out of service. */
  outage?: boolean | readonly string[]
  /** Ride-hail pickup wait in minutes and price multiplier. */
  wait?: number
  surge?: number
  /** bike+transit: the bike is at the origin end (default) or the destination end. */
  bike?: 'first' | 'last'
  /** Cents charged on arrival when driving (parking). */
  parking?: number
  /** Which endpoint's shortest-path tree to grow on a cache miss: the endpoint shared by many queries. */
  anchor?: 'from' | 'to'
}
export interface Itinerary extends Journey {
  means: Means
  from: number
  to: number
}
interface Tree {
  root: number
  mode: Street
  /** true: time is from every node to root and via is the first edge toward root. */
  reverse: boolean
  time: Float64Array
  via: Int32Array
}
interface Path {
  minutes: number
  track: Track
}
interface Ride {
  to: number
  via: 'rail' | 'bus'
  label: string
  duration: number
  every: number
  offset: number
  path: Track
}
interface Lines {
  stops: number[]
  rides: Ride[][]
  walk: Float64Array
}
const up = (x: number) => Math.ceil(x - 1e-9)
const key = (p: XY) => Math.round(p[0] * 2) + ':' + Math.round(p[1] * 2)

class Queue {
  key: Float64Array
  id: Int32Array
  size = 0
  constructor(capacity: number) {
    this.key = new Float64Array(capacity)
    this.id = new Int32Array(capacity)
  }
  push(id: number, k: number) {
    if (this.size === this.key.length) {
      const key = new Float64Array(this.size * 2),
        ids = new Int32Array(this.size * 2)
      key.set(this.key)
      ids.set(this.id)
      this.key = key
      this.id = ids
    }
    let i = this.size++
    while (i > 0) {
      const j = (i - 1) >> 1
      if (this.key[j] <= k) break
      this.key[i] = this.key[j]
      this.id[i] = this.id[j]
      i = j
    }
    this.key[i] = k
    this.id[i] = id
  }
  pop() {
    const top = this.id[0],
      n = --this.size,
      k = this.key[n],
      id = this.id[n]
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= n) break
      if (c + 1 < n && this.key[c + 1] < this.key[c]) c++
      if (this.key[c] >= k) break
      this.key[i] = this.key[c]
      this.id[i] = this.id[c]
      i = c
    }
    this.key[i] = k
    this.id[i] = id
    return top
  }
}

/** Multimodal router over a Network's street graph. Any node is an origin or destination: shortest-path trees
 * are grown lazily per (root, mode, direction) and kept in an LRU cache, paths per (from, to, mode). Transit is
 * the original time-dependent model (headways, offsets, slip, FIFO), entered and left on foot or by bike. */
export class Router {
  readonly n: number
  readonly nodes: XY[]
  /** CSR adjacency: out-edges of i are start[i] .. start[i+1]-1; tail/head per directed edge. */
  readonly start: Int32Array
  readonly tail: Int32Array
  readonly head: Int32Array
  readonly meters: Float64Array
  readonly inStart: Int32Array
  readonly inEdge: Int32Array
  /** Base minutes per directed edge per street mode (before weather and congestion). */
  readonly cost: Record<Street, Float64Array>
  readonly symmetric: Record<Street, boolean>
  /** Elevation per node in metres (null without terrain) and road class per edge (null without classes). */
  readonly height: Float64Array | null
  readonly roadClass: Uint8Array | null
  readonly tariff: Tariff
  capacity = 192
  private trees = new Map<number, Tree>()
  private paths = new Map<number, Path>()
  private access = new Map<number, Float64Array>()
  private egress = new Map<number, Float64Array>()
  private lines?: Lines
  private queue: Queue
  private index = new Map<string, number>()
  private grid = new Map<number, number[]>()
  private static cell = 120

  constructor(
    readonly net: Network,
    opts: { world?: World | null; geo?: Geo | null; tariff?: Tariff } = {},
  ) {
    const s = net.streets,
      n = s.nodes.length
    this.n = n
    this.nodes = s.nodes
    this.tariff = opts.tariff ?? tariffFor(net.offer)
    let m = 0
    for (const row of s.edges) m += row.length
    this.start = new Int32Array(n + 1)
    this.tail = new Int32Array(m)
    this.head = new Int32Array(m)
    this.meters = new Float64Array(m)
    for (let i = 0, e = 0; i < n; i++) {
      this.start[i] = e
      for (const [j, d] of s.edges[i]) {
        this.tail[e] = i
        this.head[e] = j
        this.meters[e++] = d
      }
    }
    this.start[n] = m
    const indeg = new Int32Array(n + 1)
    for (let e = 0; e < m; e++) indeg[this.head[e] + 1]++
    for (let i = 0; i < n; i++) indeg[i + 1] += indeg[i]
    this.inStart = indeg.slice()
    this.inEdge = new Int32Array(m)
    const fill = indeg.slice()
    for (let e = 0; e < m; e++) this.inEdge[fill[this.head[e]]++] = e
    for (let i = 0; i < n; i++) {
      this.index.set(key(this.nodes[i]), i)
      const c = this.cellOf(this.nodes[i])
      const list = this.grid.get(c)
      if (list) list.push(i)
      else this.grid.set(c, [i])
    }
    this.roadClass = this.classify(opts.geo ?? null, opts.world ?? null)
    const world = opts.world ?? null
    if (world) {
      const shift = local(net.offer.center, world.pack.center)
      this.height = Float64Array.from(this.nodes, (p) =>
        elevationAt(world.dem, p[0] - shift[0], p[1] - shift[1]),
      )
    } else this.height = null
    const walk = new Float64Array(m),
      bike = new Float64Array(m),
      car = new Float64Array(m)
    for (let e = 0; e < m; e++) {
      const d = this.meters[e],
        c = this.roadClass?.[e] ?? 0
      const grade =
        this.height && d > 1
          ? Math.max(-0.25, Math.min(0.25, (this.height[this.head[e]] - this.height[this.tail[e]]) / d))
          : 0
      walk[e] = (d / (WALK * tobler(grade))) * offStreet[c]
      bike[e] = ((d * cycling(grade)) / 60) * offStreet[c]
      car[e] = d / (this.roadClass ? carPace[c] : CAR)
    }
    this.cost = { walk, bike, car }
    this.symmetric = { walk: !this.height, bike: !this.height, car: true }
    this.queue = new Queue(m + 1)
  }

  private classify(geo: Geo | null, world: World | null) {
    const classes = world?.pack.roadClass
    if (!geo || !classes || classes.length !== geo.roads.length) return null
    const pair = new Map<number, number>(),
      n = this.n,
      center = this.net.offer.center
    geo.roads.forEach((road, r) => {
      if (road.length < 2) return
      let a = -1
      for (const point of road) {
        const b = this.index.get(key(local(center, point))) ?? -1
        if (a >= 0 && b >= 0 && a !== b) {
          const c = classes[r] ?? 0
          for (const k of [a * n + b, b * n + a]) {
            const old = pair.get(k)
            if (old === undefined || (old >= 4 && c < 4)) pair.set(k, c)
          }
        }
        a = b
      }
    })
    const out = new Uint8Array(this.tail.length)
    for (let e = 0; e < out.length; e++) out[e] = pair.get(this.tail[e] * n + this.head[e]) ?? 0
    return out
  }
  private cellOf(p: XY) {
    return Math.floor(p[0] / Router.cell + 512) * 4096 + Math.floor(p[1] / Router.cell + 512)
  }
  /** Node at exactly this point (a graph vertex), or -1. */
  nodeAt(p: XY) {
    return this.index.get(key(p)) ?? -1
  }
  /** Nearest graph node to a local point, by ring search over a uniform grid. */
  nearest(p: XY) {
    const c = Router.cell,
      cx = Math.floor(p[0] / c + 512),
      cy = Math.floor(p[1] / c + 512)
    let best = -1,
      bestD = Infinity
    for (let ring = 0; ring < 64; ring++) {
      if (best >= 0 && (ring - 1) * c > Math.sqrt(bestD)) break
      for (let x = cx - ring; x <= cx + ring; x++)
        for (let y = cy - ring; y <= cy + ring; y++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== ring) continue
          const list = this.grid.get(x * 4096 + y)
          if (!list) continue
          for (const i of list) {
            const q = this.nodes[i],
              d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
            if (d < bestD || (d === bestD && i < best)) {
              bestD = d
              best = i
            }
          }
        }
    }
    return best >= 0 ? best : this.net.streets.nearest(p)
  }
  /** Grade of directed edge e (rise / run), 0 without terrain. */
  grade(e: number) {
    if (!this.height || this.meters[e] <= 1) return 0
    return (this.height[this.head[e]] - this.height[this.tail[e]]) / this.meters[e]
  }

  private grow(root: number, mode: Street, reverse: boolean): Tree {
    const n = this.n,
      w = this.cost[mode],
      time = new Float64Array(n).fill(Infinity),
      via = new Int32Array(n).fill(-1)
    const q = this.queue,
      start = reverse ? this.inStart : this.start,
      ends = reverse ? this.tail : this.head,
      list = reverse ? this.inEdge : null
    q.size = 0
    time[root] = 0
    q.push(root, 0)
    while (q.size) {
      const d = q.key[0],
        i = q.pop()
      if (d > time[i]) continue
      for (let k = start[i], end = start[i + 1]; k < end; k++) {
        const e = list ? list[k] : k,
          j = ends[e],
          t = d + w[e]
        if (t < time[j]) {
          time[j] = t
          via[j] = e
          q.push(j, t)
        }
      }
    }
    return { root, mode, reverse, time, via }
  }
  private cached(root: number, mode: Street, reverse: boolean) {
    const k = (root * 3 + streets.indexOf(mode)) * 2 + (reverse ? 1 : 0)
    const t = this.trees.get(k)
    if (t) {
      this.trees.delete(k)
      this.trees.set(k, t)
    }
    return t
  }
  /** Shortest-path tree rooted at `root`: minutes from root to every node, or (reverse) from every node to root.
   * Symmetric costs (no terrain) answer reverse queries with the forward tree. Cost: one Dijkstra on a miss. */
  tree(root: number, mode: Street, reverse = false): Tree {
    const r = reverse && !this.symmetric[mode]
    let t = this.cached(root, mode, r)
    if (!t) {
      t = this.grow(root, mode, r)
      this.trees.set((root * 3 + streets.indexOf(mode)) * 2 + (r ? 1 : 0), t)
      if (this.trees.size > this.capacity) this.trees.delete(this.trees.keys().next().value!)
    }
    return t
  }
  /** Base minutes along the shortest street path from → to (no weather, buffers or congestion), read from the
   * tree rooted at the anchor endpoint, so the answer never depends on what happens to be cached. */
  minutes(from: number, to: number, mode: Street, anchor: 'from' | 'to' = 'to') {
    if (from === to) return 0
    return anchor === 'from' ? this.tree(from, mode).time[to] : this.tree(to, mode, true).time[from]
  }
  /** Shortest street path as a Track with its base minutes, from the anchor's tree; cached per (from, to, mode, anchor). */
  path(from: number, to: number, mode: Street, anchor: 'from' | 'to' = 'to'): Path {
    const k = ((from * this.n + to) * 3 + streets.indexOf(mode)) * 2 + (anchor === 'from' ? 1 : 0)
    const hit = this.paths.get(k)
    if (hit) return hit
    if (this.paths.size > 12000) this.paths.clear()
    const ids: number[] = []
    const forward = anchor === 'from',
      t = forward ? this.tree(from, mode) : this.tree(to, mode, true)
    if (from === to) ids.push(from)
    else if (forward) {
      for (let i = to; ; i = this.tail[t.via[i]]) {
        ids.push(i)
        if (i === from || t.via[i] < 0) break
      }
      ids.reverse()
    } else {
      // Rooted at `to`: a reverse tree (via = edge i → head) or, for symmetric costs, a forward tree (via = edge tail → i).
      for (let i = from; ; i = t.reverse ? this.head[t.via[i]] : this.tail[t.via[i]]) {
        ids.push(i)
        if (i === to || t.via[i] < 0) break
      }
    }
    const minutes = from === to ? 0 : forward ? t.time[to] : t.time[from]
    const out = { minutes, track: track(ids.map((i) => this.nodes[i])) }
    this.paths.set(k, out)
    return out
  }

  private network(): Lines {
    if (this.lines) return this.lines
    const net = this.net,
      first = net.offer.homes.length + 1
    const stops: number[] = []
    for (let h = first; h < net.venueStart; h++) stops.push(this.nodeAt(net.hubs[h]))
    const rides = stops.map((_, s) =>
      net.out[first + s]
        .filter((a) => a.via !== 'walk' && a.to >= first && a.to < net.venueStart)
        .map((a) => ({ ...a, via: a.via as 'rail' | 'bus', to: a.to - first })),
    )
    const S = stops.length,
      walk = new Float64Array(S * S)
    for (let i = 0; i < S; i++) {
      const t = this.tree(stops[i], 'walk')
      for (let j = 0; j < S; j++) walk[i * S + j] = t.time[stops[j]]
    }
    this.lines = { stops, rides, walk }
    return this.lines
  }
  /** Transit stops as graph nodes (one per line stop, in line order). */
  stops() {
    return this.network().stops
  }
  private accessTimes(from: number, mode: Street) {
    const k = from * 3 + streets.indexOf(mode)
    let a = this.access.get(k)
    if (!a) {
      if (this.access.size > 8192) this.access.clear()
      const stops = this.network().stops
      a = Float64Array.from(stops, (s) => this.tree(s, mode, true).time[from])
      this.access.set(k, a)
    }
    return a
  }
  private egressTimes(to: number, mode: Street) {
    const k = to * 3 + streets.indexOf(mode)
    let a = this.egress.get(k)
    if (!a) {
      if (this.egress.size > 8192) this.egress.clear()
      const stops = this.network().stops
      a = Float64Array.from(stops, (s) => this.tree(s, mode).time[to])
      this.egress.set(k, a)
    }
    return a
  }
  private arr = new Float64Array(0)
  private dep = new Float64Array(0)
  private prev = new Int32Array(0)
  private how: (Ride | null)[] = []
  private done = new Uint8Array(0)
  /** Earliest arrival at every stop leaving at `at`, given access minutes per stop (already paced). With
   * `wait` false every ride leaves the moment the traveller reaches the stop: a floor for any timetable. */
  private scan(access: (s: number) => number, at: number, trip: Trip, wait = true) {
    const L = this.network(),
      S = L.stops.length
    if (this.arr.length !== S) {
      this.arr = new Float64Array(S)
      this.dep = new Float64Array(S)
      this.prev = new Int32Array(S)
      this.done = new Uint8Array(S)
      this.how = new Array(S).fill(null)
    }
    const arr = this.arr,
      prev = this.prev,
      done = this.done,
      how = this.how,
      dep = this.dep
    const slip = trip.slip ?? 0,
      walkPace = trip.pace?.walk ?? 1,
      out = trip.outage ?? false
    for (let s = 0; s < S; s++) {
      arr[s] = at + access(s)
      prev[s] = -1
      done[s] = 0
      how[s] = null
    }
    for (let k = 0; k < S; k++) {
      let i = -1
      for (let s = 0; s < S; s++) if (!done[s] && (i < 0 || arr[s] < arr[i])) i = s
      if (i < 0 || arr[i] === Infinity) break
      done[i] = 1
      if (out !== true)
        for (const ride of L.rides[i]) {
          if (done[ride.to] || (out && out.includes(ride.label))) continue
          const leave = wait ? departure(arr[i], ride.offset + slip, ride.every) : arr[i],
            end = leave + ride.duration
          if (end >= arr[ride.to]) continue
          arr[ride.to] = end
          dep[ride.to] = leave
          prev[ride.to] = i
          how[ride.to] = ride
        }
      for (let j = 0; j < S; j++) {
        if (done[j]) continue
        const w = L.walk[i * S + j],
          end = arr[i] + (w > 0 ? up(w * walkPace) : 0)
        if (end >= arr[j]) continue
        arr[j] = end
        prev[j] = i
        how[j] = null
      }
    }
    return arr
  }

  /** Door-to-door itinerary between graph nodes leaving at minute `at`. Street modes follow the cached shortest
   * path with weather/congestion pace, start buffers (car 6 min, bike 2 min, ride-hail pickup wait) and costs;
   * transit is earliest-arrival over scheduled rides entered on foot or (bike+transit) by bike. */
  journey(from: number, to: number, at: number, means: Means, trip: Trip = {}): Itinerary {
    const legs: Leg[] = []
    if (from !== to) {
      if (means === 'transit' || means === 'bike+transit') this.transit(from, to, at, means, trip, legs)
      else legs.push(this.street(from, to, at, means, trip))
    }
    const end = legs.at(-1)?.end ?? at
    let cost = 0,
      meters = 0
    for (const l of legs) {
      cost += l.cost
      meters += l.path.meters
    }
    return { start: at, end, minutes: end - at, legs, cost, meters, means, from, to }
  }
  private street(from: number, to: number, at: number, means: Means, trip: Trip): Leg {
    const mode = streetOf[means],
      p = this.path(from, to, mode, trip.anchor)
    const minutes = up(p.minutes * (trip.pace?.[mode] ?? 1))
    const buffer =
      means === 'car' ? CAR_READY : means === 'bike' ? BIKE_LOCK : means === 'ride' ? this.wait(trip) : 0
    let cost = 0
    if (means === 'car') cost = Math.round(p.track.meters * this.tariff.perMeter) + (trip.parking ?? 0)
    if (means === 'ride') cost = this.fareFor(p.track.meters, minutes, trip) + this.zoneCharge(p.track.points)
    const via: Transport = means === 'ride' ? 'car' : (means as Transport)
    const label =
      means === 'car' ? 'Drive' : means === 'bike' ? 'Cycle' : means === 'ride' ? 'Ride-hail' : 'Walk'
    return { via, label, start: at + buffer, end: at + buffer + minutes, path: p.track, cost }
  }
  private wait(trip: Trip) {
    return trip.wait ?? RATES.rideWait.value.min
  }
  /** Geographic ride-hail surcharges for a path (cents): each zone the path begins, ends or passes in. */
  zoneCharge(points: readonly XY[]) {
    let c = 0
    for (const z of this.tariff.zones ?? []) if (points.some((q) => inside(q, z.polygon))) c += z.charge
    return c
  }
  /** Ride-hail price in cents for a trip of `meters` and `minutes` (before geographic surcharges). */
  fareFor(meters: number, minutes: number, trip: Trip = {}) {
    const t = this.tariff.ride
    const raw = Math.max(t.minimum, t.base + (meters / 1000) * t.km + minutes * t.minute)
    return Math.round(raw * (trip.surge ?? 1)) + t.surcharge
  }
  private transit(from: number, to: number, at: number, means: Means, trip: Trip, legs: Leg[]) {
    const L = this.network(),
      bikeFirst = means === 'bike+transit' && trip.bike !== 'last',
      bikeLast = means === 'bike+transit' && trip.bike === 'last'
    const inMode: Street = bikeFirst ? 'bike' : 'walk',
      outMode: Street = bikeLast ? 'bike' : 'walk'
    const pace = trip.pace
    const paced = (base: number, mode: Street) =>
      base > 0 ? (mode === 'bike' ? BIKE_LOCK : 0) + up(base * (pace?.[mode] ?? 1)) : 0
    const acc = this.accessTimes(from, inMode),
      egr = this.egressTimes(to, outMode)
    const arr = this.scan((s) => paced(acc[s], inMode), at, trip)
    const direct = this.path(from, to, inMode, trip.anchor)
    let best = at + paced(direct.minutes, inMode),
      stop = -1
    for (let s = 0; s < L.stops.length; s++) {
      const end = arr[s] + paced(egr[s], outMode)
      if (end < best) {
        best = end
        stop = s
      }
    }
    const lock = (mode: Street) => (mode === 'bike' ? BIKE_LOCK : 0)
    // Access legs read the stop's reverse tree, egress and transfer legs the stop's forward tree, as the scan did.
    const walkLeg = (a: number, b: number, start: number, end: number, mode: Street): Leg => ({
      via: mode,
      label: mode === 'bike' ? 'Cycle' : 'Walk',
      start: start + lock(mode),
      end,
      path: this.path(a, b, mode, a === from ? 'to' : 'from').track,
      cost: 0,
    })
    if (stop < 0) {
      legs.push({ ...walkLeg(from, to, at, best, inMode), path: direct.track })
      return
    }
    const chain: Leg[] = []
    if (best > arr[stop]) chain.push(walkLeg(L.stops[stop], to, arr[stop], best, outMode))
    for (let s = stop; s >= 0;) {
      const p = this.prev[s],
        ride = this.how[s]
      if (ride)
        chain.push({
          via: ride.via,
          label: ride.label,
          start: this.dep[s],
          end: this.arr[s],
          path: ride.path,
          cost: 0,
        })
      else if (p >= 0 && this.arr[s] > this.arr[p])
        chain.push(walkLeg(L.stops[p], L.stops[s], this.arr[p], this.arr[s], 'walk'))
      else if (p < 0 && this.arr[s] > at) chain.push(walkLeg(from, L.stops[s], at, this.arr[s], inMode))
      s = p
    }
    let boarded = -Infinity
    for (let i = chain.length - 1; i >= 0; i--) {
      const l = chain[i]
      if (l.via === 'rail' || l.via === 'bus') {
        if (l.start - boarded > this.tariff.window) {
          l.cost = this.tariff.fare
          boarded = l.start
        }
      }
      legs.push(l)
    }
  }

  /** Integer minutes from `root` to every node (or, toward, from every node to `root`) by `means`, leaving at
   * `at`; equal to journey(...).minutes for the same trip; Infinity where unreachable. Cost: one cached tree for
   * street modes; transit adds one small time-dependent search per node when `toward`. `floor`: transit with no
   * waiting at stops, a lower bound on the transit minutes for every departure time, slip and level of service. */
  field(
    root: number,
    means: Means,
    opts: { toward?: boolean; at?: number; trip?: Trip; nodes?: ArrayLike<number>; floor?: boolean } = {},
  ) {
    const toward = opts.toward ?? false,
      at = opts.at ?? 480,
      trip = opts.trip ?? {}
    const nodes = opts.nodes ?? null,
      count = nodes ? nodes.length : this.n
    const out = new Float64Array(count)
    const node = (k: number) => (nodes ? nodes[k] : k)
    if (means !== 'transit' && means !== 'bike+transit') {
      const mode = streetOf[means],
        t = this.tree(root, mode, toward),
        pace = trip.pace?.[mode] ?? 1
      const buffer =
        means === 'car' ? CAR_READY : means === 'bike' ? BIKE_LOCK : means === 'ride' ? this.wait(trip) : 0
      for (let k = 0; k < count; k++) {
        const v = node(k)
        out[k] = v === root ? 0 : buffer + up(t.time[v] * pace)
      }
      return out
    }
    const L = this.network(),
      S = L.stops.length
    const inMode: Street = means === 'bike+transit' && trip.bike !== 'last' ? 'bike' : 'walk',
      outMode: Street = means === 'bike+transit' && trip.bike === 'last' ? 'bike' : 'walk'
    const paced = (base: number, mode: Street) =>
      base > 0 ? (mode === 'bike' ? BIKE_LOCK : 0) + up(base * (trip.pace?.[mode] ?? 1)) : 0
    const into = L.stops.map((s) => this.tree(s, inMode, true)),
      onward = L.stops.map((s) => this.tree(s, outMode)),
      direct = this.tree(root, inMode, toward)
    if (!toward) {
      const arr = Float64Array.from(this.scan((s) => paced(into[s].time[root], inMode), at, trip, !opts.floor))
      for (let k = 0; k < count; k++) {
        const v = node(k)
        let best = at + paced(direct.time[v], inMode)
        for (let s = 0; s < S; s++)
          if (arr[s] < best) best = Math.min(best, arr[s] + paced(onward[s].time[v], outMode))
        out[k] = v === root ? 0 : best - at
      }
    } else {
      const egr = Float64Array.from(onward, (t) => paced(t.time[root], outMode))
      for (let k = 0; k < count; k++) {
        const v = node(k)
        if (v === root) continue
        const arr = this.scan((s) => paced(into[s].time[v], inMode), at, trip, !opts.floor)
        let best = at + paced(direct.time[v], inMode)
        for (let s = 0; s < S; s++) best = Math.min(best, arr[s] + egr[s])
        out[k] = best - at
      }
    }
    return out
  }
  /** Nodes reachable from `root` within `minutes` by `means`, sorted by arrival, with their minutes. */
  isochrone(
    root: number,
    means: Means,
    minutes: number,
    opts: { at?: number; trip?: Trip; toward?: boolean } = {},
  ) {
    const f = this.field(root, means, opts)
    const ids: number[] = []
    for (let i = 0; i < f.length; i++) if (f[i] <= minutes) ids.push(i)
    ids.sort((a, b) => f[a] - f[b] || a - b)
    return { nodes: Int32Array.from(ids), minutes: Float64Array.from(ids, (i) => f[i]) }
  }
  /** Raise the tree cache to at least `n` trees for a burst of work (each tree is 12 bytes per node); returns a
   * function that restores the previous size and evicts the least recently used trees beyond it. */
  reserve(n: number) {
    const old = this.capacity
    this.capacity = Math.max(old, n)
    return () => {
      this.capacity = old
      while (this.trees.size > this.capacity) this.trees.delete(this.trees.keys().next().value!)
    }
  }
  /** Drop every cached tree, path and access table (memory control; benchmarks of cold queries). */
  clear() {
    this.trees.clear()
    this.paths.clear()
    this.access.clear()
    this.egress.clear()
    this.lines = undefined
  }
  /** Cache sizes, for benchmarks and diagnostics. */
  stats() {
    return { trees: this.trees.size, paths: this.paths.size, nodes: this.n, edges: this.tail.length }
  }
}
