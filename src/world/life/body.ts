import * as T from 'three'
import { Kit, place, type Finish, type Z2 } from './kit'
import { Lamp } from './rig'

/** Lofted vehicle bodies. A body is one closed surface: rows run nose to tail along the side profile (underside,
 * rocker, door, shoulder, belt, glass, rail, roof), sections across them are quadratic B-splines through key points,
 * and both ends close on themselves by a superellipse in plan, so bumpers wrap round their corners instead of
 * ending in a flat cap. Each row has its own set-back at the ends, which rakes the face (chin tucked under, bumper
 * proud, hood edge set back). Profile lines along the length are polylines with rounded corners, so the hood,
 * windshield, roof and backlight flow into each other. Normals come from the parametric surface itself (finite
 * differences of the surface function, not of the mesh), so shading is smooth at any tessellation; deliberate
 * creases (shoulder line, belt, glass edges, hood shut line) are rows where the surface is split, with a softness.
 * Wheel arches are cut from the side rows, with a rolled lip and a liner. Lamps, grilles, plates, handles and seams
 * are decals projected onto the built surface (Proj), so they sit on it wherever it curves. */

export interface BodySpec {
  name: string
  length: number
  width: number
  /** Wheel radius and axle positions (z). A body without road wheels (a tram section) puts them beyond its ends. */
  r: number
  front: number
  rear: number
  /** Underbody height; rocker bottom. */
  clear: number
  sill: number
  /** Front and rear: bumper bottom and the top of the face (hood or deck edge). */
  nose: Z2
  tail: Z2
  /** Windshield base z and the belt (fender top) height there. */
  cowl: number
  cowlY: number
  /** Windshield top z, roof rail height, roof crown over the rail, roof rear z. */
  top: number
  roof: number
  crown: number
  roofEnd: number
  /** Backlight base z and the deck height there; belt height at the rear of the cabin (default deck). */
  back: number
  deck: number
  beltRear?: number
  /** Greenhouse inset at the roof (tumblehome) and at the belt. */
  tumble: number
  tuck: number
  /** Plan-view length of the end rounding at the front and the rear. */
  cornerF: number
  cornerR: number
  pillarB: number
  pillarC?: number
  /** Extra pillars (buses, trams). */
  pillars?: number[]
  /** Rear end of the side glass. */
  glassEnd: number
  windows: 'all' | 'cab'
  cladding?: boolean
  rails?: boolean
  sign?: boolean
  /** Open load bed floor height (bed from `back` to the tail). */
  bed?: number
  /** Wheel tread width. */
  tread: number
  /** Hood crown. */
  hood?: number
  /** Front face: 'car' grille and lamps, 'van' a short hood and a tall face, 'bus' a full-height windscreen. */
  face?: 'car' | 'bus' | 'van'
  /** Rear face 'cab': the far cab of a bidirectional tram (windscreen, unlit headlamps, lit tail lamps). */
  rearFace?: 'cab'
  /** Set-back of the hood edge (front) and of the deck edge (rear) behind the bumper face. */
  sweep?: Z2
  /** Ends that are joints (articulated sections): flat, no lamps, plates or displays there. */
  joints?: [boolean, boolean]
  /** Superellipse exponent of the plan at the front and rear: 2 round … 8 boxy. */
  planN?: Z2
  /** Shoulder crease depth below the belt as a share of the door height. */
  shoulder?: number
  /** Painted roof cap above the windshield (z length), for tall cabs. */
  header?: number
  /** Headlamp shape. */
  lamps?: 'slim' | 'round' | 'square'
  /** How far a cab's windscreen leans back from its base to the roof (face 'bus'). */
  rake?: number
}

export type Mode = 'near' | 'mid' | 'far'

/** Extra lamp channel: daytime running light, read by the fleet's own material (`run` per instance). The shared
 * vehicleMaterial maps it to signal.w, which the traveler never sets, so it stays dark there. */
export const Drl = 12

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** A function of z through knots [z, y, blend]: straight between knots, each corner replaced by a quadratic Bézier
 * that starts `blend` metres before the knot and ends `blend` after it. Evaluated exactly, so it is C1. */
export class Curve {
  private segs: { z0: number; z1: number; a: Z2; k: Z2 | null; b: Z2 }[] = []
  constructor(knots: [number, number, number?][]) {
    const k = knots.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).sort((a, b) => a[0] - b[0])
    const pts: Z2[] = []
    for (const p of k) if (!pts.length || p[0] > pts[pts.length - 1][0] + 1e-6) pts.push([p[0], p[1]])
    const blend = k.filter((p, i) => i === 0 || p[0] > k[i - 1][0] + 1e-6).map((p) => p[2] ?? 0)
    if (pts.length === 1) pts.push([pts[0][0] + 1, pts[0][1]])
    let prev: Z2 = pts[0]
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i]
      const b = i < pts.length - 1 ? blend[i] : 0
      if (b > 0) {
        const n = pts[i + 1]
        const da = Math.min(b, (p[0] - prev[0]) * 0.5, (p[0] - pts[i - 1][0]) * 0.5),
          db = Math.min(b, (n[0] - p[0]) * 0.5)
        const A: Z2 = [p[0] - da, p[1] + ((pts[i - 1][1] - p[1]) * da) / (p[0] - pts[i - 1][0])]
        const B: Z2 = [p[0] + db, p[1] + ((n[1] - p[1]) * db) / (n[0] - p[0])]
        if (A[0] > prev[0] + 1e-7) this.segs.push({ z0: prev[0], z1: A[0], a: prev, k: null, b: A })
        this.segs.push({ z0: A[0], z1: B[0], a: A, k: p, b: B })
        prev = B
      } else {
        this.segs.push({ z0: prev[0], z1: p[0], a: prev, k: null, b: p })
        prev = p
      }
    }
  }
  at(z: number) {
    const s = this.segs
    if (z <= s[0].z0) return s[0].a[1]
    if (z >= s[s.length - 1].z1) return s[s.length - 1].b[1]
    let lo = 0,
      hi = s.length - 1
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (s[m].z1 < z) lo = m + 1
      else hi = m
    }
    const g = s[lo]
    if (!g.k) return g.a[1] + ((g.b[1] - g.a[1]) * (z - g.z0)) / (g.z1 - g.z0 || 1)
    // (1−t)²a + 2t(1−t)k + t²b = z
    const qa = g.a[0] - 2 * g.k[0] + g.b[0],
      qb = 2 * (g.k[0] - g.a[0]),
      qc = g.a[0] - z
    let t: number
    if (Math.abs(qa) < 1e-9) t = -qc / qb
    else {
      const disc = Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))
      t = (-qb + disc) / (2 * qa)
      if (t < -1e-6 || t > 1 + 1e-6) t = (-qb - disc) / (2 * qa)
    }
    t = clamp(t, 0, 1)
    return (1 - t) ** 2 * g.a[1] + 2 * t * (1 - t) * g.k[1] + t * t * g.b[1]
  }
}

/** Longitudinal profile of a body: lines along its length and the per-key set-backs at its ends. */
export interface Profile {
  s: BodySpec
  hf: number
  hr: number
  /** Where the plan starts to round off at the front and the rear. */
  z0f: number
  z0r: number
  nF: number
  nR: number
  belt: Curve
  bot: Curve
  floor: Curve
  cabin: Curve
  g: Curve
  /** Front and rear set-back of each key behind the bumper face. */
  sf: Float64Array
  sr: Float64Array
  /** Full-height greenhouse (bus, tram): no hood or deck. */
  box: boolean
}

/** Profile of a spec. */
export function profile(s: BodySpec): Profile {
  const hl = s.length / 2
  const hf = hl,
    hr = hl
  const box = s.face === 'bus'
  const z0f = hf - s.cornerF,
    z0r = -hr + s.cornerR
  const R = s.r + 0.07
  const wheels = Math.abs(s.front) < hl && Math.abs(s.rear) < hl
  const rearBelt = s.beltRear ?? s.deck
  const belt = new Curve(
    box
      ? [
          [-hr, s.tail[1]],
          [-hr + 0.6, rearBelt, 0.3],
          [hf - 0.6, s.cowlY, 0.3],
          [hf, s.nose[1]],
        ]
      : [
          [-hr, s.tail[1]],
          [lerp(-hr, s.back, 0.4), lerp(s.tail[1], rearBelt, 0.8), 0.2],
          [s.back, rearBelt, 0.3],
          [s.cowl, s.cowlY, 0.4],
          [lerp(s.cowl, hf, 0.6), lerp(s.cowlY, s.nose[1], 0.42), 0.3],
          [hf, s.nose[1]],
        ],
  )
  const bot = new Curve(
    wheels
      ? [
          [-hr, s.tail[0]],
          [Math.max(-hr + 0.15, s.rear - R - 0.12), s.sill, 0.3],
          [Math.min(hf - 0.15, s.front + R + 0.12), s.sill, 0.3],
          [hf, s.nose[0]],
        ]
      : [
          [-hr, s.tail[0]],
          [-hr + Math.max(0.15, s.cornerR), s.sill, 0.1],
          [hf - Math.max(0.15, s.cornerF), s.sill, 0.1],
          [hf, s.nose[0]],
        ],
  )
  const floor = new Curve(
    wheels
      ? [
          [-hr, s.tail[0] - 0.03],
          [Math.max(-hr + 0.3, s.rear - 0.3), s.clear, 0.3],
          [Math.min(hf - 0.3, s.front + 0.3), s.clear, 0.3],
          [hf, s.nose[0] - 0.03],
        ]
      : [
          [-hr, s.clear],
          [hf, s.clear],
        ],
  )
  const hc = s.hood ?? 0.035
  const cabin = new Curve(
    box
      ? [
          [-hr, s.roof + s.crown],
          [hf, s.roof + s.crown],
        ]
      : [
          [s.back, belt.at(s.back) + 0.02],
          [s.roofEnd, s.roof + s.crown * 0.86, 0.32],
          [s.top, s.roof + s.crown, 0.16],
          [s.cowl, belt.at(s.cowl) + hc],
        ],
  )
  const g = new Curve(
    box
      ? [
          [-hr, 1],
          [hf, 1],
        ]
      : [
          [s.back, 0],
          [s.roofEnd, 1, 0.1],
          [s.top, 1, 0.1],
          [s.cowl, 0],
        ],
  )
  const swF = s.sweep?.[0] ?? (s.face === 'van' ? 0.08 : 0.13),
    swR = s.sweep?.[1] ?? 0.05
  const face = s.face ?? 'car'
  const jf = s.joints?.[0],
    jr = s.joints?.[1]
  // set-back of keys K0…K11 behind the end face (K11 mirrors K9)
  const rk = s.rake ?? 0
  const cab = [0.1, 0.07, 0.03, 0.008, 0, 0.004, 0.008, 0.07 + rk, 0.1 + rk, 0.13 + rk, 0.14 + rk, 0.13 + rk]
  const sf = Float64Array.from(
    jf
      ? new Array<number>(12).fill(0)
      : face === 'bus'
        ? cab
        : face === 'van'
          ? [0.22, 0.15, 0.07, 0.02, 0, 0.02, 0.05, swF, swF + 0.01, swF + 0.02, swF + 0.02, swF + 0.02]
          : [0.3, 0.2, 0.1, 0.03, 0, 0.025, 0.07, swF, swF + 0.01, swF + 0.02, swF + 0.02, swF + 0.02],
  )
  const sr = Float64Array.from(
    jr
      ? new Array<number>(12).fill(0)
      : s.rearFace === 'cab'
        ? cab
        : face !== 'car'
          ? [0.15, 0.1, 0.05, 0.01, 0, 0.005, 0.01, swR, swR + 0.03, swR + 0.06, swR + 0.07, swR + 0.06]
          : [0.25, 0.16, 0.07, 0.02, 0, 0.015, 0.04, swR, swR + 0.01, swR + 0.02, swR + 0.02, swR + 0.02],
  )
  // cap lengths must leave room for the set-backs
  for (const a of [sf, sr]) for (let k = 0; k < 12; k++) a[k] = Math.min(a[k], (a === sf ? s.cornerF : s.cornerR) * 0.8)
  return {
    s,
    hf,
    hr,
    z0f,
    z0r,
    nF: s.planN?.[0] ?? (face === 'car' ? 2.6 : face === 'van' ? 3.4 : 4),
    nR: s.planN?.[1] ?? (face === 'car' ? 2.8 : 5),
    belt,
    bot,
    floor,
    cabin,
    g,
    sf,
    sr,
    box,
  }
}

