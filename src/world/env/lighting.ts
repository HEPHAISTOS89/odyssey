import * as T from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { SolarMap } from '../solar'
import { ephemeris, type Sky } from './astro'
import type { CityProfile } from './profile'
import { noiseTexture, releaseNoise } from './noise'
import { SkyMaps, SkyModel } from './sky'
import type { Tier } from './quality'

/** Top-of-atmosphere solar irradiance in scene units (linear sRGB): the sun's chromaticity above the air
 * (x .322, y .332, a little warmer than D65), so the reddening through the atmosphere gives a warm morning sun. */
const SUN_E: [number, number, number] = [6.35, 5.7, 5.55]
/** Multiple-scattering share: light re-scattered by the whole sky and the ground, which single scattering misses. */
const MS = 0.085
const lum = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Layer of the sky dome and regional terrain (terrain.ts FAR_LAYER); the probe sees them as well as the city. */
const FAR = 5
type V3 = [number, number, number]
const UP: V3 = [0, 1, 0]
/** Four directions just above the horizon: the haze and fog colour average. */
const AROUND: V3[] = [0, 1.57, 3.14, 4.71].map((a) => [Math.cos(a) * 0.999, 0.04, Math.sin(a) * 0.999])

/** Reflection probe: the city and its sky seen from one point, rendered one face per frame into a cube and
 * prefiltered into `scene.environment`, so glass, paint and water reflect what really surrounds them and walls in
 * shadow receive the light bounced off sunlit streets and facades. */
export class Probe {
  readonly cube: T.WebGLCubeRenderTarget
  readonly camera: T.CubeCamera
  private pmrem: T.PMREMGenerator | null = null
  private target: T.WebGLCubeRenderTarget | null = null
  /** Where the next capture is taken from. */
  readonly at = new T.Vector3()
  private taken = new T.Vector3(0, -1e9, 0)
  private face = -1
  private lastAt = -1e9
  private lastLight = new T.Vector3(9, 9, 9)
  private lastWet = -1
  ready = false
  constructor(size: number) {
    this.cube = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter })
    this.camera = new T.CubeCamera(1.5, 24000, this.cube)
    this.camera.layers.enable(FAR)
  }
  /** Whether a new capture should start: the viewpoint moved, the light changed, the weather turned or it is old. */
  stale(stamp: number, light: T.Vector3, wet: number, height: number) {
    if (this.face >= 0) return false
    const moved = this.taken.distanceTo(this.at) > Math.max(5, height * 0.12)
    const lit = light.distanceTo(this.lastLight) > 0.012 || Math.abs(wet - this.lastWet) > 0.05
    const rate = moved ? 0.25 : lit ? 0.5 : 9
    return stamp - this.lastAt > rate && (moved || lit || stamp - this.lastAt > 9)
  }
  /** Render the next face, or prefilter after the sixth; returns the new environment when a capture completes. */
  step(r: T.WebGLRenderer, scene: T.Scene, stamp: number, light: T.Vector3, wet: number, start: boolean): T.Texture | null {
    if (this.face < 0) {
      if (!start) return null
      this.face = 0
      this.lastAt = stamp
      this.lastLight.copy(light)
      this.lastWet = wet
      this.taken.copy(this.at)
      this.camera.position.copy(this.at)
      this.camera.updateMatrixWorld(true)
    }
    const c = this.camera
    if (c.coordinateSystem !== r.coordinateSystem) {
      c.coordinateSystem = r.coordinateSystem
      c.updateCoordinateSystem()
    }
    const previous = r.getRenderTarget()
    const face = r.getActiveCubeFace(),
      level = r.getActiveMipmapLevel()
    if (this.face < 6) {
      r.setRenderTarget(this.cube, this.face)
      r.render(scene, c.children[this.face] as T.PerspectiveCamera)
      r.setRenderTarget(previous, face, level)
      this.face++
      return null
    }
    this.face = -1
    this.pmrem ??= new T.PMREMGenerator(r)
    this.target = this.pmrem.fromCubemap(this.cube.texture, this.target ?? undefined)
    r.setRenderTarget(previous, face, level)
    this.ready = true
    return this.target.texture
  }
  dispose() {
    this.cube.dispose()
    this.target?.dispose()
    this.pmrem?.dispose()
  }
}

