import * as T from 'three'
import { BONES, Bone, bindFrames, boneParent, joints, Skeleton, walkStride, type Hold, type MotionKind } from './rig'
import { lifeShade } from './materials'
import type { LifeUniforms } from './uniforms'

/** People, drawn as instances. The body is an implicit surface (round cones and ellipsoids blended with a smooth
 * minimum, so shoulders, hips and neck join like flesh rather than meeting like mannequin parts), meshed by surface
 * nets at three levels of detail with vertices projected back onto the surface. Each vertex carries two bone
 * weights, ambient occlusion from the field and a female and a heavy morph; clothing, hair and faces are drawn by
 * the shader from the bind-pose position, so one mesh dresses everyone and hems stay sharp at any distance.
 * Motion comes from the solver in rig.ts, baked into a clip texture (crowd) or written live (traveller).
 * Figure space: origin on the ground between the feet, +z facing, +x the figure's own left, y up. */
export { Bone } from './rig'

/** Values of gait.z: which clip pair plays (moving clip by gait.x, still clip by time), blended by gait.y. */
export const Pose = { walk: 0, stand: 1, ride: 2, sit: 3, umbrella: 4, phone: 5, coffee: 6, live: -1 } as const
/** Bits of the per-instance `style` attribute: hair (2 bits: short, long, bun, cap), then outfit flags and a
 * three-bit shoe colour. Finer choices (lengths, kinds, colours) ride in `dress` and `build`; zero there means
 * "derive from these bits", so a caller that only sets `style` still dresses its people. */
export const Style = {
  hairLong: 1,
  hairBun: 2,
  hat: 3,
  skirt: 4,
  sleeves: 8,
  shorts: 16,
  backpack: 32,
  bag: 64,
  coat: 128,
  shoeShift: 8,
} as const
/** `dress.w` fields: sleeve, leg and coat length (0…15, 0 = from style), top, bottom and shoe kind, pattern. */
export const Dress = { sleeve: 0, leg: 4, coat: 8, top: 12, bottom: 15, shoe: 18, pattern: 21 } as const
/** `build.w` fields: hairstyle (0 = from style), hair recession, facial hair, coat kind, coat open, bag kind. */
export const Build = { hair: 0, recede: 4, facial: 6, coat: 8, open: 10, bag: 11, iris: 13 } as const
export const Hair = { buzz: 1, short: 2, medium: 3, long: 4, bun: 5, ponytail: 6, curly: 7, bald: 8 } as const
/** Distance covered by one gait cycle (two steps) at scale 1; advance gait.x by 2π · metres / (stride · scale). */
export const stride = walkStride

// --- implicit modelling -------------------------------------------------------------------------------------------
const CONE = 0,
  ELL = 1,
  BOX = 2,
  HALF = 3
const UNION = 0,
  SUB = 1,
  CUT = 2
type V3 = readonly [number, number, number]
class Prim {
  lo = [0, 0, 0]
  hi = [0, 0, 0]
  ax = 0
  ay = 0
  az = 0
  bx = 0
  by = 0
  bz = 0
  l2 = 0
  rr = 0
  a2 = 0
  il2 = 0
  r1 = 0
  r2 = 0
  cx = 0
  cy = 0
  cz = 0
  ex = 0
  ey = 0
  ez = 0
  round = 0
  m: Float64Array | null = null
  /** Cones only: squash along z (elliptic cross-section). */
  zs = 1
  constructor(
    public kind: number,
    public op: number,
    public k: number,
    public bone: number,
  ) {}
}
const PAD = 0.035
function cone(bone: number, k: number, a: V3, b: V3, r1: number, r2: number, op = UNION) {
  const q = new Prim(CONE, op, k, bone)
  ;[q.ax, q.ay, q.az] = a
  q.bx = b[0] - a[0]
  q.by = b[1] - a[1]
  q.bz = b[2] - a[2]
  q.l2 = q.bx * q.bx + q.by * q.by + q.bz * q.bz
  q.rr = r1 - r2
  q.a2 = q.l2 - q.rr * q.rr
  q.il2 = 1 / q.l2
  q.r1 = r1
  q.r2 = r2
  const r = Math.max(r1, r2) + k + PAD
  for (let i = 0; i < 3; i++) {
    q.lo[i] = Math.min(a[i], b[i]) - r
    q.hi[i] = Math.max(a[i], b[i]) + r
  }
  return q
}
function ell(bone: number, k: number, c: V3, r: V3, m: Float64Array | null = null, op = UNION) {
  const q = new Prim(ELL, op, k, bone)
  ;[q.cx, q.cy, q.cz] = c
  ;[q.ex, q.ey, q.ez] = r
  q.m = m
  const e = Math.max(...r) + k + PAD
  for (let i = 0; i < 3; i++) {
    q.lo[i] = c[i] - e
    q.hi[i] = c[i] + e
  }
  return q
}
function box(bone: number, k: number, c: V3, half: V3, round: number, m: Float64Array | null = null) {
  const q = new Prim(BOX, UNION, k, bone)
  ;[q.cx, q.cy, q.cz] = c
  ;[q.ex, q.ey, q.ez] = half
  q.round = round
  q.m = m
  const e = Math.hypot(...half) + k + PAD
  for (let i = 0; i < 3; i++) {
    q.lo[i] = c[i] - e
    q.hi[i] = c[i] + e
  }
  return q
}
/** Keep the side of a plane through c against normal n (smooth intersection). */
function half(c: V3, n: V3, k = 0) {
  const q = new Prim(HALF, CUT, k, -1)
  ;[q.cx, q.cy, q.cz] = c
  const l = Math.hypot(...n)
  q.ex = n[0] / l
  q.ey = n[1] / l
  q.ez = n[2] / l
  q.lo = [-1e9, -1e9, -1e9]
  q.hi = [1e9, 1e9, 1e9]
  return q
}
function primDist(q: Prim, x: number, y: number, z: number): number {
  if (q.kind === CONE) {
    const pax = x - q.ax,
      pay = y - q.ay,
      paz = (z - q.az) / q.zs
    const yy = pax * q.bx + pay * q.by + paz * q.bz
    const zz = yy - q.l2
    const qx = pax * q.l2 - q.bx * yy,
      qy = pay * q.l2 - q.by * yy,
      qz = paz * q.l2 - q.bz * yy
    const x2 = qx * qx + qy * qy + qz * qz
    const y2 = yy * yy * q.l2,
      z2 = zz * zz * q.l2
    const k = Math.sign(q.rr) * q.rr * q.rr * x2
    const f = q.zs < 1 ? q.zs : 1
    if (Math.sign(zz) * q.a2 * z2 > k) return (Math.sqrt(x2 + z2) * q.il2 - q.r2) * f
    if (Math.sign(yy) * q.a2 * y2 < k) return (Math.sqrt(x2 + y2) * q.il2 - q.r1) * f
    return ((Math.sqrt(x2 * q.a2 * q.il2) + yy * q.rr) * q.il2 - q.r1) * f
  }
  let px = x - q.cx,
    py = y - q.cy,
    pz = z - q.cz
  const m = q.m
  if (m) {
    const a = m[0] * px + m[3] * py + m[6] * pz,
      b = m[1] * px + m[4] * py + m[7] * pz,
      c = m[2] * px + m[5] * py + m[8] * pz
    px = a
    py = b
    pz = c
  }
  if (q.kind === ELL) {
    const ax = px / q.ex,
      ay = py / q.ey,
      az = pz / q.ez
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az)
    const k1 = Math.sqrt((ax * ax) / (q.ex * q.ex) + (ay * ay) / (q.ey * q.ey) + (az * az) / (q.ez * q.ez))
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(q.ex, q.ey, q.ez)
  }
  if (q.kind === BOX) {
    const r = q.round
    const dx = Math.abs(px) - q.ex + r,
      dy = Math.abs(py) - q.ey + r,
      dz = Math.abs(pz) - q.ez + r
    const ox = dx > 0 ? dx : 0,
      oy = dy > 0 ? dy : 0,
      oz = dz > 0 ? dz : 0
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(dx, dy, dz), 0) - r
  }
  return px * q.ex + py * q.ey + pz * q.ez
}
const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b)
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

/** A union of primitives with a uniform grid of candidate lists (in primitive order, so subtractions and cuts still
 * apply in sequence); a sample visits only the primitives near it. */
class Field {
  /** Bone of the nearest union primitive at the last evaluation. */
  bone = -1
  private cells: Int32Array[] = []
  private cuts: Int32Array
  private o = [0, 0, 0]
  private n = [1, 1, 1]
  private static size = 0.04
  constructor(
    readonly prims: Prim[],
    readonly floor = -1e9,
  ) {
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9]
    for (const q of prims)
      if (q.op !== CUT)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], q.lo[i])
          hi[i] = Math.max(hi[i], q.hi[i])
        }
    const S = Field.size
    this.o = lo
    this.n = [0, 1, 2].map((i) => Math.max(1, Math.ceil((hi[i] - lo[i]) / S)))
    const lists: number[][] = Array.from({ length: this.n[0] * this.n[1] * this.n[2] }, () => [])
    prims.forEach((q, p) => {
      if (q.op === CUT) {
        for (const l of lists) l.push(p)
        return
      }
      const c0 = [0, 1, 2].map((i) => Math.max(0, Math.floor((q.lo[i] - lo[i]) / S)))
      const c1 = [0, 1, 2].map((i) => Math.min(this.n[i] - 1, Math.floor((q.hi[i] - lo[i]) / S)))
      for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) for (let k = c0[2]; k <= c1[2]; k++) lists[(i * this.n[1] + j) * this.n[2] + k].push(p)
    })
    this.cells = lists.map((l) => Int32Array.from(l))
    this.cuts = Int32Array.from(prims.flatMap((q, p) => (q.op === CUT ? [p] : [])))
  }
  private list(x: number, y: number, z: number) {
    const S = Field.size
    const i = Math.floor((x - this.o[0]) / S),
      j = Math.floor((y - this.o[1]) / S),
      k = Math.floor((z - this.o[2]) / S)
    if (i < 0 || j < 0 || k < 0 || i >= this.n[0] || j >= this.n[1] || k >= this.n[2]) return this.cuts
    return this.cells[(i * this.n[1] + j) * this.n[2] + k]
  }
  sample(x: number, y: number, z: number): number {
    let d = 1e9,
      best = 1e9
    this.bone = -1
    const prims = this.prims
    const list = this.list(x, y, z)
    for (let n = 0; n < list.length; n++) {
      const q = prims[list[n]]
      if (q.op !== CUT && (x < q.lo[0] || x > q.hi[0] || y < q.lo[1] || y > q.hi[1] || z < q.lo[2] || z > q.hi[2])) continue
      const e = primDist(q, x, y, z)
      if (q.op === UNION) {
        if (e < best) {
          best = e
          this.bone = q.bone
        }
        d = smin(d, e, q.k)
      } else if (q.op === SUB) d = smax(d, -e, q.k)
      else d = smax(d, e, q.k)
    }
    return Math.max(d, this.floor - y)
  }
  /** Smallest distance to the union primitives of each bone (Infinity where none is near). */
  bones(x: number, y: number, z: number, out: Float64Array) {
    out.fill(Infinity)
    const list = this.list(x, y, z)
    for (let n = 0; n < list.length; n++) {
      const q = this.prims[list[n]]
      if (q.op !== UNION || x < q.lo[0] || x > q.hi[0] || y < q.lo[1] || y > q.hi[1] || z < q.lo[2] || z > q.hi[2]) continue
      const e = primDist(q, x, y, z)
      if (e < out[q.bone]) out[q.bone] = e
    }
    return out
  }
}

