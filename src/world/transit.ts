import * as T from 'three'
import { Kit, busModel, fleetMaterial, vehicleGlass, wheelGeometry, type Finish } from './life/vehicles'
import { vehicleMaterial } from './life/materials'
import { buildBody, disc, Proj, ribbon, rrect, stamp, type BodySpec, type Shell } from './life/body'
import { bodySpecs } from './life/vehicles'
import { Lamp } from './life/rig'
import type { LifeUniforms } from './life/uniforms'

/** Canvas destination display shared by every sign of one vehicle. */
function destinationSign() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 112
  const ctx = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  let prior = ''
  const update = (line: string) => {
    if (line === prior) return
    prior = line
    ctx.fillStyle = '#0b1418'
    ctx.fillRect(0, 0, 512, 112)
    ctx.fillStyle = '#ffd376'
    ctx.font = 'bold 74px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(line.toUpperCase(), 256, 82, 480)
    texture.needsUpdate = true
  }
  return { texture, update }
}

/** One merged body. With street-life uniforms the lamps are HDR (vehicleMaterial, night-scaled);
 * without them the original static Lambert/Basic look is kept for callers that predate street life. */
function assemble(group: T.Group, body: Kit, lit: Kit, u?: LifeUniforms) {
  if (u) {
    const geometry = mergeKits(body, lit)
    geometry.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(4), 4))
    const mesh = new T.InstancedMesh(geometry, vehicleMaterial(u, { roughness: 0.5, metalness: 0.08 }), 1)
    mesh.setMatrixAt(0, new T.Matrix4())
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
    return
  }
  const solid = new T.Mesh(body.build(), new T.MeshLambertMaterial({ vertexColors: true }))
  const glow = new T.Mesh(lit.build(), new T.MeshBasicMaterial({ vertexColors: true }))
  solid.castShadow = solid.receiveShadow = true
  group.add(solid, glow)
}
function mergeKits(a: Kit, b: Kit) {
  a.parts.push(...b.parts)
  b.parts = []
  return a.build()
}
function sign(group: T.Group, texture: T.Texture, w: number, h: number, y: number, z: number, back: boolean) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }))
  if (back) mesh.rotation.y = Math.PI
  mesh.position.set(0, y, z)
  group.add(mesh)
}
function contact(group: T.Group, w: number, d: number) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ color: 0x020c11, transparent: true, opacity: 0.52, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.03
  group.add(mesh)
}

/** The scenario bus with route displays. Model space: travels toward +z (white headlamps at +z, red tail lamps and
 * the rear route display at −z, a second route display at the top of the windscreen); origin on the ground at the
 * body centre. With street-life uniforms it is the lofted 12 m bus (see-through glass, saloon, folding doors on the
 * kerb side, wheels); without them the original 12.8 m box model. Returns the display updater. */