/** Centre-line height of the upper surface: hood, windshield, roof, backlight, deck. */
function topAt(P: Profile, z: number, belt: number) {
  const s = P.s
  if (P.box) return P.cabin.at(z)
  if (z >= s.cowl) return belt + (s.hood ?? 0.035)
  if (z <= s.back) return belt + 0.02
  return P.cabin.at(z)
}

/** Greenhouse factor at z: 0 over the hood and deck, 1 under the roof. */
export function greenhouse(P: Profile, z: number) {
  return P.box ? 1 : clamp(P.g.at(z), 0, 1)
}

const NK = 12
/** Section keys at z (right half, before the plan rounding): K0 underside centre, K1 underside edge, K2 rocker,
 * K3 lower door, K4 widest point, K5 shoulder crease, K6 belt (window base or fender top), K7 glass top (pillar's
 * outer edge, hood shut line), K8 rail (pillar's inner edge), K9 roof or hood shoulder, K10 centre, K11 = K9 mirrored. */
function keysAt(P: Profile, z: number, X: Float64Array, Y: Float64Array) {
  const s = P.s
  const hw = s.width / 2
  const belt = P.belt.at(z)
  const bot = Math.min(P.bot.at(z), belt - 0.06)
  const floor = Math.min(P.floor.at(z), bot - 0.02)
  const g = greenhouse(P, z)
  const H = belt - bot
  const sh = Math.min(0.11, (s.shoulder ?? 0.13) * H)
  const top = topAt(P, z, belt)
  X[0] = 0
  Y[0] = floor
  X[1] = hw - 0.16
  Y[1] = floor + 0.008
  X[2] = hw - 0.05
  Y[2] = bot
  X[3] = hw - 0.012
  Y[3] = bot + 0.22 * H
  X[4] = hw
  Y[4] = bot + 0.56 * H
  X[5] = hw - 0.005
  Y[5] = belt - sh
  X[6] = hw - s.tuck
  Y[6] = belt
  const yg = belt + (s.roof - belt) * g
  X[7] = hw - s.tuck - lerp(0.045, s.tumble, g)
  Y[7] = lerp(belt + 0.008, yg, g)
  // the windshield's pillars are wider than the rail over the side glass
  const w = P.box ? 0 : smooth(s.top - 0.04, s.top + 0.1, z) * (1 - smooth(s.cowl - 0.06, s.cowl, z))
  X[8] = X[7] - (0.026 + 0.05 * w) * g - 0.006 * (1 - g)
  Y[8] = Y[7] + (0.028 + 0.012 * w) * g + 0.004
  const t = Math.max(top, Y[8] + 0.004)
  X[9] = X[8] * 0.62
  Y[9] = t - (t - Y[8]) * 0.14
  X[10] = 0
  Y[10] = t
  X[11] = -X[9]
  Y[11] = Y[9]
}

/** One span of a section: a quadratic Bézier from S through control C to E (or a line from S to E when C < 0), each
 * end a weighted sum of keys; `t1` < 1 for the half span that ends on the centre line. */
interface Span {
  S: [number, number][]
  C: number
  E: [number, number][]
  t1: number
}
interface RowDef {
  sp: Span
  t: number
  group: number
}
function spanVal(A: Float64Array, sp: Span, t: number) {
  let a = 0,
    e = 0
  for (const [k, w] of sp.S) a += A[k] * w
  for (const [k, w] of sp.E) e += A[k] * w
  if (sp.C < 0) return a + (e - a) * t
  return (1 - t) ** 2 * a + 2 * t * (1 - t) * A[sp.C] + t * t * e
}
/** Quadratic B-spline spans through keys; the first and last keys are interpolated (creases or ends), the ones
 * between are control points. `centre`: the last key lies on the centre line and the curve continues into its mirror. */
function spansOf(keys: number[], centre: boolean): Span[] {
  const m = keys.length - 1
  if (m === 1) return [{ S: [[keys[0], 1]], C: -1, E: [[keys[1], 1]], t1: 1 }]
  const out: Span[] = []
  const last = centre ? m : m - 1
  for (let j = 1; j <= last; j++) {
    const S: [number, number][] = j === 1 ? [[keys[0], 1]] : [[keys[j - 1], 0.5], [keys[j], 0.5]]
    let E: [number, number][],
      t1 = 1
    if (centre && j === m) {
      E = [[keys[m], 0.5], [11, 0.5]]
      t1 = 0.5
    } else E = j === m - 1 && !centre ? [[keys[m], 1]] : [[keys[j], 0.5], [keys[j + 1], 0.5]]
    out.push({ S, C: keys[j], E, t1 })
  }
  return out
}
/** Groups of the section: A lower body (K0…K5), B shoulder (K5…K6), C side glass or fender top (K6…K7), D1 rail or
 * pillar (K7…K8), D2 roof, windshield, hood or deck (K8…centre). */
export const Group = { lower: 0, shoulder: 1, glass: 2, rail: 3, roof: 4 } as const
const groupKeys: [number[], boolean][] = [
  [[0, 1, 2, 3, 4, 5], false],
  [[5, 6], false],
  [[6, 7], false],
  [[7, 8], false],
  [[8, 9, 10], true],
]
function rowDefs(mode: Mode): RowDef[] {
  const n: number[][] =
    mode === 'near'
      ? [[1, 2, 1, 2], [1], [1], [1], [2, 2]]
      : mode === 'mid'
        ? [[1, 1, 1, 1], [1], [1], [1], [1, 2]]
        : [[1, 1, 1, 1], [1], [1], [1], [1, 1]]
  const rows: RowDef[] = []
  groupKeys.forEach(([keys, centre], g) => {
    let spans = spansOf(keys, centre)
    let counts = n[g]
    if (mode === 'far' && g === 0) {
      // coarse lower body: underside edge, rocker and shoulder only
      spans = spansOf([0, 2, 5], false)
      counts = [1, 1]
    }
    rows.push({ sp: spans[0], t: 0, group: g })
    spans.forEach((sp, j) => {
      const c = counts[Math.min(j, counts.length - 1)]
      for (let k = 1; k <= c; k++) rows.push({ sp, t: (sp.t1 * k) / c, group: g })
    })
  })
  return rows
}

export interface Station {
  /** 0 mid body (v = z), +1 front end, −1 rear end (v = superellipse angle, π/2 at the tip). */
  kind: number
  v: number
}

/** Window openings in the side glass band. */
export function sideGlass(s: BodySpec, z: number) {
  if (s.face !== 'bus' && z >= s.cowl - 0.012) return false
  if (s.windows === 'cab') return z > s.pillarB + 0.055 && z < s.cowl - 0.012
  if (z <= s.glassEnd) return false
  if (Math.abs(z - s.pillarB) < 0.055) return false
  if (s.pillarC !== undefined && Math.abs(z - s.pillarC) < 0.06) return false
  for (const p of s.pillars ?? []) if (Math.abs(z - p) < 0.05) return false
  return true
}

/** Door shut lines (z) on the side: front door, B pillar, rear door. */
export function seams(s: BodySpec): number[] {
  if (s.face === 'bus') return []
  const R = s.r + 0.07
  const out = [Math.min(s.cowl - 0.02, s.front - R - 0.04)]
  if (s.windows === 'all' && s.bed === undefined) out.push(s.pillarB + 0.045, s.pillarB - 0.045, s.rear + R + 0.06)
  else out.push(s.pillarB + 0.04)
  if (s.face === 'van') out.push(s.pillarB - 1.45)
  return out.filter((z) => z < s.length / 2 - s.cornerF && z > -s.length / 2 + s.cornerR)
}

/** Stations along the body: the rear end, the mid body (a knot at every profile break, window edge, seam and round
 * each arch, gaps filled to `step`), the front end. */
export function stationList(s: BodySpec, mode: Mode): Station[] {
  const P = profile(s)
  const ne = mode === 'near' ? 6 : mode === 'mid' ? 3 : 1
  const out: Station[] = []
  for (let i = 0; i < ne; i++) out.push({ kind: -1, v: (Math.PI / 2) * (1 - i / ne) })
  const knots = [P.z0r, P.z0f]
  if (mode !== 'far' || !P.box) knots.push(s.cowl, s.top, s.roofEnd, s.back)
  if (mode === 'near') {
    knots.push(s.glassEnd, s.pillarB - 0.055, s.pillarB + 0.055)
    if (s.pillarC !== undefined) knots.push(s.pillarC - 0.06, s.pillarC + 0.06)
    for (const p of s.pillars ?? []) knots.push(p - 0.05, p + 0.05)
  }
  if (mode !== 'far') {
    const R = s.r + 0.07
    const na = mode === 'near' ? 7 : 3
    for (const a of [s.front, s.rear]) {
      if (Math.abs(a) > s.length / 2) continue
      for (let k = 0; k <= na; k++) knots.push(a + R * Math.cos((Math.PI * k) / na))
      knots.push(a + R + 0.04, a - R - 0.04)
    }
    if (mode === 'near') knots.push(...seams(s))
    if (s.bed !== undefined) knots.push(s.back - 0.02)
  }
  const sorted = knots.filter((z) => z >= P.z0r - 1e-9 && z <= P.z0f + 1e-9).sort((a, b) => a - b)
  const zs: number[] = []
  for (const z of sorted) if (!zs.length || z - zs[zs.length - 1] > 0.012) zs.push(z)
  if (zs[zs.length - 1] < P.z0f - 1e-9) zs[zs.length - 1] = P.z0f
  const step = mode === 'near' ? (s.length > 8 ? 0.4 : 0.24) : mode === 'mid' ? (s.length > 8 ? 1.2 : 0.6) : Infinity
  const fine = [zs[0]]
  for (let i = 1; i < zs.length; i++) {
    const span = zs[i] - zs[i - 1]
    const k = Number.isFinite(step) ? Math.ceil(span / step - 1e-6) : 1
    for (let j = 1; j <= k; j++) fine.push(zs[i - 1] + (span * j) / k)
  }
  for (const z of fine) out.push({ kind: 0, v: z })
  for (let i = 1; i <= ne; i++) out.push({ kind: 1, v: (Math.PI / 2) * (i / ne) })
  return out
}

const KX = new Float64Array(NK),
  KY = new Float64Array(NK)
/** Surface point of row `r` at station (kind, v): right half, x ≥ 0. */
function pointAt(P: Profile, kind: number, v: number, sp: Span, t: number, out: number[]) {
  let z: number,
    p = 1
  if (kind === 0) z = v
  else {
    const n = kind > 0 ? P.nF : P.nR
    const sn = Math.pow(clamp(Math.sin(v), 0, 1), 2 / n)
    p = v >= Math.PI / 2 - 1e-9 ? 0 : Math.pow(clamp(Math.cos(v), 0, 1), 2 / n)
    const sb = spanVal(kind > 0 ? P.sf : P.sr, sp, t)
    z = kind > 0 ? P.z0f + Math.max(0.005, P.hf - sb - P.z0f) * sn : P.z0r - Math.max(0.005, P.z0r + P.hr - sb) * sn
  }
  keysAt(P, z, KX, KY)
  out[0] = spanVal(KX, sp, t) * p
  out[1] = spanVal(KY, sp, t)
  out[2] = z
  return out
}

/** The built surface, right half: positions and normals per station × row, for decals and tests. */
export interface Shell {
  P: Profile
  st: Station[]
  rows: RowDef[]
  ns: number
  nr: number
  pos: Float64Array
  nrm: Float64Array
  /** Per vertex: 1 inner foot of a wheel arch, 2 arch edge. */
  flag: Uint8Array
  /** Arch edge per axle: [x, y, z, nx, ny, nz] along it. */
  arches: number[][][]
}

/** Rows of a group, in order. */
export function rowsOf(sh: Shell, group: number) {
  const out: number[] = []
  sh.rows.forEach((r, i) => r.group === group && out.push(i))
  return out
}

