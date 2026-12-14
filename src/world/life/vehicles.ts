import * as T from 'three'
import { Kit, place, type Finish } from './kit'
import { buildBody, seat, tyreGeometry, headGlow, tailGlow, Drl, Proj, stamp, ribbon, disc, rrect, type BodySpec, type Mode, type Shell } from './body'
import { bike, Lamp } from './rig'
import { lifeShade, vehicleMaterial } from './materials'
import type { LifeUniforms } from './uniforms'

export { Kit, place, extrude, type Finish } from './kit'

/** The shared vehicle material plus what only moving vehicles need: daytime running lights switched by a per-instance
 * `run` attribute (1 engine running, 0 parked). Same options as vehicleMaterial. */
export function fleetMaterial(u: LifeUniforms, opts: Parameters<typeof vehicleMaterial>[1] = {}) {
  const m = vehicleMaterial(u, opts)
  const inner = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    inner.call(m, s, r)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float run;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>\nif ( lamp > ${Drl - 0.5} && lamp < ${Drl + 0.5} ) vGlow = glow * run;`)
  }
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + ':fleet-1'
  return m
}

/** Vehicle glazing: a dark tint that transmits about half the cabin behind it at normal incidence and reflects the
 * city by Fresnel (the reflection is added, not blended away), more mirror-like at grazing angles and when wet. */
export function vehicleGlass(u: LifeUniforms, transmit = 0.42) {
  const material = new T.MeshPhysicalMaterial({
    color: 0x0a0f12,
    roughness: 0.02,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
  })
  return lifeShade(
    material,
    u,
    { key: 'vglass-1', fragmentPars: 'uniform float lifeWet;', roughness: 'roughnessFactor = mix( 0.02, 0.05, lifeWet );' },
    {
      post: (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
  float cosv = saturate( dot( normal, normalize( vViewPosition ) ) );
  float F = 0.04 + 0.96 * pow( 1.0 - cosv, 5.0 );
  float a = clamp( 1.0 - ( 1.0 - F ) * ${transmit.toFixed(3)} + 0.08 * lifeWet, 0.05, 1.0 );
  gl_FragColor = vec4( outgoingLight / a, a );
}`,
        )
      },
    },
  )
}

export interface VehicleModel {
  name: string
  /** Close range: lofted body with holes for the panes, interior, seams and handles. */
  geometry: T.BufferGeometry
  length: number
  width: number
  height: number
  wheels: { x: number; z: number; r: number; w: number }[]
  driver: [number, number, number]
  /** The panes as their own geometry, for a see-through glass material. */
  glass?: T.BufferGeometry
  /** Middle distance: coarser loft with opaque glass and no interior. */
  mid?: T.BufferGeometry
  /** Triangles of the close model (body and glass) and of the middle one. */
  triangles?: [number, number]
  /** The close body's surface, for placing signs and decals on it afterwards. */
  shell?: Shell
}

