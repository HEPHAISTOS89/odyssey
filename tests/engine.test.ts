import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample, Streets, track } from '../src/model/graph'
import { clear, departure, journey, simulate, now, optimize, band, violations } from '../src/model/sim'
import { defaults, modes, defaultGoals, type Scenario } from '../src/model/offers'
import { networks } from './support'

test('street paths prefer the shorter connection, do not jump isolated components and use cumulative distance', () => {
  const g = new Streets([
    [
      [0, 0],
      [100, 0],
      [100, 30],
    ],
    [
      [0, 0],
      [99, 100],
      [100, 30],
    ],
    [
      [0, 4],
      [3, 4],
    ],
  ])
  assert.equal(g.connected.length, 4)
  const path = g.paths(0, [2])[0]
  assert.equal(path.meters, 130)
  assert.deepEqual(sample(path, 0.5), [65, 0])
  assert.deepEqual(sample(path, 1), [100, 30])
  assert.deepEqual(sample(track([[2, 2]]), 0), [2, 2])
})
test('headways include exact matches and roll forward after a missed train', () => {
  assert.equal(departure(501, 5, 8), 501)
  assert.equal(departure(502, 5, 8), 509)
  assert.equal(departure(0, 5, 8), 5)
})
for (const n of networks) {
  const p = defaults(n.offer)
  test(n.offer.name + ': routed morning journeys have no tears or time reversals', () => {
    assert.ok(n.streets.connected.length > 3000)
    assert.equal(n.streets.connected.length, n.streets.nodes.length)
    for (const mode of modes)
      for (let h = 1; h <= 3; h++) {
        let last = 0
        for (let t = 480; t < 540; t++) {
          const j = journey(n, h, 0, t, mode, clear)
          assert.ok(j.end >= last)
          last = j.end
          assert.ok(j.meters > 400)
          let point = n.hubs[h],
            minute = t
          for (const l of j.legs) {
            assert.deepEqual(l.path.points[0], point)
            assert.ok(l.start >= minute && l.end >= l.start)
            point = l.path.points.at(-1)!
            minute = l.end
          }
          assert.deepEqual(point, n.hubs[0])
          assert.equal(j.end, minute)
          assert.ok(j.minutes <= journey(n, h, 0, t, 'walk', clear).minutes || mode === 'car')
        }
      }
  })
  test(n.offer.name + ': the traveler follows the scheduled legs and returns home', () => {
    const r = simulate(n, p)
    const day = r.days[0],
      j = day.outbound!,
      k = day.inbound!
    assert.deepEqual(now(n, p, day, j.start - 1).point, n.hubs[1])
    assert.deepEqual(now(n, p, day, j.end).point, n.hubs[0])
    assert.ok(j.legs.some((l) => l.via === 'rail' || l.via === 'bus'))
    for (const l of j.legs) assert.deepEqual(now(n, p, day, (l.start + l.end) / 2).point, sample(l.path, 0.5))
    assert.deepEqual(now(n, p, day, k.end).point, n.hubs[1])
    assert.equal(now(n, p, r.days[5], 570).action.startsWith('Day off'), true)
  })
  test(n.offer.name + ': pay, ledger and calendar agree under every shock and recovery', () => {
    for (const scenario of ['normal', 'outage', 'rain', 'repair'] as Scenario[])
      for (const recovery of [false, true]) {
        const r = simulate(n, { ...p, scenario, recovery })
        assert.equal(r.days.length, 90)
        assert.equal(r.days.filter((d) => d.work).length, 65)
        assert.equal(
          r.days.filter((d) => !d.work).every((d) => d.outbound === null && d.inbound === null),
          true,
        )
        assert.equal(r.wages, 65 * 8 * p.rate * 100)
        assert.equal(r.rent, p.rents[p.home] * 300)
        assert.equal(
          r.savings,
          r.wages - r.withheld - r.travel - r.rent - r.food - r.fun - r.setup - r.bills - r.shock,
        )
        assert.equal(
          r.savings,
          r.days.reduce((a, d) => a + d.wage - d.spend, 0),
        )
        assert.equal(r.days[89].balance, r.savings)
        assert.equal(r.worst, Math.min(0, ...r.days.map((d) => d.balance)))
        assert.ok(r.days.every((d) => Number.isSafeInteger(d.balance)))
      }
    const regular = simulate(n, p)
    const expensive = simulate(n, { ...p, rents: p.rents.map((x) => x + 100) })
    assert.equal(regular.savings - expensive.savings, 30000)
    const repair = simulate(n, { ...p, scenario: 'repair' })
    assert.equal(regular.savings - repair.savings, 65000)
    assert.deepEqual(regular, simulate(n, p))
    assert.notEqual(regular.savings, simulate(n, p, 679).savings)
    const [lo, hi] = band(n, p)
    assert.ok(lo < hi)
  })
  test(n.offer.name + ': an outage invalidates transit legs; a recovery changes cost and time', () => {
    const outage = simulate(n, { ...p, scenario: 'outage' })
    const recovery = simulate(n, { ...p, scenario: 'outage', recovery: true })
    const affected = outage.days.filter((d) => d.shocked && d.work)
    assert.equal(affected.length, 10)
    assert.ok(affected.every((d) => d.outbound!.legs.every((l) => l.via === 'walk')))
    assert.equal(recovery.travel - outage.travel, 5000)
    assert.ok(recovery.commute < outage.commute)
    assert.deepEqual(outage.days[28].outbound, recovery.days[28].outbound)
  })
  test(
    n.offer.name +
      ': constrained search rejects infeasible choices and cannot be beaten by a feasible sampled plan',
    () => {
      assert.equal(optimize(n, p, { ...defaultGoals, min: 50000 }).feasible, 0)
      const g = { ...defaultGoals, min: 0, priority: 'money' as const }
      const search = optimize(n, p, g)
      assert.equal(search.total, 60)
      assert.ok(search.feasible > 0)
      assert.deepEqual(violations(search.choice.result, g), [])
      for (const home of [0, 1, 2])
        for (const mode of modes) {
          const candidate = simulate(n, { ...p, home, mode })
          if (!violations(candidate, g).length) assert.ok(candidate.savings <= search.choice.result.savings)
        }
    },
  )
}

