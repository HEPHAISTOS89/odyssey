import * as T from 'three'
import { rng } from '../../model/offers'
import type { Ground } from '../env/ground'
import { Mode, type Crowd } from './crowd'
import { Build, Dress, Hair, Pose, Style, crowdMesh } from './humans'
import { physique, type Physique } from './rig'
import type { LifeUniforms } from './uniforms'

/** Ambient pedestrians (scenery): who they are and what they wear, and the instanced meshes that draw them.
 * A person's identity (build, age, skin, hair, face) comes from their seeded look alone; their clothes follow the
 * city, the temperature, the hour, the rain and the weekday. Every choice is a fixed draw from the look compared
 * against a probability, so a small change in the weather re-dresses only the people near a threshold. */

export type Locale = 'seattle' | 'nyc' | 'dallas' | 'sf' | 'chicago' | 'generic'
const centres: [Locale, number, number][] = [
  ['seattle', -122.337, 47.614],
  ['nyc', -73.987, 40.752],
  ['dallas', -96.799, 32.783],
  ['sf', -122.401, 37.79],
  ['chicago', -87.629, 41.882],
]
/** The city a world pack is centred on (within 60 km), else generic. */
export function localeAt(center?: readonly number[] | null): Locale {
  if (!center) return 'generic'
  for (const [l, lon, lat] of centres) if (Math.hypot((center[0] - lon) * Math.cos((lat * Math.PI) / 180), center[1] - lat) < 0.55) return l
  return 'generic'
}
export interface Weather {
  locale: Locale
  /** Minutes from midnight. */
  minute: number
  wet: boolean
  weekend?: boolean
  /** 1–12; the scenarios run June to August (default 6). */
  month?: number
}
/** Highs and lows (°C) by locale for June and January; months between are interpolated on a cosine. */
const climate: Record<Locale, [number, number, number, number]> = {
  seattle: [22, 12, 8, 2],
  nyc: [27, 18, 4, -3],
  dallas: [33, 22, 14, 3],
  sf: [20, 12, 14, 8],
  chicago: [26, 15, 0, -8],
  generic: [25, 15, 8, 0],
}
/** The temperature people dress for at this hour (°C). */
export function feelsLike(w: Weather): number {
  const [hiS, loS, hiW, loW] = climate[w.locale]
  const season = 0.5 + 0.5 * Math.cos((((w.month ?? 6) - 7) / 12) * Math.PI * 2)
  const hi = hiW + (hiS - hiW) * season,
    lo = loW + (loS - loW) * season
  // coolest near 05:30, warmest near 15:30
  const day = 0.5 - 0.5 * Math.cos(((w.minute - 330) / 1440) * Math.PI * 2)
  return lo + (hi - lo) * day - (w.wet ? 4 : 0)
}

/** Everything the crowd shader needs for one person. Colours are sRGB 0xRRGGBB. */
export interface Look {
  top: number
  bottom: number
  coat: number
  inner: number
  accessory: number
  /** humans.ts Style bits, and the packed Dress and Build fields. */
  style: number
  dress: number
  build: number
  /** Skin 0 light … 1 dark; hair colour 0…1 (humans.ts palette). */
  skin: number
  hair: number
  body: Physique
  carry: 'none' | 'phone' | 'coffee'
  umbrella: boolean
}

