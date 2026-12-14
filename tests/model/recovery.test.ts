import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEAD, recover, type Outcome, type Recovery } from '../../src/model/recovery'
import { live, type Disruption, type Scenario } from '../../src/model/life'
import { internship, opportunities, personas, type Persona } from '../../src/model/people'
import { commuteTimes } from '../../src/model/housing'
import type { Metro } from '../../src/model/metro'
import { metros } from './fixtures'

const scenario = (m: Metro, persona: Persona, disruptions: Disruption[], extra: Partial<Scenario> = {}): Scenario => ({
  persona,
  opportunity: persona.id === 'graduate' ? opportunities.find((o) => o.city === m.offer.id && o.pay.kind === 'salary')! : internship(m.offer),
  home: m.offer.id + '-home-0',
  mobility: { means: 'transit', depart: 495, rideHail: true },
  seed: 128,
  disruptions,
  ...extra,
})
const metric: Record<string, (o: Outcome) => number> = {
  cash: (o) => o.lowest,
  commute: (o) => -o.commuteP90,
  late: (o) => -o.lateShare,
  money: (o) => o.money,
}
/** Invariants of every recovery result. */
function check(m: Metro, s: Scenario, r: Recovery) {
  const first = Math.min(...s.disruptions!.map((d) => d.day))
  assert.equal(r.known, first)
  const seen = new Set<string>()
  for (const p of r.plans) {
    assert.ok(p.interventions.length >= 1 && p.interventions.length <= 3)
    for (const iv of p.interventions) {
      assert.ok(iv.day >= first, `${iv.kind} on day ${iv.day} before the disruption is known (day ${first})`)
      assert.ok(iv.day >= first + (LEAD[iv.kind] ?? 0), `${iv.kind} ignores its lead time`)
    }
    // A plan never does worse than doing nothing on a goal it claims to fix, nor on any broken goal.
    for (const k of p.fixes) assert.ok(metric[k](p.outcome) > metric[k](r.nothing) || (k === 'cash' && p.outcome.lowest >= r.goals.cashFloor))
    for (const k of ['cash', 'commute', 'late'] as const) if (r.broken.some((b) => b.startsWith(k === 'cash' ? 'cash' : k === 'commute' ? 'bad-day' : 'late'))) assert.ok(metric[k](p.outcome) >= metric[k](r.nothing) - 1e-9, `${p.id} worse on ${k}`)
    // The reported outcome is the simulated life.
    const life = live(m, { ...s, interventions: [...(s.interventions ?? []), ...p.interventions] })
    assert.equal(p.outcome.lowest, life.risk.lowest)
    assert.equal(p.outcome.commuteP90, life.metrics.commute.p90)
    for (const k of Object.keys(p.outcome) as (keyof Outcome)[]) {
      assert.ok(Math.abs(p.versusNothing[k] - (p.outcome[k] - r.nothing[k])) < 1e-9)
      assert.ok(Math.abs(p.versusBaseline[k] - (p.outcome[k] - r.baseline[k])) < 1e-9)
    }
    assert.ok(p.robustness.seeds === 8 && p.robustness.restored >= 0 && p.robustness.restored <= 1)
    assert.ok(p.reason.length > 20)
    const kinds = [...new Set(p.interventions.map((i) => i.kind))].sort().join('+')
    assert.ok(!seen.has(kinds), 'returned plans are genuinely different')
    seen.add(kinds)
  }
  for (let i = 1; i < r.plans.length; i++)
    if (r.plans[i].restores === r.plans[i - 1].restores && r.plans[i].restores) assert.ok(r.plans[i].cost >= r.plans[i - 1].cost)
  assert.ok(!r.plans.some((p) => !p.restores) || !r.plans.slice(r.plans.findIndex((p) => !p.restores)).some((p) => p.restores), 'restoring plans first')
}