/** Sun, moon, sky, weather, exposure and shadows for one city view. */
export class Lighting {
  readonly sun = new SunLight(0xffffff, 1)
  readonly model = Object.assign(new SkyModel(), { sunE: [...SUN_E] as [number, number, number] })
  readonly maps: SkyMaps
  readonly atlas: SolarMap
  readonly sky: Sky = { sun: [0, 1, 0], moon: [0, -1, 0], phase: 0, limb: 0 }
  readonly lightDir = new T.Vector3(0, 1, 0)
  readonly fog = new T.FogExp2(0x888888, 0.0003)
  daylight = 1
  night = 0
  /** Camera-to-target distance; three's squared-exponential fog matches the haze there. */
  focus = 1000
  wet = 0
  exposure = 0.5
  /** Exposure that matches the globe's last frame at a hand-over (with the plain ACES curve). */
  handover = 0.5
  /** Tone-curve look for this hour and weather (`Post.setLook`). */
  readonly look = { contrast: 1.3, saturation: 1.36, punch: 1.14, split: 0.018 }
  private targetExposure = 0.5
  private lastLUT = new T.Vector3(9, 9, 9)
  private lastEnv = new T.Vector3(9, 9, 9)
  private lastEnvAt = -1e9
  private lastWeather = -1
  private windX = 0
  private windZ = 0
  private envTexture: T.Texture | null = null
  /** Per-frame working arrays: `set` runs every frame and allocates nothing. */
  private scratch = {
    sunT: [0, 0, 0] as V3,
    moonT: [0, 0, 0] as V3,
    sunGround: [0, 0, 0] as V3,
    moonGround: [0, 0, 0] as V3,
    high: [0, 0, 0] as V3,
    hiT: [0, 0, 0] as V3,
    zen: [0, 0, 0] as V3,
    hz: [0, 0, 0] as V3,
    ray: [0, 0, 0] as V3,
  }
  uniforms: Record<string, T.IUniform>
  constructor(
    readonly profile: CityProfile,
    private center: [number, number],
    private scene: T.Scene,
    compact: boolean,
    tier: Tier,
  ) {
    this.atlas = new SolarMap(compact ? tier.atlas / 2 : tier.atlas)
    this.uniforms = {
      sunDir: { value: new T.Vector3(0, 1, 0) },
      moonDir: { value: new T.Vector3(0, -1, 0) },
      lightDir: { value: this.lightDir },
      sunE: { value: new T.Vector3(...SUN_E) },
      moonE: { value: new T.Vector3() },
      msAmb: { value: new T.Vector3() },
      skyIrr: { value: new T.Vector3() },
      glow: { value: new T.Vector3() },
      street: { value: new T.Vector3() },
      mie: { value: 1 },
      sunDisc: { value: new T.Vector3() },
      moonDisc: { value: new T.Vector3() },
      phase: { value: 1 },
      stars: { value: 0 },
      coverage: { value: 0.3 },
      wind: { value: new T.Vector2() },
      cloudSun: { value: new T.Vector3() },
      cloudAmb: { value: new T.Vector3() },
      cloudSunHi: { value: new T.Vector3() },
      cloudBaseH: { value: 1900 },
      cloudDepth: { value: 1300 },
      hazeWet: { value: 0 },
      hazeDensity: { value: 0.00012 },
      hazeHeight: { value: 1300 },
      veil: { value: 0 },
      hazeCap: { value: new T.Vector3(1, 1, 1) },
      csmOn: { value: 0 },
      daylight: { value: 1 },
      night: { value: 0 },
      wet: { value: 0 },
      stamp: { value: 0 },
      minute: { value: 720 },
      evening: { value: 0 },
      noiseMap: { value: noiseTexture() },
      skyLUT: { value: null },
      observerH: { value: 220 },
      nightSky: { value: new T.Vector4() },
      ...this.atlas.uniforms,
    }
    this.maps = new SkyMaps(this.uniforms)
    this.uniforms.skyLUT.value = this.maps.lut.texture
    this.probe = new URLSearchParams(location.search).get('probe') === '0' ? null : new Probe(compact ? 64 : 128)
    this.sun.shadow.mapSize.set(tier.shadow, tier.shadow)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.6
    this.sun.shadow.radius = 1.5
    this.sun.shadow.camera.near = 1
    this.sun.shadow.camera.far = 400
    this.sun.castShadow = !compact
    this.sun.layers.enableAll()
    scene.add(this.sun)
    scene.fog = this.fog
  }