export function shell(s: BodySpec, mode: Mode): Shell {
  const P = profile(s)
  const st = stationList(s, mode)
  const rows = rowDefs(mode)
  const ns = st.length,
    nr = rows.length
  const pos = new Float64Array(ns * nr * 3),
    nrm = new Float64Array(ns * nr * 3),
    flag = new Uint8Array(ns * nr)
  const a = [0, 0, 0],
    b = [0, 0, 0],
    c = [0, 0, 0]
  for (let i = 0; i < ns; i++) {
    const { kind, v } = st[i]
    for (let r = 0; r < nr; r++) {
      const { sp, t } = rows[r]
      const o = (i * nr + r) * 3
      pointAt(P, kind, v, sp, t, c)
      pos[o] = c[0]
      pos[o + 1] = c[1]
      pos[o + 2] = c[2]
      // ∂/∂u across the section, ∂/∂v along the body (toward +z), both on the surface function
      const eu = 0.015
      pointAt(P, kind, v, sp, Math.min(sp.t1, t + eu), a)
      pointAt(P, kind, v, sp, Math.max(0, t - eu), b)
      const ux = a[0] - b[0],
        uy = a[1] - b[1],
        uz = a[2] - b[2]
      if (kind === 0) {
        pointAt(P, 0, v + 0.008, sp, t, a)
        pointAt(P, 0, v - 0.008, sp, t, b)
      } else {
        const hi = Math.min(Math.PI / 2, v + 0.006),
          lo = Math.max(0, v - 0.006)
        pointAt(P, kind, kind > 0 ? hi : lo, sp, t, a)
        pointAt(P, kind, kind > 0 ? lo : hi, sp, t, b)
      }
      const vx = a[0] - b[0],
        vy = a[1] - b[1],
        vz = a[2] - b[2]
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx
      if (c[0] < 1e-6) nx = 0
      const l = Math.hypot(nx, ny, nz) || 1
      nrm[o] = nx / l
      nrm[o + 1] = ny / l
      nrm[o + 2] = nz / l
    }
    // creases: the key shared by two groups is two rows; blend their normals by the crease's softness
    const g = greenhouse(P, st[i].kind === 0 ? st[i].v : st[i].kind > 0 ? P.hf : -P.hr)
    const soft = [0.45, lerp(0.35, 0, g), lerp(0.55, 0, g), lerp(0.4, P.box ? 0.5 : 0.35, g)]
    for (let r = 1; r < nr; r++) {
      const ga = rows[r - 1].group,
        gb = rows[r].group
      if (ga === gb) continue
      const k = soft[ga]
      const o0 = (i * nr + r - 1) * 3,
        o1 = (i * nr + r) * 3
      const n0 = [nrm[o0], nrm[o0 + 1], nrm[o0 + 2]],
        n1 = [nrm[o1], nrm[o1 + 1], nrm[o1 + 2]]
      for (const [o, p, q] of [
        [o0, n0, n1],
        [o1, n1, n0],
      ] as const) {
        const x = p[0] + k * q[0],
          y = p[1] + k * q[1],
          z = p[2] + k * q[2]
        const l = Math.hypot(x, y, z) || 1
        nrm[o] = x / l
        nrm[o + 1] = y / l
        nrm[o + 2] = z / l
      }
    }
  }
  // the tips are poles of the parametrisation: on the centre rows there (x = 0 along both directions) the surface
  // function has no normal; take the nearest row's at the same station
  for (const i of [0, ns - 1])
    for (let r = 0; r < nr; r++) {
      const o = (i * nr + r) * 3
      if (Math.hypot(nrm[o], nrm[o + 1], nrm[o + 2]) > 0.5) continue
      for (let d = 1; d < nr; d++) {
        const k = [r - d, r + d].find((q) => q >= 0 && q < nr && rows[q].group === rows[r].group && Math.hypot(nrm[(i * nr + q) * 3], nrm[(i * nr + q) * 3 + 1], nrm[(i * nr + q) * 3 + 2]) > 0.5)
        if (k === undefined) continue
        nrm.copyWithin(o, (i * nr + k) * 3, (i * nr + k) * 3 + 3)
        break
      }
    }
  const sh: Shell = { P, st, rows, ns, nr, pos, nrm, flag, arches: [] }
  cutArches(sh)
  return sh
}

/** Wheel arches: side vertices inside the arch circle move to its edge, underside ones to the well's inner wall. */
function cutArches(sh: Shell) {
  const { P, ns, nr, pos, nrm, flag } = sh
  const s = P.s
  const R = s.r + 0.07
  const xin = s.width / 2 - s.tread - 0.12
  const lower = rowsOf(sh, Group.lower)
  for (const az of [s.front, s.rear]) {
    const edge: number[][] = []
    sh.arches.push(edge)
    if (Math.abs(az) > s.length / 2) continue
    for (let i = 0; i < ns; i++) {
      const o = (r: number) => (i * nr + r) * 3
      const d = (r: number) => Math.hypot(pos[o(r) + 1] - s.r, pos[o(r) + 2] - az)
      const inside = (r: number) => pos[o(r)] > xin - 1e-6 && d(r) < R
      let hi = -1
      for (let k = lower.length - 1; k >= 0; k--)
        if (inside(lower[k])) {
          hi = k
          break
        }
      if (hi < 0) continue
      let lo = hi
      while (lo > 0 && inside(lower[lo - 1])) lo--
      // crossing on the way up: where the distance to the axle reaches R
      const rh = lower[hi]
      const up = hi + 1 < lower.length ? lower[hi + 1] : rh
      let f = 0
      if (up !== rh) {
        const da = d(rh),
          db = d(up)
        f = clamp((R - da) / (db - da || 1), 0, 1)
      }
      const C = [0, 0, 0, 0, 0, 0]
      for (let k = 0; k < 3; k++) {
        C[k] = lerp(pos[o(rh) + k], pos[o(up) + k], f)
        C[k + 3] = lerp(nrm[o(rh) + k], nrm[o(up) + k], f)
      }
      const nl = Math.hypot(C[3], C[4], C[5]) || 1
      for (let k = 3; k < 6; k++) C[k] /= nl
      edge.push([...C, i])
      // the foot of the well: underside at the inner wall
      const rl = lower[lo]
      const below = lo > 0 ? lower[lo - 1] : rl
      const F = [xin, Math.min(pos[o(below) + 1], pos[o(rl) + 1]), pos[o(rl) + 2]]
      for (let k = lo; k <= hi; k++) {
        const r = lower[k]
        const q = o(r)
        const foot = k === lo && hi > lo
        const src = foot ? F : C
        pos[q] = src[0]
        pos[q + 1] = src[1]
        pos[q + 2] = src[2]
        if (!foot) {
          nrm[q] = C[3]
          nrm[q + 1] = C[4]
          nrm[q + 2] = C[5]
        }
        flag[i * nr + r] = foot ? 1 : 2
      }
      if (hi === lo && lo > 0) flag[i * nr + lower[lo - 1]] = 1
    }
  }
}

type Key = 'paint' | 'glass' | 'trim' | 'liner' | 'skip'

/** Finish of the quad between rows r, r+1 and stations i, i+1. */
function finishOf(sh: Shell, i: number, r: number, mode: Mode): Key {
  const { P, nr, pos, flag, st } = sh
  const s = P.s
  const g = sh.rows[r].group
  const q = [(i * nr + r) * 3, (i * nr + r + 1) * 3, ((i + 1) * nr + r + 1) * 3, ((i + 1) * nr + r) * 3]
  if (g === Group.lower && (flag[i * nr + r] === 1 || flag[(i + 1) * nr + r] === 1)) return 'liner'
  let x = 0,
    y = 0,
    z = 0
  for (const o of q) {
    x += pos[o] / 4
    y += pos[o + 1] / 4
    z += pos[o + 2] / 4
  }
  const kind = st[i].kind !== 0 ? st[i].kind : st[i + 1].kind
  const face = s.face ?? 'car'
  if (g === Group.lower) {
    if (y < P.floor.at(z) + 0.04 && x < s.width / 2 - 0.1) return 'liner'
    if (s.cladding && y < P.bot.at(z) + 0.15) return 'trim'
    return 'paint'
  }
  if (g === Group.shoulder) return 'paint'
  const gz = greenhouse(P, z)
  if (g === Group.glass) {
    const cab = (kind > 0 && face === 'bus' && !s.joints?.[0]) || (kind < 0 && s.rearFace === 'cab' && !s.joints?.[1])
    if (cab) return Math.abs(x) < s.width / 2 - 0.22 ? 'glass' : 'trim'
    if (kind !== 0 && P.box) return 'paint'
    if (gz > 0.02) {
      if (sideGlass(s, z)) return 'glass'
      if (s.windows === 'all' && Math.abs(z - s.pillarB) < 0.06) return 'trim'
      if (P.box && z > s.glassEnd) return 'trim'
    }
    return 'paint'
  }
  if (s.bed !== undefined && mode === 'near' && z < s.back - 0.01) return 'skip'
  if (g === Group.rail) {
    if (P.box) return sideGlass(s, z) && kind === 0 ? 'trim' : 'paint'
    return 'paint'
  }
  if (!P.box && gz > 0.02) {
    if (z > s.top + (s.header ?? 0) + 0.004 && z < s.cowl - 0.004) return 'glass'
    if (s.windows === 'all' && z < s.roofEnd - 0.004 && z > s.back + 0.004) return 'glass'
  }
  return 'paint'
}

export const liner: Finish = { color: 0x0b0c0d, paint: -3 }
export const trimF: Finish = { color: 0x111214, paint: -1 }
export const glassF: Finish = { color: 0x0c1216, paint: -1 }
export const paintF: Finish = { paint: 1 }
export const chrome: Finish = { color: 0xc9ccd0, paint: -2 }
const finishes: Record<Exclude<Key, 'skip'>, Finish> = { paint: paintF, glass: glassF, trim: trimF, liner }

/** Triangles of the shell by finish, both halves (degenerate ones dropped). `all`: keep the quads a mode leaves open
 * (a pickup's bed at close range), under 'skip'. */
export function skinTriangles(sh: Shell, mode: Mode, all = false) {
  const { ns, nr, pos, nrm, rows } = sh
  const buckets = new Map<Key, { p: number[]; n: number[] }>()
  const put = (k: Key) => {
    let b = buckets.get(k)
    if (!b) buckets.set(k, (b = { p: [], n: [] }))
    return b
  }
  for (let i = 0; i < ns - 1; i++)
    for (let r = 0; r < nr - 1; r++) {
      if (rows[r].group !== rows[r + 1].group) continue
      const key = finishOf(sh, i, r, mode)
      if (key === 'skip' && !all) continue
      const A = (i * nr + r) * 3,
        B = (i * nr + r + 1) * 3,
        C = ((i + 1) * nr + r + 1) * 3,
        D = ((i + 1) * nr + r) * 3
      const b = put(key)
      for (const tri of [
        [A, B, C],
        [A, C, D],
      ]) {
        const [p, q, w] = tri
        const ex = pos[q] - pos[p],
          ey = pos[q + 1] - pos[p + 1],
          ez = pos[q + 2] - pos[p + 2],
          fx = pos[w] - pos[p],
          fy = pos[w + 1] - pos[p + 1],
          fz = pos[w + 2] - pos[p + 2]
        const area = Math.hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx)
        if (area < 1e-9) continue
        // a sliver in the plane of symmetry (where an end closes on the centre line) would be a fin, twice over
        if (Math.abs(pos[p]) < 1e-7 && Math.abs(pos[q]) < 1e-7 && Math.abs(pos[w]) < 1e-7) continue
        for (const side of [1, -1]) {
          const order = side > 0 ? tri : [p, w, q]
          for (const o of order) {
            b.p.push(pos[o] * side, pos[o + 1], pos[o + 2])
            b.n.push(nrm[o] * side, nrm[o + 1], nrm[o + 2])
          }
        }
      }
    }
  return buckets
}
/** Triangles of the shell into `kit` (glass into `glass` when given), both halves. */
function skin(sh: Shell, kit: Kit, glass: Kit | null, mode: Mode) {
  for (const [key, b] of skinTriangles(sh, mode)) {
    if (key === 'skip') continue
    if (key === 'glass' && glass) glass.soup(b.p, b.n, { ...glassF, paint: -1 })
    else kit.soup(b.p, b.n, finishes[key as Exclude<Key, 'skip'>])
  }
}

// ——— decals ———————————————————————————————————————————————————————————————————————————————————————

type V3 = [number, number, number]
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a: readonly number[]): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Projects 2D points (a, b) in a frame onto the shell: rays along −d from far outside, nearest hit wins. Frame
 * origin `o`, outward direction `d`, in-plane axes `u`, `v`. Points with a < 0 in a `sym` frame (u = +x, d·x = 0)
 * are found on the right half and mirrored. */
