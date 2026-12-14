import * as T from 'three'
import type { XY } from '../../model/offers'
import type { Presence, SceneRoute } from '../scene'
import { sidewalkWidth, type Ground } from '../env/ground'
import { transitVehicle, tramVehicle } from '../transit'
import { Figure, figureStride, type FigurePose } from './figure'
import { travelerCar, bicycleModel, wheelGeometry, type VehicleModel } from './vehicles'
import { glassMaterial, vehicleMaterial } from './materials'
import { bike as rig } from './rig'
import { along, kerbHeight, linksNear, type Streets } from './roads'
import type { LifeUniforms } from './uniforms'

/** The simulated person. Position along the route comes from the scene's `presence` (the engine's
 * `locate`) exactly; only the sideways placement (pavement, kerb lane, stop) and the heading are
 * smoothed so legs join without jumps. Rides its bicycle, drives its car, waits at the stop, rides
 * the scenario's bus or tram (with the route on its sign) and watches it pull away after alighting,
 * and stands at the door of wherever the schedule puts it. Feet follow the terrain through the
 * figure's leg IK. */

const roadLift = 0.06
const approach = 0.45 // sim minutes a transit vehicle takes to pull away
export interface TravelerState {
  position: T.Vector3
  heading: number
  riding: boolean
  moving: boolean
  action: string
}
type Ride = 'walk' | 'bike' | 'car' | 'bus' | 'rail'

export class TravelerView {
  readonly group = new T.Group()
  readonly figure: Figure
  readonly state: TravelerState = { position: new T.Vector3(), heading: 0, riding: false, moving: false, action: '' }
  /** While the traveler drives with lights on: front-centre of the car and its forward direction (world). */
  readonly beams = { on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 }
  private car: T.InstancedMesh
  private carGlass: T.InstancedMesh
  private carModel: VehicleModel
  private carWheels: T.InstancedMesh
  private bikeFrame: T.InstancedMesh
  private bikeWheels: T.InstancedMesh
  private crank: T.InstancedMesh
  private bus = new T.Group()
  private tram = new T.Group()
  private busSign: (line: string) => void
  private tramSign: (line: string) => void
  private offset = new T.Vector2()
  private heading = 0
  private phase = 0
  private odo = 0
  private last = new T.Vector3()
  private speed = 0
  private first = true
  private m = new T.Matrix4()
  private q = new T.Quaternion()
  private e = new T.Euler(0, 0, 0, 'YXZ')
  private v = new T.Vector3()
  private near = new Set<number>()
  /** Waiting spots at the scenario's stops (from the streetscape; empty in compact views). */
  stops: { x: number; z: number; face: number; type: 'bus' | 'rail' }[] = []
  private stopFor(x: number, z: number, type: 'bus' | 'rail') {
    let best: (typeof this.stops)[number] | null = null,
      d = 70
    for (const s of this.stops) {
      if (s.type !== type) continue
      const e = Math.hypot(s.x - x, s.z - z)
      if (e < d) {
        d = e
        best = s
      }
    }
    return best
  }

