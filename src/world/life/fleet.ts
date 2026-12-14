import * as T from 'three'
import type { Ground } from '../env/ground'
import { pose, Turn, wrap, type Streets } from './roads'
import { Kind, type Traffic } from './traffic'
import { busModel, carModels, carStyles, farModel, fleetMaterial, vehicleGlass, wheelGeometry, wheelGeometryMid, bicycleModel, type Livery, type VehicleModel } from './vehicles'
import { glow } from './materials'
import { crowdMesh, Pose } from './humans'
import { bike } from './rig'
import type { LifeUniforms } from './uniforms'
import type { Parked } from './streetscape'

/** Draws the ambient traffic (scenery) and parked cars in three levels of detail: close to the camera a lofted body
 * per style with see-through glass, a cabin, seams and detailed wheels that roll and steer; in the middle distance a
 * coarser loft with opaque glass and simple wheels; beyond, one ≈ 90-triangle body for everything, so the city-wide
 * overview costs two draw calls for its traffic. Head and tail lights, brake lights and indicators are per-instance
 * HDR emissive states; paint carries a per-instance metallic flake and road grime. */

const roadLift = 0.06
// Real-world paint mix (white, black, greys, silver, blue, red, others), sRGB hex, share, metallic flake.
const paints = [
  [0xe9e9e6, 24, 0.05],
  [0x141518, 19, 0.35],
  [0x5d6266, 12, 0.85],
  [0xa4a9ad, 13, 0.95],
  [0x23466e, 8, 0.8],
  [0x8e1a1a, 8, 0.55],
  [0x2f4a3a, 3, 0.7],
  [0x6e5a45, 3, 0.75],
  [0xb9ae95, 3, 0.6],
  [0x3b3f6b, 2, 0.8],
  [0xc56a1c, 2, 0.3],
  [0x7b8f9b, 3, 0.9],
] as const
const paintTotal = paints.reduce((a, p) => a + p[1], 0)
function pickPaint(seed: number) {
  let x = ((seed % 1000) / 1000) * paintTotal
  for (const p of paints) if ((x -= p[1]) <= 0) return p
  return paints[0]
}
function paintOf(seed: number) {
  return pickPaint(seed)[0]
}
/** Metallic flake of a paint colour (0 for colours outside the mix, e.g. taxi yellow). */
function flakeOf(hex: number) {
  for (const p of paints) if (p[0] === hex) return p[2]
  return 0.1
}
const rims = [0xb9bdc1, 0xb9bdc1, 0xa8acb0, 0x4b4e52, 0x1d1e20, 0xc9ccd0]
/** Tops worn by drivers and passengers. */
const shirts = [0x1c2430, 0x3a3f46, 0xd8d6d0, 0x23395a, 0x5a2a2a, 0x2f4a3a, 0x6b6f75, 0x141518]

/** A city's fleet: the mix of private car classes, its taxis' colours and its buses' livery (generic colours, no
 * operator's marks). */