// --- the body ------------------------------------------------------------------------------------------------------
const J = joints
const R = (b: number) => (b >= Bone.thighL && b <= Bone.toeL ? b + 4 : b >= Bone.armL && b <= Bone.handL ? b + 3 : b)
const X = (v: V3): V3 => [-v[0], v[1], v[2]]
/** Both sides of a left-side primitive. */
function both(f: (mx: (v: V3) => V3, side: (b: number) => number, sx: number) => Prim[]): Prim[] {
  return [...f((v) => v, (b) => b, 1), ...f(X, R, -1)]
}
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
/** Bind frame of a bone as a rotation (columns = the bone's x, y, z) and a point in it. */
const local = (b: number, l: V3): V3 => {
  const m = bindFrames[b],
    o = J[b]
  return [o[0] + m[0] * l[0] + m[1] * l[1] + m[2] * l[2], o[1] + m[3] * l[0] + m[4] * l[1] + m[5] * l[2], o[2] + m[6] * l[0] + m[7] * l[1] + m[8] * l[2]]
}
const frameOf = (b: number) => Float64Array.from(bindFrames[b])

/** The body below the head (the neck runs up inside it), for femininity f and mass m. */
function bodyPrims(f: number, m: number): Prim[] {
  const L = (a: number, b: number) => a + (b - a) * f
  const H = (a: number) => a * m
  const fs = 1 - 0.08 * f
  const p: Prim[] = [
    ell(Bone.pelvis, 0.04, [0, 0.93, -0.008], [L(0.152, 0.168) + H(0.035), L(0.11, 0.112), L(0.102, 0.108) + H(0.03)]),
    ell(Bone.pelvis, 0.05, [0, 0.975, 0.03], [L(0.125, 0.13) + H(0.03), 0.075, 0.07 + H(0.05)]),
    ...both((mx) => [ell(Bone.pelvis, 0.045, mx([L(0.064, 0.072), L(0.872, 0.868), -0.052]), [L(0.074, 0.083) + H(0.015), L(0.088, 0.094), L(0.066, 0.078) + H(0.02)])]),
    ell(Bone.spine, 0.07, [0, 1.075, -0.002], [L(0.136, 0.124) + H(0.045), 0.12, L(0.098, 0.092) + H(0.04)]),
    ell(Bone.spine, 0.06, [0, 1.045, 0.035 + H(0.02)], [0.1 + H(0.045), 0.085 + H(0.03), 0.055 + H(0.055)]),
    ell(Bone.chest, 0.06, [0, 1.255, -0.01], [L(0.152, 0.136) + H(0.03), 0.158, L(0.105, 0.097) + H(0.025)]),
    ell(Bone.chest, 0.05, [0, 1.335, -0.048], [L(0.15, 0.132) + H(0.02), 0.105, 0.072]),
    ...both((mx) => [
      ell(Bone.chest, 0.06, mx([L(0.064, 0.06), L(1.29, 1.268), L(0.03, 0.04)]), [L(0.064, 0.062) + H(0.01), L(0.05, 0.056), L(0.046, 0.052) + H(0.012)]),
      cone(Bone.chest, 0.05, mx([0, 1.445, -0.04]), mx([L(0.148, 0.132), 1.412, -0.035]), L(0.05, 0.044) + H(0.01), L(0.044, 0.038)),
    ]),
    cone(Bone.neck, 0.04, [0, 1.4, -0.034], [0, 1.635, -0.012], L(0.056, 0.049) + H(0.012), L(0.049, 0.043) + H(0.008)),
  ]
  // arms (bind: a slight A), hands with the palm facing in
  p.push(
    ...both((mx, s) => {
      const sh = J[Bone.armL],
        el = J[Bone.foreL],
        wr = J[Bone.handL]
      const armM = frameOf(s(Bone.armL)),
        foreM = frameOf(s(Bone.foreL))
      const hl = (l: V3) => mx(local(Bone.handL, l))
      return [
        ell(s(Bone.armL), 0.03, mx([L(0.18, 0.166), 1.383, -0.03]), [L(0.05, 0.043) + H(0.014), 0.066, L(0.054, 0.047) + H(0.012)], armM),
        cone(s(Bone.armL), 0.025, mx(lerp3(sh, el, 0.08)), mx(el), L(0.045, 0.039) + H(0.012), L(0.035, 0.03) + H(0.008)),
        ell(s(Bone.armL), 0.025, mx(lerp3(sh, el, 0.45)), [L(0.039, 0.034) + H(0.01), 0.08, L(0.04, 0.035) + H(0.01)], armM),
        cone(s(Bone.foreL), 0.025, mx(el), mx(wr), L(0.034, 0.03) + H(0.008), L(0.025, 0.022) + H(0.003)),
        ell(s(Bone.foreL), 0.025, mx(lerp3(el, wr, 0.27)), [L(0.036, 0.031) + H(0.008), 0.07, L(0.034, 0.03) + H(0.008)], foreM),
        // hand frame: x across the palm (palm towards −x on the left hand), y back up the forearm, z forward
        ell(s(Bone.handL), 0.014, hl([-0.003, -0.052 * fs, -0.004]), [0.016 * fs, 0.047 * fs, 0.04 * fs], foreM),
        ell(s(Bone.handL), 0.012, hl([-0.007, -0.122 * fs, 0.004]), [0.013 * fs, 0.042 * fs, 0.035 * fs], foreM),
        cone(s(Bone.handL), 0.01, hl([-0.012, -0.028 * fs, 0.026]), hl([-0.02, -0.082 * fs, 0.04]), 0.0115 * fs, 0.009 * fs),
      ]
    }),
  )
  // legs and shoes
  p.push(
    ...both((mx, s) => [
      cone(s(Bone.thighL), 0.03, mx([0.088, 0.92, -0.006]), mx([0.092, 0.5, 0.01]), L(0.084, 0.088) + H(0.025), 0.05 + H(0.008)),
      ell(s(Bone.thighL), 0.035, mx([0.092, 0.71, 0.022]), [0.067 + H(0.016), 0.16, 0.063 + H(0.016)]),
      ell(s(Bone.thighL), 0.04, mx([L(0.11, 0.122), 0.84, -0.012]), [L(0.058, 0.064) + H(0.012), 0.085, 0.068]),
      ell(s(Bone.shinL), 0.025, mx([0.093, 0.49, 0.012]), [0.041, 0.046, 0.04]),
      cone(s(Bone.shinL), 0.025, mx([0.093, 0.48, 0.006]), mx([0.094, 0.11, -0.018]), 0.046 + H(0.006), 0.03),
      ell(s(Bone.shinL), 0.03, mx([0.094, 0.355, -0.028]), [0.044 + H(0.01), 0.1, 0.047 + H(0.01)]),
      ell(s(Bone.footL), 0.02, mx([0.094, 0.062, -0.034 * fs]), [0.039, 0.058, 0.052 * fs]),
      ell(s(Bone.footL), 0.03, mx([0.096, 0.045, 0.045 * fs]), [0.044, 0.041, 0.09 * fs]),
      box(s(Bone.footL), 0.008, mx([0.096, 0.012, 0.055 * fs]), [0.046, 0.012, 0.135 * fs], 0.011),
      ell(s(Bone.toeL), 0.025, mx([0.097, 0.034, 0.14 * fs]), [0.041, 0.03, 0.057 * fs]),
    ]),
  )
  return p
}
const HEAD_C: V3 = [0, 1.637, -0.012]
function headPrims(f: number, m: number): Prim[] {
  const L = (a: number, b: number) => a + (b - a) * f
  const H = (a: number) => a * m
  return [
    ell(Bone.head, 0, HEAD_C, [L(0.077, 0.074), 0.094, L(0.097, 0.094)]),
    ell(Bone.head, 0.03, [0, 1.585, 0.029], [L(0.062, 0.058) + H(0.01), 0.078, 0.067]),
    ...both((mx) => [
      cone(Bone.head, 0.035, mx([L(0.046, 0.043), 1.578, 0.0]), mx([0.02, 1.518, L(0.058, 0.055)]), L(0.019, 0.016) + H(0.009), 0.015),
      ell(Bone.head, 0.008, mx([0.077, 1.603, -0.008]), [0.01, 0.028, 0.018]),
    ]),
    ell(Bone.head, 0.02, [0, 1.513, L(0.07, 0.066)], [L(0.024, 0.02), 0.02, 0.018]),
    ell(Bone.head, 0.03, [0, 1.637, 0.07], [0.056, L(0.014, 0.011), 0.02]),
    cone(Bone.head, 0.018, [0, 1.626, 0.09], [0, 1.59, 0.103], 0.007, L(0.0095, 0.0085)),
    ell(Bone.head, 0.014, [0, 1.585, 0.1], [0.012, 0.01, 0.01]),
    ell(Bone.head, 0.016, [0, 1.547, 0.086], [0.02, 0.011, 0.009]),
    ...both((mx) => [ell(Bone.head, 0.014, mx([0.031, 1.617, 0.1]), [0.017, 0.011, 0.009], null, SUB)]),
    ...both((mx) => [ell(Bone.head, 0.002, mx([0.031, 1.616, 0.082]), [0.0125, 0.0125, 0.0125])]),
    cone(Bone.neck, 0.03, [0, 1.44, -0.034], [0, 1.6, -0.012], L(0.052, 0.045) + H(0.012), L(0.046, 0.04) + H(0.008)),
  ]
}

// Parts that change the silhouette: shown or collapsed per instance in the vertex shader.
export const Part = {
  body: 0,
  hairLong: 1,
  bun: 2,
  ponytail: 3,
  cap: 4,
  skirt: 5,
  coat: 6,
  backpack: 7,
  bag: 8,
  canopy: 9,
  phone: 10,
  cup: 11,
  tote: 12,
  shaft: 13,
  screen: 14,
  lid: 15,
  strap: 16,
} as const

