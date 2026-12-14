import { test } from 'node:test'
import assert from 'node:assert/strict'
import { local } from '../../src/model/offers'
import { aspect, buildStreets } from '../../src/world/life/roads'
import { Crowd, Mode } from '../../src/world/life/crowd'
import { Traffic } from '../../src/world/life/traffic'
import { walkerDemand } from '../../src/world/life/demand'
import { city, world } from './fixtures'

const { net, geo } = city('seattle')
const w = world('seattle')
const streets = buildStreets(net, geo, w)
const pois = w?.pack.pois ?? []
const poiXY = pois.map((p) => local(net.offer.center, p.p))

function scene(seed: number, minute: number, at = net.hubs[0]) {
  const traffic = new Traffic(streets, { capacity: 1500, seed })
  traffic.setFocus(at[0], at[1], 600)
  traffic.demand = 0.8
  traffic.fill()
  const crowd = new Crowd(streets, { capacity: 800, seed, pois, poiXY })
  crowd.traffic = { clear: (j, leg) => traffic.legClear(j, leg), crossBusy: traffic.crossBusy }
  crowd.minute = minute
  crowd.demand = walkerDemand(minute, false)
  crowd.setFocus(at[0], at[1], 280)
  crowd.setView(at[0], at[1], 60)
  crowd.fill()
  return { traffic, crowd }
}

test('pedestrians cross a signalised leg only while its traffic is held', () => {
  const { traffic, crowd } = scene(4, 12 * 60 + 30)
  const was = new Int32Array(crowd.cap),
    mode = new Uint8Array(crowd.cap)
  let crossings = 0
  for (let k = 0; k < 20 * 240; k++) {
    was.set(crowd.walk)
    mode.set(crowd.mode)
    traffic.step(1 / 20)
    crowd.step(1 / 20)
    for (let i = 0; i < crowd.cap; i++) {
      if (!crowd.alive[i] || crowd.mode[i] !== Mode.Walk || crowd.walk[i] === was[i]) continue
      const wk = streets.walks[crowd.walk[i]]
      if (wk.kind !== 1) continue
      const j = streets.junctions[wk.junction]
      if (!j.signal) continue
      crossings++
      assert.equal(aspect(j.signal, j.legs[wk.side].phase, traffic.time), 0, 'stepped out in front of green traffic')
    }
  }
  assert.ok(crossings > 20, `only ${crossings} signalised crossings`)
})

test('walker count is conserved apart from declared sources and sinks; deterministic', () => {
  const run = () => {
    const { traffic, crowd } = scene(8, 8 * 60 + 15)
    for (let k = 0; k < 20 * 120; k++) {
      traffic.step(1 / 20)
      crowd.step(1 / 20)
      assert.equal(crowd.count, crowd.stats.spawned - crowd.stats.removed)
      if (k === 1200) crowd.setFocus(net.hubs[2][0], net.hubs[2][1], 250)
    }
    let alive = 0,
      h = 0
    for (let i = 0; i < crowd.cap; i++)
      if (crowd.alive[i]) {
        alive++
        h = (h * 33 + Math.round(crowd.x[i] * 100) + Math.round(crowd.z[i] * 100)) % 2147483647
      }
    assert.equal(alive, crowd.count)
    return h
  }
  assert.equal(run(), run())
})

test('pedestrian numbers follow the time of day and gather near places that are open', () => {
  const at = net.hubs[0]
  const noon = new Crowd(streets, { capacity: 800, seed: 1, pois, poiXY })
  noon.setFocus(at[0], at[1], 280)
  const night = new Crowd(streets, { capacity: 800, seed: 1, pois, poiXY })
  night.setFocus(at[0], at[1], 280)
  noon.minute = 12.5 * 60
  noon.demand = walkerDemand(noon.minute, false)
  night.minute = 3.5 * 60
  night.demand = walkerDemand(night.minute, false)
  assert.ok(noon.goal() > night.goal() * 6, `${noon.goal()} vs ${night.goal()}`)
  if (!pois.length) return
  // Share of walkers within 80 m of a cafe: breakfast versus late evening.
  const share = (minute: number) => {
    const c = new Crowd(streets, { capacity: 800, seed: 2, pois, poiXY })
    c.setFocus(at[0], at[1], 320)
    c.minute = minute
    c.demand = 1
    c.fill()
    const cafes = poiXY.filter((_, i) => pois[i].k === 'cafe')
    let near = 0
    for (let i = 0; i < c.cap; i++)
      if (c.alive[i] && cafes.some(([x, z]) => Math.hypot(x - c.x[i], z - c.z[i]) < 80)) near++
    return near / c.count
  }
  const breakfast = share(8 * 60 + 20),
    late = share(23 * 60)
  assert.ok(breakfast > late, `cafe share at breakfast ${breakfast.toFixed(3)} vs late ${late.toFixed(3)}`)
})
