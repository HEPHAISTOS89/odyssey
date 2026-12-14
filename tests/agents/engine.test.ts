import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createMockToolbox,
  createPlannerProvider,
  DISRUPTIONS,
  FINAL_TOOL,
  INTERVENTIONS,
  LEDGER_CATEGORIES,
  LISTING_KINDS,
  OBJECTIVES,
  POI_KINDS,
  ROLES,
  runAgent,
  TOOL_NAMES,
  TOOL_SPECS,
  TRAVEL_MODES,
  validate,
  type JSONSchema,
  type RoleId,
  type ToolName,
  type ToolResults,
  type Toolbox,
} from '../../src/agents/index.ts'
import { createEngineToolbox } from '../../src/agents/engine.ts'
import { live } from '../../src/model/life.ts'
import { metros, worldFromDisk } from '../model/fixtures.ts'
import { cityById } from '../../src/model/cities.ts'
import { openMetro } from '../../src/model/metro.ts'
import { readFileSync } from 'node:fs'

const int: JSONSchema = { type: 'integer' },
  num: JSONSchema = { type: 'number' },
  str: JSONSchema = { type: 'string' },
  bool: JSONSchema = { type: 'boolean' }
const obj = (properties: Record<string, JSONSchema>, optional: string[] = []): JSONSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
  additionalProperties: false,
})
const arr = (items: JSONSchema): JSONSchema => ({ type: 'array', items })
const counts = obj(Object.fromEntries(POI_KINDS.map((k) => [k, int])), POI_KINDS)
const mode: JSONSchema = { type: 'string', enum: TRAVEL_MODES }
const listing = obj({
  id: str,
  title: str,
  neighborhood: str,
  kind: { type: 'string', enum: LISTING_KINDS },
  private: bool,
  bedrooms: int,
  sqft: int,
  rentCents: int,
  depositCents: int,
  utilitiesCents: int,
  lon: num,
  lat: num,
  commuteMin: num,
  commuteMode: mode,
  nearby: counts,
  score: num,
})
const ledger = obj(Object.fromEntries(['grossCents', 'taxCents', 'netIncomeCents', 'rentCents', 'depositCents', 'utilitiesCents', 'foodCents', 'travelCents', 'funCents', 'otherCents', 'savingsCents', 'worstBalanceCents', 'negativeDays'].map((k) => [k, int])))
const taxes = obj({ federalCents: int, stateCents: int, localCents: int, ficaCents: int, exemptions: arr(str) })
const summary = obj({ scenarioId: str, label: str, savingsCents: int, p90Minutes: num, lateDays: int, worstBalanceCents: int, rentCents: int, outings: int })
/** JSON schemas of every tool result, mirroring ToolResults in src/agents/toolbox.ts. */
const RESULTS: Record<ToolName, JSONSchema> = {
  get_context: obj({
    persona: obj({ id: str, label: str, status: str, household: int, constraints: arr(str) }),
    opportunities: arr(obj({ id: str, city: str, cityName: str, company: str, role: str, startDate: str, days: int, hourlyCents: int, hoursPerWeek: num, office: obj({ lon: num, lat: num }) })),
    cities: arr(obj({ id: str, name: str, listings: int, transitLines: int })),
    horizonDays: int,
  }),
  search_listings: obj({ city: str, total: int, matched: int, returned: int, listings: arr(listing) }),
  commute: obj({
    city: str,
    mode,
    departMin: int,
    arriveMin: num,
    minutes: num,
    p90Minutes: num,
    costCents: int,
    meters: int,
    transfers: int,
    legs: arr(obj({ mode: str, minutes: num, meters: int, line: str }, ['line'])),
  }),
  isochrone: obj({ city: str, mode, minutes: int, areaKm2: num, ring: arr({ type: 'array', items: num, minItems: 2, maxItems: 2 }), listingsInside: int, poisInside: counts }),
  simulate_scenario: obj({
    scenarioId: str,
    label: str,
    city: str,
    listingId: str,
    mode,
    departMin: int,
    days: int,
    ledger,
    taxes,
    commute: obj({ avgMinutes: num, p90Minutes: num, lateDays: int }),
    life: obj({ outings: int, freeHoursPerWorkday: num }),
    events: arr(obj({ day: int, kind: str, detail: str })),
  }),
  compare_scenarios: obj({
    scenarios: arr(summary),
    deltas: arr(obj({ metric: str, fromId: str, toId: str, from: num, to: num, delta: num })),
    best: obj({ savings: str, commute: str, risk: str }),
  }),
  run_ensemble: obj(
    {
      scenarioId: str,
      runs: int,
      savingsCents: obj({ p10: int, p50: int, p90: int, mean: int, min: int, max: int }),
      p90CommuteMinutes: obj({ p10: num, p50: num, p90: num }),
      probabilityNegative: { type: 'number', minimum: 0, maximum: 1 },
      probabilityBelowGoal: { type: ['number', 'null'] },
      hazards: bool,
    },
    ['hazards'],
  ),
  optimize_plan: obj(
    {
      evaluated: int,
      feasible: int,
      objectives: arr({ type: 'string', enum: OBJECTIVES }),
      front: arr(
        obj(
          { scenarioId: str, label: str, listingId: str, mode, departMin: int, savingsCents: int, p90Minutes: num, sqft: int, outings: int, probabilityNegative: num, rank: int, moneyKeptCents: int },
          ['moneyKeptCents'],
        ),
      ),
      recommendedScenarioId: { type: ['string', 'null'] },
      reason: str,
    },
    ['reason'],
  ),
  inject_disruption: obj({
    scenarioId: str,
    baseScenarioId: str,
    disruption: obj({ kind: { type: 'string', enum: DISRUPTIONS }, day: int, durationDays: int, severity: num, description: str }),
    impact: obj({ savingsDeltaCents: int, savingsCents: int, worstBalanceCents: int, negativeDays: int, lateDaysDelta: int, p90DeltaMinutes: num, extraCostCents: int }),
  }),
  propose_recovery: obj(
    {
      scenarioId: str,
      searched: int,
      plans: arr(
        obj(
          {
            planId: str,
            scenarioId: str,
            title: str,
            interventions: arr(obj({ kind: { type: 'string', enum: INTERVENTIONS }, day: int, detail: str, costCents: int })),
            savingsCents: int,
            recoveredCents: int,
            worstBalanceCents: int,
            p90Minutes: num,
            lateDays: int,
            feasible: bool,
            reason: str,
            robustness: num,
          },
          ['reason', 'robustness'],
        ),
      ),
      recommendedPlanId: { type: ['string', 'null'] },
      fullRecovery: bool,
      message: str,
    },
    ['fullRecovery', 'message'],
  ),
  explain_ledger: obj({
    scenarioId: str,
    period: obj({ fromDay: int, toDay: int }),
    lines: arr(obj({ category: { type: 'string', enum: LEDGER_CATEGORIES }, label: str, amountCents: int, count: int, rule: str })),
    totals: obj({ inflowCents: int, outflowCents: int, netCents: int }),
    taxes,
  }),
}