export class Proj {
  private cells: number[] = []
  private grid = new Map<number, number[]>()
  private cell: number
  private a0: number
  private b0: number
  private A: Float64Array
  private B: Float64Array
  private D: Float64Array
  readonly u: V3
  readonly v: V3
  readonly d: V3
  constructor(
    readonly sh: Shell,
    readonly o: V3,
    d: readonly number[],
    u: readonly number[],
    box: [number, number, number, number],
    readonly sym = false,
  ) {
    this.d = norm(d)
    let uu = norm(u)
    uu = norm([uu[0] - this.d[0] * dot(uu, this.d), uu[1] - this.d[1] * dot(uu, this.d), uu[2] - this.d[2] * dot(uu, this.d)])
    this.u = uu
    // v completes a right-handed frame seen from outside: u × v = d
    let vv: V3 = [this.d[1] * uu[2] - this.d[2] * uu[1], this.d[2] * uu[0] - this.d[0] * uu[2], this.d[0] * uu[1] - this.d[1] * uu[0]]
    // keep b pointing up for frames that look at the body from the side (stamp fixes the winding either way)
    if (vv[1] < 0) vv = [-vv[0], -vv[1], -vv[2]]
    this.v = vv
    const { ns, nr, pos, nrm, rows } = sh
    const n = ns * nr
    this.A = new Float64Array(n)
    this.B = new Float64Array(n)
    this.D = new Float64Array(n)
    for (let k = 0; k < n; k++) {
      const p = [pos[k * 3] - o[0], pos[k * 3 + 1] - o[1], pos[k * 3 + 2] - o[2]]
      this.A[k] = dot(p, this.u)
      this.B[k] = dot(p, this.v)
      this.D[k] = dot(p, this.d)
    }
    const [x0, y0, x1, y1] = box
    const lo = sym ? Math.min(0, x0) : x0
    this.a0 = lo - 0.05
    this.b0 = y0 - 0.05
    this.cell = Math.max(0.02, Math.max(x1 - lo, y1 - y0) / 24)
    for (let i = 0; i < ns - 1; i++)
      for (let r = 0; r < nr - 1; r++) {
        if (rows[r].group !== rows[r + 1].group) continue
        const q = [i * nr + r, i * nr + r + 1, (i + 1) * nr + r + 1, (i + 1) * nr + r]
        let fn = 0
        for (const k of q) fn += nrm[k * 3] * this.d[0] + nrm[k * 3 + 1] * this.d[1] + nrm[k * 3 + 2] * this.d[2]
        if (fn < 0.2) continue
        let amin = Infinity,
          amax = -Infinity,
          bmin = Infinity,
          bmax = -Infinity
        for (const k of q) {
          amin = Math.min(amin, this.A[k])
          amax = Math.max(amax, this.A[k])
          bmin = Math.min(bmin, this.B[k])
          bmax = Math.max(bmax, this.B[k])
        }
        if (amax < this.a0 || amin > x1 + 0.05 || bmax < this.b0 || bmin > y1 + 0.05) continue
        const id = this.cells.length / 4
        this.cells.push(...q)
        const ca0 = Math.floor((amin - this.a0) / this.cell),
          ca1 = Math.floor((amax - this.a0) / this.cell),
          cb0 = Math.floor((bmin - this.b0) / this.cell),
          cb1 = Math.floor((bmax - this.b0) / this.cell)
        for (let ca = Math.max(0, ca0); ca <= Math.min(ca1, 4000); ca++)
          for (let cb = Math.max(0, cb0); cb <= Math.min(cb1, 4000); cb++) {
            const key = ca * 4096 + cb
            let list = this.grid.get(key)
            if (!list) this.grid.set(key, (list = []))
            list.push(id)
          }
      }
  }
  /** Surface point and normal under (a, b), pushed out by `out` along the normal; null when nothing is there. */
  hit(a: number, b: number, out = 0): number[] | null {
    let flip = false
    if (this.sym && a < 0) {
      a = -a
      flip = true
    }
    const key = Math.floor((a - this.a0) / this.cell) * 4096 + Math.floor((b - this.b0) / this.cell)
    const list = this.grid.get(key)
    if (!list) return null
    const { pos, nrm } = this.sh
    let best = -Infinity
    let res: number[] | null = null
    for (const id of list) {
      const q = this.cells.slice(id * 4, id * 4 + 4)
      for (const [i0, i1, i2] of [
        [q[0], q[1], q[2]],
        [q[0], q[2], q[3]],
      ]) {
        const ax = this.A[i0],
          ay = this.B[i0]
        const e1x = this.A[i1] - ax,
          e1y = this.B[i1] - ay,
          e2x = this.A[i2] - ax,
          e2y = this.B[i2] - ay
        const det = e1x * e2y - e1y * e2x
        if (Math.abs(det) < 1e-12) continue
        const px = a - ax,
          py = b - ay
        const w1 = (px * e2y - py * e2x) / det,
          w2 = (e1x * py - e1y * px) / det
        const w0 = 1 - w1 - w2
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue
        const depth = w0 * this.D[i0] + w1 * this.D[i1] + w2 * this.D[i2]
        if (depth <= best) continue
        best = depth
        const p = [0, 0, 0],
          n = [0, 0, 0]
        for (let k = 0; k < 3; k++) {
          p[k] = w0 * pos[i0 * 3 + k] + w1 * pos[i1 * 3 + k] + w2 * pos[i2 * 3 + k]
          n[k] = w0 * nrm[i0 * 3 + k] + w1 * nrm[i1 * 3 + k] + w2 * nrm[i2 * 3 + k]
        }
        const nn = norm(n)
        res = [p[0] + nn[0] * out, p[1] + nn[1] * out, p[2] + nn[2] * out, nn[0], nn[1], nn[2]]
      }
    }
    if (res && flip) {
      res[0] = -res[0]
      res[3] = -res[3]
    }
    return res
  }
}

/** A 2D mesh (points, triangle indices) to stamp onto a surface. */
interface Mesh2 {
  pts: Z2[]
  tris: number[]
}
/** Rounded rectangle outline centred on (a, b). */
export function rrect(a: number, b: number, w: number, h: number, rr: number, seg = 3): Z2[] {
  const out: Z2[] = []
  rr = Math.min(rr, w / 2, h / 2)
  const cs: [number, number, number][] = [
    [a + w / 2 - rr, b - h / 2 + rr, -Math.PI / 2],
    [a + w / 2 - rr, b + h / 2 - rr, 0],
    [a - w / 2 + rr, b + h / 2 - rr, Math.PI / 2],
    [a - w / 2 + rr, b - h / 2 + rr, Math.PI],
  ]
  for (const [cx, cy, a0] of cs)
    for (let k = 0; k <= seg; k++) {
      const t = a0 + ((Math.PI / 2) * k) / seg
      out.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr])
    }
  return out
}
/** Polygon with its corners rounded by `rr` (each corner a quadratic arc). */
export function rounded(poly: Z2[], rr: number, seg = 3): Z2[] {
  const out: Z2[] = []
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const p = poly[i],
      a = poly[(i + n - 1) % n],
      b = poly[(i + 1) % n]
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]),
      lb = Math.hypot(b[0] - p[0], b[1] - p[1])
    const ra = Math.min(rr, la * 0.45),
      rb = Math.min(rr, lb * 0.45)
    const A: Z2 = [p[0] + ((a[0] - p[0]) * ra) / la, p[1] + ((a[1] - p[1]) * ra) / la]
    const B: Z2 = [p[0] + ((b[0] - p[0]) * rb) / lb, p[1] + ((b[1] - p[1]) * rb) / lb]
    for (let k = 0; k <= seg; k++) {
      const t = k / seg
      out.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * p[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * p[1] + t * t * B[1]])
    }
  }
  return out
}
/** Outline grown (or shrunk) about its centroid. */
export function grow(poly: Z2[], d: number): Z2[] {
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0])
  return poly.map(([x, y]) => {
    const l = Math.hypot(x - c[0], y - c[1]) || 1
    return [x + ((x - c[0]) / l) * d, y + ((y - c[1]) / l) * d] as Z2
  })
}
/** A star-shaped outline as concentric rings about its centroid (edges split to `edge` metres). */
export function disc(outline: Z2[], rings = 3, edge = 0.05): Mesh2 {
  const ring: Z2[] = []
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i],
      q = outline[(i + 1) % outline.length]
    const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / edge))
    for (let j = 0; j < k; j++) ring.push([lerp(p[0], q[0], j / k), lerp(p[1], q[1], j / k)])
  }
  const c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0])
  const pts: Z2[] = [[c[0], c[1]]]
  const n = ring.length
  for (let k = 1; k <= rings; k++) for (const p of ring) pts.push([lerp(c[0], p[0], k / rings), lerp(c[1], p[1], k / rings)])
  const tris: number[] = []
  for (let j = 0; j < n; j++) tris.push(0, 1 + j, 1 + ((j + 1) % n))
  for (let k = 1; k < rings; k++)
    for (let j = 0; j < n; j++) {
      const a = 1 + (k - 1) * n + j,
        b = 1 + (k - 1) * n + ((j + 1) % n),
        c2 = 1 + k * n + j,
        d = 1 + k * n + ((j + 1) % n)
      tris.push(a, c2, d, a, d, b)
    }
  return { pts, tris }
}
/** A ribbon of width w along a polyline (split to `edge` metres). */
export function ribbon(path: Z2[], w: number, edge = 0.05): Mesh2 {
  const line: Z2[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const p = path[i],
      q = path[i + 1]
    const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / edge))
    for (let j = 0; j < k; j++) line.push([lerp(p[0], q[0], j / k), lerp(p[1], q[1], j / k)])
  }
  line.push(path[path.length - 1])
  const pts: Z2[] = [],
    tris: number[] = []
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)]
    const tx = b[0] - a[0],
      ty = b[1] - a[1]
    const l = Math.hypot(tx, ty) || 1
    const nx = (-ty / l) * (w / 2),
      ny = (tx / l) * (w / 2)
    pts.push([line[i][0] + nx, line[i][1] + ny], [line[i][0] - nx, line[i][1] - ny])
    if (i) {
      const k = i * 2
      tris.push(k - 2, k - 1, k + 1, k - 2, k + 1, k)
    }
  }
  return { pts, tris }
}

/** Stamp a 2D mesh onto the surface through a projector, pushed out by `out`. `mirror`: also emit the mirror image
 * across x = 0 (with `f2` when given, e.g. a right indicator for a left one); 'only': the mirror image alone (a
 * decal on the −x side, projected through the +x half). */
export function stamp(kit: Kit, pr: Proj, m: Mesh2, f: Finish, out: number, mirror: boolean | 'only' = false, f2?: Finish) {
  const hits = m.pts.map(([a, b]) => pr.hit(a, b, out))
  const pos: number[] = [],
    nrm: number[] = []
  for (let k = 0; k < m.tris.length; k += 3) {
    const h = [hits[m.tris[k]], hits[m.tris[k + 1]], hits[m.tris[k + 2]]]
    if (!h[0] || !h[1] || !h[2]) continue
    const [p, q, w] = h as number[][]
    const cx = (q[1] - p[1]) * (w[2] - p[2]) - (q[2] - p[2]) * (w[1] - p[1]),
      cy = (q[2] - p[2]) * (w[0] - p[0]) - (q[0] - p[0]) * (w[2] - p[2]),
      cz = (q[0] - p[0]) * (w[1] - p[1]) - (q[1] - p[1]) * (w[0] - p[0])
    if (Math.hypot(cx, cy, cz) < 1e-12) continue
    const order = cx * (p[3] + q[3] + w[3]) + cy * (p[4] + q[4] + w[4]) + cz * (p[5] + q[5] + w[5]) >= 0 ? [p, q, w] : [p, w, q]
    for (const v of order) pos.push(v[0], v[1], v[2]), nrm.push(v[3], v[4], v[5])
  }
  if (!pos.length) return
  if (mirror !== 'only') kit.soup(pos, nrm, f)
  if (mirror) {
    const mp: number[] = [],
      mn: number[] = []
    for (let k = 0; k < pos.length; k += 9)
      for (const j of [0, 2, 1]) {
        mp.push(-pos[k + j * 3], pos[k + j * 3 + 1], pos[k + j * 3 + 2])
        mn.push(-nrm[k + j * 3], nrm[k + j * 3 + 1], nrm[k + j * 3 + 2])
      }
    kit.soup(mp, mn, mirror === 'only' ? f : (f2 ?? f))
  }
}

