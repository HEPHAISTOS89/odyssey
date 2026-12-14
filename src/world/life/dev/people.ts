import * as T from 'three'
import { createStage } from './stage'
import { lifeUniforms } from '../uniforms'
import { bike } from '../rig'
import { crowdMesh, Pose, pedestrianTriangles, stride } from '../humans'
import { dress, type Locale } from '../people'
import { Figure, figureStride, type PoseKind } from '../figure'

// Dev gallery for people. Params: m (minute), t (freeze time, s), wet, city (locale), seed, lod (0…2),
// cam: row | one | traveler | crowd | street; pose: walk | stand | phone | umbrella | coffee | sit | ride;
// turn (degrees, 0 faces the camera), n (people in a row), i (which one for cam=one), f (traveller pose for
// cam=traveler with solo), lamps (night street lamps through the lifeLamp uniforms).
const q = new URLSearchParams(location.search)
const num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d)
const minute = num('m', 690)
const frozen = q.has('t') ? +q.get('t')! : null
const cam = q.get('cam') ?? 'row'
const wet = q.get('wet') === '1'
const locale = (q.get('city') ?? 'seattle') as Locale
const lod = num('lod', 0)
const seed = num('seed', 11)
const turn = (num('turn', 0) * Math.PI) / 180
const poseName = q.get('pose') ?? 'walk'
const focus = (q.get('f') ?? 'walk') as PoseKind | 'slope'

const stage = createStage()
stage.setMinute(minute)
const { scene, camera, controls } = stage
const u = lifeUniforms()
u.lifeNight.value = 1 - stage.daylight
u.lifeWet.value = wet ? 1 : 0

const asphalt = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardMaterial({ color: wet ? 0x2c2e31 : 0x55585c, roughness: wet ? 0.35 : 0.92 }))
asphalt.rotation.x = -Math.PI / 2
asphalt.receiveShadow = true
scene.add(asphalt)
const paving = new T.Mesh(new T.BoxGeometry(40, 0.02, 7), new T.MeshStandardMaterial({ color: wet ? 0x5d5c58 : 0x9c9a92, roughness: wet ? 0.4 : 0.9 }))
paving.position.set(0, -0.009, -2)
paving.receiveShadow = true
scene.add(paving)

// street lamps that light street-life surfaces through the lamp uniforms, as index.ts does after dark
const lamps: T.Vector3[] = [
  [-4.5, 5.2, 1.2],
  [4.5, 5.2, 1.2],
  [0, 5.2, -9],
  [-12, 5.2, -6],
  [12, 5.2, -6],
  [0, 5.2, 12],
].map(([x, y, z]) => new T.Vector3(x, y, z))
if (q.get('lamps') !== '0' && stage.daylight < 0.5) {
  const pole = new T.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.6 })
  const head = new T.MeshStandardMaterial({ color: 0x111111, emissive: 0xffe2b0, emissiveIntensity: 6 })
  lamps.forEach((p, i) => {
    const m = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, p.y, 8), pole)
    m.position.set(p.x, p.y / 2, p.z - 0.6)
    m.castShadow = true
    scene.add(m)
    const h = new T.Mesh(new T.BoxGeometry(0.35, 0.12, 0.8), head)
    h.position.copy(p)
    scene.add(h)
    u.lifeLamp.value[i].set(p.x, p.y, p.z, 28 * (1 - stage.daylight))
  })
  // what the lamps do to the ground, roughly, so the frame reads as a lit street
  for (const p of lamps) {
    const l = new T.PointLight(0xffd9a0, 18 * (1 - stage.daylight), 18, 2)
    l.position.copy(p)
    scene.add(l)
  }
}

