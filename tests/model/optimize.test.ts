import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dominates,
  explore,
  exploring,
  hypervolume,
  nondominated,
  planBounds,
  scenarioOf,
  spaceOf,
  type ExploreBase,
  type ExploreOptions,
  type Exploration,
} from '../../src/model/optimize'
import { live, moneyOf, seedsFor, withHazards } from '../../src/model/life'
import { internship, personas } from '../../src/model/people'
import { allMeans } from '../../src/model/route'
import { metros } from './fixtures'

const seattle = metros[0]
const base: ExploreBase = {
  persona: personas.student,
  opportunity: internship(seattle.offer),
  seed: 128,
  home: 'seattle-home-0',
  mobility: { means: 'transit', depart: 495, rideHail: true },
}
const constraints = { maxCommute: 40, minMoney: 600_000 }
const full = explore(seattle, base, { constraints, rngSeed: 3 })
const byId = (x: Exploration) => new Map(x.candidates.map((c) => [c.id, c]))

test('explore: the returned front is exact, feasible and dominated by no evaluated feasible candidate', () => {
  const ids = byId(full)
  assert.ok(full.front.length >= 6, `front of ${full.front.length}`)
  assert.equal(full.objectives.length, 5)
  const feasible = full.candidates.filter((c) => c.feasible)
  assert.ok(feasible.length > 100)
  for (const id of full.front) {
    const f = ids.get(id)!
    assert.equal(f.fidelity, 'exact')
    assert.equal(f.feasible, true)
    for (const c of feasible) assert.ok(!dominates(c.vector, f.vector), `candidate ${c.id} dominates front member ${id}`)
  }
  for (const id of full.frontAll) for (const c of feasible) assert.ok(!dominates(c.vector, ids.get(id)!.vector))
  assert.ok(full.stats.ms < 5000)
  assert.ok(full.stats.evaluated >= 500 && full.stats.simulations > full.stats.evaluated)
})

test('explore: the front holds each objective’s best feasible value', () => {
  const ids = byId(full)
  const feasible = full.candidates.filter((c) => c.feasible)
  full.objectives.forEach((o, i) => {
    const best = Math.max(...feasible.map((c) => c.vector[i]))
    const onFront = Math.max(...full.front.map((id) => ids.get(id)!.vector[i]))
    assert.equal(onFront, best, `${o.key}: front best ${onFront} vs feasible best ${best}`)
    assert.ok(full.front.includes(full.extremes[o.key]!))
  })
})

test('explore: no returned plan violates a constraint when re-simulated from scratch, and objectives reproduce', () => {
  const ids = byId(full)
  const seeds = seedsFor(8, base.seed)
  for (const id of full.front) {
    const c = ids.get(id)!
    const life = live(seattle, scenarioOf(base, c.choice))
    const m = life.metrics
    assert.ok(moneyOf(life) >= constraints.minMoney)
    assert.ok(m.commute.p90 <= constraints.maxCommute)
    assert.ok(m.commute.late / m.commute.officeDays <= 0.1)
    assert.equal(c.objectives.money, moneyOf(life))
    assert.equal(c.objectives.travel, m.timeUse.travel / 90)
    assert.equal(c.objectives.wellbeing, m.wellbeing.index)
    assert.equal(c.objectives.space, spaceOf(seattle.byId.get(c.choice.home)!, 1))
    const lows = seeds.map((s) => live(seattle, withHazards(seattle, scenarioOf(base, c.choice), s)).risk.lowest)
    assert.deepEqual(c.detail.lows, lows, 'the cushion is the exact per-seed lowest balance')
    assert.equal(c.objectives.risk, Math.min(...lows), 'with 8 seeds the 10th percentile is the worst seed')
  }
  assert.ok(full.recommended && full.front.includes(full.recommended.id))
  assert.match(full.recommended!.reason, /Highest weighted score/)
  assert.equal(full.candidates[full.current!].origin, 'current')
})

test('explore: the pruning bounds hold for every simulated plan (money, cushion, commute)', () => {
  const pool = seattle.listings
  const bound = planBounds(seattle, base, pool, { home: pool[0].id, means: 'transit', depart: 500, rideHail: true, social: 2, exerciseAt: 'gym', dining: 1 })
  let checked = 0
  for (let k = 0; k < 60; k++) {
    const i = (k * 37) % pool.length
    const means = allMeans[k % allMeans.length]
    const choice = { home: pool[i].id, means, depart: 420 + (k % 9) * 10, rideHail: k % 2 === 0, social: k % 5, exerciseAt: (['gym', 'park', 'home'] as const)[k % 3], dining: 1 }
    const s = scenarioOf(base, choice)
    const life = live(seattle, s)
    assert.ok(moneyOf(life) <= bound.money(pool[i]), `money bound at ${choice.home}`)
    for (const seed of seedsFor(3, 128)) assert.ok(live(seattle, withHazards(seattle, s, seed)).risk.lowest <= bound.cushion(pool[i]))
    if (life.metrics.commute.officeDays) {
      assert.ok(life.metrics.commute.p90 >= bound.commute(i, means), `commute floor ${bound.commute(i, means)} > p90 ${life.metrics.commute.p90} for ${means}`)
      checked++
    }
  }
  assert.ok(checked >= 50)
})