  constructor(
    readonly n: Streets,
    readonly ground: Ground,
    readonly u: LifeUniforms,
  ) {
    this.group.name = 'street-life:traveler'
    // the crowd's body and shading, so the traveller is lit by the street lamps like everyone else
    this.figure = new Figure({}, u)
    const material = vehicleMaterial(u)
    const one = (g: T.BufferGeometry, count = 1) => {
      g.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage))
      const mesh = new T.InstancedMesh(g, material, count)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      this.group.add(mesh)
      return mesh
    }
    this.carModel = travelerCar()
    this.car = one(this.carModel.geometry)
    this.car.material = vehicleMaterial(u, { side: T.DoubleSide })
    // see-through panes: tinted, glossy, reflecting the city at grazing angles
    this.carGlass = new T.InstancedMesh(this.carModel.glass!, glassMaterial(u), 1)
    this.carGlass.frustumCulled = false
    this.carGlass.renderOrder = 3
    this.group.add(this.carGlass)
    this.car.setColorAt(0, new T.Color(0x1eb0de))
    this.carWheels = one(wheelGeometry(), 4)
    for (let i = 0; i < 4; i++) this.carWheels.setColorAt(i, new T.Color(0xb9bdc1))
    const b = bicycleModel()
    this.bikeFrame = one(b.frame)
    this.bikeFrame.setColorAt(0, new T.Color(0xff7d45))
    this.bikeWheels = one(b.wheel, 2)
    this.crank = one(b.crank)
    this.busSign = transitVehicle(this.bus, u)
    this.tramSign = tramVehicle(this.tram, u)
    this.group.add(this.figure.group, this.bus, this.tram)
    this.figure.group.traverse((o) => (o.castShadow = true))
  }

  /** Half-width of the street under a point and the side walk offset. */
  private street(x: number, z: number) {
    linksNear(this.n, x, z, 30, this.near)
    let best = 3.6,
      d = Infinity
    const n = this.n
    for (const id of this.near) {
      const l = n.links[id]
      for (let k = 1; k < l.points.length; k++) {
        const a = l.points[k - 1],
          b = l.points[k]
        const dx = b[0] - a[0],
          dz = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
        const e = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)
        if (e < d) {
          d = e
          best = l.half
        }
      }
    }
    return best
  }

  /** The transit vehicle the traveler last rode, kept for a moment after alighting so it pulls away. */
  private rode: { points: XY[]; via: 'bus' | 'rail'; label: string } | null = null
  private alight: { points: XY[]; via: 'bus' | 'rail'; label: string; minute: number } | null = null
  private transitNear(presence: Presence, routes: SceneRoute[], minute: number) {
    const riding = !presence.wait && (presence.via === 'bus' || presence.via === 'rail')
    if (riding) {
      const r = routes.find((x) => x.active && x.via === presence.via) ?? routes.find((x) => x.via === presence.via)
      this.rode = r ? { points: r.path.points, via: presence.via as 'bus' | 'rail', label: presence.action } : null
      this.alight = null
    } else if (this.rode) {
      this.alight = { ...this.rode, minute }
      this.rode = null
    }
    const a = this.alight
    if (!a || minute < a.minute || minute >= a.minute + approach) {
      if (a && (minute < a.minute || minute >= a.minute + approach)) this.alight = null
      return null
    }
    return { points: a.points, via: a.via, label: a.label, pulling: -(minute - a.minute) / approach }
  }
  private walksByLink: number[][] | null = null
  /** Nearest point on a pavement to (x, z), and the heading that faces away from the road. */
  private kerbSpot(x: number, z: number) {
    const n = this.n
    if (!this.walksByLink) {
      this.walksByLink = n.links.map(() => [])
      for (const w of n.walks) if (w.kind !== 1) this.walksByLink[w.link].push(w.id)
    }
    linksNear(n, x, z, 40, this.near)
    const pt = [0, 0, 0, 0]
    let best: { x: number; z: number; face: number } | null = null,
      d = 45
    for (const id of this.near) {
      const l = n.links[id]
      for (const wid of this.walksByLink[id]) {
        const w = n.walks[wid]
        // Project onto the link centreline, clamp to the pavement's span.
        let bm = w.from,
          bd = Infinity
        for (let k = 1; k < l.points.length; k++) {
          const a = l.points[k - 1],
            b = l.points[k]
          const dx = b[0] - a[0],
            dz = b[1] - a[1]
          const len2 = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2))
          const e = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)
          if (e < bd) {
            bd = e
            bm = l.cum[k - 1] + Math.sqrt(len2) * t
          }
        }
        const m = Math.max(w.from + 1, Math.min(w.to - 1, bm))
        along(l, m, pt)
        const sx = pt[0] - pt[3] * w.lateral,
          sz = pt[1] + pt[2] * w.lateral
        const e = Math.hypot(sx - x, sz - z)
        if (e < d) {
          d = e
          const side = Math.sign(w.lateral) || 1
          best = { x: sx, z: sz, face: Math.atan2(-pt[3] * side, pt[2] * side) }
        }
      }
    }
    return best
  }
  /** Type of the transit leg the traveler is waiting for. */
  private nextTransit(routes: SceneRoute[]): 'bus' | 'rail' | null {
    const i = routes.findIndex((r) => r.active)
    for (let k = Math.max(0, i); i >= 0 && k < routes.length; k++)
      if (routes[k].via === 'bus' || routes[k].via === 'rail') return routes[k].via as 'bus' | 'rail'
    return null
  }
  /** Where the traveler's car stands: at the end of the last drive, or before the first drive at its start. Routes
   * come in day order; the active one is in progress or next, so earlier ones are done. */
  private parkedCar(routes: SceneRoute[]) {
    const active = routes.findIndex((r) => r.active)
    const done = active < 0 ? routes.length : active
    let at: { x: number; z: number; dx: number; dz: number } | null = null
    for (let k = done - 1; k >= 0 && !at; k--) {
      const p = routes[k].path.points
      if (routes[k].via !== 'car' || p.length < 2) continue
      const [x, z] = p[p.length - 1]
      const dx = x - p[p.length - 2][0],
        dz = z - p[p.length - 2][1]
      const l = Math.hypot(dx, dz) || 1
      at = { x, z, dx: dx / l, dz: dz / l }
    }
    for (let k = done; k < routes.length && !at; k++) {
      const p = routes[k].path.points
      if (routes[k].via !== 'car' || p.length < 2) continue
      const [x, z] = p[0]
      const dx = p[1][0] - x,
        dz = p[1][1] - z
      const l = Math.hypot(dx, dz) || 1
      at = { x, z, dx: dx / l, dz: dz / l }
    }
    return at
  }

  update(st: Presence, routes: SceneRoute[], minute: number, delta: number, stamp: number, reduced: boolean, night: number, wet: boolean) {
    const g = this.ground
    const [px, pz] = st.point
    let dx = st.ahead[0] - px,
      dz = st.ahead[1] - pz
    const dl = Math.hypot(dx, dz)
    const ride: Ride = st.via === 'rail' ? 'rail' : st.via === 'bus' ? 'bus' : st.via === 'car' ? 'car' : st.via === 'bike' ? 'bike' : 'walk'
    const moving = !st.wait && dl > 1e-6
    if (dl > 1e-6) {
      dx /= dl
      dz /= dl
    } else {
      dx = Math.sin(this.heading)
      dz = Math.cos(this.heading)
    }
    // Sideways placement to the right of travel.
    const half = this.street(px, pz)
    const kerbSide = half + sidewalkWidth * 0.5
    let lateral = kerbSide
    if (moving && ride === 'bike') lateral = Math.max(0.9, half - 0.9)
    else if (moving && ride === 'car') lateral = half <= 3.7 ? 1.8 : half <= 4.7 ? 1.45 : half - 1.8
    else if (moving && (ride === 'bus' || ride === 'rail')) lateral = Math.max(1.6, half - 1.8)
    else if (st.wait && st.action.startsWith('Waiting for')) lateral = half + sidewalkWidth * 0.62
    const rx = -dz,
      rz = dx
    const k = reduced || this.first ? 1 : 1 - Math.exp(-delta * 3.5)
    // Waiting for the scenario's bus or tram: stand at its stop (shelter or platform edge).
    const waitingFor = st.wait && st.action.startsWith('Waiting for') ? this.nextTransit(routes) : null
    const stop = waitingFor ? this.stopFor(px, pz, waitingFor) : null
    // At home, at work or at the venue: on the pavement by the door, not in the junction.
    const placeSpot = st.wait && !waitingFor && st.via === 'walk' ? this.kerbSpot(px, pz) : null
    let tx: number, tz: number
    if (placeSpot) {
      tx = placeSpot.x - px
      tz = placeSpot.z - pz
    } else if (stop) {
      tx = stop.x - px
      tz = stop.z - pz
    } else if (moving || this.first) {
      tx = rx * lateral
      tz = rz * lateral
    } else {
      // Keep the side, adjust the distance from the centreline.
      const len = this.offset.length() || 1
      tx = (this.offset.x / len) * lateral
      tz = (this.offset.y / len) * lateral
    }
    const before = this.offset.clone()
    this.offset.x += (tx - this.offset.x) * k
    this.offset.y += (tz - this.offset.y) * k
    // Still walking over to the spot (e.g. from the corner to the shelter).
    const settling = !moving && Math.hypot(tx - this.offset.x, tz - this.offset.y) > 0.35
    const drift = this.offset.clone().sub(before)
    const x = px + this.offset.x,
      z = pz + this.offset.y
    // Heading: travel direction while moving; facing the road while waiting for a vehicle.
    let target = this.heading
    if (moving) target = Math.atan2(dx, dz)
    else if (settling && drift.length() > 1e-4) target = Math.atan2(drift.x, drift.y)
    else if (stop) target = stop.face
    else if (placeSpot) target = placeSpot.face
    else if (st.wait && st.action.startsWith('Waiting for')) target = Math.atan2(-this.offset.x, -this.offset.y)
    let diff = target - this.heading
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    this.heading += diff * (reduced || this.first ? 1 : 1 - Math.exp(-delta * 7))
    const onKerb = !moving || ride === 'walk'
    const y = g.height(x, z) + roadLift + (onKerb ? kerbHeight : 0)
    // Speed over the ground (render-space, so playback speed shows up as fast walking).
    const step = this.first ? 0 : Math.hypot(x - this.last.x, z - this.last.z)
    this.last.set(x, y, z)
    this.first = false
    const speed = delta > 0 ? Math.min(30, step / delta) : 0
    this.speed += (speed - this.speed) * Math.min(1, delta * 6)
    this.odo += step
    // Natural cadence capped: fast playback slides the feet rather than blurring the legs.
    this.phase += reduced ? 0 : ((Math.PI * 2 * Math.min(Math.max(this.speed, moving ? 1.1 : 0), 2.1)) / figureStride) * delta

    const heading = this.heading
    const fwdX = Math.sin(heading),
      fwdZ = Math.cos(heading)
    const showCar = (moving && ride === 'car') || st.action === 'Getting the car'
    const showBike = (moving && ride === 'bike') || st.action === 'Unlocking bike'
    const showBus = moving && ride === 'bus'
    const showTram = moving && ride === 'rail'
    const ground = (lx: number, lz: number) => {
      const wx = x + lx * Math.cos(heading) + lz * fwdX,
        wz = z - lx * Math.sin(heading) + lz * fwdZ
      return g.height(wx, wz) + roadLift + (onKerb ? kerbHeight : 0) - y
    }
    const pose: FigurePose = { kind: 'stand', phase: this.phase, speed: Math.min(this.speed, 1.8), time: reduced ? 0 : stamp, ground }
    this.figure.group.visible = true
    this.figure.group.position.set(x, y, z)
    this.figure.group.rotation.set(0, heading, 0)
    if ((moving && ride === 'walk') || settling) pose.kind = 'walk'
    else if (st.wait && st.action.startsWith('Waiting for')) pose.kind = 'wait'
    // Vehicles.
    const pitchAt = (cx: number, cz: number, len: number) => {
      const hf = g.height(cx + fwdX * len * 0.35, cz + fwdZ * len * 0.35),
        hb = g.height(cx - fwdX * len * 0.35, cz - fwdZ * len * 0.35)
      return { pitch: -Math.atan2(hf - hb, len * 0.7), y: (hf + hb) / 2 + roadLift }
    }
    const lights = night > 0.35 || wet ? 1 : 0
    this.car.visible = this.carWheels.visible = this.carGlass.visible = false
    this.beams.on = false
    this.bikeFrame.visible = this.bikeWheels.visible = this.crank.visible = false
    this.bus.visible = this.tram.visible = false
    if (showCar) {
      const len = this.carModel.length
      const { pitch, y: cy } = pitchAt(x, z, len)
      this.e.set(pitch, heading, 0)
      this.q.setFromEuler(this.e)
      // Parked: the traveler stands at the driver's door; driving: seated at the wheel.
      // Parked in the kerb lane beside the pavement (to the traveler's left).
      const reach = sidewalkWidth * 0.5 + 1.05
      const cx = moving ? x : x + fwdX * 0.5 + Math.cos(heading) * reach,
        cz = moving ? z : z + fwdZ * 0.5 - Math.sin(heading) * reach
      this.placeCar(cx, cy, cz, lights, moving && this.speed < 0.5 ? 1 : 0)
      const fwd = new T.Vector3(0, 0, 1).applyQuaternion(this.q)
      const half = this.carModel.length / 2
      Object.assign(this.beams, { on: moving && lights > 0, x: cx + fwd.x * half, y: cy + 0.7, z: cz + fwd.z * half, dx: fwd.x, dy: fwd.y, dz: fwd.z })
      if (moving) {
        const [sx, sy, sz] = this.carModel.driver
        this.v.set(sx, sy - 0.45, sz).applyQuaternion(this.q)
        this.figure.group.position.set(cx + this.v.x, cy + this.v.y, cz + this.v.z)
        this.figure.group.rotation.set(pitch, heading, 0, 'YXZ')
        pose.kind = 'sit'
      }
    } else {
      const parked = this.parkedCar(routes)
      if (parked && !moving) {
        const px2 = parked.x - parked.dz * (half - 1.05),
          pz2 = parked.z + parked.dx * (half - 1.05)
        const h = Math.atan2(parked.dx, parked.dz)
        this.e.set(0, h, 0)
        this.q.setFromEuler(this.e)
        this.placeCar(px2, g.height(px2, pz2) + roadLift, pz2, 0, 0)
      }
    }
    if (showBike) {
      const parkedBike = !moving
      const bx = parkedBike ? x + fwdX * 0.3 + Math.cos(heading) * 0.6 : x,
        bz = parkedBike ? z + fwdZ * 0.3 - Math.sin(heading) * 0.6 : z
      const { pitch, y: by } = pitchAt(bx, bz, rig.wheelbase)
      this.e.set(pitch, heading, 0)
      this.q.setFromEuler(this.e)
      this.m.compose(this.v.set(bx, parkedBike ? g.height(bx, bz) + roadLift + kerbHeight : by, bz), this.q, new T.Vector3(1, 1, 1))
      const base = this.m.clone()
      this.bikeFrame.setMatrixAt(0, base)
      const spin = this.odo / rig.wheelR
      ;[-rig.wheelbase / 2, rig.wheelbase / 2].forEach((wz, i) => {
        this.m.makeRotationX(spin).setPosition(0, rig.wheelR, wz).premultiply(base)
        this.bikeWheels.setMatrixAt(i, this.m)
      })
      const crankAngle = spin / 2.6
      this.m.makeRotationX(crankAngle).setPosition(rig.crank[0], rig.crank[1], rig.crank[2]).premultiply(base)
      this.crank.setMatrixAt(0, this.m)
      this.signal(this.bikeFrame, lights, 0)
      for (const mesh of [this.bikeFrame, this.bikeWheels, this.crank]) {
        mesh.visible = true
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
      }
      if (moving) {
        this.figure.group.position.copy(this.v.set(bx, by, bz))
        this.figure.group.rotation.set(pitch, heading, 0, 'YXZ')
        pose.kind = 'ride'
        pose.phase = crankAngle + Math.PI
      }
    }
    // Scenario transit: the ridden vehicle carries the traveler; it also pulls in and away at stops.
    const near = this.transitNear(st, routes, minute)
    const carry = (group: T.Group, sign: (s: string) => void, label: string, cx: number, cz: number, h: number, seated: boolean) => {
      const len = group === this.tram ? 30 : 12.8
      const fx = Math.sin(h),
        fz = Math.cos(h)
      const hf = g.height(cx + fx * len * 0.35, cz + fz * len * 0.35),
        hb = g.height(cx - fx * len * 0.35, cz - fz * len * 0.35)
      group.visible = true
      group.position.set(cx, (hf + hb) / 2 + roadLift, cz)
      group.rotation.set(-Math.atan2(hf - hb, len * 0.7), h, 0, 'YXZ')
      sign(label)
      if (seated) {
        // Window seat on the kerb side, a little ahead of the middle.
        const local = new T.Vector3(-0.85, group === this.tram ? 0.32 : 0.62, 1.6).applyEuler(group.rotation)
        this.figure.group.position.set(cx + local.x, group.position.y + local.y, cz + local.z)
        this.figure.group.rotation.copy(group.rotation)
        pose.kind = 'sit'
      }
    }
    if (showBus || showTram) {
      // The figure stands in for the vehicle position: centre the body on the traveler point.
      const cx = x - fwdX * 1.6,
        cz = z - fwdZ * 1.6
      carry(showBus ? this.bus : this.tram, showBus ? this.busSign : this.tramSign, st.action, cx, cz, heading, true)
    } else if (near) {
      const { pulling } = near
      const pts = near.points
      if (pts.length >= 2) {
        const startSide = pulling > 0
        const [ax, az] = startSide ? pts[0] : pts[pts.length - 1]
        const [bx, bz] = startSide ? pts[1] : pts[pts.length - 2]
        let ux = startSide ? bx - ax : ax - bx,
          uz = startSide ? bz - az : az - bz
        const ul = Math.hypot(ux, uz) || 1
        ux /= ul
        uz /= ul
        const h = Math.atan2(ux, uz)
        const p = Math.abs(pulling)
        // Decelerate in (s = 70·p²) and accelerate away; stop alongside the waiting spot.
        const along = (startSide ? -1 : 1) * 70 * p * p
        const lat = Math.max(1.6, this.street(ax, az) - 1.8)
        let sx = ax - uz * lat + ux * 4,
          sz = az + ux * lat + uz * 4
        const spot = startSide ? this.stopFor(ax, az, near.via) : null
        if (spot) {
          // Project the spot onto the kerb lane: step from the pavement towards the road centre.
          const fx2 = Math.sin(spot.face),
            fz2 = Math.cos(spot.face)
          const reach = this.street(spot.x, spot.z) + 0.9 - lat
          sx = spot.x + fx2 * reach - ux * 2
          sz = spot.z + fz2 * reach - uz * 2
        }
        const cx = sx + ux * along,
          cz = sz + uz * along
        const bus = near.via === 'bus'
        carry(bus ? this.bus : this.tram, bus ? this.busSign : this.tramSign, near.label, cx, cz, h, false)
        if (startSide && p < 0.12) {
          pose.kind = 'board'
          pose.speed = 0.8
        }
      }
    }
    // In the rain an umbrella outdoors (not under a shelter); a cup at the coffee stop; a phone while waiting.
    const still = pose.kind === 'stand' || pose.kind === 'wait'
    if (wet && (pose.kind === 'walk' || (still && !stop))) pose.hold = 'umbrella'
    else if (pose.kind === 'stand' && /coffee/i.test(st.action)) pose.hold = 'coffee'
    this.figure.pose(pose)
    // Riding = inside a vehicle (car, bus, tram); a cyclist is framed like a walker.
    const riding = moving && ride !== 'walk' && ride !== 'bike'
    this.state.position.copy(riding ? this.v.set(x, y, z) : this.figure.group.position)
    this.state.heading = heading
    this.state.riding = riding
    this.state.moving = moving
    this.state.action = st.action
  }

  private signal(mesh: T.InstancedMesh, lights: number, brake: number) {
    const s = mesh.geometry.getAttribute('signal') as T.InstancedBufferAttribute
    ;(s.array as Float32Array).fill(0)
    for (let i = 0; i < mesh.count; i++) {
      ;(s.array as Float32Array)[i * 4] = lights
      ;(s.array as Float32Array)[i * 4 + 1] = brake
    }
    s.needsUpdate = true
  }
  private placeCar(cx: number, cy: number, cz: number, lights: number, brake: number) {
    this.m.compose(this.v.set(cx, cy, cz), this.q, new T.Vector3(1, 1, 1))
    const base = this.m.clone()
    this.car.setMatrixAt(0, base)
    this.carGlass.setMatrixAt(0, base)
    this.carGlass.instanceMatrix.needsUpdate = true
    this.carGlass.visible = true
    this.carModel.wheels.forEach((w, i) => {
      this.m
        .makeRotationX(this.odo / w.r)
        .scale(new T.Vector3(w.w, w.r, w.r))
        .setPosition(w.x, w.r, w.z)
        .premultiply(base)
      this.carWheels.setMatrixAt(i, this.m)
    })
    this.signal(this.car, lights, brake)
    for (const mesh of [this.car, this.carWheels]) {
      mesh.visible = true
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  dispose() {
    this.figure.dispose()
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        const mat = o.material as T.Material | T.Material[]
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          ;(m as T.MeshBasicMaterial).map?.dispose()
          m.dispose()
        }
      }
    })
  }
}