  /** Advance sun, moon and weather to the UTC instant `utc` (ms); `minute` is the local clock (window schedules). */
  set(utc: number, minute: number, wet: boolean, stamp: number, delta: number) {
    const u = this.uniforms
    const [lon, lat] = this.center
    ephemeris(lon, lat, utc, this.sky)
    const sun = u.sunDir.value as T.Vector3,
      moon = u.moonDir.value as T.Vector3
    sun.fromArray(this.sky.sun)
    moon.fromArray(this.sky.moon)
    u.stamp.value = stamp
    u.minute.value = minute
    const rainy = wet ? 1 : 0
    // weather eases in so a day change never pops
    this.wet += (rainy - this.wet) * Math.min(1, delta * 1.5)
    if (Math.abs(this.wet - rainy) < 0.002) this.wet = rainy
    const w = this.wet
    u.wet.value = w
    const pr = this.profile
    u.coverage.value = pr.cloud + (0.97 - pr.cloud) * w
    // fair-weather cumulus sit near 1.9 km with a kilometre or so of depth; rain brings a low, deep, closed deck
    u.cloudBaseH.value = 1900 - 1000 * w
    u.cloudDepth.value = 1300 + 1700 * w
    u.hazeWet.value = w
    u.mie.value = pr.mie + 1.8 * w
    u.hazeDensity.value = pr.haze + 3e-5 * w
    // the haze lives in the boundary layer: shallow and clear after the night's inversion, deep by mid-afternoon,
    // settling again after sunset; rain mixes it up
    u.hazeHeight.value = 480 + 950 * smooth(510, 900, minute) * (1 - 0.45 * smooth(1110, 1350, minute)) + 600 * w
    this.windX += delta * (11 + 9 * w)
    this.windZ += delta * (4 + 3 * w)
    ;(u.wind.value as T.Vector2).set(this.windX, this.windZ)

    const m = this.model
    const s = this.scratch
    m.sun = this.sky.sun
    m.moon = this.sky.moon
    m.mie = u.mie.value
    const sunT = m.groundT(m.sun, s.sunT)
    const sunGround = s.sunGround
    for (let k = 0; k < 3; k++) sunGround[k] = SUN_E[k] * sunT[k]
    const moonScale = 0.0016 * (0.25 + 0.75 * this.sky.phase)
    ;(u.moonE.value as T.Vector3).set(SUN_E[0] * moonScale * 0.92, SUN_E[1] * moonScale * 0.97, SUN_E[2] * moonScale * 1.08)
    ;(u.moonE.value as T.Vector3).toArray(m.moonE)
    const moonT = m.groundT(m.moon, s.moonT)
    const moonGround = s.moonGround
    for (let k = 0; k < 3; k++) moonGround[k] = m.moonE[k] * moonT[k]
    // multiple scattering stand-in: light re-scattered from the whole sky, which at a low sun is the
    // still-white upper atmosphere rather than the reddened direct beam
    const twilight = smooth(-0.21, 0.05, this.sky.sun[1])
    const high = m.groundT(m.sun, s.high, 9000)
    const msAmb = u.msAmb.value as T.Vector3
    const tw = 0.03 * twilight
    msAmb.set(sunGround[0] * MS + SUN_E[0] * high[0] * tw, sunGround[1] * MS + SUN_E[1] * high[1] * tw, sunGround[2] * MS + SUN_E[2] * high[2] * tw)
    msAmb.toArray(m.msAmb)

    this.daylight = smooth(-0.1, 0.17, this.sky.sun[1])
    this.night = 1 - smooth(-0.13, 0.03, this.sky.sun[1])
    u.daylight.value = this.daylight * (1 - 0.3 * w)
    u.night.value = this.night
    // share of windows lit: offices empty after seven, homes fill up through the evening
    u.evening.value = smooth(1050, 1260, minute) * (1 - smooth(1380, 1440, minute))
    // city glow scattered in the lower sky at night (sodium and LED mix)
    const glow = u.glow.value as T.Vector3
    glow.set(0.0072, 0.0052, 0.0034).multiplyScalar(this.profile.nightlife * (0.35 + 0.65 * this.night) * (1 + 2.2 * w) * (1 - this.daylight))
    ;(u.street.value as T.Vector3).set(0.016, 0.0135, 0.0115).multiplyScalar(this.night * (1 + 0.5 * w))
    // the night sky is never black: residual twilight (all night long in a northern June), airglow and the city's
    // skyglow keep it deep blue overhead, with a paler band where the sun went down
    const sunY = this.sky.sun[1]
    const dusk = smooth(-0.34, -0.03, sunY) * (1 - smooth(-0.03, 0.06, sunY))
    const floor = (u.nightSky.value as T.Vector4).set(0.0014, 0.0024, 0.0049, 0)
    floor.multiplyScalar((1 - this.daylight) * (1 + 2.2 * dusk) * (1 - 0.45 * w))
    floor.w = dusk * (1 - 0.8 * w)

    // The key light is whichever of sun and moon delivers more at ground level.
    const sunLum = lum(sunGround),
      moonLum = lum(moonGround)
    const useSun = sunLum >= moonLum || this.sky.sun[1] > -0.02
    const key = useSun ? sunGround : moonGround
    this.lightDir.fromArray(useSun ? this.sky.sun : this.sky.moon)
    if (this.lightDir.y < 0.02) this.lightDir.y = 0.02
    this.lightDir.normalize()
    const cloudDim = 1 - 0.78 * w
    const keyLum = lum(key)
    this.sun.position.copy(this.lightDir)
    this.sun.intensity = Math.max(keyLum, 1e-6) * cloudDim
    this.sun.color.setRGB(key[0] / Math.max(keyLum, 1e-6), key[1] / Math.max(keyLum, 1e-6), key[2] / Math.max(keyLum, 1e-6))

    // Sky irradiance and fog colour from the CPU mirror.
    const zen = m.radiance(UP, s.zen)
    const hz = s.hz
    hz[0] = hz[1] = hz[2] = 0
    for (const dir of AROUND) {
      const r = m.radiance(dir, s.ray)
      for (let k = 0; k < 3; k++) hz[k] += r[k] / 4
    }
    for (let k = 0; k < 3; k++) {
      const fl = floor.getComponent(k)
      zen[k] += fl
      hz[k] += fl * (1.5 + floor.w)
    }
    const skyIrr = u.skyIrr.value as T.Vector3
    skyIrr.set(zen[0] * 0.55 + hz[0] * 0.45, zen[1] * 0.55 + hz[1] * 0.45, zen[2] * 0.55 + hz[2] * 0.45)
    skyIrr.multiplyScalar(Math.PI)
    ;(u.cloudSun.value as T.Vector3).set(sunGround[0] + moonGround[0], sunGround[1] + moonGround[1], sunGround[2] + moonGround[2])
    // sunlight where the clouds are: less reddened than at the ground, and still there for a while after sunset,
    // which is what lights a sky of pink and orange cumulus over a city already in shadow
    const hiT = m.groundT(m.sun, s.hiT, u.cloudBaseH.value + u.cloudDepth.value * 0.5)
    ;(u.cloudSunHi.value as T.Vector3).set(SUN_E[0] * hiT[0] + moonGround[0], SUN_E[1] * hiT[1] + moonGround[1], SUN_E[2] * hiT[2] + moonGround[2])
    const amb = (u.cloudAmb.value as T.Vector3).set(hz[0], hz[1], hz[2]).multiplyScalar(1.6)
    // the deck's underside is lit by the city at night; rain already strengthens the glow, so its share eases off
    amb.addScaledVector(glow, 4 - 1.6 * w)
    if (w > 0) {
      const grey = 0.2126 * amb.x + 0.7152 * amb.y + 0.0722 * amb.z
      const k = w * 0.7
      amb.set(amb.x + (grey - amb.x) * k, amb.y + (grey * 1.01 - amb.y) * k, amb.z + (grey * 1.025 - amb.z) * k)
      // a raining deck is a dim sky: well under the clear horizon it is computed from
      amb.multiplyScalar(1 - 0.45 * w)
    }
    // under a closed deck the haze is lit by the grey cloud base, not by the clear sky the LUT holds
    const overcast = 1 - 0.58 * w
    ;(u.hazeCap.value as T.Vector3).set(hz[0] + glow.x, hz[1] + glow.y, hz[2] + glow.z).multiplyScalar(1.6 * overcast)
    this.fog.color.setRGB(hz[0] + glow.x, hz[1] + glow.y, hz[2] + glow.z).multiplyScalar(overcast)
    this.fog.density = Math.sqrt((u.hazeDensity.value * 0.7) / this.focus)

    // sun and moon discs: radiance of a 0.53° disc, clamped so bloom stays a glare not a flood
    const disc = 1 / (Math.PI * 0.00465 * 0.00465)
    const sd = Math.min(1, 1600 / Math.max(1, sunLum * disc)) * disc * (1 - 0.97 * w)
    ;(u.sunDisc.value as T.Vector3).set(sunGround[0] * sd, sunGround[1] * sd, sunGround[2] * sd)
    const md = 0.13 * (1 - 0.9 * w) * (this.sky.moon[1] > -0.02 ? 1 : 0)
    ;(u.moonDisc.value as T.Vector3).set(SUN_E[0] * md * moonT[0], SUN_E[1] * md * moonT[1], SUN_E[2] * md * moonT[2])
    u.phase.value = this.sky.phase
    u.stars.value = 0.9 * (1 - smooth(-0.2, -0.06, this.sky.sun[1])) * (1 - w)

    // Exposure: partial adaptation to the light falling on the city, eased over a second.
    const sceneE = keyLum * Math.max(0.05, this.lightDir.y) * cloudDim + (0.2126 * skyIrr.x + 0.7152 * skyIrr.y + 0.0722 * skyIrr.z) + 0.004
    // night is exposed for the city's own light, not for the sky: a dark sky, black walls, bright windows and lamps
    // a storm stays a little darker than a fair day: the eye adapts, but not all the way
    this.targetExposure = Math.min(3.8, Math.max(0.35, 0.93 * Math.pow(5.2 / sceneE, 0.74))) * (1 - 0.3 * w)
    // the grade by hour: crisp by day, warm and saturated in the golden hour, softer and cooler at night; rain greys
    const golden = smooth(-0.02, 0.06, sunY) * (1 - smooth(0.1, 0.32, sunY))
    const day = this.daylight * (1 - golden)
    const lk = this.look
    // rain keeps its contrast and most of its colour (wet surfaces are darker and richer); the grey is in the air and
    // the light, not in the grade, and the split tone leans cool
    lk.contrast = (1.3 * day + 1.26 * golden + 1.12 * this.night) / Math.max(1e-3, day + golden + this.night) + 0.04 * w
    lk.saturation = (1.36 * day + 1.48 * golden + 1.22 * this.night) / Math.max(1e-3, day + golden + this.night) - 0.12 * w
    lk.punch = 1.14 * day + 1.08 * golden + 1.04 * this.night + 1.1 * Math.max(0, 1 - day - golden - this.night) + 0.04 * w
    lk.split = 0.018 + 0.022 * golden + 0.014 * this.night + 0.012 * w
    const k = delta > 0.5 || this.exposure === 0.5 ? 1 : 1 - Math.exp(-delta * 2.5)
    this.exposure += (this.targetExposure - this.exposure) * k
    // the globe's hand-over frame is matched on the plain ACES curve at the globe's own (darker) exposure
    this.handover = Math.min(4.6, Math.max(0.25, 0.62 * Math.pow(5.2 / sceneE, 0.74)))

    const weather = Math.round(w * 50) + Math.round(u.coverage.value * 50) * 100
    if (weather !== this.lastWeather) {
      this.lastWeather = weather
      this.lastLUT.set(9, 9, 9)
    }
  }

