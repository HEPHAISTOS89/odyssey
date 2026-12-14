/** Shared body/vehicle dimensions so separately built models line up (metres, model space:
 * origin on the ground, +z forward, +x = the model's own left, y up). */
export const bike = {
  wheelR: 0.34,
  wheelbase: 1.02,
  /** Bottom bracket (crank axle) centre. */
  crank: [0, 0.29, -0.06] as const,
  /** Crank arm length. */
  pedal: 0.17,
  /** Top of the saddle, where the rider's pelvis rests. */
  seat: [0, 0.96, -0.3] as const,
  /** Left grip; the right grip mirrors x. */
  bars: [0.22, 1.02, 0.4] as const,
}

/** Lamp channels read from the `lamp` vertex attribute by vehicleMaterial (see materials.ts). */
export const Lamp = {
  none: 0,
  head: 1,
  tail: 2,
  brake: 3,
  left: 4,
  right: 5,
  marker: 6,
  night: 7,
  /** Direct channels: emission = glow × signal.x/y/z/w (traffic and pedestrian signal heads). */
  sigX: 8,
  sigY: 9,
  sigZ: 10,
  sigW: 11,
} as const

// ---------------------------------------------------------------------------------------------------------------
// People. One skeleton for the crowd and the traveller, in figure space (origin on the ground between the feet,
// +z facing, +x the figure's own left, y up) for a body 1.73 m tall at scale 1. The solver below is plain math
// (no Three.js) so the gait can be checked in Node; humans.ts bakes it into clips for the GPU and figure.ts runs it
// live for the traveller, so both walk the same way.

export const Bone = {
  pelvis: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  thighL: 5,
  shinL: 6,
  footL: 7,
  toeL: 8,
  thighR: 9,
  shinR: 10,
  footR: 11,
  toeR: 12,
  armL: 13,
  foreL: 14,
  handL: 15,
  armR: 16,
  foreR: 17,
  handR: 18,
} as const
export const BONES = 19
export const boneParent: readonly number[] = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 2, 13, 14, 2, 16, 17]
type V3 = readonly [number, number, number]
const left: V3[] = [
  [0.09, 0.915, 0], // hip
  [0.092, 0.495, 0.008], // knee
  [0.094, 0.085, -0.018], // ankle
  [0.096, 0.024, 0.122], // ball of the foot
  // arms in a slight A (BIND_ABDUCT outward) so they never touch the torso in the bind pose
  [0.178, 1.4, -0.03], // shoulder
  [0.2346, 1.1203, -0.045], // elbow
  [0.2852, 0.872, -0.026], // wrist
]
/** Outward angle of the arms in the bind pose. */
export const BIND_ABDUCT = 0.2
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]]
/** Joint (bone origin) positions in the bind pose; arms hang at the sides, feet flat. */
export const joints: readonly V3[] = [
  [0, 0.95, 0],
  [0, 1.07, -0.012],
  [0, 1.26, -0.022],
  [0, 1.455, -0.03],
  [0, 1.56, -0.012],
  left[0],
  left[1],
  left[2],
  left[3],
  mirror(left[0]),
  mirror(left[1]),
  mirror(left[2]),
  mirror(left[3]),
  left[4],
  left[5],
  left[6],
  mirror(left[4]),
  mirror(left[5]),
  mirror(left[6]),
]
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const THIGH = dist(left[0], left[1])
export const SHIN = dist(left[1], left[2])
export const UPPER_ARM = dist(left[4], left[5])
export const FOREARM = dist(left[5], left[6])
/** Sole contact points relative to the ground under the ankle: heel and ball. */
export const HEEL_Z = -0.07
export const BALL_Z = left[3][2]
/** Height of the top of the head at scale 1. */
export const STATURE = 1.73

/** Metres per walk cycle (two steps) at scale 1: advance the phase by 2π · metres / (stride · scale) and the
 * planted foot stays put. Cadence, not stride, follows speed. */
export const walkStride = 1.42

/** Build of one person from their seeded look (deterministic): femininity 0…1, height scale, mass −1 (slight) …
 * 1 (heavy), age 0 (18) … 1 (80). Pure so the crowd simulation can derive the stride from it. */
