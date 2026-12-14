import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aspect, buildStreets } from '../../src/world/life/roads'
import { Kind, Traffic } from '../../src/world/life/traffic'
import { vehicleDemand } from '../../src/world/life/demand'
import { city, ring, world } from './fixtures'

const seattle = (() => {
  const { net, geo } = city('seattle')
  return { net, streets: buildStreets(net, geo, world('seattle')) }
})()
function downtown(seed = 7, capacity = 2000) {
  const t = new Traffic(seattle.streets, { capacity, seed })
  const [x, z] = seattle.net.hubs[0]
  t.setFocus(x, z, 700)
  t.setView(x, z, 150)
  t.demand = 1
  t.budget = 1600
  t.fill()
  return t
}

/** Every alive vehicle is in exactly one queue, at the path it claims, and queues are ordered. */
function audit(t: Traffic) {
  const seen = new Uint8Array(t.cap)
  let total = 0
  for (let p = 0; p < t.n.paths.length; p++) {
    const q = t.on(p)
    for (let k = 0; k < q.length; k++) {
      const i = q[k]
      assert.equal(t.path[i], p)
      assert.equal(seen[i], 0)
      seen[i] = 1
      total++
      if (k > 0) {
        const L = q[k - 1]
        // Front bumper of the follower stays behind the rear bumper of its leader.
        assert.ok(t.s[L] - t.len[L] - t.s[i] >= -1e-6, `overlap on path ${p}: ${t.s[L]} ${t.len[L]} ${t.s[i]}`)
      }
    }
  }
  assert.equal(total, t.count)
}

test('no two vehicles overlap in a lane, and every vehicle is in exactly one lane', () => {
  const t = downtown()
  for (let k = 0; k < 20 * 60; k++) {
    t.step(1 / 20)
    if (k % 20 === 0) audit(t)
  }
  audit(t)
  assert.ok(t.count > 800)
})

test('nobody enters a junction on red', () => {
  const t = downtown(11)
  const before = new Int32Array(t.cap)
  let signalised = 0
  for (let k = 0; k < 20 * 240; k++) {
    before.set(t.path)
    t.step(1 / 20)
    for (let i = 0; i < t.cap; i++) {
      if (!t.alive[i] || before[i] < 0 || before[i] === t.path[i]) continue
      const from = t.n.paths[before[i]],
        to = t.n.paths[t.path[i]]
      // Lane changes stay on the link; a junction entry moves onto a connector or another link.
      if (from.kind !== 0 || (to.kind === 0 && to.link === from.link)) continue
      const j = t.n.junctions[from.junction]
      if (!j.signal) continue
      signalised++
      assert.notEqual(aspect(j.signal, j.legs[from.leg].phase, t.time), 0, `vehicle ${i} entered junction ${j.id} on red`)
    }
  }
  assert.equal(t.stats.redEntries, 0)
  assert.ok(signalised > 300, `only ${signalised} signalised entries observed`)
})

test('vehicle count is conserved apart from the declared sources and sinks', () => {
  const t = downtown(5)
  let last = t.count
  for (let k = 0; k < 20 * 180; k++) {
    // Move the focus and change demand so spawns and sinks are both exercised.
    if (k === 1200) t.setFocus(seattle.net.hubs[1][0], seattle.net.hubs[1][1], 500)
    if (k === 2400) t.demand = 0.2
    t.step(1 / 20)
    const removed = t.stats.removed.reduce((a, b) => a + b, 0)
    assert.equal(t.count, t.stats.spawned - removed)
    last = t.count
  }
  audit(t)
  assert.ok(t.stats.removed[1] + t.stats.removed[2] > 0, 'sinks were exercised')
  assert.ok(last < 1600)
})

test('a closed ring conserves its vehicles exactly', () => {
  const n = buildStreets(ring(), null, null)
  const t = new Traffic(n, { capacity: 200, seed: 3, closed: true })
  const lanes = n.paths.filter((p) => p.kind === 0 && n.links[p.link].length > 300)
  for (const p of lanes) for (let s = 10; s < p.length - 5; s += 25) t.spawn(true, p.id, s, Kind.Car)
  const start = t.count
  for (let k = 0; k < 20 * 300; k++) t.step(1 / 20)
  assert.equal(t.count, start)
  assert.equal(t.stats.removed.reduce((a, b) => a + b, 0), 0)
  audit(t)
})