const ctx = () => ({ signal: new AbortController().signal, agent: 'test', runId: 'r', callId: 'c' })
/** Calls every tool once with schema-valid arguments, chaining ids, and checks each result against RESULTS. */
async function exercise(box: Toolbox, city: string, disruption: (typeof DISRUPTIONS)[number] = 'medical_bill') {
  const out = {} as { [K in ToolName]: ToolResults[K] }
  const call = async <K extends ToolName>(name: K, args: unknown): Promise<ToolResults[K]> => {
    assert.deepEqual(validate(TOOL_SPECS[name].schema, args), [], `${name} arguments`)
    const result = (await box.get(name)!.run(args, ctx())) as ToolResults[K]
    assert.deepEqual(validate(RESULTS[name], JSON.parse(JSON.stringify(result))), [], `${box.id} ${name} result`)
    out[name] = result
    return result
  }
  await call('get_context', {})
  const found = await call('search_listings', { city, maxRentCents: 250000, mode: 'transit', near: ['grocery'], limit: 5 })
  assert.ok(found.returned > 0)
  const id = found.listings[0].id
  for (const mode of ['transit', 'bike', 'ride'] as const) {
    const c = await call('commute', { city, from: { listingId: id }, mode, departMin: 500, weather: 'rain' })
    assert.ok(c.p90Minutes >= c.minutes - 1e-9 || box.synthetic)
  }
  await call('isochrone', { city, origin: 'office', mode: 'walk', minutes: 20 })
  const a = await call('simulate_scenario', { city, listingId: id, mode: 'transit', label: 'By transit' })
  const b = await call('simulate_scenario', { city, listingId: id, mode: 'bike', outingsPerWeek: 1 })
  await call('compare_scenarios', { scenarioIds: [a.scenarioId, b.scenarioId] })
  await call('run_ensemble', { scenarioId: a.scenarioId, runs: 16, goalSavingsCents: 100000 })
  await call('optimize_plan', { city, objectives: ['savings', 'commute', 'risk'], constraints: { maxP90CommuteMin: 45 }, limit: 4 })
  const d = await call('inject_disruption', { scenarioId: a.scenarioId, kind: disruption, day: 20, severity: 0.8 })
  await call('propose_recovery', { scenarioId: d.scenarioId, maxPlans: 3 })
  await call('explain_ledger', { scenarioId: a.scenarioId, month: 2, category: 'housing' })
  await call('explain_ledger', { scenarioId: a.scenarioId })
  return out
}