export interface Physique {
  fem: number
  scale: number
  mass: number
  age: number
}
const unit = (h: number, shift: number) => ((h >>> shift) & 1023) / 1023
export function physique(look: number): Physique {
  const h = Math.imul((look ^ 0x27d4eb2d) >>> 0, 0x165667b1) >>> 0
  const g = Math.imul((h ^ (h >>> 15)) >>> 0, 0x2c1b3c6d) >>> 0
  const female = (h & 1) === 1
  const fem = female ? 0.82 + 0.18 * unit(g, 0) : 0.15 * unit(g, 0) ** 2
  // sum of three uniforms ≈ normal: stature sd ≈ 7 cm
  const n = (unit(h, 1) + unit(h, 11) + unit(g, 10) - 1.5) * 2
  const stature = (female ? 1.63 : 1.76) + n * 0.068
  const a = unit(g, 20)
  const age = a < 0.72 ? a * 0.55 : 0.4 + (a - 0.72) * 2.1
  const m = unit(h, 21)
  const mass = Math.max(-1, Math.min(1, (m - 0.5) * 0.9 + age * 0.2))
  return { fem, scale: Math.max(0.84, Math.min(1.13, stature / STATURE)), mass, age: Math.min(1, age) }
}

// --- math (row-major 3×3 rotations in a flat array) -------------------------------------------------------------
type M = Float64Array
const m3 = () => new Float64Array(9)
function set(o: M, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) {
  o[0] = a
  o[1] = b
  o[2] = c
  o[3] = d
  o[4] = e
  o[5] = f
  o[6] = g
  o[7] = h
  o[8] = i
  return o
}
const rx = (a: number, o: M) => set(o, 1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a))
const ry = (a: number, o: M) => set(o, Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a))
const rz = (a: number, o: M) => set(o, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1)
function mul(a: M, b: M, o: M) {
  const r = tmpMul
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]
  o.set(r)
  return o
}
const tmpMul = m3()
/** o = a · rx(x) · ry(y) · rz(z) (any angle 0 skipped). */
function turn(a: M, x: number, y: number, z: number, o: M, order: 'xyz' | 'yxz' | 'zxy' = 'xyz') {
  o.set(a)
  for (const axis of order) {
    const v = axis === 'x' ? x : axis === 'y' ? y : z
    if (!v) continue
    mul(o, axis === 'x' ? rx(v, tmpR) : axis === 'y' ? ry(v, tmpR) : rz(v, tmpR), o)
  }
  return o
}
const tmpR = m3()
type Vec = [number, number, number]
const norm = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** Rotation with columns x, y, z (maps the bind axes onto them). */
const basis = (x: Vec, y: Vec, z: Vec, o: M) => set(o, x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2])
/** Bone frame: y along `up` (from the child joint back to this one), z the given front made perpendicular. */
function frame(up: Vec, front: Vec, o: M) {
  const y = norm(up)
  let z: Vec = [front[0] - y[0] * dot(front, y), front[1] - y[1] * dot(front, y), front[2] - y[2] * dot(front, y)]
  if (Math.hypot(z[0], z[1], z[2]) < 1e-6) z = [0, 0, 1]
  z = norm(z)
  return basis(cross(y, z), y, z, o)
}
const restFrame: M[] = joints.map((_j, b) => {
  // hands keep the forearm's frame; feet, toes and the torso chain are axis-aligned in the bind pose
  const from = b === Bone.handL || b === Bone.handR ? b - 1 : b
  const child = boneParent.indexOf(from)
  const o = m3()
  if (child < 0 || b === Bone.footL || b === Bone.footR || b <= Bone.head) return set(o, 1, 0, 0, 0, 1, 0, 0, 0, 1)
  const c = joints[child],
    f = joints[from]
  return frame([f[0] - c[0], f[1] - c[1], f[2] - c[2]], [0, 0, 1], o)
})
/** Bind-pose frame of each bone (row-major 3×3): y from the child joint back to the bone's own, z forward. */
export const bindFrames: readonly Float64Array[] = restFrame
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const fract = (x: number) => x - Math.floor(x)
const TAU = Math.PI * 2

