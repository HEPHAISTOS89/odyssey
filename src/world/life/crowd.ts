import { rng, type XY } from '../../model/offers'
import type { Poi, PoiKind } from '../../model/world'
import { along, aspect, greenLeft, kerbHeight, type Streets, type Walk } from './roads'
import { poiPull } from './demand'
import { physique, walkStride } from './rig'

/** Ambient pedestrians: scenery, not the simulated person. Pure data (no Three.js).
 * Walkers move on the walk graph (sidewalks, footpaths, crosswalks) inside a bubble around the
 * camera focus; they keep to the right of their sidewalk, wait at corners for the walk phase at
 * signals (or for a clear leg elsewhere), mark crosswalks busy so turning traffic yields, and some
 * stand about near places that are busy at this hour. Declared sources: spawns inside the bubble,
 * never within `view.r` of the camera. Declared sinks: leaving the bubble, or a finished trip
 * (entering a building), again never within `view.r`. */

export const enum Mode {
  Walk = 0,
  Wait = 1,
  Turn = 2,
  Idle = 3,
}
const kindWeight = [0.55, 0.9, 1.3, 0, 0.9, 0]

export interface CrowdOptions {
  capacity: number
  seed?: number
  pois?: Poi[]
  /** Local [x, z] of each POI (same order as pois). */
  poiXY?: XY[]
}
export interface LegCheck {
  /** True when no vehicle is about to cross the given junction leg. */
  clear(junction: number, leg: number): boolean
  crossBusy: Int16Array
}

export class Crowd {
  readonly n: Streets
  readonly cap: number
  count = 0
  time = 0
  minute = 720
  weekend = false
  wet = false
  demand = 1
  focus = { x: 0, z: 0, r: 260 }
  view = { x: 0, z: 0, r: 0 }
  stats = { spawned: 0, removed: 0 }
  alive: Uint8Array
  mode: Uint8Array
  walk: Int32Array
  dir: Int8Array
  u: Float64Array
  speed: Float32Array
  side: Float32Array
  phase: Float64Array
  stride: Float32Array
  timer: Float64Array
  trip: Float64Array
  look: Uint32Array
  umbrella: Uint8Array
  // Corner transfer.
  fx: Float64Array
  fz: Float64Array
  tx: Float64Array
  tz: Float64Array
  next: Int32Array
  // Output pose (world x, z, height above ground, heading).
  x: Float64Array
  z: Float64Array
  lift: Float32Array
  heading: Float64Array
  private random: () => number
  private pois: Poi[]
  private poiXY: XY[]
  private cand: number[] = []
  private weights = new Float64Array(0)
  private total = 0
  private key = ''
  private tick = 0
  private pt = [0, 0, 0, 0]
  traffic: LegCheck | null = null

  constructor(n: Streets, o: CrowdOptions) {
    this.n = n
    const cap = (this.cap = o.capacity)
    this.random = rng(o.seed ?? 3)
    this.pois = o.pois ?? []
    this.poiXY = o.poiXY ?? []
    this.alive = new Uint8Array(cap)
    this.mode = new Uint8Array(cap)
    this.walk = new Int32Array(cap).fill(-1)
    this.dir = new Int8Array(cap)
    this.u = new Float64Array(cap)
    this.speed = new Float32Array(cap)
    this.side = new Float32Array(cap)
    this.phase = new Float64Array(cap)
    this.stride = new Float32Array(cap)
    this.timer = new Float64Array(cap)
    this.trip = new Float64Array(cap)
    this.look = new Uint32Array(cap)
    this.umbrella = new Uint8Array(cap)
    this.fx = new Float64Array(cap)
    this.fz = new Float64Array(cap)
    this.tx = new Float64Array(cap)
    this.tz = new Float64Array(cap)
    this.next = new Int32Array(cap).fill(-1)
    this.x = new Float64Array(cap)
    this.z = new Float64Array(cap)
    this.lift = new Float32Array(cap)
    this.heading = new Float64Array(cap)
  }