const map = Object.fromEntries(metros.map((m) => [m.offer.id, m]))
const engine = () =>
  createEngineToolbox({ metros: map, cities: ['seattle', 'dallas', 'nyc'], explore: { population: 32, generations: 6 } })

test('engine toolbox: all eleven tools, real engine, schema-valid results, ids chained through the scenario store', async () => {
  const box = engine()
  assert.equal(box.synthetic, false)
  assert.deepEqual(box.list().map((t) => t.name), TOOL_NAMES)
  const r = await exercise(box, 'seattle')
  // Numbers are the engine's: re-simulating the stored scenario gives the same ledger.
  const s = box.scenarios.get(r.simulate_scenario.scenarioId)!
  assert.equal(live(metros[0], s.scenario).metrics.savings, r.simulate_scenario.ledger.savingsCents)
  assert.ok(r.search_listings.listings.every((l) => l.rentCents <= 250000 && (l.nearby.grocery ?? 0) > 0))
  assert.ok(r.get_context.cities.some((c) => c.id === 'seattle' && c.listings === metros[0].listings.length))
  assert.equal(r.optimize_plan.front[0].scenarioId, r.optimize_plan.recommendedScenarioId)
  for (const f of r.optimize_plan.front) assert.ok(box.scenarios.has(f.scenarioId) && f.p90Minutes <= 45)
  assert.equal(r.inject_disruption.impact.savingsDeltaCents, r.inject_disruption.impact.savingsCents - box.scenarios.get(r.inject_disruption.baseScenarioId)!.life.metrics.savings)
  for (const p of r.propose_recovery.plans) for (const i of p.interventions) assert.ok(i.day >= 20, 'never before the disruption')
  const housing = r.explain_ledger.lines
  assert.ok(housing.every((l) => l.category === 'housing' || r.explain_ledger.period.fromDay === 1))
  await assert.rejects(Promise.resolve(box.get('search_listings')!.run({ city: 'atlantis' }, ctx())), /unknown city/)
  await assert.rejects(Promise.resolve(box.get('run_ensemble')!.run({ scenarioId: 'S999' }, ctx())), /unknown scenario/)
})

