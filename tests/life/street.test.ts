import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { along, buildStreets } from '../../src/world/life/roads'
import { bikeLaneSide, driveways, drivewayFlare, inDriveway, kerbScale } from '../../src/world/life/layout'
import { Streetscape } from '../../src/world/life/streetscape'
import { Traffic } from '../../src/world/life/traffic'
import { closeRange, Fleet } from '../../src/world/life/fleet'
import { outfit } from '../../src/world/life/people'
import { Style } from '../../src/world/life/humans'
import { lifeUniforms } from '../../src/world/life/uniforms'
import { Ground, sidewalkWidth } from '../../src/world/env/ground'
import { city, world } from './fixtures'

const { net, geo } = city('seattle')
const w = world('seattle')
const streets = buildStreets(net, geo, w)
const ground = new Ground(w)
const u = lifeUniforms()
const scape = new Streetscape(streets, ground, net, u)

test('driveways cut only residential kerbs, inside the block, apart and the same every time', () => {
  let count = 0
  for (const l of streets.links) {
    for (const sd of [1, -1] as const) {
      const d = driveways(l, sd)
      if (l.cls !== 0) assert.equal(d.length, 0)
      for (let i = 0; i < d.length; i++) {
        const [a, b] = d[i]
        assert.ok(a >= l.setA + 9 && b <= l.length - l.setB - 9, 'inside the block')
        if (i) assert.ok(a - d[i - 1][1] >= 9, 'at least 9 m apart')
        assert.ok(kerbScale(l, sd, (a + b) / 2) < 0.25 && kerbScale(l, sd, a - drivewayFlare - 0.1) === 1)
      }
      count += d.length
    }
  }
  assert.ok(count > 200, `driveways ${count}`)
  const again = buildStreets(net, geo, w)
  for (const l of again.links.slice(0, 400)) assert.deepEqual(driveways(l, 1), driveways(streets.links[l.id], 1))
})

test('parked cars keep clear of driveways and painted bike lanes, and stand in the parking lane', () => {
  const pt = [0, 0, 0, 0]
  assert.ok(scape.parked.length > 500, `parked ${scape.parked.length}`)
  for (const pc of scape.parked) {
    const l = streets.links[pc.link!]
    assert.ok(l.parking & (pc.side === 1 ? 1 : 2), 'on a side with parking')
    assert.ok(!inDriveway(l, pc.side!, pc.m!, 1.5), 'not across a driveway')
    assert.notEqual(bikeLaneSide(l), pc.side, 'not in a bike lane')
    along(l, pc.m!, pt)
    const lateral = (pc.x - pt[0]) * -pt[3] + (pc.z - pt[1]) * pt[2]
    assert.ok(Math.abs(lateral * pc.side! - (l.half - 1.05)) < 0.01, `in the parking lane (${lateral.toFixed(2)})`)
  }
})

test('street furniture is dense and on the pavement', () => {
  const by = new Map<string, number>()
  const list = (scape as unknown as { placements: { kind: string; x: number; z: number }[] }).placements
  for (const p of list) by.set(p.kind, (by.get(p.kind) ?? 0) + 1)
  for (const kind of ['lampPost', 'hydrant', 'bench', 'bin', 'planter', 'bikeRack', 'signPost', 'speedSign', 'meter', 'bollard', 'mailbox', 'signalPole', 'stopSign'])
    assert.ok((by.get(kind) ?? 0) > 20, `${kind}: ${by.get(kind) ?? 0}`)
  // along-street pieces sit between the kerb and the back of the pavement
  let off = 0,
    n = 0
  for (const p of list) {
    if (!['bench', 'bin', 'planter', 'bikeRack', 'hydrant', 'meter'].includes(p.kind)) continue
    let best = Infinity,
      half = 0
    for (const l of streets.links) {
      if (l.cls > 2) continue
      for (let k = 1; k < l.points.length; k++) {
        const a = l.points[k - 1],
          b = l.points[k]
        const dx = b[0] - a[0],
          dz = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
        const d = Math.hypot(a[0] + dx * t - p.x, a[1] + dz * t - p.z)
        if (d < best) {
          best = d
          half = l.half
        }
      }
    }
    n++
    if (best < half - 0.05 || best > half + sidewalkWidth + 0.3) off++
  }
  assert.ok(off / n < 0.03, `${off} of ${n} pieces off the pavement`)
})