type Weighted<V> = [number, V][]
function choose<V>(u: number, list: Weighted<V>): V {
  let total = 0
  for (const [w] of list) total += w
  let x = u * total
  for (const [w, v] of list) if ((x -= w) < 0) return v
  return list[list.length - 1][1]
}
/** Skin tone ranges by locale (weights of light, olive, medium, brown, deep). */
const tones: Record<Locale, Weighted<[number, number]>> = {
  seattle: [[52, [0.02, 0.22]], [20, [0.12, 0.34]], [12, [0.3, 0.5]], [9, [0.5, 0.75]], [7, [0.72, 0.98]]],
  nyc: [[33, [0.02, 0.24]], [15, [0.14, 0.36]], [22, [0.3, 0.55]], [15, [0.5, 0.78]], [15, [0.74, 1]]],
  dallas: [[30, [0.02, 0.24]], [10, [0.14, 0.36]], [35, [0.3, 0.55]], [12, [0.5, 0.78]], [13, [0.74, 1]]],
  sf: [[38, [0.02, 0.24]], [34, [0.12, 0.34]], [14, [0.3, 0.52]], [7, [0.5, 0.75]], [7, [0.72, 0.98]]],
  chicago: [[36, [0.02, 0.24]], [8, [0.14, 0.36]], [24, [0.3, 0.55]], [12, [0.5, 0.78]], [20, [0.74, 1]]],
  generic: [[40, [0.02, 0.24]], [15, [0.14, 0.36]], [20, [0.3, 0.55]], [12, [0.5, 0.78]], [13, [0.74, 1]]],
}
// palettes (sRGB)
const N = {
  black: 0x252529,
  ink: 0x2c2d33,
  charcoal: 0x3b3d42,
  grey: 0x787b82,
  silver: 0xb3b2ad,
  white: 0xe6e4de,
  cream: 0xd6ccb8,
  navy: 0x1f2a43,
  camel: 0x9c7650,
  olive: 0x585c3a,
  brown: 0x553b2a,
  burgundy: 0x6a1f2b,
  forest: 0x2d473a,
  denim: 0x3d5878,
  sky: 0x8badcf,
  mustard: 0xbf952e,
  rust: 0x9e4629,
  pink: 0xd497a3,
  red: 0xa0262b,
  teal: 0x2a6b70,
  lavender: 0x9488b8,
  khaki: 0xae9c76,
  sage: 0x8e9a7e,
}
const tops: Record<Locale, Weighted<number>> = {
  seattle: [[4, N.navy], [4, N.charcoal], [4, N.black], [3, N.forest], [3, N.grey], [2, N.olive], [2, N.teal], [2, N.white], [2, N.rust], [1, N.mustard], [2, N.denim], [1, N.burgundy], [1, N.sage]],
  nyc: [[9, N.black], [4, N.white], [3, N.charcoal], [3, N.navy], [2, N.cream], [2, N.grey], [1, N.camel], [1, N.burgundy], [1, N.sky], [1, N.red]],
  dallas: [[4, N.white], [3, N.sky], [3, N.navy], [2, N.pink], [2, N.silver], [2, N.red], [2, N.mustard], [2, N.black], [1, N.lavender], [1, N.teal], [2, N.khaki]],
  sf: [[5, N.grey], [4, N.navy], [4, N.black], [3, N.white], [2, N.olive], [2, N.cream], [1, N.sky], [1, N.forest], [1, N.rust]],
  chicago: [[5, N.black], [4, N.navy], [3, N.grey], [3, N.white], [2, N.burgundy], [1, N.camel], [2, N.charcoal], [1, N.red], [1, N.sky]],
  generic: [[4, N.black], [3, N.navy], [3, N.white], [3, N.grey], [2, N.sky], [2, N.red], [1, N.olive], [1, N.mustard], [1, N.burgundy], [1, N.pink], [1, N.teal]],
}
const jeans: Weighted<number> = [[4, 0x2a3853], [3, 0x3d5878], [1, 0x6a8aaf], [2, 0x26282e], [1, 0x8a8f96]]
const trousers: Weighted<number> = [[3, N.khaki], [3, N.navy], [3, N.charcoal], [3, N.black], [1, N.olive], [1, N.grey], [1, N.brown], [1, N.cream]]
const suits: Weighted<number> = [[3, N.charcoal], [3, N.navy], [3, N.black], [1, N.grey]]
const shells: Weighted<number> = [[4, N.navy], [4, N.black], [2, N.teal], [2, N.forest], [2, N.red], [1, N.mustard], [2, N.olive], [2, N.charcoal], [1, 0x2c5d8f]]
const wools: Weighted<number> = [[5, N.black], [3, N.charcoal], [3, N.camel], [2, N.navy], [1, N.grey], [1, N.burgundy], [1, N.cream]]
const bags: Weighted<number> = [[5, N.black], [2, N.brown], [2, N.navy], [1, N.camel], [1, N.grey], [1, N.olive], [1, N.burgundy]]
const canopies: Weighted<number> = [[8, 0x131417], [2, N.navy], [1, N.red], [1, N.forest], [1, 0x4b4f56], [1, N.mustard], [1, 0x6a3a7a]]