test('engine toolbox: the other cities and every disruption kind map onto the engine', async () => {
  const box = engine()
  await exercise(box, 'nyc', 'job_loss')
  const sim = (await box.get('simulate_scenario')!.run({ city: 'dallas', mode: 'car' }, ctx())) as ToolResults['simulate_scenario']
  for (const kind of DISRUPTIONS) {
    const d = (await box.get('inject_disruption')!.run({ scenarioId: sim.scenarioId, kind, day: 10, durationDays: 5 }, ctx())) as ToolResults['inject_disruption']
    assert.deepEqual(validate(RESULTS.inject_disruption, d), [])
    assert.equal(box.scenarios.get(d.scenarioId)!.scenario.disruptions!.at(-1)!.day, 9, 'tool days are 1-based')
  }
})

test('engine toolbox: a lazy loader serves the new cities; get_context lists all five', async () => {
  const loads: string[] = []
  const box = createEngineToolbox({
    metros: async (city) => {
      loads.push(city)
      const c = cityById(city)!
      const geo = JSON.parse(readFileSync(new URL('../../public/geo/' + c.geo, import.meta.url), 'utf8'))
      return openMetro(c.offer, geo, worldFromDisk(city))
    },
    explore: { population: 24, generations: 3 },
  })
  const context = (await box.get('get_context')!.run({}, ctx())) as ToolResults['get_context']
  assert.deepEqual(context.cities.map((c) => c.id), ['seattle', 'dallas', 'nyc', 'sf', 'chicago'])
  assert.ok(context.opportunities.some((o) => o.city === 'chicago' && o.company === 'Prairie Signal'))
  await exercise(box, 'sf', 'transit_outage')
  assert.ok(loads.every((c) => c === 'sf'))
})

test('the mock returns the same result shapes after the schema change', async () => {
  const box = createMockToolbox()
  assert.equal(box.synthetic, true)
  for (const kind of DISRUPTIONS) await exercise(box, 'seattle', kind)
})

const TASKS: Record<RoleId, { request: string; tools: string[] }> = {
  'housing-scout': {
    request: 'Find me a studio in Seattle under $2,200 a month near a grocery store, commuting by transit.',
    tools: ['get_context', 'search_listings', 'commute', 'isochrone'],
  },
  'life-planner': {
    request: 'Plan my summer in New York: save as much as possible but keep the commute short.',
    tools: ['get_context', 'optimize_plan', 'compare_scenarios', 'run_ensemble', 'explain_ledger'],
  },
  recovery: {
    request: 'What if I lose my job on day 30 in Seattle? How do I recover?',
    tools: ['get_context', 'simulate_scenario', 'inject_disruption', 'propose_recovery', 'compare_scenarios'],
  },
  narrator: {
    request: 'Explain my season in Dallas in plain language.',
    tools: ['get_context', 'simulate_scenario', 'explain_ledger', 'run_ensemble'],
  },
}
for (const [role, task] of Object.entries(TASKS) as [RoleId, (typeof TASKS)[RoleId]][])
  test(`the deterministic planner completes the ${role} task on the real engine with a fully grounded answer`, async () => {
    const r = await runAgent({ role: ROLES[role], request: task.request, provider: createPlannerProvider(), toolbox: engine() })
    assert.equal(r.status, 'done', r.error)
    assert.deepEqual(validate(ROLES[role].output, r.answer!.output), [])
    assert.equal(r.grounding?.ok, true, JSON.stringify(r.grounding?.ungrounded))
    assert.ok(r.grounding!.checked >= 8, `only ${r.grounding!.checked} numbers checked`)
    assert.deepEqual([...new Set(r.records.map((x) => x.tool))], task.tools)
    assert.ok(r.records.every((x) => x.ok), JSON.stringify(r.records.filter((x) => !x.ok).map((x) => x.error)))
    assert.equal(r.trace.toolbox.synthetic, false)
    assert.equal(r.trace.steps.at(-1)?.tool, FINAL_TOOL)
  })
