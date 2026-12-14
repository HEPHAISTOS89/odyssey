import { rng } from '../../model/offers'
import { aspect, conflicts, Turn, type Path, type Streets } from './roads'

/** Ambient traffic: scenery, not the simulated person. A microsimulation on the lane graph of
 * `Streets` with no Three.js, so it runs and is tested in Node.
 *
 * Car following is the Intelligent Driver Model (Treiber, Hennecke & Helbing 2000):
 *   a_free = a·[1 − (v/v0)^4],  s* = s0 + max(0, v·T + v·Δv / (2√(a·b))),  dv/dt = a_free − a·(s* ÷ s)²
 * integrated with the ballistic scheme (Treiber & Kanagaraj 2015). A vehicle's position is its front
 * bumper, `s` metres along its path (a lane or a junction connector). Lanes keep vehicles in order;
 * the leader of the first vehicle of a path is found on the paths ahead (connector, next lane),
 * including vehicles on other connectors merging into the same lane.
 *
 * Junctions: the first vehicle of a lane asks for a grant before its stop line. Signals give two
 * phases (green, amber, all-red); amber is taken only by vehicles that cannot stop comfortably, and
 * a grant is revoked on red, so nobody crosses a stop line on red. Unsignalized: minor legs stop
 * and yield to major traffic arriving within 4.5 s; equal legs go first-come. Any grant also needs
 * free conflicting connectors, free crosswalks for turns, and room in the exit lane.
 *
 * Demand: a target count per lane = length × density(class) × demand(time of day) × focus weight
 * (dense near the camera's focus, sparse beyond), capped by capacity. Declared sources: kerbside
 * spawns ("pulling out"). Declared sinks: dead ends, parking at trip end, density relief far from
 * the focus, and gridlock relief after 2 minutes stopped. None of them happen within `view.r` of the
 * camera. Rain lowers desired speed and acceleration and lengthens headways. */

export const enum Kind {
  Car = 0,
  Bus = 1,
  Bike = 2,
}
export const enum Sink {
  DeadEnd = 0,
  Parked = 1,
  Density = 2,
  Stuck = 3,
}
export interface Driver {
  /** Desired speed as a fraction of the path limit. */
  v0: number
  T: number
  a: number
  b: number
  s0: number
  len: number
}
/** Per-kind IDM parameters (mean; drivers vary ±15 %). */
export const drivers: Record<Kind, Driver> = {
  [Kind.Car]: { v0: 1.02, T: 1.3, a: 1.4, b: 2.0, s0: 2.0, len: 4.6 },
  [Kind.Bus]: { v0: 0.88, T: 1.6, a: 0.9, b: 1.6, s0: 2.5, len: 12.0 },
  [Kind.Bike]: { v0: 0.0, T: 1.0, a: 0.9, b: 1.5, s0: 1.4, len: 1.8 },
}
/** Free-flow cyclist speed (m/s) regardless of limit. */
const bikeSpeed = 5.2
/** Vehicles per lane-km at full demand inside the focus, by class. */
export const density = [7, 16, 26, 28, 0, 0]
const bDecide = 2.6
const decision = 45

export interface TrafficOptions {
  capacity: number
  seed?: number
  /** Disable demand control (fixed population: no spawns or sinks). */
  closed?: boolean
  /** Take dead-end exits only at trip end. Default true. */
  avoidDeadEnds?: boolean
}

export class Traffic {
  readonly n: Streets
  readonly cap: number
  time = 0
  count = 0
  // Vehicle state, structure of arrays.
  alive: Uint8Array
  kind: Uint8Array
  style: Uint8Array
  path: Int32Array
  prev: Int32Array
  s: Float64Array
  v: Float64Array
  acc: Float64Array
  len: Float32Array
  v0: Float32Array
  T: Float32Array
  a: Float32Array
  b: Float32Array
  s0: Float32Array
  next: Int32Array
  target: Int32Array
  grant: Uint8Array
  /** Junction ahead is open but not yet booked. */
  clear: Uint8Array
  /** Connector granted for the junction ahead (or being crossed). */
  hold: Int32Array
  /** Connector just left, still held until the vehicle's tail clears it. */
  tail: Int32Array
  arrived: Float64Array
  stopped: Float64Array
  waiting: Float64Array
  trip: Float64Array
  lat: Float64Array
  odo: Float64Array
  color: Uint32Array
  seed: Uint32Array
  /** Vehicles per path, leader first. */
  queues: (number[] | undefined)[]
  /** Vehicles holding (granted or on) each connector. */
  occupancy: Int16Array
  /** Metres of exit lane promised to granted/connector vehicles, per lane. */
  promised: Float64Array
  /** Pedestrians on each crosswalk (walk id), written by the crowd. */
  crossBusy: Int16Array
  stats = { spawned: 0, removed: [0, 0, 0, 0], redEntries: 0, clamps: 0, steps: 0 }
  demand = 1
  wet = false
  night = false
  focus = { x: 0, z: 0, r: 700 }
  view = { x: 0, z: 0, r: 0 }
  private random: () => number
  private active = new Set<number>()
  private weights = new Float64Array(0)
  private lanes: number[] = []
  private total = 0
  private focusKey = ''
  private tick = 0
  private cursor = 0
  private free: number[] = []
  private options: Required<TrafficOptions>
  private pt = [0, 0, 0, 0]

