import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPlannerProvider, ROLES, runAgent, type ToolResults } from '../../src/agents/index.ts'
import { createEngineToolbox, type CurrentLife } from '../../src/agents/engine.ts'
import { live } from '../../src/model/life.ts'
import { workplace } from '../../src/model/metro.ts'
import { commuteTimes } from '../../src/model/housing.ts'
import { scenarioOf } from '../../src/model/optimize.ts'
import { internship, personas, type Opportunity } from '../../src/model/people.ts'
import { metros } from '../model/fixtures.ts'

const [seattle] = metros
const ctx = () => ({ signal: new AbortController().signal, agent: 'test', runId: 'r', callId: 'c' })
// A custom, salaried offer in Pioneer Square that the person defined, and their own profile.
const offer: Opportunity = {
  ...internship(seattle.offer),
  id: 'custom-harbor',
  employer: 'Harbor Analytics',
  title: 'Data analyst',
  office: [-122.3341, 47.6015],
  pay: { kind: 'salary', annual: 9_800_000 },
  duration: 90,
  shift: 510,
}
const current: CurrentLife = {
  persona: { ...personas.graduate, id: 'me', label: 'Me', credit: { history: 'fair', score: 612 }, savings: 520_000 },
  opportunity: offer,
  home: 'seattle-home-2',
  mobility: { means: 'bike', depart: 465, rideHail: false },
  lifestyle: { exerciseAt: 'park', venue: 1, budget: { dining: 0.8 }, social: 1 },
  seed: 41,
}
const box = () =>
  createEngineToolbox({ metros: { seattle }, cities: ['seattle'], current, explore: { population: 20, generations: 3 } })
const run = async <K extends keyof ToolResults>(b: ReturnType<typeof box>, name: K, args: unknown) =>
  (await b.get(name)!.run(args, ctx())) as ToolResults[K]

test('engine toolbox: tools work on the person’s own life and custom opportunity, not the catalogue’s', async () => {
  const b = box()
  const c = await run(b, 'get_context', {})
  assert.equal(c.persona.id, 'me')
  assert.ok(c.persona.constraints.some((x) => x.includes('score 612') && x.includes('fair')))
  const mine = c.opportunities.find((o) => o.id === 'custom-harbor')!
  assert.equal(mine.custom, true)
  assert.equal(mine.company, 'Harbor Analytics')
  assert.deepEqual([mine.office.lon, mine.office.lat], offer.office)
  assert.ok(c.opportunities.some((o) => o.id === 'seattle-intern' && !o.custom))
  assert.deepEqual(c.current, { scenarioId: 'S0', city: 'seattle', opportunityId: 'custom-harbor', listingId: 'seattle-home-2', mode: 'bike', departMin: 465 })
  // S0 is exactly the interface's life.
  const s0 = b.resolve('S0')!
  assert.equal(s0.kind, 'scenario')
  const expect = live(seattle, { ...current, home: current.home!, mobility: current.mobility!, seed: 41, days: 90 })
  assert.equal(b.scenarios.get('S0')!.life.metrics.savings, expect.metrics.savings)
  // "office" is the custom workplace; listings are measured to it.
  const w = workplace(seattle, offer)
  const trip = await run(b, 'commute', { city: 'seattle', from: { listingId: 'seattle-home-2' }, mode: 'walk' })
  assert.equal(trip.minutes, seattle.router.journey(seattle.byId.get('seattle-home-2')!.node, w.node, 465, 'walk', { pace: { walk: 1, bike: 1, car: 1 } }).minutes)
  const found = await run(b, 'search_listings', { city: 'seattle', limit: 5 })
  const field = commuteTimes(seattle.router, seattle.listings, w.node, 'bike', 465)
  for (const l of found.listings) {
    assert.equal(l.commuteMode, 'bike', 'the current means is the default')
    assert.equal(l.commuteMin, field[seattle.listings.findIndex((x) => x.id === l.id)])
  }
  // A plain simulate uses the current opportunity, home, lifestyle and seed.
  const sim = await run(b, 'simulate_scenario', { city: 'seattle' })
  const st = b.scenarios.get(sim.scenarioId)!
  assert.equal(st.scenario.opportunity.id, 'custom-harbor')
  assert.equal(st.scenario.home, 'seattle-home-2')
  assert.equal(st.scenario.lifestyle?.venue, 1)
  assert.equal(st.life.work.name, 'Harbor Analytics')
  assert.equal(sim.ledger.savingsCents, b.scenarios.get('S0')!.life.metrics.savings)
  // The optimiser searches the person's own offer and reports their current plan.
  const opt = await run(b, 'optimize_plan', { city: 'seattle', objectives: ['savings', 'commute'], limit: 3 })
  for (const f of opt.front) {
    const a = b.resolve(f.scenarioId)!
    assert.ok(a.kind === 'scenario' && a.choice)
    assert.equal(a.scenario.opportunity.id, 'custom-harbor')
  }
})