// Dimensions after typical current vehicles of each class (metres; +z forward, origin between the axles' midpoint
// on the ground): a midsize sedan, a compact hatchback, a compact SUV, a full-size cargo van, a full-size crew-cab
// pickup. Generic shapes, no make's styling.
const sedan: BodySpec = {
  name: 'sedan',
  length: 4.88,
  width: 1.84,
  r: 0.34,
  front: 1.46,
  rear: -1.37,
  clear: 0.15,
  sill: 0.26,
  nose: [0.27, 0.72],
  tail: [0.36, 0.99],
  cowl: 0.96,
  cowlY: 0.98,
  top: 0.04,
  roof: 1.37,
  crown: 0.075,
  roofEnd: -1.12,
  back: -1.84,
  deck: 1.04,
  beltRear: 1.05,
  tumble: 0.17,
  tuck: 0.06,
  cornerF: 0.62,
  cornerR: 0.5,
  pillarB: -0.46,
  pillarC: -1.3,
  glassEnd: -1.56,
  windows: 'all',
  tread: 0.235,
  shoulder: 0.15,
}
const specs: BodySpec[] = [
  sedan,
  {
    name: 'hatch',
    lamps: 'round',
    length: 4.28,
    width: 1.79,
    r: 0.315,
    front: 1.26,
    rear: -1.37,
    clear: 0.14,
    sill: 0.25,
    nose: [0.27, 0.72],
    tail: [0.33, 0.97],
    cowl: 0.66,
    cowlY: 0.96,
    top: -0.24,
    roof: 1.38,
    crown: 0.08,
    roofEnd: -1.74,
    back: -2.03,
    deck: 1.0,
    tumble: 0.15,
    tuck: 0.06,
    cornerF: 0.56,
    cornerR: 0.26,
    pillarB: -0.62,
    pillarC: -1.42,
    glassEnd: -1.68,
    windows: 'all',
    tread: 0.215,
    planN: [2.6, 3.2],
  },
  {
    name: 'suv',
    lamps: 'square',
    length: 4.62,
    width: 1.87,
    r: 0.37,
    front: 1.42,
    rear: -1.29,
    clear: 0.2,
    sill: 0.38,
    nose: [0.42, 0.96],
    tail: [0.48, 1.12],
    cowl: 0.84,
    cowlY: 1.13,
    top: -0.1,
    roof: 1.62,
    crown: 0.08,
    roofEnd: -1.94,
    back: -2.19,
    deck: 1.15,
    tumble: 0.13,
    tuck: 0.06,
    cornerF: 0.56,
    cornerR: 0.3,
    pillarB: -0.42,
    pillarC: -1.33,
    glassEnd: -1.86,
    windows: 'all',
    cladding: true,
    rails: true,
    tread: 0.25,
    planN: [3, 3.4],
  },
  {
    name: 'van',
    length: 5.4,
    width: 2.02,
    r: 0.36,
    front: 1.86,
    rear: -1.64,
    clear: 0.2,
    sill: 0.36,
    nose: [0.4, 1.05],
    tail: [0.42, 2.06],
    cowl: 1.62,
    cowlY: 1.18,
    top: 0.6,
    header: 0.36,
    roof: 2.2,
    crown: 0.1,
    roofEnd: -2.6,
    back: -2.68,
    deck: 2.06,
    beltRear: 1.2,
    tumble: 0.06,
    tuck: 0.04,
    cornerF: 0.6,
    cornerR: 0.18,
    pillarB: 0.92,
    glassEnd: -2.5,
    windows: 'cab',
    face: 'van',
    tread: 0.235,
    sweep: [0.09, 0.02],
  },
  {
    name: 'pickup',
    lamps: 'square',
    length: 5.6,
    width: 2.0,
    r: 0.41,
    front: 1.9,
    rear: -1.62,
    clear: 0.24,
    sill: 0.47,
    nose: [0.52, 1.14],
    tail: [0.54, 1.25],
    cowl: 0.8,
    cowlY: 1.25,
    top: 0.06,
    roof: 1.84,
    crown: 0.08,
    roofEnd: -0.7,
    back: -0.78,
    deck: 1.26,
    beltRear: 1.27,
    tumble: 0.11,
    tuck: 0.05,
    cornerF: 0.5,
    cornerR: 0.14,
    pillarB: -0.04,
    glassEnd: -0.62,
    windows: 'all',
    bed: 0.85,
    cladding: true,
    tread: 0.26,
    sweep: [0.08, 0.02],
    planN: [3.6, 6],
  },
]
specs.push({ ...sedan, name: 'taxi', sign: true })
const busSpec: BodySpec = {
  name: 'bus',
  length: 12,
  width: 2.55,
  r: 0.5,
  front: 3.45,
  rear: -2.85,
  clear: 0.3,
  sill: 0.34,
  nose: [0.36, 1.12],
  tail: [0.4, 1.15],
  cowl: 5.99,
  cowlY: 1.12,
  top: 5.84,
  roof: 2.92,
  crown: 0.18,
  roofEnd: -5.86,
  back: -5.99,
  deck: 1.6,
  beltRear: 1.15,
  tumble: 0.04,
  tuck: 0.03,
  cornerF: 0.36,
  cornerR: 0.3,
  pillarB: 4.4,
  pillars: [3.1, 1.8, 0.5, -0.8, -2.1, -3.4, -4.7],
  glassEnd: -5.6,
  windows: 'all',
  face: 'bus',
  tread: 0.3,
  sweep: [0.06, 0.02],
}

