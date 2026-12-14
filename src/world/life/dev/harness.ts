import * as T from 'three'
import type { Means } from '../../../model/route'
import { devScenario } from '../../dev/scenario'
import { weekday } from '../../env/astro'
import { Ground } from '../../env/ground'
import { createStreetLife, lifeStats, type LifeFrame } from '../index'
import { createStage } from './stage'

/** Dev harness for street life: stands in for CityView (terrain, rough buildings, a sun and sky,
 * cameras, a clock) so the module can be judged on its own. URL parameters drive screenshots:
 * city, m (minute), day, wet, mode, cam (overview|junction|street|follow|free), x, z, px, py, pz,
 * warm (seconds of traffic before the first picture), frames, bloom, reduce, compact, hide. */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d)
const city = q.get('city') ?? 'seattle'
const stage = createStage({ bloom: q.get('bloom') !== '0', shadows: q.get('shadows') !== '0' })
const { scene, camera, controls, renderer } = stage
const status = document.getElementById('stats')!

let mode = (q.get('mode') ?? 'transit') as Means
let dev = await devScenario(city, { means: mode, depart: num('depart', 500) })
const { geo, world, net } = dev.input(1, 0)
const offer = net.offer
const ground = new Ground(world)

// Terrain stand-in.
{
  const span = 5700,
    seg = 256
  const g = new T.PlaneGeometry(span, span, seg, seg).rotateX(-Math.PI / 2)
  const p = g.attributes.position as T.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setY(i, ground.height(p.getX(i), p.getZ(i)) - 0.05)
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x6d7466, roughness: 1 }))
  mesh.receiveShadow = true
  scene.add(mesh)
}
// Rough buildings: oriented boxes from footprints (context only; city-env owns the real ones).
{
  const { local } = await import('../../../model/offers')
  const list = geo.buildings
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new T.MeshStandardMaterial({ roughness: 0.85 }), list.length)
  const m = new T.Matrix4(),
    qq = new T.Quaternion(),
    c = new T.Color()
  let k = 0
  for (const b of list) {
    const pts = b.p.map((p) => local(offer.center, p))
    if (pts.length < 3) continue
    let best = 0,
      angle = 0
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      if (d > best) {
        best = d
        angle = Math.atan2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      }
    }
    const ca = Math.cos(angle),
      sa = Math.sin(angle)
    let u0 = Infinity,
      u1 = -Infinity,
      v0 = Infinity,
      v1 = -Infinity
    for (const [x, z] of pts) {
      const u = x * ca - z * sa,
        v = x * sa + z * ca
      u0 = Math.min(u0, u)
      u1 = Math.max(u1, u)
      v0 = Math.min(v0, v)
      v1 = Math.max(v1, v)
    }
    const cu = (u0 + u1) / 2,
      cv = (v0 + v1) / 2
    const cx = cu * ca + cv * sa,
      cz = -cu * sa + cv * ca
    const base = Math.min(...pts.map(([x, z]) => ground.height(x, z)))
    qq.setFromAxisAngle(new T.Vector3(0, 1, 0), angle)
    m.compose(new T.Vector3(cx, base, cz), qq, new T.Vector3((u1 - u0) * 0.92, Math.max(4, b.h), (v1 - v0) * 0.92))
    mesh.setMatrixAt(k, m)
    mesh.setColorAt(k++, c.setHSL(0.08 + (k % 7) * 0.01, 0.08, 0.5 + (k % 5) * 0.05))
  }
  mesh.count = k
  mesh.castShadow = mesh.receiveShadow = true
  mesh.name = 'buildings'
  // Keep the view clear: no rough building within `clear` metres of the focus (screenshots only).
  const clear = num('clear', 0)
  if (clear > 0) {
    const fx = num('x', net.hubs[0][0]),
      fz = num('z', net.hubs[0][1])
    const mm = new T.Matrix4(),
      pos = new T.Vector3()
    for (let i = 0; i < k; i++) {
      mesh.getMatrixAt(i, mm)
      pos.setFromMatrixPosition(mm)
      if (Math.hypot(pos.x - fx, pos.z - fz) < clear) mesh.setMatrixAt(i, mm.makeScale(0, 0, 0))
    }
  }
  if (q.get('buildings') !== '0') scene.add(mesh)
}

let minute = num('m', 500)
let wet = q.get('wet') === '1'
const dayNumber = num('day', 2)
const life = createStreetLife({ scene, net, geo, world, ground, compact: q.get('compact') === '1', reducedMotion: q.get('reduce') === '1' })
const stats = lifeStats(life)!
addEventListener('pagehide', () => {
  life.dispose()
  stage.dispose()
})

