import * as T from 'three'
import { crowdMesh, livePose, pedestrianTriangles, Pose, Style } from './humans'
import { Skeleton, STATURE, walkStride, type Hold, type Motion, type MotionKind } from './rig'
import { lifeUniforms, type LifeUniforms } from './uniforms'

/** The traveller: the crowd's body and shading, posed live every frame by the solver in rig.ts (feet on the
 * terrain, hands on whatever is held). Figure space: origin on the ground between the feet, +z facing, +x the
 * figure's own left, y up. Sit puts the origin on the floor under the seat's front edge (seat 0.45 m); ride puts it
 * at the bicycle origin (rig.bike). */
export interface FigureLook {
  top: number
  bottom: number
  skin: number
  hair: number
  shoes: number
  backpack: boolean
  /** Optional overrides of the crowd's per-instance fields (humans.ts crowdMesh). */
  fem?: number
  mass?: number
  age?: number
  style?: number
  dress?: number
  build?: number
  coat?: number
  /** Bag, cap or umbrella canopy colour (sRGB hex). */
  accessory?: number
}
export type PoseKind = MotionKind
export interface FigurePose {
  kind: PoseKind
  /** walk/board: gait phase (one cycle = two steps, `figureStride` metres); ride: crank angle. */
  phase: number
  /** Ground speed m/s (arm swing, lean); 0 when still. */
  speed: number
  /** Wall-clock seconds (idle breathing, weight shift, phone glances). */
  time: number
  /** Ground height relative to the figure origin at figure-local (x, z); omit for flat ground. */
  ground?: (x: number, z: number) => number
  /** What the right hand carries (wait defaults to a phone). */
  hold?: Hold
}
/** Metres covered by one gait cycle. */
export const figureStride = walkStride

const defaults: FigureLook = {
  top: 0x52cef2,
  bottom: 0x1d2b45,
  skin: 0xc68a63,
  hair: 0x22170f,
  shoes: 0xf4f2ea,
  backpack: true,
}
const skinRamp = [0xf4d8c6, 0xebc2a6, 0xdcaa88, 0xc99068, 0xb0744e, 0x8f5839, 0x6d4029, 0x4b2b1d].map((h) => new T.Color(h))
const hairs = [0x15110f, 0x2b1d15, 0x47301f, 0x6b4a30, 0x8f6b45, 0xb99363, 0x7a3a22, 0x8e8b87, 0xcdcac3].map((h) => new T.Color(h))
const shoes = [0x161616, 0xe7e5df, 0x3a2416, 0x1b2233, 0x9a9890, 0x5b3a22, 0x0d0d0d, 0x7a1d1d].map((h) => new T.Color(h))
const near = (hex: number, list: T.Color[]) => {
  const c = new T.Color(hex)
  let best = 0,
    d = Infinity
  list.forEach((x, i) => {
    const e = (x.r - c.r) ** 2 + (x.g - c.g) ** 2 + (x.b - c.b) ** 2
    if (e < d) {
      d = e
      best = i
    }
  })
  return best
}
/** Position 0…1 along the skin ramp closest to a colour. */
function toneOf(hex: number) {
  const c = new T.Color(hex),
    tmp = new T.Color()
  let best = 0,
    d = Infinity
  for (let i = 0; i <= 70; i++) {
    const t = (i / 70) * (skinRamp.length - 1)
    const k = Math.min(skinRamp.length - 2, Math.floor(t))
    tmp.copy(skinRamp[k]).lerp(skinRamp[k + 1], t - k)
    const e = (tmp.r - c.r) ** 2 + (tmp.g - c.g) ** 2 + (tmp.b - c.b) ** 2
    if (e < d) {
      d = e
      best = i / 70
    }
  }
  return best
}
const holdPose: Record<Hold, number> = { none: 0, umbrella: Pose.umbrella, phone: Pose.phone, coffee: Pose.coffee }

export class Figure {
  readonly group = new T.Group()
  readonly height = STATURE
  readonly skeleton = new Skeleton()
  private mesh: T.InstancedMesh
  private live = livePose()
  private gait: T.InstancedBufferAttribute
  constructor(look: Partial<FigureLook> = {}, u: LifeUniforms = lifeUniforms()) {
    const k = { ...defaults, ...look }
    this.mesh = crowdMesh(u, 1, 0, this.live.texture)
    this.mesh.name = 'street-life:traveler-figure'
    this.mesh.count = 1
    this.mesh.setMatrixAt(0, new T.Matrix4())
    this.mesh.setColorAt(0, new T.Color(k.top))
    const g = this.mesh.geometry
    const bottom = new T.Color(k.bottom)
    ;(g.getAttribute('bottom') as T.InstancedBufferAttribute).setXYZ(0, bottom.r, bottom.g, bottom.b)
    ;(g.getAttribute('tone') as T.InstancedBufferAttribute).setXY(0, toneOf(k.skin), (near(k.hair, hairs) + 0.5) / 9)
    const style = k.style ?? (k.backpack ? Style.backpack : 0) + near(k.shoes, shoes) * 256
    ;(g.getAttribute('style') as T.InstancedBufferAttribute).setX(0, style)
    ;(g.getAttribute('dress') as T.InstancedBufferAttribute).setXYZW(0, k.coat ?? 0, 0, k.accessory ?? 0x1b2433, k.dress ?? 0)
    ;(g.getAttribute('build') as T.InstancedBufferAttribute).setXYZW(0, k.fem ?? 0.08, k.mass ?? 0, k.age ?? 0.12, k.build ?? 0)
    this.gait = g.getAttribute('gait') as T.InstancedBufferAttribute
    this.gait.setXYZW(0, 0, 0, Pose.live, 1)
    this.group.add(this.mesh)
  }
  /** Triangles of the figure with every optional part (for budgets). */
  get triangles() {
    return pedestrianTriangles(0)
  }
  pose(p: FigurePose) {
    const m: Motion = { kind: p.kind, phase: p.phase, speed: p.speed, time: p.time, ground: p.ground, hold: p.hold }
    this.skeleton.pose(m)
    this.live.write(this.skeleton)
    const hold = p.hold ?? (p.kind === 'wait' ? 'phone' : 'none')
    // live pose: gait.y names the held thing (the shader shows its part)
    this.gait.setY(0, p.kind === 'ride' || p.kind === 'sit' ? 0 : holdPose[hold])
    this.gait.needsUpdate = true
  }
  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as T.Material).dispose()
    ;(this.mesh.customDepthMaterial as T.Material | undefined)?.dispose()
    this.live.texture.dispose()
    this.group.removeFromParent()
  }
}