function standInBike(color = 0x2f8f6a) {
  const g = new T.Group()
  const m = new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 })
  const dark = new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 })
  const rod = (a: T.Vector3, b: T.Vector3, r = 0.016, mat = m) => {
    const d = b.clone().sub(a)
    const c = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), mat)
    c.position.copy(a).add(b).multiplyScalar(0.5)
    c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
    c.castShadow = true
    g.add(c)
  }
  const R = bike.wheelR,
    half = bike.wheelbase / 2
  const rear = new T.Vector3(0, R, -half),
    front = new T.Vector3(0, R, half),
    crank = new T.Vector3(...bike.crank),
    seat = new T.Vector3(...bike.seat),
    headT = new T.Vector3(0, 0.82, 0.36)
  for (const z of [-half, half]) {
    const w = new T.Mesh(new T.TorusGeometry(R - 0.02, 0.02, 6, 24), dark)
    w.rotation.y = Math.PI / 2
    w.position.set(0, R, z)
    w.castShadow = true
    g.add(w)
  }
  rod(rear, crank)
  rod(crank, seat.clone().add(new T.Vector3(0, -0.05, 0)))
  rod(seat.clone().add(new T.Vector3(0, -0.12, 0)), headT)
  rod(crank, headT)
  rod(headT, front)
  rod(rear, seat.clone().add(new T.Vector3(0, -0.12, 0)))
  rod(headT, new T.Vector3(0, bike.bars[1], bike.bars[2] - 0.04))
  rod(new T.Vector3(bike.bars[0], bike.bars[1], bike.bars[2]), new T.Vector3(-bike.bars[0], bike.bars[1], bike.bars[2]), 0.012, dark)
  const saddle = new T.Mesh(new T.BoxGeometry(0.13, 0.04, 0.26), dark)
  saddle.position.set(seat.x, seat.y - 0.02, seat.z)
  g.add(saddle)
  return g
}
function bench(width: number) {
  const b = new T.Mesh(new T.BoxGeometry(width, 0.06, 0.45), new T.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.8 }))
  b.position.set(0, 0.42, -0.225)
  const legs = new T.Mesh(new T.BoxGeometry(width - 0.2, 0.4, 0.3), new T.MeshStandardMaterial({ color: 0x2b2d31 }))
  legs.position.set(0, 0.2, -0.22)
  const back = new T.Mesh(new T.BoxGeometry(width, 0.4, 0.05), b.material)
  back.position.set(0, 0.72, -0.47)
  const g = new T.Group()
  for (const m of [b, legs, back]) {
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}