test('engine toolbox: ids returned by tools resolve to engine objects that reproduce the same simulated outcome', async () => {
  const b = box()
  const sim = await run(b, 'simulate_scenario', { city: 'seattle', label: 'Base' })
  const hurt = await run(b, 'inject_disruption', { scenarioId: sim.scenarioId, kind: 'medical_bill', day: 12, severity: 1 })
  const rec = await run(b, 'propose_recovery', { scenarioId: hurt.scenarioId })
  assert.ok(rec.plans.length >= 1)
  for (const p of rec.plans) {
    const a = b.resolve(p.planId)!
    assert.equal(a.kind, 'recovery')
    if (a.kind !== 'recovery') continue
    assert.equal(a.from, hurt.scenarioId)
    assert.equal(a.interventions.length, p.interventions.length)
    a.interventions.forEach((iv, i) => assert.equal(iv.day + 1, p.interventions[i].day, 'tool days are the engine day + 1'))
    // Applying the plan as the interface would: the disrupted scenario plus the plan's interventions.
    const disrupted = b.resolve(hurt.scenarioId)!
    assert.equal(disrupted.kind, 'scenario')
    const applied = { ...disrupted.scenario, interventions: [...(disrupted.scenario.interventions ?? []), ...a.interventions] }
    const life = live(seattle, applied)
    assert.equal(life.metrics.savings, p.savingsCents)
    assert.equal(life.risk.lowest, p.worstBalanceCents)
    assert.equal(life.metrics.commute.p90, p.p90Minutes)
    assert.deepEqual(applied, a.scenario)
  }
  // Front entries resolve to the engine choice; listings to the home, means and departure searched.
  const opt = await run(b, 'optimize_plan', { city: 'seattle', objectives: ['savings', 'commute', 'risk'], limit: 2 })
  const f = b.resolve(opt.front[0].scenarioId)!
  assert.ok(f.kind === 'scenario' && f.choice)
  if (f.kind === 'scenario' && f.choice) {
    const base = { ...f.scenario }
    assert.deepEqual(scenarioOf(base, f.choice).mobility, f.scenario.mobility)
    assert.equal(live(seattle, f.scenario).metrics.savings, opt.front[0].savingsCents)
  }
  const found = await run(b, 'search_listings', { city: 'seattle', mode: 'transit', departMin: 470, limit: 3 })
  const l = b.resolve(found.listings[0].id)!
  assert.ok(l.kind === 'listing')
  if (l.kind === 'listing') {
    assert.deepEqual(l.mobility, { means: 'transit', depart: 470, rideHail: false })
    assert.equal(l.opportunity, 'custom-harbor')
    assert.equal(live(seattle, { ...current, home: l.home, mobility: l.mobility, seed: 41 }).scenario.home, l.home)
  }
  assert.equal(b.resolve('nothing-like-this'), null)
  assert.ok(b.applicable().some((x) => x.kind === 'recovery'))
  // Resolved objects are copies: changing one does not change the store.
  await run(b, 'get_context', {})
  const copy = b.resolve('S0')!
  if (copy.kind === 'scenario') copy.scenario.home = 'seattle-home-0'
  assert.equal(b.scenarios.get('S0')!.scenario.home, 'seattle-home-2')
})

test('the deterministic planner narrates the person’s own season (S0) on a custom offer, fully grounded', async () => {
  const b = box()
  const r = await runAgent({ role: ROLES.narrator, request: 'Explain my season S0 in plain language.', provider: createPlannerProvider(), toolbox: b })
  assert.equal(r.status, 'done', r.error)
  assert.equal(r.grounding?.ok, true, JSON.stringify(r.grounding?.ungrounded))
  const ledger = r.records.find((x) => x.tool === 'explain_ledger')!
  assert.deepEqual(ledger.args, { scenarioId: 'S0' })
  assert.equal(r.records.some((x) => x.tool === 'simulate_scenario'), false)
})