export function transitVehicle(group: T.Group, u?: LifeUniforms) {
  if (u) return loftedBus(group, u)
  const paint = 0x168baf,
    trim = 0xdce8e7,
    dark = 0x163244,
    rubber = 0x1a232b
  const body = new Kit(),
    lit = new Kit()
  const part = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    r = 0,
    f: Partial<Finish> = {},
  ) => (f.glow && !u ? lit : body).box(w, h, d, x, y, z, { color, ...f }, r)
  const lamp = (glow: [number, number, number]): Partial<Finish> => ({ glow, lamp: Lamp.marker, paint: -1 })
  const window: Partial<Finish> = u ? { paint: -1, glow: [0.62, 0.55, 0.42], lamp: Lamp.night } : {}
  part(0, 0.53, 0, 2.86, 0.75, 12.6, rubber, 0.18)
  part(0, 1.14, 0, 3.06, 1.26, 12.82, paint, 0.17)
  part(0, 2.28, 0, 3.02, 1.63, 12.78, dark, 0.17)
  part(0, 3.13, 0, 3.1, 0.22, 12.87, trim, 0.1)
  part(0, 1.45, 0, 3.08, 0.105, 12.85, 0xf0d395, 0.04)
  part(0, 3.27, 0, 2.75, 0.09, 12.24, 0x99adb3, 0.04)
  for (const z of [-3.9, 1.8]) {
    part(0, 3.44, z, 2.22, 0.35, 2.48, trim, 0.13)
    for (let j = 0; j < 9; j++) part(0, 3.625, z - 0.8 + j * 0.2, 1.64, 0.027, 0.09, 0x56707d)
  }
  for (const i of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const z = -5.46 + j * 1.35
      part(i * 1.529, 2.22, z, 0.056, 1.19, 1.17, j % 3 ? 0x36657a : 0x447888, 0.02, window)
      part(i * 1.56, 2.71, z, 0.012, 0.09, 1.11, 0x8bb9c2)
    }
    for (const z of [-4.35, 4.1]) {
      body.drum(0.55, 0.36, i * 1.415, 0.52, z, { color: rubber }, 16)
      body.drum(0.28, 0.08, i * 1.61, 0.52, z, { color: 0xa9b8bc }, 12)
    }
    part(i * 1.16, 1.02, -6.418, 0.43, 0.54, 0.09, rubber, 0.04)
    for (const y of [0.89, 1.15]) part(i * 1.16, y, -6.475, 0.33, 0.13, 0.045, 0xff5139, 0, lamp([4, 0.2, 0.1]))
    part(i * 1.2, 2.91, -6.405, 0.24, 0.11, 0.05, 0xf95d35, 0, lamp([6, 2.2, 0.4]))
    part(i * 0.69, 2.0, -6.402, 1.19, 0.83, 0.05, 0x2f5266, 0.025, u ? { paint: -1 } : {})
    part(i * 1.12, 0.91, 6.42, 0.47, 0.17, 0.07, 0xffedcf, 0, lamp([9, 8.4, 7.4]))
    part(i * 1.2, 2.91, 6.405, 0.2, 0.09, 0.05, 0xf9a335, 0, lamp([6, 3.6, 0.5]))
  }
  part(0, 0.61, -6.437, 2.86, 0.19, 0.105, rubber, 0.04)
  part(0, 0.89, -6.432, 0.65, 0.23, 0.04, 0xf7f0df)
  part(0, 1.2, -6.434, 1.22, 0.08, 0.04, 0xd3ecf0)
  part(0, 2.75, -6.4, 2.17, 0.5, 0.08, rubber, 0.04)
  // Front end: windscreen, display surround, bumper.
  part(0, 2.02, 6.402, 2.66, 1.12, 0.05, 0x1f3c4c, 0.03, u ? { paint: -1 } : {})
  part(0, 2.75, 6.4, 2.17, 0.5, 0.08, rubber, 0.04)
  part(0, 0.61, 6.437, 2.86, 0.19, 0.105, rubber, 0.04)
  assemble(group, body, lit, u)
  const { texture, update } = destinationSign()
  sign(group, texture, 2.06, 0.44, 2.75, -6.451, true)
  sign(group, texture, 2.06, 0.44, 2.75, 6.451, false)
  contact(group, 3.24, 13)
  return update
}

/** A route sign (canvas texture) laid on a body's surface at height y, centred, at the front or the rear. */
function surfaceSign(group: T.Group, texture: T.Texture, sh: Shell, w: number, h: number, y: number, front: boolean, dz = 0) {
  const hl = sh.P.s.length / 2
  const pr = new Proj(sh, [0, 0, front ? hl + 3 : -hl - 3], [0, 0, front ? 1 : -1], [1, 0, 0], [-1, 0, 1, sh.P.s.roof + 1], true)
  const p = pr.hit(0, y, 0.012)
  if (!p) return
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }))
  mesh.position.set(0, p[1], p[2] + dz)
  mesh.rotation.set(front ? -Math.atan2(p[4], p[5]) : Math.atan2(p[4], -p[5]), front ? 0 : Math.PI, 0, 'YXZ')
  group.add(mesh)
}
/** One instanced mesh of a vehicle part: lamps on (head and tail) and the engine running, as nothing drives this
 * vehicle's signals per frame. */
