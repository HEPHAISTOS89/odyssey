import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { bound, local, mix, offers, type XY } from '../model/offers'
import { EARTH_KM, SUMMER, earth, elevation, frame, sidereal, sunDirection } from './globe/astro'
import { bakeAtmosphere, groundLight, type AtmosphereTables } from './globe/atmosphere'
import { place, plan, sample, type Approach, type Path, type Pose } from './globe/flight'
import { planetMaterial, type PlanetUniforms } from './globe/planet'
import { loadRegion, type Region } from './globe/region'
import { milkyWay, stars } from './globe/sky'
import { film } from './dev/film'

const rad = Math.PI / 180
export function disposeTree(scene: T.Object3D) {
  const textures = new Set<T.Texture>()
  scene.traverse((node) => {
    if (node instanceof T.Mesh || node instanceof T.Points || node instanceof T.Line) {
      node.geometry.dispose()
      if (node instanceof T.InstancedMesh) node.dispose()
      for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
        if (m.map) textures.add(m.map)
        if (m.uniforms)
          for (const u of Object.values(m.uniforms) as { value: unknown }[])
            if (u.value instanceof T.Texture) textures.add(u.value)
        m.dispose()
      }
    }
  })
  textures.forEach((t) => t.dispose())
}

export type Quality = 'high' | 'low'
const TIERS = {
  high: { steps: 24, detail: 2, bloom: true, samples: 4, ratio: 1.5, size: 8192, anisotropy: 8, idle: 0 },
  low: { steps: 12, detail: 1, bloom: false, samples: 0, ratio: 1.25, size: 4096, anisotropy: 2, idle: 30 },
}
function detectQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('globe')
  if (forced === 'low' || forced === 'high') return forced
  const memory = (navigator as { deviceMemory?: number }).deviceMemory
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820
  return phone || (memory !== undefined && memory < 4) || navigator.hardwareConcurrency <= 4 ? 'low' : 'high'
}

/** Everything the city renderer needs to take over from the globe without a visible cut. */
export interface Arrival {
  index: number
  city: string
  /** Camera in the city's local frame (`local()` in model/offers: x east, z south, metres from the city centre);
   * y is metres above sea level, so subtract the city's `dem.min` for rendered ground height. */
  position: [number, number, number]
  /** Where the optical axis meets the ground: the city centre at sea level. */
  target: [number, number, number]
  /** Metres above sea level. */
  altitude: number
  /** Degrees clockwise from north. */
  heading: number
  /** Degrees above the horizon (negative looks down). */
  pitch: number
  /** Vertical field of view, degrees. */
  fov: number
  /** Unit vector toward the sun in the same local frame (x east, y up, z south). */
  sun: [number, number, number]
  sunElevation: number
  /** Instant used for the sun, ms since the epoch (UTC). */
  date: number
}
export interface FlyOptions extends Approach {
  /** Milliseconds; default 7600. */
  duration?: number
  /** Called every frame with descent progress 0…1 (1 = arrived). */
  onProgress?: (progress: number) => void
}
export type Phase = 'orbit' | 'descending' | 'arrived' | 'ascending'
/** A city the globe can fly to; `id` names its packs under public/geo/. Offers satisfy it. */
export interface Site {
  id: string
  center: XY
}

const triangle = () => {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  return g
}