/** A strip along shell row `r` between stations i0 and i1 (both halves), width w across the surface. */
function rowStrip(sh: Shell, kit: Kit, r: number, i0: number, i1: number, w: number, f: Finish, out: number) {
  const { nr, pos, nrm } = sh
  const pts: number[][] = []
  for (let i = i0; i <= i1; i++) {
    const o = (i * nr + r) * 3
    pts.push([pos[o], pos[o + 1], pos[o + 2], nrm[o], nrm[o + 1], nrm[o + 2]])
  }
  strip3(kit, pts, w, f, out)
}
/** A strip across the section at station i between rows r0 and r1 (both halves). */
function colStrip(sh: Shell, kit: Kit, i: number, r0: number, r1: number, w: number, f: Finish, out: number) {
  const { nr, pos, nrm, rows, flag } = sh
  const pts: number[][] = []
  for (let r = r0; r <= r1; r++) {
    if (flag[i * nr + r]) continue
    if (r > r0 && rows[r].group !== rows[r - 1].group) continue
    const o = (i * nr + r) * 3
    pts.push([pos[o], pos[o + 1], pos[o + 2], nrm[o], nrm[o + 1], nrm[o + 2]])
  }
  strip3(kit, pts, w, f, out)
}
function strip3(kit: Kit, pts: number[][], w: number, f: Finish, out: number) {
  if (pts.length < 2) return
  const pos: number[] = [],
    nrm: number[] = []
  const side = (k: number) => {
    const a = pts[Math.max(0, k - 1)],
      b = pts[Math.min(pts.length - 1, k + 1)],
      p = pts[k]
    const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    const s = norm([p[4] * t[2] - p[5] * t[1], p[5] * t[0] - p[3] * t[2], p[3] * t[1] - p[4] * t[0]])
    const L = [p[0] + p[3] * out + (s[0] * w) / 2, p[1] + p[4] * out + (s[1] * w) / 2, p[2] + p[5] * out + (s[2] * w) / 2]
    const Rr = [p[0] + p[3] * out - (s[0] * w) / 2, p[1] + p[4] * out - (s[1] * w) / 2, p[2] + p[5] * out - (s[2] * w) / 2]
    return [L, Rr, [p[3], p[4], p[5]]]
  }
  for (let k = 0; k < pts.length - 1; k++) {
    const [a0, a1, an] = side(k),
      [b0, b1, bn] = side(k + 1)
    // winding so the face looks along the normal
    const quad = [a0, a1, b1, a0, b1, b0]
    const ns = [an, an, bn, an, bn, bn]
    const e1 = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]],
      e2 = [b1[0] - a0[0], b1[1] - a0[1], b1[2] - a0[2]]
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const flip = dot(c, an) < 0
    for (let j = 0; j < 6; j += 3) {
      const tri = flip ? [j, j + 2, j + 1] : [j, j + 1, j + 2]
      for (const t of tri) pos.push(...quad[t]), nrm.push(...ns[t])
    }
  }
  for (const side of [1, -1]) {
    const p: number[] = [],
      n: number[] = []
    for (let k = 0; k < pos.length; k += 9)
      for (const j of side > 0 ? [0, 1, 2] : [0, 2, 1]) {
        p.push(pos[k + j * 3] * side, pos[k + j * 3 + 1], pos[k + j * 3 + 2])
        n.push(nrm[k + j * 3] * side, nrm[k + j * 3 + 1], nrm[k + j * 3 + 2])
      }
    kit.soup(p, n, f)
  }
}

// ——— lamps and trim ————————————————————————————————————————————————————————————————————————————————

export const headGlow = [9, 8.4, 7.4] as const
export const tailGlow = [4, 0.15, 0.08] as const
export const brakeGlow = [6, 0.2, 0.1] as const
export const amberGlow = [9, 4.2, 0.3] as const
const housing: Finish = { color: 0x060708, paint: -1 }
const bezel: Finish = { color: 0x24272b, paint: -2 }
const reflector: Finish = { color: 0xb9bfc6, paint: -2 }
const beam: Finish = { color: 0xe8eef2, paint: -1, glow: [10, 9.4, 8.2], lamp: Lamp.head }
const drl: Finish = { color: 0xe4ebf2, paint: -1, glow: [2.6, 2.7, 2.9], lamp: Drl }
const drlNight: Finish = { color: 0xe4ebf2, paint: -1, glow: [2.4, 2.5, 2.7], lamp: Lamp.head }
const tailLens: Finish = { color: 0x5c0a08, paint: -1, glow: tailGlow, lamp: Lamp.tail }
const tailBar: Finish = { color: 0x8a1410, paint: -1, glow: [6, 0.25, 0.12], lamp: Lamp.tail }
const brakeLens: Finish = { color: 0x9a1410, paint: -1, glow: brakeGlow, lamp: Lamp.brake }
const amber = (left: boolean): Finish => ({ color: 0xb06a12, paint: -1, glow: amberGlow, lamp: left ? Lamp.left : Lamp.right })
const reverse: Finish = { color: 0xd8dadc, paint: -1 }
const black: Finish = { color: 0x08090a, paint: -3 }
const satin: Finish = { color: 0x1a1c1f, paint: 0 }
const seamF: Finish = { color: 0x040404, paint: -3 }
const plateF: Finish = { color: 0xe6e6dc }
/** A rear plate is lit with the tail lamps. */
const plateLit: Finish = { ...plateF, glow: [0.5, 0.5, 0.46], lamp: Lamp.tail }
const plateInk: Finish = { color: 0x1d2a44 }
const lensF: Finish = { color: 0xeef3f6, paint: -1 }

/** Point on the shell at station i, row r (right half). */
function shellPoint(sh: Shell, i: number, r: number): V3 {
  const o = (i * sh.nr + r) * 3
  return [sh.pos[o], sh.pos[o + 1], sh.pos[o + 2]]
}
/** Station index nearest to z among the mid-body stations. */
function stationAt(sh: Shell, z: number) {
  let best = 0,
    d = Infinity
  sh.st.forEach((st, i) => {
    if (st.kind !== 0) return
    const e = Math.abs(st.v - z)
    if (e < d) {
      d = e
      best = i
    }
  })
  return best
}

/** A plate: frame, plate and a row of characters (generic, nothing legible). */
function plate(kit: Kit, pr: Proj, a: number, b: number, near: boolean, out: number, lit = false) {
  const f = lit ? plateLit : plateF
  if (!near) return stamp(kit, pr, disc(rrect(a, b, 0.305, 0.152, 0.01, 1), 1, 0.2), f, out + 0.003)
  stamp(kit, pr, disc(rrect(a, b, 0.33, 0.175, 0.015), 1, 0.06), black, out)
  stamp(kit, pr, disc(rrect(a, b, 0.305, 0.152, 0.01), 1, 0.06), f, out + 0.003)
  if (!near) return
  for (let k = 0; k < 6; k++) {
    const x = a - 0.11 + k * 0.044 + (k > 2 ? 0.01 : 0)
    stamp(kit, pr, disc(rrect(x, b - 0.008, 0.03, 0.07, 0.004, 1), 1, 0.1), plateInk, out + 0.005)
  }
  stamp(kit, pr, disc(rrect(a, b + 0.058, 0.2, 0.014, 0.004), 1, 0.06), { color: 0x7a2a22 }, out + 0.005)
}