export type MotionKind = 'walk' | 'stand' | 'wait' | 'sit' | 'ride' | 'board'
/** What the right hand carries; changes the arm, and the head for a phone. */
export type Hold = 'none' | 'umbrella' | 'phone' | 'coffee'
export interface Motion {
  kind: MotionKind
  /** walk/board: gait phase (one cycle = two steps); ride: crank angle; idle kinds: offsets the idle loop. */
  phase: number
  /** Ground speed m/s (arm swing, lean); 0 when still. */
  speed: number
  /** Seconds (idle weight shift, breathing, glances). */
  time: number
  /** Ground height relative to the figure origin at figure-local (x, z); omit for flat ground. */
  ground?: (x: number, z: number) => number
  hold?: Hold
  /** Metres per cycle at scale 1 (default walkStride). */
  stride?: number
}

const DUTY = 0.6
const HEEL_ROCKER = 0.1
const FLAT_END = 0.3
const TOE_UP = 0.3
const HEEL_UP = 0.8
/** Ankle above the ground and its z relative to the footprint, for a foot pitch θ (toe up +) about a pivot. */
function aboutPivot(pivotZ: number, theta: number, out: { y: number; z: number }) {
  // ankle relative to the pivot in the bind pose, rotated by rx(−θ)
  const ay = joints[Bone.footL][1],
    az = joints[Bone.footL][2] - pivotZ
  const c = Math.cos(-theta),
    s = Math.sin(-theta)
  out.y = ay * c - az * s
  out.z = pivotZ + ay * s + az * c
  return out
}
const piv = { y: 0, z: 0 }
interface FootState {
  /** Ankle height above the local ground, and z in figure space. */
  y: number
  z: number
  /** Foot and toe pitch, toe up +. */
  pitch: number
  toe: number
  /** Ground contact z (heel or ball) while planted, NaN in swing. */
  contact: number
}
const ease = (t: number) => t * t * (3 - 2 * t)
/** One foot through the cycle u ∈ [0, 1): heel strike at 0, toe-off at DUTY. During stance the contact point (heel,
 * then the whole sole, then the ball) moves back at exactly `stride` per cycle, so it is still on the ground. */
export function footAt(u: number, stride: number, lift: number, out: FootState): FootState {
  const z0 = 0.2 * stride
  const heelAt = (v: number) => z0 - stride * v
  if (u < DUTY) {
    if (u < HEEL_ROCKER) {
      const pitch = TOE_UP * (1 - ease(u / HEEL_ROCKER))
      aboutPivot(HEEL_Z, pitch, piv)
      const h = heelAt(u)
      Object.assign(out, { y: piv.y, z: h - HEEL_Z + piv.z, pitch, toe: pitch, contact: h })
    } else if (u < FLAT_END) {
      const h = heelAt(u)
      Object.assign(out, { y: joints[Bone.footL][1], z: h - HEEL_Z + joints[Bone.footL][2], pitch: 0, toe: 0, contact: h })
    } else {
      const w = (u - FLAT_END) / (DUTY - FLAT_END)
      const pitch = -HEEL_UP * w ** 1.6
      aboutPivot(BALL_Z, pitch, piv)
      const ball = heelAt(u) - HEEL_Z + BALL_Z
      Object.assign(out, { y: piv.y, z: ball - BALL_Z + piv.z, pitch, toe: 0, contact: ball })
    }
    return out
  }
  // Swing: from toe-off to the next heel strike, a Hermite path whose ends match the stance (terminal retraction
  // included) and a lift that clears the toe early in the swing.
  const s = (u - DUTY) / (1 - DUTY)
  const a = footAt(DUTY - 1e-9, stride, lift, scratchA)
  const b = footAt(0, stride, lift, scratchB)
  const ay = a.y,
    az = a.z,
    by = b.y,
    bz = b.z
  const h00 = 2 * s ** 3 - 3 * s * s + 1,
    h10 = s ** 3 - 2 * s * s + s,
    h01 = -2 * s ** 3 + 3 * s * s,
    h11 = s ** 3 - s * s
  const v = -stride * (1 - DUTY)
  const z = h00 * az + h10 * v * 0.35 + h01 * bz + h11 * v * 0.3
  const y = ay + (by - ay) * ease(s) + lift * Math.sin(Math.PI * Math.min(1, s ** 0.85)) ** 1.3
  const pitch = -HEEL_UP + (HEEL_UP + TOE_UP) * smooth(0, 0.92, s)
  const toe = pitch + HEEL_UP * (1 - smooth(0, 0.35, s))
  return Object.assign(out, { y, z, pitch, toe, contact: NaN })
}
const scratchA: FootState = { y: 0, z: 0, pitch: 0, toe: 0, contact: 0 }
const scratchB: FootState = { y: 0, z: 0, pitch: 0, toe: 0, contact: 0 }