export interface CityFleet {
  /** Shares of sedan, hatchback, SUV, van and pickup among private cars (taxis come on top of these). */
  mix: [number, number, number, number, number]
  taxi: number[]
  bus: Livery
}
const fleets: Record<string, CityFleet> = {
  seattle: { mix: [0.25, 0.2, 0.37, 0.08, 0.1], taxi: [0xe9e9e6, 0x1f3d66, 0xf2c230], bus: { body: 0xf1f2ee, band: 0x2f7a5a, stripe: 0xf0b31c } },
  nyc: { mix: [0.38, 0.12, 0.33, 0.13, 0.04], taxi: [0xf2b51c], bus: { body: 0xeef0f2, band: 0x1d4f9c, stripe: 0x1d4f9c } },
  chicago: { mix: [0.34, 0.12, 0.36, 0.1, 0.08], taxi: [0x1f4b8f, 0xf2c230, 0xe9e9e6], bus: { body: 0xeceeef, band: 0x2a4f8f, stripe: 0xc8202a } },
  sf: { mix: [0.3, 0.26, 0.3, 0.08, 0.06], taxi: [0xf2c230, 0xe9e9e6, 0x3a6ea5], bus: { body: 0xeceae4, band: 0xb3242a, stripe: 0x2b2b2b } },
  dallas: { mix: [0.27, 0.08, 0.37, 0.07, 0.21], taxi: [0xe9e9e6, 0xf2c230], bus: { body: 0xf0f1ef, band: 0x1f6f8b, stripe: 0xf0a020 } },
}
const generic: CityFleet = { mix: [0.32, 0.18, 0.32, 0.09, 0.09], taxi: [0xf2c230, 0xe9e9e6], bus: { body: 0xeef0ef, band: 0x1f6f8b, stripe: 0xe8b02a } }
/** Fleet of a city id (seattle, nyc, chicago, sf, dallas; anything else gets a generic North American mix). */
export function cityFleet(id?: string | null): CityFleet {
  return (id && fleets[id]) || generic
}
/** Lamp state of traffic vehicle i from the microsimulation, into `out` as [lights, brake, left, right]: brake
 * when decelerating harder than 0.7 m/s² and held while stopped; the indicator on the side of the turn within 45 m of
 * the junction and through it, and on the side of a lane change, while it is wanted and while the car moves across. */
export function signalsOf(t: Traffic, i: number, lights: number, out: number[]) {
  const n = t.n
  const p = n.paths[t.path[i]]
  let left = 0,
    right = 0
  const c = p.kind === 1 ? p.id : t.next[i]
  if (c >= 0) {
    const turn = n.paths[c].turn
    const close = p.kind === 1 || p.length - t.s[i] < 45
    if (close && turn === Turn.L) left = 1
    if (close && turn === Turn.R) right = 1
  }
  // a lane change still wanted: the car will move by (this lane's offset − the target's), the same sign as `lat`
  const want = t.target[i] >= 0 && t.target[i] !== t.path[i] ? p.offset - n.paths[t.target[i]].offset : 0
  if (t.lat[i] > 0.3 || want > 0.3) left = 1
  if (t.lat[i] < -0.3 || want < -0.3) right = 1
  out[0] = lights
  out[1] = t.acc[i] < -0.7 || (t.v[i] < 0.2 && t.stopped[i] > 0.3) ? 1 : 0
  out[2] = left
  out[3] = right
  return out
}
/** City id from the world pack's file names (`{city}.dem.bin`), when there is one. */
function cityOf(ground: Ground) {
  const file = ground.world?.pack.dem.file
  return file ? file.split('/').pop()!.replace(/\.dem\.bin$/, '') : null
}
/** Class index (sedan 0, hatch 1, SUV 2, van 3, pickup 4) for a uniform 0…1 draw. */
export function classOf(mix: CityFleet['mix'], y: number) {
  const total = mix.reduce((a, b) => a + b, 0)
  let x = y * total
  for (let k = 0; k < mix.length; k++) if ((x -= mix[k]) < 0) return k
  return mix.length - 1
}
/** Falloff of a distant lamp sprite at d = 2·|gl_PointCoord − ½|, valid GLSL and JS (with `max`). d reaches √2 at
 * the sprite corners and ≈ 2 when an MSAA sample falls outside a small point: the clamp keeps it ≥ 0, or the additive
 * `glow` blend would subtract light from the HDR target (black specks with a cyan fringe on rainy overviews). */
export const lampFalloff = 'max(1.0 - d * d, 0.0)'
/** Detailed models within this many metres of the camera (single views only). */
export const closeRange = 55

export interface FleetFrame {
  camera: T.Camera
  /** Detailed models within this many metres of the camera; 0 = far models only. */
  near: number
  night: number
  wet: boolean
  stamp: number
}

