import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildStreets, pose, Turn } from '../../src/world/life/roads'
import { Kind, Traffic } from '../../src/world/life/traffic'
import { classOf, cityFleet, Fleet, signalsOf } from '../../src/world/life/fleet'
import { lifeUniforms } from '../../src/world/life/uniforms'
import { Ground } from '../../src/world/env/ground'
import { city, world } from './fixtures'

const { net, geo } = city('seattle')
const w = world('seattle')
const streets = buildStreets(net, geo, w)
const ground = new Ground(w)

/** A lane whose end has a connector turning `turn`, long enough to sit a car far from and close to its stop line. */
function laneTurning(turn: number) {
  for (const p of streets.paths) {
    if (p.kind !== 0 || p.length < 80) continue
    const c = p.next.find((k) => streets.paths[k].turn === turn)
    if (c !== undefined) return { lane: p.id, connector: c }
  }
  throw Error('no lane with that turn')
}
function oneCar(lane: number, at: number) {
  const t = new Traffic(streets, { capacity: 8, seed: 3, closed: true })
  const i = t.spawn(true, lane, at, Kind.Car)
  assert.ok(i >= 0, 'spawned')
  return { t, i }
}

test('lamp state follows the microsimulation: brake on deceleration and at a standstill, indicators for turns and lane changes', () => {
  const out = [0, 0, 0, 0]
  const L = laneTurning(Turn.L),
    R = laneTurning(Turn.R)
  const { t, i } = oneCar(L.lane, streets.paths[L.lane].length - 20)
  t.next[i] = L.connector
  t.target[i] = -1
  t.lat[i] = 0
  t.v[i] = 9
  t.acc[i] = 0
  t.stopped[i] = 0
  assert.deepEqual(signalsOf(t, i, 0, out), [0, 0, 1, 0], 'left indicator 20 m before a left turn, no brake while cruising')
  t.acc[i] = -2.5
  assert.equal(signalsOf(t, i, 1, out)[1], 1, 'brake lamps when decelerating hard')
  assert.equal(out[0], 1, 'lights follow the caller (night or rain)')
  t.acc[i] = -0.3
  assert.equal(signalsOf(t, i, 0, out)[1], 0, 'no brake lamps when coasting')
  t.v[i] = 0
  t.acc[i] = 0
  t.stopped[i] = 1
  assert.equal(signalsOf(t, i, 0, out)[1], 1, 'brake held while standing')
  // far from the junction: no indicator yet
  t.s[i] = 30
  t.v[i] = 9
  t.stopped[i] = 0
  assert.deepEqual(signalsOf(t, i, 0, out).slice(2), [0, 0], 'no indicator 45 m or more before the turn')
  const r = oneCar(R.lane, streets.paths[R.lane].length - 10)
  r.t.next[r.i] = R.connector
  assert.deepEqual(signalsOf(r.t, r.i, 0, out).slice(2), [0, 1], 'right indicator before a right turn')
  // a lane change wanted to the right (larger offset), then under way to the left
  const link = streets.links.find((l) => l.lanes2[0].length >= 2 && streets.paths[l.lanes2[0][0]].length > 60)!
  const [a, b] = l2(link.lanes2[0])
  const c = oneCar(a, 30)
  c.t.next[c.i] = -1
  c.t.target[c.i] = b
  const toRight = streets.paths[b].offset > streets.paths[a].offset
  assert.deepEqual(signalsOf(c.t, c.i, 0, out).slice(2), toRight ? [0, 1] : [1, 0], 'indicator on the side of a wanted lane change')
  c.t.target[c.i] = -1
  c.t.lat[c.i] = 0.8
  assert.deepEqual(signalsOf(c.t, c.i, 0, out).slice(2), [1, 0], 'left indicator while moving across to the left')
})
const l2 = (lanes: number[]) => [lanes[0], lanes[1]] as const

/** A fleet with a few cars in front of a camera. */
function scene(night = 0) {
  const traffic = new Traffic(streets, { capacity: 400, seed: 11 })
  const j = streets.junctions.find((x) => x.signal && x.legs.length >= 4)!
  traffic.setFocus(j.x, j.z, 300)
  traffic.demand = 1
  traffic.fill()
  for (let k = 0; k < 200; k++) traffic.step(0.1)
  const fleet = new Fleet(traffic, streets, ground, lifeUniforms(), [], { compact: false, city: 'seattle' })
  const camera = new T.PerspectiveCamera(50, 1.6, 0.5, 5000)
  const h = ground.height(j.x, j.z)
  camera.position.set(j.x - 10, h + 12, j.z - 10)
  camera.lookAt(j.x + 100, h, j.z + 100)
  camera.updateMatrixWorld()
  return { traffic, fleet, camera, frame: { camera, near: 230, night, wet: false, stamp: 1 } }
}