function one(group: T.Group, g: T.BufferGeometry, material: T.Material, color: number, count = 1) {
  g.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(count * 4).map((_, k) => (k % 4 === 0 ? 1 : 0)), 4))
  g.setAttribute('run', new T.InstancedBufferAttribute(new Float32Array(count).fill(1), 1))
  g.setAttribute('coat', new T.InstancedBufferAttribute(new Float32Array(count * 2).map((_, k) => (k % 2 ? 0.12 : 0.15)), 2))
  const mesh = new T.InstancedMesh(g, material, count)
  for (let k = 0; k < count; k++) mesh.setMatrixAt(k, new T.Matrix4())
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  for (let k = 0; k < count; k++) mesh.setColorAt(k, new T.Color(color))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  group.add(mesh)
  return mesh
}
function panes(group: T.Group, g: T.BufferGeometry | undefined, u: LifeUniforms) {
  if (!g) return
  const glass = new T.InstancedMesh(g, vehicleGlass(u), 1)
  glass.setMatrixAt(0, new T.Matrix4())
  glass.renderOrder = 2
  glass.frustumCulled = false
  group.add(glass)
}
/** Road wheels at fixed places (the vehicle is carried by its caller, wheels do not turn). */
function wheelSet(group: T.Group, wheels: { x: number; z: number; r: number; w: number }[], u: LifeUniforms) {
  const mesh = one(group, wheelGeometry(), fleetMaterial(u), 0xc4c8ca, wheels.length)
  wheels.forEach((w, k) => mesh.setMatrixAt(k, new T.Matrix4().compose(new T.Vector3(w.x, w.r, w.z), new T.Quaternion(), new T.Vector3(w.w, w.r, w.r))))
}

function loftedBus(group: T.Group, u: LifeUniforms) {
  const model = busModel()
  const spec = bodySpecs().find((b) => b.name === 'bus')!
  one(group, model.geometry, fleetMaterial(u, { coat: true, side: T.DoubleSide }), 0x168baf)
  panes(group, model.glass, u)
  wheelSet(group, model.wheels, u)
  const { texture, update } = destinationSign()
  surfaceSign(group, texture, model.shell!, 1.6, 0.26, spec.roof - 0.23, true)
  surfaceSign(group, texture, model.shell!, 0.95, 0.2, spec.roof - 0.1, false)
  contact(group, spec.width + 0.4, spec.length + 0.4)
  return update
}

/** One section of a low-floor tram as a loft. `lead`: a cab at +z (raked, rounded, windscreen); `trail`: a cab at
 * −z (the far cab of the bidirectional vehicle: windscreen, tail lamps lit, headlamps dark); otherwise the end is a
 * flat joint to the next section's bellows. */
export function tramSection(len: number, lead: boolean, trail: boolean): BodySpec {
  const hl = len / 2
  const pillars: number[] = []
  for (let z = -hl + (trail ? 1.5 : 0.6); z < hl - (lead ? 1.5 : 0.5); z += 1.3) pillars.push(z)
  return {
    name: 'tram',
    length: len,
    width: 2.65,
    r: 0.05,
    front: 100,
    rear: -100,
    clear: 0.3,
    sill: 0.3,
    nose: [0.32, lead ? 1.0 : 1.05],
    tail: [0.32, trail ? 1.0 : 1.05],
    cowl: hl + 1,
    cowlY: 1.05,
    top: hl + 0.5,
    roof: 3.02,
    crown: 0.18,
    roofEnd: -hl - 0.5,
    back: -hl - 1,
    deck: 1.05,
    beltRear: 1.05,
    tumble: 0.06,
    tuck: 0.02,
    cornerF: lead ? 1.1 : 0.03,
    cornerR: trail ? 1.1 : 0.03,
    pillarB: pillars[0] ?? 0,
    pillars,
    glassEnd: -hl + (trail ? 0.5 : 0.15),
    windows: 'all',
    face: 'bus',
    rearFace: trail ? 'cab' : undefined,
    tread: 0.1,
    planN: [2.3, 2.3],
    rake: 0.42,
    joints: [!lead, !trail],
  }
}
/** Sections of the tram (lengths, m) and the joint between them. */
export const tramLayout = { sections: [6.6, 4.2, 6.6, 4.2, 6.6], joint: 0.55, width: 2.65 }
/** The tram's geometry: body (sections, bellows, bogies, roof equipment, pantograph, doors and livery), glass, and
 * per section its spec and centre z. Model space as tramVehicle. */
