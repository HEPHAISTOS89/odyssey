import type { DisruptionKind, ListingKind, Objective, PoiKind, ToolResults, TravelMode } from './toolbox'
import { FINAL_TOOL, type AgentMessage, type Provider, type ProviderRequest, type ProviderResponse, type ToolCall } from './types'
import { scrubSecrets } from './util'

/**
 * Local deterministic planner: no model, no network. It drives the same tools as the model
 * providers with fixed per-role scripts and writes answers from templates filled only with
 * tool results, so it works offline and always passes the grounding check. The interface
 * must label it as the local planner, never as AI.
 */

export const PLANNER_LABEL = 'Local deterministic planner (rules and templates, no AI model)'

type R = ToolResults
interface Observed {
  name: string
  args: Record<string, unknown>
  ok: boolean
  result: unknown
}
type Step = { calls: [string, Record<string, unknown>][] } | { final: Record<string, unknown> }

export interface Intent {
  city: string
  maxRentCents?: number
  maxCommuteMin?: number
  mode: TravelMode
  privateOnly: boolean
  kinds?: ListingKind[]
  near?: PoiKind[]
  disruption: DisruptionKind
  day: number
  severity: number
  scenarioId?: string
  objectives: Objective[]
}

const MODES: [RegExp, TravelMode][] = [
  [/\b(ride-?hail|uber|lyft|taxi)\b/, 'ride'],
  [/\bbike\s*(?:\+|and|plus)\s*(?:transit|train|bus)\b/, 'bike+transit'],
  [/\b(bike|bicycle|cycle|cycling|biking)\b/, 'bike'],
  [/\b(walk|walking|on foot)\b/, 'walk'],
  [/\b(drive|driving|car)\b/, 'car'],
  [/\b(transit|subway|metro|bus|train|light rail)\b/, 'transit'],
]
const DISRUPTION_WORDS: [RegExp, DisruptionKind][] = [
  [/\b(outage|line (?:is )?(?:closed|down)|transit (?:is )?down|strike|service suspended)\b/, 'transit_outage'],
  [/\brent\b.{0,24}\b(increase|hike|goes up|rises|raise|jump)|\b(increase|hike|raise)\b.{0,12}\brent\b/, 'rent_increase'],
  [/\b(hours (?:are )?cut|cut (?:my )?hours|fewer hours|reduced hours|hours reduced)\b/, 'hours_cut'],
  [/\b(medical|hospital|doctor|urgent care|er visit|injur)/, 'medical_bill'],
  [/\b(car repair|car broke|mechanic|engine)\b/, 'car_repair'],
  [/\b(storm|hurricane|snowstorm|blizzard|flood)\b/, 'storm'],
  [/\broommate\b.{0,24}\b(leaves|left|moves out|moved out|quit)\b/, 'roommate_leaves'],
  [/\b(start (?:date )?(?:is )?(?:delayed|pushed|slips|postponed)|delayed start|late start)\b/, 'job_delay'],
  [/\b(heat ?wave|heatwave|extreme heat)\b/, 'heat_wave'],
  [/\b(repair bill|appliance|laptop broke|phone broke|plumber)\b/, 'repair_bill'],
  [/\b(lose|lost|losing) (?:my |the )?job\b|\b(laid off|layoff|fired)\b/, 'job_loss'],
  [/\bbike\b.{0,16}\bstolen\b|\bstolen bike\b/, 'bike_theft'],
  [/\b(opt|cpt|work authori[sz]ation|ead|paperwork)\b.{0,24}\b(delay|delayed|late|pending)\b/, 'paperwork_delay'],
]
const POI_WORDS: [RegExp, PoiKind][] = [
  [/\b(grocery|groceries|supermarket)\b/, 'grocery'],
  [/\bgym\b/, 'gym'],
  [/\bpark\b/, 'park'],
  [/\b(cafe|café|coffee)\b/, 'cafe'],
  [/\blibrary\b/, 'library'],
]

