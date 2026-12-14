import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applicationFeeOf, depositOf, live, type Scenario } from '../../src/model/life'
import { workplace } from '../../src/model/metro'
import { internship, personas, type Opportunity, type Persona } from '../../src/model/people'
import { commuteTimes, search } from '../../src/model/housing'
import { explore, planBounds } from '../../src/model/optimize'
import { recover } from '../../src/model/recovery'
import { RATES } from '../../src/model/finance'
import { CREDIT, creditTerms } from '../../src/model/rules'
import { metros } from './fixtures'

const m = metros[0]
const intern = internship(m.offer)
// A custom offer in Pioneer Square, about 1.7 km south of the scenario office.
const custom: Opportunity = { ...intern, id: 'custom-pioneer', employer: 'Harbor Analytics', office: [-122.3341, 47.6015] }
const scenario = (opp: Opportunity, extra: Partial<Scenario> = {}): Scenario => ({
  persona: personas.student,
  opportunity: opp,
  home: 'seattle-home-0',
  mobility: { means: 'transit', depart: 480, rideHail: true },
  seed: 7,
  ...extra,
})

test('workplace: a custom office is routed to, snapped to the street graph, and changes the commute and the day’s places', () => {
  const w = workplace(m, custom)
  assert.notEqual(w.node, m.work.node)
  assert.ok(w.snapped < 60, `snapped ${w.snapped} m`)
  assert.equal(w.name, 'Harbor Analytics')
  assert.deepEqual(w.point, m.router.nodes[w.node])
  // Catalogue opportunities keep today's office exactly.
  assert.equal(workplace(m, intern).node, m.work.node)
  const before = live(m, scenario(intern)),
    after = live(m, scenario(custom))
  assert.equal(before.work.node, m.work.node)
  assert.equal(after.work.node, w.node)
  const office = after.days.find((d) => d.type === 'office')!
  const at = office.activities.filter((a) => a.kind === 'work')
  assert.ok(at.length > 0 && at.every((a) => a.place.node === w.node && a.place.name === 'Harbor Analytics'))
  assert.ok(office.activities.some((a) => a.kind === 'travel' && a.label.endsWith('Harbor Analytics')))
  assert.notEqual(after.metrics.commute.mean, before.metrics.commute.mean)
  // The commute measured by the router to the custom office is the one the day uses.
  const to = office.journeys.find((j) => j.to === w.node)!
  assert.equal(to.from, m.byId.get('seattle-home-0')!.node)
  // Search, the optimiser's bounds and recovery all measure to the same workplace.
  const field = commuteTimes(m.router, m.listings, w.node, 'walk', 510)
  const bound = planBounds(m, { persona: personas.student, opportunity: custom, seed: 7 }, m.listings, { home: 'seattle-home-0', means: 'transit', depart: 480, rideHail: true, social: 2, exerciseAt: 'gym', dining: 1 })
  m.listings.forEach((_, i) => assert.equal(bound.commute(i, 'walk'), field[i]))
  const found = search(m.listings, m.router, { commute: { to: w.node, means: 'walk', maxMinutes: 15 } })
  assert.ok(found.matches.every((x) => (x.commute ?? 0) <= 15) && found.passed > 0)
  const x = explore(m, { persona: personas.student, opportunity: custom, seed: 7 }, { constraints: { maxCommute: 20 }, population: 16, generations: 2 })
  for (const id of x.front) {
    const c = x.candidates[id]
    assert.equal(live(m, scenario(custom, { home: c.choice.home, mobility: { means: c.choice.means, depart: c.choice.depart, rideHail: c.choice.rideHail } })).work.node, w.node)
  }
  const r = recover(m, scenario(custom, { disruptions: [{ kind: 'transit-outage', day: 5, days: 20 }] }))
  assert.equal(r.baseline.commuteP90, live(m, scenario(custom)).metrics.commute.p90)
})

test('workplace: an office off the street graph is moved to the nearest street, with a warning', () => {
  const far: Opportunity = { ...intern, id: 'custom-far', office: [-122.42, 47.614] }
  const w = workplace(m, far)
  assert.ok(w.snapped > 300)
  assert.match(live(m, scenario(far)).warnings.join(' '), /workplace is \d+ m from the nearest street/)
})

test('credit: the score sets exactly the extra deposit, the guarantor and the applications documented in rules.ts', () => {
  const who = (history: Persona['credit']['history'], score: number | null): Persona => ({ ...personas.graduate, credit: { history, score } })
  const cases: [Persona, string, number, boolean, number][] = [
    [who('good', 760), 'very good', 0, false, 1],
    [who('good', 700), 'good', 0, false, 1],
    [who('fair', 600), 'fair', 0.25, false, 2],
    [who('thin', null), 'fair', 0.25, false, 2],
    [who('fair', 520), 'poor', 1, true, 3],
    [who('none', 800), 'none', RATES.noCreditDeposit.value, true, 2],
  ]
  const dallas = metros[1],
    nyc = metros[2]
  const d = dallas.byId.get('dallas-home-0')!,
    n = nyc.byId.get('nyc-home-0')!
  for (const [p, tier, extra, guarantor, applications] of cases) {
    const t = creditTerms(p)
    assert.deepEqual(t, { tier, extraDepositMonths: extra, guarantor, applications })
    // Uncapped (Texas): the extra deposit; capped (New York, one month): never more than the cap.
    assert.equal(depositOf(p, d, 'dallas'), d.deposit + Math.round(d.rent * extra))
    assert.equal(depositOf(p, n, 'nyc'), Math.min(n.deposit, n.rent))
    for (const [metro, l, city] of [[dallas, d, 'dallas'], [nyc, n, 'nyc']] as const) {
      const day0 = live(metro, { persona: p, opportunity: internship(metro.offer), home: l.id, mobility: { means: 'transit', depart: 480, rideHail: true }, seed: 3 }).days[0].cash
      const fees = day0.filter((e) => e.memo.startsWith('Application')).reduce((s, e) => s - e.amount, 0)
      assert.equal(fees, applications * applicationFeeOf(l, city), `${tier} ${city} application fees`)
      const paysGuarantor = day0.some((e) => e.memo.startsWith('Guarantor'))
      assert.equal(paysGuarantor, guarantor && city === 'nyc', `${tier} ${city} guarantor`)
    }
  }
  // Scores inside one band change nothing else in the simulation.
  const a = live(dallas, { persona: who('good', 745), opportunity: internship(dallas.offer), home: d.id, mobility: { means: 'car', depart: 480, rideHail: true }, seed: 3 })
  const b = live(dallas, { persona: who('good', 820), opportunity: internship(dallas.offer), home: d.id, mobility: { means: 'car', depart: 480, rideHail: true }, seed: 3 })
  assert.deepEqual(a.ledger, b.ledger)
  assert.equal(CREDIT.confidence, 'estimate')
})