/** A posed skeleton: world (figure-space) rotation and joint position of every bone. */
export class Skeleton {
  readonly R = new Float64Array(BONES * 9)
  readonly p = new Float64Array(BONES * 3)
  /** Feet state of the last walk pose (for tests and tools). */
  readonly feet: FootState[] = [
    { y: 0, z: 0, pitch: 0, toe: 0, contact: 0 },
    { y: 0, z: 0, pitch: 0, toe: 0, contact: 0 },
  ]
  private a = m3()
  private b = m3()
  private c = m3()

  rot(bone: number) {
    return this.R.subarray(bone * 9, bone * 9 + 9)
  }
  /** Position of a bind-pose point carried rigidly by `bone`. */
  point(bone: number, x: number, y: number, z: number, out: Vec = [0, 0, 0]): Vec {
    const R = this.rot(bone),
      j = joints[bone]
    const dx = x - j[0],
      dy = y - j[1],
      dz = z - j[2]
    out[0] = this.p[bone * 3] + R[0] * dx + R[1] * dy + R[2] * dz
    out[1] = this.p[bone * 3 + 1] + R[3] * dx + R[4] * dy + R[5] * dz
    out[2] = this.p[bone * 3 + 2] + R[6] * dx + R[7] * dy + R[8] * dz
    return out
  }
  /** Skinning matrices, 12 floats per bone: three rows of [R | t] with t = p − R·bind. */
  skin(out: Float32Array | Float64Array, offset = 0) {
    for (let b = 0; b < BONES; b++) {
      const R = this.rot(b),
        j = joints[b],
        o = offset + b * 12
      for (let r = 0; r < 3; r++) {
        out[o + r * 4] = R[r * 3]
        out[o + r * 4 + 1] = R[r * 3 + 1]
        out[o + r * 4 + 2] = R[r * 3 + 2]
        out[o + r * 4 + 3] = this.p[b * 3 + r] - (R[r * 3] * j[0] + R[r * 3 + 1] * j[1] + R[r * 3 + 2] * j[2])
      }
    }
    return out
  }
  private setRot(bone: number, m: M) {
    this.R.set(m, bone * 9)
  }
  /** Joint position from the parent's pose (forward kinematics). */
  private place(bone: number) {
    const q = boneParent[bone]
    const j = joints[bone]
    const v = this.point(q, j[0], j[1], j[2])
    this.p.set(v, bone * 3)
  }
  /** Torso chain: pelvis at `root` (offset from its bind position) with yaw/tilt/list, then spine, chest, neck, head
   * relative angles [x lean, y twist, z bend]. */
  private torso(root: Vec, pelvis: Vec, spine: Vec, chest: Vec, neck: Vec, head: Vec) {
    const j = joints[Bone.pelvis]
    this.p.set([j[0] + root[0], j[1] + root[1], j[2] + root[2]], 0)
    this.setRot(Bone.pelvis, turn(set(this.a, 1, 0, 0, 0, 1, 0, 0, 0, 1), pelvis[0], pelvis[1], pelvis[2], this.b, 'yxz'))
    const chain: [number, Vec][] = [
      [Bone.spine, spine],
      [Bone.chest, chest],
      [Bone.neck, neck],
      [Bone.head, head],
    ]
    for (const [b, r] of chain) {
      this.place(b)
      this.setRot(b, turn(this.rot(boneParent[b]) as M, r[0], r[1], r[2], this.b, 'yxz'))
    }
  }
  /** Two-bone IK from the bone's posed joint to a target; `pole` is where the middle joint points, `front` the bone's
   * own forward (knee: same as the pole; elbow: opposite). Returns the reach error (0 when the target is reached). */
  private ik(upper: number, target: Vec, pole: Vec, front: Vec) {
    const lower = upper + 1,
      end = upper + 2
    const l1 = dist(joints[upper], joints[lower]),
      l2 = dist(joints[lower], joints[end])
    const J: Vec = [this.p[upper * 3], this.p[upper * 3 + 1], this.p[upper * 3 + 2]]
    const d: Vec = [target[0] - J[0], target[1] - J[1], target[2] - J[2]]
    const want = Math.hypot(d[0], d[1], d[2])
    const L = Math.min(Math.max(want, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4)
    const dh = norm(d)
    const cosA = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L),
      sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA))
    let pp: Vec = [pole[0] - dh[0] * dot(pole, dh), pole[1] - dh[1] * dot(pole, dh), pole[2] - dh[2] * dot(pole, dh)]
    pp = norm(pp)
    const mid: Vec = [J[0] + l1 * (cosA * dh[0] + sinA * pp[0]), J[1] + l1 * (cosA * dh[1] + sinA * pp[1]), J[2] + l1 * (cosA * dh[2] + sinA * pp[2])]
    const tip: Vec = [J[0] + L * dh[0], J[1] + L * dh[1], J[2] + L * dh[2]]
    const bindT = (b: number) => mul(frame([J[0] - mid[0], J[1] - mid[1], J[2] - mid[2]], front, this.c), transpose(restFrame[b], this.a), this.b)
    this.setRot(upper, bindT(upper))
    this.p.set(mid, lower * 3)
    mul(frame([mid[0] - tip[0], mid[1] - tip[1], mid[2] - tip[2]], front, this.c), transpose(restFrame[lower], this.a), this.b)
    this.setRot(lower, this.b)
    this.p.set(tip, end * 3)
    return Math.abs(want - L)
  }
  /** Foot and toe: absolute pitch (toe up +) and yaw (toe out +x side). */
  private foot(side: 0 | 1, yaw: number, pitch: number, toe: number) {
    const f = side ? Bone.footR : Bone.footL
    this.setRot(f, turn(set(this.a, 1, 0, 0, 0, 1, 0, 0, 0, 1), -pitch, yaw, 0, this.b, 'yxz'))
    this.place(f + 1)
    this.setRot(f + 1, turn(set(this.a, 1, 0, 0, 0, 1, 0, 0, 0, 1), -toe, yaw, 0, this.b, 'yxz'))
  }
  /** Arm by angles relative to the chest: forward flexion, abduction (outward), elbow flexion, forearm twist. */
  private arm(side: 0 | 1, flex: number, abduct: number, elbow: number, twist = 0, wrist = 0) {
    const a = side ? Bone.armR : Bone.armL
    const sx = side ? -1 : 1
    this.place(a)
    turn(this.rot(Bone.chest) as M, -flex, 0, sx * abduct, this.b, 'zxy')
    this.setRot(a, mul(this.b, rz(-sx * BIND_ABDUCT, this.c), this.b))
    this.place(a + 1)
    this.setRot(a + 1, turn(this.rot(a) as M, -elbow, sx * twist, 0, this.b, 'xyz'))
    this.place(a + 2)
    this.setRot(a + 2, turn(this.rot(a + 1) as M, wrist, 0, 0, this.b))
  }
  /** Right or left hand to a figure-space target with an explicit hand frame: fingers along `fingers`, the grip axis
   * (bind +z, through the closed fist) along `grip`. */
  private reach(side: 0 | 1, target: Vec, fingers: Vec, grip: Vec) {
    const a = side ? Bone.armR : Bone.armL
    const sx = side ? -1 : 1
    this.place(a)
    // the wrist sits a hand's palm-length above the grip
    const back = norm(fingers)
    const wrist: Vec = [target[0] - back[0] * 0.075, target[1] - back[1] * 0.075, target[2] - back[2] * 0.075]
    this.ik(a, wrist, [sx * 0.35, -0.1, -1], [-sx * 0.35, 0.1, 1])
    this.setRot(a + 2, mul(frame([-fingers[0], -fingers[1], -fingers[2]], grip, this.c), transpose(restFrame[a + 2], this.a), this.b))
  }
  /** Pelvis height that lets both legs reach their ankle targets with a soft knee (soft minimum: no kink). */
  private height(rootX: number, rootZ: number, pel: M, targets: Vec[], cap: number) {
    const j = joints[Bone.pelvis]
    const reach = (THIGH + SHIN) * 0.994
    const k = 0.012
    let acc = Math.exp(-cap / k)
    for (let i = 0; i < 2; i++) {
      const h = joints[i ? Bone.thighR : Bone.thighL]
      const ox = pel[0] * (h[0] - j[0]) + pel[1] * (h[1] - j[1]) + pel[2] * (h[2] - j[2]),
        oy = pel[3] * (h[0] - j[0]) + pel[4] * (h[1] - j[1]) + pel[5] * (h[2] - j[2]),
        oz = pel[6] * (h[0] - j[0]) + pel[7] * (h[1] - j[1]) + pel[8] * (h[2] - j[2])
      const t = targets[i]
      const dx = t[0] - rootX - j[0] - ox,
        dz = t[2] - rootZ - j[2] - oz
      const top = t[1] - j[1] - oy + Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz))
      acc += Math.exp(-top / k)
    }
    return -k * Math.log(acc)
  }

  /** Pose the skeleton (scale 1; the caller scales the figure). */
  pose(m: Motion): this {
    const g = m.ground ?? flat
    const hold = m.hold ?? 'none'
    if (m.kind === 'walk' || m.kind === 'board') this.walk(m, g, hold)
    else if (m.kind === 'sit') this.sit(m, hold)
    else if (m.kind === 'ride') this.ride(m)
    else this.stand(m, g, m.kind === 'wait' && hold === 'none' ? 'phone' : hold)
    return this
  }

  private walk(m: Motion, g: (x: number, z: number) => number, hold: Hold) {
    const board = m.kind === 'board'
    const stride = (m.stride ?? walkStride) * (board ? 0.55 : 1)
    const k = board ? 0.55 : Math.min(1.15, Math.max(0.35, m.speed / 1.35))
    const lift = board ? 0.21 : 0.06 + 0.025 * k
    const uL = fract(m.phase / TAU),
      uR = fract(uL + 0.5)
    const feet = this.feet
    footAt(uL, stride, lift, feet[0])
    footAt(uR, stride, lift, feet[1])
    const fx = [0.078, -0.078]
    const targets: Vec[] = []
    const slopes: number[] = []
    for (let i = 0; i < 2; i++) {
      const f = feet[i]
      const at = Number.isNaN(f.contact) ? f.z : f.contact
      const gy = g(fx[i], at)
      slopes.push(Math.atan((g(fx[i], at + 0.12) - g(fx[i], at - 0.12)) / 0.24))
      targets.push([fx[i], f.y + gy, f.z])
    }
    const c = Math.cos(TAU * uL),
      list = 0.055 * k * Math.sin(TAU * (uL - 0.05))
    const sway = 0.022 * Math.sin(TAU * (uL - 0.05))
    const yaw = -0.075 * k * c
    const tilt = 0.06 + 0.02 * k + (board ? 0.06 : 0)
    const pel = turn(set(this.a, 1, 0, 0, 0, 1, 0, 0, 0, 1), tilt, yaw, list, this.c, 'yxz')
    const ground = (g(fx[0], 0) + g(fx[1], 0)) / 2
    const y = this.height(sway, 0, pel, targets, ground + 0.004)
    const lean = 0.01 + 0.03 * k - tilt * 0.75
    const phone = hold === 'phone'
    this.torso([sway, y, 0], [tilt, yaw, list], [lean, 0.06 * k * c, -list * 0.6], [0.02, 0.09 * k * c, -list * 0.35], [phone ? 0.25 : -0.02, -0.04 * k * c, 0], [phone ? 0.32 : 0.05 - tilt * 0.5, -0.04 * k * c, 0])
    for (let i = 0; i < 2; i++) {
      const thigh = i ? Bone.thighR : Bone.thighL
      this.place(thigh)
      const toeOut = i ? -0.08 : 0.08
      this.ik(thigh, targets[i], [Math.sin(toeOut), 0, Math.cos(toeOut)], [Math.sin(toeOut), 0, Math.cos(toeOut)])
      const planted = !Number.isNaN(feet[i].contact)
      this.foot(i as 0 | 1, toeOut, feet[i].pitch + (planted ? slopes[i] : slopes[i] * 0.5), feet[i].toe + (planted ? slopes[i] : 0))
    }
    // arms swing against the legs, more forward than back; elbows flex on the forward swing
    const swing = (u: number) => 0.3 * k * Math.cos(TAU * (u - 0.04)) - 0.03
    for (let i = 0; i < 2; i++) {
      const s = swing(i ? uL : uR)
      if (i === 1 && hold !== 'none') this.hold(hold, m.time, 0.012 * Math.sin(TAU * uL * 2))
      else this.arm(i as 0 | 1, s, 0.07 + 0.02 * k, 0.22 + 0.55 * Math.max(0, s) + 0.08 * k, 0.25)
    }
  }

  /** The right arm holding something in front (umbrella shaft upright, phone screen to the face, cup upright). */
  private hold(hold: Hold, time: number, bob: number) {
    if (hold === 'umbrella') this.reach(1, [-0.12, 1.13 + bob, 0.2], [0.35, 0, 1], [0.12, 1, -0.18])
    else if (hold === 'phone') this.reach(1, [-0.06, 1.2 + bob, 0.27], [0.35, 0.3, 0.88], [-0.9, 0.26, 0.27])
    else if (hold === 'coffee') this.reach(1, [-0.19, 1.02 + bob + 0.01 * Math.sin((TAU * time) / 6), 0.17], [0.3, 0, 1], [0, 1, 0])
  }

  private stand(m: Motion, g: (x: number, z: number) => number, hold: Hold) {
    const t = m.time + m.phase * 3.7
    // one loop of 12 s: weight shifts once each way, glances, breathing (all periodic in 12 s)
    const P = 12
    const w = Math.sin((TAU * t) / P)
    const breathe = Math.sin((TAU * 3 * t) / P)
    const fx = [0.105, -0.105],
      fz = [0.02, -0.015]
    const targets: Vec[] = [0, 1].map((i) => [fx[i], joints[Bone.footL][1] + g(fx[i], fz[i]), fz[i]] as Vec)
    const list = 0.045 * w
    const pel = turn(set(this.a, 1, 0, 0, 0, 1, 0, 0, 0, 1), 0.05, 0.04 * w, list, this.c, 'yxz')
    const y = this.height(0.032 * w, 0, pel, targets, (g(fx[0], 0) + g(fx[1], 0)) / 2 - 0.004)
    const phone = hold === 'phone'
    const glance = phone ? smooth(0.55, 0.9, Math.sin((TAU * 2 * t) / P) * 0.5 + Math.sin((TAU * 5 * t) / P) * 0.5) : 0
    const look = 0.38 * Math.sin((TAU * 2 * t) / P) * Math.sin((TAU * t) / P + m.phase)
    this.torso(
      [0.032 * w, y, 0],
      [0.05, 0.04 * w, list],
      [-0.025 + 0.008 * breathe, -0.03 * w, -list * 0.7],
      [0.012 * breathe, -0.02 * w, -list * 0.4],
      [phone ? 0.3 * (1 - glance) : 0, 0, 0],
      [phone ? 0.35 * (1 - glance) - 0.04 : -0.02, phone ? 0.3 * glance * Math.sin(t * 0.4) : look, 0],
    )
    for (let i = 0; i < 2; i++) {
      const thigh = i ? Bone.thighR : Bone.thighL
      this.place(thigh)
      const toeOut = i ? -0.15 : 0.15
      this.ik(thigh, targets[i], [Math.sin(toeOut), 0, Math.cos(toeOut)], [Math.sin(toeOut), 0, Math.cos(toeOut)])
      const slope = Math.atan((g(fx[i], fz[i] + 0.12) - g(fx[i], fz[i] - 0.06)) / 0.18)
      this.foot(i as 0 | 1, toeOut, slope, slope)
    }
    this.arm(0, 0.03 + 0.01 * breathe, 0.08 + 0.01 * w, 0.18, 0.35)
    if (hold !== 'none') this.hold(hold, m.time, 0.004 * breathe)
    else this.arm(1, 0.03 + 0.01 * breathe, 0.08 - 0.01 * w, 0.18, 0.35)
  }

  private sit(m: Motion, hold: Hold) {
    const t = m.time + m.phase * 3.7
    const breathe = Math.sin((TAU * 3 * t) / 12)
    // hips over a 0.45 m seat whose front edge is above the origin
    const root: Vec = [0, 0.53 - joints[Bone.thighL][1], -0.26]
    this.torso(root, [-0.12, 0, 0], [0.08 + 0.01 * breathe, 0, 0], [0.04, 0, 0], [0.03, 0, 0], [0.02, 0.3 * Math.sin((TAU * 2 * t) / 12) * Math.sin((TAU * t) / 12 + m.phase), 0])
    for (let i = 0; i < 2; i++) {
      const thigh = i ? Bone.thighR : Bone.thighL
      this.place(thigh)
      const sx = i ? -1 : 1
      this.ik(thigh, [sx * 0.12, joints[Bone.footL][1], 0.17], [sx * 0.15, 0.2, 1], [sx * 0.15, 0.2, 1])
      this.foot(i as 0 | 1, sx * 0.12, 0, 0)
    }
    this.reach(0, [0.15, 0.6, 0.02], [0, -0.3, 1], [0, 1, 0.2])
    if (hold !== 'none') this.hold(hold, m.time, 0)
    else this.reach(1, [-0.15, 0.6, 0.02], [0, -0.3, 1], [0, 1, 0.2])
  }

  private ride(m: Motion) {
    const hip = joints[Bone.thighL]
    const root: Vec = [0, bike.seat[1] + 0.045 - hip[1], bike.seat[2] + 0.02]
    this.torso(root, [0.08, 0, 0], [0.32, 0, 0], [0.22, 0, 0], [-0.25, 0, 0], [-0.25, 0, 0])
    for (let i = 0; i < 2; i++) {
      const a = m.phase + (i ? Math.PI : 0)
      const py = bike.crank[1] + bike.pedal * Math.cos(a),
        pz = bike.crank[2] + bike.pedal * Math.sin(a)
      // ball of the foot on the pedal, ankling through the stroke
      const pitch = -0.18 + 0.14 * Math.cos(a)
      const by = -joints[Bone.footL][1] + joints[Bone.toeL][1] - 0.02,
        bz = BALL_Z - joints[Bone.footL][2]
      const oy = by * Math.cos(-pitch) - bz * Math.sin(-pitch),
        oz = by * Math.sin(-pitch) + bz * Math.cos(-pitch)
      const thigh = i ? Bone.thighR : Bone.thighL
      const sx = i ? -1 : 1
      this.place(thigh)
      this.ik(thigh, [sx * 0.11, py - oy, pz - oz], [sx * 0.1, 0, 1], [sx * 0.1, 0, 1])
      this.foot(i as 0 | 1, 0, pitch, pitch)
      this.reach(i as 0 | 1, [sx * bike.bars[0], bike.bars[1], bike.bars[2]], [0, -0.5, 1], [-sx, 0.1, 0])
    }
  }
}
const flat = () => 0
function transpose(a: M, o: M) {
  return set(o, a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8])
}
