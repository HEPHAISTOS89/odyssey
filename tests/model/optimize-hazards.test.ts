import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HAZARDS, hazards, poisson } from '../../src/model/hazards'
import { ensemble, live, seedsFor, withHazards, type Scenario } from '../../src/model/life'
import { internship, personas } from '../../src/model/people'
import { metros } from './fixtures'

const m = metros[0]
const plan = (home: string, means: Scenario['mobility']['means']): Scenario => ({
  persona: personas.international,
  opportunity: internship(m.offer),
  home,
  mobility: { means, depart: 495, rideHail: true },
  seed: 128,
})

test('hazards: draws are matched across counterfactual plans and depend only on the seed', () => {
  const a = plan('seattle-home-0', 'transit'),
    b = plan(m.listings[90].id, 'car')
  for (const seed of seedsFor(16)) {
    const x = withHazards(m, a, seed).disruptions,
      y = withHazards(m, b, seed).disruptions
    assert.deepEqual(x, y, `seed ${seed}`)
    assert.deepEqual(hazards(seed, 90, { persona: a.persona, lines: m.offer.lines.map((l) => l.name) }), x)
  }
  const ea = ensemble(m, a, 16, 128, { hazards: true }),
    eb = ensemble(m, b, 16, 128, { hazards: true })
  assert.deepEqual(ea.seeds, eb.seeds)
  assert.deepEqual(ea.runs.map((r) => r.hazards), eb.runs.map((r) => r.hazards))
  assert.ok(ea.hazards && ea.runs.some((r) => r.hazards.length > 0))
  // Sampled events that do not apply to a plan (a bike theft without a bike) leave no warnings.
  for (const seed of seedsFor(16)) assert.deepEqual(live(m, withHazards(m, a, seed)).warnings, live(m, { ...a, seed }).warnings)
})

test('hazards: counts follow the authored annual rates', () => {
  const n = 4000
  HAZARDS.rates.forEach((h) => {
    if (h.applies === 'visa') return
    let events = 0
    for (let s = 0; s < n; s++) events += hazards(1000 + s, 90, { persona: personas.international }).filter((d) => d.kind === h.kind).length
    const expected = h.once ? h.perYear : (h.perYear * 90) / 365
    const sd = Math.sqrt(expected / n)
    assert.ok(Math.abs(events / n - expected) < 5 * sd + 1e-3, `${h.kind}: ${(events / n).toFixed(4)} vs ${expected.toFixed(4)}`)
  })
  assert.equal(poisson(0, 2), 0)
  assert.ok(poisson(0.999999, 2) >= 7)
  // Visa-only hazards never reach a citizen, though their draws are made for everyone.
  for (let s = 0; s < 500; s++) assert.ok(!hazards(s, 90, { persona: personas.student }).some((d) => d.kind === 'paperwork-delay'))
})

test('hazards: the band widens and the downside deepens when unexpected events are sampled', () => {
  const s = plan('seattle-home-0', 'transit')
  const calm = ensemble(m, s, 64),
    rough = ensemble(m, s, 64, 128, { hazards: true })
  assert.equal(calm.hazards, false)
  const spread = (e: typeof calm) => e.bands.p90.at(-1)! - e.bands.p10.at(-1)!
  assert.ok(spread(rough) > spread(calm), `spread ${spread(rough)} vs ${spread(calm)}`)
  assert.ok(Math.min(...rough.lows) < Math.min(...calm.lows))
  for (const r of rough.runs) assert.equal(r.money, r.savings + live(m, withHazards(m, s, r.seed)).ledger.deposits - live(m, withHazards(m, s, r.seed)).metrics.owed)
})