  /** Camera height above sea level (m): the sky LUT is seen from there, bluer and clearer from altitude. */
  observer = 220
  private lastObserver = 220
  /** City reflection probe (null: the environment is the sky alone). Move `probe.at` to where reflections are seen
   * from; `probeHeight` is its height above the ground there (sets how far it must move before a new capture). */
  readonly probe: Probe | null
  probeHeight = 60
  /** Render the sky LUT, environment map, the city probe and the far shadow atlas when they are stale. */
  prepare(r: T.WebGLRenderer, stamp: number, allowEnv: boolean) {
    const sun = this.uniforms.sunDir.value as T.Vector3
    const moon = this.uniforms.moonDir.value as T.Vector3
    const probe = this.lightKey.copy(sun).addScaledVector(moon, 0.01)
    const h = Math.min(12000, Math.max(220, this.observer))
    if (Math.abs(h - this.lastObserver) > Math.max(40, h * 0.04)) {
      this.lastObserver = h
      this.uniforms.observerH.value = h
      this.lastLUT.set(9, 9, 9)
    }
    if (probe.distanceTo(this.lastLUT) > 0.0015) {
      this.lastLUT.copy(probe)
      this.maps.renderLUT(r)
    }
    const city = this.probe
    // Capture cadence runs on a wall clock: the animation `stamp` stands still under reduced motion, and the
    // environment must still follow the hour when the user scrubs the day.
    const wall = performance.now() / 1000
    const stale = probe.distanceTo(this.lastEnv) > 0.02 || wall - this.lastEnvAt > 6
    // the sky alone stands in until the probe's first capture, and again if the probe is switched off
    if (!this.envTexture || (allowEnv && stale && wall - this.lastEnvAt > 0.35 && !city?.ready)) {
      this.lastEnv.copy(probe)
      this.lastEnvAt = wall
      this.envTexture = this.maps.renderEnvironment(r)
      if (!city?.ready) this.scene.environment = this.envTexture
    }
    if (city && allowEnv) {
      // the capture sees the city atlas only: camera-fitted cascades belong to the main view
      const csm = this.uniforms.csmOn.value
      this.uniforms.csmOn.value = 0
      const env = city.step(r, this.scene, wall, probe, this.wet, city.stale(wall, probe, this.wet, this.probeHeight))
      this.uniforms.csmOn.value = csm
      if (env) this.scene.environment = env
    }
    // the city atlas follows the light at most five times a second unless it jumps (a seek)
    if (stamp - this.lastAtlasAt > 0.2 || this.lightDir.distanceTo(this.lastAtlasDir) > 0.03) {
      if (this.atlas.update(r, this.scene, this.lightDir)) {
        this.lastAtlasAt = stamp
        this.lastAtlasDir.copy(this.lightDir)
      }
    }
  }
  private lastAtlasAt = -10
  private lastAtlasDir = new T.Vector3()
  private lightKey = new T.Vector3()

  dispose() {
    this.maps.dispose()
    this.probe?.dispose()
    this.atlas.dispose()
    this.sun.dispose()
    releaseNoise()
  }
}