export class Fleet {
  readonly group = new T.Group()
  private models: VehicleModel[]
  /** Middle-distance bodies per style. */
  private styleMeshes: T.InstancedMesh[]
  /** Close bodies and their glass per style. */
  private closeMeshes: T.InstancedMesh[]
  private glassMeshes: T.InstancedMesh[]
  private wheels: T.InstancedMesh
  private closeWheels: T.InstancedMesh
  private far: T.InstancedMesh
  private bikeFrames: T.InstancedMesh
  private bikeWheels: T.InstancedMesh
  private cranks: T.InstancedMesh
  private riders: T.InstancedMesh
  private beams: T.InstancedMesh
  private m = new T.Matrix4()
  private q = new T.Quaternion()
  private e = new T.Euler(0, 0, 0, 'YXZ')
  private v3 = new T.Vector3()
  private s3 = new T.Vector3(1, 1, 1)
  private c = new T.Color()
  private a = [0, 0, 0, 0]
  private b = [0, 0, 0, 0]
  private frustum = new T.Frustum()
  private pv = new T.Matrix4()
  private sphere = new T.Sphere()
  private taxiShare: number
  readonly fleet: CityFleet
  /** Drivers and passengers seen through the glass of close cars. */
  private occupants: T.InstancedMesh
  nearCount = 0
  farCount = 0

