import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createMockToolbox,
  createPlannerProvider,
  FINAL_TOOL,
  orchestrate,
  parseIntent,
  ROLES,
  route,
  runAgent,
  validate,
  type AgentRunResult,
  type RoleId,
} from '../../src/agents/index.ts'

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
    request: 'What if the transit line closes on day 20 in Dallas? How do I recover?',
    tools: ['get_context', 'simulate_scenario', 'inject_disruption', 'propose_recovery', 'compare_scenarios'],
  },
  narrator: {
    request: 'Explain my season in Seattle in plain language.',
    tools: ['get_context', 'simulate_scenario', 'explain_ledger', 'run_ensemble'],
  },
}

const shape = (r: AgentRunResult) =>
  r.trace.steps.filter((s) => s.kind === 'tool').map((s) => `${s.tool}:${JSON.stringify(s.args)}`)

for (const [roleId, task] of Object.entries(TASKS) as [RoleId, (typeof TASKS)[RoleId]][]) {
  test(`the deterministic planner completes the ${roleId} task with the mock toolbox`, async () => {
    const provider = createPlannerProvider()
    assert.equal(provider.info.kind, 'planner')
    assert.match(provider.info.label, /no AI model/)
    const r = await runAgent({ role: ROLES[roleId], request: task.request, provider, toolbox: createMockToolbox() })
    assert.equal(r.status, 'done', r.error)
    assert.ok(r.answer?.output, 'structured answer')
    assert.deepEqual(validate(ROLES[roleId].output, r.answer!.output), [])
    assert.equal(r.grounding?.ok, true, JSON.stringify(r.grounding?.ungrounded))
    assert.ok(r.grounding!.checked >= 8, `only ${r.grounding!.checked} numbers checked`)
    const used = [...new Set(r.records.map((x) => x.tool))]
    assert.deepEqual(used, task.tools)
    assert.ok(r.records.every((x) => x.ok))
    assert.equal(r.trace.steps.at(-1)?.tool, FINAL_TOOL)
    assert.equal(r.usage.inputTokens + r.usage.outputTokens, 0)

    const again = await runAgent({ role: ROLES[roleId], request: task.request, provider, toolbox: createMockToolbox() })
    assert.deepEqual(again.answer, r.answer)
    assert.deepEqual(shape(again), shape(r))
  })
}

test('the scout applies the request constraints and relaxes them when nothing matches', async () => {
  const r = await runAgent({
    role: ROLES['housing-scout'],
    request: 'A studio in Seattle under $2,200 a month near a grocery store',
    provider: createPlannerProvider(),
    toolbox: createMockToolbox(),
  })
  const search = r.records.find((x) => x.tool === 'search_listings')!
  assert.deepEqual(search.args, { city: 'seattle', mode: 'transit', sort: 'score', limit: 8, maxRentCents: 220000, privateOnly: true, kinds: ['studio'], near: ['grocery'] })
  for (const item of (r.answer!.output as { shortlist: { rentCents: number }[] }).shortlist) assert.ok(item.rentCents <= 220000)

  const impossible = await runAgent({
    role: ROLES['housing-scout'],
    request: 'A studio in Dallas under $100 a month',
    provider: createPlannerProvider(),
    toolbox: createMockToolbox(),
  })
  assert.equal(impossible.status, 'done')
  assert.equal(impossible.records.filter((x) => x.tool === 'search_listings').length, 2)
  assert.equal(impossible.grounding?.ok, true)
})

test('request parsing extracts city, budget, commute, mode, disruption and day', () => {
  const a = parseIntent('Cheap room in New York, budget $1.5k/month, commute under 35 minutes by bike, near a gym')
  assert.equal(a.city, 'nyc')
  assert.equal(a.maxRentCents, 150000)
  assert.equal(a.maxCommuteMin, 35)
  assert.equal(a.mode, 'bike')
  assert.deepEqual(a.near, ['gym'])
  const b = parseIntent('My rent goes up in week 6 — a big hike')
  assert.equal(b.disruption, 'rent_increase')
  assert.equal(b.day, 36)
  assert.equal(b.severity, 0.8)
  assert.equal(parseIntent('roommate moves out on day 200').day, 90)
  assert.equal(parseIntent('nothing specific').mode, 'transit')
})

test('the router picks a role or a pipeline from inspectable evidence', () => {
  assert.deepEqual(route('Find me an apartment near the office').roles, ['housing-scout'])
  assert.deepEqual(route('Find an apartment in Dallas and plan the best summer').roles, ['housing-scout', 'life-planner', 'narrator'])
  assert.deepEqual(route('My rent increase starts on day 20, what can I do?').roles, ['recovery'])
  assert.deepEqual(route('There is a transit outage on day 15; explain what happens').pipeline, 'disruption')
  assert.deepEqual(route('Compare my options and tell me which plan is best, explain it simply').pipeline, 'plan')
  assert.deepEqual(route('Narrate my season').roles, ['narrator'])
  assert.deepEqual(route('hello').roles, ['life-planner'])
  assert.deepEqual(route('anything', 'recovery').roles, ['recovery'])
  assert.deepEqual(route('anything', 'relocate').roles, ['housing-scout', 'life-planner', 'narrator'])
})

test('a pipeline hands findings forward, reuses engine results as ground truth and merges traces', async () => {
  const events: string[] = []
  const r = await orchestrate({
    request: 'A transit outage hits Seattle on day 12. Explain what happens to my money.',
    provider: createPlannerProvider(),
    toolbox: createMockToolbox(),
    onEvent: (e) => events.push(`${e.type}:${e.agent}`),
  })
  assert.equal(r.route.pipeline, 'disruption')
  assert.equal(r.status, 'done')
  assert.deepEqual(r.runs.map((x) => x.agent), ['recovery', 'narrator'])
  assert.equal(r.grounding.ok, true, JSON.stringify(r.grounding.byAgent.map((g) => g.report.ungrounded)))
  const plan = (r.runs[0].answer!.output as { plans: { scenarioId: string }[] }).plans[0]
  const narrated = r.runs[1].records.find((x) => x.tool === 'explain_ledger')!
  assert.deepEqual(narrated.args, { scenarioId: plan.scenarioId })
  assert.equal(r.runs[1].records.some((x) => x.tool === 'simulate_scenario'), false)
  assert.equal(r.trace.steps.length, r.runs[0].trace.steps.length + r.runs[1].trace.steps.length)
  assert.deepEqual(r.trace.steps.map((s) => s.seq), r.trace.steps.map((_s, i) => i))
  assert.deepEqual([...new Set(r.trace.steps.map((s) => s.agent))], ['recovery', 'narrator'])
  for (let i = 1; i < r.trace.steps.length; i++) assert.ok(r.trace.steps[i].at >= r.trace.steps[i - 1].at)
  assert.equal(events[0], 'route:orchestrator')
  assert.equal(events.filter((e) => e.startsWith('run-end')).length, 2)
  assert.equal(r.answer, r.runs[1].answer)
})

test('the relocate pipeline runs scout, planner and narrator end to end', async () => {
  const r = await orchestrate({
    request: 'Find an apartment in Dallas and plan the best summer.',
    provider: createPlannerProvider(),
    toolbox: createMockToolbox(),
    mode: 'relocate',
  })
  assert.equal(r.status, 'done')
  assert.deepEqual(r.runs.map((x) => `${x.agent}:${x.status}`), ['housing-scout:done', 'life-planner:done', 'narrator:done'])
  assert.equal(r.grounding.ok, true)
  assert.ok(r.trace.toolbox.synthetic)
})