/** Flow on a closed ring at a given number of vehicles: mean of Σv / L over the last 4 minutes. */
function ringFlow(count: number, wet = false) {
  const n = buildStreets(ring(), null, null)
  const t = new Traffic(n, { capacity: 400, seed: 9, closed: true })
  t.wet = wet
  const lanes = n.paths.filter((p) => p.kind === 0)
  const length = lanes.reduce((a, p) => a + p.length, 0)
  const total = lanes.reduce((a, p) => a + p.length, 0)
  // Evenly spaced along the lanes (both directions).
  let placed = 0
  for (let k = 0; k < count; k++) {
    let m = ((k + 0.5) / count) * total
    for (const p of lanes) {
      if (m < p.length) {
        if (t.spawn(true, p.id, Math.max(5, m), Kind.Car) >= 0) placed++
        break
      }
      m -= p.length
    }
  }
  for (let k = 0; k < 20 * 240; k++) t.step(1 / 20)
  let sum = 0,
    samples = 0
  for (let k = 0; k < 20 * 240; k++) {
    t.step(1 / 20)
    if (k % 10) continue
    let v = 0
    for (let i = 0; i < t.cap; i++) if (t.alive[i]) v += t.v[i]
    sum += v / (length / 1000)
    samples++
  }
  return { density: (placed / length) * 1000, flow: (sum / samples) * 3.6, placed } // flow in veh/h per lane
}

test('the fundamental diagram rises then falls with density', () => {
  const points = [8, 30, 60, 110, 170, 250].map((c) => ringFlow(c))
  const flows = points.map((p) => p.flow)
  const peak = Math.max(...flows)
  const at = flows.indexOf(peak)
  console.log('density veh/km/lane → flow veh/h/lane:', points.map((p) => `${p.density.toFixed(0)}→${p.flow.toFixed(0)}`).join('  '))
  assert.ok(at > 0 && at < flows.length - 1, 'peak is interior')
  assert.ok(flows[0] < peak * 0.6, 'free flow is below capacity at low density')
  assert.ok(flows[flows.length - 1] < peak * 0.75, 'jammed flow is below capacity')
  assert.ok(peak > 700 && peak < 2600, 'capacity is plausible for an urban lane')
})

test('rain slows the traffic down', () => {
  const dry = ringFlow(40),
    wet = ringFlow(40, true)
  assert.ok(wet.flow < dry.flow * 0.92, `dry ${dry.flow.toFixed(0)} wet ${wet.flow.toFixed(0)}`)
})

test('the simulation is deterministic for a seed', () => {
  const run = (seed: number) => {
    const t = downtown(seed, 1200)
    for (let k = 0; k < 20 * 60; k++) t.step(1 / 20)
    let h = 0
    for (let i = 0; i < t.cap; i++) if (t.alive[i]) h = (h * 31 + t.path[i] * 7 + Math.round(t.s[i] * 1000) + Math.round(t.v[i] * 1000)) % 2147483647
    return { h, count: t.count, s: Array.from(t.s.slice(0, 50)) }
  }
  const a = run(21),
    b = run(21),
    c = run(22)
  assert.deepEqual(a, b)
  assert.notEqual(a.h, c.h)
})

test('demand follows the time of day: two rush hours, a quiet night', () => {
  const d = (h: number, weekend = false) => vehicleDemand(h * 60, weekend)
  assert.ok(d(8) > d(11) && d(17.5) > d(14), 'rush hours')
  assert.ok(d(3.5) < 0.15 && d(3.5) < d(8) / 5, 'quiet night')
  assert.ok(d(8, true) < d(8), 'weekend mornings are quiet')
})

test('a step stays within its time budget for the target vehicle count', () => {
  const t = downtown(13, 2200)
  for (let k = 0; k < 20 * 30; k++) t.step(1 / 20)
  const times: number[] = []
  for (let k = 0; k < 600; k++) {
    const a = performance.now()
    t.step(1 / 60)
    times.push(performance.now() - a)
  }
  times.sort((a, b) => a - b)
  const mean = times.reduce((a, b) => a + b, 0) / times.length
  const p95 = times[Math.floor(times.length * 0.95)]
  console.log(`${t.count} vehicles: step mean ${mean.toFixed(3)} ms, p95 ${p95.toFixed(3)} ms`)
  assert.ok(t.count >= 1400)
  assert.ok(mean < 1.2, `mean ${mean.toFixed(3)} ms`)
  assert.ok(p95 < 3, `p95 ${p95.toFixed(3)} ms`)
})
