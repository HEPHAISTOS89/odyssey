import * as T from 'three'
import { bound, mix, type XY } from '../model/offers'
import type { Arrival } from './orbit'
import { disposeTree } from './orbit'
import { instant, weekday } from './env/astro'
import { Ground } from './env/ground'
import { Lighting } from './env/lighting'
import { Post } from './env/post'
import { profile, type CityProfile } from './env/profile'
import { Governor } from './env/quality'
import { createStreetLife, type LifeFrame, type StreetLife } from './life'
import { Pins, rasterReach, Trajectories } from './overlays'
import type { SceneInput, SceneLabels, SceneOverlay } from './scene'
import { FAR_LAYER, scenery, timings } from './terrain'
import { film } from './dev/film'

export type { SceneInput, SceneLabels } from './scene'
export type CameraMode = 'overview' | 'follow' | 'orbit' | 'street' | 'landmark' | 'free'
/** Camera commands. `place:<id>` jumps to the place with that id in `SceneInput.places`; `home` and `work` to the
 * first place of that kind. `landmark` does nothing in a city without a landmark. */
export type Command = CameraMode | 'in' | 'out' | 'north' | 'home' | 'work' | `place:${string}`

/** Progress of the space-to-street hand-off: 0 = at the hand-over pose (or high above the city), 1 = settled on the
 * overview. `shown` resolves once the first frame of the flight has been drawn (start a cross-fade then). */
export interface Flight {
  direction: 1 | -1
  progress: number
  done: Promise<boolean>
  shown: Promise<void>
}
export interface ArriveOptions {
  /** Seconds from the hand-over pose to the overview; default 7.5. */
  duration?: number
  /** Seconds to hold the hand-over pose before moving, so a cross-fade can complete on a still frame. */
  hold?: number
}

/** UTC instant (ms) of a scene's simulated moment, in the city's own summer clock. Hand it to `Orbit.setDate` before
 * a descent so the globe's sun is the city's sun. */
export function sceneInstant(input: Pick<SceneInput, 'net' | 'day' | 'minute' | 'start'>) {
  const o = input.net.offer
  return instant(profile(o.id, o.center).utcOffset, input.day, input.minute, input.start)
}

type Pose = [T.Vector3, number, number, number, number]
const v = new T.Vector3()
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
// Signatures run every frame on inputs the interface rebuilds every frame: numeric hashes, no allocation.
const mixHash = (h: number, n: number) => Math.imul(h ^ n, 0x01000193) >>> 0
const hashText = (h: number, s: string) => {
  for (let i = 0; i < s.length; i++) h = mixHash(h, s.charCodeAt(i))
  return h
}
const placesSignature = (input: SceneInput) => {
  let h = 0x811c9dc5
  for (const p of input.places) {
    if (p.kind !== 'home' && p.kind !== 'work') continue
    h = mixHash(hashText(h, p.id), Math.round(p.point[0]) * 73856093 + Math.round(p.point[1]))
  }
  return h
}
const reachSignature = (o: SceneOverlay | undefined) => {
  if (!o || o.kind !== 'reach') return 0
  let h = mixHash(hashText(0x811c9dc5, o.id), o.points.length)
  h = mixHash(h, Math.round(o.limit * 100))
  let sum = 0
  for (const m of o.minutes) if (Number.isFinite(m)) sum += m
  return mixHash(h, Math.round(sum * 10)) || 1
}
const findOverlay = <K extends SceneOverlay['kind']>(list: SceneOverlay[], kind: K) => {
  for (const o of list) if (o.kind === kind) return o as Extract<SceneOverlay, { kind: K }>
  return undefined
}