/** Lamps, grille, plates, seams, handles, mirrors, wipers, arch lips and wells. */
export function details(sh: Shell, kit: Kit, mode: Mode, glass: Kit | null) {
  const P = sh.P,
    s = P.s
  const near = mode === 'near'
  const face = s.face ?? 'car'
  const hw = s.width / 2
  const { hf, hr } = P
  const jf = !!s.joints?.[0],
    jr = !!s.joints?.[1]
  const lift = near ? 1 : 2.5
  const fBot = P.bot.at(hf - 0.05),
    fTop = P.belt.at(hf - 0.05)
  const rBot = P.bot.at(-hr + 0.05),
    rTop = P.belt.at(-hr + 0.05)
  const fy = (f: number) => lerp(fBot, fTop, f),
    ry = (f: number) => lerp(rBot, rTop, f)
  const front = new Proj(sh, [0, 0, hf + 3], [0, 0, 1], [1, 0, 0], [-hw, 0, hw, s.roof + s.crown], true)
  /** Rear frame for centred decals (a = x, mirrored through the right half). */
  const rearSym = new Proj(sh, [0, 0, -hr - 3], [0, 0, -1], [1, 0, 0], [-hw, 0, hw, s.roof + s.crown], true)
  if (!jf && face !== 'bus') carFront()
  if (!jf && face === 'bus') cabFront(true)
  if (!jr && s.rearFace === 'cab') cabFront(false)
  else if (!jr && face === 'bus') busRear()
  else if (!jr) carRear()
  if (face !== 'bus') sides()
  wells()

  function carFront() {
    // headlamps on the front corners, wrapping round them
    const corner = norm([0.62, 0, 1])
    const hy = fy(face === 'van' ? 0.74 : 0.8)
    const anchor = new Proj(sh, [hw * 0.72 + corner[0] * 3, hy, hf + corner[2] * 3], corner, [corner[2], 0, -corner[0]], [-0.4, -0.2, 0.4, 0.2])
    const style = s.lamps ?? (face === 'van' ? 'square' : 'slim')
    const L = style === 'slim' ? 0.26 : style === 'round' ? 0.2 : 0.22,
      H = style === 'slim' ? 0.085 : style === 'round' ? 0.11 : face === 'van' ? 0.13 : 0.12
    const shape = rounded(
      style === 'slim'
        ? [
            [-L, -H * 0.55],
            [L * 0.85, -H * 0.9],
            [L * 1.1, H * 0.55],
            [-L * 0.92, H * 0.75],
          ]
        : style === 'round'
          ? [
              [-L, -H * 0.7],
              [L, -H * 0.85],
              [L * 1.05, H * 0.6],
              [-L * 0.95, H * 0.75],
            ]
          : [
              [-L, -H * 0.5],
              [L, -H * 0.5],
              [L, H * 0.5],
              [-L, H * 0.5],
            ],
      style === 'round' ? 0.05 : style === 'slim' ? 0.035 : 0.018,
      near ? 4 : 2,
    )
    stamp(kit, anchor, disc(grow(shape, 0.012), 1, 0.07), housing, 0.002 * lift, true)
    if (near) {
      stamp(kit, anchor, disc(shape, 1, 0.06), bezel, 0.004, true)
      // two projector modules: chrome bowl, lens and the lit core
      for (const a of [-L * 0.45, L * 0.2]) {
        stamp(kit, anchor, disc(rrect(a, -H * 0.05, H * 0.95, H * 0.95, H * 0.47, 3), 1, 0.05), reflector, 0.006, true)
        stamp(kit, anchor, disc(rrect(a, -H * 0.05, H * 0.5, H * 0.5, H * 0.25, 2), 1, 0.05), beam, 0.008, true)
      }
      // light guide along the top edge: daytime running light, also the side light at night
      stamp(kit, anchor, ribbon([[-L * 0.9, H * 0.55], [L * 0.75, H * 0.42], [L * 1.02, H * 0.3]], 0.016, 0.03), drl, 0.009, true)
      stamp(kit, anchor, ribbon([[-L * 0.9, H * 0.55 - 0.016], [L * 0.75, H * 0.42 - 0.016]], 0.008, 0.04), drlNight, 0.0085, true)
      // indicator at the outer end
      stamp(kit, anchor, disc(rrect(L * 0.95, -H * 0.25, 0.07, H * 0.45, 0.01), 1, 0.04), amber(true), 0.009, true, amber(false))
      if (glass) stamp(glass, anchor, disc(grow(shape, 0.008), 1, 0.06), lensF, 0.013, true)
    } else {
      stamp(kit, anchor, disc(shape, 1, 0.1), { ...beam, color: 0xbfc6cc }, 0.006, true)
      stamp(kit, anchor, disc(rrect(L * 0.95, -H * 0.25, 0.07, H * 0.45, 0.01), 1, 0.1), amber(true), 0.008, true, amber(false))
    }
    // grille between the lamps, its surround, and a lower intake
    const gx = Math.max(0.24, hw * 0.72 - L - 0.04)
    const gT = fy(face === 'van' ? 0.78 : s.cladding ? 0.82 : 0.74),
      gB = fy(face === 'van' ? 0.42 : s.cladding ? 0.38 : 0.5)
    const grille = rounded(
      [
        [-gx * 0.9, gB],
        [gx * 0.9, gB],
        [gx, gT],
        [-gx, gT],
      ],
      0.04,
      near ? 3 : 1,
    )
    if (face === 'van' || s.cladding)
      // unpainted lower bumper
      stamp(kit, front, disc(rounded([[-hw * 0.93, fy(0.0) + 0.01], [hw * 0.93, fy(0.0) + 0.01], [hw * 0.9, fy(0.24)], [-hw * 0.9, fy(0.24)]], 0.04, 2), 1, near ? 0.1 : 0.4), trimF, 0.0018 * lift)
    const surround = s.cladding || face === 'van' ? chrome : satin
    stamp(kit, front, disc(grow(grille, 0.018), near ? 2 : 1, near ? 0.08 : 0.2), surround, 0.0025 * lift)
    stamp(kit, front, disc(grille, near ? 2 : 1, near ? 0.08 : 0.2), black, 0.0045 * lift)
    if (near) {
      const bars = s.cladding ? 3 : 4
      for (let k = 1; k <= bars; k++) {
        const y = lerp(gB, gT, k / (bars + 1))
        const w = lerp(gx * 0.9, gx, k / (bars + 1)) - 0.03
        stamp(kit, front, ribbon([[-w, y], [w, y]], s.cladding ? 0.024 : 0.012, 0.05), s.cladding ? chrome : { color: 0x2c3034, paint: -1 }, 0.006)
      }
    }
    const iT = fy(0.3),
      iB = fy(0.08)
    const iw = gx * 1.2
    stamp(kit, front, disc(rounded([[-iw, iB], [iw, iB], [iw * 0.94, iT], [-iw * 0.94, iT]], 0.03, near ? 2 : 1), near ? 2 : 1, near ? 0.09 : 0.3), black, 0.0035 * lift)
    if (near && !s.cladding)
      // fog lamps in the corners of the bumper
      for (const sd of [1, -1])
        stamp(kit, front, disc(rrect(sd * (iw + 0.17), lerp(iB, iT, 0.5), 0.13, 0.06, 0.025, 3), 1, 0.03), { color: 0x3a3e42, paint: -2 }, 0.004)
    plate(kit, front, 0, lerp(iT, gB, 0.5) - 0.01, near, 0.007 * lift)
    if (s.sign) {
      // roof sign of a taxi: a lit box with a generic word in block letters
      const st = stationAt(sh, (s.top + s.roofEnd) / 2)
      const p = shellPoint(sh, st, sh.nr - 1)
      const z = p[2] - 0.05
      kit.box(0.78, 0.2, 0.26, 0, p[1] + 0.11, z, { color: 0xf3e4a6, glow: [2.6, 2.25, 1.0], lamp: Lamp.marker })
      kit.box(0.6, 0.03, 0.2, 0, p[1] + 0.005, z, black)
      if (near) {
        // T A X I in dark strokes on both faces: [x, bottom, width, height, roll]
        const strokes: number[][] = [
          [-0.21, 0.082, 0.08, 0.018, 0], [-0.21, 0, 0.018, 0.1, 0],
          [-0.12, 0, 0.018, 0.1, 0], [-0.06, 0, 0.018, 0.1, 0], [-0.09, 0.082, 0.06, 0.018, 0], [-0.09, 0.045, 0.06, 0.016, 0],
          [0.04, 0, 0.018, 0.112, 0.45], [0.04, 0, 0.018, 0.112, -0.45],
          [0.16, 0, 0.018, 0.1, 0],
        ]
        const base = p[1] + 0.06
        for (const [x, y, w, h, roll] of strokes)
          for (const sd of [1, -1]) kit.add(new T.PlaneGeometry(w, h), { color: 0x15130c }, place(sd * x, base + y + h / 2, z + sd * 0.132, 0, sd > 0 ? 0 : Math.PI, sd * roll))
      }
    }
  }

  function carRear() {
    const corner = norm([0.7, 0, -1])
    const ty = ry(face === 'van' ? 0.5 : s.bed !== undefined ? 0.62 : 0.8)
    const anchor = new Proj(sh, [hw * 0.74 + corner[0] * 3, ty, -hr + corner[2] * 3], corner, [-corner[2], 0, corner[0]], [-0.4, -0.3, 0.4, 0.3])
    const tall = face === 'van' || s.bed !== undefined
    const L = tall ? 0.09 : 0.25,
      H = tall ? 0.22 : 0.075
    const shape = rounded(
      [
        [-L, -H * 0.8],
        [L * 1.05, -H * 0.8],
        [L * 1.15, H * 0.7],
        [-L * 0.85, H * 0.9],
      ],
      0.025,
      near ? 3 : 2,
    )
    stamp(kit, anchor, disc(grow(shape, 0.01), 1, near ? 0.07 : 0.15), { color: 0x1a0303, paint: -1 }, 0.002 * lift, true)
    stamp(kit, anchor, disc(shape, 1, near ? 0.06 : 0.15), tailLens, 0.0045 * lift, true)
    if (near) {
      // light bars: tail outline, brake inside, indicator and reverse lamp below
      const bar = tall
        ? ribbon([[-L * 0.4, H * 0.75], [-L * 0.4, -H * 0.1]], 0.03, 0.03)
        : ribbon([[-L * 0.8, H * 0.6], [L * 0.9, H * 0.45], [L * 1.05, 0]], 0.014, 0.03)
      stamp(kit, anchor, bar, tailBar, 0.007, true)
      const br = tall ? disc(rrect(L * 0.35, H * 0.35, L * 0.9, H * 0.5, 0.01), 1, 0.04) : disc(rrect(L * 0.1, 0, L * 1.1, H * 0.55, 0.012), 1, 0.04)
      stamp(kit, anchor, br, brakeLens, 0.0065, true)
      const ind = tall ? disc(rrect(0, -H * 0.45, L * 1.3, H * 0.3, 0.01), 1, 0.04) : disc(rrect(-L * 0.55, -H * 0.5, L * 0.6, H * 0.4, 0.008), 1, 0.04)
      stamp(kit, anchor, ind, amber(true), 0.0068, true, amber(false))
      const rev = tall ? disc(rrect(0, -H * 0.78, L * 1.2, H * 0.14, 0.008), 1, 0.04) : disc(rrect(L * 0.55, -H * 0.55, L * 0.6, H * 0.3, 0.008), 1, 0.04)
      stamp(kit, anchor, rev, reverse, 0.0066, true)
      if (glass) stamp(glass, anchor, disc(grow(shape, 0.006), 1, 0.06), { color: 0xd0a0a0, paint: -1 }, 0.011, true)
    } else stamp(kit, anchor, disc(rrect(L * 0.1, 0, L * 1.1, H * 0.55, 0.012), 1, 0.1), brakeLens, 0.007 * lift, true)
    if (face === 'car' && !s.bed && near && s.name !== 'suv') {
      // a light bar across the boot lid joining the lamps
      const y = ry(0.86)
      stamp(kit, rearSym, ribbon([[-hw * 0.5, y], [hw * 0.5, y]], 0.012, 0.04), tailBar, 0.006)
    }
    // plate, its recess, lower valance and a third brake light
    const pY = face === 'car' && !s.bed && !s.cladding ? ry(0.5) : ry(0.3)
    if (near) stamp(kit, rearSym, disc(rrect(0, pY, 0.4, 0.22, 0.03), 1, 0.08), black, 0.003 * lift)
    plate(kit, rearSym, 0, pY, near, 0.006 * lift, true)
    const vw = hw * 0.78
    stamp(kit, rearSym, disc(rounded([[-vw, ry(0.0) + 0.02], [vw, ry(0.0) + 0.02], [vw * 0.98, ry(0.12)], [-vw * 0.98, ry(0.12)]], 0.03, near ? 2 : 1), 1, near ? 0.1 : 0.4), black, 0.003 * lift)
    if (face !== 'bus') {
      const zb = face === 'van' ? -hr : s.windows === 'all' && !s.bed ? s.roofEnd - 0.03 : s.back + 0.02
      const st = stationAt(sh, Math.max(P.z0r, zb))
      const p = shellPoint(sh, st, sh.nr - 1)
      kit.box(0.34, 0.03, 0.03, 0, p[1] - 0.03, face === 'van' ? -hr + 0.02 : p[2], { color: 0x4a0806, paint: -1, glow: brakeGlow, lamp: Lamp.brake })
    }
    if (face === 'van' && near) {
      // rear door windows (dark, opaque) and the split between the doors
      const wy = (s.roof + ry(0.62)) / 2
      for (const sd of [1, -1]) stamp(kit, rearSym, disc(rrect(sd * hw * 0.42, wy, hw * 0.62, 0.42, 0.04), 1, 0.06), glassF, 0.004)
      stamp(kit, rearSym, ribbon([[0, ry(0.1)], [0, s.roof]], 0.008, 0.06), seamF, 0.0045)
    }
    if (near && face === 'car') kit.rod([hw * 0.45, rBot + 0.04, -hr + 0.2], [hw * 0.45, rBot + 0.04, -hr - 0.03], 0.035, chrome, 8)
  }

  /** Front of a bus or tram cab; `lead` false = the trailing cab of a tram (headlamps dark, tail lamps lit). */
  function cabFront(lead: boolean) {
    const pr = lead ? front : rearSym
    const ly = lead ? fy(0.36) : ry(0.36)
    for (const sd of [1, -1]) {
      const x = sd * (hw - 0.36)
      stamp(kit, pr, disc(rrect(x, ly, 0.5, 0.2, 0.05, 3), 1, 0.05), housing, 0.003 * lift)
      if (lead) {
        stamp(kit, pr, disc(rrect(x - sd * 0.08, ly + 0.01, 0.2, 0.13, 0.04, 3), 1, 0.04), beam, 0.006 * lift)
        stamp(kit, pr, disc(rrect(x + sd * 0.15, ly + 0.01, 0.1, 0.12, 0.03, 3), 1, 0.04), amber(sd > 0), 0.006 * lift)
        stamp(kit, pr, ribbon([[x - sd * 0.22, ly + 0.085], [x + sd * 0.22, ly + 0.085]], 0.018, 0.05), drl, 0.006 * lift)
      } else {
        stamp(kit, pr, disc(rrect(x - sd * 0.08, ly + 0.01, 0.2, 0.13, 0.04, 3), 1, 0.04), { color: 0x9aa2a8, paint: -1 }, 0.006 * lift)
        stamp(kit, pr, disc(rrect(x + sd * 0.14, ly + 0.01, 0.12, 0.13, 0.03, 3), 1, 0.04), tailLens, 0.006 * lift)
        stamp(kit, pr, disc(rrect(x + sd * 0.14, ly - 0.09, 0.12, 0.04, 0.01, 3), 1, 0.04), brakeLens, 0.006 * lift)
      }
    }
    // destination display at the top of the windscreen, dark band around it
    const top = s.roof - 0.06
    stamp(kit, pr, disc(rrect(0, top - 0.17, s.width - 0.4, 0.34, 0.05), 1, 0.08), black, 0.004 * lift)
    stamp(kit, pr, disc(rrect(0, top - 0.17, s.width - 0.9, 0.22, 0.02), 1, 0.08), { color: 0x1a1406, glow: [5.2, 3.4, 0.5], lamp: Lamp.marker }, 0.006 * lift)
    const by = lead ? fy(0.02) : ry(0.02)
    stamp(kit, pr, disc(rrect(0, by + 0.1, s.width - 0.1, 0.2, 0.06), 1, 0.08), black, 0.003 * lift)
    if (s.r < 1) plate(kit, pr, 0, by + 0.32, near, 0.006 * lift, !lead)
    if (lead && near)
      for (const sd of [1, -1]) {
        // wiper parked along the bottom of the windscreen
        const y = (lead ? fy(1) : ry(1)) + 0.08
        const p = front.hit(sd * 0.5, y, 0.02)
        if (p) kit.rod([p[0] - sd * 0.45, p[1], p[2]], [p[0] + sd * 0.35, p[1] + 0.05, p[2] - 0.01], 0.012, black, 4)
      }
  }

  function busRear() {
    // engine bay louvres, rear window, tail lamp clusters, plate
    for (let k = 0; k < 5; k++) {
      const y = ry(0.25) + k * 0.09
      stamp(kit, rearSym, ribbon([[-hw * 0.6, y], [hw * 0.6, y]], 0.03, 0.1), black, 0.004 * lift)
    }
    stamp(kit, rearSym, disc(rrect(0, (s.roof + ry(1)) / 2 + 0.15, s.width - 0.5, 0.75, 0.06), 1, 0.1), glassF, 0.004 * lift)
    stamp(kit, rearSym, disc(rrect(0, s.roof - 0.1, 0.9, 0.18, 0.02), 1, 0.1), { color: 0x1a1406, glow: [4.6, 3, 0.4], lamp: Lamp.marker }, 0.006 * lift)
    for (const sd of [1, -1]) {
      const x = sd * (hw - 0.17)
      stamp(kit, rearSym, disc(rrect(x, ry(0.55), 0.22, 0.6, 0.05), 1, 0.06), housing, 0.003 * lift)
      stamp(kit, rearSym, disc(rrect(x, ry(0.72), 0.16, 0.2, 0.04), 1, 0.06), tailLens, 0.006 * lift)
      stamp(kit, rearSym, disc(rrect(x, ry(0.52), 0.16, 0.14, 0.04), 1, 0.06), brakeLens, 0.006 * lift)
      stamp(kit, rearSym, disc(rrect(x, ry(0.35), 0.16, 0.12, 0.04), 1, 0.06), amber(sd > 0), 0.006 * lift)
    }
    plate(kit, rearSym, 0, ry(0.12), near, 0.006 * lift, true)
    stamp(kit, rearSym, disc(rrect(0, ry(0.0) + 0.06, s.width - 0.1, 0.14, 0.05), 1, 0.08), black, 0.003 * lift)
  }

  function sides() {
    const lowerRows = rowsOf(sh, Group.lower)
    const rTop = rowsOf(sh, Group.shoulder)
    const k6 = rTop[rTop.length - 1]
    if (near) {
      // door shut lines from the rocker to the belt, the hood and boot lid shut lines
      const r0 = lowerRows[Math.min(3, lowerRows.length - 1)]
      for (const z of seams(s)) colStrip(sh, kit, stationAt(sh, z), r0, k6, 0.007, seamF, 0.0012)
      const k7 = rowsOf(sh, Group.rail)[0]
      const cowl = stationAt(sh, s.cowl + 0.02)
      if (face !== 'van') rowStrip(sh, kit, k7, cowl, sh.ns - 1, 0.008, seamF, 0.0012)
      if (s.windows === 'all' && s.bed === undefined && face === 'car' && s.back > -hr + 0.3) rowStrip(sh, kit, k7, 0, stationAt(sh, s.back - 0.03), 0.008, seamF, 0.0012)
      // handles in the door's upper third, flush with a dark recess
      const handles = [s.pillarB + 0.16]
      if (s.windows === 'all' && s.bed === undefined) handles.push(s.rear + s.r + 0.32)
      if (face === 'van') handles.push(s.pillarB - 0.3)
      for (const z of handles) {
        const y = P.belt.at(z) - 0.1
        const pr = new Proj(sh, [hw + 3, y, z], [1, 0, 0], [0, 0, 1], [-0.2, -0.1, 0.2, 0.1])
        stamp(kit, pr, disc(rrect(-0.02, 0, 0.2, 0.05, 0.022, 3), 1, 0.04), black, 0.002, true)
        stamp(kit, pr, disc(rrect(-0.02, 0.006, 0.18, 0.03, 0.014, 3), 1, 0.04), s.cladding ? chrome : paintF, 0.009, true)
      }
      // fuel flap on the left rear quarter
      if (s.windows === 'all' && s.bed === undefined) {
        const z = s.rear + s.r + 0.08
        const pr = new Proj(sh, [hw + 3, P.belt.at(z) - 0.14, z], [1, 0, 0], [0, 0, 1], [-0.2, -0.2, 0.2, 0.2])
        const o = rrect(0, 0, 0.17, 0.12, 0.02, 2)
        stamp(kit, pr, ribbon([...o, o[0]], 0.005, 0.03), seamF, 0.0012)
      }
      // wipers parked at the base of the windshield
      const i = stationAt(sh, s.cowl - 0.05)
      const top = shellPoint(sh, i, sh.nr - 1)
      for (const sd of [1, -1]) {
        const a = [sd * 0.08, top[1] + 0.025, top[2] + 0.01],
          b = [sd * (hw - 0.3), top[1] + 0.01, top[2] - 0.03]
        kit.rod(sd > 0 ? a : b, sd > 0 ? b : a, 0.008, black, 4)
        kit.rod([sd * 0.15, top[1] + 0.012, top[2] + 0.06], [sd * 0.5, top[1] + 0.03, top[2] + 0.005], 0.007, black, 4)
      }
    }
    // mirrors: an arm off the door at the front of the side glass, the housing, its glass facing back, a repeater
    {
      const z = s.cowl - 0.2
      const p = shellPoint(sh, stationAt(sh, z), k6)
      const big = face === 'van' || s.bed !== undefined
      const w = 0.2,
        h = big ? 0.24 : 0.12
      for (const sd of [1, -1]) {
        kit.box(0.12, 0.035, 0.07, sd * (p[0] + 0.04), p[1] + 0.03, z + 0.02, trimF)
        const hx = sd * (p[0] + 0.15),
          hy = p[1] + (big ? 0.15 : 0.075)
        kit.box(w, h, 0.09, hx, hy, z, face === 'car' && !s.cladding ? paintF : trimF, near ? 0.04 : 0)
        kit.box(w - 0.03, h - 0.03, 0.006, hx, hy, z - 0.046, { color: 0x9ba4ac, paint: -2 })
        if (near) kit.box(0.09, 0.014, 0.012, hx + sd * 0.03, hy - h * 0.32, z + 0.044, amber(sd > 0))
      }
    }
    // arch lips: a rolled edge following each opening, curling under the fender
    for (const edge of sh.arches) {
      if (edge.length < 2) continue
      const pts = edge.map((e) => e.slice(0, 6))
      const pos: number[] = [],
        nrm: number[] = []
      const az = Math.abs(edge[0][2] - s.front) < Math.abs(edge[0][2] - s.rear) ? s.front : s.rear
      const lip = s.cladding ? 0.06 : 0.032
      const outer = s.cladding ? 0.014 : 0.004
      for (let k = 0; k < pts.length - 1; k++) {
        const ring = (p: number[]) => {
          const ry2 = p[1] - s.r,
            rz = p[2] - az
          const l = Math.hypot(ry2, rz) || 1
          const a = [p[0] + p[3] * outer, p[1] + p[4] * outer, p[2] + p[5] * outer]
          const b = [p[0] - lip * 0.8, p[1] - (ry2 / l) * lip * 0.4, p[2] - (rz / l) * lip * 0.4]
          return [a, b, [p[3], p[4], p[5]], norm([-1, -ry2 / l, -rz / l])]
        }
        const [a0, b0, na, nb] = ring(pts[k]),
          [a1, b1, na1, nb1] = ring(pts[k + 1])
        const tri = [a0, b0, b1, a0, b1, a1],
          nn = [na, nb, nb1, na, nb1, na1]
        const e1 = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]],
          e2 = [b1[0] - a0[0], b1[1] - a0[1], b1[2] - a0[2]]
        const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
        const flip = dot(c, na) < 0
        for (let j = 0; j < 6; j += 3) for (const t of flip ? [j, j + 2, j + 1] : [j, j + 1, j + 2]) pos.push(...tri[t]), nrm.push(...nn[t])
      }
      for (const side of [1, -1]) {
        const p: number[] = [],
          n: number[] = []
        for (let k = 0; k < pos.length; k += 9)
          for (const j of side > 0 ? [0, 1, 2] : [0, 2, 1]) {
            p.push(pos[k + j * 3] * side, pos[k + j * 3 + 1], pos[k + j * 3 + 2])
            n.push(nrm[k + j * 3] * side, nrm[k + j * 3 + 1], nrm[k + j * 3 + 2])
          }
        kit.soup(p, n, s.cladding ? trimF : paintF)
      }
    }
    if (s.rails) {
      const a = stationAt(sh, s.top - 0.05),
        b = stationAt(sh, s.roofEnd + 0.08)
      const k8 = rowsOf(sh, Group.roof)[0]
      for (let i = b; i < a; i += 2) {
        const p = shellPoint(sh, i, k8),
          q = shellPoint(sh, Math.min(a, i + 2), k8)
        const len = q[2] - p[2]
        for (const sd of [1, -1]) kit.box(0.04, 0.03, len + 0.01, sd * (p[0] - 0.035), (p[1] + q[1]) / 2 + 0.05, (p[2] + q[2]) / 2, { color: 0x1c1d1f, paint: -2 }, 0, Math.atan2(q[1] - p[1], len))
      }
      for (const i of [a, b]) {
        const p = shellPoint(sh, i, k8)
        for (const sd of [1, -1]) kit.box(0.05, 0.06, 0.1, sd * (p[0] - 0.035), p[1] + 0.03, p[2], { color: 0x1c1d1f, paint: -2 })
      }
    }
    if (near && face === 'car' && !s.sign) {
      // antenna fin at the rear of the roof
      const st = stationAt(sh, s.roofEnd + 0.15)
      const p = shellPoint(sh, st, sh.nr - 1)
      kit.box(0.05, 0.06, 0.15, 0, p[1] + 0.025, p[2], trimF)
    }
  }

  function wells() {
    const R = s.r + 0.07
    for (const az of [s.front, s.rear]) {
      if (Math.abs(az) > s.length / 2) continue
      const inner = hw - s.tread - 0.12
      const g = inward(new T.CylinderGeometry(R - 0.012, R - 0.012, hw - 0.02 - inner, near ? 12 : 6, 1, true, 0, Math.PI))
      for (const sd of [1, -1]) kit.add(g.clone(), liner, place((sd * (inner + hw - 0.02)) / 2, s.r, az, 0, 0, Math.PI / 2))
      g.dispose()
      // the well's inner wall
      for (const sd of [1, -1]) kit.add(new T.CircleGeometry(R - 0.012, near ? 12 : 6, 0, Math.PI), liner, place(sd * inner, s.r, az, 0, (sd * -Math.PI) / 2, 0))
      if (near)
        for (const sd of [1, -1]) {
          // brake disc and caliper behind the spokes
          const wx = hw - 0.04 - s.tread / 2
          kit.drum(s.r * 0.56, 0.026, sd * (wx - s.tread * 0.3), s.r, az, { color: 0x6b6e70, paint: -2 }, 12)
          kit.box(0.05, 0.11, 0.1, sd * (wx - s.tread * 0.28), s.r + s.r * 0.38, az - 0.09, { color: 0x2a2d30 })
        }
    }
  }
}