test('explore: NSGA-II reaches 95 % of the exhaustive hypervolume on a subspace, and beats random search', () => {
  const space = {
    listings: seattle.listings.filter((_, i) => i % 12 === 0).map((l) => l.id),
    depart: { min: 480, max: 520, step: 20 },
    social: [1, 3],
    exerciseAt: ['gym', 'park'] as ('gym' | 'park')[],
    rideHail: [true],
  }
  // One seed without sampled hazards: every objective, the cushion included, is exact at screening.
  const o: ExploreOptions = { seeds: 1, hazards: false, space, constraints: { maxCommute: 45 } }
  const ex = explore(seattle, { persona: base.persona, opportunity: base.opportunity, seed: 128 }, { ...o, method: 'exhaustive' })
  const size = space.listings.length * 6 * 3 * 2 * 2
  assert.ok(ex.stats.evaluated > 0.9 * size && ex.stats.evaluated <= size, `exhaustive evaluated ${ex.stats.evaluated} of ${size}`)
  const feasible = ex.candidates.filter((c) => c.feasible)
  const lo = ex.objectives.map((_, i) => Math.min(...feasible.map((c) => c.vector[i])))
  const hi = ex.objectives.map((_, i) => Math.max(...feasible.map((c) => c.vector[i])))
  const unit = (v: number[]) => v.map((x, i) => (hi[i] > lo[i] ? (x - lo[i]) / (hi[i] - lo[i]) : 1))
  const ref = ex.objectives.map(() => -0.1)
  const hv = (x: Exploration) => {
    const f = x.candidates.filter((c) => c.feasible)
    return hypervolume(nondominated(f.map((c) => c.vector)).map((i) => unit(f[i].vector)), ref)
  }
  const truth = hv(ex)
  const nsga = explore(seattle, { persona: base.persona, opportunity: base.opportunity, seed: 128 }, { ...o, population: 32, generations: 10, rngSeed: 1 })
  const random = explore(seattle, { persona: base.persona, opportunity: base.opportunity, seed: 128 }, { ...o, population: 310, generations: 0, rngSeed: 1 })
  const ratio = hv(nsga) / truth,
    baseline = hv(random) / truth
  assert.ok(nsga.stats.evaluated < 0.2 * ex.stats.evaluated, `NSGA-II evaluated ${nsga.stats.evaluated}`)
  assert.ok(ratio >= 0.95 && ratio <= 1 + 1e-9, `NSGA-II hypervolume ratio ${ratio.toFixed(3)}`)
  assert.ok(ratio > baseline, `NSGA-II ${ratio.toFixed(3)} vs random ${baseline.toFixed(3)} at a similar budget`)
})

test('hypervolume: exact on small known sets', () => {
  assert.equal(hypervolume([[1, 1]], [0, 0]), 1)
  assert.equal(hypervolume([[2, 1], [1, 2]], [0, 0]), 3)
  assert.equal(hypervolume([[2, 1], [1, 2], [1, 1]], [0, 0]), 3)
  // Three boxes in 3-D by inclusion–exclusion: 4 + 4 + 4 − 2 − 2 − 2 + 1 = 7.
  assert.equal(hypervolume([[2, 2, 1], [2, 1, 2], [1, 2, 2]], [0, 0, 0]), 7)
  assert.equal(hypervolume([[0.5, 3]], [1, 0]), 0)
})

test('explore: impossible constraints return no front and the least-violating plan; progress is reported', () => {
  const it = exploring(seattle, base, { constraints: { minMoney: 5_000_000 }, population: 16, generations: 2 })
  const phases = new Set<string>()
  let r = it.next()
  while (!r.done) {
    phases.add(r.value.phase)
    r = it.next()
  }
  const x = r.value
  assert.ok(phases.has('prune') && phases.has('done'))
  assert.equal(x.front.length, 0)
  assert.equal(x.recommended, null)
  assert.ok(x.pruned['money floor unreachable at this rent'] > 250, JSON.stringify(x.pruned))
  // Every listing is pruned by the exact money bound, so only the current plan is simulated.
  assert.equal(x.closest, x.current)
})

test('explore: weights move the recommendation along the front', () => {
  const ids = byId(full)
  const money = explore(seattle, base, { constraints, rngSeed: 3, weights: [10, 1, 1, 1, 1] })
  const space = explore(seattle, base, { constraints, rngSeed: 3, weights: [1, 1, 1, 10, 1] })
  const m = byId(money).get(money.recommended!.id)!,
    s = byId(space).get(space.recommended!.id)!
  assert.ok(m.objectives.money > s.objectives.money)
  assert.ok(s.objectives.space > m.objectives.space)
  void ids
})