import { learn, preference, prior, question } from '../src/model/reach'

test('preference learning normalizes; preferring time or money moves the next asking price in opposite directions', () => {
  const time = learn(prior, true),
    money = learn(prior, false)
  assert.equal(preference(prior), 30)
  assert.ok(Math.abs(time.reduce((a, b) => a + b) - 1) < 1e-12)
  assert.ok(preference(time) > preference(prior))
  assert.ok(preference(money) < preference(prior))
  assert.ok(question(time) > question(money))
  assert.ok(learn(time, true).every((v) => v > 0))
})
test('learned tradeoffs can change the chosen home without changing the underlying offers', () => {
  const n = networks[0],
    p = defaults(n.offer)
  const g = { ...defaultGoals, min: 0, max: 55 }
  const baseline = optimize(n, p, g)
  let belief = prior
  for (let i = 0; i < 6; i++) belief = learn(belief, true)
  const learned = optimize(n, p, { ...g, belief })
  assert.notEqual(baseline.choice.plan.home, learned.choice.plan.home)
  assert.ok(learned.choice.result.commute < baseline.choice.result.commute)
  const privateOnly = optimize(n, p, { ...g, privateOnly: true })
  assert.equal(privateOnly.homes.length, 1)
  assert.equal(privateOnly.choice.plan.home, 1)
  assert.deepEqual(p, defaults(n.offer))
})
test('evening venues change both the ledger and physical trajectory, not just a label', () => {
  for (const n of networks) {
    const p = defaults(n.offer),
      s = simulate(n, p)
    const day = s.days[2]
    const ven = n.offer.venues[0]
    assert.equal(day.visit!.start, 1020)
    assert.equal(day.inbound!.start - day.visit!.end, ven.stay)
    assert.deepEqual(now(n, p, day, day.visit!.end + 1).point, n.hubs[n.venueStart])
    assert.deepEqual(now(n, p, day, day.inbound!.end).point, n.hubs[1])
    assert.equal(s.fun, ven.price * 100 * s.social)
    const free = simulate(n, { ...p, venue: 1 })
    assert.equal(free.fun, 0)
    assert.notEqual(free.days[2].visit!.meters, day.visit!.meters)
    assert.equal(
      simulate(n, { ...p, outings: 0 }).days.every((d) => !d.visit),
      true,
    )
  }
})