/** Paint scheme of a bus: body colour (the instance colour), a skirt band and a stripe under the windows. */
export interface Livery {
  body: number
  band: number
  stripe?: number
}
/** Extra parts stamped on a built body (a livery, doors). */
type Extra = (sh: Shell, kit: Kit, mode: Mode) => void
function built(s: BodySpec, mode: Mode, extra?: Extra) {
  const b = buildBody(s, mode)
  if (!extra) return b
  const k = new Kit()
  k.parts.push(b.body)
  const before = k.triangles
  extra(b.shell, k, mode)
  return { ...b, body: k.build(), triangles: b.triangles + k.triangles - before }
}
function model(s: BodySpec, near = true, extra?: Extra): VehicleModel {
  const close = built(s, near ? 'near' : 'mid', extra)
  const mid = near ? built(s, 'mid', extra) : null
  const wx = s.width / 2 - 0.04 - s.tread / 2
  const d = seat(s)
  return {
    name: s.name,
    geometry: close.body,
    glass: close.glass ?? undefined,
    mid: mid?.body,
    triangles: [close.triangles, mid?.triangles ?? close.triangles],
    length: s.length,
    width: s.width,
    height: s.roof + s.crown,
    wheels: [s.front, s.rear].flatMap((z) => [
      { x: wx, z, r: s.r, w: s.tread },
      { x: -wx, z, r: s.r, w: s.tread },
    ]),
    driver: [d.x, d.top, d.front],
    shell: close.shell,
  }
}

export const carStyles = ['sedan', 'hatch', 'suv', 'van', 'pickup', 'taxi'] as const
export function bodySpecs(): readonly BodySpec[] {
  return [...specs, busSpec]
}
export function carModels(): VehicleModel[] {
  return specs.map((s) => model(s))
}
/** The traveler's own car: the close sedan, see-through, so the person at the wheel can be seen. */
export function travelerCar(): VehicleModel {
  return model(sedan)
}
/** Ambient 12 m low-floor city bus, front +z, doors on the kerb side (−x), in a livery (default: the scenario's
 * teal). The body colour is the instance colour. */
export function busModel(livery: Livery = { body: 0x168baf, band: 0x0d4f66, stripe: 0xf0d395 }): VehicleModel {
  return model(busSpec, true, (sh, kit, mode) => busDress(sh, kit, mode, livery))
}
/** Livery bands, folding doors on the kerb side and a door light over each. */
export function busDress(sh: Shell, kit: Kit, mode: Mode, livery: Livery) {
  const s = sh.P.s
  const hw = s.width / 2,
    hl = s.length / 2
  const near = mode === 'near'
  const side = new Proj(sh, [hw + 3, 1.4, 0], [1, 0, 0], [0, 0, 1], [-hl, -1.4, hl, 2])
  const edge = near ? 0.25 : 1
  const skirt = ribbon([[-hl + 0.35, 0.62 - 1.4], [hl - 0.4, 0.62 - 1.4]], 0.5, edge)
  stamp(kit, side, skirt, { color: livery.band }, 0.004, true)
  if (livery.stripe !== undefined) stamp(kit, side, ribbon([[-hl + 0.4, 1.0 - 1.4], [hl - 0.45, 1.0 - 1.4]], 0.07, edge), { color: livery.stripe }, 0.005, true)
  const back = new Proj(sh, [0, 0, -hl - 3], [0, 0, -1], [1, 0, 0], [-hw, 0, hw, 3], true)
  stamp(kit, back, disc(rrect(0, 0.62, s.width - 0.3, 0.5, 0.05), 1, near ? 0.2 : 1), { color: livery.band }, 0.0035)
  for (const z of [hl - 1.05, -0.55]) {
    const frame = disc(rrect(z, 1.55 - 1.4, 1.26, 2.38, 0.06), 1, near ? 0.15 : 1)
    stamp(kit, side, frame, { color: 0x15181a, paint: -1 }, 0.008, 'only')
    if (!near) continue
    for (const dz of [-0.305, 0.305]) stamp(kit, side, disc(rrect(z + dz, 1.6 - 1.4, 0.52, 2.12, 0.04), 1, 0.15), { color: 0x0c1418, paint: -1 }, 0.012, 'only')
    stamp(kit, side, ribbon([[z, 0.55 - 1.4], [z, 2.66 - 1.4]], 0.03, 0.2), { color: 0x2a2d30 }, 0.014, 'only')
    stamp(kit, side, disc(rrect(z, 2.82 - 1.4, 0.32, 0.06, 0.02), 1, 0.1), { color: 0xf0e6c8, paint: -1, glow: [2.4, 2.2, 1.6], lamp: Lamp.night }, 0.012, 'only')
  }
}
/** Folding doors on the kerb side (−x) as boxes, for callers that place their own body. */
export function busDoors(kit: Kit, length: number) {
  const W = 2.55
  for (const z of [length / 2 - 1.05, -0.55]) {
    kit.box(0.03, 2.38, 1.24, -(W / 2 + 0.012), 1.5, z, { color: 0x15181a })
    for (const dz of [-0.3, 0.3]) kit.box(0.02, 2.2, 0.54, -(W / 2 + 0.026), 1.52, z + dz, { color: 0x101a20, paint: -1 })
    kit.box(0.025, 2.2, 0.03, -(W / 2 + 0.03), 1.52, z, { color: 0x2a2d30 })
    kit.box(0.2, 0.08, 1.1, -(W / 2 - 0.08), 0.36, z, { color: 0x3a3d40 })
    kit.box(0.04, 0.06, 0.3, -(W / 2 + 0.03), 2.72, z, { color: 0xf0e6c8, paint: -1, glow: [2.4, 2.2, 1.6], lamp: Lamp.night })
  }
}
/** Ambient bus at middle distance. */
export function busModelMid(livery?: Livery): T.BufferGeometry {
  return busModel(livery).mid!
}