export function parseIntent(text: string, ctx?: R['get_context']): Intent {
  const t = text.toLowerCase()
  const cities = ctx?.cities ?? []
  const aliases: [RegExp, string][] = [
    [/\b(new york|nyc|manhattan|brooklyn|queens)\b/, 'nyc'],
    ...cities.map((c): [RegExp, string] => [new RegExp(`\\b(${c.name.toLowerCase().replace(/[^a-z ]/g, '')}|${c.id})\\b`), c.id]),
  ]
  const known = new Set(cities.map((c) => c.id))
  const city =
    aliases.find(([re, id]) => re.test(t) && (!known.size || known.has(id)))?.[1] ??
    ctx?.opportunities[0]?.city ??
    'seattle'
  let maxRentCents: number | undefined
  // Thousands groups only (no trailing comma), and "k" only as a whole word ("$2,000 keeping" is not $2 million).
  for (const m of t.matchAll(/\$\s?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s?(k\b)?/g)) {
    const before = t.slice(Math.max(0, m.index! - 28), m.index!)
    const after = t.slice(m.index! + m[0].length, m.index! + m[0].length + 14)
    if (/(under|below|max|budget|up to|at most|less than|no more than|cap|<)/.test(before) || /^\s*(\/\s?mo|per month|a month|monthly)/.test(after)) {
      maxRentCents = Math.round(Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) * 100)
      break
    }
  }
  let maxCommuteMin: number | undefined
  for (const m of t.matchAll(/(\d{1,3})\s?(?:-\s?)?min(?:ute)?s?\b/g)) {
    const before = t.slice(Math.max(0, m.index! - 32), m.index!)
    if (/(commute|within|under|less than|max|at most|no more than|door)/.test(before)) {
      maxCommuteMin = Math.min(120, Math.max(5, Number(m[1])))
      break
    }
  }
  const mode = MODES.find(([re]) => re.test(t))?.[1] ?? 'transit'
  const privateOnly = /\b(studio|private|my own|own place|live alone|one[- ]bed(?:room)?|1[- ]bed(?:room)?)\b/.test(t)
  const kinds: ListingKind[] = []
  if (/\bstudio\b/.test(t)) kinds.push('studio')
  if (/\b(one|1)[- ]bed(room)?\b/.test(t)) kinds.push('one-bed')
  if (!privateOnly && /\b(shared|roommates?|room in)\b/.test(t)) kinds.push('shared', 'room')
  const near = POI_WORDS.filter(([re]) => re.test(t)).map(([, k]) => k)
  const disruption = DISRUPTION_WORDS.find(([re]) => re.test(t))?.[1] ?? 'transit_outage'
  const horizon = ctx?.horizonDays ?? 90
  const dayMatch = /\bday\s?(\d{1,3})\b/.exec(t)
  const weekMatch = /\bweek\s?(\d{1,2})\b/.exec(t)
  const day = Math.min(horizon, Math.max(1, dayMatch ? Number(dayMatch[1]) : weekMatch ? (Number(weekMatch[1]) - 1) * 7 + 1 : 15))
  const severity = /\b(major|severe|big|huge|serious)\b/.test(t) ? 0.8 : /\b(minor|small|slight)\b/.test(t) ? 0.3 : 0.5
  const objectives: Objective[] = ['savings', 'commute', 'risk']
  if (privateOnly || /\b(space|bigger|room to)\b/.test(t)) objectives.push('space')
  if (/\b(social|friends|nightlife|going out)\b/.test(t)) objectives.push('social')
  return {
    city,
    ...(maxRentCents ? { maxRentCents } : {}),
    ...(maxCommuteMin ? { maxCommuteMin } : {}),
    mode,
    privateOnly,
    ...(kinds.length ? { kinds } : {}),
    ...(near.length ? { near } : {}),
    disruption,
    day,
    severity,
    objectives,
  }
}