/** Brightness jitter so two people in "navy" are not the same navy. */
function vary(hex: number, u: number, amount = 0.14) {
  const k = 1 + (u - 0.5) * 2 * amount
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * k)))
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}
const pack = (fields: [number, number][]) => fields.reduce((n, [v, shift]) => n + v * 2 ** shift, 0)

/** Dress one person for the weather and the hour. */
export function dress(look: number, w: Weather): Look {
  const body = physique(look)
  const id = rng(look >>> 0 || 1)
  const female = body.fem > 0.5
  // identity
  const [t0, t1] = choose(id(), tones[w.locale])
  const skin = t0 + (t1 - t0) * id()
  const greying = Math.max(0, (body.age - 0.55) * 1.8)
  const hairU = id()
  let hair: number
  if (id() < greying) hair = id() < 0.5 ? 7 : 8
  else if (skin < 0.3) hair = choose(hairU, [[15, 0], [30, 1], [25, 2], [12, 3], [8, 4], [7, 5], [3, 6]])
  else if (skin < 0.55) hair = choose(hairU, [[45, 0], [40, 1], [12, 2], [3, 6]])
  else hair = choose(hairU, [[80, 0], [20, 1]])
  const curlyBias = skin > 0.62 ? 2.5 : 1
  const styleU = id()
  let hairStyle: number = female
    ? choose(styleU, [[38, Hair.long], [14, Hair.bun], [12, Hair.ponytail], [22, Hair.medium], [6, Hair.short], [8 * curlyBias, Hair.curly]])
    : choose(styleU, [[55, Hair.short], [17 * curlyBias, Hair.buzz], [10, Hair.medium], [8 * curlyBias, Hair.curly], [3, Hair.long], [2, Hair.ponytail]])
  if (!female && body.age > 0.5 && id() < (body.age - 0.45) * 0.9) hairStyle = Hair.bald
  const recede = female ? 0 : Math.min(3, Math.floor(Math.max(0, body.age - 0.3) * 6 * id()))
  const facial = female ? 0 : choose(id(), [[50, 0], [27, 1], [17, 2], [6, 3]])
  const iris = skin < 0.3 ? Math.floor(id() * 4) : id() < 0.85 ? 0 : 1
  // clothes: one fixed draw per decision
  const c = rng((Math.imul(look ^ 0x51ed27, 0x2c1b3c6d) >>> 0) || 7)
  const temp = feelsLike(w)
  const hour = w.minute / 60
  const commute = !w.weekend && ((hour >= 7 && hour < 9.8) || (hour >= 16.5 && hour < 19))
  const formalShare = { seattle: 0.18, nyc: 0.42, dallas: 0.28, sf: 0.12, chicago: 0.34, generic: 0.25 }[w.locale]
  const formal = c() < formalShare * (commute ? 1.4 : w.weekend ? 0.25 : 0.8)
  const warm = Math.max(0, Math.min(1, (temp - 16) / 12))
  const palette = tops[w.locale]
  // top kind: 0 tee, 1 shirt, 2 sweater, 3 hoodie, 4 blouse, 5 polo, 6 tank, 7 dress
  const topU = c()
  let top = formal
    ? female
      ? choose(topU, [[5, 4], [3, 1], [1, 2]])
      : choose(topU, [[7, 1], [1, 5], [1, 2]])
    : choose(topU, [
        [3 + 3 * warm, 0],
        [2, 1],
        [3 * (1 - warm), 2],
        [2.2 * (1 - warm) + (w.locale === 'sf' || w.locale === 'seattle' ? 1 : 0), 3],
        [female ? 1.5 : 0, 4],
        [w.locale === 'dallas' ? 1.5 : 0.6, 5],
        [female ? 1.2 * warm : 0.3 * warm, 6],
      ])
  const dressU = c()
  if (female && !formal && dressU < 0.12 + 0.1 * warm) top = 7
  const sleeve = top === 6 ? 1 : top === 0 || top === 5 || top === 7 ? 4 + Math.floor(c() * 2) : top === 1 && c() < 0.35 ? 10 : 15
  // bottoms: 0 jeans, 1 trousers, 2 suit, 3 joggers, 4 leggings, 5 skirt with tights
  const skirtU = c(),
    shortsU = c(),
    bottomU = c()
  const skirt = top === 7 || (female && skirtU < (formal ? 0.4 : 0.18 + 0.12 * warm))
  const shorts = !skirt && !formal && shortsU < Math.max(0, (temp - 21) / 9) * 0.65
  let bottom = formal ? (skirt ? 5 : 2) : choose(bottomU, [[45, 0], [25, 1], [8, 3], [female ? 10 : 0, 4]])
  if (skirt && !formal) bottom = temp < 14 ? 5 : 0
  const leg = skirt ? 4 + Math.floor(c() * 6) : shorts ? 6 + Math.floor(c() * 2) : female && bottom === 0 && c() < 0.08 ? 11 : 15
  // the outer layer
  const coatU = c(),
    openU = c()
  const pCoat = Math.max(0, Math.min(0.9, (19 - temp) / 11)) + (w.wet ? 0.4 : 0) + (formal && w.locale === 'nyc' ? 0.1 : 0)
  const coat = coatU < pCoat
  const coatKind = !coat ? 0 : temp < 3 ? (c() < 0.6 ? 2 : 0) : w.wet || w.locale === 'seattle' ? (c() < 0.75 ? 1 : 3) : formal ? (c() < 0.7 ? 0 : 3) : choose(c(), [[2, 0], [3, 1], [1, 3]])
  const coatLen = coatKind === 0 || coatKind === 3 ? (c() < 0.5 ? 9 : 12) : 3
  const open = coat && (coatKind === 0 || coatKind === 3) && openU < 0.45
  // shoes: 0 sneakers, 1 leather, 2 boots, 3 runners
  const shoe = formal ? 1 : choose(c(), [[55, 0], [w.wet || temp < 10 ? 22 : 6, 2], [10, 3], [8, 1]])
  const shoeColour = shoe === 1 ? choose(c(), [[3, 0], [2, 2], [1, 5]]) : shoe === 2 ? choose(c(), [[2, 5], [2, 0], [1, 2]]) : choose(c(), [[4, 1], [3, 0], [2, 4], [1, 3], [0.5, 7]])
  const pattern = top === 1 ? choose(c(), [[6, 0], [2, 1], [w.locale === 'seattle' ? 4 : 1.5, 2]]) : top === 2 ? (c() < 0.4 ? 3 : 0) : top === 0 && c() < 0.12 ? 1 : 0
  // things carried
  const bagU = c(),
    hatU = c(),
    carryU = c(),
    umbrellaU = c()
  const backpack = bagU < (w.locale === 'seattle' || w.locale === 'sf' ? 0.3 : 0.22) * (formal ? 0.6 : 1)
  const bagKind = !backpack && bagU < 0.22 + (female ? 0.24 : 0.14) ? (female && c() < 0.45 ? 1 : 0) : -1
  const hat = !formal && hatU < (w.locale === 'dallas' ? 0.17 : 0.1) * (hairStyle === Hair.bald ? 1.6 : 1)
  const morning = hour >= 6.5 && hour < 11
  const carry = carryU < (morning && !w.weekend ? 0.13 : 0.05) ? 'coffee' : carryU > 0.83 ? 'phone' : 'none'
  const umbrella = w.wet && umbrellaU < (w.locale === 'seattle' ? 0.32 : 0.68) && !(coatKind === 1 && umbrellaU > 0.2)
  // colours
  const topC = vary(choose(c(), palette), c())
  const bottomC =
    top === 7
      ? topC
      : vary(
          bottom === 0 ? choose(c(), jeans) : bottom === 2 ? choose(c(), suits) : bottom === 4 || bottom === 5 ? N.black : skirt ? choose(c(), [[3, N.black], [2, N.navy], [1, N.camel], [1, N.burgundy], [1, N.olive]]) : shorts ? choose(c(), [[3, N.khaki], [2, 0x3b5576], [2, N.navy], [1, N.olive], [1, N.grey]]) : choose(c(), trousers),
          c(),
          0.1,
        )
  const coatC = vary(choose(c(), coatKind === 0 || coatKind === 3 ? (coatKind === 3 ? [[3, N.camel], [2, N.khaki], [2, N.black], [1, N.navy]] : wools) : coatKind === 2 ? [[4, N.black], [2, N.navy], [1, N.olive], [1, N.red]] : shells), c(), 0.1)
  const accC = umbrella ? choose(c(), canopies) : hat ? choose(c(), [[3, N.black], [2, N.navy], [1, N.red], [1, N.khaki], [1, N.white], [1, N.forest]]) : vary(choose(c(), bags), c())
  const legacyHair = hat ? Style.hat : hairStyle === Hair.long ? Style.hairLong : hairStyle === Hair.bun ? Style.hairBun : 0
  const style =
    legacyHair +
    (skirt ? Style.skirt : 0) +
    (sleeve >= 10 || coat ? Style.sleeves : 0) +
    (shorts ? Style.shorts : 0) +
    (backpack ? Style.backpack : 0) +
    (bagKind >= 0 ? Style.bag : 0) +
    (coat ? Style.coat : 0) +
    shoeColour * 256
  return {
    top: topC,
    bottom: bottomC,
    coat: coatC,
    inner: topC,
    accessory: accC,
    style,
    dress: pack([
      [sleeve, Dress.sleeve],
      [leg, Dress.leg],
      [coat ? coatLen : 0, Dress.coat],
      [top, Dress.top],
      [bottom, Dress.bottom],
      [shoe, Dress.shoe],
      [pattern, Dress.pattern],
    ]),
    build: pack([
      [hairStyle, Build.hair],
      [recede, Build.recede],
      [facial, Build.facial],
      [coatKind, Build.coat],
      [open ? 1 : 0, Build.open],
      [Math.max(0, bagKind), Build.bag],
      [iris, Build.iris],
    ]),
    skin,
    hair: (hair + 0.5) / 9,
    body,
    carry,
    umbrella,
  }
}