/** ≈ 90 triangles: distant generic car, coarse loft with head and tail glow. */
export function farModel(): VehicleModel {
  const s = sedan
  const kit = new Kit()
  const built = buildBody(s, 'far')
  kit.parts.push(built.body)
  const hl = s.length / 2
  const quad = (w: number, h: number, x: number, y: number, z: number, ry: number, f: Finish) => kit.add(new T.PlaneGeometry(w, h), f, place(x, y, z, 0, ry, 0))
  quad(1.3, 0.12, 0, 0.66, hl + 0.01, 0, { color: 0x8f9aa3, paint: -1, glow: headGlow, lamp: Lamp.head })
  quad(1.3, 0.12, 0, 0.86, -hl - 0.01, Math.PI, { color: 0x6a0d0b, paint: -1, glow: tailGlow, lamp: Lamp.tail })
  return {
    name: 'far',
    geometry: kit.build(),
    length: s.length,
    width: s.width,
    height: s.roof + s.crown,
    wheels: [],
    driver: [0.4, 0.55, 0.3],
  }
}

/** Radius 1, width 1, axle along x: rounded tyre with tread grooves, dished five double-spoke rim tinted by the
 * instance colour (paint 2), brake-side barrel, centre cap and lug nuts. Symmetric, so it serves both sides. */
export function wheelGeometry() {
  return tyreGeometry(true)
}
/** Middle-distance wheel: ≈ 120 triangles. */
export function wheelGeometryMid() {
  return tyreGeometry(false)
}

