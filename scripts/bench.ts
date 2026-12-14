import { performance } from 'node:perf_hooks'
import { connect } from '../src/model/graph'
import { band, optimize, simulate, journey, clear } from '../src/model/sim'
import { defaults, defaultGoals, offers } from '../src/model/offers'
import { openMetro } from '../src/model/metro'
import { commuteTimes, search } from '../src/model/housing'
import { ensemble, live, type Disruption, type Scenario } from '../src/model/life'
import { explore } from '../src/model/optimize'
import { recover } from '../src/model/recovery'
import { hazards } from '../src/model/hazards'
import { answer, prior, question } from '../src/model/prefer'
import { createEngineToolbox } from '../src/agents/engine'
import { internship, personas } from '../src/model/people'
import { allMeans, Router } from '../src/model/route'
import { geo, metros, networks, worlds } from '../tests/model/fixtures'

const measure = (name: string, n: number, action: (i: number) => unknown) => {
  for (let i = 0; i < 3; i++) action(i)
  const elapsed = []
  for (let i = 0; i < n; i++) {
    const start = performance.now()
    action(i)
    elapsed.push(performance.now() - start)
  }
  elapsed.sort((a, b) => a - b)
  console.log(
    name.padEnd(33),
    String(n).padStart(5),
    'runs',
    elapsed[Math.floor(n / 2)].toFixed(4).padStart(10),
    'ms median',
    elapsed[Math.floor(n * 0.95)].toFixed(4).padStart(10),
    'ms p95',
  )
}
console.log('Odyssey engine |', process.version, process.platform, process.arch)
console.table(
  networks.map((n) => ({
    city: n.offer.name,
    nodes: n.streets.nodes.length,
    undirectedLinks: n.streets.edges.reduce((s, r) => s + r.length, 0) / 2,
    hubs: n.hubs.length,
    footprints: geo[networks.indexOf(n)].buildings.length,
  })),
)
const plans = offers.map(defaults)
measure('Build all three networks', 12, () => offers.map((o, i) => connect(o, geo[i])))
measure('Multimodal commute (warm graph)', 2000, (i) =>
  journey(networks[i % 3], (i % 3) + 1, 0, 480 + (i % 60), 'transit', clear),
)
measure('Summer × three lives', 250, (i) => networks.map((n, j) => simulate(n, plans[j], i)))
measure('60-plan constrained search', 75, (i) => optimize(networks[i % 3], plans[i % 3], defaultGoals))
measure('64-summer sensitivity band', 45, (i) => band(networks[i % 3], plans[i % 3]))

// REACH engine (src/model/{route,housing,metro,life}.ts), with world packs where present.
console.table(
  metros.map((m, i) => ({
    city: m.offer.name,
    worldPack: !!worlds[i],
    edges: m.router.tail.length,
    listings: m.listings.length,
    places: [...m.places.values()].reduce((s, p) => s + p.length, 0),
  })),
)
measure('City init (network+router+homes)', 12, (i) => openMetro(offers[i % 3], geo[i % 3], worlds[i % 3]))
measure('City init, network reused', 12, (i) =>
  openMetro(offers[i % 3], geo[i % 3], worlds[i % 3], { net: networks[i % 3] }),
)
const fresh = metros.map((m) => new Router(m.net, { world: m.world, geo: m.geo }))
measure('Shortest-path tree, cold', 300, (i) => {
  const r = fresh[i % 3]
  r.clear()
  return r.tree((i * 7919) % r.n, 'walk', true)
})
measure('Any-node journey, 6 means, warm', 2000, (i) => {
  const r = metros[i % 3].router
  return r.journey((i * 31) % 500, metros[i % 3].work.node, 480 + (i % 60), allMeans[i % 6])
})
for (const means of ['walk', 'bike', 'car', 'transit', 'bike+transit'] as const)
  measure(`Commute field ×303, ${means}`, 30, (i) => {
    const m = metros[i % 3],
      r = fresh[i % 3]
    r.clear()
    return r.field(m.work.node, means, { toward: true, at: 510, nodes: m.listings.map((l) => l.node) })
  })