/** A strap lying on the body: a chain of round cones through points pushed out to `lift` above the surface. */
function strap(bone: number, pts: V3[], r: number, body: Field, lift: number): Prim[] {
  const out: Prim[] = []
  const on = pts.map((p) => {
    let q: [number, number, number] = [p[0], p[1], p[2]]
    for (let i = 0; i < 4; i++) {
      const d = body.sample(q[0], q[1], q[2]) - lift - r
      const g = gradient(body, q[0], q[1], q[2])
      const l2 = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] || 1
      q = [q[0] - (g[0] * d) / l2, q[1] - (g[1] * d) / l2, q[2] - (g[2] * d) / l2]
    }
    return q as V3
  })
  for (let i = 1; i < on.length; i++) {
    // insert midpoints so the straight runs hug the curve
    const a = on[i - 1],
      b = on[i]
    out.push(cone(bone, 0.006, a, b, r, r))
  }
  return out
}
interface PartDef {
  part: number
  prims: Prim[]
  lo: V3
  hi: V3
  /** Bones and weight of the second for a bind-pose point. */
  weights?: (p: V3) => [number, number, number]
  /** Follows the body's female/heavy morph (garments over the hips). */
  morphs?: boolean
}
/** Rotation about x (row-major), for leaning boxes. */
const tilt = (a: number) => Float64Array.from([1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)])
const thighOf = (x: number) => (x >= 0 ? Bone.thighL : Bone.thighR)
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function partDefs(body: Field): PartDef[] {
  const hairBlend = (p: V3): [number, number, number] => [Bone.chest, Bone.head, sstep(1.42, 1.53, p[1])]
  const hips = (p: V3): [number, number, number] => [Bone.pelvis, thighOf(p[0]), 0.5 * sstep(0.95, 0.55, p[1]) * sstep(0.01, 0.07, Math.abs(p[0]))]
  const face = half([0, 0, 0.026], [0, 0, 1])
  const wr = J[Bone.handR]
  const handR = (l: V3) => {
    const m = bindFrames[Bone.handR]
    return [wr[0] + m[0] * l[0] + m[1] * l[1] + m[2] * l[2], wr[1] + m[3] * l[0] + m[4] * l[1] + m[5] * l[2], wr[2] + m[6] * l[0] + m[7] * l[1] + m[8] * l[2]] as V3
  }
  const wl = J[Bone.handL]
  const handL = (l: V3) => {
    const m = bindFrames[Bone.handL]
    return [wl[0] + m[0] * l[0] + m[1] * l[1] + m[2] * l[2], wl[1] + m[3] * l[0] + m[4] * l[1] + m[5] * l[2], wl[2] + m[6] * l[0] + m[7] * l[1] + m[8] * l[2]] as V3
  }
  const handMat = Float64Array.from(bindFrames[Bone.handL])
  return [
    {
      part: Part.hairLong,
      prims: [
        ell(Bone.head, 0.04, [0, 1.646, -0.016], [0.088, 0.104, 0.109]),
        cone(Bone.chest, 0.05, [0, 1.6, -0.05], [0, 1.37, -0.082], 0.086, 0.07),
        ...both((mx) => [cone(Bone.head, 0.04, mx([0.06, 1.62, -0.01]), mx([0.07, 1.47, -0.03]), 0.03, 0.022)]),
        face,
      ],
      lo: [-0.13, 1.3, -0.19],
      hi: [0.13, 1.76, 0.06],
      weights: hairBlend,
    },
    { part: Part.bun, prims: [ell(Bone.head, 0.01, [0, 1.676, -0.1], [0.04, 0.038, 0.035])], lo: [-0.06, 1.62, -0.15], hi: [0.06, 1.73, -0.05] },
    {
      part: Part.ponytail,
      prims: [ell(Bone.head, 0.01, [0, 1.665, -0.098], [0.02, 0.02, 0.02]), cone(Bone.head, 0.02, [0, 1.66, -0.11], [0, 1.45, -0.125], 0.026, 0.013)],
      lo: [-0.05, 1.42, -0.17],
      hi: [0.05, 1.7, -0.07],
      weights: hairBlend,
    },
    {
      part: Part.cap,
      prims: [
        ell(Bone.head, 0, [0, 1.669, -0.01], [0.0875, 0.074, 0.101]),
        half([0, 1.654, 0], [0, -1, 0]),
        ell(Bone.head, 0.004, [0, 1.661, 0.088], [0.079, 0.0075, 0.072]),
      ],
      lo: [-0.11, 1.63, -0.13],
      hi: [0.11, 1.76, 0.17],
    },
    {
      part: Part.skirt,
      prims: [
        Object.assign(cone(Bone.pelvis, 0, [0, 0.97, -0.01], [0, 0.5, -0.01], 0.168, 0.25), { zs: 0.78 }),
        half([0, 0.5, 0], [0, -1, 0]),
        half([0, 0.915, 0], [0, 1, 0]),
      ],
      lo: [-0.3, 0.48, -0.25],
      hi: [0.3, 1.02, 0.25],
      weights: hips,
      morphs: true,
    },
    {
      part: Part.coat,
      prims: [
        // a little proud of the coat's torso where they meet, so the join is a clean waist seam
        Object.assign(cone(Bone.pelvis, 0, [0, 0.98, -0.01], [0, 0.46, -0.01], 0.19, 0.226), { zs: 0.72 }),
        half([0, 0.46, 0], [0, -1, 0]),
        half([0, 0.97, 0], [0, 1, 0]),
      ],
      lo: [-0.27, 0.44, -0.22],
      hi: [0.27, 1.04, 0.22],
      weights: (p) => [Bone.pelvis, thighOf(p[0]), 0.35 * sstep(0.95, 0.55, p[1]) * sstep(0.01, 0.07, Math.abs(p[0]))],
      morphs: true,
    },
    {
      part: Part.backpack,
      prims: [box(Bone.chest, 0.02, [0, 1.2, -0.162], [0.135, 0.175, 0.06], 0.045, tilt(0.08)), box(Bone.chest, 0.015, [0, 1.11, -0.225], [0.1, 0.075, 0.02], 0.016, tilt(0.08))],
      lo: [-0.18, 0.98, -0.31],
      hi: [0.18, 1.42, -0.1],
      weights: (p) => [Bone.spine, Bone.chest, sstep(1.12, 1.34, p[1])],
    },
    {
      part: Part.strap,
      prims: [
        ...both((mx) =>
          strap(
            Bone.chest,
            [mx([0.085, 1.34, -0.135]), mx([0.1, 1.46, -0.06]), mx([0.11, 1.45, 0.02]), mx([0.105, 1.38, 0.09]), mx([0.1, 1.29, 0.12]), mx([0.11, 1.17, 0.1])],
            0.011,
            body,
            0.006,
          ),
        ),
      ],
      lo: [-0.18, 1.1, -0.18],
      hi: [0.18, 1.5, 0.16],
    },
    {
      part: Part.bag,
      prims: [
        box(Bone.pelvis, 0.01, [-0.205, 0.96, -0.02], [0.034, 0.1, 0.125], 0.02),
        ...strap(
          Bone.chest,
          [[-0.2, 1.06, 0.05], [-0.13, 1.17, 0.11], [-0.02, 1.29, 0.12], [0.07, 1.39, 0.09], [0.11, 1.46, 0.0], [0.08, 1.4, -0.1], [-0.04, 1.27, -0.12], [-0.17, 1.12, -0.1], [-0.205, 1.06, -0.07]],
          0.009,
          body,
          0.004,
        ),
      ],
      lo: [-0.26, 0.84, -0.18],
      hi: [0.16, 1.5, 0.16],
      weights: (p) => [Bone.pelvis, Bone.chest, sstep(1.04, 1.12, p[1])],
    },
    {
      part: Part.tote,
      prims: [
        box(Bone.handL, 0.01, handL([0.012, -0.28, 0]), [0.028, 0.15, 0.16], 0.014, handMat),
        cone(Bone.handL, 0.006, handL([0.0, -0.075, 0.0]), handL([0.008, -0.135, 0.07]), 0.008, 0.008),
        cone(Bone.handL, 0.006, handL([0.0, -0.075, 0.0]), handL([0.008, -0.135, -0.07]), 0.008, 0.008),
      ],
      lo: [0.15, 0.35, -0.22],
      hi: [0.42, 0.86, 0.2],
      weights: () => [Bone.handL, Bone.handL, 0],
    },
    {
      part: Part.cup,
      prims: [cone(Bone.handR, 0.004, handR([0.012, -0.075, -0.06]), handR([0.012, -0.075, 0.07]), 0.034, 0.041)],
      lo: [-0.42, 0.68, -0.16],
      hi: [-0.18, 0.86, 0.12],
      weights: () => [Bone.handR, Bone.handR, 0],
    },
  ]
}

// --- surface nets ---------------------------------------------------------------------------------------------------
const grad3: [number, number, number] = [0, 0, 0]
/** Field gradient by a tetrahedron of samples (into a shared scratch triple). */
function gradient(f: Field, x: number, y: number, z: number, e = 4e-4): [number, number, number] {
  const a = f.sample(x + e, y - e, z - e),
    b = f.sample(x - e, y - e, z + e),
    c = f.sample(x - e, y + e, z - e),
    d = f.sample(x + e, y + e, z + e)
  const k = 1 / (4 * e)
  grad3[0] = (a - b - c + d) * k
  grad3[1] = (-a - b + c + d) * k
  grad3[2] = (-a + b - c + d) * k
  return grad3
}
interface Mesh {
  pos: Float32Array
  nrm: Float32Array
  idx: number[]
}
const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
]
/** Surface nets over [lo, hi] at cell size h. `fat` meshes a dilated surface (thin limbs stay whole at coarse
 * cells) and projects onto half of it. */
function polygonize(field: Field, lo: V3, hi: V3, h: number, fat = 0): Mesh {
  const nx = Math.max(1, Math.ceil((hi[0] - lo[0]) / h)),
    ny = Math.max(1, Math.ceil((hi[1] - lo[1]) / h)),
    nz = Math.max(1, Math.ceil((hi[2] - lo[2]) / h))
  const sy = ny + 1,
    sz = nz + 1
  const at = (i: number, j: number, k: number) => (i * sy + j) * sz + k
  const val = new Float32Array((nx + 1) * sy * sz).fill(NaN)
  const put = (i: number, j: number, k: number) => {
    const n = at(i, j, k)
    if (Number.isNaN(val[n])) val[n] = field.sample(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h) - fat
    return val[n]
  }
  // a coarse lattice every B cells; blocks whose corners all lie well clear of the surface on one side keep the sign
  // without sampling their inside
  const B = 4
  const reach = B * h * 1.9
  for (let bi = 0; bi < nx; bi += B)
    for (let bj = 0; bj < ny; bj += B)
      for (let bk = 0; bk < nz; bk += B) {
        const i1 = Math.min(nx, bi + B),
          j1 = Math.min(ny, bj + B),
          k1 = Math.min(nz, bk + B)
        let lo2 = Infinity,
          hi2 = -Infinity
        for (const i of [bi, i1])
          for (const j of [bj, j1])
            for (const k of [bk, k1]) {
              const v = put(i, j, k)
              lo2 = Math.min(lo2, v)
              hi2 = Math.max(hi2, v)
            }
        const far = lo2 > reach || hi2 < -reach
        for (let i = bi; i <= i1; i++)
          for (let j = bj; j <= j1; j++)
            for (let k = bk; k <= k1; k++) {
              if (far) {
                const n = at(i, j, k)
                if (Number.isNaN(val[n])) val[n] = lo2 > 0 ? lo2 : hi2
              } else put(i, j, k)
            }
      }
  const cell = new Int32Array(nx * ny * nz).fill(-1)
  const cid = (i: number, j: number, k: number) => cell[(i * ny + j) * nz + k]
  const P: number[] = []
  const v = new Float64Array(8)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          v[c] = val[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]
          if (v[c] < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let cx = 0,
          cy = 0,
          cz = 0,
          n = 0
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          cx += (a & 1) + ((b & 1) - (a & 1)) * t
          cy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          cz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
          n++
        }
        cell[(i * ny + j) * nz + k] = P.length / 3
        P.push(lo[0] + (i + cx / n) * h, lo[1] + (j + cy / n) * h, lo[2] + (k + cz / n) * h)
      }
  const quads: number[] = []
  const quad = (a: number, b: number, c: number, d: number) => {
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) quads.push(a, b, c, d)
  }
  for (let i = 0; i < nx; i++)
    for (let j = 1; j < ny; j++)
      for (let k = 1; k < nz; k++) if (val[at(i, j, k)] < 0 !== val[at(i + 1, j, k)] < 0) quad(cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k))
  for (let j = 0; j < ny; j++)
    for (let i = 1; i < nx; i++)
      for (let k = 1; k < nz; k++) if (val[at(i, j, k)] < 0 !== val[at(i, j + 1, k)] < 0) quad(cid(i - 1, j, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i - 1, j, k))
  for (let k = 0; k < nz; k++)
    for (let i = 1; i < nx; i++)
      for (let j = 1; j < ny; j++) if (val[at(i, j, k)] < 0 !== val[at(i, j, k + 1)] < 0) quad(cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k))
  // project onto the surface and take the field's normal
  const nv = P.length / 3
  const pos = new Float32Array(P)
  const nrm = new Float32Array(nv * 3)
  const keep = fat * 0.5
  for (let n = 0; n < nv; n++) {
    let x = P[n * 3],
      y = P[n * 3 + 1],
      z = P[n * 3 + 2]
    for (let it = 0; it < 1; it++) {
      const d = field.sample(x, y, z) - keep
      const g = gradient(field, x, y, z)
      const l2 = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]
      if (l2 < 1e-8) break
      let s = d / l2
      const len = Math.abs(s) * Math.sqrt(l2)
      if (len > h) s *= h / len
      x -= g[0] * s
      y -= g[1] * s
      z -= g[2] * s
    }
    const g = gradient(field, x, y, z)
    const l = Math.hypot(g[0], g[1], g[2]) || 1
    pos.set([x, y, z], n * 3)
    nrm.set([g[0] / l, g[1] / l, g[2] / l], n * 3)
  }
  const idx: number[] = []
  const p = (i: number, c: number) => pos[i * 3 + c]
  const tri = (a: number, b: number, c: number) => {
    const ux = p(b, 0) - p(a, 0),
      uy = p(b, 1) - p(a, 1),
      uz = p(b, 2) - p(a, 2),
      vx = p(c, 0) - p(a, 0),
      vy = p(c, 1) - p(a, 1),
      vz = p(c, 2) - p(a, 2)
    const fx = uy * vz - uz * vy,
      fy = uz * vx - ux * vz,
      fz = ux * vy - uy * vx
    const s = fx * (nrm[a * 3] + nrm[b * 3] + nrm[c * 3]) + fy * (nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1]) + fz * (nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2])
    if (s >= 0) idx.push(a, b, c)
    else idx.push(a, c, b)
  }
  const d2 = (a: number, b: number) => (p(a, 0) - p(b, 0)) ** 2 + (p(a, 1) - p(b, 1)) ** 2 + (p(a, 2) - p(b, 2)) ** 2
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]]
    if (d2(a, c) <= d2(b, d)) {
      tri(a, b, c)
      tri(a, c, d)
    } else {
      tri(a, b, d)
      tri(b, c, d)
    }
  }
  return { pos, nrm, idx }
}