// --- crowd figures ---------------------------------------------------------------------------------------------------
interface Person {
  look: number
  pose: number
  moving: boolean
  x: number
  z: number
  heading: number
  phase: number
  speed: number
}
const poses: Record<string, number> = { walk: Pose.walk, stand: Pose.stand, phone: Pose.phone, umbrella: Pose.umbrella, coffee: Pose.coffee, sit: Pose.sit, ride: Pose.ride }
const people: Person[] = []
let rs = seed * 7919 + 1
const rand = () => ((rs = (rs * 16807) % 2147483647) / 2147483647)
const lookOf = () => Math.floor(rand() * 4294967296)
if (cam === 'row' || cam === 'one') {
  if (cam === 'one') for (let k = 0; k < num('i', 0); k++) lookOf()
  const n = cam === 'one' ? 1 : num('n', 7)
  for (let i = 0; i < n; i++)
    people.push({ look: lookOf(), pose: poses[poseName] ?? Pose.walk, moving: ['walk', 'phone', 'umbrella', 'coffee', 'ride'].includes(poseName), x: (i - (n - 1) / 2) * 1.05, z: 0, heading: turn, phase: rand() * 6.28, speed: 1.3 })
} else if (cam === 'crowd' || cam === 'street') {
  for (let i = 0; i < 90; i++) {
    const x = (rand() - 0.5) * 26,
      z = -2 - rand() * 22
    const r = rand()
    const pose = r < 0.6 ? Pose.walk : r < 0.72 ? Pose.phone : r < 0.8 ? Pose.coffee : r < 0.92 ? Pose.stand : Pose.sit
    const moving = pose !== Pose.stand && pose !== Pose.sit
    people.push({ look: lookOf(), pose: wet && moving && rand() < 0.6 ? Pose.umbrella : pose, moving, x, z, heading: moving ? (rand() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (rand() - 0.5) * 0.4 : rand() * 6.28, phase: rand() * 6.28, speed: 1.15 + rand() * 0.35 })
  }
}
const crowd = crowdMesh(u, Math.max(1, people.length), lod)
scene.add(crowd)
const attr = (name: string) => crowd.geometry.getAttribute(name) as T.InstancedBufferAttribute
const looks = people.map((p, i) => {
  const L = dress(p.look, { locale, minute, wet })
  crowd.setColorAt(i, new T.Color(L.top))
  const b = new T.Color(L.bottom)
  attr('bottom').setXYZ(i, b.r, b.g, b.b)
  attr('tone').setXY(i, L.skin, L.hair)
  attr('style').setX(i, L.style)
  attr('dress').setXYZW(i, L.coat, L.inner, L.accessory, L.dress)
  attr('build').setXYZW(i, L.body.fem, L.body.mass, L.body.age, L.build)
  if (p.pose === Pose.walk && cam !== 'row' && cam !== 'one') p.pose = L.umbrella && wet ? Pose.umbrella : L.carry === 'phone' ? Pose.phone : L.carry === 'coffee' ? Pose.coffee : Pose.walk
  if (p.pose === Pose.sit) {
    const b2 = bench(0.8)
    b2.position.set(p.x, 0, p.z)
    b2.rotation.y = p.heading
    scene.add(b2)
  }
  if (p.pose === Pose.ride) {
    const b2 = standInBike(0x8a2b2b)
    b2.position.set(p.x, 0, p.z)
    b2.rotation.y = p.heading
    scene.add(b2)
  }
  return L
})
for (const name of ['bottom', 'tone', 'style', 'dress', 'build']) attr(name).needsUpdate = true
crowd.instanceColor!.needsUpdate = true
crowd.count = people.length

// --- the traveller in every pose -------------------------------------------------------------------------------------
const kinds: PoseKind[] = ['walk', 'board', 'stand', 'wait', 'sit', 'ride']
const figures =
  cam === 'traveler'
    ? kinds.map((kind, i) => {
        const f = new Figure({}, u)
        f.group.position.set((i - (kinds.length - 1) / 2) * 1.5, 0, 0)
        scene.add(f.group)
        if (kind === 'sit') {
          const b = bench(0.7)
          b.position.copy(f.group.position)
          scene.add(b)
        }
        if (kind === 'ride') {
          const b = standInBike(0x1b6fa8)
          b.position.copy(f.group.position)
          scene.add(b)
        }
        return { f, kind }
      })
    : []
const grade = 0.15
const slopeFigure = cam === 'traveler' ? new Figure({}, u) : null
if (slopeFigure) {
  slopeFigure.group.position.set(6.5, 0.6, 0)
  scene.add(slopeFigure.group)
  const ramp = new T.Mesh(new T.BoxGeometry(1.6, 0.2, 9), new T.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.9 }))
  ramp.rotation.x = -Math.atan(grade)
  ramp.position.set(6.5, 0.6 - 0.1 / Math.cos(Math.atan(grade)), 0)
  ramp.receiveShadow = true
  scene.add(ramp)
}

const m4 = new T.Matrix4(),
  quat = new T.Quaternion(),
  pos = new T.Vector3(),
  scl = new T.Vector3(1, 1, 1)