measure('Transit isochrone, 30 min, warm', 200, (i) =>
  metros[i % 3].router.isochrone(metros[i % 3].work.node, 'transit', 30, { at: 510 }),
)
measure('Housing search + transit filter', 200, (i) => {
  const m = metros[i % 3]
  commuteTimes(m.router, m.listings, m.work.node, 'transit', 510)
  return search(m.listings, m.router, {
    maxRent: 300000,
    commute: { to: m.work.node, means: 'transit', maxMinutes: 30, at: 510 },
  })
})
const scenarios: Scenario[] = metros.map((m) => ({
  persona: personas.student,
  opportunity: internship(m.offer),
  home: m.offer.id + '-home-0',
  mobility: { means: 'transit', depart: 495, rideHail: true },
  seed: 128,
}))
measure('90-day life run (warm city)', 600, (i) =>
  live(metros[i % 3], { ...scenarios[i % 3], seed: 128 + i }),
)
measure('90-day life, family by car', 300, (i) =>
  live(metros[i % 3], {
    ...scenarios[i % 3],
    persona: personas.family,
    home: metros[i % 3].listings.find((l) => l.kind === 'three' || l.kind === 'house')!.id,
    mobility: { means: 'car', depart: 470, rideHail: true },
    seed: i,
  }),
)
measure('90-day life, 3 shocks + 3 fixes', 300, (i) =>
  live(metros[i % 3], {
    ...scenarios[i % 3],
    seed: i,
    disruptions: [
      { kind: 'transit-outage', day: 15, days: 14 },
      { kind: 'repair-bill', day: 31 },
      { kind: 'storm', day: 8, days: 3 },
    ],
    interventions: [
      { kind: 'change-mode', day: 15, means: 'bike' },
      { kind: 'cut-budget', day: 31, category: 'fun', share: 0.5 },
      { kind: 'move-home', day: 45, listing: metros[i % 3].listings[60].id },
    ],
  }),
)
measure('64-seed ensemble with day bands', 20, (i) => ensemble(metros[i % 3], scenarios[i % 3], 64))

// Decision engine (src/model/{optimize,recovery,hazards,prefer}.ts, src/agents/engine.ts).
const bases = metros.map((m) => ({
  persona: personas.student,
  opportunity: internship(m.offer),
  seed: 128,
  home: m.offer.id + '-home-0',
  mobility: { means: 'transit' as const, depart: 495, rideHail: true },
}))
const explorations = metros.map((m, i) => explore(m, bases[i], { constraints: { maxCommute: 45 } }))
console.table(
  explorations.map((x, i) => ({
    city: metros[i].offer.name,
    space: x.stats.space,
    afterPruning: x.stats.afterPruning,
    evaluated: x.stats.evaluated,
    simulations: x.stats.simulations,
    exact: x.stats.exact,
    front: x.front.length,
    nondominated: x.frontAll.length,
    hypervolume: +x.stats.hypervolume.toFixed(3),
    estimateError$: Math.round(x.stats.estimateError / 100),
  })),
)
measure('Explore one city (NSGA-II, 5 obj)', 6, (i) => explore(metros[i % 3], bases[i % 3], { constraints: { maxCommute: 45 }, rngSeed: i }))
const shocks: Disruption[][] = [
  [{ kind: 'medical-bill', day: 20, amount: 250000 }],
  [{ kind: 'transit-outage', day: 10, days: 30 }],
  [{ kind: 'job-loss', day: 30 }],
]
measure('Recover one disruption (beam B&B)', 9, (i) =>
  recover(metros[i % 3], { ...scenarios[i % 3], persona: personas.international, disruptions: shocks[Math.floor(i / 3) % 3] }),
)
measure('64-seed ensemble, sampled hazards', 20, (i) => ensemble(metros[i % 3], scenarios[i % 3], 64, 128, { hazards: true }))
measure('Hazard draws, 90 days', 20000, (i) => hazards(128 + i, 90, { persona: personas.student }))
{
  const front = explorations[0].front.map((id) => explorations[0].candidates[id].vector)
  measure('Preference question + answer', 200, () => {
    const b = prior(5)
    const q = question(b, front)!
    return answer(b, front[q.a], front[q.b], true, front)
  })
}
const toolbox = createEngineToolbox({ metros: Object.fromEntries(metros.map((m) => [m.offer.id, m])), cities: ['seattle', 'dallas', 'nyc'] })
const ctx = { signal: new AbortController().signal, agent: 'bench', runId: 'bench', callId: 'bench' }
const measureAsync = async (name: string, n: number, action: (i: number) => Promise<unknown>) => {
  for (let i = 0; i < 3; i++) await action(i)
  const elapsed = []
  for (let i = 0; i < n; i++) {
    const start = performance.now()
    await action(i)
    elapsed.push(performance.now() - start)
  }
  elapsed.sort((a, b) => a - b)
  console.log(
    name.padEnd(33),
    String(n).padStart(5),
    'runs',
    elapsed[Math.floor(n / 2)].toFixed(4).padStart(10),
    'ms median',
    elapsed[Math.floor(n * 0.95)].toFixed(4).padStart(10),
    'ms p95',
  )
}
const run = (name: string, args: unknown) => Promise.resolve(toolbox.get(name)!.run(args, ctx))
await measureAsync('Engine tool: search_listings', 100, (i) => run('search_listings', { city: offers[i % 3].id, maxRentCents: 250000, mode: 'transit' }))
await measureAsync('Engine tool: simulate_scenario', 100, (i) => run('simulate_scenario', { city: offers[i % 3].id }))
await measureAsync('Engine tool: optimize_plan', 3, (i) => run('optimize_plan', { city: offers[i % 3].id, objectives: ['savings', 'commute', 'risk'] }))