  constructor(
    readonly traffic: Traffic,
    readonly n: Streets,
    readonly ground: Ground,
    readonly u: LifeUniforms,
    readonly parked: Parked[],
    options: { compact: boolean; taxis?: number; city?: string },
  ) {
    this.group.name = 'street-life:fleet'
    this.taxiShare = options.taxis ?? 0.06
    this.fleet = cityFleet(options.city ?? cityOf(ground))
    const cap = traffic.cap
    const nearCap = options.compact ? 1 : 700
    const material = fleetMaterial(u, { clearcoat: false })
    const bodyMid = fleetMaterial(u, { coat: true })
    const bodyClose = fleetMaterial(u, { coat: true, side: T.DoubleSide })
    const glass = vehicleGlass(u)
    const instanced = (g: T.BufferGeometry, count: number, name: string, shadow = true, mat: T.Material = material) => {
      g.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage))
      // engine running (daytime running lights); written per frame with the signals
      g.setAttribute('run', new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage))
      if (mat === bodyMid || mat === bodyClose)
        g.setAttribute('coat', new T.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(T.DynamicDrawUsage))
      const mesh = new T.InstancedMesh(g, mat, count)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      mesh.name = 'street-life:' + name
      this.group.add(mesh)
      return mesh
    }
    this.models = [...carModels(), busModel(this.fleet.bus)]
    const closeCap = options.compact ? 1 : 40
    this.styleMeshes = this.models.map((model) => instanced(model.mid ?? model.geometry, nearCap, model.name, true, bodyMid))
    this.closeMeshes = this.models.map((model) => instanced(model.geometry, model.name === 'bus' ? 6 : closeCap, model.name + ':close', true, bodyClose))
    this.glassMeshes = this.models.map((model) => {
      const mesh = new T.InstancedMesh(model.glass ?? new T.BufferGeometry(), glass, model.name === 'bus' ? 6 : closeCap)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.renderOrder = 2
      mesh.name = 'street-life:' + model.name + ':glass'
      this.group.add(mesh)
      return mesh
    })
    this.wheels = instanced(wheelGeometryMid(), options.compact ? 1 : nearCap * 4, 'wheels')
    this.closeWheels = instanced(wheelGeometry(), options.compact ? 1 : closeCap * 6 * 4, 'wheels:close')
    this.far = instanced(farModel().geometry, cap, 'far-traffic', false)
    const bikeModel = bicycleModel()
    this.bikeFrames = instanced(bikeModel.frame, options.compact ? 1 : 120, 'bicycles')
    this.bikeWheels = instanced(bikeModel.wheel, options.compact ? 1 : 240, 'bicycle-wheels')
    this.cranks = instanced(bikeModel.crank, options.compact ? 1 : 120, 'cranks')
    this.riders = crowdMesh(u, options.compact ? 1 : 120)
    this.riders.name = 'street-life:cyclists'
    this.group.add(this.riders)
    this.occupants = crowdMesh(u, options.compact ? 1 : closeCap * 2)
    this.occupants.name = 'street-life:occupants'
    this.occupants.castShadow = false
    this.group.add(this.occupants)
    // Headlight beams on the road (additive decals), near cars after dark.
    let map: T.Texture | null = null
    if (typeof document !== 'undefined') {
      // A soft cone: bright near the bumper, spreading and fading with distance, zero at every edge.
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 64
      const ctx = canvas.getContext('2d')!
      const img = ctx.createImageData(32, 64)
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 32; x++) {
          const v = y / 63,
            u = (x - 15.5) / 16
          const width = 0.25 + 0.7 * v
          const across = Math.exp(-((u / width) ** 2) * 2.5)
          const along = Math.sin(Math.min(1, v * 6) * Math.PI * 0.5) * (1 - v) ** 1.6
          const a = Math.max(0, Math.min(1, across * along * 1.4)) * (1 - Math.abs(u) ** 6)
          img.data.set([255, 255, 255, Math.round(a * 255)], (y * 32 + x) * 4)
        }
      ctx.putImageData(img, 0, 0)
      map = new T.CanvasTexture(canvas)
    }
    this.beams = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map, color: 0xfff1d6, transparent: true, depthWrite: false, ...glow }),
      options.compact ? 1 : nearCap,
    )
    this.beams.count = 0
    this.beams.frustumCulled = false
    this.beams.renderOrder = 3
    this.beams.name = 'street-life:headlight-beams'
    this.group.add(this.beams)
    this.makeLampPoints(cap * 2)
  }

  private styleOf(i: number) {
    const t = this.traffic
    if (t.kind[i] === Kind.Bus) return this.models.length - 1
    const x = t.style[i] / 256
    if (x < this.taxiShare) return carStyles.indexOf('taxi')
    return classOf(this.fleet.mix, (x - this.taxiShare) / (1 - this.taxiShare))
  }
  /** Paint of a taxi from its seed (the city's taxi colours). */
  private taxiPaint(seed: number) {
    const c = this.fleet.taxi
    return c[(seed >>> 9) % c.length]
  }

  /** Back sample: a point `back` metres behind the front bumper of vehicle i, across paths. */
  private behind(i: number, back: number, out: number[]) {
    const t = this.traffic,
      n = this.n
    const p = n.paths[t.path[i]]
    const s = t.s[i] - back
    if (s >= 0 || t.prev[i] < 0) return pose(n, p, Math.max(0, s), out, t.lat[i])
    const q = n.paths[t.prev[i]]
    return pose(n, q, q.length + s, out, t.lat[i])
  }

  update(f: FleetFrame) {
    const t = this.traffic,
      g = this.ground
    const cam = f.camera.position
    this.pv.multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.pv)
    const lights = f.night > 0.35 || f.wet ? 1 : 0
    const counts = new Array(this.styleMeshes.length).fill(0)
    let wheels = 0,
      far = 0,
      bikes = 0,
      beams = 0
    const a = this.a,
      b = this.b,
      m = this.m,
      e = this.e,
      q = this.q,
      v3 = this.v3
    const put = (mesh: T.InstancedMesh, k: number, hex: number, s0: number, s1: number, s2: number, s3: number, flake = 0, grime = 0, run = 0) => {
      mesh.setMatrixAt(k, m)
      mesh.setColorAt(k, this.c.setHex(hex))
      const sig = mesh.geometry.getAttribute('signal').array as Float32Array
      sig[k * 4] = s0
      sig[k * 4 + 1] = s1
      sig[k * 4 + 2] = s2
      sig[k * 4 + 3] = s3
      const r = mesh.geometry.getAttribute('run') as T.BufferAttribute | undefined
      if (r) (r.array as Float32Array)[k] = run
      const coat = mesh.geometry.getAttribute('coat') as T.BufferAttribute | undefined
      if (coat) {
        const a = coat.array as Float32Array
        a[k * 2] = flake
        a[k * 2 + 1] = grime
      }
    }
    const closeCounts = new Array(this.closeMeshes.length).fill(0)
    let closeWheels = 0
    const close2 = f.near > 0 ? closeRange * closeRange : 0
    const q2 = this.q2
    /** Body, glass and wheels of one vehicle; close or middle detail by distance. */
    const occ = this.occupants
    let seated = 0
    const body = (style: number, d2: number, hex: number, s0: number, s1: number, s2: number, s3: number, seed: number, spin: number, steer: number, run = 1) => {
      const model = this.models[style]
      const close = d2 < close2 && closeCounts[style] < this.closeMeshes[style].instanceMatrix.count
      const mesh = close ? this.closeMeshes[style] : this.styleMeshes[style]
      const k = close ? closeCounts[style]++ : counts[style]++
      // road film: most cars fairly clean, a few dirty
      const grime = (((seed >>> 4) & 255) / 255) ** 2 * 0.5
      put(mesh, k, hex, s0, s1, s2, s3, flakeOf(hex), grime, run)
      if (close) this.glassMeshes[style].setMatrixAt(k, m)
      const base = this.base.copy(m)
      if (close && run && model.name !== 'bus') {
        // the driver, and a passenger in about a third of the cars, seated (hips over the cushion, feet forward)
        const [sx, sy, sz] = model.driver
        for (const side of seed & 0x30000 ? [1] : [1, -1]) {
          if (seated >= occ.instanceMatrix.count) break
          m.makeTranslation(side * sx, sy - 0.45, sz).premultiply(base)
          occ.setMatrixAt(seated, m)
          const h = seed ^ (side > 0 ? 0 : 0x5bd1e995)
          occ.setColorAt(seated, this.c.setHex(shirts[(h >>> 3) % shirts.length]))
          const gait = occ.geometry.getAttribute('gait')?.array as Float32Array | undefined
          if (gait) gait.set([0, 0, Pose.sit, 0.92 + ((h >>> 8) & 15) / 200], seated * 4)
          const bottom = occ.geometry.getAttribute('bottom')?.array as Float32Array | undefined
          bottom?.set([0.04, 0.05, 0.08 + ((h >>> 12) & 7) / 60], seated * 3)
          const tone = occ.geometry.getAttribute('tone')?.array as Float32Array | undefined
          tone?.set([((h >>> 16) & 255) / 255, ((h >>> 24) & 255) / 255], seated * 2)
          const st = occ.geometry.getAttribute('style')?.array as Float32Array | undefined
          if (st) st[seated] = (h >>> 5) & 3
          seated++
        }
        m.copy(base)
      }
      const rim = model.name === 'bus' ? 0xc4c8ca : model.name === 'van' || model.name === 'pickup' ? (seed & 1 ? 0x8c9094 : 0x2a2b2d) : rims[(seed >>> 12) % rims.length]
      const wm = close ? this.closeWheels : this.wheels
      for (const w of model.wheels) {
        const n = close ? closeWheels : wheels
        if (n >= wm.instanceMatrix.count) break
        q.setFromAxisAngle(this.xAxis, spin / w.r)
        if (w.z > 0 && steer) q.premultiply(q2.setFromAxisAngle(this.up, steer))
        m.compose(v3.set(w.x, w.r, w.z), q, this.s3.set(w.w, w.r, w.r)).premultiply(base)
        put(wm, n, rim, 0, 0, 0, 0)
        if (close) closeWheels++
        else wheels++
      }
      m.copy(base)
      return close
    }
    const near2 = f.near * f.near
    // Beyond ~1.5 km from a low camera the haze hides traffic anyway.
    const maxFar = Math.max(1500, (cam.y - g.height(cam.x, cam.z)) * 5)
    const maxFar2 = maxFar * maxFar
    const glowOn = lights > 0
    const lp = this.lampPoints.geometry.getAttribute('position').array as Float32Array
    const lc = this.lampPoints.geometry.getAttribute('color').array as Float32Array
    let lamps = 0
    for (let i = 0; i < t.cap; i++) {
      if (!t.alive[i]) continue
      const len = t.len[i]
      const kind = t.kind[i]
      // Centre sample first for culling, then the axle pair for heading and pitch.
      this.behind(i, len * 0.5, a)
      const cx = a[0],
        cz = a[1]
      const dx = cx - cam.x,
        dz = cz - cam.z
      const d2 = dx * dx + dz * dz
      if (d2 > maxFar2) continue
      this.sphere.center.set(cx, g.height(cx, cz) + 1, cz)
      this.sphere.radius = len
      if (!this.frustum.intersectsSphere(this.sphere)) continue
      const isNear = d2 < near2
      let x: number, z: number, heading: number, ha: number, hb: number, pitch: number
      if (isNear || d2 < 600 * 600) {
        // Axle pair: heading follows the path through corners, pitch follows the slope.
        this.behind(i, len * 0.18, a)
        this.behind(i, len * 0.82, b)
        x = (a[0] + b[0]) / 2
        z = (a[1] + b[1]) / 2
        heading = Math.atan2(a[0] - b[0], a[1] - b[1])
        ha = g.height(a[0], a[1])
        hb = g.height(b[0], b[1])
        pitch = -Math.atan2(ha - hb, Math.hypot(a[0] - b[0], a[1] - b[1]) || 1)
      } else {
        // Far: the centre sample and its path direction are enough.
        x = cx
        z = cz
        heading = Math.atan2(a[2], a[3])
        ha = hb = this.sphere.center.y - 1
        pitch = 0
      }
      let ox = 0
      if (kind === Kind.Bike) ox = 0.95
      const y = (ha + hb) / 2 + roadLift
      e.set(pitch, heading, 0)
      q.setFromEuler(e)
      // Bikes ride near the kerb: shift right of travel (−x in model space).
      v3.set(x - Math.cos(heading) * ox, y, z + Math.sin(heading) * ox)
      // Signals: lights, brake (also held when stopped), indicators for turns and lane changes.
      const sig = signalsOf(t, i, lights, this.sig)
      const brake = sig[1],
        left = sig[2],
        right = sig[3]
      if (kind === Kind.Bike) {
        if (!isNear || bikes >= this.bikeFrames.instanceMatrix.count) continue
        m.compose(v3, q, this.s3.set(1, 1, 1))
        put(this.bikeFrames, bikes, 0x2b5d8a + (t.color[i] & 0x3f3f3f), lights, brake, 0, 0)
        const base = m.clone()
        const spin = t.odo[i] / bike.wheelR
        for (const wz of [-bike.wheelbase / 2, bike.wheelbase / 2]) {
          m.makeRotationX(spin).setPosition(0, bike.wheelR, wz).premultiply(base)
          put(this.bikeWheels, this.bikeWheelsCount++, 0xffffff, 0, 0, 0, 0)
        }
        m.makeRotationX(spin / 2.6).setPosition(bike.crank[0], bike.crank[1], bike.crank[2]).premultiply(base)
        put(this.cranks, bikes, 0xffffff, 0, 0, 0, 0)
        // Rider.
        this.riders.setMatrixAt(bikes, base)
        this.riders.setColorAt(bikes, this.c.setHex(t.color[i] | 0x202020))
        const gait = this.riders.geometry.getAttribute('gait').array as Float32Array
        // The crowd rider measures the crank from the top; the crank mesh from its left arm down.
        gait[bikes * 4] = spin / 2.6 + Math.PI
        gait[bikes * 4 + 1] = 1
        gait[bikes * 4 + 2] = Pose.ride
        gait[bikes * 4 + 3] = 0.95 + ((t.seed[i] >> 8) & 255) / 255 * 0.12
        const bottom = this.riders.geometry.getAttribute('bottom').array as Float32Array
        const tone = this.riders.geometry.getAttribute('tone').array as Float32Array
        bottom[bikes * 3] = bottom[bikes * 3 + 1] = 0.05 + ((t.seed[i] >> 16) & 15) / 60
        bottom[bikes * 3 + 2] = 0.08 + ((t.seed[i] >> 16) & 15) / 50
        tone[bikes * 2] = ((t.seed[i] >> 4) & 255) / 255
        tone[bikes * 2 + 1] = ((t.seed[i] >> 12) & 255) / 255
        // helmet (the hat part), sleeves, a backpack now and then
        ;(this.riders.geometry.getAttribute('style').array as Float32Array)[bikes] = 3 + 8 + ((t.seed[i] >> 20) & 1) * 32 + ((t.seed[i] >> 21) & 7) * 256
        bikes++
        continue
      }
      const style = this.styleOf(i)
      const hex = style === carStyles.indexOf('taxi') ? this.taxiPaint(t.seed[i]) : kind === Kind.Bus ? this.fleet.bus.body : paintOf(t.seed[i])
      if (isNear && counts[style] < this.styleMeshes[style].instanceMatrix.count) {
        m.compose(v3, q, this.s3.set(1, 1, 1))
        // Front wheels follow the path at the front axle.
        let steer = 0
        if (d2 < 600 * 600) {
          this.behind(i, len * 0.18, a)
          steer = Math.max(-0.55, Math.min(0.55, wrap(Math.atan2(a[2], a[3]) - heading) * 1.6))
        }
        body(style, d2, hex, lights, brake, left, right, t.seed[i], t.odo[i], steer)
        if (lights && f.night > 0.2 && beams < this.beams.instanceMatrix.count) {
          const fx = x + Math.sin(heading) * (len * 0.5 + 6.5),
            fz = z + Math.cos(heading) * (len * 0.5 + 6.5)
          m.compose(v3.set(fx, g.height(fx, fz) + roadLift + 0.03, fz), q.setFromAxisAngle(this.up, heading), this.s3.set(4.2, 1, 12))
          this.beams.setMatrixAt(beams++, m)
        }
      } else if (far < this.far.instanceMatrix.count) {
        const sx = kind === Kind.Bus ? 1.4 : 1,
          sy = kind === Kind.Bus ? 2.0 : 1,
          sz = kind === Kind.Bus ? len / 4.6 : 1
        m.compose(v3, q, this.s3.set(sx, sy, sz))
        put(this.far, far++, hex, lights, brake, 0, 0)
        // Distant head and tail lamps as screen-sized points, so streams of light survive at a pixel.
        if (glowOn && lamps + 2 <= this.lampCap) {
          const hx = Math.sin(heading) * len * 0.5,
            hz = Math.cos(heading) * len * 0.5
          lp.set([x + hx, y + 0.7, z + hz, x - hx, y + 0.8, z - hz], lamps * 3)
          lc.set([1.0, 0.92, 0.8, 1.0, 0.06, 0.03 + brake * 0.02], lamps * 3)
          if (brake) lc[lamps * 3 + 3] = 1.6
          lamps += 2
        }
      }
    }
    this.lampPoints.geometry.setDrawRange(0, lamps)
    this.lampPoints.geometry.getAttribute('position').needsUpdate = true
    this.lampPoints.geometry.getAttribute('color').needsUpdate = true
    ;(this.lampPoints.material as T.ShaderMaterial).uniforms.strength.value = 3.2 * Math.max(f.night, f.wet ? 0.5 : 0)
    this.lampPoints.visible = lamps > 0
    // Parked cars near the camera share the style meshes (lights off).
    if (f.near > 0) {
      const lim = Math.min(f.near, 260)
      for (const pc of this.parked) {
        const dx = pc.x - cam.x,
          dz = pc.z - cam.z
        if (dx * dx + dz * dz > lim * lim) continue
        this.sphere.center.set(pc.x, g.height(pc.x, pc.z) + 1, pc.z)
        this.sphere.radius = 3
        if (!this.frustum.intersectsSphere(this.sphere)) continue
        const x = pc.style / 256
        const style = x < this.taxiShare * 0.3 ? 5 : classOf(this.fleet.mix, x)
        if (counts[style] >= this.styleMeshes[style].instanceMatrix.count) continue
        // Follow the slope like the moving traffic does.
        const fx = Math.sin(pc.heading) * 1.6,
          fz = Math.cos(pc.heading) * 1.6
        const hf = g.height(pc.x + fx, pc.z + fz),
          hb = g.height(pc.x - fx, pc.z - fz)
        e.set(-Math.atan2(hf - hb, 3.2), pc.heading, 0)
        q.setFromEuler(e)
        m.compose(v3.set(pc.x, (hf + hb) / 2 + roadLift, pc.z), q, this.s3.set(1, 1, 1))
        body(style, dx * dx + dz * dz, style === 5 ? this.taxiPaint(pc.color) : paintOf(pc.color), 0, 0, 0, 0, pc.color, pc.style * 0.37, 0, 0)
      }
    }
    const flush = (mesh: T.InstancedMesh, count: number) => {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      const sig = mesh.geometry.getAttribute('signal') as T.InstancedBufferAttribute | undefined
      if (sig) sig.needsUpdate = true
      // paint flake and road grime are written per frame like the matrices: without the flag three uploads them once
      const coat = mesh.geometry.getAttribute('coat') as T.InstancedBufferAttribute | undefined
      if (coat) coat.needsUpdate = true
      const run = mesh.geometry.getAttribute('run') as T.InstancedBufferAttribute | undefined
      if (run) run.needsUpdate = true
    }
    this.styleMeshes.forEach((mesh, k) => flush(mesh, counts[k]))
    this.closeMeshes.forEach((mesh, k) => flush(mesh, closeCounts[k]))
    this.glassMeshes.forEach((mesh, k) => {
      mesh.count = mesh.geometry.getAttribute('position') ? closeCounts[k] : 0
      mesh.instanceMatrix.needsUpdate = true
    })
    flush(this.wheels, wheels)
    flush(this.closeWheels, closeWheels)
    flush(this.far, far)
    flush(this.bikeFrames, bikes)
    flush(this.bikeWheels, this.bikeWheelsCount)
    flush(this.cranks, bikes)
    occ.count = seated
    occ.instanceMatrix.needsUpdate = true
    if (occ.instanceColor) occ.instanceColor.needsUpdate = true
    for (const name of ['gait', 'bottom', 'tone', 'style']) {
      const a = occ.geometry.getAttribute(name) as T.BufferAttribute | undefined
      if (a) a.needsUpdate = true
    }
    this.riders.count = bikes
    this.riders.instanceMatrix.needsUpdate = true
    if (this.riders.instanceColor) this.riders.instanceColor.needsUpdate = true
    for (const name of ['gait', 'bottom', 'tone', 'style']) (this.riders.geometry.getAttribute(name) as T.BufferAttribute).needsUpdate = true
    this.bikeWheelsCount = 0
    this.beams.count = beams
    this.beams.instanceMatrix.needsUpdate = true
    ;(this.beams.material as T.MeshBasicMaterial).color.setRGB(1, 0.94, 0.82).multiplyScalar(0.13 * Math.max(0, f.night) * (f.wet ? 1.15 : 1))
    this.nearCount = counts.reduce((x, y) => x + y, 0) + closeCounts.reduce((x, y) => x + y, 0) + bikes
    this.closeCount = closeCounts.reduce((x, y) => x + y, 0)
    this.farCount = far
  }
  private sig = [0, 0, 0, 0]
  private bikeWheelsCount = 0
  private up = new T.Vector3(0, 1, 0)
  private xAxis = new T.Vector3(1, 0, 0)
  private q2 = new T.Quaternion()
  private base = new T.Matrix4()
  closeCount = 0
  private lampCap = 0
  private lampPoints!: T.Points
  private makeLampPoints(count: number) {
    this.lampCap = count
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage))
    g.setDrawRange(0, 0)
    const points = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: { strength: { value: 0 } },
        transparent: true,
        depthWrite: false,
        ...glow,
        vertexShader: /* glsl */ `
          attribute vec3 color;
          varying vec3 vColor;
          void main(){
            vColor = color;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(1800.0 / -mv.z, 1.6, 5.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float strength;
          varying vec3 vColor;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vColor * strength * ${lampFalloff}, 1.0);
          }`,
      }),
    )
    points.frustumCulled = false
    points.name = 'street-life:far-lamps'
    this.lampPoints = points
    this.group.add(points)
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose()
        const m = o.material as T.Material & { map?: T.Texture | null }
        m.map?.dispose()
        m.dispose()
      }
    })
    ;(this.riders.customDepthMaterial as T.Material | undefined)?.dispose()
  }
}