// --- skinning, occlusion, morphs ------------------------------------------------------------------------------------
/** Joints blended across a plane (limb hinges and the spine); others blend by distance between primitives. */
const hinge = new Map<number, { r: number; axis: V3 }>()
{
  const down = (a: number, b: number): V3 => {
    const d: V3 = [J[b][0] - J[a][0], J[b][1] - J[a][1], J[b][2] - J[a][2]]
    const l = Math.hypot(...d)
    return [d[0] / l, d[1] / l, d[2] / l]
  }
  hinge.set(Bone.spine, { r: 0.07, axis: [0, 1, 0] })
  hinge.set(Bone.chest, { r: 0.09, axis: [0, 1, 0] })
  hinge.set(Bone.neck, { r: 0.045, axis: [0, 1, 0] })
  hinge.set(Bone.head, { r: 0.035, axis: [0, 1, 0] })
  for (const s of [0, 1]) {
    const t = s ? Bone.thighR : Bone.thighL,
      a = s ? Bone.armR : Bone.armL
    hinge.set(t + 1, { r: 0.05, axis: down(t, t + 1) })
    hinge.set(t + 2, { r: 0.035, axis: down(t + 1, t + 2) })
    hinge.set(t + 3, { r: 0.022, axis: [0, 0, 1] })
    hinge.set(a + 1, { r: 0.045, axis: down(a, a + 1) })
    hinge.set(a + 2, { r: 0.028, axis: down(a + 1, a + 2) })
  }
}
const dists = new Float64Array(BONES)
function skinOf(field: Field, x: number, y: number, z: number): [number, number, number] {
  field.bones(x, y, z, dists)
  let b0 = -1,
    b1 = -1
  for (let b = 0; b < BONES; b++) {
    if (!(dists[b] < Infinity)) continue
    if (b0 < 0 || dists[b] < dists[b0]) {
      b1 = b0
      b0 = b
    } else if (b1 < 0 || dists[b] < dists[b1]) b1 = b
  }
  if (b0 < 0) return [Bone.chest, Bone.chest, 0]
  if (b1 < 0) return [b0, b0, 0]
  const child = boneParent[b1] === b0 ? b1 : boneParent[b0] === b1 ? b0 : -1
  const hj = child >= 0 ? hinge.get(child) : undefined
  if (hj) {
    const jn = J[child]
    const s = (x - jn[0]) * hj.axis[0] + (y - jn[1]) * hj.axis[1] + (z - jn[2]) * hj.axis[2]
    const f = sstep(-hj.r, hj.r, s)
    return [boneParent[child], child, f]
  }
  const w = 0.5 * Math.max(0, 1 - (dists[b1] - dists[b0]) / 0.028)
  return [b0, b1, w]
}
function occlusion(fields: Field[], x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  let occ = 0,
    sca = 1
  for (let i = 1; i <= 4; i++) {
    const hh = 0.017 * i
    const px = x + nx * hh,
      py = y + ny * hh,
      pz = z + nz * hh
    let d = py
    for (const f of fields) d = Math.min(d, f.sample(px, py, pz))
    occ += Math.max(0, hh - d) * sca
    sca *= 0.7
  }
  return Math.min(1, Math.max(0.12, 1 - 7 * occ))
}
/** Offset that carries a point on (or just off) the base surface to the variant surface, along the base normal. */
function morphOf(base: Field, variant: Field, x: number, y: number, z: number, n: V3, onSurface = true): number {
  let t = base.sample(x, y, z) - variant.sample(x, y, z)
  for (let i = 0; onSurface && i < 1; i++) {
    const d = variant.sample(x + n[0] * t, y + n[1] * t, z + n[2] * t)
    t -= d
  }
  return Math.max(-0.07, Math.min(0.07, t))
}

interface Piece {
  pos: Float32Array
  nrm: Float32Array
  idx: number[]
  skin: Float32Array
  morph: Float32Array
}
function packAO(ao: number, heavy: number) {
  return Math.round(Math.max(0, Math.min(1, ao)) * 127) * 2048 + Math.round(((Math.max(-0.08, Math.min(0.08, heavy)) + 0.08) / 0.16) * 2047)
}
function finishPiece(
  mesh: Mesh,
  skin: (x: number, y: number, z: number) => [number, number, number],
  part: (x: number, y: number, z: number) => number,
  ao: (x: number, y: number, z: number, n: V3) => number,
  fem: ((x: number, y: number, z: number, n: V3) => number) | null,
  heavy: ((x: number, y: number, z: number, n: V3) => number) | null,
  segOf?: (x: number, y: number, z: number, b0: number) => number,
  ease?: (x: number, y: number, z: number, femOffset: V3) => number,
): Piece {
  const nv = mesh.pos.length / 3
  const s = new Float32Array(nv * 4),
    m = new Float32Array(nv * 4)
  for (let i = 0; i < nv; i++) {
    const x = mesh.pos[i * 3],
      y = mesh.pos[i * 3 + 1],
      z = mesh.pos[i * 3 + 2]
    const n: V3 = [mesh.nrm[i * 3], mesh.nrm[i * 3 + 1], mesh.nrm[i * 3 + 2]]
    let [b0, b1, w] = skin(x, y, z)
    if (w > 0.5) {
      ;[b0, b1] = [b1, b0]
      w = 1 - w
    }
    if (w < 0.004) b1 = b0
    s[i * 4] = b0 + 32 * b1
    s[i * 4 + 1] = b1 === b0 ? 0 : w
    s[i * 4 + 2] = (segOf ? segOf(x, y, z, b0) : b0) + 32 * part(x, y, z)
    const f = fem ? fem(x, y, z, n) : 0
    s[i * 4 + 3] = ease ? ease(x, y, z, [n[0] * f, n[1] * f, n[2] * f]) : 0
    m[i * 4] = n[0] * f
    m[i * 4 + 1] = n[1] * f
    m[i * 4 + 2] = n[2] * f
    m[i * 4 + 3] = packAO(ao(x, y, z, n), heavy ? heavy(x, y, z, n) : 0)
  }
  return { pos: mesh.pos, nrm: mesh.nrm, idx: mesh.idx, skin: s, morph: m }
}

// --- procedural carried things --------------------------------------------------------------------------------------
/** A lathe around the right hand's grip axis (bind +z through the fist), as a rigid piece of the hand. */
function handLathe(profile: [number, number][], radial: number, part: (i: number) => number, off: V3 = [0, -0.075, 0]): Piece {
  const g = new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(Math.max(1e-4, r), z)),
    radial,
  )
  // lathe axis is y: turn it onto z, then into the hand's bind frame at the grip
  g.rotateX(Math.PI / 2)
  const m = bindFrames[Bone.handR],
    w = J[Bone.handR]
  const p = g.attributes.position,
    nrm = g.attributes.normal
  const nv = p.count
  const pos = new Float32Array(nv * 3),
    nn = new Float32Array(nv * 3)
  for (let i = 0; i < nv; i++) {
    const l: V3 = [p.getX(i) + off[0], p.getY(i) + off[1], p.getZ(i) + off[2]]
    const q: V3 = [nrm.getX(i), nrm.getY(i), nrm.getZ(i)]
    for (let c = 0; c < 3; c++) {
      pos[i * 3 + c] = w[c] + m[c * 3] * l[0] + m[c * 3 + 1] * l[1] + m[c * 3 + 2] * l[2]
      nn[i * 3 + c] = m[c * 3] * q[0] + m[c * 3 + 1] * q[1] + m[c * 3 + 2] * q[2]
    }
  }
  const idx = Array.from(g.index!.array)
  const s = new Float32Array(nv * 4),
    mo = new Float32Array(nv * 4)
  const rows = profile.length
  for (let i = 0; i < nv; i++) {
    s[i * 4] = Bone.handR * 33
    s[i * 4 + 2] = Bone.handR + 32 * part(i % rows)
    mo[i * 4 + 3] = packAO(1, 0)
  }
  g.dispose()
  return { pos, nrm: nn, idx, skin: s, morph: mo }
}
/** Umbrella in the right hand: a domed canopy with a rolled rim over a thin shaft and a grip below the fist. */
function umbrellaPiece(lod: number): Piece {
  const n = lod >= 2 ? 3 : 6
  const shaft: [number, number][] = [
    [0.0001, -0.1],
    [0.012, -0.095],
    [0.012, 0.02],
    [0.006, 0.03],
    [0.006, 0.565],
  ]
  // outline traversed outward along the underside, round the rim and back over the top to the tip
  const canopy: [number, number][] = [
    [0.03, 0.575],
    [0.49, 0.582],
  ]
  for (let i = n; i >= 0; i--) {
    const t = i / n
    canopy.push([0.5 * Math.sin((t * Math.PI) / 2) ** 0.9 + 0.0001, 0.808 - 0.21 * (1 - Math.cos((t * Math.PI) / 2))])
  }
  canopy.push([0.0001, 0.83])
  return handLathe([...shaft, ...canopy], lod >= 2 ? 8 : 16, (r) => (r < shaft.length ? Part.shaft : Part.canopy))
}
function phonePiece(): Piece {
  const g = new T.BoxGeometry(0.009, 0.148, 0.071)
  const m = bindFrames[Bone.handR],
    w = J[Bone.handR]
  const p = g.attributes.position,
    nr = g.attributes.normal
  const nv = p.count
  const pos = new Float32Array(nv * 3),
    nn = new Float32Array(nv * 3)
  const s = new Float32Array(nv * 4),
    mo = new Float32Array(nv * 4)
  for (let i = 0; i < nv; i++) {
    // on the palm (+x of the right hand's frame), along the fingers
    const l: V3 = [p.getX(i) + 0.024, p.getY(i) - 0.085, p.getZ(i) + 0.005]
    const q: V3 = [nr.getX(i), nr.getY(i), nr.getZ(i)]
    for (let c = 0; c < 3; c++) {
      pos[i * 3 + c] = w[c] + m[c * 3] * l[0] + m[c * 3 + 1] * l[1] + m[c * 3 + 2] * l[2]
      nn[i * 3 + c] = m[c * 3] * q[0] + m[c * 3 + 1] * q[1] + m[c * 3 + 2] * q[2]
    }
    s[i * 4] = Bone.handR * 33
    s[i * 4 + 2] = Bone.handR + 32 * (nr.getX(i) > 0.5 ? Part.screen : Part.phone)
    mo[i * 4 + 3] = packAO(1, 0)
  }
  const idx = Array.from(g.index!.array)
  g.dispose()
  return { pos, nrm: nn, idx, skin: s, morph: mo }
}