export interface BicycleModel {
  frame: T.BufferGeometry
  wheel: T.BufferGeometry
  crank: T.BufferGeometry
}
/** Dimensions from rig.ts `bike`. Positive rotation about +x rolls the wheels and pedals forward. */
export function bicycleModel(): BicycleModel {
  const frame = new Kit()
  const half = bike.wheelbase / 2
  const rearAxle = [0, bike.wheelR, -half],
    frontAxle = [0, bike.wheelR, half]
  const bb = bike.crank
  const seatTop = [0, 0.8, -0.245],
    headTop = [0, 0.8, 0.355],
    headLow = [0, 0.64, 0.395]
  const tube: Finish = { paint: 1 }
  frame.rod(bb, seatTop, 0.017, tube, 8)
  frame.rod(seatTop, headTop, 0.016, tube, 8)
  frame.rod(bb, headLow, 0.021, tube, 8)
  frame.rod(headLow, [0, 0.83, 0.348], 0.023, tube, 8)
  for (const x of [0.055, -0.055]) {
    frame.rod([x * 0.6, bb[1], bb[2]], [x, rearAxle[1], rearAxle[2]], 0.011, tube, 5)
    frame.rod([x * 0.3, seatTop[1] - 0.02, seatTop[2] - 0.01], [x, rearAxle[1], rearAxle[2]], 0.01, tube, 5)
    frame.rod([x * 0.4, headLow[1], headLow[2]], [x * 0.9, frontAxle[1], frontAxle[2]], 0.012, { color: 0x2a2d30, paint: -2 }, 5)
  }
  const [sx, sy, sz] = bike.seat
  frame.rod(seatTop, [sx, sy - 0.04, sz + 0.012], 0.012, { color: 0x202224, paint: -2 }, 6)
  frame.box(0.13, 0.05, 0.27, sx, sy - 0.02, sz - 0.02, { color: 0x15171a, paint: -3 }, 0.02)
  const [gx, gy, gz] = bike.bars
  frame.rod([0, 0.83, 0.348], [0, gy, gz - 0.03], 0.014, { color: 0x2a2d30, paint: -2 }, 6)
  frame.rod([gx, gy, gz], [-gx, gy, gz], 0.012, { color: 0x2a2d30, paint: -2 }, 6)
  for (const x of [gx, -gx]) frame.rod([x * 0.7, gy, gz], [x * 1.08, gy, gz], 0.018, { color: 0x111214, paint: -3 }, 6)
  // fenders over both wheels
  for (const az of [-half, half]) {
    const arc = new T.TorusGeometry(bike.wheelR + 0.04, 0.022, 3, 10, Math.PI * 0.55)
    frame.add(arc, { color: 0x1c1e20 }, place(0, bike.wheelR, az, 0, Math.PI / 2, az > 0 ? Math.PI * 0.32 : Math.PI * 0.13, 1, 1, 1.6))
  }
  frame.rod([-0.07, bb[1] + 0.09, bb[2]], [-0.07, rearAxle[1] + 0.04, rearAxle[2]], 0.005, { color: 0x3a3d40, paint: -2 }, 3)
  frame.rod([-0.07, bb[1] - 0.09, bb[2]], [-0.07, rearAxle[1] - 0.04, rearAxle[2]], 0.005, { color: 0x3a3d40, paint: -2 }, 3)
  frame.box(0.05, 0.05, 0.12, 0, headLow[1] + 0.02, headLow[2] + 0.07, { color: 0x9aa3ab, paint: -1, glow: headGlow, lamp: Lamp.head })
  frame.box(0.05, 0.04, 0.03, 0, seatTop[1] - 0.05, seatTop[2] - 0.12, { color: 0x5a0a08, paint: -1, glow: tailGlow, lamp: Lamp.tail })
  const wheel = new Kit()
  wheel.add(new T.TorusGeometry(bike.wheelR - 0.018, 0.021, 5, 20), { color: 0x141516, paint: -3 }, place(0, 0, 0, 0, Math.PI / 2, 0))
  wheel.add(new T.TorusGeometry(bike.wheelR - 0.042, 0.008, 3, 20), { color: 0x9a9fa3, paint: -2 }, place(0, 0, 0, 0, Math.PI / 2, 0))
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const c = Math.cos(a),
      s = Math.sin(a)
    wheel.rod([((i % 2) - 0.5) * 0.04, 0, 0], [0, s * (bike.wheelR - 0.045), c * (bike.wheelR - 0.045)], 0.0025, { color: 0xb5b9bc, paint: -2 }, 3)
  }
  wheel.drum(0.022, 0.08, 0, 0, 0, { color: 0x6c7074, paint: -2 }, 6)
  const crank = new Kit()
  crank.drum(0.1, 0.008, -0.075, 0, 0, { color: 0x8f9396, paint: -2 }, 10)
  for (const x of [1, -1]) {
    const down = x > 0 ? -1 : 1
    crank.box(0.016, bike.pedal + 0.02, 0.03, x * 0.085, (down * bike.pedal) / 2, 0, { color: 0x2b2e31, paint: -2 })
    crank.box(0.1, 0.022, 0.07, x * 0.14, down * bike.pedal, 0, { color: 0x17181a, paint: -3 })
  }
  return { frame: frame.build(), wheel: wheel.build(), crank: crank.build() }
}