export class Orbit {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(38, 1, 0.03, 120)
  renderer: T.WebGLRenderer
  pins: HTMLElement[]
  /** The cities `fly` and the pins index into. */
  readonly sites: Site[]
  coords: T.Vector3[]
  lon = -99
  lat = 36
  targetLon = this.lon
  targetLat = this.lat
  zoom = 1
  /** Index of the city being flown to or landed at, -1 in orbit. */
  launch = -1
  birth = performance.now()
  dragging = false
  last: XY = [0, 0]
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  stopped = false
  frame = 0
  root: HTMLElement
  resize: ResizeObserver
  quality: Quality
  phase: Phase = 'orbit'
  /** Descent progress, 0 in orbit and 1 on arrival; runs back to 0 on ascent. */
  progress = 0
  private composer: EffectComposer
  private bloom: UnrealBloomPass | null = null
  private tables: AtmosphereTables
  private light: (mu: number) => number
  private planet: PlanetUniforms
  private sky: ReturnType<typeof milkyWay>['uniforms']
  private starField: ReturnType<typeof stars> | null = null
  private textures: T.Texture[] = []
  private loaded = 0
  private now = SUMMER
  private sunFrom = SUMMER
  private sunTo = SUMMER
  private sunT = 1
  private sunSeconds = 0
  private exposure = 0.5
  /** Multiplies the automatic exposure. */
  exposureBias = 1
  /** Development only: uniform overrides applied after each frame's update. */
  debug: Record<string, number> = {}
  private path: Path | null = null
  private duration = 7600
  private direction = 1
  private listener: ((p: number) => void) | undefined
  private settle: ((a: Arrival | null) => void) | null = null
  private rise: (() => void) | null = null
  private regions = new Map<string, Promise<Region | null>>()
  private region: Region | null = null
  private scale = 1
  private slow = 0
  private frames = 0
  private profile = new URLSearchParams(location.search).has('profile')
  constructor(renderer: T.WebGLRenderer, root: HTMLElement, pins: HTMLElement[], sites: Site[] = offers) {
    this.sites = sites
    this.coords = sites.map((o) => new T.Vector3(...earth(o.center)))
    this.renderer = renderer
    this.root = root
    this.pins = pins
    this.quality = detectQuality()
    const tier = TIERS[this.quality]
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = this.exposure
    renderer.setClearColor(0x000000, 1)
    this.tables = bakeAtmosphere(renderer)
    this.light = groundLight(renderer, this.tables)

    const sky = milkyWay()
    this.sky = sky.uniforms
    const backdrop = new T.Mesh(triangle(), sky.material)
    backdrop.frustumCulled = false
    backdrop.renderOrder = 0
    this.scene.add(backdrop)
    const planet = planetMaterial(this.tables)
    this.planet = planet.uniforms
    this.planet.steps.value = tier.steps
    this.planet.detail.value = tier.detail
    const body = new T.Mesh(triangle(), planet.material)
    body.frustumCulled = false
    body.renderOrder = 2
    this.scene.add(body)

    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: tier.samples })
    this.composer = new EffectComposer(renderer, target)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    if (tier.bloom) {
      this.bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.32, 0.55, 2.2)
      this.composer.addPass(this.bloom)
    }
    this.composer.addPass(new OutputPass())

    this.loadTextures(tier.size, tier.anisotropy)
    this.setDate(SUMMER)
    if (import.meta.env.DEV) (window as { orbit?: Orbit }).orbit = this

    const canvas = renderer.domElement
    canvas.onpointerdown = (e) => {
      this.dragging = true
      this.last = [e.clientX, e.clientY]
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = (e) => {
      if (!this.dragging || this.launch >= 0) return
      this.targetLon -= ((e.clientX - this.last[0]) * 0.155) / this.zoom
      this.targetLat = bound(this.targetLat + ((e.clientY - this.last[1]) * 0.14) / this.zoom, -73, 73)
      this.last = [e.clientX, e.clientY]
    }
    canvas.onlostpointercapture = () => (this.dragging = false)
    canvas.ondblclick = () => this.reset()
    canvas.onwheel = (e) => {
      e.preventDefault()
      if (this.launch < 0) this.zoom = bound(this.zoom - e.deltaY * 0.0009, 0.67, 1.5)
    }
    this.resize = new ResizeObserver(() => this.measure())
    this.resize.observe(root)
    this.measure()
    let lastTime = performance.now()
    const loop = (t: number) => {
      if (this.stopped) return
      this.frame = requestAnimationFrame(loop)
      if (document.hidden) {
        lastTime = t
        return
      }
      const idle = TIERS[this.quality].idle
      if (idle && this.phase === 'orbit' && !this.dragging && t - lastTime < 1000 / idle - 4) return
      const delta = Math.min(0.1, (t - lastTime) / 1000)
      lastTime = t
      this.govern(delta)
      this.draw(t, delta)
    }
    this.frame = requestAnimationFrame(loop)
  }

  private loadTextures(size: number, anisotropy: number) {
    const memory = (navigator as { deviceMemory?: number }).deviceMemory
    const full = Math.min(
      memory !== undefined && memory < 8 ? 4096 : size,
      this.renderer.capabilities.maxTextureSize,
    )
    const bind = (url: string, apply: (t: T.Texture) => void, srgb: boolean, grey: boolean, width?: number) =>
      new T.ImageBitmapLoader()
        .setOptions({
          imageOrientation: 'none',
          premultiplyAlpha: 'none',
          ...(width ? { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' as const } : {}),
        })
        .load(
          url,
          (bitmap) => {
            if (this.stopped) return bitmap.close()
            const t = new T.Texture(bitmap)
            t.flipY = false
            // Greyscale maps upload as one channel: a quarter of the GPU memory.
            if (grey) t.format = T.RedFormat
            t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
            t.anisotropy = anisotropy
            t.wrapS = T.RepeatWrapping
            t.wrapT = T.ClampToEdgeWrapping
            t.minFilter = T.LinearMipmapLinearFilter
            t.needsUpdate = true
            this.textures.push(t)
            apply(t)
            this.loaded++
          },
          undefined,
          () => {
            // Decoding an 8K image can fail on a device short of memory: retry smaller before giving up.
            const next = (width ?? 8192) / 2
            if (!this.stopped && next >= 1024) bind(url, apply, srgb, grey, next)
            else this.loaded++
          },
        )
    const big = full < 8192 ? full : undefined
    bind((import.meta.env?.BASE_URL ?? '/') + 'globe/day.jpg', (t) => (this.planet.day.value = t), true, false, big)
    bind((import.meta.env?.BASE_URL ?? '/') + 'globe/relief.jpg', (t) => (this.planet.relief.value = t), false, false, big)
    bind((import.meta.env?.BASE_URL ?? '/') + 'globe/lights.jpg', (t) => (this.planet.lights.value = t), false, true, big)
    bind((import.meta.env?.BASE_URL ?? '/') + 'globe/clouds.jpg', (t) => (this.planet.clouds.value = t), false, true)
    bind((import.meta.env?.BASE_URL ?? '/') + 'globe/milkyway.jpg', (t) => (this.sky.milky.value = t), true, false)
    fetch((import.meta.env?.BASE_URL ?? '/') + 'globe/stars.bin')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((buffer) => {
        if (this.stopped) return
        this.starField = stars(buffer, this.renderer.getPixelRatio())
        this.starField.points.renderOrder = 1
        this.scene.add(this.starField.points)
      })
      .catch(() => {})
  }

  measure() {
    const w = this.root.clientWidth,
      h = this.root.clientHeight
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio, TIERS[this.quality].ratio) * this.scale
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(w, h)
    this.camera.aspect = w / h
    if (this.starField) this.starField.uniforms.ratio.value = ratio
  }

  /** Lowers the render scale when frames run long (and raises it again), before falling back to the low tier. */
  private govern(delta: number) {
    if (this.phase === 'orbit' && TIERS[this.quality].idle) return
    this.frames++
    this.slow += delta > 1 / 45 ? 1 : 0
    if (this.frames < 120) return
    const share = this.slow / this.frames
    this.frames = this.slow = 0
    if (share > 0.25) {
      if (this.scale > 0.65) this.scale = Math.max(0.6, this.scale - 0.15)
      else if (this.quality === 'high') return this.setQuality('low')
      this.measure()
    } else if (share < 0.02 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1)
      this.measure()
    }
  }

  setQuality(quality: Quality) {
    if (quality === this.quality) return
    this.quality = quality
    const tier = TIERS[quality]
    this.planet.steps.value = tier.steps
    this.planet.detail.value = tier.detail
    if (this.bloom) this.bloom.enabled = tier.bloom
    this.measure()
  }

  /** Sets the instant that drives the sun and the stars; eases over `seconds` when given. */
  setDate(date: Date | number, seconds = 0) {
    const ms = typeof date === 'number' ? date : date.getTime()
    if (seconds > 0 && !this.reduced) {
      this.sunFrom = this.now
      this.sunTo = ms
      this.sunT = 0
      this.sunSeconds = seconds
    } else {
      this.now = this.sunFrom = this.sunTo = ms
      this.sunT = 1
    }
  }
  get date() {
    return this.now
  }

  reset() {
    if (this.phase === 'descending' || this.phase === 'arrived') {
      this.ascend()
      return
    }
    this.targetLat = 36
    this.targetLon = -99
    this.zoom = 1
  }

  /** Starts fetching a city's regional pack ahead of a descent. */
  prefetch(index: number) {
    const id = this.sites[index]?.id
    if (!id) return Promise.resolve(null)
    let p = this.regions.get(id)
    if (!p) {
      // Upload as soon as it arrives so the textures do not stall a frame mid-descent.
      p = loadRegion(id, TIERS[this.quality].anisotropy).then((r) => {
        if (r && !this.stopped)
          for (const t of [r.color, r.height, r.mask]) if (t) this.renderer.initTexture(t)
        return r
      })
      this.regions.set(id, p)
    }
    return p
  }

  private orbitPose(): Pose {
    const w = this.root.clientWidth || 1,
      h = this.root.clientHeight || 1
    const mobile = w <= 760 && h > w
    const size = mobile ? Math.min(0.546 * w, 0.257 * h) : Math.min(0.394 * w, 0.561 * h)
    const ratio = (size / h) * this.zoom
    const z = Math.sqrt(1 + (0.5 / (ratio * Math.tan(19 * rad))) ** 2)
    const pose: Pose = {
      at: [this.lon, this.lat],
      altitude: (z - 1) * EARTH_KM,
      heading: 0,
      pitch: -90,
      roll: 0,
      fov: 38,
      cx: mobile ? 0.5 : 0.772,
      cy: mobile ? 0.318 : 0.645,
    }
    return film ? film.orbit(this, pose) : pose
  }

  private planTo(index: number, options: Approach) {
    const at = this.sites[index].center
    const f = frame(at),
      s = sunDirection(this.sunTo)
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const sun = {
      azimuth: Math.atan2(dot(s, f.east), dot(s, f.north)) / rad,
      elevation: elevation(this.sunTo, at),
    }
    return plan(this.orbitPose(), at, { sun, ...options })
  }

  /** The hand-over pose of a descent to city `index`, without flying. */
  arrival(index: number, options: Approach = {}): Arrival {
    const path = this.path && this.launch === index ? this.path : this.planTo(index, options)
    return this.describe(index, path.end)
  }

  private describe(index: number, pose: Pose): Arrival {
    const o = this.sites[index]
    const [x, z] = local(o.center, pose.at)
    const f = frame(o.center)
    const s = sunDirection(this.sunTo)
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    return {
      index,
      city: o.id,
      position: [x, pose.altitude * 1000, z],
      target: [0, 0, 0],
      altitude: pose.altitude * 1000,
      heading: pose.heading,
      pitch: pose.pitch,
      fov: pose.fov,
      sun: [dot(s, f.east), dot(s, f.up), -dot(s, f.north)],
      sunElevation: elevation(this.sunTo, o.center),
      date: this.sunTo,
    }
  }

  /** Descends from orbit to a few kilometres above city `index`. Resolves with the hand-over pose on arrival, or
   * null if another move or reset interrupts it. With reduced motion it lands at once. */
  fly(index: number, options: FlyOptions = {}): Promise<Arrival | null> {
    if (!this.sites[index]) return Promise.resolve(null)
    this.settle?.(null)
    this.rise?.()
    this.rise = null
    void this.prefetch(index).then((r) => {
      if (this.launch === index) this.region = r
    })
    this.path = this.planTo(index, options)
    this.launch = index
    this.duration = options.duration ?? 7600
    this.listener = options.onProgress
    this.direction = 1
    this.phase = 'descending'
    this.progress = this.reduced ? 1 : 0
    this.region = null
    const c = new T.Vector3(...earth(this.sites[index].center))
    this.planet.clearing.value.set(c.x, c.y, c.z, 70 / EARTH_KM)
    return new Promise((resolve) => (this.settle = resolve))
  }

  /** Climbs back from a city to the orbit view along the same path. Resolves at the orbit view. Without a previous
   * descent, `index` names the city to start above. */
  ascend(
    index = this.launch,
    options: { duration?: number; onProgress?: (p: number) => void } = {},
  ): Promise<void> {
    if (index < 0 || !this.sites[index]) return Promise.resolve()
    if (!this.path || this.launch !== index) {
      this.path = this.planTo(index, {})
      this.progress = 1
    }
    this.settle?.(null)
    this.settle = null
    this.rise?.()
    this.launch = index
    this.duration = options.duration ?? this.duration
    this.listener = options.onProgress
    this.direction = -1
    this.phase = 'ascending'
    if (this.reduced) this.progress = 0
    void this.prefetch(index).then((r) => {
      if (this.launch === index) this.region = r
    })
    return new Promise((resolve) => (this.rise = resolve))
  }

  private advance(delta: number) {
    if (this.phase === 'descending' || this.phase === 'ascending') {
      this.progress = bound(this.progress + (this.direction * delta * 1000) / this.duration)
      this.listener?.(this.progress)
      if (this.phase === 'descending' && this.progress >= 1) {
        this.phase = 'arrived'
        const done = this.settle
        this.settle = null
        done?.(this.describe(this.launch, this.path!.end))
      } else if (this.phase === 'ascending' && this.progress <= 0) {
        const start = this.path!.start
        this.lon = this.targetLon = start.at[0]
        this.lat = this.targetLat = start.at[1]
        this.phase = 'orbit'
        this.launch = -1
        this.path = null
        this.region = null
        this.planet.clearing.value.w = -1
        const done = this.rise
        this.rise = null
        done?.()
      }
    }
  }

  draw(t: number, delta: number) {
    const w = this.root.clientWidth,
      h = this.root.clientHeight
    if (!w || !h) return
    this.advance(delta)
    if (this.sunT < 1) {
      this.sunT = Math.min(1, this.sunT + delta / this.sunSeconds)
      const k = this.sunT * this.sunT * (3 - 2 * this.sunT)
      this.now = this.sunFrom + (this.sunTo - this.sunFrom) * k
    }
    let pose: Pose
    if (this.path && this.phase !== 'orbit') pose = sample(this.path, this.progress)
    else {
      const drift = this.reduced || this.dragging ? 0 : Math.sin((t - this.birth) * 0.00025) * 1.7
      const k = 1 - Math.exp(-11 * delta)
      this.lon = mix(this.lon, this.targetLon + drift, k)
      this.lat = mix(this.lat, this.targetLat, k)
      pose = this.orbitPose()
    }
    place(pose, this.camera, w, h)
    const cam = this.camera.position
    const u = this.planet
    u.camPos.value.copy(cam)
    const a = pose.altitude / EARTH_KM
    u.camC.value = a * (2 + a)
    u.rayProjection.value.copy(this.camera.projectionMatrixInverse)
    u.rayWorld.value.copy(this.camera.matrixWorld)
    this.sky.rayProjection.value.copy(this.camera.projectionMatrixInverse)
    this.sky.rayWorld.value.copy(this.camera.matrixWorld)
    const sun = new T.Vector3(...sunDirection(this.now))
    u.sunDir.value.copy(sun)
    const gmst = sidereal(this.now) * rad
    this.sky.sidereal.value = gmst
    if (this.starField) this.starField.points.rotation.y = -gmst

    const time = this.reduced ? 0 : (t - this.birth) / 1000
    u.time.value = time
    u.drift.value = time * 0.0016
    if (this.loaded >= 4) u.ready.value = Math.min(1, u.ready.value + delta * 2.5)
    u.cloudOn.value = u.ready.value
    u.shellNear.value = 1 - bound((Math.abs(pose.altitude - u.cloudKm.value) - 0.12) / 0.4)

    // Exposure follows how much of the view is sunlit: the night side opens up, the stars and city lights with it.
    const up = cam.clone().normalize()
    const high = bound((Math.log(pose.altitude) - Math.log(250)) / (Math.log(4000) - Math.log(250)))
    const disc = bound((1 + up.dot(sun)) / 2 / 0.55)
    // Closer in at night the frame fills with city light, so the night gain falls away.
    const night = mix(
      1.3,
      4.5,
      bound((Math.log(pose.altitude) - Math.log(30)) / (Math.log(3000) - Math.log(30))),
    )
    // Near the ground the camera meters the light on the ground below it (direct sun and sky from the tables),
    // adapting partway as a real camera does; twilight may open further than full night.
    const mu = up.dot(sun)
    const cap = mix(night, 3.5, bound((mu + 0.12) / 0.12))
    const local = Math.min(cap, Math.pow(this.light(1) / Math.max(this.light(mu), 1e-6), 0.5))
    const orbital = Math.pow(night, 1 - disc * disc * (3 - 2 * disc))
    const goal = this.exposureBias * 0.42 * mix(local, orbital, high)
    this.exposure = mix(this.exposure, goal, 1 - Math.exp(-2.2 * delta))
    this.renderer.toneMappingExposure = this.exposure
    // The sky is exposed with the planet: against the sunlit disc the Milky Way all but vanishes, at night it opens up.
    const dark = this.exposure / 1.9
    this.sky.gain.value = 0.9 * dark
    if (this.starField) this.starField.uniforms.gain.value = 1.3 * Math.sqrt(dark)
    u.bump.value = mix(3, 9, high)

    const region = this.region
    if (region && this.phase !== 'orbit') {
      u.regionOn.value = bound((Math.log(600) - Math.log(pose.altitude)) / (Math.log(600) - Math.log(150)))
      u.rCenter.value.set(region.center[0], region.center[1])
      u.rSpan.value = region.span
      u.rCell.value = region.cell
      u.rN.value = region.n
      u.rHeight.value = region.height
      u.rMask.value = region.mask
      u.rHasColor.value = region.color ? 1 : 0
      if (region.color) u.rColor.value = region.color
      u.rHasPhoto.value = region.photo && region.color ? 1 : 0
      if (region.photo) u.rPhoto.value = region.photo
    } else u.regionOn.value = 0


    if (import.meta.env.DEV)
      for (const [k, v] of Object.entries(this.debug)) (u as Record<string, { value: unknown }>)[k].value = v
    const point = new T.Vector3()
    this.coords.forEach((pos, i) => {
      const pin = this.pins[i]
      if (!pin) return
      const visible = pos.dot(cam) > 1.02 && this.phase === 'orbit'
      point.copy(pos).project(this.camera)
      const x = (w * (1 + point.x)) / 2,
        y = (h * (1 - point.y)) / 2
      pin.style.visibility = visible && x > 16 && y > 16 && x < w - 16 && y < h - 16 ? 'visible' : 'hidden'
      pin.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
    })
    this.composer.render(delta)
    if (this.profile) performance.mark('odyssey-frame')
  }

  destroy() {
    this.stopped = true
    cancelAnimationFrame(this.frame)
    this.resize.disconnect()
    const c = this.renderer.domElement
    c.onpointerdown = c.onpointermove = c.onlostpointercapture = c.ondblclick = c.onwheel = null
    this.settle?.(null)
    this.rise?.()
    disposeTree(this.scene)
    this.textures.forEach((t) => {
      if (t.image instanceof ImageBitmap) t.image.close()
      t.dispose()
    })
    this.tables.dispose()
    this.composer.dispose()
    this.regions.forEach((p) => p.then((r) => r?.dispose()))
  }
}
