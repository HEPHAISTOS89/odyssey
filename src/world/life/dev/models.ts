import * as T from 'three'
import { createStage } from './stage'
import { lifeUniforms } from '../uniforms'
import { bicycleModel, busModel, carModels, carStyles, farModel, fleetMaterial, vehicleGlass, wheelGeometry, wheelGeometryMid, type VehicleModel } from '../vehicles'
import { bike } from '../rig'
import { lampHeadAt, propModels, signalHeadMounts, walkHeadAt, type PropKind } from '../props'
import { tramVehicle, transitVehicle } from '../../transit'

// Dev gallery: every vehicle model on a ground plane. ?m=minute ?signal=x,y,z,w ?cam=name ?wet=1 ?t=seconds
const q = new URLSearchParams(location.search)
const stage = createStage()
const u = lifeUniforms()
const minute = +(q.get('m') ?? 720)
stage.setMinute(minute)
u.lifeNight.value = 1 - stage.daylight
u.lifeWet.value = +(q.get('wet') ?? 0)
u.lifeTime.value = +(q.get('t') ?? 0.4)
const signal = (q.get('signal') ?? (minute > 1260 || minute < 330 ? '1,0,0,0' : '0,0,0,0')).split(',').map(Number)
const material = fleetMaterial(u)
const lod = q.get('lod') ?? 'close'
const bodyMat = fleetMaterial(u, { coat: lod !== 'far', side: lod === 'close' ? T.DoubleSide : T.FrontSide })
const glassMat = vehicleGlass(u)
const scene = stage.scene
const ground = new T.Mesh(
  new T.PlaneGeometry(400, 400),
  new T.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.92 - 0.6 * u.lifeWet.value }),
)
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)
for (let i = -6; i <= 6; i++) {
  const line = new T.Mesh(new T.PlaneGeometry(0.12, 3), new T.MeshStandardMaterial({ color: 0xd8d4c4 }))
  line.rotation.x = -Math.PI / 2
  line.position.set(i * 3.6 + 1.8, 0.01, 0)
  scene.add(line)
}
function single(geometry: T.BufferGeometry, m: T.Matrix4, tint = 0xffffff, sig = signal) {
  const mesh = new T.InstancedMesh(geometry, material, 1)
  mesh.setMatrixAt(0, m)
  mesh.setColorAt(0, new T.Color(tint))
  geometry.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(sig), 4))
  geometry.setAttribute('run', new T.InstancedBufferAttribute(new Float32Array([+(q.get('run') ?? 1)]), 1))
  // paint flake and grime per instance (a metallic paint, a little road film)
  geometry.setAttribute('coat', new T.InstancedBufferAttribute(new Float32Array([+(q.get('flake') ?? 0.6), +(q.get('grime') ?? 0.08)]), 2))
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
const wheel = lod === 'close' ? wheelGeometry() : wheelGeometryMid()
const wheelMats: T.Matrix4[] = []
function vehicle(model: VehicleModel, x: number, z: number, heading: number, tint: number) {
  const base = new T.Matrix4().compose(new T.Vector3(x, 0, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), heading), new T.Vector3(1, 1, 1))
  const g = lod === 'mid' && model.mid ? model.mid : model.geometry
  single(g, base, tint).material = model.name === 'far' ? material : bodyMat
  if (lod === 'close' && model.glass) {
    const gm = new T.InstancedMesh(model.glass, glassMat, 1)
    gm.setMatrixAt(0, base)
    gm.renderOrder = 2
    scene.add(gm)
  }
  for (const w of model.wheels) {
    const local = new T.Matrix4().compose(
      new T.Vector3(w.x, w.r, w.z),
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), x * 0.7),
      new T.Vector3(w.w, w.r, w.r),
    )
    wheelMats.push(base.clone().multiply(local))
  }
}
const tints = [0x8a1c1c, 0x2d5f8a, 0x3a3f44, 0xe8e8e4, 0x5b6b4a, 0xf2c230]
const cars = carModels()
const solo = q.get('solo')
if (solo) {
  const all = [...cars, farModel(), busModel()]
  const m = all.find((c) => c.name === solo)!
  vehicle(m, 0, 0, 0, tints[Math.max(0, carStyles.indexOf(solo as never))] ?? 0x1f6f4a)
} else if (q.has('lineup')) {
  let z = -14
  for (const [i, m] of [...cars, busModel()].entries()) {
    vehicle(m, 0, z + m.length / 2, 0, tints[i] ?? 0x1f6f4a)
    z += m.length + 1.2
  }
} else {
  cars.forEach((m, i) => vehicle(m, (i - 2.5) * 3.6, 0, 0, tints[i]))
  vehicle(farModel(), 12.6, 0, 0, 0x6a7a8a)
  vehicle(busModel(), 20, 0, 0, 0x1f6f4a)
}
if (!solo) {
  const b = bicycleModel()
  const at = new T.Matrix4().makeTranslation(-14, 0, 0)
  single(b.frame, at, 0x2a7fd0)
  for (const z of [-bike.wheelbase / 2, bike.wheelbase / 2])
    single(b.wheel, at.clone().multiply(new T.Matrix4().makeTranslation(0, bike.wheelR, z)).multiply(new T.Matrix4().makeRotationX(0.4)), 0xffffff)
  single(b.crank, at.clone().multiply(new T.Matrix4().makeTranslation(bike.crank[0], bike.crank[1], bike.crank[2])).multiply(new T.Matrix4().makeRotationX(+(q.get('crank') ?? 0.5))), 0xffffff)
}
// Props along z = −10, facing +z.
const props = propModels()
const at = (x: number, y: number, z: number, ry = 0) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(1, 1, 1))
function many(kind: PropKind, mats: T.Matrix4[], sigs: number[][]) {
  const g = props[kind]
  const mesh = new T.InstancedMesh(g, material, mats.length)
  mats.forEach((m, i) => mesh.setMatrixAt(i, m))
  g.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(sigs.flat()), 4))
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
const row = -10
many('lampPost', [at(-16, 0, row)], [[0, 0, 0, 0]])
many('lampHead', [at(-16 + lampHeadAt[0], lampHeadAt[1], row + lampHeadAt[2])], [[0, 0, 0, 0]])
many('signalPole', [at(-11, 0, row)], [[0, 0, 0, 0]])
many(
  'signalHead',
  [...signalHeadMounts.map(([x, y, z]) => at(-11 + x, y, row + z, Math.PI / 2)), at(-8.6, 3.2, row, 0)],
  [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]],
)
many('walkHead', [at(-11 + walkHeadAt[0], walkHeadAt[1], row + walkHeadAt[2]), at(-8.6, 1.6, row)], [[0, 0, 0, 1], [1, 0, 0, 0]])
let px = -6.5
for (const kind of ['stopSign', 'hydrant', 'bin', 'bench', 'payStation', 'bollard', 'newsBox', 'streetSign'] as PropKind[]) {
  many(kind, [at(px, 0, row)], [[0, 0, 0, 0]])
  px += kind === 'bench' ? 2.4 : 1.4
}
many('shelter', [at(9.5, 0, row)], [[0, 0, 0, 0]])
many('platform', [at(0, 0, -22)], [[0, 0, 0, 0]])
// Transit: legacy look (no uniforms) at x = −10 and street-life look at x = −5; tram at x = 4, all heading +z.
for (const [x, legacy] of [[-10, true], [-5, false]] as const) {
  const g = new T.Group()
  transitVehicle(g, legacy ? undefined : u)('Lake line')
  g.position.set(x, 0, -42)
  scene.add(g)
}
{
  const g = new T.Group()
  tramVehicle(g, u)('Lake line')
  g.position.set(4, 0, -42)
  scene.add(g)
}
const wheels = new T.InstancedMesh(wheel, material, wheelMats.length)
wheelMats.forEach((m, i) => {
  wheels.setMatrixAt(i, m)
  wheels.setColorAt(i, new T.Color(0xb9bdc1))
})
wheel.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(wheelMats.length * 4), 4))
wheels.castShadow = true
scene.add(wheels)
const cams: Record<string, [number[], number[]]> = {
  all: [[-4, 9, 17], [2, 0.6, 0]],
  front: [[-6.5, 2.1, 7.2], [-4, 0.8, 0]],
  rear: [[-6.5, 2.3, -7.4], [-4, 0.8, 0]],
  side: [[-2, 1.6, 9], [-2, 0.9, 0]],
  far: [[30, 30, 60], [5, 0, 0]],
  bus: [[26, 4, 12], [20, 1.5, 0]],
  bike: [[-12.4, 1.4, 1.8], [-14, 0.6, 0]],
  suv: [[3.5, 2.0, 6.5], [1.8, 0.9, 0]],
  right: [[-7, 2.4, 6], [2, 0.9, 0]],
  lineup: [[24, 1.6, 4], [0, 1.1, 4]],
  props: [[-4, 3.2, 1.5], [-4, 1.6, -10]],
  poles: [[-4, 4, 4], [-12, 4.5, -10]],
  shelter: [[13, 2.4, -3], [9.5, 1.3, -10]],
  platform: [[8, 4, -12], [0, 1, -22]],
  transit: [[10, 5, -24], [-3, 1.8, -42]],
  tram: [[14, 5, -18], [4, 2, -38]],
  tramEnd: [[8, 3, -20], [4, 2, -28]],
  tramRear: [[10, 3.5, -66], [4, 1.8, -55]],
  lineup2: [[24, 1.6, 22], [0, 1.1, 22]],
}
const k = solo === 'bus' ? 2.4 : 1
Object.assign(cams, {
  front3q: [[3.6 * k, 1.7 * k, 5.2 * k], [0, 0.75, 0]],
  rear3q: [[-3.8 * k, 1.9 * k, -5.0 * k], [0, 0.75, 0]],
  profile: [[7.5 * k, 1.0 * k, 0], [0, 0.8 * k, 0]],
  rprofile: [[-7.5 * k, 1.0 * k, 0], [0, 0.8 * k, 0]],
  top: [[2.5 * k, 7 * k, 3 * k], [0, 0.5, 0]],
})
const name = q.get('cam') ?? 'all'
const [p, t] = cams[name] ?? cams.all
stage.camera.position.set(p[0], p[1], p[2])
stage.controls.target.set(t[0], t[1], t[2])
let frames = 0
function loop() {
  stage.render()
  if (++frames === 4) {
    let tris = 0
    scene.traverse((o) => {
      if (o instanceof T.Mesh && o !== ground) {
        const g = o.geometry as T.BufferGeometry
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3
      }
    })
    ;(window as any).__report = {
      calls: stage.calls,
      triangles: stage.triangles,
      models: Object.fromEntries(
        [
          ...cars.map((c, i) => [carStyles[i], c.triangles]),
          ['far', farModel().geometry.attributes.position.count / 3],
          ['bus', busModel().geometry.attributes.position.count / 3],
          ['wheel', wheel.attributes.position.count / 3],
          ...Object.entries(bicycleModel()).map(([k, g]) => ['bike.' + k, g.attributes.position.count / 3]),
          ...Object.entries(props).map(([k, g]) => [k, g.attributes.position.count / 3]),
          ...(['transit', 'tram'] as const).map((k) => {
            const g = new T.Group()
            ;(k === 'tram' ? tramVehicle : transitVehicle)(g, u)
            let n = 0
            g.traverse((o) => {
              if (o instanceof T.Mesh) n += o.geometry.attributes.position.count / 3
            })
            return [k, n]
          }),
        ],
      ),
    }
    ;(window as any).__ready = true
  }
  requestAnimationFrame(loop)
}
loop()