// --- geometry ------------------------------------------------------------------------------------------------------
/** Cell sizes per level of detail: body, head, parts. */
const LOD = [
  { body: 0.035, head: 0.015, part: 0.046, fat: 0.003 },
  { body: 0.062, head: 0.03, part: 0.068, fat: 0.01 },
  { body: 0.075, head: 0.04, part: 0.08, fat: 0.018 },
]
const built = new Map<number, { attrs: Record<string, T.BufferAttribute>; index: T.BufferAttribute; triangles: number }>()
/** Everyday clothes are not the body: a top hangs from the shoulders and falls straight past the bust and the small of
 * the back with a little flare, sleeves are wider than the arm, trousers are straight tubes that break over the shoe.
 * The distance from the body out to these shapes is baked per vertex (for the base and the female body) and applied
 * by the shader where that garment is worn. */
function garmentPrims() {
  return {
    top: [
      Object.assign(cone(Bone.chest, 0.05, [0, 1.36, -0.012], [0, 0.85, -0.008], 0.158, 0.168), { zs: 0.69 }),
      ...both((mx, s) => [
        cone(s(Bone.armL), 0.02, mx(lerp3(J[Bone.armL], J[Bone.foreL], 0.1)), mx(J[Bone.foreL]), 0.06, 0.05),
        cone(s(Bone.foreL), 0.02, mx(J[Bone.foreL]), mx(J[Bone.handL]), 0.05, 0.043),
      ]),
    ],
    legs: [
      ...both((mx, s) => [Object.assign(cone(s(Bone.thighL), 0.02, mx([0.094, 0.86, -0.004]), mx([0.1, 0.075, 0.0]), 0.095, 0.058), { zs: 0.95 })]),
      ell(Bone.pelvis, 0.05, [0, 0.9, -0.02], [0.17, 0.1, 0.125]),
    ],
  }
}
const easeStep = 0.002
const q5 = (e: number) => Math.max(0, Math.min(31, Math.round(e / easeStep)))
let fields: ReturnType<typeof modelFields> | null = null
function modelFields() {
  const body = new Field(bodyPrims(0, 0), 0)
  const g = garmentPrims()
  return {
    garmentTop: new Field(g.top),
    garmentLegs: new Field(g.legs),
    body,
    head: new Field(headPrims(0, 0)),
    bodyF: new Field(bodyPrims(1, 0), 0),
    bodyH: new Field(bodyPrims(0, 1), 0),
    headF: new Field(headPrims(1, 0)),
    headH: new Field(headPrims(0, 1)),
    whole: new Field([...bodyPrims(0, 0), ...headPrims(0, 0)].filter((q) => q.op === UNION), 0),
    parts: partDefs(body).map((def) => ({ def, field: new Field(def.prims) })),
  }
}
function build(lod: number) {
  const L = LOD[Math.max(0, Math.min(2, lod))]
  const { body, head, bodyF, bodyH, headF, headH, whole, parts, garmentTop, garmentLegs } = (fields ??= modelFields())
  // the top's ease fades out towards the neck so necklines lie on the collarbones
  const ease = (x: number, y: number, z: number, f: V3) => {
    const taper = sstep(1.43, 1.31, y)
    const top = (px: number, py: number, pz: number) => Math.max(0, -garmentTop.sample(px, py, pz)) * taper
    const legs = (px: number, py: number, pz: number) => Math.max(0, -garmentLegs.sample(px, py, pz))
    return q5(top(x, y, z)) + 32 * q5(top(x + f[0], y + f[1], z + f[2])) + 1024 * q5(legs(x, y, z)) + 32768 * q5(legs(x + f[0], y + f[1], z + f[2]))
  }
  const pieces: Piece[] = []
  const aoBody = (x: number, y: number, z: number, n: V3) => occlusion([whole], x, y, z, n[0], n[1], n[2])
  const bm = polygonize(body, [-0.36, -0.005, -0.2], [0.36, 1.6, 0.3], L.body, L.fat)
  pieces.push(
    finishPiece(
      bm,
      (x, y, z) => skinOf(body, x, y, z),
      () => Part.body,
      aoBody,
      (x, y, z, n) => morphOf(body, bodyF, x, y, z, n),
      (x, y, z, n) => morphOf(body, bodyH, x, y, z, n),
      undefined,
      ease,
    ),
  )
  const hm = polygonize(head, [-0.115, 1.462, -0.135], [0.115, 1.755, 0.13], L.head, L.fat * 0.4)
  pieces.push(
    finishPiece(
      hm,
      (x, y, z) => skinOf(head, x, y, z),
      () => Part.body,
      aoBody,
      (x, y, z, n) => morphOf(head, headF, x, y, z, n),
      (x, y, z, n) => morphOf(head, headH, x, y, z, n),
    ),
  )
  for (const { def, field } of parts) {
    if (lod >= 2 && (def.part === Part.cup || def.part === Part.strap || def.part === Part.tote || def.part === Part.ponytail)) continue
    const mesh = polygonize(field, def.lo, def.hi, def.part === Part.cup ? Math.min(L.part, 0.014) : L.part, L.fat * (def.part === Part.cap ? 0.6 : 0.4))
    const weights = def.weights
    pieces.push(
      finishPiece(
        mesh,
        (x, y, z) => (weights ? weights([x, y, z]) : skinOf(field, x, y, z)),
        () => def.part,
        (x, y, z, n) => occlusion([whole, field], x, y, z, n[0], n[1], n[2]),
        def.morphs ? (x, y, z, n) => morphOf(body, bodyF, x, y, z, n, false) : null,
        def.morphs ? (x, y, z, n) => morphOf(body, bodyH, x, y, z, n, false) : null,
        (_x, _y, _z, b0) => (def.part === Part.hairLong || def.part === Part.ponytail ? Bone.head : b0),
      ),
    )
  }
  pieces.push(umbrellaPiece(lod))
  if (lod < 2) {
    pieces.push(phonePiece())
    pieces.push(
      handLathe(
        [
          [0.042, 0.07],
          [0.043, 0.076],
          [0.038, 0.083],
          [0.0001, 0.083],
        ],
        lod ? 10 : 16,
        () => Part.lid,
        [0.012, -0.075, 0],
      ),
    )
  }
  let nv = 0,
    ni = 0
  for (const p of pieces) {
    nv += p.pos.length / 3
    ni += p.idx.length
  }
  const pos = new Float32Array(nv * 3),
    nrm = new Float32Array(nv * 3),
    skin = new Float32Array(nv * 4),
    morph = new Float32Array(nv * 4)
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
  let v = 0,
    k = 0
  for (const p of pieces) {
    pos.set(p.pos, v * 3)
    nrm.set(p.nrm, v * 3)
    skin.set(p.skin, v * 4)
    morph.set(p.morph, v * 4)
    for (const i of p.idx) index[k++] = i + v
    v += p.pos.length / 3
  }
  const out = {
    attrs: {
      position: new T.BufferAttribute(pos, 3),
      normal: new T.BufferAttribute(nrm, 3),
      skin: new T.BufferAttribute(skin, 4),
      morph: new T.BufferAttribute(morph, 4),
    },
    index: new T.BufferAttribute(index, 1),
    triangles: ni / 3,
  }
  built.set(lod, out)
  return out
}
/** Body, head and every optional part for one level of detail (0 close … 2 far), indexed; built once per page and
 * shared (each call returns a new geometry over the same attributes). */
export function pedestrianGeometry(lod = 0): T.BufferGeometry {
  const b = built.get(lod) ?? build(lod)
  const g = new T.BufferGeometry()
  for (const [name, a] of Object.entries(b.attrs)) g.setAttribute(name, a)
  g.setIndex(b.index)
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.2)
  g.boundingBox = new T.Box3(new T.Vector3(-0.7, -0.05, -0.7), new T.Vector3(0.7, 2.2, 0.9))
  return g
}

// --- motion clips --------------------------------------------------------------------------------------------------
interface Clip {
  kind: MotionKind
  hold: Hold
  frames: number
  /** Seconds per loop for time-driven clips (idle); 0 = driven by the gait phase. */
  period: number
}
const CLIPS: Clip[] = [
  { kind: 'walk', hold: 'none', frames: 32, period: 0 },
  { kind: 'walk', hold: 'umbrella', frames: 32, period: 0 },
  { kind: 'walk', hold: 'phone', frames: 32, period: 0 },
  { kind: 'walk', hold: 'coffee', frames: 32, period: 0 },
  { kind: 'stand', hold: 'none', frames: 48, period: 12 },
  { kind: 'stand', hold: 'umbrella', frames: 48, period: 12 },
  { kind: 'stand', hold: 'phone', frames: 48, period: 12 },
  { kind: 'stand', hold: 'coffee', frames: 48, period: 12 },
  { kind: 'sit', hold: 'none', frames: 48, period: 12 },
  { kind: 'ride', hold: 'none', frames: 32, period: 0 },
]
/** Pose → [moving clip, still clip]. */
const POSE_CLIPS = [
  [0, 4],
  [4, 4],
  [9, 9],
  [8, 8],
  [1, 5],
  [2, 6],
  [3, 7],
]
const WIDTH = BONES * 3
let clipTexture: T.DataTexture | null = null
const clipInfo: T.Vector4[] = []
/** Skinning matrices of every clip frame, half floats, one row per frame (a clip's last row repeats its first so
 * linear filtering wraps the loop). */
function clips() {
  if (clipTexture) return clipTexture
  const rows = CLIPS.reduce((n, c) => n + c.frames + 1, 0)
  const data = new Uint16Array(WIDTH * 4 * rows)
  const sk = new Skeleton()
  const m = new Float32Array(BONES * 12)
  let row = 0
  for (const c of CLIPS) {
    clipInfo.push(new T.Vector4(row, c.frames, c.period, 0))
    for (let f = 0; f <= c.frames; f++) {
      const t = (f % c.frames) / c.frames
      sk.pose({ kind: c.kind, hold: c.hold, phase: c.period ? 0 : t * Math.PI * 2, speed: 1.35, time: c.period * t })
      sk.skin(m)
      for (let i = 0; i < m.length; i++) data[row * WIDTH * 4 + i] = T.DataUtils.toHalfFloat(m[i])
      row++
    }
  }
  clipTexture = new T.DataTexture(data, WIDTH, rows, T.RGBAFormat, T.HalfFloatType)
  clipTexture.minFilter = clipTexture.magFilter = T.LinearFilter
  clipTexture.generateMipmaps = false
  clipTexture.needsUpdate = true
  return clipTexture
}
/** A one-row pose texture written from a live skeleton (the traveller). */
export function livePose(): { texture: T.DataTexture; write(s: Skeleton): void } {
  const data = new Uint16Array(WIDTH * 4)
  const m = new Float32Array(BONES * 12)
  const texture = new T.DataTexture(data, WIDTH, 1, T.RGBAFormat, T.HalfFloatType)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return {
    texture,
    write(s) {
      s.skin(m)
      for (let i = 0; i < m.length; i++) data[i] = T.DataUtils.toHalfFloat(m[i])
      texture.needsUpdate = true
    },
  }
}
let blank: T.DataTexture | null = null
const blankLive = () => (blank ??= livePose().texture)