/** Style bits (humans.ts Style) from a person's seeded look; coats are commoner in the rain. */
export function outfit(look: number, wet: boolean, w: Partial<Weather> = {}) {
  return dress(look, { locale: 'generic', minute: 720, ...w, wet }).style
}

/** Walkers nearer the camera than these use the close and the middle level of detail; the rest the far one. */
export const lodRange = [7, 26] as const
/** At most this many walkers inside lodRange[0] get the close level in one frame; the rest take the middle one. */
export const closeCap = 6
/** Level of detail for a walker at distance d from the camera. */
export const lodOf = (d: number) => (d < lodRange[0] ? 0 : d < lodRange[1] ? 1 : 2)

export class People {
  /** Close, middle and far levels of detail. */
  readonly meshes: T.InstancedMesh[]
  readonly mesh: T.InstancedMesh
  readonly far: T.InstancedMesh
  readonly group = new T.Group()
  readonly locale: Locale
  private m = new T.Matrix4()
  private q = new T.Quaternion()
  private v = new T.Vector3()
  private s = new T.Vector3()
  private c = new T.Color()
  private up = new T.Vector3(0, 1, 0)
  private amp: Float32Array
  private looks: (Look | null)[]
  private keys: Float64Array
  constructor(
    readonly crowd: Crowd,
    readonly ground: Ground,
    u: LifeUniforms,
  ) {
    this.locale = localeAt(ground.world?.pack.center)
    this.meshes = [0, 1, 2].map((lod) => {
      const mesh = crowdMesh(u, crowd.cap, lod)
      mesh.name = 'street-life:pedestrians' + (lod ? ':' + ['', 'mid', 'far'][lod] : '')
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      // far walkers' shadows are a few pixels; not worth a shadow pass
      mesh.castShadow = lod < 2
      return mesh
    })
    this.mesh = this.meshes[0]
    this.far = this.meshes[2]
    this.amp = new Float32Array(crowd.cap)
    this.looks = new Array(crowd.cap).fill(null)
    this.keys = new Float64Array(crowd.cap).fill(-1)
    this.group.add(...this.meshes)
    this.group.name = 'street-life:people'
  }