export class CityView {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(43, 1, 1.1, 14000)
  ground: Ground
  light: Lighting
  life: StreetLife
  readonly profile: CityProfile
  target = new T.Vector3()
  look = new T.Vector3()
  distance = 5000
  radius = 2500
  yaw = 0.05
  direction = 0.05
  pitch = 0.53
  elevation = 0.8
  fov = 43
  operation: CameraMode = 'overview'
  /** Current tier name, for diagnostics. */
  quality: string
  private far = new T.PerspectiveCamera(43, 1, 30, 360000)
  private overlay = new T.Scene()
  private routes: Trajectories
  private pins: Pins
  private post: Post
  private governor: Governor
  private facade: { focus: { value: T.Vector3 }; clearance: { value: number } }
  private landmark: { point: XY; height: number; base: number } | null
  private imagery: { dispose(): void } | null = null
  private anchors = -1
  private reachKey = 0
  /** Scratch for the per-frame look and flight poses: the render loop allocates nothing. */
  private lookArgs = { contrast: 1, saturation: 1, punch: 1, split: 0, key: 0.18, range: [0.7, 1.5, 0.75] as [number, number, number] }
  private poseLow: Pose = [new T.Vector3(), 0, 0, 0, 43]
  private poseHigh: Pose = [new T.Vector3(), 0, 0, 0, 43]
  private w = 0
  private h = 0
  private span = 1800
  private origin = new T.Vector3()
  private lastInput: SceneInput
  private compact: boolean
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  private labels: SceneLabels
  private aspect = 1
  private point = new T.Vector3()
  private travelerXY: XY = [0, 0]
  private lifeFrame: LifeFrame
  private flight: {
    direction: 1 | -1
    t: number
    hold: number
    duration: number
    from: Pose
    resolve: (finished: boolean) => void
    done: Promise<boolean>
    show: () => void
    shown: Promise<void>
    drawn: boolean
    pose: boolean
  } | null = null
  /** Sun instant carried over from the globe, eased back to the simulated clock after landing. */
  private sunCarry: { utc: number; blend: number } | null = null
  private configured = false
  private departed = false
  constructor(input: SceneInput, labels: SceneLabels, compact: boolean) {
    this.lastInput = input
    this.compact = compact
    this.labels = labels
    const forced = new URLSearchParams(location.search).get('quality')
    this.governor = new Governor(compact, forced)
    const tier = this.governor.tier
    this.quality = tier.name
    this.ground = new Ground(input.world ?? null)
    const o = input.net.offer
    this.profile = profile(o.id, o.center)
    this.light = new Lighting(this.profile, o.center, this.scene, compact, tier)
    this.post = new Post(tier)
    this.post.sky = this.light.maps.lut.texture
    const built = scenery(this.scene, o, this.profile, input.geo, input.world ?? null, this.ground, this.light.uniforms, compact, tier)
    this.facade = built.facade
    this.landmark = built.landmark
    this.imagery = built.imagery
    this.far.layers.set(FAR_LAYER)
    this.life = createStreetLife({
      scene: this.scene,
      net: input.net,
      geo: input.geo,
      world: input.world ?? null,
      ground: this.ground,
      compact,
      reducedMotion: this.reduced,
      taxis: this.profile.taxis,
      env: this.light.uniforms,
    })
    this.lifeFrame = {
      presence: input.presence,
      routes: input.routes,
      minute: input.minute,
      weekend: false,
      stamp: 0,
      delta: 0,
      camera: this.camera,
      target: this.target,
      distance: this.distance,
      street: false,
      daylight: 1,
      wet: false,
    }
    this.routes = new Trajectories(this.ground, compact)
    this.pins = new Pins(this.ground, compact)
    this.overlay.add(this.routes.group, this.pins.group)
    if (import.meta.env.DEV) {
      const w = window as unknown as { __cityViews?: CityView[]; __cityTimings?: Record<string, number> }
      ;(w.__cityViews ??= []).push(this)
      w.__cityTimings = timings
    }
  }
  /** UTC instant (ms) of the scene now being drawn. */
  get instant() {
    return sceneInstant(this.lastInput)
  }
  /** Heading (degrees clockwise from north) of the overview camera: pass as `Orbit.fly(…, { heading })` so the
   * descent ends looking the way the city view will settle, which keeps the hand-over a straight glide. */
  approach() {
    if (!this.w) this.resetCamera()
    return ((((-this.direction * 180) / Math.PI) % 360) + 360) % 360
  }
  private groundAt(x: number, z: number) {
    return this.ground.height(x, z)
  }
  private placeOf(id: string) {
    return this.lastInput.places.find((p) => p.id === id) ?? null
  }
  private resetCamera() {
    const { places } = this.lastInput
    const home = places.find((p) => p.kind === 'home'),
      work = places.find((p) => p.kind === 'work')
    const anchors = [home, work].filter((p) => !!p).map((p) => p!.point)
    if (!anchors.length) anchors.push(...places.map((p) => p.point))
    if (!anchors.length && this.pins.xy.length) anchors.push(...this.pins.xy)
    if (!anchors.length) anchors.push([0, 0])
    const a = anchors[0],
      b = anchors[anchors.length - 1]
    const dx = a[0] - b[0],
      dz = a[1] - b[1]
    this.span = Math.max(850, Math.hypot(dx, dz))
    const mx = (a[0] + b[0]) / 2,
      mz = (a[1] + b[1]) / 2
    this.origin.set(mx, this.groundAt(mx, mz) + 34, mz)
    this.direction = Math.hypot(dx, dz) > 1 ? Math.atan2(-dz, dx) : 0
    if (Math.abs(this.direction) > Math.PI * 0.51) this.direction += this.direction < 0 ? Math.PI : -Math.PI
    this.direction += this.profile.id === 'seattle' ? Math.PI + 0.17 : 0.22
    this.radius = bound((this.span * 1.92) / this.aspect, 1050, 4150)
    this.elevation = this.aspect < 1 ? 0.91 : this.compact ? 0.75 : 0.58
    this.look.copy(this.origin)
    // Fit the anchors and the journey in progress into the frame.
    const points: XY[] = [...anchors, ...this.routes.active]
    if (this.aspect < 0.93) this.direction += Math.PI * 0.26
    const c = Math.cos(this.direction),
      s = Math.sin(this.direction)
    const across = points.map(([x, z]) => c * x - s * z),
      along = points.map(([x, z]) => s * x + c * z)
    const u = (Math.max(...across) + Math.min(...across)) / 2
    const w = (Math.max(...along) + Math.min(...along)) / 2
    const lx = u * c + w * s,
      lz = -u * s + w * c
    this.look.set(lx, this.groundAt(lx, lz) + 30, lz)
    const horizontal = (this.aspect > 2.2 ? 0.259 : 0.29) * this.aspect,
      vertical = this.compact ? 0.215 : 0.237
    const fit = across.map((n, i) => {
      const z = along[i] - w
      return z * Math.cos(this.elevation) + Math.max(Math.abs(n - u) / horizontal, Math.abs(z * Math.sin(this.elevation) + 30) / vertical)
    })
    this.radius = Math.max(this.radius * (this.routes.active.length ? 0.6 : 1), bound(Math.max(...fit), 940, 5350))
    this.radius = Math.min(this.radius, 5350)
  }
  private interrupt() {
    if (!this.flight) return
    const f = this.flight
    this.flight = null
    this.light.uniforms.veil.value = 0
    f.show()
    f.resolve(false)
  }
  private jump(x: number, z: number) {
    this.operation = 'free'
    this.look.set(x, this.groundAt(x, z) + 12, z)
    this.radius = 430
    this.elevation = 0.88
  }
  command(c: Command) {
    this.interrupt()
    if (c === 'in' || c === 'out') {
      this.zoom(c === 'in' ? 0.65 : 1.52)
      return
    }
    if (c === 'home' || c === 'work' || c.startsWith('place:')) {
      const p = c.startsWith('place:') ? this.placeOf(c.slice(6)) : this.lastInput.places.find((q) => q.kind === c)
      if (p) this.jump(p.point[0], p.point[1])
      return
    }
    if (c === 'north') {
      this.operation = 'free'
      this.direction = 0
      this.elevation = 1.23
      return
    }
    if (c === 'landmark' && !this.landmark) return
    const mode = c as CameraMode
    this.operation = mode
    if (mode === 'overview' || mode === 'orbit') this.resetCamera()
    if (mode === 'orbit') {
      this.elevation = 0.52
      this.radius = Math.min(this.radius, 2260)
    }
    if (mode === 'follow' || mode === 'street') {
      this.look.copy(this.point)
      this.elevation = mode === 'follow' ? 0.99 : 0.36
      this.radius = mode === 'follow' ? 174 : 12
    }
    if (mode === 'landmark' && this.landmark) {
      const tall = this.landmark.height > 300
      const [x, z] = this.landmark.point
      this.look.set(x, this.landmark.base + (tall ? 190 : 90), z)
      this.radius = tall ? 820 : 450
      this.elevation = 0.35
    }
  }
  rotate(dx: number, dy: number) {
    this.interrupt()
    if (this.operation !== 'follow' && this.operation !== 'street') this.operation = 'free'
    this.direction -= dx * 0.006
    this.elevation = bound(this.elevation + dy * 0.004, 0.12, 1.535)
  }
  pan(dx: number, dy: number) {
    this.interrupt()
    this.operation = 'free'
    const scale = (this.radius * 0.78) / Math.max(1, this.h)
    this.look.x = bound(this.look.x - (dx * Math.cos(this.direction) + dy * Math.sin(this.direction)) * scale, -2240, 2240)
    this.look.z = bound(this.look.z - (-dx * Math.sin(this.direction) + dy * Math.cos(this.direction)) * scale, -2240, 2240)
    this.look.y = this.groundAt(this.look.x, this.look.z) + 30
  }
  zoom(factor: number) {
    this.interrupt()
    this.radius = bound(this.radius * factor, 10, 4400)
    if (this.operation === 'orbit') this.operation = 'free'
  }