test('outfits vary, coats come out in the rain, and the same person always dresses alike', () => {
  const seen = new Set<number>()
  let hats = 0,
    skirts = 0,
    coatsDry = 0,
    coatsWet = 0
  for (let i = 0; i < 2000; i++) {
    const look = Math.imul(i + 1, 2654435761) >>> 0
    const dry = outfit(look, false),
      wet = outfit(look, true)
    assert.equal(dry, outfit(look, false))
    seen.add(dry & 255)
    if ((dry & 3) === Style.hat) hats++
    if (dry & Style.skirt) skirts++
    if (dry & Style.coat) coatsDry++
    if (wet & Style.coat) coatsWet++
    assert.ok(!((dry & Style.shorts) && (dry & Style.skirt)), 'never shorts and a skirt')
    if (dry & Style.coat) assert.ok(dry & Style.sleeves, 'coats have sleeves')
  }
  assert.ok(seen.size > 40, `distinct outfits ${seen.size}`)
  assert.ok(hats > 150 && hats < 400, `hats ${hats}`)
  assert.ok(skirts > 150, `skirts ${skirts}`)
  assert.ok(coatsWet > coatsDry * 2, `coats dry ${coatsDry} wet ${coatsWet}`)
})

test('the fleet draws close cars in full detail, the middle distance coarser and the rest as one far mesh; front wheels steer', () => {
  const traffic = new Traffic(streets, { capacity: 1600, seed: 9 })
  const j = streets.junctions.find((x) => x.signal && x.legs.length >= 4)!
  traffic.setFocus(j.x, j.z, 700)
  traffic.demand = 1
  traffic.fill()
  for (let k = 0; k < 400; k++) traffic.step(0.1)
  const fleet = new Fleet(traffic, streets, ground, u, scape.parked, { compact: false })
  const camera = new T.PerspectiveCamera(50, 1.6, 0.5, 5000)
  const h = ground.height(j.x, j.z)
  camera.position.set(j.x - 12, h + 14, j.z - 12)
  camera.lookAt(j.x + 150, h, j.z + 150)
  camera.updateMatrixWorld()
  fleet.update({ camera, near: 230, night: 0, wet: false, stamp: 1 })
  const meshes = fleet.group.children.filter((c): c is T.InstancedMesh => c instanceof T.InstancedMesh)
  const count = (pred: (name: string) => boolean) => meshes.filter((m) => pred(m.name)).reduce((a, m) => a + m.count, 0)
  const close = count((n) => n.endsWith(':close') && !n.includes('wheels'))
  const mid = count((n) => /^street-life:(sedan|hatch|suv|van|pickup|taxi|bus)$/.test(n))
  const far = count((n) => n === 'street-life:far-traffic')
  assert.ok(close >= 3, `close ${close}`)
  assert.ok(mid > 5, `mid ${mid}`)
  assert.ok(far > 20, `far ${far}`)
  assert.equal(fleet.closeCount, close)
  // close bodies lie within closeRange (plan distance) of the camera
  const m4 = new T.Matrix4(),
    v = new T.Vector3()
  for (const m of meshes.filter((x) => x.name.endsWith(':close') && !x.name.includes('wheels')))
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, m4)
      v.setFromMatrixPosition(m4)
      assert.ok(Math.hypot(v.x - camera.position.x, v.z - camera.position.z) < closeRange + 8, 'close body beyond close range')
    }
  // some front wheels are yawed relative to the rear ones of the same car (turning through the junction): compare
  // the direction of each wheel's axle (its local x) in plan
  let steered = 0
  const axle = new T.Vector3()
  for (const name of ['street-life:wheels:close', 'street-life:wheels']) {
    const wheels = meshes.find((x) => x.name === name)!
    const dir = (k: number) => {
      wheels.getMatrixAt(k, m4)
      axle.set(1, 0, 0).transformDirection(m4)
      return Math.atan2(axle.z, axle.x)
    }
    for (let k = 0; k + 3 < wheels.count; k += 4) {
      const d = Math.abs(Math.atan2(Math.sin(dir(k) - dir(k + 2)), Math.cos(dir(k) - dir(k + 2))))
      if (d > 0.03 && d < 0.7) steered++
    }
  }
  assert.ok(steered > 0, 'some front wheels steer')
})