/** Right-hand grip of the umbrella hold at body scale 1, averaged over the walk. */
export const umbrellaGrip: [number, number, number] = (() => {
  const sk = new Skeleton()
  const g = [0, 0, 0]
  for (let i = 0; i < 8; i++) {
    sk.pose({ kind: 'walk', hold: 'umbrella', phase: (i / 8) * Math.PI * 2, speed: 1.35, time: 0 })
    const p = sk.point(Bone.handR, ...local(Bone.handR, [0, -0.075, 0]))
    for (let c = 0; c < 3; c++) g[c] += p[c] / 8
  }
  return g as [number, number, number]
})()
/** A standalone umbrella (canopy over a dark shaft) with its origin at the grip and the shaft up +y, tinted by
 * instanceColor through a white vertex colour. Use with `new T.MeshStandardMaterial({ vertexColors: true })`. */
export function umbrellaGeometry(): T.BufferGeometry {
  const prof: [number, number][] = []
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    prof.push([0.5 * Math.sin((t * Math.PI) / 2) ** 0.9, 0.8 - 0.21 * (1 - Math.cos((t * Math.PI) / 2))])
  }
  const g = new T.LatheGeometry(
    [[0.0001, 0.82] as [number, number], ...prof, [0.48, 0.585], [0.006, 0.57], [0.006, -0.08], [0.0001, -0.09]].map(([r, y]) => new T.Vector2(r, y)),
    16,
  )
  const n = g.attributes.position.count
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) col.fill(g.attributes.position.getY(i) > 0.58 ? 0.92 : 0.04, i * 3, i * 3 + 3)
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  return g
}