  /** Target population for the bubble at this hour. */
  goal() {
    this.reweigh()
    return Math.min(this.cap, Math.round(this.total * this.demand * (this.wet ? 0.55 : 1)))
  }

  private reweigh() {
    const f = this.focus
    const k = Math.round(f.x / 25) + ':' + Math.round(f.z / 25) + ':' + Math.round(f.r / 20) + ':' + Math.round(this.minute / 20) + this.weekend
    if (k === this.key) return
    this.key = k
    const n = this.n
    this.cand.length = 0
    const w: number[] = []
    let total = 0
    for (const s of n.walks) {
      if (s.kind === 1) continue
      const mx = (s.ax + s.bx) / 2,
        mz = (s.az + s.bz) / 2
      if (Math.hypot(mx - f.x, mz - f.z) > f.r) continue
      let weight = kindWeight[n.links[s.link].cls]
      for (let p = 0; p < this.poiXY.length; p++) {
        const d = Math.hypot(this.poiXY[p][0] - mx, this.poiXY[p][1] - mz)
        if (d < 90) weight += 1.6 * poiPull(this.pois[p].k as PoiKind, this.minute, this.weekend) * (1 - d / 90)
      }
      // Walkers per metre of sidewalk at full demand ≈ 0.045 × weight.
      total += s.length * 0.045 * weight
      this.cand.push(s.id)
      w.push(total)
    }
    this.weights = Float64Array.from(w)
    this.total = total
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

  fill() {
    const goal = this.goal()
    for (let k = 0; k < goal * 3 && this.count < goal; k++) this.spawn(true)
  }

  private pick(): number {
    const x = this.random() * this.total,
      w = this.weights
    let lo = 0,
      hi = w.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (w[mid] < x) lo = mid + 1
      else hi = mid
    }
    return this.cand[lo]
  }

  spawn(initial: boolean) {
    if (!this.cand.length) return -1
    let i = -1
    for (let k = 0; k < this.cap; k++)
      if (!this.alive[k]) {
        i = k
        break
      }
    if (i < 0) return -1
    const r = this.random
    const w = this.n.walks[this.pick()]
    this.walk[i] = w.id
    this.dir[i] = r() < 0.5 ? 1 : -1
    this.u[i] = r() * w.length
    this.place(i)
    if (!initial && this.view.r > 0 && Math.hypot(this.x[i] - this.view.x, this.z[i] - this.view.z) < this.view.r) {
      this.walk[i] = -1
      return -1
    }
    this.alive[i] = 1
    this.count++
    this.stats.spawned++
    const look = Math.floor(r() * 4294967296)
    const body = physique(look)
    this.look[i] = look
    // older people walk slower; the stride is the body's own, so the planted foot stays put at any speed
    this.speed[i] = (1.15 + r() * 0.35) * (1 - 0.35 * Math.max(0, body.age - 0.6))
    this.side[i] = 0.15 + r() * 0.75
    this.stride[i] = walkStride * body.scale
    this.phase[i] = r() * Math.PI * 2
    this.trip[i] = 80 + r() * 600
    this.umbrella[i] = this.wet && r() < 0.7 ? 1 : 0
    this.mode[i] = r() < 0.12 ? Mode.Idle : Mode.Walk
    this.timer[i] = 10 + r() * 70
    this.next[i] = -1
    this.place(i)
    return i
  }

  private remove(i: number) {
    if (this.mode[i] === Mode.Walk && this.walk[i] >= 0 && this.n.walks[this.walk[i]].kind === 1 && this.traffic)
      this.traffic.crossBusy[this.walk[i]]--
    this.alive[i] = 0
    this.walk[i] = -1
    this.count--
    this.stats.removed++
  }

  /** Corner at the end the walker is heading to. */
  private endCorner(w: Walk, dir: number) {
    return dir === 1 ? w.cb : w.ca
  }