/** Flip a geometry inside out (winding and normals), for surfaces seen from within. */
function inward(g: T.BufferGeometry) {
  const n = g.toNonIndexed()
  g.dispose()
  const p = n.attributes.position
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i + 1),
      y = p.getY(i + 1),
      z = p.getZ(i + 1)
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2))
    p.setXYZ(i + 2, x, y, z)
  }
  n.computeVertexNormals()
  return n
}

/** Driver's seat: cabin floor, cushion top, lateral position (+x, the model's left) and the cushion's front edge. */
export function seat(s: BodySpec) {
  const P = profile(s)
  const cw = s.width / 2 - s.tuck - 0.1
  const floor = Math.max(s.sill + 0.06, P.floor.at(s.pillarB) + 0.1)
  return { floor, top: floor + 0.24, x: cw / 2 + 0.02, front: s.pillarB + 0.3, cw }
}
/** Seats, dash, console and wheel inside a see-through cabin. */
export function interior(s: BodySpec, kit: Kit) {
  const P = profile(s)
  const { floor, top, cw, x: wx } = seat(s)
  const belt = P.belt.at(s.cowl - 0.3)
  // dark: a cabin is mostly in the shade of its own roof and doors, which the sky light here does not know about
  const fabric: Finish = { color: 0x0d0e10, paint: -3 },
    dash: Finish = { color: 0x08090a, paint: 0 },
    soft: Finish = { color: 0x141518, paint: -3 },
    trimIn: Finish = { color: 0x2b2d30, paint: -2 }
  const cabin = Math.max(0.6, s.cowl - Math.max(s.back, s.glassEnd) - 0.1)
  kit.box(cw * 2, 0.03, cabin, 0, floor, s.cowl - cabin / 2 - 0.05, { color: 0x060607, paint: -3 })
  // dash: a deep top under the windshield, the fascia facing the cabin, a trim line and the screen
  kit.box(cw * 2 + 0.06, 0.16, 0.55, 0, belt - 0.02, s.cowl - 0.25, dash)
  kit.box(cw * 2 - 0.04, 0.24, 0.1, 0, belt - 0.16, s.cowl - 0.55, dash)
  kit.box(cw * 2 - 0.1, 0.012, 0.012, 0, belt - 0.07, s.cowl - 0.605, trimIn)
  kit.box(0.24, 0.14, 0.02, 0, belt + 0.06, s.cowl - 0.5, { color: 0x0a1418, paint: -1, glow: [0.25, 0.4, 0.55], lamp: Lamp.night }, 0, -0.3)
  // wheel and column, instrument hood
  const wy = belt + 0.02,
    wz = s.cowl - 0.72
  kit.add(new T.TorusGeometry(0.185, 0.019, 4, 14), dash, place(wx, wy, wz, -0.42, 0, 0))
  kit.box(0.1, 0.07, 0.04, wx, wy, wz + 0.01, dash, 0, -0.42)
  kit.rod([wx, wy, wz + 0.02], [wx, belt - 0.1, s.cowl - 0.5], 0.03, dash, 6)
  kit.box(0.32, 0.08, 0.16, wx, belt + 0.05, s.cowl - 0.6, dash)
  // centre console
  kit.box(0.22, 0.2, 0.7, 0, floor + 0.12, s.pillarB + 0.2, soft)
  // front seats: cushion, back with bolsters, headrest; a rear bench when there is a rear row
  const seatPair = (z: number, xs: number[], w: number) => {
    for (const x of xs) {
      kit.box(w, 0.12, 0.5, x, top - 0.06, z + 0.16, fabric)
      kit.box(w, 0.6, 0.12, x, top + 0.27, z - 0.1, fabric, 0, -0.18)
      for (const b of [-1, 1]) kit.box(0.07, 0.42, 0.14, x + (b * w) / 2, top + 0.22, z - 0.08, soft, 0, -0.18)
    }
  }
  seatPair(s.pillarB - 0.12, [wx, -wx], 0.5)
  for (const x of [wx, -wx]) kit.box(0.24, 0.17, 0.1, x, top + 0.68, s.pillarB - 0.28, soft, 0, -0.1)
  if (s.windows === 'all' && s.bed === undefined && s.face !== 'van' && s.roofEnd < s.pillarB - 0.9) {
    const z = Math.max(s.roofEnd + 0.4, s.pillarB - 0.98)
    kit.box(cw * 2 - 0.1, 0.13, 0.5, 0, top - 0.05, z + 0.16, fabric)
    kit.box(cw * 2 - 0.1, 0.58, 0.13, 0, top + 0.25, z - 0.12, fabric, 0, -0.22)
    for (const x of [-cw * 0.6, cw * 0.6]) kit.box(0.22, 0.15, 0.09, x, top + 0.63, z - 0.22, soft, 0, -0.12)
    // parcel shelf under a sedan's backlight
    if (s.back > -s.length / 2 + 0.4) kit.box(cw * 2, 0.02, 0.45, 0, P.belt.at(s.back + 0.2) - 0.02, s.back + 0.25, soft)
  }
}