  update(dt: number, reduced: boolean, camera?: T.Vector3) {
    const c = this.crowd,
      g = this.ground
    const sets = this.meshes.map((mesh) => ({
      mesh,
      gait: mesh.geometry.getAttribute('gait').array as Float32Array,
      bottom: mesh.geometry.getAttribute('bottom').array as Float32Array,
      tone: mesh.geometry.getAttribute('tone').array as Float32Array,
      style: mesh.geometry.getAttribute('style').array as Float32Array,
      dress: mesh.geometry.getAttribute('dress').array as Float32Array,
      build: mesh.geometry.getAttribute('build').array as Float32Array,
      n: 0,
    }))
    // dress for the half hour, the rain and the day; people already met keep their clothes until that changes
    const weather: Weather = { locale: this.locale, minute: c.minute, wet: c.wet, weekend: c.weekend }
    const key = Math.floor(c.minute / 30) * 4 + (c.wet ? 2 : 0) + (c.weekend ? 1 : 0)
    // walkers well behind the camera are not drawn
    const fx = c.focus.x - (camera?.x ?? 0),
      fz = c.focus.z - (camera?.z ?? 0)
    const fl = Math.hypot(fx, fz) || 1
    for (let i = 0; i < c.cap; i++) {
      if (!c.alive[i]) continue
      const look = c.look[i]
      const lk = look * 64 + key
      let L = this.looks[i]
      if (!L || this.keys[i] !== lk) {
        L = this.looks[i] = dress(look, weather)
        this.keys[i] = lk
      }
      const moving = c.mode[i] === Mode.Walk || c.mode[i] === Mode.Turn
      // ease into and out of the stride so stopping does not snap
      this.amp[i] += ((moving && !reduced ? 1 : 0) - this.amp[i]) * Math.min(1, dt * 4)
      const x = c.x[i],
        z = c.z[i]
      let lod = 2
      if (camera) {
        const dx = x - camera.x,
          dz = z - camera.z
        const d = Math.hypot(dx, dz)
        if (d > 8 && (dx * fx + dz * fz) / (d * fl) < -0.25) continue
        lod = lodOf(d)
        if (lod === 0 && sets[0].n >= closeCap) lod = 1
      }
      const set = sets[lod]
      const k = set.n++
      const y = g.height(x, z) + 0.06 + c.lift[i]
      this.q.setFromAxisAngle(this.up, c.heading[i])
      this.m.compose(this.v.set(x, y, z), this.q, this.s.set(1, 1, 1))
      set.mesh.setMatrixAt(k, this.m)
      set.mesh.setColorAt(k, this.c.setHex(L.top))
      const pose = L.umbrella && c.wet ? Pose.umbrella : L.carry === 'phone' ? Pose.phone : L.carry === 'coffee' ? Pose.coffee : Pose.walk
      set.gait[k * 4] = c.phase[i]
      set.gait[k * 4 + 1] = this.amp[i]
      set.gait[k * 4 + 2] = pose
      set.gait[k * 4 + 3] = L.body.scale
      this.c.setHex(L.bottom)
      set.bottom[k * 3] = this.c.r
      set.bottom[k * 3 + 1] = this.c.g
      set.bottom[k * 3 + 2] = this.c.b
      set.tone[k * 2] = L.skin
      set.tone[k * 2 + 1] = L.hair
      set.style[k] = L.style
      set.dress[k * 4] = L.coat
      set.dress[k * 4 + 1] = L.inner
      set.dress[k * 4 + 2] = L.accessory
      set.dress[k * 4 + 3] = L.dress
      set.build[k * 4] = L.body.fem
      set.build[k * 4 + 1] = L.body.mass
      set.build[k * 4 + 2] = L.body.age
      set.build[k * 4 + 3] = L.build
    }
    for (const set of sets) {
      const mesh = set.mesh
      mesh.count = set.n
      const flush = (a: T.BufferAttribute) => {
        a.clearUpdateRanges()
        a.addUpdateRange(0, set.n * a.itemSize)
        a.needsUpdate = true
      }
      flush(mesh.instanceMatrix)
      if (mesh.instanceColor) flush(mesh.instanceColor)
      for (const name of ['gait', 'bottom', 'tone', 'style', 'dress', 'build']) flush(mesh.geometry.getAttribute(name) as T.BufferAttribute)
    }
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
      ;(mesh.material as T.Material).dispose()
      ;(mesh.customDepthMaterial as T.Material | undefined)?.dispose()
    }
  }
}