  constructor(n: Streets, options: TrafficOptions) {
    this.n = n
    this.options = { seed: 1, closed: false, avoidDeadEnds: true, ...options }
    const cap = (this.cap = options.capacity)
    this.random = rng(this.options.seed)
    this.alive = new Uint8Array(cap)
    this.kind = new Uint8Array(cap)
    this.style = new Uint8Array(cap)
    this.path = new Int32Array(cap).fill(-1)
    this.prev = new Int32Array(cap).fill(-1)
    this.s = new Float64Array(cap)
    this.v = new Float64Array(cap)
    this.acc = new Float64Array(cap)
    this.len = new Float32Array(cap)
    this.v0 = new Float32Array(cap)
    this.T = new Float32Array(cap)
    this.a = new Float32Array(cap)
    this.b = new Float32Array(cap)
    this.s0 = new Float32Array(cap)
    this.next = new Int32Array(cap).fill(-1)
    this.target = new Int32Array(cap).fill(-1)
    this.grant = new Uint8Array(cap)
    this.clear = new Uint8Array(cap)
    this.hold = new Int32Array(cap).fill(-1)
    this.tail = new Int32Array(cap).fill(-1)
    this.arrived = new Float64Array(cap)
    this.stopped = new Float64Array(cap)
    this.waiting = new Float64Array(cap)
    this.trip = new Float64Array(cap)
    this.lat = new Float64Array(cap)
    this.odo = new Float64Array(cap)
    this.color = new Uint32Array(cap)
    this.seed = new Uint32Array(cap)
    for (let i = cap - 1; i >= 0; i--) this.free.push(i)
    this.queues = new Array(n.paths.length)
    this.occupancy = new Int16Array(n.paths.length)
    this.promised = new Float64Array(n.paths.length)
    this.crossBusy = new Int16Array(n.walks.length)
    for (const p of n.paths) if (p.kind === 0) this.lanes.push(p.id)
  }

  /** Vehicle ids on a path, leader first (do not mutate). */
  on(path: number): readonly number[] {
    return this.queues[path] ?? []
  }

  /** No vehicle is about to cross junction leg `leg` (for pedestrians at unsignalized crossings). */
  legClear(junction: number, leg: number) {
    const n = this.n
    const j = n.junctions[junction]
    const g = j.legs[leg]
    const l = n.links[g.link]
    const arriving = l.lanes2[g.out === 1 ? 1 : 0],
      leaving = l.lanes2[g.out === 1 ? 0 : 1]
    for (const lane of arriving) {
      const q = this.queues[lane]
      if (!q || !q.length) continue
      const i = q[0]
      const d = n.paths[lane].length - this.s[i]
      if ((d < 16 && this.v[i] > 0.5) || (this.grant[i] && d < 30)) return false
    }
    for (const lane of leaving) {
      const q = this.queues[lane]
      if (q && q.length && this.s[q[q.length - 1]] < 9) return false
    }
    for (const c of j.connectors) if (this.occupancy[c] > 0 && n.paths[c].leg === leg) return false
    return true
  }

  setFocus(x: number, z: number, r: number) {
    this.focus.x = x
    this.focus.z = z
    this.focus.r = r
  }
  setView(x: number, z: number, r: number) {
    this.view.x = x
    this.view.z = z
    this.view.r = r
  }

  /** Target population for the current focus and demand. */
  goal() {
    this.reweigh()
    return Math.min(this.cap, this.budget, Math.round(this.total * this.demand))
  }
  /** Population ceiling chosen by the renderer (lower when the city is seen from far away). */
  budget = Infinity