  /** Descend to the overview. With an `Arrival` from `Orbit.fly` the flight starts exactly at the globe's last pose
   * (camera, field of view and sun), so the first city frame matches the last globe frame; without one it falls
   * from several kilometres up through haze. A number is taken as the duration (seconds). Resolves `done` with true
   * when it lands, false if the user takes the camera first. Reduced motion lands at once. */
  arrive(from?: Arrival | number | null, options: ArriveOptions = {}): Flight {
    const pose = typeof from === 'object' && from ? from : null
    const duration = typeof from === 'number' ? from : (options.duration ?? 7.5)
    return this.fly(1, duration, pose, options.hold ?? 0)
  }
  /** The reverse: climb from wherever the camera is into the haze above the city. */
  depart(duration = 5.5): Flight {
    return this.fly(-1, duration, null, 0)
  }
  /** 0 = at the start of the descent, 1 = on the overview; tracks the current or last flight. */
  get arrival() {
    if (!this.flight) return this.departed ? 0 : 1
    const t = this.flight.t
    return this.flight.direction === 1 ? t : 1 - t
  }
  get flying() {
    return !!this.flight
  }
  private fly(direction: 1 | -1, duration: number, pose: Arrival | null, hold: number): Flight {
    this.interrupt()
    if (direction === 1) {
      this.resetCamera()
      this.operation = 'overview'
    }
    let resolve!: (finished: boolean) => void
    let show!: () => void
    const done = new Promise<boolean>((r) => (resolve = r))
    const shown = new Promise<void>((r) => (show = r))
    let from: Pose = [this.target.clone(), this.distance, this.yaw, this.pitch, this.fov]
    if (pose) {
      const datum = this.ground.datum
      const t = new T.Vector3(pose.target[0], pose.target[1] - datum, pose.target[2])
      const c = new T.Vector3(pose.position[0], pose.position[1] - datum, pose.position[2])
      const off = c.clone().sub(t)
      const d = off.length()
      from = [t, d, Math.atan2(off.x, off.z), Math.asin(bound(off.y / d, -1, 1)), pose.fov]
    } else if (direction === 1) from = this.high()
    // the first frame of an arrival is drawn at the start pose
    this.target.copy(from[0])
    if (direction === 1) {
      this.distance = from[1]
      this.yaw = from[2]
      this.pitch = from[3]
      this.fov = from[4]
    }
    this.flight = {
      direction,
      t: 0,
      hold: this.reduced ? 0 : hold,
      duration: this.reduced ? 0.001 : Math.max(0.5, duration),
      from,
      resolve,
      done,
      show,
      shown,
      drawn: false,
      pose: !!pose,
    }
    this.sunCarry = pose?.date !== undefined ? { utc: pose.date, blend: 0 } : null
    this.departed = false
    const view = this
    return {
      direction,
      get progress() {
        return view.arrival
      },
      done,
      shown,
    }
  }
  /** High pose: above the overview focus, steep, rotated a little, kilometres up. Written into `out`. */
  private high(out: Pose = [new T.Vector3(), 0, 0, 0, 43]): Pose {
    out[0].set(this.look.x * 0.6, this.groundAt(this.look.x * 0.6, this.look.z * 0.6) + 40, this.look.z * 0.6)
    out[1] = 9500
    out[2] = this.direction - 0.75
    out[3] = 1.38
    out[4] = 43
    return out
  }
  private stepFlight(delta: number) {
    const f = this.flight!
    if (!f.drawn) return
    if (f.hold > 0) {
      f.hold -= delta
      return
    }
    f.t = Math.min(1, f.t + delta / f.duration)
    const lo = this.poseLow
    lo[0].copy(this.look)
    lo[1] = this.radius
    lo[2] = this.direction
    lo[3] = this.elevation
    const start = f.from
    const end = f.direction === 1 ? lo : this.high(this.poseHigh)
    // arrival decelerates into the overview; departure accelerates away
    const e = f.direction === 1 ? 1 - Math.pow(1 - ease(f.t), 1.6) : Math.pow(ease(f.t), 1.4)
    this.target.lerpVectors(start[0], end[0], e)
    this.distance = Math.exp(mix(Math.log(start[1]), Math.log(end[1]), e))
    this.yaw = turn(start[2], end[2], e)
    this.pitch = mix(start[3], end[3], Math.pow(e, 0.7))
    this.fov = mix(start[4], end[4], ease(Math.min(1, f.t * 1.6)))
    if (f.t >= 1) {
      this.flight = null
      this.departed = f.direction === -1
      f.resolve(true)
    }
  }
  private label(el: HTMLElement | null | undefined, point: XY, y: number, margin: number) {
    if (!el) return
    v.set(point[0], this.groundAt(point[0], point[1]) + y, point[1]).project(this.camera)
    const x = this.w * (v.x + 1) * 0.5,
      top = this.h * (1 - v.y) * 0.5
    const visible = v.z < 1 && v.z > 0 && x >= margin && x <= this.w - margin && top >= margin && top < this.h - 8
    el.hidden = !visible
    if (visible) el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + top.toFixed(1) + 'px,0)'
  }
  /** Sun instant for this frame: the simulated clock, or the globe's instant carried through a hand-over. */
  private sunInstant(input: SceneInput, delta: number) {
    const sim = sceneInstant(input)
    const carry = this.sunCarry
    if (!carry) return sim
    if (!this.flight) carry.blend = Math.min(1, carry.blend + delta / 2.5)
    if (carry.blend >= 1 || this.reduced) {
      this.sunCarry = null
      return sim
    }
    const k = carry.blend * carry.blend * (3 - 2 * carry.blend)
    return carry.utc + (sim - carry.utc) * k
  }
  render(r: T.WebGLRenderer, input: SceneInput, w: number, h: number, stamp: number, delta: number) {
    this.lastInput = input
    const { minute } = input
    if (!w || !h) return
    if (!this.configured) {
      // cascades for close views; one shared setting for every view on this renderer
      r.shadowMap.enabled = true
      r.shadowMap.type = T.PCFShadowMap
      r.shadowMap.autoUpdate = false
      this.configured = true
    }
    if (this.governor.sample(delta)) {
      this.post.setTier(this.governor.tier)
      this.quality = this.governor.tier.name
    }
    const resized = this.w !== w || this.h !== h
    if (resized) {
      this.w = w
      this.h = h
      this.aspect = w / h
      this.camera.aspect = this.far.aspect = this.aspect
    }
    // overlays: routes, candidate homes, the commute-time field
    const rebuilt = this.routes.update(input.routes, this.reduced ? 0 : delta, input.tint)
    const overlays = input.overlays
    this.pins.update((overlays && findOverlay(overlays, 'pins')) ?? null)
    const reach = overlays && findOverlay(overlays, 'reach')
    const rk = reachSignature(reach)
    if (rk !== this.reachKey) {
      this.reachKey = rk
      this.post.reach?.texture.dispose()
      this.post.reach = reach ? rasterReach(reach.points, reach.minutes, reach.limit) : null
    }
    const anchors = placesSignature(input)
    if (this.anchors !== anchors || ((resized || rebuilt) && this.operation === 'overview' && !this.flight)) {
      const first = this.anchors === -1 && !this.flight
      this.anchors = anchors
      this.resetCamera()
      if (this.operation !== 'follow' && this.operation !== 'street' && !this.flight) this.operation = 'overview'
      else if (!this.flight) this.command(this.operation)
      if (first && !this.flight) {
        this.target.copy(this.look)
        this.distance = this.compact ? this.radius : Math.min(this.radius * 2.2, 5600)
        this.yaw = this.direction + (this.compact ? 0 : 0.53)
        this.pitch = this.compact ? this.elevation : 1.34
      }
    }
    const weekend = weekday(input.day, input.start) >= 5
    // reduced motion freezes ambient motion: clouds, wind in trees, waves, twinkle
    this.light.set(this.sunInstant(input, delta), minute, input.wet, this.reduced ? 0 : stamp, this.reduced ? 0 : delta)

    // traveller: street life owns the body; fall back to the presence until it reports a position
    const presence = input.presence
    const t = this.life.traveler
    const live = t.position.lengthSq() > 0
    const px = live ? t.position.x : presence.point[0],
      pz = live ? t.position.z : presence.point[1]
    const riding = live ? t.riding : !presence.wait && (presence.via === 'rail' || presence.via === 'bus' || presence.via === 'car')
    this.point.set(px, this.groundAt(px, pz) + (this.operation === 'street' ? 1.65 : 2.55), pz)
    if (this.operation === 'orbit' || (this.operation === 'landmark' && !this.reduced)) this.direction += delta * 0.12
    if (this.operation === 'follow' || this.operation === 'street') {
      this.look.copy(this.point)
      const moving = live ? t.moving : !presence.wait
      if (this.operation === 'street' && moving) {
        const [ax, az] = presence.ahead
        const heading =
          (live ? t.heading + Math.PI : Math.atan2(presence.point[0] - ax, presence.point[1] - az)) + (riding ? 0.41 : 0)
        this.direction = heading + Math.PI * 2 * Math.round((this.yaw - heading) / (Math.PI * 2))
      }
    }
    if (this.flight) this.stepFlight(delta)
    else {
      const k = this.reduced ? 1 : 1 - Math.exp(-delta * 4.8)
      this.target.lerp(this.look, this.operation === 'street' ? 0.9 : this.operation === 'follow' ? 0.7 : k)
      const vehicleRadius = Math.max(32, 27 / this.aspect)
      const street = this.operation === 'street' && riding
      const wanted = street ? Math.max(vehicleRadius, this.radius * 2.72) : this.radius
      this.distance = mix(this.distance, wanted, k)
      if (street) this.distance = Math.max(this.distance, vehicleRadius * 0.92)
      this.yaw = mix(this.yaw, this.direction, k)
      this.pitch = mix(this.pitch, street ? Math.max(0.54, this.elevation) : this.elevation, k)
      this.fov = mix(this.fov, 43, k)
    }
    film?.steer(this)
    const rad = this.distance * Math.cos(this.pitch)
    this.camera.position.set(Math.sin(this.yaw) * rad, this.distance * Math.sin(this.pitch), Math.cos(this.yaw) * rad).add(this.target)
    const floor = this.groundAt(this.camera.position.x, this.camera.position.z) + (this.operation === 'street' ? 1.2 : 3)
    if (this.camera.position.y < floor) this.camera.position.y = floor
    this.camera.lookAt(this.target)
    this.camera.fov = this.fov
    const above = this.camera.position.y - this.groundAt(this.camera.position.x, this.camera.position.z)
    this.camera.near = bound(Math.min(this.distance * 0.02, above * 0.4), 0.3, 60)
    this.camera.far = Math.max(4000, Math.hypot(this.camera.position.x, this.camera.position.z) + 4300 + this.camera.position.y * 1.4)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.far.position.copy(this.camera.position)
    this.far.quaternion.copy(this.camera.quaternion)
    this.far.fov = this.camera.fov
    this.far.updateProjectionMatrix()
    this.far.updateMatrixWorld()
    // the haze veil stands in for the globe only when there is no globe pose to continue from
    this.light.uniforms.veil.value = this.flight && !this.flight.pose ? bound((this.camera.position.y - 1500) / 7000) ** 1.2 : 0
    this.light.observer = this.camera.position.y + this.ground.datum
    this.light.focus = Math.max(50, this.distance)

    this.facade.focus.value.copy(this.target)
    this.facade.clearance.value = this.operation === 'street' && this.distance < 120 ? (riding ? 3.2 : 1.38) : 0

    const lf = this.lifeFrame
    lf.presence = presence
    lf.routes = input.routes
    lf.minute = minute
    lf.weekend = weekend
    lf.stamp = stamp
    lf.delta = delta
    lf.distance = this.distance
    lf.street = this.operation === 'street'
    lf.daylight = this.light.daylight
    lf.wet = input.wet
    this.life.update(lf)

    const L = this.labels
    for (let i = 0; i < input.places.length; i++) this.label(L.places[i], input.places[i].point, 1, 1)
    this.travelerXY[0] = px
    this.travelerXY[1] = pz
    this.label(L.traveler, this.travelerXY, 2.6, 4)
    const hideAll = this.operation === 'landmark' || this.distance < 100 || !!this.flight
    if (hideAll) {
      for (const el of L.places) if (el) el.hidden = true
      if (L.traveler) L.traveler.hidden = true
    }
    if (L.traveler && this.distance <= 130) L.traveler.hidden = true
    for (let i = input.places.length; i < L.places.length; i++) {
      const el = L.places[i]
      if (el) el.hidden = true
    }
    this.routes.group.visible = this.distance > 130 && this.operation !== 'landmark' && !this.flight
    this.routes.frame(this.distance, this.light.night)
    this.pins.group.visible = !this.flight

    // shadows: cascades only for close single views; the city atlas covers the rest
    const tier = this.governor.tier
    const cascades = !this.compact && tier.cascades && this.distance < 1300 && !this.flight
    const sun = this.light.sun
    sun.shadow.intensity = cascades ? 1 : 0
    sun.shadow.camera.far = bound(this.distance * 2.6, 160, 1600)
    // offsets follow the cascade texel size: no acne on facades from afar, no detached shadows under a car up close
    sun.shadow.normalBias = bound(this.distance * 0.0035, 0.06, 0.6)
    sun.shadow.bias = -bound(this.distance * 1.2e-6, 0.00006, 0.0004)
    this.light.uniforms.csmOn.value = cascades ? 1 : 0
    // reflections and bounce light are seen from just above what the camera looks at
    const close = this.operation === 'street' || this.operation === 'follow'
    const lift = close ? (this.operation === 'street' ? 9 : 24) : bound(this.distance * 0.045, 24, 170)
    this.light.probe?.at.set(this.target.x, this.groundAt(this.target.x, this.target.z) + lift, this.target.z)
    this.light.probeHeight = lift
    this.light.prepare(r, stamp, true)

    // the globe has no grade of its own: start a hand-over without it and bring it in as the camera comes down
    this.post.grade = this.flight?.pose ? Math.min(1, this.flight.t * 1.5) : 1
    this.post.mirrors = !this.flight && this.distance < 3200
    this.post.environment = this.light.probe?.ready ? this.light.probe.cube.texture : null
    // depth of field only on the street camera, focused on the traveller
    const focusing = this.operation === 'street' && !this.flight && this.distance < 80
    const blur = (w / 1440) * r.getPixelRatio()
    this.post.focus.set(focusing ? this.distance : 0, blur * 4.2, blur * 9)
    // the meter may lift a dark frame by day; at night it only tempers, so the night stays a night
    const la = this.lookArgs,
      lk = this.light.look
    la.contrast = lk.contrast
    la.saturation = lk.saturation
    la.punch = lk.punch
    la.split = lk.split
    la.key = 0.18 * (1 - 0.4 * this.light.wet)
    la.range[0] = 0.7
    la.range[1] = 1.5 - 0.4 * this.light.night
    la.range[2] = 0.75
    this.post.setLook(la)
    const pr = r.getPixelRatio()
    this.post.begin(r, Math.round(w * pr), Math.round(h * pr))
    const autoClear = r.autoClear
    r.autoClear = false
    r.shadowMap.needsUpdate = false
    r.render(this.scene, this.far)
    r.clearDepth()
    r.shadowMap.needsUpdate = cascades
    r.render(this.scene, this.camera)
    r.shadowMap.needsUpdate = false
    const reachField = this.post.reach
    if (reachField && this.flight) this.post.reach = null
    // a hand-over starts at the globe's exposure and curve and eases into the city's own with the grade
    const g = this.post.grade
    const exposure = g < 1 ? Math.exp(mix(Math.log(this.light.handover), Math.log(this.light.exposure), g)) : this.light.exposure
    this.post.finish(r, exposure, stamp, this.light.wet, this.light.night, w, h, this.camera, this.flight || this.distance > 3600 ? 0 : bound(this.distance * 0.02, 1.2, 30))
    this.post.reach = reachField
    this.pins.frame(this.post.depth, this.light.night)
    if (this.routes.group.visible || this.pins.group.visible) r.render(this.overlay, this.camera)
    r.autoClear = autoClear
    if (this.flight && !this.flight.drawn) {
      this.flight.drawn = true
      this.flight.show()
    }
  }
  destroy() {
    this.interrupt()
    this.imagery?.dispose()
    this.life.dispose()
    this.light.dispose()
    this.post.reach?.texture.dispose()
    this.post.dispose()
    this.routes.dispose()
    this.pins.dispose()
    disposeTree(this.scene)
    disposeTree(this.overlay)
    if (import.meta.env.DEV) {
      const w = window as unknown as { __cityViews?: CityView[] }
      w.__cityViews = w.__cityViews?.filter((x) => x !== this)
    }
  }
}