const usd = (cents: number) =>
  `${cents < 0 ? '-' : ''}$${String(Math.round(Math.abs(cents) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
const min = (m: number) => String(Math.round(m))
const pct = (p: number) => `${Math.round(p * 100)}%`
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
const modeWord = (m: string) => ({ walk: 'on foot', bike: 'by bike', transit: 'by transit', car: 'by car', 'bike+transit': 'by bike and transit' })[m] ?? m
const DISRUPTION_NAME: Record<DisruptionKind, string> = {
  transit_outage: 'transit outage',
  rent_increase: 'rent increase',
  hours_cut: 'cut in paid hours',
  medical_bill: 'medical bill',
  car_repair: 'repair bill',
  storm: 'storm',
  roommate_leaves: 'roommate leaving',
  job_delay: 'delayed start',
  heat_wave: 'heat wave',
  repair_bill: 'repair bill',
  job_loss: 'job loss',
  bike_theft: 'bike theft',
  paperwork_delay: 'work authorisation delay',
}

function observe(messages: readonly AgentMessage[]) {
  const first = messages.find((m) => m.role === 'user')
  const text = first && first.role === 'user' ? first.text : ''
  const split = text.indexOf('\n\n<context>\n')
  const request = split >= 0 ? text.slice(0, split) : text
  const calls = new Map<string, ToolCall>()
  const observed: Observed[] = []
  let turns = 0
  for (const m of messages) {
    if (m.role === 'assistant') {
      turns++
      for (const c of m.calls) calls.set(c.id, c)
    } else if (m.role === 'tool')
      for (const r of m.results) {
        const call = calls.get(r.callId)
        let result: unknown = null
        try {
          result = JSON.parse(r.content)
        } catch {
          result = r.content
        }
        observed.push({ name: r.name, args: (call?.args ?? {}) as Record<string, unknown>, ok: r.ok, result })
      }
  }
  return { request, full: text, observed, turns }
}

export function createPlannerProvider(o: { label?: string } = {}): Provider {
  async function complete(req: ProviderRequest): Promise<ProviderResponse> {
    const { request, full, observed, turns } = observe(req.messages)
    const got = <K extends keyof R>(name: K) => observed.filter((x) => x.name === name && x.ok).map((x) => x.result as R[K])
    const tries = (name: string) => observed.filter((x) => x.name === name).length
    const offered = new Set(req.tools.map((t) => t.name))
    const ctx = got('get_context')[0]
    const intent = parseIntent(request, ctx)
    const scenarioInText = /\b(S\d{1,5})\b/.exec(full)?.[1]
    if (scenarioInText) intent.scenarioId = scenarioInText

    let step: Step
    if (!ctx && tries('get_context') === 0 && offered.has('get_context') && !req.final) step = { calls: [['get_context', {}]] }
    else if (req.agent === 'housing-scout') step = scout(intent, got, tries, req.final)
    else if (req.agent === 'life-planner') step = planner(intent, got, tries, req.final)
    else if (req.agent === 'recovery') step = recovery(intent, got, tries, req.final)
    else step = narrator(intent, got, tries, req.final, ctx)

    const calls: ToolCall[] =
      'final' in step
        ? [{ id: `p${turns + 1}_0`, name: FINAL_TOOL, args: step.final }]
        : step.calls.filter(([name]) => offered.has(name)).map(([name, args], i) => ({ id: `p${turns + 1}_${i}`, name, args }))
    if (!calls.length) calls.push({ id: `p${turns + 1}_0`, name: FINAL_TOOL, args: { summary: 'The planner could not continue with the tools available.' } })
    for (const c of calls) req.onDelta?.({ type: 'call', id: c.id, name: c.name })
    return { text: '', calls, stop: 'tool', usage: { inputTokens: 0, outputTokens: 0 }, model: 'rules-v1' }
  }
  return {
    info: { id: 'local-planner', kind: 'planner', label: o.label ?? PLANNER_LABEL, model: 'rules-v1', toolMode: 'planner' },
    complete,
    redact: (text) => scrubSecrets(text),
  }
}

type Got = <K extends keyof R>(name: K) => R[K][]
type Tries = (name: string) => number

function scout(intent: Intent, got: Got, tries: Tries, final?: boolean): Step {
  const searches = got('search_listings')
  const search = searches.at(-1)
  const filters = {
    ...(intent.maxRentCents ? { maxRentCents: intent.maxRentCents } : {}),
    ...(intent.maxCommuteMin ? { maxCommuteMin: intent.maxCommuteMin } : {}),
    ...(intent.privateOnly ? { privateOnly: true } : {}),
    ...(intent.kinds ? { kinds: intent.kinds } : {}),
    ...(intent.near ? { near: intent.near } : {}),
  }
  if (!final) {
    if (!search && tries('search_listings') < 2)
      return { calls: [['search_listings', { city: intent.city, mode: intent.mode, sort: 'score', limit: 8, ...filters }]] }
    if (search && search.returned === 0 && searches.length < 2)
      return { calls: [['search_listings', { city: intent.city, mode: intent.mode, sort: 'rent', limit: 8 }]] }
  }
  const top = (search?.listings ?? []).slice(0, 3)
  if (!final && top.length && tries('commute') === 0 && tries('isochrone') === 0)
    return {
      calls: [
        ...top.map((l): [string, Record<string, unknown>] => [
          'commute',
          { city: intent.city, from: { listingId: l.id }, mode: intent.mode, departMin: 510 },
        ]),
        ['isochrone', { city: intent.city, origin: { listingId: top[0].id }, mode: intent.mode, minutes: 30 }],
      ],
    }
  const commutes = got('commute')
  const iso = got('isochrone')[0]
  const tripFor = (id: string, fallback: number) => {
    const i = top.findIndex((l) => l.id === id)
    const c = commutes[i]
    return { minutes: c ? c.minutes : fallback, p90: c?.p90Minutes, cost: c?.costCents }
  }
  if (!top.length)
    return { final: { summary: `No listings in ${intent.city} matched, even after relaxing the filters.`, city: intent.city, shortlist: [] } }
  const shortlist = top.map((l) => {
    const t = tripFor(l.id, l.commuteMin)
    const extras = [
      l.nearby.grocery ? `${l.nearby.grocery} grocery stores` : '',
      l.nearby.transit ? `${l.nearby.transit} transit stops` : '',
    ].filter(Boolean)
    return {
      listingId: l.id,
      title: l.title,
      rentCents: l.rentCents,
      commuteMin: t.minutes,
      reason:
        `${usd(l.rentCents)} a month plus ${usd(l.utilitiesCents)} utilities, ${min(t.minutes)} minutes to the office ${modeWord(intent.mode)}` +
        (t.p90 !== undefined ? ` (${t.p90} on a bad day)` : '') +
        (extras.length ? `; ${extras.join(' and ')} within a short walk.` : '.'),
    }
  })
  const best = shortlist[0]
  const cheapest = shortlist.slice().sort((a, b) => a.rentCents - b.rentCents)[0]
  const fastest = shortlist.slice().sort((a, b) => a.commuteMin - b.commuteMin)[0]
  const tradeoffs: string[] = []
  if (cheapest.listingId !== fastest.listingId)
    tradeoffs.push(
      `${cheapest.title} is the cheapest at ${usd(cheapest.rentCents)}; ${fastest.title} has the shortest trip at ${min(fastest.commuteMin)} minutes.`,
    )
  if (search) tradeoffs.push(`${search.matched} of ${search.total} listings matched your filters.`)
  return {
    final: {
      summary:
        `Best fit: ${best.title} at ${usd(best.rentCents)} a month, ${min(best.commuteMin)} minutes to the office ${modeWord(intent.mode)}.` +
        (iso
          ? ` Within 30 minutes of it ${modeWord(iso.mode)} you reach about ${iso.areaKm2.toFixed(1)} km² holding ${iso.listingsInside} other listings and ${iso.poisInside.grocery ?? 0} grocery stores.`
          : ''),
      city: intent.city,
      shortlist,
      tradeoffs,
    },
  }
}

function planner(intent: Intent, got: Got, tries: Tries, final?: boolean): Step {
  const constraints = {
    ...(intent.maxRentCents ? { maxRentCents: intent.maxRentCents } : {}),
    ...(intent.privateOnly ? { privateOnly: true } : {}),
    ...(intent.maxCommuteMin ? { maxP90CommuteMin: intent.maxCommuteMin } : {}),
  }
  const opts = got('optimize_plan')
  const opt = opts.find((x) => x.front.length) ?? opts.at(-1)
  if (!final) {
    if (!opt && tries('optimize_plan') === 0)
      return { calls: [['optimize_plan', { city: intent.city, objectives: intent.objectives, constraints, limit: 6 }]] }
    if ((!opt || !opt.front.length) && tries('optimize_plan') < 2)
      return { calls: [['optimize_plan', { city: intent.city, objectives: intent.objectives, limit: 6 }]] }
  }
  const front = opt?.front ?? []
  const rec = front[0]
  if (!rec) return { final: { summary: 'The engine found no feasible plan for these constraints.', recommendedScenarioId: 'none', options: [] } }
  const ids = front.slice(0, 3).map((f) => f.scenarioId)
  if (!final && tries('run_ensemble') === 0) {
    const calls: [string, Record<string, unknown>][] = [
      ['run_ensemble', { scenarioId: rec.scenarioId, runs: 64 }],
      ['explain_ledger', { scenarioId: rec.scenarioId }],
    ]
    if (ids.length >= 2) calls.unshift(['compare_scenarios', { scenarioIds: ids }])
    return { calls }
  }
  const cmp = got('compare_scenarios')[0]
  const ens = got('run_ensemble')[0]
  const ledger = got('explain_ledger')[0]
  const tradeoffs: string[] = []
  for (const other of cmp?.scenarios.slice(1) ?? []) {
    const ds = cmp!.deltas.find((d) => d.toId === other.scenarioId && d.metric === 'savingsCents')
    const dp = cmp!.deltas.find((d) => d.toId === other.scenarioId && d.metric === 'p90Minutes')
    if (!ds || !dp) continue
    tradeoffs.push(
      `${other.label}: ${usd(Math.abs(ds.delta))} ${ds.delta >= 0 ? 'more' : 'less'} saved, ` +
        `bad-day commute ${Math.abs(dp.delta)} minutes ${dp.delta > 0 ? 'longer' : dp.delta < 0 ? 'shorter' : 'the same'}.`,
    )
  }
  const risks: string[] = []
  if (ens)
    risks.push(
      `Across ${ens.runs} seeded runs the chance of a negative balance at some point is ${pct(ens.probabilityNegative)}; the worst run saves ${usd(ens.savingsCents.min)}.`,
    )
  const outflows = (ledger?.lines ?? []).filter((l) => l.amountCents < 0).slice(0, 3)
  if (outflows.length) risks.push(`Largest outflows: ${outflows.map((l) => `${l.label.toLowerCase()} ${usd(-l.amountCents)}`).join(', ')}.`)
  return {
    final: {
      summary:
        `Recommended: ${rec.label}. It saves ${usd(rec.savingsCents)} over the season, with a bad-day (p90) commute of ${rec.p90Minutes} minutes, leaving at ${clock(rec.departMin)}.` +
        (ens
          ? ` Across ${ens.runs} seeded runs savings range from ${usd(ens.savingsCents.p10)} to ${usd(ens.savingsCents.p90)} (median ${usd(ens.savingsCents.p50)}).`
          : '') +
        (opt ? ` The engine evaluated ${opt.evaluated} plans and ${opt.feasible} met your constraints.` : ''),
      recommendedScenarioId: rec.scenarioId,
      options: front.slice(0, 3).map((f) => ({ scenarioId: f.scenarioId, label: f.label, savingsCents: f.savingsCents, p90Minutes: f.p90Minutes })),
      tradeoffs,
      risks,
    },
  }
}

function recovery(intent: Intent, got: Got, tries: Tries, final?: boolean): Step {
  const sim = got('simulate_scenario')[0]
  const dis = got('inject_disruption').at(-1)
  const injectFailed = !dis && tries('inject_disruption') > 0
  const baseId = sim?.scenarioId ?? (injectFailed ? undefined : intent.scenarioId)
  if (!final) {
    if (!baseId && tries('simulate_scenario') < 2)
      return { calls: [['simulate_scenario', { city: intent.city, mode: intent.mode, label: 'Current plan' }]] }
    if (!dis && baseId && tries('inject_disruption') < 2)
      return { calls: [['inject_disruption', { scenarioId: baseId, kind: intent.disruption, day: intent.day, severity: intent.severity }]] }
    if (dis && tries('propose_recovery') === 0) return { calls: [['propose_recovery', { scenarioId: dis.scenarioId, maxPlans: 3 }]] }
  }
  const rec = got('propose_recovery')[0]
  if (!final && dis && rec?.plans.length && tries('compare_scenarios') === 0)
    return { calls: [['compare_scenarios', { scenarioIds: [dis.baseScenarioId, dis.scenarioId, rec.plans[0].scenarioId] }]] }
  const cmp = got('compare_scenarios')[0]
  if (!dis || !rec || !rec.plans.length)
    return {
      final: {
        summary: rec?.message ?? 'The engine could not build a recovery plan for this disruption.',
        disruption: { kind: intent.disruption, day: intent.day },
        plans: [],
        recommendedPlanId: 'none',
      },
    }
  const base = cmp?.scenarios.find((s) => s.scenarioId === dis.baseScenarioId)
  const best = rec.plans[0]
  return {
    final: {
      summary:
        `A ${DISRUPTION_NAME[dis.disruption.kind]} on day ${dis.disruption.day} cuts season savings by ${usd(Math.abs(dis.impact.savingsDeltaCents))}` +
        (base ? `, from ${usd(base.savingsCents)} to ${usd(dis.impact.savingsCents)}` : '') +
        `; the lowest balance becomes ${usd(dis.impact.worstBalanceCents)}.` +
        ` Best recovery: ${best.title.toLowerCase()}. It wins back ${usd(best.recoveredCents)} and ends the season with ${usd(best.savingsCents)} saved` +
        (best.feasible ? ' without the balance going negative.' : ', but the balance still dips below zero.') +
        ` The engine tried ${rec.searched} intervention mixes.`,
      disruption: { kind: dis.disruption.kind, day: dis.disruption.day },
      plans: rec.plans.map((p) => ({
        planId: p.planId,
        scenarioId: p.scenarioId,
        title: p.title,
        steps: p.interventions.map((i) => `From day ${i.day}: ${i.detail}${i.costCents ? ` (costs ${usd(i.costCents)})` : ''}`),
        savingsCents: p.savingsCents,
        recoveredCents: p.recoveredCents,
      })),
      recommendedPlanId: rec.recommendedPlanId ?? best.planId,
    },
  }
}

function narrator(intent: Intent, got: Got, tries: Tries, final: boolean | undefined, ctx?: R['get_context']): Step {
  const sim = got('simulate_scenario')[0]
  const ledger = got('explain_ledger')[0]
  const failedReuse = !sim && tries('explain_ledger') > 0 && !ledger
  const id = sim?.scenarioId ?? (failedReuse ? undefined : intent.scenarioId)
  if (!final) {
    if (!id && tries('simulate_scenario') < 2)
      return { calls: [['simulate_scenario', { city: intent.city, mode: intent.mode, label: 'Your season' }]] }
    if (id && !ledger && tries('explain_ledger') < 2)
      return { calls: [['explain_ledger', { scenarioId: id }], ['run_ensemble', { scenarioId: id, runs: 64 }]] }
  }
  const ens = got('run_ensemble')[0]
  const chapters: { title: string; text: string }[] = []
  const city = ctx?.cities.find((c) => c.id === (sim?.city ?? intent.city))?.name ?? intent.city
  if (ledger) {
    const t = ledger.taxes
    const gross = ledger.lines.find((l) => l.label === 'Paycheck')
    chapters.push({
      title: 'The paycheck',
      text:
        (gross ? `Your paychecks add up to ${usd(gross.amountCents)} before tax. ` : '') +
        `The engine models ${usd(t.federalCents)} of federal income tax` +
        (t.stateCents ? `, ${usd(t.stateCents)} of state tax` : '') +
        (t.localCents ? `, ${usd(t.localCents)} of city tax` : '') +
        (t.ficaCents ? ` and ${usd(t.ficaCents)} of Social Security and Medicare` : '') +
        '.' +
        (t.exemptions.length ? ` Rules applied: ${t.exemptions.join('; ')}.` : ''),
    })
    const outflows = ledger.lines.filter((l) => l.amountCents < 0 && l.category !== 'tax').slice(0, 4)
    if (outflows.length)
      chapters.push({
        title: 'Where the money goes',
        text: `${outflows.map((l) => `${l.label}: ${usd(-l.amountCents)}`).join('. ')}. In total ${usd(ledger.totals.outflowCents)} leaves the account and ${usd(ledger.totals.inflowCents)} comes in.`,
      })
  }
  if (sim)
    chapters.push({
      title: 'The daily trip',
      text: `A typical trip ${modeWord(sim.mode)} takes ${sim.commute.avgMinutes} minutes; on a bad day it is ${sim.commute.p90Minutes}. You arrive late on ${sim.commute.lateDays} days, and a workday leaves you about ${sim.life.freeHoursPerWorkday} free hours.`,
    })
  if (ens)
    chapters.push({
      title: 'How sure is this?',
      text: `Replaying the season ${ens.runs} times with different luck, savings land between ${usd(ens.savingsCents.p10)} and ${usd(ens.savingsCents.p90)} in most runs; the chance of the balance going negative at some point is ${pct(ens.probabilityNegative)}.`,
    })
  if (!chapters.length) chapters.push({ title: 'No results', text: 'The engine returned nothing to narrate.' })
  const net = ledger?.totals.netCents
  return {
    final: {
      summary:
        `Your season in ${city}` +
        (net !== undefined ? ` ends ${net >= 0 ? 'ahead' : 'behind'} by ${usd(Math.abs(net))}` : '') +
        (sim ? `, with ${sim.life.outings} evenings out and a ${sim.commute.avgMinutes}-minute trip to work.` : '.'),
      ...(id ? { scenarioId: id } : {}),
      chapters,
    },
  }
}