  private reweigh() {
    const f = this.focus
    const k = Math.round(f.x / 40) + ':' + Math.round(f.z / 40) + ':' + Math.round(f.r / 50)
    if (k === this.focusKey) return
    this.focusKey = k
    if (this.weights.length !== this.lanes.length) this.weights = new Float64Array(this.lanes.length)
    let total = 0
    const n = this.n,
      pt = this.pt
    for (let i = 0; i < this.lanes.length; i++) {
      const p = n.paths[this.lanes[i]]
      const l = n.links[p.link]
      const mid = (l.setA + l.length - l.setB) / 2
      const c = l.cum,
        q = l.points
      let k2 = 1
      while (k2 < c.length - 1 && c[k2] < mid) k2++
      pt[0] = q[k2][0]
      pt[1] = q[k2][1]
      const d = Math.hypot(pt[0] - f.x, pt[1] - f.z)
      const w = d < f.r ? 1 : d < f.r * 2.4 ? Math.exp((-(d - f.r) / f.r) * 3.2) : 0
      total += (p.length / 1000) * density[l.cls] * w
      this.weights[i] = total
    }
    this.total = total
  }

  /** Spawn up to the target population immediately (initial fill, moving at a safe speed). */
  fill() {
    const goal = this.goal()
    let tries = goal * 4
    while (this.count < goal && tries-- > 0) this.spawn(true)
  }

  step(dt: number) {
    while (dt > 1e-9) {
      const h = Math.min(dt, 0.1)
      this.substep(h)
      dt -= h
    }
  }

  private queue(p: number) {
    let q = this.queues[p]
    if (!q) q = this.queues[p] = []
    return q
  }