  step(dt: number) {
    this.time += dt
    const n = this.n,
      r = this.random
    for (let i = 0; i < this.cap; i++) {
      if (!this.alive[i]) continue
      const m = this.mode[i]
      if (m === Mode.Idle) {
        this.timer[i] -= dt
        if (this.timer[i] <= 0) this.mode[i] = Mode.Walk
        continue
      }
      if (m === Mode.Wait) {
        if (this.mayCross(this.next[i])) this.begin(i, this.next[i])
        continue
      }
      const v = this.speed[i] * (this.wet ? 1.08 : 1)
      const ds = v * dt
      this.phase[i] += (ds / this.stride[i]) * Math.PI * 2
      this.trip[i] -= ds
      if (m === Mode.Turn) {
        const span = Math.hypot(this.tx[i] - this.fx[i], this.tz[i] - this.fz[i])
        this.u[i] += ds
        if (this.u[i] >= span) this.begin(i, this.next[i])
        else this.place(i)
        continue
      }
      const w = n.walks[this.walk[i]]
      this.u[i] += ds
      if (this.u[i] < w.length) {
        this.place(i)
        continue
      }
      // Reached a corner.
      if (w.kind === 1 && this.traffic) this.traffic.crossBusy[w.id]--
      const c = this.endCorner(w, this.dir[i])
      if (c < 0 || (this.trip[i] <= 0 && !this.seen(i))) {
        this.remove(i)
        continue
      }
      const corner = n.corners[c]
      const ex = this.dir[i] === 1 ? w.bx : w.ax,
        ez = this.dir[i] === 1 ? w.bz : w.az
      const hx = this.dir[i] === 1 ? w.bx - w.ax : w.ax - w.bx,
        hz = this.dir[i] === 1 ? w.bz - w.az : w.az - w.bz
      let total = 0
      const opts: [number, number][] = []
      for (const o of corner.walks) {
        if (o === w.id && corner.walks.length > 1) continue
        const ow = n.walks[o]
        const near = Math.hypot(ow.ax - corner.x, ow.az - corner.z) <= Math.hypot(ow.bx - corner.x, ow.bz - corner.z)
        const ox = near ? ow.bx - ow.ax : ow.ax - ow.bx,
          oz = near ? ow.bz - ow.az : ow.az - ow.bz
        const cos = (ox * hx + oz * hz) / (Math.hypot(ox, oz) * Math.hypot(hx, hz) || 1)
        const weight = (ow.kind === 1 ? 0.7 : 1) * (0.25 + Math.max(0, cos) * 1.5)
        total += weight
        opts.push([o, total])
      }
      const x = r() * total
      const choice = opts.find((o) => o[1] >= x)?.[0] ?? w.id
      const cw = n.walks[choice]
      const near = Math.hypot(cw.ax - corner.x, cw.az - corner.z) <= Math.hypot(cw.bx - corner.x, cw.bz - corner.z)
      this.fx[i] = ex
      this.fz[i] = ez
      this.tx[i] = near ? cw.ax : cw.bx
      this.tz[i] = near ? cw.az : cw.bz
      this.next[i] = choice * 2 + (near ? 1 : 0)
      this.u[i] = 0
      this.mode[i] = Mode.Turn
      this.place(i)
    }
    if ((this.tick += dt) >= 0.5) {
      this.tick = 0
      this.balance()
    }
  }

  private seen(i: number) {
    return this.view.r > 0 && Math.hypot(this.x[i] - this.view.x, this.z[i] - this.view.z) < this.view.r
  }

  /** next = walk id × 2 + (1 when entering at its `a` end). */
  private mayCross(next: number) {
    const w = this.n.walks[next >> 1]
    if (w.kind !== 1) return true
    const j = this.n.junctions[w.junction]
    const leg = j.legs[w.side]
    if (j.signal) {
      // Cross a leg while its own traffic is held: during the other phase's green, with time to finish.
      if (aspect(j.signal, leg.phase, this.time) !== 0) return false
      return greenLeft(j.signal, 1 - leg.phase, this.time) > w.length / 1.2 + 2
    }
    return this.traffic ? this.traffic.clear(j.id, w.side) : true
  }