test('recover: a large medical bill breaks the cash floor and the planner restores it at the least cost', () => {
  const m = metros[0]
  const s = scenario(m, personas.international, [{ kind: 'medical-bill', day: 20, amount: 250_000 }])
  const r = recover(m, s)
  check(m, s, r)
  assert.ok(r.broken.length >= 1 && r.broken[0].startsWith('cash'))
  assert.equal(r.fullRecovery, true)
  assert.ok(r.plans[0].restores && r.plans[0].violations.length === 0)
  assert.ok(r.plans[0].fixes.includes('cash'))
  assert.ok(r.plans[0].outcome.lowest >= r.goals.cashFloor && r.nothing.lowest < r.goals.cashFloor)
  // F-1 students may not take off-campus side work: never proposed.
  assert.ok(!r.plans.some((p) => p.interventions.some((i) => i.kind === 'side-income')))
  assert.ok(r.pruned['not permitted (F-1/J-1 off-campus work)'] > 0)
  assert.ok(r.ms < 2000 && r.searched > 20)
  const again = recover(m, s)
  assert.deepEqual({ ...again, ms: 0 }, { ...r, ms: 0 }, 'deterministic')
})

test('recover: a long transit outage for a far-away rider breaks the punctuality goal; plans restore it', () => {
  const m = metros[0]
  const walk = commuteTimes(m.router, m.listings, m.work.node, 'walk', 510),
    transit = commuteTimes(m.router, m.listings, m.work.node, 'transit', 510)
  // The home within 30 minutes by transit that is farthest on foot: an outage turns the commute into a long walk.
  const i = m.listings.map((_, k) => k).filter((k) => transit[k] <= 30).sort((a, b) => walk[b] - walk[a] || a - b)[0]
  const s = scenario(m, personas.student, [{ kind: 'transit-outage', day: 10, days: 30 }], {
    home: m.listings[i].id,
    mobility: { means: 'transit', depart: 495, rideHail: false },
  })
  const r = recover(m, s, { avoid: ['emergency-loan'], budget: 50_000 })
  check(m, s, r)
  assert.ok(r.broken.some((b) => b.startsWith('bad-day') || b.startsWith('late')), r.broken.join('; '))
  assert.ok(r.plans.length >= 2)
  assert.ok(r.plans.some((p) => p.restores))
  for (const p of r.plans) {
    assert.ok(!p.interventions.some((x) => x.kind === 'emergency-loan'), 'the avoid list is respected')
    assert.ok(p.steps.every((x) => x.cost <= 50_000), 'the one-off budget is respected')
  }
})

test('recover: “nothing can fully fix this” is reported on an impossible case', () => {
  const m = metros[1]
  const s = scenario(m, personas.student, [
    { kind: 'job-loss', day: 1 },
    { kind: 'medical-bill', day: 2, amount: 2_000_000 },
  ])
  const r = recover(m, s)
  check(m, s, r)
  assert.equal(r.fullRecovery, false)
  assert.match(r.message, /^Nothing searched fully fixes this/)
  assert.ok(r.plans.every((p) => !p.restores && p.violations.length > 0))
  assert.ok(r.plans.length >= 1 && r.plans[0].outcome.lowest > r.nothing.lowest, 'the best partial plan still helps')
})

test('recover: when doing nothing keeps every goal and costs nothing, the bound proves no plan can help', () => {
  const m = metros[0]
  const s = scenario(m, personas.student, [{ kind: 'heat-wave', day: 30, days: 2 }])
  const r = recover(m, s)
  if (r.broken.length) return assert.fail('a two-day heat wave should not break a goal: ' + r.broken.join('; '))
  assert.equal(r.fullRecovery, true)
  check(m, s, r)
  assert.match(r.message, /^Doing nothing already keeps every goal/)
  const none = recover(m, scenario(m, personas.student, []))
  assert.equal(none.plans.length, 0)
  assert.match(none.message, /no disruption/)
})