/** Bus saloon seen through the windows: floor, forward-facing pairs of seats on both sides, grab poles, the driver's
 * cab. */
function busInterior(s: BodySpec, kit: Kit) {
  const hl = s.length / 2
  const W = s.width / 2 - 0.12
  const floor = 0.4
  const seatF: Finish = { color: 0x16202a, paint: -3 },
    pole: Finish = { color: 0xd8b02a, paint: -2 },
    shell: Finish = { color: 0x3a3e42, paint: 0 }
  kit.box(W * 2, 0.02, s.length - 0.6, 0, floor, 0, { color: 0x26292c, paint: -3 })
  for (let z = hl - 2.7; z > -hl + 1; z -= 0.82) {
    if (Math.abs(z + 0.55) < 0.75) continue
    for (const sd of [1, -1]) {
      const x = sd * (W - 0.45)
      if (sd < 0 && z > hl - 2.1) continue
      kit.box(0.86, 0.1, 0.42, x, floor + 0.45, z, seatF)
      kit.box(0.86, 0.52, 0.08, x, floor + 0.73, z - 0.2, seatF, 0, -0.12)
      kit.box(0.86, 0.06, 0.06, x, floor + 1.0, z - 0.22, shell)
    }
    kit.rod([0.52, floor, z - 0.3], [0.52, 2.6, z - 0.3], 0.02, pole, 6)
  }
  kit.rod([W - 0.2, 2.45, hl - 1.5], [W - 0.2, 2.45, -hl + 1], 0.018, pole, 5)
  kit.rod([-W + 0.2, 2.45, hl - 1.5], [-W + 0.2, 2.45, -hl + 1], 0.018, pole, 5)
  // driver's cab: seat, wheel, dash under the windscreen
  kit.box(0.5, 0.5, 0.5, W - 0.5, floor + 0.55, hl - 1.25, seatF)
  kit.box(W * 2, 0.35, 0.6, 0, 1.05, hl - 0.45, { color: 0x15171a })
  kit.add(new T.TorusGeometry(0.24, 0.02, 4, 12), { color: 0x15171a }, place(W - 0.5, 1.25, hl - 0.9, -1.05, 0, 0))
  // ceiling lights along both sides
  for (const sd of [1, -1]) kit.box(0.12, 0.02, s.length - 2.5, sd * (W - 0.35), s.roof - 0.02, 0, { color: 0xf2efe6, glow: [1.6, 1.55, 1.4], lamp: Lamp.night })
}

/** Open load bed: floor, front wall, wheel tubs and rail caps. */
function bedBox(sh: Shell, kit: Kit) {
  const P = sh.P,
    s = P.s
  const hl = s.length / 2
  const w = s.width / 2 - s.tuck - 0.04
  const floor = s.bed!
  const bedLiner: Finish = { color: 0x1d1e20, paint: -3 }
  const len = s.back + hl - 0.08
  kit.box(w * 2, 0.03, len, 0, floor, s.back - len / 2 - 0.02, bedLiner)
  const belt = P.belt.at(s.back - 0.3)
  kit.box(w * 2 + 0.06, belt - floor, 0.05, 0, (belt + floor) / 2, s.back - 0.04, bedLiner)
  const tub = s.r + 0.1
  for (const sd of [1, -1]) kit.box(0.28, tub + s.r - floor, tub * 2, sd * (w - 0.14), (floor + s.r + tub) / 2, s.rear, bedLiner, 0.04)
  // tailgate inner face
  kit.box(w * 2, belt - floor - 0.02, 0.04, 0, (belt + floor) / 2, -hl + 0.09, bedLiner)
}

/** Glass panes as a separate geometry for a transparent material: the body keeps holes where they are. */
export interface Built {
  body: T.BufferGeometry
  glass: T.BufferGeometry | null
  triangles: number
  shell: Shell
}
export function buildBody(s: BodySpec, mode: Mode): Built {
  const kit = new Kit()
  const glass = mode === 'near' ? new Kit() : null
  const sh = shell(s, mode)
  skin(sh, kit, glass, mode)
  if (mode !== 'far') details(sh, kit, mode, glass)
  if (mode === 'near') (s.face === 'bus' ? busInterior : interior)(s, kit)
  if (s.bed !== undefined && mode === 'near') bedBox(sh, kit)
  const tris = kit.triangles + (glass?.triangles ?? 0)
  return { body: kit.build(), glass: glass && glass.parts.length ? glass.build() : null, triangles: tris, shell: sh }
}

/** Loft extent along z: the body spans −hr … hf. */
export function ends(s: BodySpec) {
  return { hf: s.length / 2, hr: s.length / 2 }
}

/** Tyre (lathe) with a rounded shoulder, a sidewall that bulges and a bead, tread grooves; a dished rim of five
 * double spokes (instance colour, satin metal), barrel, centre cap and lug nuts. Radius 1, width 1, axle along x;
 * symmetric so it serves both sides. */
export function tyreGeometry(detail: boolean) {
  const kit = new Kit()
  const seg = detail ? 20 : 10
  const prof: Z2[] = detail
    ? [
        [0.66, -0.4],
        [0.78, -0.5],
        [0.92, -0.48],
        [0.985, -0.38],
        [1.0, -0.2],
        [0.982, -0.15],
        [0.982, 0.15],
        [1.0, 0.2],
        [0.985, 0.38],
        [0.92, 0.48],
        [0.78, 0.5],
        [0.66, 0.4],
      ]
    : [
        [0.66, -0.42],
        [0.9, -0.5],
        [1.0, -0.3],
        [1.0, 0.3],
        [0.9, 0.5],
        [0.66, 0.42],
      ]
  kit.add(
    new T.LatheGeometry(
      prof.map(([r, y]) => new T.Vector2(r, y)),
      seg,
    ),
    { color: 0x161618, paint: -3 },
    place(0, 0, 0, 0, 0, Math.PI / 2),
  )
  const rim: Finish = { paint: 2 }
  if (!detail) {
    for (const sd of [1, -1] as const) {
      kit.add(new T.CircleGeometry(0.66, 10), rim, place(sd * 0.38, 0, 0, 0, (sd * Math.PI) / 2, 0))
      kit.add(new T.CircleGeometry(0.22, 6), { color: 0x2a2c2f }, place(sd * 0.385, 0, 0, 0, (sd * Math.PI) / 2, 0))
    }
    return kit.build()
  }
  // rim lip and barrel
  kit.add(
    new T.LatheGeometry(
      (
        [
          [0.6, -0.36],
          [0.69, -0.42],
          [0.68, -0.39],
          [0.68, 0.39],
          [0.69, 0.42],
          [0.6, 0.36],
        ] as Z2[]
      ).map(([r, y]) => new T.Vector2(r, y)),
      seg,
    ),
    rim,
    place(0, 0, 0, 0, 0, Math.PI / 2),
  )
  kit.add(new T.CylinderGeometry(0.6, 0.6, 0.66, seg, 1, true), { color: 0x1e2022, paint: -2 }, place(0, 0, 0, 0, 0, Math.PI / 2))
  for (const sd of [1, -1] as const) {
    // spokes: five pairs, hub recessed (dish)
    const pos: number[] = []
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
      const tri = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
      for (const p of tri) pos.push(p[0] * sd, p[1], p[2])
    }
    for (let k = 0; k < 10; k++) {
      const a = (Math.floor(k / 2) / 5) * Math.PI * 2 + (k % 2 ? 0.16 : -0.16)
      const at = (r: number, w: number, x: number) => {
        const c = Math.cos(a),
          s = Math.sin(a)
        return [
          [x, c * r - s * w, s * r + c * w],
          [x, c * r + s * w, s * r - c * w],
        ]
      }
      const r0 = 0.21,
        r1 = 0.63
      const [i0, i1] = at(r0, 0.036, 0.3),
        [o0, o1] = at(r1, 0.026, 0.37)
      const [j0, j1] = at(r0, 0.036, 0.24),
        [p0, p1] = at(r1, 0.026, 0.31)
      quad(i0, o0, o1, i1)
      quad(i1, o1, p1, j1)
      quad(j0, p0, o0, i0)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    kit.add(g, rim)
    // centre cap and lug nuts
    kit.add(new T.CylinderGeometry(0.2, 0.22, 0.05, 12, 1, true), rim, place(sd * 0.29, 0, 0, 0, 0, Math.PI / 2))
    kit.add(new T.CircleGeometry(0.2, 12), { color: 0x6a6d70, paint: -2 }, place(sd * 0.315, 0, 0, 0, (sd * Math.PI) / 2, 0))
    kit.add(new T.CircleGeometry(0.08, 8), { color: 0x2a2c2f, paint: -2 }, place(sd * 0.318, 0, 0, 0, (sd * Math.PI) / 2, 0))
    for (let k = 0; k < 5; k++) {
      // lug nuts: small hexagons on the hub face
      const a = (k / 5) * Math.PI * 2 + Math.PI / 5
      kit.add(new T.CircleGeometry(0.03, 6), { color: 0x8a8d90, paint: -2 }, place(sd * 0.32, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0, (sd * Math.PI) / 2, 0))
    }
  }
  return kit.build()
}