  private begin(i: number, next: number) {
    const w = this.n.walks[next >> 1]
    if (w.kind === 1 && !this.mayCross(next)) {
      this.mode[i] = Mode.Wait
      this.next[i] = next
      this.place(i)
      return
    }
    if (w.kind === 1 && this.traffic) this.traffic.crossBusy[w.id]++
    this.walk[i] = w.id
    this.dir[i] = next & 1 ? 1 : -1
    this.u[i] = 0
    this.mode[i] = Mode.Walk
    this.place(i)
  }

  /** Writes x, z, lift and heading for walker i. */
  place(i: number) {
    const n = this.n,
      pt = this.pt
    const m = this.mode[i]
    if (m === Mode.Turn || m === Mode.Wait) {
      const span = Math.hypot(this.tx[i] - this.fx[i], this.tz[i] - this.fz[i]) || 1
      const f = m === Mode.Wait ? 1 : Math.min(1, this.u[i] / span)
      // Waiting walkers spread out a little around the kerb.
      const spread = m === Mode.Wait ? ((this.look[i] & 255) / 255 - 0.5) * 1.6 : 0
      const dx = (this.tx[i] - this.fx[i]) / span,
        dz = (this.tz[i] - this.fz[i]) / span
      this.x[i] = this.fx[i] + (this.tx[i] - this.fx[i]) * f - dz * spread - (m === Mode.Wait ? dx * (0.6 + ((this.look[i] >> 8) & 255) / 255) : 0)
      this.z[i] = this.fz[i] + (this.tz[i] - this.fz[i]) * f + dx * spread - (m === Mode.Wait ? dz * (0.6 + ((this.look[i] >> 8) & 255) / 255) : 0)
      if (m === Mode.Turn || span > 0.2) this.heading[i] = Math.atan2(dx, dz)
      this.lift[i] = kerbHeight
      return
    }
    const w = n.walks[this.walk[i]]
    const d = this.dir[i]
    if (w.kind === 1) {
      const f = Math.min(1, this.u[i] / (w.length || 1))
      const t = d === 1 ? f : 1 - f
      const dx = (w.bx - w.ax) / (w.length || 1),
        dz = (w.bz - w.az) / (w.length || 1)
      const side = this.side[i] * 1.2 * d
      this.x[i] = w.ax + (w.bx - w.ax) * t - dz * side
      this.z[i] = w.az + (w.bz - w.az) * t + dx * side
      this.heading[i] = Math.atan2(dx * d, dz * d)
      // Kerb ramps at both ends of the crossing.
      const edge = Math.min(f, 1 - f) * (w.length || 1)
      this.lift[i] = kerbHeight * Math.max(0, 1 - edge / 1.6)
      return
    }
    const l = n.links[w.link]
    const mm = d === 1 ? w.from + this.u[i] : w.to - this.u[i]
    along(l, mm, pt)
    const lateral = w.lateral + (w.kind === 2 ? 0.6 : 0.95) * this.side[i] * d
    const tx = pt[2] * d,
      tz = pt[3] * d
    this.x[i] = pt[0] - pt[3] * lateral
    this.z[i] = pt[1] + pt[2] * lateral
    this.heading[i] = Math.atan2(tx, tz)
    this.lift[i] = w.kind === 0 ? kerbHeight : 0
  }

  private balance() {
    const goal = this.goal()
    if (this.count < goal) {
      const want = Math.min(goal - this.count, 2 + Math.ceil((goal - this.count) * 0.1))
      for (let k = 0; k < want * 2 && this.count < goal; k++) this.spawn(false)
    }
    const f = this.focus
    const over = this.count > goal * 1.1
    for (let i = 0; i < this.cap; i++) {
      if (!this.alive[i] || this.seen(i)) continue
      const d = Math.hypot(this.x[i] - f.x, this.z[i] - f.z)
      if (d > f.r * 1.15 || (over && d > f.r * 0.7 && this.mode[i] !== Mode.Wait)) this.remove(i)
    }
  }
}