  private sampleLane(): number {
    const w = this.weights,
      x = this.random() * this.total
    let lo = 0,
      hi = w.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (w[mid] < x) lo = mid + 1
      else hi = mid
    }
    return this.lanes[lo]
  }

  private visible(p: Path, s: number) {
    if (this.view.r <= 0) return false
    const pt = this.pt
    this.place(p, s, pt)
    return Math.hypot(pt[0] - this.view.x, pt[1] - this.view.z) < this.view.r
  }
  private place(p: Path, s: number, out: number[]) {
    // Inline of roads.pose without the direction, for spawn/visibility tests.
    if (p.kind === 1) {
      const k = Math.min(p.pts!.length / 2 - 1, Math.max(0, Math.round((s / p.length) * (p.pts!.length / 2 - 1))))
      out[0] = p.pts![k * 2]
      out[1] = p.pts![k * 2 + 1]
      return
    }
    const l = this.n.links[p.link]
    const m = p.dir === 1 ? l.setA + s : l.length - l.setB - s
    const c = l.cum
    let k = 1
    while (k < c.length - 1 && c[k] < m) k++
    const f = (m - c[k - 1]) / (c[k] - c[k - 1] || 1)
    out[0] = l.points[k - 1][0] + (l.points[k][0] - l.points[k - 1][0]) * f
    out[1] = l.points[k - 1][1] + (l.points[k][1] - l.points[k - 1][1]) * f
  }

  /** Kerbside source. Returns the new id or −1. */
  spawn(initial = false, lane = -1, at = -1, kind = -1): number {
    if (!this.free.length) return -1
    const r = this.random
    const pid = lane >= 0 ? lane : this.sampleLane()
    const p = this.n.paths[pid]
    const l = this.n.links[p.link]
    let k: Kind = kind >= 0 ? (kind as Kind) : Kind.Car
    if (kind < 0) {
      const x = r()
      if (l.cls <= 1 && x < 0.05) k = Kind.Bike
      else if (l.cls >= 1 && l.cls <= 2 && x > 0.965) k = Kind.Bus
    }
    const d = drivers[k]
    const len = k === Kind.Car ? d.len * (0.92 + r() * 0.2) : d.len
    const s = at >= 0 ? at : len + r() * Math.max(0, p.length - len)
    if (s < len * 0.5 || s > p.length) return -1
    if (!initial && this.visible(p, s)) return -1
    // Room behind and ahead.
    const q = this.queue(pid)
    let idx = 0
    while (idx < q.length && this.s[q[idx]] > s) idx++
    const lead = idx > 0 ? q[idx - 1] : -1,
      follow = idx < q.length ? q[idx] : -1
    const ahead = lead >= 0 ? this.s[lead] - this.len[lead] - s : Infinity
    const behind = follow >= 0 ? s - len - this.s[follow] : Infinity
    // Explicit placements (tests, scripted scenes) only need the vehicles not to touch.
    if (at >= 0 ? ahead < 0.5 || behind < 0.5 : ahead < 6 || behind < 8) return -1
    const i = this.free.pop()!
    const jitter = () => 0.85 + r() * 0.3
    this.alive[i] = 1
    this.kind[i] = k
    this.style[i] = Math.floor(r() * 256)
    this.seed[i] = Math.floor(r() * 4294967296)
    this.color[i] = Math.floor(r() * 16777216)
    this.len[i] = len
    this.v0[i] = k === Kind.Bike ? jitter() : d.v0 * jitter()
    this.T[i] = d.T * jitter()
    this.a[i] = d.a * jitter()
    this.b[i] = d.b
    this.s0[i] = d.s0
    this.path[i] = pid
    this.prev[i] = -1
    this.s[i] = s
    const free = Math.min(p.vmax * 0.8, Math.sqrt(Math.max(0, 2 * 1.5 * (ahead - 4))))
    this.v[i] = initial ? Math.max(0, free) : 0
    this.acc[i] = 0
    this.grant[i] = 0
    this.hold[i] = -1
    this.tail[i] = -1
    this.target[i] = -1
    this.next[i] = -1
    this.arrived[i] = Infinity
    this.stopped[i] = 0
    this.waiting[i] = 0
    this.lat[i] = 0
    this.odo[i] = r() * 100
    this.trip[i] = this.options.closed ? Infinity : 300 + r() * r() * 4000
    q.splice(idx, 0, i)
    this.active.add(pid)
    this.count++
    this.stats.spawned++
    this.route(i)
    return i
  }

  remove(i: number, why: Sink) {
    const pid = this.path[i]
    const q = this.queues[pid]!
    q.splice(q.indexOf(i), 1)
    if (!q.length) this.active.delete(pid)
    const p = this.n.paths[pid]
    const c = this.hold[i]
    if (p.kind === 1) this.promised[p.to] -= this.len[i] + this.s0[i]
    else if (this.grant[i] && c >= 0) this.promised[this.n.paths[c].to] -= this.len[i] + this.s0[i]
    if (c >= 0) this.occupancy[c]--
    if (this.tail[i] >= 0) this.occupancy[this.tail[i]]--
    this.hold[i] = -1
    this.tail[i] = -1
    this.grant[i] = 0
    this.alive[i] = 0
    this.path[i] = -1
    this.free.push(i)
    this.count--
    this.stats.removed[why]++
  }

  /** Choose the connector at the end of the current lane, and the lane needed for it. */
  private route(i: number) {
    const n = this.n
    const p = n.paths[this.path[i]]
    if (p.kind !== 0) return
    const l = n.links[p.link]
    const siblings = l.lanes2[p.dir === 1 ? 0 : 1]
    const exits = new Map<number, number[]>()
    for (const lane of siblings)
      for (const c of n.paths[lane].next) {
        const to = n.paths[n.paths[c].to].link
        let list = exits.get(to)
        if (!list) exits.set(to, (list = []))
        list.push(c)
      }
    this.target[i] = -1
    if (!exits.size) {
      this.next[i] = -1
      return
    }
    const r = this.random
    const kind = this.kind[i] as Kind
    const f = this.focus
    let total = 0
    const options: [number, number][] = []
    for (const [to, list] of exits) {
      const out = n.links[to]
      const c = n.paths[list[0]]
      const end = n.junctions[out.a === p.junction ? out.b : out.a]
      const dead = end.legs.length === 1
      if (dead && this.options.avoidDeadEnds && this.trip[i] > 0 && exits.size > 1) continue
      let w = (1 + 1.5 * out.cls) * (c.turn === Turn.S ? 3 : c.turn === Turn.R ? 1.2 : 1)
      if (kind === Kind.Bike && out.cls >= 2) w *= 0.2
      if (kind === Kind.Bus && out.cls === 0) w *= 0.1
      // Drift towards the focus when outside it.
      const here = Math.hypot(n.junctions[p.junction].x - f.x, n.junctions[p.junction].z - f.z)
      const there = Math.hypot(end.x - f.x, end.z - f.z)
      if (here > f.r * 0.8 && there < here) w *= 2.5
      total += w
      options.push([to, total])
    }
    if (!options.length) {
      this.next[i] = -1
      return
    }
    const x = r() * total
    const to = options.find((o) => o[1] >= x)![0]
    const list = exits.get(to)!
    // Prefer a connector from the current lane; otherwise the nearest lane that has one.
    let best = -1,
      gap = Infinity
    for (const c of list) {
      const from = n.paths[n.paths[c].from]
      const g = Math.abs(from.lane - p.lane) + r() * 0.1
      if (g < gap) {
        gap = g
        best = c
      }
    }
    this.next[i] = best
    const from = n.paths[best].from
    if (from !== p.id) this.target[i] = from
  }

  private substep(h: number) {
    const n = this.n
    this.time += h
    this.stats.steps++
    const t = this.time
    const wet = this.wet
    const wv = wet ? 0.85 : this.night ? 1.04 : 1,
      wT = wet ? 1.3 : 1,
      wa = wet ? 0.85 : 1,
      wb = wet ? 0.8 : 1
    const paths = n.paths
    const ids = Array.from(this.active)
    // 1. Junction decisions for the first vehicle of each lane.
    for (const pid of ids) {
      const p = paths[pid]
      if (p.kind !== 0) continue
      const q = this.queues[pid]!
      const i = q[0]
      const c = this.next[i]
      if (c < 0) continue
      const d = p.length - this.s[i]
      if (this.v[i] < 0.3 && d < 4 && this.arrived[i] === Infinity) this.arrived[i] = t
      if (this.grant[i]) {
        const j = n.junctions[p.junction]
        if (j.signal) {
          const a = aspect(j.signal, j.legs[p.leg].phase, t)
          const v = this.v[i]
          if (a === 0 || (a === 1 && d > (v * v) / (2 * bDecide) + 1)) this.revoke(i)
        }
        continue
      }
      this.clear[i] = 0
      if (this.target[i] >= 0) continue
      const v = this.v[i]
      if (d > Math.max(decision, (v * v) / (2 * bDecide) + 12)) continue
      // Look early, reserve late: an open junction ahead lets the vehicle keep its speed, but the
      // conflict area is only booked once it is within braking distance.
      if (!this.allowed(i, p, c, d)) continue
      if (d > (v * v) / (2 * bDecide) + 8) {
        this.clear[i] = 1
        continue
      }
      this.grant[i] = 1
      this.hold[i] = c
      this.occupancy[c]++
      this.promised[paths[c].to] += this.len[i] + this.s0[i]
    }
    // 2. Mandatory lane changes.
    for (const pid of ids) {
      const p = paths[pid]
      if (p.kind !== 0) continue
      const q = this.queues[pid]
      if (!q) continue
      for (let k = q.length - 1; k >= 0; k--) {
        const i = q[k]
        if (this.target[i] >= 0 && this.target[i] !== pid) this.change(i, k, wT, h)
      }
    }
    // 3. Accelerations (IDM against the leader, a stop line, or a slower turn ahead).
    for (const pid of Array.from(this.active)) {
      const p = paths[pid]
      const q = this.queues[pid]!
      for (let k = 0; k < q.length; k++) {
        const i = q[k]
        const v = this.v[i]
        let v0 = this.kind[i] === Kind.Bike ? Math.min(p.vmax, bikeSpeed * this.v0[i]) : p.vmax * this.v0[i]
        v0 *= wv
        const a = this.a[i] * wa,
          b = this.b[i] * wb,
          T = this.T[i] * wT,
          s0 = this.s0[i]
        let gap = Infinity,
          lv = 0
        if (k > 0) {
          const L = q[k - 1]
          gap = this.s[L] - this.len[L] - this.s[i]
          lv = this.v[L]
        } else {
          const ahead = this.ahead(i, p)
          gap = ahead[0]
          lv = ahead[1]
        }
        let acc = a * (1 - Math.pow(v / Math.max(v0, 0.1), 4))
        if (gap < Infinity) {
          const star = s0 + Math.max(0, v * T + (v * (v - lv)) / (2 * Math.sqrt(a * b)))
          acc -= a * (star / Math.max(gap, 0.05)) ** 2
        }
        // Slow for the curve ahead.
        if (p.kind === 0 && this.next[i] >= 0) {
          const vt = paths[this.next[i]].vmax * wv
          const d = p.length - this.s[i]
          if (v > vt && d < 80) acc = Math.min(acc, (vt * vt - v * v) / (2 * Math.max(d, 2)))
        }
        this.acc[i] = Math.max(-9, Math.min(a, acc))
      }
    }
    // 4. Integrate (ballistic).
    for (const pid of Array.from(this.active)) {
      const q = this.queues[pid]!
      for (const i of q) {
        const v = this.v[i],
          acc = this.acc[i]
        let nv = v + acc * h,
          ds = v * h + 0.5 * acc * h * h
        if (nv < 0) {
          ds = acc < 0 ? (-0.5 * v * v) / acc : 0
          nv = 0
        }
        this.s[i] += Math.max(0, ds)
        this.v[i] = nv
        this.odo[i] += Math.max(0, ds)
        if (this.trip[i] !== Infinity) this.trip[i] -= Math.max(0, ds)
        this.stopped[i] = nv < 0.1 ? this.stopped[i] + h : 0
        if (this.lat[i] !== 0) {
          const decay = Math.exp(-h * 1.6)
          this.lat[i] *= decay
          if (Math.abs(this.lat[i]) < 0.01) this.lat[i] = 0
        }
      }
    }
    // 5. Path transitions (a worklist, so short paths are crossed within one step). Arrivals join
    // the tail; their position is clamped behind whoever is already there.
    const work = Array.from(this.active)
    for (let w = 0; w < work.length && w < 100000; w++) {
      const pid = work[w]
      const q = this.queues[pid]
      if (!q) continue
      while (q.length && this.s[q[0]] >= paths[pid].length) {
        const i = q[0]
        const to = this.advance(i, pid, q)
        if (to === -1) break
        if (to >= 0 && this.alive[i] && this.s[i] >= paths[to].length && this.queues[to]![0] === i) work.push(to)
      }
    }
    // 6. Hard no-overlap guarantee within each path and against the tail of the next one.
    for (const pid of Array.from(this.active)) {
      const q = this.queues[pid]!
      for (let k = 1; k < q.length; k++) {
        const L = q[k - 1],
          i = q[k]
        const limit = this.s[L] - this.len[L] - 0.05
        if (this.s[i] > limit) {
          this.s[i] = limit
          this.v[i] = Math.min(this.v[i], this.v[L])
          this.stats.clamps++
        }
      }
    }
    // 7. Release connectors once the tail has left them.
    for (const pid of Array.from(this.active)) {
      for (const i of this.queues[pid]!) {
        // A lane shorter than the vehicle counts as part of the junction it leaves.
        const c = this.tail[i]
        if (c >= 0 && this.s[i] >= Math.min(this.len[i], paths[pid].length - 0.05)) {
          this.occupancy[c]--
          this.tail[i] = -1
        }
      }
    }
    // 8. Demand control.
    if (!this.options.closed && (this.tick += h) >= 0.5) {
      this.tick = 0
      this.balance()
    }
  }

  /** Gap and speed of whatever is ahead of the first vehicle of path p. */
  private aheadOut = [0, 0]
  private ahead(i: number, p: Path): number[] {
    const out = this.aheadOut
    const paths = this.n.paths
    let d = p.length - this.s[i]
    out[0] = Infinity
    out[1] = 0
    let next: number
    if (p.kind === 0) {
      next = this.next[i]
      const mustStop = next >= 0 ? !this.grant[i] && !this.clear[i] : false
      if (mustStop || (this.target[i] >= 0 && this.target[i] !== p.id)) {
        // Stop line: front comes to rest ~0.3 m before it.
        out[0] = d + this.s0[i] - 0.3
        out[1] = 0
        return out
      }
      if (next < 0) return out
    } else next = p.next[0]
    let via = p.kind === 1 ? p.id : -1
    for (let hop = 0; hop < 3 && next >= 0 && d < 160; hop++) {
      const np = paths[next]
      const q = this.queues[next]
      if (q && q.length) {
        const L = q[q.length - 1]
        out[0] = d + this.s[L] - this.len[L]
        out[1] = this.v[L]
      }
      if (np.kind === 1) via = next
      // Merging traffic from other connectors into the same lane.
      if (np.kind === 0 && via >= 0) {
        const mine = d
        for (const c of this.n.junctions[paths[via].junction].connectors) {
          if (c === via || paths[c].to !== next) continue
          const cq = this.queues[c]
          if (!cq || !cq.length) continue
          for (const o of cq) {
            if (o === i) continue
            const rest = paths[c].length - this.s[o]
            if (rest < mine) {
              const g = mine - rest - this.len[o]
              if (g < out[0]) {
                out[0] = g
                out[1] = this.v[o]
              }
            }
          }
        }
      }
      if (out[0] < Infinity) return out
      d += np.length
      if (np.kind === 1) next = np.next[0]
      else {
        // Into the lane after: its first vehicle's choice is unknown; stop scanning at its end.
        next = -1
      }
    }
    return out
  }

  private revoke(i: number) {
    const c = this.hold[i]
    if (c >= 0 && this.path[i] !== c) {
      this.occupancy[c]--
      this.promised[this.n.paths[c].to] -= this.len[i] + this.s0[i]
      this.hold[i] = -1
    }
    this.grant[i] = 0
  }

  private allowed(i: number, p: Path, c: number, d: number) {
    const n = this.n
    const paths = n.paths
    const j = n.junctions[p.junction]
    const conn = paths[c]
    const legIn = j.legs[p.leg],
      legOut = j.legs[conn.leg]
    const v = this.v[i]
    if (j.merge) return this.room(i, conn.to)
    if (legIn.cross >= 0 && this.crossBusy[legIn.cross] > 0 && !j.signal) return false
    if (conn.turn !== Turn.S && legOut.cross >= 0 && this.crossBusy[legOut.cross] > 0) return false
    const t = this.time
    if (j.signal) {
      const a = aspect(j.signal, legIn.phase, t)
      if (a === 0) return false
      if (a === 1 && d > (v * v) / (2 * bDecide) + 1) return false
    } else if (legIn.stop && !(v < 0.6 && d < 4)) return false
    const conflict = conflicts(n, j).get(c)!
    for (const k of conflict) if (this.occupancy[k] > 0) return false
    for (const k of conflict) {
      const f = paths[k].from
      const q = this.queues[f]
      if (!q || !q.length) continue
      const o = q[0]
      // Never yield to a vehicle that cannot go itself (its exit is full).
      if (o === i || this.next[o] !== k || !this.room(o, paths[k].to)) continue
      const df = paths[f].length - this.s[o]
      const tta = df / Math.max(this.v[o], 0.5)
      if (j.signal) {
        // Permissive left turn yields to oncoming traffic with green.
        if (conn.turn === Turn.L && paths[k].turn !== Turn.L && aspect(j.signal, j.legs[paths[f].leg].phase, t) === 2 && tta < 4.5 && df < 60)
          return false
      } else {
        const other = j.legs[paths[f].leg]
        if (legIn.stop && !other.stop) {
          if (tta < 4.5 && df < 60) return false
        } else if (legIn.stop === other.stop && df < 60) {
          // First come, first served: actual arrival at the line, else expected arrival.
          const ko = this.arrived[o] < Infinity ? this.arrived[o] : t + tta
          const ki = this.arrived[i] < Infinity ? this.arrived[i] : t + d / Math.max(v, 0.5)
          if (ko < ki - 0.2 || (Math.abs(ko - ki) <= 0.2 && f < p.id)) return false
        }
      }
    }
    return this.room(i, conn.to)
  }
  /** Do not block the box: the exit lane must have room for the whole vehicle. */
  private room(i: number, to: number) {
    const q = this.queues[to]
    const room = q && q.length ? this.s[q[q.length - 1]] - this.len[q[q.length - 1]] - this.s0[i] : Math.max(this.n.paths[to].length, this.len[i] + 1)
    return room - this.promised[to] >= this.len[i] + 0.5
  }

  /** Move vehicle i (first in path pid) onto its next path. Returns the new path, −2 when the
   * vehicle left the simulation, −1 when it must wait at the end of this one. */
  private advance(i: number, pid: number, q: number[]): number {
    const n = this.n
    const p = n.paths[pid]
    let to: number
    if (p.kind === 0) {
      if (this.next[i] < 0) {
        // Dead end: leave unless the camera is looking; then wait there, parked.
        if (this.visible(p, p.length)) {
          this.s[i] = p.length - 0.01
          this.v[i] = 0
          return -1
        }
        this.remove(i, Sink.DeadEnd)
        return -2
      }
      if (!this.grant[i]) {
        this.s[i] = p.length - 0.01
        this.v[i] = 0
        this.stats.clamps++
        return -1
      }
      const j = n.junctions[p.junction]
      if (j.signal && aspect(j.signal, j.legs[p.leg].phase, this.time) === 0) this.stats.redEntries++
      to = this.next[i]
      this.grant[i] = 0
    } else {
      to = p.next[0]
      this.promised[to] -= this.len[i] + this.s0[i]
      if (this.tail[i] >= 0) this.occupancy[this.tail[i]]--
      this.tail[i] = this.hold[i]
      this.hold[i] = -1
    }
    q.shift()
    if (!q.length) this.active.delete(pid)
    this.s[i] -= p.length
    this.prev[i] = pid
    this.path[i] = to
    const nq = this.queue(to)
    if (nq.length) {
      const L = nq[nq.length - 1]
      const limit = this.s[L] - this.len[L] - 0.05
      if (this.s[i] > limit) {
        this.s[i] = Math.max(0, limit)
        this.v[i] = Math.min(this.v[i], this.v[L])
        this.stats.clamps++
      }
    }
    nq.push(i)
    this.active.add(to)
    if (n.paths[to].kind === 0) {
      this.arrived[i] = Infinity
      if (this.trip[i] <= 0 && !this.visible(n.paths[to], this.s[i])) {
        this.remove(i, Sink.Parked)
        return -2
      }
      this.route(i)
    }
    return to
  }

  /** Mandatory lane change to target lane on the same link and direction, if gaps allow. */
  private change(i: number, k: number, wT: number, h: number) {
    const n = this.n
    const from = this.path[i],
      to = this.target[i]
    const s = this.s[i]
    const tq = this.queue(to)
    let idx = 0
    while (idx < tq.length && this.s[tq[idx]] > s) idx++
    const lead = idx > 0 ? tq[idx - 1] : -1,
      follow = idx < tq.length ? tq[idx] : -1
    const v = this.v[i]
    if (lead >= 0 && this.s[lead] - this.len[lead] - s < 1.5 + v * 0.4) return this.giveUp(i, from, h)
    if (follow >= 0) {
      const gap = s - this.len[i] - this.s[follow]
      const fv = this.v[follow]
      const star = this.s0[follow] + Math.max(0, fv * this.T[follow] * wT + (fv * (fv - v)) / (2 * Math.sqrt(this.a[follow] * this.b[follow])))
      if (gap < 1.5 || this.a[follow] * (1 - (star / Math.max(gap, 0.1)) ** 2) < -3) return this.giveUp(i, from, h)
    }
    const q = this.queues[from]!
    q.splice(k, 1)
    if (!q.length) this.active.delete(from)
    if (this.grant[i]) this.revoke(i)
    tq.splice(idx, 0, i)
    this.active.add(to)
    this.lat[i] += n.paths[from].offset - n.paths[to].offset
    this.path[i] = to
    this.target[i] = -1
    this.waiting[i] = 0
  }
  private giveUp(i: number, from: number, h: number) {
    // Stuck behind the end of the lane for a while: take any exit from the current lane instead.
    const p = this.n.paths[from]
    if (p.length - this.s[i] < 6 && this.v[i] < 0.3) {
      this.waiting[i] += h
      if (this.waiting[i] > 8 && p.next.length) {
        this.next[i] = p.next[Math.floor(this.random() * p.next.length)]
        this.target[i] = -1
        this.waiting[i] = 0
      }
    }
  }

  private balance() {
    const goal = this.goal()
    if (this.count < goal) {
      const want = Math.min(goal - this.count, 2 + Math.ceil((goal - this.count) * 0.08))
      for (let k = 0; k < want * 3 && this.count < goal; k++) this.spawn(false)
    }
    // Relief: scan a slice of the fleet each tick.
    const f = this.focus
    const over = this.count > goal * 1.08
    const scan = Math.min(this.cap, 64)
    for (let k = 0; k < scan; k++) {
      const i = (this.cursor = (this.cursor + 1) % this.cap)
      if (!this.alive[i] || this.path[i] < 0) continue
      const p = this.n.paths[this.path[i]]
      if (p.kind !== 0 || this.hold[i] >= 0 || this.tail[i] >= 0) continue
      const pt = this.pt
      this.place(p, this.s[i], pt)
      const near = this.view.r > 0 && Math.hypot(pt[0] - this.view.x, pt[1] - this.view.z) < this.view.r
      if (near) continue
      const d = Math.hypot(pt[0] - f.x, pt[1] - f.z)
      if (this.stopped[i] > 120) this.remove(i, Sink.Stuck)
      else if (d > f.r * 2.6 || (over && d > f.r)) this.remove(i, Sink.Density)
    }
  }
}