test('the fleet writes each vehicle’s lamp state into its instance: one car, read back from the mesh it was drawn in', () => {
  const { traffic, fleet, frame } = scene(1)
  // keep one car, in view and near the camera, and drop the rest
  const cam = frame.camera
  const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
  const at = [0, 0, 0, 0]
  let keep = -1,
    best = Infinity
  for (let i = 0; i < traffic.cap; i++) {
    if (!traffic.alive[i] || traffic.kind[i] !== Kind.Car || streets.paths[traffic.path[i]].kind !== 0) continue
    pose(streets, streets.paths[traffic.path[i]], Math.max(0, traffic.s[i] - 2.3), at, 0)
    const v = new T.Vector3(at[0], ground.height(at[0], at[1]) + 1, at[1])
    const d = v.distanceTo(cam.position)
    if (frustum.containsPoint(v) && d < best && d > 8) {
      best = d
      keep = i
    }
  }
  assert.ok(keep >= 0 && best < 50, `a car in view (${best.toFixed(1)} m)`)
  for (let i = 0; i < traffic.cap; i++) if (traffic.alive[i] && i !== keep) traffic.remove(i, 2)
  assert.equal(traffic.count, 1)
  traffic.acc[keep] = -3
  fleet.update(frame)
  const meshes = fleet.group.children.filter((c): c is T.InstancedMesh => c instanceof T.InstancedMesh && /^street-life:(sedan|hatch|suv|van|pickup|taxi|bus|far-traffic)(:close)?$/.test(c.name))
  const drawn = meshes.filter((m) => m.count > 0)
  assert.equal(drawn.length, 1, `one body drawn (${drawn.map((m) => m.name + ':' + m.count)})`)
  const sig = (drawn[0].geometry.getAttribute('signal').array as Float32Array).slice(0, 4)
  assert.deepEqual([...sig], signalsOf(traffic, keep, 1, [0, 0, 0, 0]), 'instance signal = microsimulation lamp state')
  assert.equal(sig[1], 1, 'braking')
  const run = drawn[0].geometry.getAttribute('run')
  if (run) assert.equal(run.getX(0), 1, 'a moving car runs its daytime lights')
})

test('per-frame instance attributes are flagged for upload every frame they are written', () => {
  const { fleet, frame } = scene(0.8)
  fleet.update(frame)
  const meshes = fleet.group.children.filter((c): c is T.InstancedMesh => c instanceof T.InstancedMesh)
  const names = ['signal', 'run', 'coat', 'gait', 'bottom', 'tone', 'style']
  const before = meshes.map((m) => ({
    matrix: m.instanceMatrix.version,
    color: m.instanceColor?.version ?? 0,
    attrs: names.map((n) => (m.geometry.getAttribute(n) as T.BufferAttribute | undefined)?.version ?? -1),
  }))
  fleet.update(frame)
  let checked = 0
  meshes.forEach((m, k) => {
    if (m.name === 'street-life:headlight-beams') {
      assert.ok(m.instanceMatrix.version > before[k].matrix, 'beams matrices')
      return
    }
    assert.ok(m.instanceMatrix.version > before[k].matrix, `${m.name}: instance matrices not flagged`)
    if (m.instanceColor) assert.ok(m.instanceColor.version > before[k].color, `${m.name}: instance colours not flagged`)
    names.forEach((n, j) => {
      const a = m.geometry.getAttribute(n) as T.BufferAttribute | undefined
      if (!a || !(a as T.InstancedBufferAttribute).isInstancedBufferAttribute) return
      assert.ok(a.version > before[k].attrs[j], `${m.name}: ${n} not flagged`)
      checked++
    })
  })
  assert.ok(checked > 20, `attributes checked ${checked}`)
  const drawnClose = meshes.filter((m) => m.name.endsWith(':close') && !m.name.includes('wheels')).reduce((a, m) => a + m.count, 0)
  const seated = meshes.find((m) => m.name === 'street-life:occupants')!
  assert.ok(drawnClose > 0 && seated.count >= drawnClose, `drivers in close cars (${seated.count} seated in ${drawnClose})`)
})

test('city fleets: mixes are proportions, taxis and buses wear the city’s colours, class draws follow the mix', () => {
  for (const id of ['seattle', 'nyc', 'chicago', 'sf', 'dallas', 'elsewhere']) {
    const f = cityFleet(id)
    assert.ok(Math.abs(f.mix.reduce((a, b) => a + b, 0) - 1) < 0.02, `${id} mix sums to 1`)
    assert.ok(f.taxi.length > 0)
    const counts = [0, 0, 0, 0, 0]
    const n = 20000
    for (let k = 0; k < n; k++) counts[classOf(f.mix, (k + 0.5) / n)]++
    counts.forEach((c, k) => assert.ok(Math.abs(c / n - f.mix[k] / f.mix.reduce((a, b) => a + b, 0)) < 0.01, `${id} class ${k}`))
  }
  assert.deepEqual(cityFleet('nyc').taxi, [0xf2b51c], 'New York taxis are yellow')
  assert.ok(cityFleet('dallas').mix[4] > 2 * cityFleet('nyc').mix[4], 'more pickups in Dallas than in New York')
  assert.notEqual(cityFleet('nyc').bus.band, cityFleet('seattle').bus.band, 'liveries differ by city')
})