export function attachControls(canvas: HTMLCanvasElement, view: CityView, notify: (mode: CameraMode) => void) {
  const fingers = new Map<number, XY>()
  let span = 0
  const separation = () => {
    const [a, b] = Array.from(fingers.values())
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (fingers.size === 2) span = separation()
  }
  canvas.onpointermove = (e) => {
    const last = fingers.get(e.pointerId)
    if (!last) return
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    const dx = e.clientX - last[0],
      dy = e.clientY - last[1]
    if (fingers.size === 2) {
      const d = separation()
      if (d > 1 && span > 1) view.zoom(span / d)
      span = d
      view.pan(dx * 0.5, dy * 0.5)
    } else if (e.shiftKey || e.buttons === 2 || e.buttons === 4) view.pan(dx, dy)
    else view.rotate(dx, dy)
    notify(view.operation)
  }
  canvas.onlostpointercapture = (e) => fingers.delete(e.pointerId)
  canvas.onwheel = (e) => {
    e.preventDefault()
    view.zoom(Math.exp(bound(e.deltaY, -200, 200) * 0.0018))
    notify(view.operation)
  }
  canvas.ondblclick = () => {
    view.command('overview')
    notify(view.operation)
  }
  return () => {
    canvas.oncontextmenu = canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = canvas.onwheel = canvas.ondblclick = null
  }
}