export function tramGeometry(livery = { band: 0x168baf, stripe: 0x168baf }) {
  const { sections, joint } = tramLayout
  const total = sections.reduce((a, b) => a + b, 0) + joint * (sections.length - 1)
  const parts = new Kit(),
    glass = new Kit()
  const placed: { spec: BodySpec; z: number; shell: Shell }[] = []
  let z = -total / 2
  sections.forEach((len, i) => {
    const lead = i === sections.length - 1,
      trail = i === 0
    const spec = tramSection(len, lead, trail)
    const built = buildBody(spec, 'near')
    const k = new Kit()
    k.parts.push(built.body)
    const sh = built.shell
    const hw = spec.width / 2
    const side = new Proj(sh, [hw + 3, 1.4, 0], [1, 0, 0], [0, 0, 1], [-len / 2, -1.4, len / 2, 2])
    // livery: a band along the skirt and a stripe under the windows, both sides
    stamp(k, side, ribbon([[-len / 2 + (trail ? 0.9 : 0.02), 0.55 - 1.4], [len / 2 - (lead ? 0.9 : 0.02), 0.55 - 1.4]], 0.42, 0.3), { color: livery.band }, 0.004, true)
    stamp(k, side, ribbon([[-len / 2 + (trail ? 0.6 : 0.02), 0.98 - 1.4], [len / 2 - (lead ? 0.6 : 0.02), 0.98 - 1.4]], 0.06, 0.3), { color: livery.stripe }, 0.005, true)
    // double doors on both sides of the long sections, glass leaves in dark frames, a door light
    if (len > 5) {
      const dz = lead ? -0.9 : trail ? 0.9 : 0
      stamp(k, side, disc(rrect(dz, 1.5 - 1.4, 1.36, 2.3, 0.08), 1, 0.2), { color: 0x15181a, paint: -1 }, 0.008, true)
      for (const lz of [-0.33, 0.33]) stamp(k, side, disc(rrect(dz + lz, 1.55 - 1.4, 0.58, 2.05, 0.05), 1, 0.2), { color: 0x0c1418, paint: -1 }, 0.012, true)
      stamp(k, side, disc(rrect(dz, 2.72 - 1.4, 0.36, 0.06, 0.02), 1, 0.1), { color: 0xf0e6c8, paint: -1, glow: [2.4, 2.2, 1.6], lamp: Lamp.night }, 0.012, true)
    }
    const geom = k.build()
    const m = new T.Matrix4().makeTranslation(0, 0, z + len / 2)
    geom.applyMatrix4(m)
    parts.parts.push(geom)
    if (built.glass) {
      built.glass.applyMatrix4(m)
      glass.parts.push(built.glass)
    }
    placed.push({ spec, z: z + len / 2, shell: sh })
    const c = z + len / 2
    if (len > 5) {
      // bogie under the section: frame, wheels behind the skirt, roof equipment
      parts.box(2.0, 0.36, 2.3, 0, 0.34, c, { color: 0x1d252b })
      for (const x of [1, -1]) for (const bz of [-0.75, 0.75]) parts.drum(0.34, 0.12, x * 0.78, 0.34, c + bz, { color: 0x2a2d30, paint: -2 }, 16)
      parts.box(1.6, 0.32, 2.2, 0, 3.32, c + (lead ? -1.2 : trail ? 1.2 : 0.9), { color: 0xc4cacb }, 0.08)
    }
    z += len
    if (i < sections.length - 1) {
      const jz = z + joint / 2
      parts.box(2.42, 2.7, joint + 0.1, 0, 1.72, jz, { color: 0x23292e, paint: -3 }, 0.06)
      for (let f = 0; f < 6; f++) parts.box(2.46, 2.6, 0.035, 0, 1.72, jz - joint / 2 + 0.05 + (f * (joint - 0.1)) / 5, { color: 0x30373d, paint: -3 }, 0.015)
      z += joint
    }
  })
  // half pantograph on the centre section: base, lower and upper arms, the pan head
  parts.box(1.2, 0.18, 1.6, 0, 3.3, 0, { color: 0x5b6266 })
  parts.rod([0, 3.38, -0.6], [0, 4.4, 0.55], 0.04, { color: 0x3a3f43, paint: -2 }, 6)
  parts.rod([0, 4.4, 0.55], [0, 5.15, -0.35], 0.03, { color: 0x3a3f43, paint: -2 }, 6)
  parts.box(1.7, 0.05, 0.28, 0, 5.18, -0.38, { color: 0x2a2e31 })
  return { body: parts.build(), glass: glass.parts.length ? glass.build() : null, total, sections: placed }
}
function loftedTram(group: T.Group, u: LifeUniforms) {
  const g = tramGeometry()
  one(group, g.body, fleetMaterial(u, { coat: true, side: T.DoubleSide }), 0xe4e8e7)
  if (g.glass) panes(group, g.glass, u)
  const { texture, update } = destinationSign()
  const front = g.sections[g.sections.length - 1],
    back = g.sections[0]
  const add = (sec: typeof front, isFront: boolean) => {
    const sub = new T.Group()
    sub.position.z = sec.z
    surfaceSign(sub, texture, sec.shell, 1.5, 0.24, sec.spec.roof - 0.24, isFront)
    group.add(sub)
  }
  add(front, true)
  add(back, false)
  contact(group, 2.85, g.total + 0.4)
  return update
}