const yAxis = new T.Vector3(0, 1, 0)
const gait = attr('gait')
function frame(time: number) {
  u.lifeTime.value = time
  people.forEach((p, i) => {
    const s = looks[i].body.scale
    // walkers in the scene travel; in a row they walk on the spot (a treadmill), the phase as if travelling
    const travel = cam === 'crowd' || cam === 'street' ? (p.moving && p.pose !== Pose.ride ? p.speed * time : 0) : 0
    quat.setFromAxisAngle(yAxis, p.heading)
    pos.set(p.x + Math.sin(p.heading) * travel, 0, p.z + Math.cos(p.heading) * travel)
    if (Math.abs(pos.x) > 15) pos.x -= Math.sign(pos.x) * 30
    m4.compose(pos, quat, scl)
    crowd.setMatrixAt(i, m4)
    const phase = p.pose === Pose.ride ? p.phase + time * 5.2 : p.phase + (time * p.speed * Math.PI * 2) / (stride * s)
    gait.setXYZW(i, p.moving ? phase : p.phase, p.moving ? 1 : 0, p.pose, s)
  })
  crowd.instanceMatrix.needsUpdate = true
  gait.needsUpdate = true
  for (const { f, kind } of figures)
    f.pose({ kind, phase: kind === 'ride' ? time * 5.2 : (time * 1.35 * Math.PI * 2) / figureStride, speed: kind === 'walk' ? 1.35 : kind === 'board' ? 0.7 : 0, time, hold: wet && (kind === 'walk' || kind === 'stand') ? 'umbrella' : undefined })
  slopeFigure?.pose({ kind: 'walk', phase: (time * 1.2 * Math.PI * 2) / figureStride, speed: 1.2, time, ground: (_x, z) => grade * z })
}

const fig = (k: string) => (k === 'slope' ? slopeFigure!.group.position : figures.find((f) => f.kind === k)!.f.group.position)
const views: Record<string, () => void> = {
  row: () => {
    const w = Math.max(3.5, people.length * 0.9)
    camera.position.set(0, num('py', 1.45), num('dist', w * 1.05))
    controls.target.set(0, num('ty', 0.95), 0)
  },
  one: () => {
    camera.position.set(0, num('py', 1.35), num('dist', 2.6))
    controls.target.set(0, num('ty', 0.92), 0)
  },
  traveler: () => {
    if (q.has('solo')) {
      const p = fig(focus)
      camera.position.set(p.x + num('dx', 0), p.y + 1.3, p.z + num('dist', 2.8))
      controls.target.set(p.x, p.y + 0.9, p.z)
    } else {
      camera.position.set(0.4, 1.35, 8.4)
      controls.target.set(0.4, 0.85, 0)
    }
  },
  crowd: () => {
    camera.position.set(1, 5.2, 9)
    controls.target.set(0, 0.6, -9)
  },
  street: () => {
    camera.position.set(-4, 1.65, 4)
    controls.target.set(1, 1.1, -8)
  },
}
;(views[cam] ?? views.row)()
if (q.has('solo') && cam === 'traveler') {
  for (const { f, kind } of figures) f.group.visible = kind === focus
  if (slopeFigure) slopeFigure.group.visible = focus === 'slope'
}
controls.update()

const hud = document.getElementById('hud')!
const sizes = { lod0: pedestrianTriangles(0), lod1: pedestrianTriangles(1), lod2: pedestrianTriangles(2) }
let frames = 0
const start = performance.now()
function loop() {
  const time = frozen ?? (performance.now() - start) / 1000
  frame(time)
  stage.render()
  frames++
  hud.textContent = `calls ${stage.calls} · tris ${stage.triangles} · person lod0 ${sizes.lod0} lod1 ${sizes.lod1} lod2 ${sizes.lod2}`
  if (frames === 6) {
    ;(window as unknown as { __report: unknown }).__report = { calls: stage.calls, triangles: stage.triangles, ...sizes, looks: looks.slice(0, 12).map((l) => ({ top: l.top.toString(16), style: l.style, carry: l.carry, umbrella: l.umbrella, fem: +l.body.fem.toFixed(2), age: +l.body.age.toFixed(2) })) }
    ;(window as unknown as { __ready: boolean }).__ready = true
  }
  requestAnimationFrame(loop)
}
loop()