// Cameras.
let cam = q.get('cam') ?? 'junction'
const work = net.hubs[0]
const focus = new T.Vector3(num('x', work[0]), 0, num('z', work[1]))
if (cam === 'junction' && !q.has('x')) {
  // The busiest-looking signalized junction near the office.
  let best = Infinity
  for (const j of stats.traffic.n.junctions) {
    if (!j.signal) continue
    const d = Math.hypot(j.x - work[0], j.z - work[1]) - j.legs.length * 30
    if (d < best) {
      best = d
      focus.set(j.x, 0, j.z)
    }
  }
}
focus.y = ground.height(focus.x, focus.z)
function setCamera() {
  const yaw = num('yaw', 0.7),
    pitch = num('pitch', cam === 'overview' ? 0.9 : 0.42),
    dist = num('dist', cam === 'overview' ? 3800 : cam === 'follow' ? 170 : 60)
  if (cam === 'street' || cam === 'follow') {
    const p = life.traveler.position
    const h = life.traveler.heading + (cam === 'street' ? Math.PI + num('yaw', 0.35) : 0.7)
    const big = life.traveler.riding && !/Cycle/.test(life.traveler.action)
    const d = cam === 'street' ? num('dist', big ? 22 : 7) : dist
    const el = cam === 'street' ? num('pitch', big ? 0.32 : 0.18) : 0.99
    camera.position.set(p.x + Math.sin(h) * d * Math.cos(el), p.y + 1.5 + d * Math.sin(el), p.z + Math.cos(h) * d * Math.cos(el))
    controls.target.set(p.x, p.y + (cam === 'street' ? 1.4 : 0), p.z)
  } else if (cam === 'free') {
    camera.position.set(num('px', 0), num('py', 30), num('pz', 0))
    controls.target.set(num('tx', 0), num('ty', 0), num('tz', 0))
  } else {
    const c = cam === 'overview' ? new T.Vector3(num('x', 0), 0, num('z', 0)) : focus
    controls.target.copy(c)
    camera.position.set(c.x + Math.sin(yaw) * dist * Math.cos(pitch), c.y + dist * Math.sin(pitch), c.z + Math.cos(yaw) * dist * Math.cos(pitch))
  }
  camera.updateMatrixWorld()
}

let stamp = 0
const daylight = () => stage.daylight
const frame = (delta: number): LifeFrame => {
  const input = dev.input(dayNumber, minute)
  return {
  presence: input.presence,
  routes: input.routes,
  weekend: weekday(input.day, input.start) >= 5,
  minute,
  stamp,
  delta,
  camera,
  target: controls.target,
  distance: camera.position.distanceTo(controls.target),
  street: cam === 'street',
  daylight: daylight(),
  wet,
  }
}
stage.setMinute(minute)
setCamera()
// Warm up: run the traffic before the first picture.
const warm = num('warm', 25)
for (let t = 0; t < warm; t += 0.1) {
  stamp += 0.1
  life.update(frame(0.1))
}
const samples: number[] = []
const partsAvg: Record<string, number> = {}
const frames = num('frames', 90)
let n = 0
let last = performance.now()
const hide = (q.get('hide') ?? '').split(',')
scene.traverse((o) => {
  if (hide.some((h) => h && o.name === 'street-life:' + h)) o.visible = false
})
function loop() {
  const t = performance.now()
  const dt = Math.min(0.05, (t - last) / 1000)
  last = t
  stamp += dt
  if (q.get('play') === '1') minute = Math.min(1439, minute + dt * num('rate', 0.105))
  stage.setMinute(minute)
  if (cam === 'street' || cam === 'follow') setCamera()
  life.update(frame(dt))
  samples.push(stats.ms)
  for (const [k, v] of Object.entries(stats.parts)) partsAvg[k] = (partsAvg[k] ?? v) + (v - (partsAvg[k] ?? v)) * 0.1
  stage.render()
  n++
  if (n % 15 === 0) {
    const sorted = samples.slice(-120).sort((a, b) => a - b)
    status.textContent = `life ${stats.avgMs.toFixed(2)} ms (p95 ${sorted[Math.floor(sorted.length * 0.95)].toFixed(2)})\nvehicles ${stats.vehicles} near ${stats.near} far ${stats.far}\nwalkers ${stats.walkers} tiles ${stats.tiles}\ncalls ${stage.calls} tris ${(stage.triangles / 1000).toFixed(0)}k\n${life.traveler.action}`
  }
  if (n === frames) report()
  requestAnimationFrame(loop)
}
function report() {
  const sorted = samples.slice(10).sort((a, b) => a - b)
  // Draw calls with and without street life, scene pass only (no bloom).
  const root = scene.getObjectByName('street-life')!
  const count = () => {
    renderer.info.reset()
    renderer.info.autoReset = false
    renderer.render(scene, camera)
    return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }
  }
  const shadow = renderer.shadowMap.enabled
  renderer.shadowMap.enabled = false
  const all = count()
  root.visible = false
  const without = count()
  root.visible = true
  renderer.shadowMap.enabled = shadow
  const tr = stats.traffic
  let moving = 0
  for (let i = 0; i < tr.cap; i++) if (tr.alive[i] && tr.v[i] > 0.5) moving++
  ;(window as unknown as { __report: unknown }).__report = {
    lifeMsMean: +(sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(3),
    lifeMsP95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(3),
    vehicles: stats.vehicles,
    moving,
    near: stats.near,
    far: stats.far,
    walkers: stats.walkers,
    tiles: stats.tiles,
    callsAll: all.calls,
    callsLife: all.calls - without.calls,
    trisLife: all.tris - without.tris,
    action: life.traveler.action,
    traveler: life.traveler.position.toArray().map((v) => +v.toFixed(1)),
    trafficStats: tr.stats,
    daylight: +stage.daylight.toFixed(2),
    parts: Object.fromEntries(Object.entries(partsAvg).map(([k, v]) => [k, +v.toFixed(3)])),
  }
  ;(window as unknown as { __ready: boolean }).__ready = true
}
loop()

// Interactive controls.
const slider = document.getElementById('minute') as HTMLInputElement
const clock = document.getElementById('clock')!
slider.value = String(minute)
const showClock = () => (clock.textContent = `${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}`)
showClock()
slider.oninput = () => {
  minute = +slider.value
  showClock()
}
const wetBox = document.getElementById('wet') as HTMLInputElement
wetBox.checked = wet
wetBox.onchange = () => (wet = wetBox.checked)
const modeBox = document.getElementById('mode') as HTMLSelectElement
modeBox.value = mode
modeBox.onchange = async () => {
  mode = modeBox.value as Means
  dev = await devScenario(city, { means: mode, depart: num('depart', 500) })
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]'))
  b.onclick = () => {
    cam = b.dataset.cam!
    setCamera()
  }