/** Low-floor articulated street tram, ≈ 30.2 m × 2.65 m, five sections. Same conventions as
 * transitVehicle: travels toward +z (white lamps and a route display at +z, red lamps and a second
 * display at −z), origin on the ground at the middle of the centre section. */
export function tramVehicle(group: T.Group, u?: LifeUniforms) {
  if (u) return loftedTram(group, u)
  const white = 0xe4e8e7,
    teal = 0x168baf,
    dark = 0x1d252b,
    bellows = 0x23292e
  const body = new Kit(),
    lit = new Kit()
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, f: Finish, r = 0) =>
    (f.glow && !u ? lit : body).box(w, h, d, x, y, z, f, r)
  const W = 2.65
  const glassF: Finish = u ? { color: 0x1a2c36, paint: -1, glow: [0.62, 0.55, 0.42], lamp: Lamp.night } : { color: 0x2a4a5a }
  const sections = [
    { len: 6.6, cab: -1 },
    { len: 4.2, cab: 0 },
    { len: 6.6, cab: 0 },
    { len: 4.2, cab: 0 },
    { len: 6.6, cab: 1 },
  ]
  const joint = 0.55
  const total = sections.reduce((a, s) => a + s.len, 0) + joint * (sections.length - 1)
  let z = -total / 2
  sections.forEach((s, i) => {
    const c = z + s.len / 2
    add(W, 3.0, s.len, 0, 1.85, c, { color: white }, 0.14)
    add(W + 0.01, 0.42, s.len - 0.1, 0, 0.55, c, { color: teal })
    add(W - 0.16, 0.12, s.len - 0.3, 0, 3.4, c, { color: 0xc9cfcf })
    // Window band with pillars; doors on both sides of the long sections.
    add(W + 0.016, 1.38, s.len - 0.5, 0, 1.92, c, glassF)
    const panes = Math.max(2, Math.round(s.len / 1.4))
    for (let j = 0; j <= panes; j++) {
      const pz = c - (s.len - 0.5) / 2 + (j * (s.len - 0.5)) / panes
      for (const x of [1, -1]) add(0.02, 1.38, 0.08, x * (W / 2 + 0.01), 1.92, pz, { color: white })
    }
    add(W + 0.02, 0.06, s.len - 0.4, 0, 2.64, c, { color: teal })
    if (s.len > 5)
      for (const x of [1, -1]) {
        add(0.03, 2.3, 1.3, x * (W / 2 + 0.012), 1.5, c + s.cab * -0.9, { color: 0x24343d, paint: u ? -1 : 0 })
        add(0.035, 2.3, 0.04, x * (W / 2 + 0.014), 1.5, c + s.cab * -0.9, { color: 0x9aa3a6 })
      }
    // Roof equipment and bogies.
    if (s.len > 5) {
      add(1.6, 0.32, 2.2, 0, 3.6, c + s.cab * 0.8, { color: 0xc4cacb }, 0.08)
      add(W - 0.5, 0.42, 2.3, 0, 0.32, c, { color: dark })
      for (const x of [1, -1])
        for (const dz of [-0.75, 0.75]) body.drum(0.34, 0.14, x * 0.95, 0.34, c + dz, { color: 0x15191c }, 12)
    }
    if (s.cab !== 0) {
      const end = c + (s.cab * s.len) / 2
      add(W - 0.1, 0.32, 0.3, 0, 0.55, end + s.cab * 0.05, { color: teal }, 0.1)
      add(W - 0.3, 1.45, 0.06, 0, 2.0, end + s.cab * 0.02, { color: 0x1a2c36, paint: u ? -1 : 0 }, 0.04)
      add(2.1, 0.42, 0.08, 0, 3.0, end + s.cab * 0.01, { color: 0x111518 })
      const front = s.cab > 0
      for (const x of [1, -1]) {
        add(0.32, 0.14, 0.06, x * 0.95, 1.0, end + s.cab * 0.04, {
          color: front ? 0xffedcf : 0xff4a33,
          paint: -1,
          glow: front ? [9, 8.4, 7.4] : [4, 0.2, 0.1],
          lamp: Lamp.marker,
        })
        add(0.1, 1.2, 0.3, x * (W / 2 + 0.05), 2.35, end - s.cab * 0.35, { color: dark })
      }
    }
    z += s.len
    if (i < sections.length - 1) {
      const jz = z + joint / 2
      add(W - 0.2, 2.85, joint + 0.1, 0, 1.85, jz, { color: bellows })
      for (const dy of [0.9, 1.6, 2.3]) add(W - 0.16, 0.06, joint, 0, dy, jz, { color: 0x3a4248 })
      z += joint
    }
  })
  // Half pantograph on the centre section.
  const pz = 0
  body.box(1.2, 0.18, 1.6, 0, 3.55, pz, { color: 0x5b6266 })
  body.rod([0, 3.62, pz - 0.6], [0, 4.6, pz + 0.55], 0.04, { color: 0x3a3f43 }, 5)
  body.rod([0, 4.6, pz + 0.55], [0, 5.35, pz - 0.35], 0.03, { color: 0x3a3f43 }, 5)
  body.box(1.7, 0.05, 0.28, 0, 5.38, pz - 0.38, { color: 0x2a2e31 })
  assemble(group, body, lit, u)
  const { texture, update } = destinationSign()
  sign(group, texture, 1.96, 0.36, 3.0, total / 2 + 0.06, false)
  sign(group, texture, 1.96, 0.36, 3.0, -total / 2 - 0.06, true)
  contact(group, W + 0.2, total + 0.4)
  return update
}