// --- shading -------------------------------------------------------------------------------------------------------
const srgb = (hex: number) => {
  const c = new T.Color(hex)
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`
}
const ramp = (name: string, hex: number[]) => {
  const stops = hex.map(srgb)
  return (
    `vec3 ${name}(float t){t=clamp(t,0.,1.)*${(stops.length - 1).toFixed(1)};` +
    stops
      .slice(0, -1)
      .map((s, i) => `if(t<${(i + 1).toFixed(1)})return mix(${s},${stops[i + 1]},t-${i.toFixed(1)});`)
      .join('') +
    `return ${stops.at(-1)};}`
  )
}
const pick = (name: string, hex: number[]) => `vec3 ${name}(int i){${hex.map((h, i) => `if(i==${i})return ${srgb(h)};`).join('')}return ${srgb(hex[0])};}`
const skinTones = [0xefd5c5, 0xe2bea6, 0xd0a58a, 0xb98c6e, 0x9d7155, 0x7e563e, 0x5f402e, 0x42291e]
const hairColours = [0x15110f, 0x2b1d15, 0x47301f, 0x6b4a30, 0x8f6b45, 0xb99363, 0x7a3a22, 0x8e8b87, 0xcdcac3]
const shoeColours = [0x161616, 0xe7e5df, 0x3a2416, 0x1b2233, 0x9a9890, 0x5b3a22, 0x0d0d0d, 0x7a1d1d]
const irisColours = [0x2a1a10, 0x4a2e1a, 0x3b4a5a, 0x4d5a3a]

/** Outfit decoding and the garment layer at a bind-pose point; shared by the vertex (inflation, visibility) and
 * fragment (colour, relief) stages. */
const outfitGLSL = /* glsl */ `
#define L_SKIN 0
#define L_TOP 1
#define L_BOTTOM 2
#define L_SHOE 3
#define L_HAIR 4
#define L_COAT 5
#define L_INNER 6
#define L_SOCK 7
#define L_SOLE 8
#define L_ACC 9
#define L_STRAP 10
#define L_DARK 11
#define L_EYE 12
#define L_IRIS 13
#define L_LIP 14
#define L_BROW 15
#define L_BELT 16
#define L_SCREEN 17
#define L_CUP 18
#define L_LID 19
#define L_CANOPY 20
#define L_SHAFT 21
struct Outfit {
  int hair; int recede; int facial; int coatKind; int bag; int iris;
  bool skirt; bool coat; bool open; bool backpack; bool hat;
  float sleeve; float leg; float coatLen;
  int top; int bottom; int shoe; int pattern; int shoeColour;
};
Outfit crowdOutfit(float style, float dp, float bp){
  int s = int(style + .5), d = int(dp + .5), b = int(bp + .5);
  Outfit o;
  int hs = s & 3;
  o.hat = hs == 3;
  o.skirt = (s & 4) != 0;
  o.backpack = (s & 32) != 0;
  o.coat = (s & 128) != 0;
  o.shoeColour = (s >> 8) & 7;
  int sl = d & 15, lg = (d >> 4) & 15, cl = (d >> 8) & 15;
  o.sleeve = sl > 0 ? float(sl) / 15. : ((s & 8) != 0 ? 1. : .3);
  o.leg = lg > 0 ? float(lg) / 15. : ((s & 16) != 0 ? .42 : (o.skirt ? .45 : 1.));
  o.coatLen = cl > 0 ? float(cl) / 15. : .2;
  o.top = (d >> 12) & 7; o.bottom = (d >> 15) & 7; o.shoe = (d >> 18) & 7; o.pattern = (d >> 21) & 7;
  int h = b & 15;
  o.hair = h > 0 ? h : (hs == 1 ? 4 : hs == 2 ? 5 : 2);
  o.recede = (b >> 4) & 3; o.facial = (b >> 6) & 3; o.coatKind = (b >> 8) & 3; o.open = ((b >> 10) & 1) != 0;
  o.bag = (s & 64) != 0 ? 1 + ((b >> 11) & 3) : 0;
  o.iris = (b >> 13) & 3;
  return o;
}
// hairline height around the skull (a: angle from the front, 0…π), raised at the front by recession
// skin above the neckline (front: crew, open collar or v; back: the nape), shirt collars excepted
bool crowdNeckSkin(Outfit o, vec3 p){
  float ax = abs(p.x);
  if ((o.top == 1 || o.top == 5) && p.z < .03 && p.y < 1.475) return false;
  if (p.z > 0.) return p.y > (o.top == 1 || o.top == 4 ? 1.39 + ax * 1.6 : 1.428 + ax * .4);
  return p.y > 1.452 + ax * .3;
}
float crowdHairline(float a, int recede){
  float y = mix(1.668, 1.652, smoothstep(0., .75, a));
  y = mix(y, 1.6, smoothstep(.95, 1.28, a));
  y = mix(y, 1.627, smoothstep(1.32, 1.58, a));
  y = mix(y, 1.565, smoothstep(1.75, 2.6, a));
  return y + float(recede) * .016 * (1. - smoothstep(.3, 1.2, a));
}
float crowdHairAbove(vec3 p, Outfit o){
  vec3 q = p - vec3(0., 1.637, -.012);
  float a = abs(atan(q.x, q.z));
  if (o.hair == 8) return (a > 1.05 && p.y < 1.665) ? p.y - crowdHairline(a, 0) : -1.;
  // ears stay clear of short hair, fading over a few millimetres rather than cutting
  float ear = o.hair != 4 && p.y < 1.645 ? .03 * smoothstep(.074, .082, abs(q.x)) : 0.;
  return p.y - crowdHairline(a, o.recede) - ear;
}
int crowdLayer(Outfit o, int seg, int part, vec3 p){
  if (part != 0) {
    if (part == 1 || part == 2 || part == 3) return L_HAIR;
    if (part == 4) return L_ACC;
    if (part == 5) return L_BOTTOM;
    if (part == 6) return L_COAT;
    if (part == 7 || part == 8 || part == 12) return L_ACC;
    if (part == 16) return L_STRAP;
    if (part == 9) return L_CANOPY;
    if (part == 13) return L_SHAFT;
    if (part == 10) return L_DARK;
    if (part == 14) return L_SCREEN;
    if (part == 11) return L_CUP;
    if (part == 15) return L_LID;
    return L_ACC;
  }
  float ax = abs(p.x);
  if (seg == 4) return crowdHairAbove(p, o) > 0. ? L_HAIR : L_SKIN;
  bool arm = seg >= 13;
  float coatBottom = mix(.98, .46, o.coatLen);
  if (seg == 3) {
    if (o.coat && p.y < 1.49 && (p.z < .02 || !o.open)) return L_COAT;
    return o.top != 6 && !crowdNeckSkin(o, p) ? L_TOP : L_SKIN;
  }
  if (arm) {
    if (seg == 15 || seg == 18) return L_SKIN;
    float a = clamp((1.4 - p.y) / .528, 0., 1.1);
    if (o.coat && a < .985) return L_COAT;
    if (a < o.sleeve * .985) return L_TOP;
    return L_SKIN;
  }
  // torso and legs by height: the coat, the top down to its hem, then the bottoms, socks and shoes
  // a long coat's skirt is its own surface, so the coat proper stops at the hips; an open coat shows the top between
  // its fronts (the fragment draws the opening a little narrower, so the step of the coat's edge reads as a lapel)
  if (o.coat && p.y > (o.coatLen > .32 ? max(coatBottom, .86) : coatBottom)) {
    bool front = p.z > .02 && ax < .03 + max(0., p.y - 1.2) * .3 - CROWD_EDGE && p.y > .9;
    if (!(o.open && front)) return L_COAT;
  }
  float hem = (o.top == 1 || o.top == 4) && o.bottom != 3 && !o.skirt ? 1. : .9 - .03 * float(o.top == 2 || o.top == 3);
  if (p.y > hem) {
    if (crowdNeckSkin(o, p)) return L_SKIN;
    if (o.top == 6 && ax > .09 && p.y > 1.33) return L_SKIN;
    return L_TOP;
  }
  if (hem > .95 && p.y > .975) return L_BELT;
  if (o.skirt) {
    if (p.y > .78) return L_BOTTOM;
    if (o.bottom == 5 && p.y > .085) return L_SOCK;
  } else if (p.y > mix(.86, .074, o.leg) && !(p.y < .105 && p.z > .035)) return L_BOTTOM;
  float shoeTop = o.shoe == 2 ? .17 : .095 + .022 * smoothstep(-.02, -.07, p.z);
  if (p.y < shoeTop) return p.y < (o.shoe == 1 ? .012 : .022) ? L_SOLE : L_SHOE;
  if (p.y < .14 && !o.skirt && o.leg < .95) return L_SOCK;
  return L_SKIN;
}
bool crowdShown(Outfit o, int part, float pose){
  if (part == 0) return true;
  if (part == 1) return o.hair == 4 && !o.hat;
  if (part == 2) return o.hair == 5 && !o.hat;
  if (part == 3) return o.hair == 6;
  if (part == 4) return o.hat;
  if (part == 5) return o.skirt;
  if (part == 6) return o.coat && o.coatLen > .32;
  if (part == 7 || part == 16) return o.backpack;
  if (part == 8) return o.bag == 1;
  if (part == 12) return o.bag == 2;
  if (part == 9 || part == 13) return abs(pose - 4.) < .5;
  if (part == 10 || part == 14) return abs(pose - 5.) < .5;
  if (part == 11 || part == 15) return abs(pose - 6.) < .5;
  return false;
}
`

const vertexHead = /* glsl */ `
#define CROWD_EDGE 0.
attribute vec4 skin;
attribute vec4 morph;
attribute vec4 gait;
attribute vec3 bottom;
attribute vec2 tone;
attribute float style;
attribute vec4 dress;
attribute vec4 build;
uniform float lifeTime;
uniform sampler2D crowdClips;
uniform sampler2D crowdLive;
uniform vec4 crowdTexel;
uniform vec4 crowdClip[${CLIPS.length}];
uniform vec2 crowdPose[${POSE_CLIPS.length}];
${outfitGLSL}
mat4 crowdRows(vec4 a, vec4 b, vec4 c){ return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
mat4 crowdClipBone(float row, int b){
  float y = (row + .5) * crowdTexel.y, x = (float(b * 3) + .5) * crowdTexel.x;
  return crowdRows(texture2D(crowdClips, vec2(x, y)), texture2D(crowdClips, vec2(x + crowdTexel.x, y)), texture2D(crowdClips, vec2(x + 2. * crowdTexel.x, y)));
}
float cRowA, cRowB, cMix; bool cLive;
mat4 crowdBone(int b){
  if (cLive) {
    float x = (float(b * 3) + .5) * crowdTexel.z;
    return crowdRows(texture2D(crowdLive, vec2(x, .5)), texture2D(crowdLive, vec2(x + crowdTexel.z, .5)), texture2D(crowdLive, vec2(x + 2. * crowdTexel.z, .5)));
  }
  if (cMix > .999) return crowdClipBone(cRowA, b);
  if (cMix < .001) return crowdClipBone(cRowB, b);
  return crowdClipBone(cRowB, b) * (1. - cMix) + crowdClipBone(cRowA, b) * cMix;
}
// Bind-pose shape of this person (morphs, garment thickness, hems, hidden parts), skinned and scaled.
vec3 crowdVertex(out vec3 nrm, out Outfit o, out float ao){
  cLive = gait.z < -.5;
  int pi = int(clamp(gait.z, 0., ${(POSE_CLIPS.length - 1).toFixed(1)}) + .5);
  vec2 pc = crowdPose[pi];
  vec4 ca = crowdClip[int(pc.x + .5)], cb = crowdClip[int(pc.y + .5)];
  float ph = gait.x / 6.2831853;
  cRowA = ca.x + (ca.z > 0. ? fract(lifeTime / ca.z + ph) : fract(ph)) * ca.y;
  cRowB = cb.x + (cb.z > 0. ? fract(lifeTime / cb.z + ph) : fract(ph)) * cb.y;
  cMix = clamp(gait.y, 0., 1.);
  o = crowdOutfit(style, dress.w, build.w);
  float sp = floor(skin.z / 32. + .001);
  int seg = int(skin.z - sp * 32. + .5), part = int(sp + .5);
  float packed = morph.w;
  float aoq = floor(packed / 2048.);
  ao = aoq / 127.;
  float heavy = (packed - aoq * 2048.) / 2047. * .16 - .08;
  vec3 p = position + morph.xyz * build.x + normal * heavy * build.y;
  // garment ease (bridging the bust, straight trouser legs), only where that garment is worn
  float ep = skin.w;
  float bf = floor(ep / 32768.); ep -= bf * 32768.;
  float bb = floor(ep / 1024.); ep -= bb * 1024.;
  float tf = floor(ep / 32.); float tb = ep - tf * 32.;
  float easeTop = mix(tb, tf, build.x) * ${easeStep.toFixed(3)}, easeLegs = mix(bb, bf, build.x) * ${easeStep.toFixed(3)};
  int layer = crowdLayer(o, seg, part, position);
  if (part == 0) {
    float kt = o.top == 0 ? .8 : o.top == 1 ? .95 : o.top == 3 ? 1.15 : o.top == 4 || o.top == 5 ? .85 : o.top == 6 ? .7 : 1.;
    float kb = o.bottom == 0 ? .75 : o.bottom == 3 ? 1.1 : o.bottom == 4 || o.bottom == 5 ? 0. : 1.;
    if (layer == L_TOP) p += normal * easeTop * kt;
    else if (layer == L_COAT) p += normal * (easeTop * 1.15 + (o.coatKind == 2 ? .024 : .01));
    else if (layer == L_BOTTOM) p += normal * easeLegs * kb;
  }
  if (seg == 4 && part == 0) {
    float above = crowdHairAbove(position, o);
    float t = o.hair == 1 ? .002 : o.hair == 2 ? .007 : o.hair == 3 ? .013 : o.hair == 7 ? .028 : o.hair == 8 ? .004 : .008;
    if (o.hat) t = min(t, .004);
    p += normal * t * smoothstep(0., .022, above);
  }
  // garments over the hips end at their own hem: squash what lies below it
  if (part == 5 || part == 6) {
    // the cone's own radius line, so the shortened hem is the cone's section there
    float hemY = part == 6 ? mix(.98, .46, o.coatLen) : mix(.9, .5, o.leg);
    float top = part == 6 ? .98 : .97, bot = part == 6 ? .46 : .5, r0 = part == 6 ? .19 : .168, r1 = part == 6 ? .226 : .25;
    float cz = -.01;
    if (p.y < hemY) {
      float rAt = r0 + (r1 - r0) * (top - p.y) / (top - bot), rHem = r0 + (r1 - r0) * (top - hemY) / (top - bot);
      p.xz = vec2(0., cz) + (p.xz - vec2(0., cz)) * rHem / rAt;
      p.y = hemY;
    }
  }
  // live poses name the held thing in gait.y
  if (!crowdShown(o, part, cLive ? gait.y : gait.z)) p = vec3(0., 1.2, -.02);
  // age: a little stoop above the waist
  if (build.z > .6 && (seg == 1 || seg == 2 || seg == 3 || seg == 4 || seg >= 13 || part == 1 || part == 7)) {
    float a = (build.z - .6) * .32;
    vec3 c = vec3(0., 1.07, -.012);
    vec3 q = p - c;
    p = c + vec3(q.x, q.y * cos(a) - q.z * sin(a), q.y * sin(a) + q.z * cos(a));
  }
  float bones = skin.x;
  int b1 = int(floor(bones / 32. + .001));
  int b0 = int(bones - float(b1) * 32. + .5);
  float w = skin.y;
  mat4 M = crowdBone(b0);
  if (w > 0.) M = M * (1. - w) + crowdBone(b1) * w;
  nrm = normalize(mat3(M) * normal);
  float sc = gait.w > .01 ? gait.w : 1.;
  return (M * vec4(p, 1.)).xyz * sc;
}
float crowdPack(vec3 c){
  vec3 s = clamp(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 0., 1.);
  return floor(s.r * 255. + .5) * 65536. + floor(s.g * 255. + .5) * 256. + floor(s.b * 255. + .5);
}
`
const varyings = /* glsl */ `
varying vec3 vBind;
varying float vAO;
flat varying vec2 vCrowd;
flat varying vec4 vColA;
flat varying vec4 vColB;
flat varying vec4 vMisc;
`
const vertexMain = /* glsl */ `
vec3 objectNormal;
Outfit crowdO;
float crowdAO;
vec3 crowdPos = crowdVertex(objectNormal, crowdO, crowdAO);
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif
vBind = position;
vCrowd = vec2(float(int(skin.z + .5) % 32), floor(skin.z / 32. + .001));
vAO = crowdAO;
#ifdef USE_INSTANCING_COLOR
vColA.x = crowdPack(instanceColor.rgb);
#else
vColA.x = 3816538.;
#endif
vColA.y = crowdPack(dot(bottom, vec3(1.)) > 0. ? bottom : vec3(.05, .06, .09));
vColA.zw = dress.xy;
vColB = vec4(dress.z, dress.w, build.w, style);
vMisc = vec4(tone, gait.z, build.z);
`

const fragmentPars = /* glsl */ `
#define CROWD_EDGE .006
uniform float lifeWet;
uniform float lifeNight;
${varyings}
${outfitGLSL}
${ramp('crowdSkin', skinTones)}
${pick('crowdHairC', hairColours)}
${pick('crowdShoeC', shoeColours)}
${pick('crowdIrisC', irisColours)}
vec3 crowdLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 crowdUnpack(float v){
  float r = floor(v / 65536.), g = floor((v - r * 65536.) / 256.), b = v - r * 65536. - g * 256.;
  return crowdLin(vec3(r, g, b) / 255.);
}
float crowdH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
int cLayer; Outfit cO; float cFabricRough; float cRelief;
`
// After color_fragment: choose the garment layer and its colour; pattern and wear on fabric.
const surface = /* glsl */ `
cO = crowdOutfit(vColB.w, vColB.y, vColB.z);
int cSeg = int(vCrowd.x + .5), cPart = int(vCrowd.y + .5);
cLayer = crowdLayer(cO, cSeg, cPart, vBind);
vec3 cTop = crowdUnpack(vColA.x), cBottom = crowdUnpack(vColA.y);
vec3 cCoat = vColA.z > 0. ? crowdUnpack(vColA.z) : cTop * .55;
vec3 cInner = vColA.w > 0. ? crowdUnpack(vColA.w) : vec3(.62, .62, .6);
vec3 cAcc = vColB.x > 0. ? crowdUnpack(vColB.x) : vec3(.035, .033, .032);
vec3 cSkinC = crowdSkin(vMisc.x);
int cHairI = int(clamp(vMisc.y, 0., 1.) * 8.999);
vec3 cHairC = crowdHairC(cHairI);
vec3 c = cSkinC;
cFabricRough = .85;
vec3 bp = vBind;
float cn = vnoise(bp.xy * 31. + bp.z * 17.);
if (cSeg == 4 && cPart == 0) {
  // the face says little: one skin tone, eyes as soft shade in shallow sockets, a hint of lip and brow, and a
  // hairline that fades over a few millimetres
  c = cSkinC;
  float ax = abs(bp.x);
  vec2 e = vec2(ax - .031, bp.y - 1.6155);
  float front = smoothstep(.066, .08, bp.z);
  c *= 1. - .22 * front * (1. - smoothstep(.005, .014, length(e * vec2(1., 1.7))));
  c = mix(c, crowdIrisC(cO.iris) * .7, .35 * front * (1. - smoothstep(.0028, .0052, length(e))) * step(.083, bp.z));
  float by = 1.634 + .004 * sin(3.1416 * clamp((ax - .012) / .042, 0., 1.));
  c = mix(c, cHairC * .85, .3 * front * (1. - smoothstep(.0018, .0042, abs(bp.y - by))) * smoothstep(.01, .016, ax) * (1. - smoothstep(.046, .056, ax)));
  c *= mix(vec3(1.), vec3(.95, .86, .86), front * (1. - smoothstep(.75, 1.2, length(vec2(bp.x / .022, (bp.y - 1.5465) / .0105)))));
  if (cO.facial > 0) {
    float jaw = smoothstep(1.6, 1.585, bp.y + ax * .25) * smoothstep(.02, .05, bp.z + .03) * smoothstep(1.49, 1.51, bp.y);
    c = mix(c, cHairC * .8, jaw * (cO.facial == 1 ? .25 : cO.facial == 2 ? .55 : .8) * (.75 + .25 * cn));
  }
  float hm = smoothstep(-.002, .006, crowdHairAbove(bp, cO));
  c = mix(c, cHairC * (.82 + .3 * vnoise(vec2(atan(bp.x, bp.z + .012) * 40., bp.y * 9.))), hm);
  cFabricRough = mix(.62, .5, hm);
} else if (cLayer == L_SKIN) {
  c = cSkinC;
  if (cSeg == 4 && cO.facial > 0) {
    float jaw = smoothstep(1.6, 1.585, bp.y + abs(bp.x) * .25) * smoothstep(.02, .05, bp.z + .03) * smoothstep(1.49, 1.51, bp.y);
    float beard = cO.facial == 1 ? .28 : cO.facial == 2 ? .62 : .88;
    c = mix(c, cHairC * .8, jaw * beard * (.75 + .25 * cn));
  }
  cFabricRough = .62;
} else if (cLayer == L_TOP || cLayer == L_INNER) {
  c = cLayer == L_TOP ? cTop : cInner;
  if (cO.pattern == 1 && cLayer == L_TOP) c *= .78 + .32 * step(.5, fract(bp.y * 38.));
  if (cO.pattern == 2 && cLayer == L_TOP) c *= .74 + .16 * step(.5, fract(bp.y * 22.)) + .14 * step(.5, fract((bp.x + bp.z) * 22.));
  if (cO.pattern == 3) c *= .9 + .2 * cn;
  cFabricRough = .95;
} else if (cLayer == L_BOTTOM) {
  c = cBottom;
  // denim: fades on the thighs and knees, darker in the creases
  if (cO.bottom == 0 && cPart == 0) c *= mix(1., 1.22, smoothstep(.75, .55, abs(bp.y - .62) * 8.) * smoothstep(.0, .05, bp.z)) * (.92 + .16 * cn);
  cFabricRough = cO.bottom == 4 ? .7 : .92;
} else if (cLayer == L_COAT) {
  c = cCoat;
  cFabricRough = cO.coatKind == 1 ? .42 : cO.coatKind == 2 ? .5 : .9;
} else if (cLayer == L_SHOE) {
  c = crowdShoeC(cO.shoeColour);
  cFabricRough = cO.shoe == 1 || cO.shoe == 2 ? .38 : .7;
} else if (cLayer == L_SOLE) {
  c = cO.shoe == 1 || cO.shoe == 2 ? vec3(.025) : vec3(.72, .7, .66);
  cFabricRough = .6;
} else if (cLayer == L_SOCK) {
  c = cO.skirt && cO.bottom == 5 ? vec3(.02, .02, .022) : (cHairI % 2 == 0 ? vec3(.75, .74, .71) : vec3(.03));
} else if (cLayer == L_HAIR) {
  c = cHairC * (.82 + .3 * vnoise(vec2(atan(bp.x, bp.z + .012) * 40., bp.y * 9.)));
  cFabricRough = .5;
} else if (cLayer == L_EYE) { c = vec3(.42, .4, .38); cFabricRough = .2; }
else if (cLayer == L_IRIS) { c = length(vec2(abs(bp.x) - .031, bp.y - 1.616)) < .0026 ? vec3(.01) : crowdIrisC(cO.iris); cFabricRough = .15; }
else if (cLayer == L_LIP) { c = cSkinC * vec3(.86, .62, .62); cFabricRough = .45; }
else if (cLayer == L_BROW) { c = mix(cSkinC, cHairC * .75, .62); }
else if (cLayer == L_BELT) { c = vec3(.06, .04, .03); cFabricRough = .45; }
else if (cLayer == L_ACC) { c = cAcc; cFabricRough = cPart == 4 ? .9 : .6; }
else if (cLayer == L_STRAP) { c = cAcc * .5; }
else if (cLayer == L_DARK || cLayer == L_SHAFT) { c = vec3(.02); cFabricRough = .3; }
else if (cLayer == L_SCREEN) { c = vec3(.01); cFabricRough = .08; }
else if (cLayer == L_CUP) { c = cHairI % 3 == 0 ? vec3(.62, .58, .55) : vec3(.38, .25, .14); cFabricRough = .7; }
else if (cLayer == L_LID) { c = vec3(.55, .55, .53); cFabricRough = .4; }
else if (cLayer == L_CANOPY) { c = cAcc; cFabricRough = .5; }
// rain soaks fabric and hair (darker); shells bead and shine
float cAbsorb = cLayer == L_CANOPY || (cLayer == L_COAT && cO.coatKind == 1) || cLayer == L_SKIN || cLayer >= L_EYE ? 0. : 1.;
c *= 1. - lifeWet * (.22 * cAbsorb + .06);
diffuseColor.rgb = c;
`
const roughness = /* glsl */ `
roughnessFactor = cFabricRough;
if (cLayer == L_CANOPY || (cLayer == L_COAT && cO.coatKind == 1)) roughnessFactor = mix(roughnessFactor, .12, lifeWet);
// soaked cotton and wool darken but stay matte; skin, hair and leather pick up a sheen
else if (cLayer == L_SKIN || cLayer == L_HAIR || cLayer == L_SHOE || cLayer == L_SOLE) roughnessFactor = mix(roughnessFactor, roughnessFactor * .7, lifeWet);
`
// Relief as a height field over the bind pose (folds at the joints, hems, seams, knit and twill), turned into a
// bumped normal with screen-space derivatives taken in uniform control flow.
const normalChunk = /* glsl */ `
{
  vec3 q = vBind;
  float h = 0.;
  float ax = abs(q.x);
  bool cloth = cLayer == L_TOP || cLayer == L_BOTTOM || cLayer == L_COAT || cLayer == L_INNER;
  if (cloth) {
    float w = vnoise(q.xz * 23. + q.y * 7.);
    // horizontal creases: elbows, knees (behind), the crotch and hips, sleeve and trouser stacking
    float band = sin(q.y * 150. + w * 5.) * .5 + .5;
    float m = 0.;
    m += smoothstep(.07, .0, abs(q.y - 1.12)) * step(.12, ax);
    m += smoothstep(.06, .0, abs(q.y - .5)) * step(.04, ax) * (.6 + .4 * step(q.z, .0));
    m += smoothstep(.1, .0, abs(q.y - .82)) * smoothstep(.15, .0, ax);
    m += smoothstep(.06, .0, abs(q.y - mix(.86, .074, cO.leg)) - .03) * step(ax, .2) * step(q.y, .5);
    m += smoothstep(.05, .0, abs(q.y - .92)) * step(.08, ax) * step(.15, ax) * .5;
    h += band * m * .0016;
    // waist drape and back folds of tops and coats
    if (cLayer != L_BOTTOM) h += smoothstep(.12, .0, abs(q.y - 1.0)) * sin(q.x * 60. + w * 4.) * .0008;
    // side seams
    h -= smoothstep(.004, .0, abs(abs(q.z + .01) - .0)) * step(.05, ax) * .0006;
    // knit or twill texture
    h += (cO.bottom == 0 && cLayer == L_BOTTOM ? fract((q.y + q.x * .6) * 420.) : vnoise(q.xy * 900.)) * .00018;
  }
  // hems: a raised rolled edge at sleeve ends and trouser cuffs
  if ((cLayer == L_TOP || cLayer == L_COAT) && ax > .15) h += smoothstep(.012, .0, abs((1.4 - q.y) / .528 - (cLayer == L_COAT ? .985 : cO.sleeve * .985)) * .528) * .0012;
  if (cLayer == L_HAIR) h += vnoise(vec2(atan(q.x, q.z + .012) * 60., q.y * 18.)) * .0015;
  if (cLayer == L_SHOE) h += smoothstep(.006, .0, abs(q.y - .03)) * .0006;
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  normal = normalize(abs(det) * normal - grad);
  cRelief = h;
}
`
const materialChunk = /* glsl */ `
if (cLayer == L_TOP || cLayer == L_BOTTOM || cLayer == L_INNER || cLayer == L_SOCK || (cLayer == L_COAT && cO.coatKind != 1) || (cLayer == L_ACC && cPart == 4)) {
  material.specularColor *= .1;
  material.specularF90 = .15;
} else if (cLayer == L_SKIN || cLayer == L_HAIR) {
  material.specularColor *= .55;
  material.specularF90 = .6;
}
`
const emissive = /* glsl */ `
if (cLayer == L_SCREEN) totalEmissiveRadiance += vec3(.55, .7, 1.) * (.6 + 1.6 * lifeNight);
`
// AO from the field in the creases the shadow map cannot resolve: mostly on ambient, a little on direct light.
const occlusionChunk = /* glsl */ `
{
  float a = mix(1., vAO, .92);
  reflectedLight.indirectDiffuse *= a;
  reflectedLight.indirectSpecular *= a;
  reflectedLight.directDiffuse *= mix(1., a, .35);
}
`

function setUniforms(s: { uniforms: Record<string, T.IUniform> }, u: LifeUniforms, live: T.Texture) {
  const tex = clips()
  s.uniforms.lifeTime = u.lifeTime
  s.uniforms.crowdClips = { value: tex }
  s.uniforms.crowdLive = { value: live }
  s.uniforms.crowdTexel = { value: new T.Vector4(1 / WIDTH, 1 / tex.image.height, 1 / WIDTH, 1) }
  s.uniforms.crowdClip = { value: clipInfo }
  s.uniforms.crowdPose = { value: POSE_CLIPS.map(([a, b]) => new T.Vector2(a, b)) }
}

/** The crowd's lit material: one per mesh (`live` is the traveller's own pose texture; crowds leave it out). Set
 * `mesh.customDepthMaterial = crowdDepthMaterial(u)` so shadows follow the pose (crowdMesh does both). */
export function crowdMaterial(u: LifeUniforms, live?: T.Texture): T.MeshStandardMaterial {
  const material = new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0 })
  const tex = live ?? blankLive()
  return lifeShade(
    material,
    u,
    {
      key: 'crowd-3',
      fragmentPars,
      surface,
      roughness,
      normal: normalChunk,
      material: materialChunk,
      emissive,
    },
    {
      pre: (shader) => {
        setUniforms(shader, u, tex)
        shader.uniforms.lifeWet = u.lifeWet
        shader.uniforms.lifeNight = u.lifeNight
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\n' + vertexHead + varyings)
          .replace('#include <beginnormal_vertex>', vertexMain)
          .replace('#include <begin_vertex>', 'vec3 transformed = crowdPos;')
      },
      post: (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + occlusionChunk)
      },
    },
  )
}
export function crowdDepthMaterial(u: LifeUniforms, live?: T.Texture): T.MeshDepthMaterial {
  const material = new T.MeshDepthMaterial()
  const tex = live ?? blankLive()
  material.onBeforeCompile = (shader) => {
    setUniforms(shader, u, tex)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + vertexHead)
      .replace('#include <begin_vertex>', 'vec3 crowdN; Outfit crowdO; float crowdAO; vec3 transformed = crowdVertex(crowdN, crowdO, crowdAO);')
  }
  material.customProgramCacheKey = () => 'life-crowd-depth-3'
  return material
}

/** Triangles of one person at a level of detail, every optional part included. */
export function pedestrianTriangles(lod = 0) {
  return (built.get(lod) ?? build(lod)).triangles
}

/** An InstancedMesh with every per-instance attribute allocated (gait dynamic), the depth material for posed
 * shadows, and frustum culling off (instances span the city). Per instance: instanceColor (top), `gait` (phase,
 * moving 0…1, Pose, scale), `bottom` (linear RGB), `tone` (skin 0 light … 1 dark, hair colour 0…1), `style` (Style
 * bits), `dress` (coat, inner and accessory colours as 0xRRGGBB sRGB, Dress fields), `build` (femininity, mass −1…1,
 * age 0…1, Build fields). */
export function crowdMesh(u: LifeUniforms, capacity: number, lod = 0, live?: T.Texture): T.InstancedMesh {
  const geometry = pedestrianGeometry(lod)
  geometry.setAttribute('gait', new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('bottom', new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3))
  geometry.setAttribute('tone', new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2))
  geometry.setAttribute('style', new T.InstancedBufferAttribute(new Float32Array(capacity), 1))
  geometry.setAttribute('dress', new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4))
  geometry.setAttribute('build', new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4))
  const mesh = new T.InstancedMesh(geometry, crowdMaterial(u, live), capacity)
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
  mesh.customDepthMaterial = crowdDepthMaterial(u, live)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.count = 0
  return mesh
}
