import type { Metro, PlaceKind } from '../model/metro'
import {
  depositOf,
  disruptionKinds,
  ensemble,
  interventionKinds,
  live,
  moneyOf,
  type Disruption,
  type Intervention,
  type DisruptionKind as EngineDisruption,
  type InterventionKind as EngineIntervention,
  type Life,
  type Scenario,
} from '../model/life'
import { personas, type Lifestyle, type Mobility, type Opportunity, type Persona } from '../model/people'
import { workplace } from '../model/metro'
import { creditTerms } from '../model/rules'
import { RATES, stateOf, type Category } from '../model/finance'
import { search, type Listing as EngineListing, type UnitKind } from '../model/housing'
import { congestion, skyPace, type Means, type Sky, type Trip } from '../model/route'
import { explore, scenarioOf, type Choice, type ExploreBase, type ObjectiveKey } from '../model/optimize'
import { recover } from '../model/recovery'
import { cities as catalogue, opportunities as catalogueOpportunities } from '../model/cities'
import { draw } from '../model/draw'
import { local, type City, type XY } from '../model/offers'
import {
  bindToolbox,
  type DisruptionKind,
  type InterventionKind,
  type LedgerCategory,
  type Listing,
  type ListingKind,
  type Objective,
  type Place,
  type PoiKind,
  type ToolArgs,
  type ToolResults,
  type TravelMode,
} from './toolbox'
import type { Toolbox } from './types'

/** Where the engine toolbox gets a city model: one Metro, a map by city id, or a (possibly async) loader. */
export type MetroSource = Metro | Record<string, Metro> | ((city: string) => Metro | Promise<Metro>)
/** The life the person is looking at in the interface: tools default to it and `get_context` reports it. */
export interface CurrentLife {
  persona: Persona
  opportunity: Opportunity
  home?: string | null
  mobility?: Mobility
  lifestyle?: Lifestyle
  disruptions?: Disruption[]
  interventions?: Intervention[]
  seed?: number
  days?: number
}
export interface EngineToolboxOptions {
  metros: MetroSource
  /** The current life; its persona, opportunity (custom ones included), home, mobility, lifestyle and disruptions
   * become every tool's defaults, and it is stored as scenario S0. */
  current?: CurrentLife
  /** Extra opportunities the person defined; they join the catalogue's (same id: the given one wins). */
  opportunities?: Opportunity[]
  /** The person when there is no current life (default: the F-1 international student, like the mock). */
  persona?: Persona
  /** Seed of the base runs (default 128, the engine's baseSeed). */
  seed?: number
  /** Cities offered by get_context (default: every catalogued city). */
  cities?: string[]
  /** Extra explore options for optimize_plan (tests use smaller populations). */
  explore?: { population?: number; generations?: number; seeds?: number }
}
export interface StoredScenario {
  id: string
  label: string
  city: City
  scenario: Scenario
  life: Life
  parent?: string
}
/** What an id a tool returned stands for, as engine objects the interface can apply (plain, cloneable data). */
export type Applicable =
  | { kind: 'scenario'; id: string; city: City; label: string; scenario: Scenario; choice?: Choice }
  | {
      kind: 'recovery'
      /** The plan id (R1, R2, …). */
      id: string
      city: City
      /** The simulated plan and the disrupted scenario it repairs. */
      scenarioId: string
      from: string
      /** The engine interventions the plan adds to the disrupted scenario's own. */
      interventions: Intervention[]
      scenario: Scenario
    }
  | {
      kind: 'listing'
      id: string
      city: City
      listing: EngineListing
      /** The search it came from: the home with the searched means and departure, for this opportunity. */
      home: string
      mobility: Mobility
      opportunity: string
    }
export type EngineToolbox = Toolbox & {
  scenarios: Map<string, StoredScenario>
  /** The engine objects behind a scenario id (S…), recovery plan id (R…) or listing id a tool returned, or null. */
  resolve(id: string): Applicable | null
  /** Everything this toolbox has issued so far, in order. */
  applicable(): Applicable[]
}

const KIND_OUT: Record<UnitKind, ListingKind> = {
  room: 'room',
  studio: 'studio',
  one: 'one-bed',
  two: 'two-bed',
  three: 'three-bed',
  house: 'house',
}
const KIND_IN: Record<ListingKind, UnitKind[]> = {
  room: ['room'],
  shared: ['room'],
  studio: ['studio'],
  'one-bed': ['one'],
  'two-bed': ['two'],
  'three-bed': ['three'],
  house: ['house'],
}
const DISRUPTION_IN: Record<DisruptionKind, EngineDisruption> = {
  transit_outage: 'transit-outage',
  rent_increase: 'rent-increase',
  hours_cut: 'reduced-hours',
  medical_bill: 'medical-bill',
  car_repair: 'car-breakdown',
  storm: 'storm',
  roommate_leaves: 'roommate-leaves',
  job_delay: 'delayed-start',
  heat_wave: 'heat-wave',
  repair_bill: 'repair-bill',
  job_loss: 'job-loss',
  bike_theft: 'bike-theft',
  paperwork_delay: 'paperwork-delay',
}
const INTERVENTION_OUT: Record<EngineIntervention, InterventionKind> = {
  'change-mode': 'change_mode',
  'move-home': 'move_home',
  'cut-budget': 'cut_budget',
  'side-income': 'side_income',
  'shift-departure': 'shift_departure',
  'work-from-home': 'work_from_home',
  'buy-bike': 'buy_bike',
  'emergency-loan': 'emergency_loan',
  'defer-obligations': 'defer_obligations',
}
const OBJECTIVE_IN: Record<Objective, ObjectiveKey> = {
  savings: 'money',
  commute: 'travel',
  space: 'space',
  social: 'social',
  risk: 'risk',
  wellbeing: 'wellbeing',
}
const LEDGER: Record<Category, LedgerCategory> = {
  wages: 'income',
  stipend: 'income',
  side: 'income',
  loan: 'income',
  'deposit-return': 'income',
  federal: 'tax',
  fica: 'tax',
  'state-tax': 'tax',
  'local-tax': 'tax',
  payroll: 'tax',
  benefits: 'bills',
  rent: 'housing',
  deposit: 'housing',
  move: 'housing',
  fees: 'housing',
  utilities: 'bills',
  internet: 'bills',
  phone: 'bills',
  insurance: 'bills',
  health: 'bills',
  childcare: 'bills',
  obligations: 'bills',
  groceries: 'food',
  dining: 'food',
  transport: 'travel',
  car: 'travel',
  bike: 'travel',
  fun: 'fun',
  fitness: 'fun',
  incidentals: 'shock',
  repairs: 'shock',
  medical: 'shock',
}
const RULE: Partial<Record<Category, string>> = {
  wages: 'Hours worked × pay rate (salaried: annual ÷ 260 per workday), paid in arrears on the pay schedule.',
  stipend: 'One-off relocation stipend paid with the first paycheck.',
  federal: 'Federal income tax withheld: annualised IRS percentage method on 2026 brackets (RATES.federalBrackets).',
  fica: 'Social Security 6.2 % up to the wage base and Medicare 1.45 % (+0.9 % above the threshold).',
  'state-tax': 'State income tax withheld on the state schedule (none in states without a wage income tax).',
  'local-tax': 'City income tax withheld (New York City residents).',
  payroll: 'State payroll programmes (WA Cares and PFML, NY PFL and SDI).',
  benefits: 'Pre-tax health premium and 401(k) deferral set by the opportunity.',
  rent: 'Rent of the rest of the first month on move-in, then on the 1st of each month.',
  deposit: 'Security deposit at move-in, within the state or city cap; returned after moving out, less wear.',
  fees: 'Application and screening fee; guarantor service without US credit where deposits are capped; utility connection.',
  move: 'Household setup on arrival (40 % when furnished) or movers.',
  utilities: 'Monthly utilities scaled by floor area^0.6 and season, shared with housemates.',
  internet: 'Internet shared with housemates.',
  phone: 'Phone plan per adult.',
  insurance: "Renter's insurance.",
  health: 'Health insurance paid outside payroll.',
  groceries: 'Food at home on grocery days (USDA moderate plan × the city price index).',
  dining: 'Lunches bought and meals out with friends.',
  fun: 'Evening venues.',
  fitness: 'Gym membership.',
  transport: 'Transit fares (transfers and caps applied, employer subsidy deducted) and ride-hail.',
  car: 'Fuel and wear per metre, parking at work, car insurance and home parking, rental when no car is owned.',
  bike: 'Bike purchase or replacement.',
  childcare: 'Daycare, after-school care or summer camp.',
  obligations: 'Remittances, loans and subscriptions the persona owes.',
  incidentals: 'Seeded small unplanned costs (5.5 % of days, $14–$69).',
  repairs: 'Repair bills from disruptions.',
  medical: 'Medical bills from disruptions.',
  loan: 'Emergency loan received or repaid.',
  'deposit-return': 'Deposit returned after moving out, less wear.',
  side: 'Side income, paid Fridays.',
}
const POI_KINDS_ALL: PoiKind[] = ['grocery', 'gym', 'cafe', 'restaurant', 'bar', 'park', 'school', 'clinic', 'pharmacy', 'library', 'transit']
const NEAR_M = 800
const round1 = (x: number) => Math.round(x * 10) / 10
const round3 = (x: number) => Math.round(x * 1000) / 1000
const usd = (c: number) => (c < 0 ? '−$' : '$') + Math.round(Math.abs(c) / 100).toLocaleString('en-US')
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
/** Labels and titles are shown in agent answers whose schemas cap their length: shorten at a word boundary. */
const fit = (text: string, max: number) => {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 16)).replace(/[\s,;·]+$/, '') + '…'
}
const quantile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))]

/** The real Toolbox over the simulation engine (synthetic: false). Every number a tool returns is computed by the
 * engine: listings and commutes by the router, seasons by `live`, bands by `ensemble`, plans by `explore`, recovery
 * by `recover`. Scenarios are kept in a store by id (S1, S2, …) so later calls can refer to earlier results.
 * Days in tool arguments and results are 1-based (day 1 = the first day of the season). */
export function createEngineToolbox(options: EngineToolboxOptions): EngineToolbox {
  const current = options.current
  const persona = current?.persona ?? options.persona ?? personas.international
  const seed = current?.seed ?? options.seed ?? 128
  const issued = new Map<string, Applicable>()
  const issue = (a: Applicable) => {
    issued.delete(a.id)
    issued.set(a.id, a)
  }
  const clone = <T>(x: T): T => structuredClone(x)
  const all = new Map<string, Opportunity>()
  for (const o of [...catalogueOpportunities, ...(options.opportunities ?? []), ...(current ? [current.opportunity] : [])]) all.set(o.id, o)
  // A catalogue opportunity sent back by the interface is a copy: compare content, not identity.
  const custom = (o: Opportunity) => !catalogueOpportunities.some((c) => c.id === o.id && JSON.stringify(c) === JSON.stringify(o))
  const lifestyle = (): Lifestyle => clone(current?.lifestyle ?? { exerciseAt: 'gym', venue: 0, budget: {} })
  const offered = options.cities ?? catalogue.map((c) => c.id)
  const scenarios = new Map<string, StoredScenario>()
  const loaded = new Map<string, Metro>()
  let next = 1,
    nextPlan = 1
  const household = persona.household.adults + persona.household.children.length

  async function metroOf(city: string): Promise<Metro> {
    if (!offered.includes(city) || !catalogue.some((c) => c.id === city))
      throw new Error(`unknown city "${city}"; known: ${offered.join(', ')}`)
    const src = options.metros
    let m: Metro | undefined
    if (typeof src === 'function') m = await src(city)
    else if ('router' in src && 'offer' in src) m = (src as Metro).offer.id === city ? (src as Metro) : undefined
    else m = (src as Record<string, Metro>)[city]
    if (!m) throw new Error(`city "${city}" is not loaded in this engine toolbox`)
    loaded.set(city, m)
    return m
  }
  const opportunitiesOf = (city: string) => [...all.values()].filter((o) => o.city === city)
  const student = persona.status.authorisation !== null || persona.id === 'student' || persona.id === 'international'
  /** The current life when it is in this city (and no other opportunity is named). */
  const here = (city: string, id?: string) => (current && current.opportunity.city === city && (!id || id === current.opportunity.id) ? current : null)
  function opportunityFor(city: string, id?: string): Opportunity {
    const list = opportunitiesOf(city)
    if (id) {
      const o = list.find((x) => x.id === id)
      if (!o) throw new Error(`unknown opportunity "${id}" in ${city}; known: ${list.map((x) => x.id).join(', ')}`)
      return o
    }
    const cur = here(city)
    if (cur) return cur.opportunity
    return (student ? list.find((o) => o.pay.kind === 'hourly') : list.find((o) => o.pay.kind === 'salary')) ?? list[0]
  }
  const officeOf = (m: Metro) => workplace(m, opportunityFor(m.offer.id))
  function listingOf(m: Metro, id: string) {
    const l = m.byId.get(id)
    if (!l) throw new Error(`unknown listing "${id}" in ${m.offer.id}; use an id from search_listings`)
    return l
  }
  function nodeOf(m: Metro, p: Place | undefined): { node: number; point: XY } {
    if (!p || p === 'office') {
      const w = officeOf(m)
      return { node: w.node, point: w.point }
    }
    if ('listingId' in p) {
      const l = listingOf(m, p.listingId)
      return { node: l.node, point: l.point }
    }
    const point = local(m.offer.center, [p.lon, p.lat])
    if (Math.hypot(point[0], point[1]) > 3200) throw new Error('that point is outside the simulated city area (about 2.7 km around the centre)')
    return { node: m.router.nearest(point), point }
  }
  const occupants = household
  const fits = (l: EngineListing) => occupants <= 1 || (l.kind !== 'room' && Math.max(1, l.bedrooms) * 2 >= occupants)
  const utilitiesOf = (m: Metro, l: EngineListing, month: number) => {
    if (l.utilities) return 0
    const people = l.shared + 1,
      size = l.kind === 'room' ? l.sqm * people : l.sqm
    const city = m.offer.id
    return Math.round((RATES.utilities.value[city] * (size / 55) ** 0.6 * RATES.utilitySeason.value[city][month]) / people)
  }
  function nearbyOf(m: Metro, l: EngineListing) {
    const out: Partial<Record<PoiKind, number>> = {}
    for (const k of POI_KINDS_ALL) {
      const n = (m.places.get(k as PlaceKind) ?? []).filter((p) => Math.hypot(p.point[0] - l.point[0], p.point[1] - l.point[1]) <= NEAR_M).length
      if (n) out[k] = n
    }
    return out
  }
  function neighbourhood(m: Metro, l: EngineListing) {
    const homes = m.offer.homes.map((h) => ({ name: h.name, p: local(m.offer.center, h.point) }))
    const near = homes.map((h) => ({ ...h, d: Math.hypot(h.p[0] - l.point[0], h.p[1] - l.point[1]) })).sort((a, b) => a.d - b.d)[0]
    if (near && near.d < 900) return near.name
    const w = officeOf(m).point
    const dx = l.point[0] - w[0],
      dz = l.point[1] - w[1]
    const km = Math.hypot(dx, dz) / 1000
    const dir = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][
      Math.round(((Math.atan2(dz, dx) / Math.PI) * 4 + 8) % 8) % 8
    ]
    return `${km.toFixed(1)} km ${dir} of the office`
  }
  function listingView(m: Metro, l: EngineListing, commute: number, mode: TravelMode, score: number, month: number): Listing {
    return {
      id: l.id,
      title: l.name,
      neighborhood: neighbourhood(m, l),
      kind: KIND_OUT[l.kind],
      private: l.shared === 0,
      bedrooms: l.bedrooms,
      sqft: Math.round(l.sqm * 10.7639),
      rentCents: l.rent,
      depositCents: depositOf(persona, l, m.offer.id),
      utilitiesCents: utilitiesOf(m, l, month),
      lon: Math.round(l.lonlat[0] * 1e5) / 1e5,
      lat: Math.round(l.lonlat[1] * 1e5) / 1e5,
      commuteMin: commute,
      commuteMode: mode,
      nearby: nearbyOf(m, l),
      score: Math.round(score * 100),
    }
  }
  const startMonth = (o: Opportunity) => Number(o.start.slice(5, 7)) - 1

  function store(label: string, city: City, m: Metro, scenario: Scenario, parent?: string, id?: string, choice?: Choice): StoredScenario {
    const s: StoredScenario = { id: id ?? `S${next++}`, label: fit(label, 100), city, scenario, life: live(m, scenario), ...(parent ? { parent } : {}) }
    scenarios.set(s.id, s)
    issue({ kind: 'scenario', id: s.id, city, label: s.label, scenario, ...(choice ? { choice } : {}) })
    return s
  }
  /** The current life as scenario S0 (once its city is loaded and it has a home). */
  async function currentScenario(): Promise<StoredScenario | null> {
    if (!current?.home) return null
    const have = scenarios.get('S0')
    if (have) return have
    const m = await metroOf(current.opportunity.city)
    const scenario: Scenario = {
      persona,
      opportunity: current.opportunity,
      home: current.home,
      mobility: current.mobility ?? { means: 'transit', depart: defaultDepart(m, listingOf(m, current.home), 'transit', current.opportunity), rideHail: true },
      lifestyle: lifestyle(),
      seed,
      ...(current.days !== undefined ? { days: current.days } : current.opportunity.duration ? { days: current.opportunity.duration } : {}),
      ...(current.disruptions?.length ? { disruptions: clone(current.disruptions) } : {}),
      ...(current.interventions?.length ? { interventions: clone(current.interventions) } : {}),
    }
    return store('Your current plan', current.opportunity.city, m, scenario, undefined, 'S0')
  }
  function stored(id: string) {
    const s = scenarios.get(id)
    if (!s) throw new Error(`unknown scenario "${id}"; simulate first`)
    return s
  }
  /** Scenario ids from a tool call, with the current life (S0) simulated first when one of them names it. */
  const ready = async (...ids: string[]) => {
    if (ids.includes('S0')) await currentScenario()
  }
  const outflow = (l: Life, cats: Category[]) => cats.reduce((s, c) => s - Math.min(0, l.ledger.totals[c] ?? 0), 0)
  function taxesOf(s: StoredScenario): ToolResults['simulate_scenario']['taxes'] {
    const t = s.life.metrics.taxes
    const state = stateOf[s.city]
    const exemptions: string[] = []
    if (!persona.status.resident && persona.status.ficaExempt)
      exemptions.push('No Social Security or Medicare: nonresident F-1/J-1 student (IRC §3121(b)(19))')
    if (!persona.status.resident && persona.status.treaty !== 'india')
      exemptions.push('No standard deduction for a nonresident alien (IRC §63(c)(6)(B))')
    if (!RATES.stateIncomeTax.value[state]) exemptions.push(`${catalogue.find((c) => c.id === s.city)?.state ?? state} levies no income tax on wages`)
    if (s.city === 'nyc') exemptions.push('Taxed as a New York City resident (an engine assumption for anyone living there)')
    return { federalCents: t.federal, stateCents: t.state, localCents: t.local, ficaCents: t.fica, exemptions }
  }
  function simulateView(s: StoredScenario): ToolResults['simulate_scenario'] {
    const l = s.life,
      m = l.metrics
    const tax = m.taxes.federal + m.taxes.fica + m.taxes.state + m.taxes.local + m.taxes.payroll
    const rent = outflow(l, ['rent']),
      deposit = outflow(l, ['deposit']),
      utilities = outflow(l, ['utilities', 'internet']),
      food = outflow(l, ['groceries', 'dining']),
      travel = outflow(l, ['transport', 'car', 'bike']),
      fun = outflow(l, ['fun', 'fitness'])
    const taxCats: Category[] = ['federal', 'fica', 'state-tax', 'local-tax', 'payroll']
    const other = l.ledger.outflow - outflow(l, taxCats) - rent - deposit - utilities - food - travel - fun
    const work = l.days.filter((d) => d.type !== 'off')
    const free = work.length
      ? work.reduce((sum, d) => sum + d.activities.filter((a) => a.kind === 'leisure' || a.kind === 'social' || a.kind === 'exercise').reduce((x, a) => x + a.end - a.start, 0), 0) / work.length
      : 0
    const events: { day: number; kind: string; detail: string }[] = []
    for (const d of l.days) for (const e of d.events) if (!events.some((x) => x.kind === e && x.day === d.index)) events.push({ day: d.index + 1, kind: e, detail: describeEvent(e) })
    return {
      scenarioId: s.id,
      label: s.label,
      city: s.city,
      listingId: l.scenario.home,
      mode: s.scenario.mobility.means as TravelMode,
      departMin: s.scenario.mobility.depart,
      days: l.days.length,
      ledger: {
        grossCents: m.income.gross,
        taxCents: tax,
        netIncomeCents: m.income.gross - tax,
        rentCents: rent,
        depositCents: deposit,
        utilitiesCents: utilities,
        foodCents: food,
        travelCents: travel,
        funCents: fun,
        otherCents: other,
        savingsCents: m.savings,
        worstBalanceCents: l.risk.lowest,
        negativeDays: l.risk.daysBelowZero,
      },
      taxes: taxesOf(s),
      commute: { avgMinutes: round1(m.commute.mean), p90Minutes: m.commute.p90, lateDays: m.commute.late },
      life: { outings: Math.round((m.wellbeing.socialPerWeek * l.days.length) / 7), freeHoursPerWorkday: round1(free / 60) },
      events: events.slice(0, 16),
    }
  }
  const describeEvent = (label: string) => {
    for (const k of Object.values(disruptionKinds)) if (k.label === label) return k.effect
    for (const k of Object.values(interventionKinds)) if (k.label === label) return k.effect
    return label
  }
  function summary(s: StoredScenario) {
    const v = simulateView(s)
    return {
      scenarioId: s.id,
      label: s.label,
      savingsCents: v.ledger.savingsCents,
      p90Minutes: v.commute.p90Minutes,
      lateDays: v.commute.lateDays,
      worstBalanceCents: v.ledger.worstBalanceCents,
      rentCents: v.ledger.rentCents,
      outings: v.life.outings,
    }
  }
  function defaultDepart(m: Metro, l: EngineListing, means: Means, o: Opportunity) {
    const f = m.router.field(workplace(m, o).node, means, { toward: true, at: o.shift - 60, nodes: [l.node] })[0]
    const lead = Number.isFinite(f) ? Math.ceil((f + 10) / 5) * 5 : 60
    return Math.max(360, Math.min(o.shift, o.shift - lead))
  }

  const handlers = {
    get_context: async (): Promise<ToolResults['get_context']> => {
      const credit = creditTerms(persona)
      const constraints = [
        persona.owns.car ? 'owns a car' : 'no car',
        persona.owns.bike ? 'owns a bike' : 'no bike',
        persona.credit.history === 'none'
          ? 'no US credit history'
          : `${persona.credit.history} credit history${persona.credit.score !== null ? `, score ${persona.credit.score}` : ''} (${credit.tier})`,
        `arrives with ${usd(persona.savings)} in cash`,
        ...persona.obligations.map((o) => `${o.label}: ${usd(o.amount)} a ${o.every}`),
      ]
      const status = `${persona.status.visa}${persona.status.authorisation ? ` (${persona.status.authorisation})` : ''}, ${persona.status.resident ? 'tax resident' : 'nonresident for tax'}, files ${persona.status.filing}`
      const cityRows = catalogue.filter((c) => offered.includes(c.id))
      const now = await currentScenario()
      return {
        persona: { id: persona.id, label: persona.label, status, household, constraints },
        opportunities: cityRows.flatMap((c) =>
          opportunitiesOf(c.id).map((o) => ({
            id: o.id,
            city: c.id,
            cityName: c.name,
            company: o.employer,
            role: o.title,
            startDate: o.start,
            days: o.duration ?? 90,
            hourlyCents: o.pay.kind === 'hourly' ? o.pay.rate : Math.round(o.pay.annual / (52 * o.hoursPerWeek)),
            hoursPerWeek: o.hoursPerWeek,
            office: { lon: o.office[0], lat: o.office[1] },
            ...(custom(o) ? { custom: true } : {}),
          })),
        ),
        cities: cityRows.map((c) => ({
          id: c.id,
          name: c.name,
          listings: loaded.get(c.id)?.listings.length ?? c.offer.homes.length + 300,
          transitLines: c.offer.lines.length,
        })),
        horizonDays: current?.days ?? current?.opportunity.duration ?? 90,
        ...(current
          ? {
              current: {
                scenarioId: now?.id ?? null,
                city: current.opportunity.city,
                opportunityId: current.opportunity.id,
                listingId: current.home ?? null,
                mode: (now?.scenario.mobility.means ?? current.mobility?.means ?? null) as TravelMode | null,
                departMin: now?.scenario.mobility.depart ?? current.mobility?.depart ?? null,
              },
            }
          : {}),
      }
    },

    search_listings: async (a: ToolArgs['search_listings']): Promise<ToolResults['search_listings']> => {
      const m = await metroOf(a.city)
      const cur = here(a.city)
      const mode = a.mode ?? cur?.mobility?.means ?? 'transit',
        at = a.departMin ?? cur?.mobility?.depart ?? 510
      const o = opportunityFor(a.city)
      const r = search(m.listings, m.router, {
        ...(a.maxRentCents !== undefined ? { maxRent: a.maxRentCents } : {}),
        ...(a.minRentCents !== undefined ? { minRent: a.minRentCents } : {}),
        ...(a.kinds?.length ? { kinds: [...new Set(a.kinds.flatMap((k) => KIND_IN[k]))] } : {}),
        ...(a.privateOnly ? { private: true } : {}),
        occupants,
        commute: { to: officeOf(m).node, means: mode, at, ...(a.maxCommuteMin !== undefined ? { maxMinutes: a.maxCommuteMin } : {}) },
        limit: m.listings.length,
      })
      const near = a.near ?? []
      const matched = r.matches.filter((x) => fits(x.listing) && near.every((k) => (nearbyOf(m, x.listing)[k] ?? 0) > 0))
      const sort = a.sort ?? 'score'
      matched.sort((x, y) =>
        sort === 'rent'
          ? x.listing.rent - y.listing.rent || x.listing.id.localeCompare(y.listing.id)
          : sort === 'commute'
            ? (x.commute ?? 0) - (y.commute ?? 0) || x.listing.id.localeCompare(y.listing.id)
            : y.score - x.score || x.listing.rent - y.listing.rent,
      )
      const returned = matched.slice(0, a.limit ?? 8)
      for (const x of returned)
        issue({
          kind: 'listing',
          id: x.listing.id,
          city: a.city as City,
          listing: clone(x.listing),
          home: x.listing.id,
          mobility: { means: mode, depart: at, rideHail: cur?.mobility?.rideHail ?? true },
          opportunity: o.id,
        })
      return {
        city: a.city,
        total: m.listings.length,
        matched: matched.length,
        returned: returned.length,
        listings: returned.map((x) => listingView(m, x.listing, x.commute ?? 0, mode, x.score, startMonth(o))),
      }
    },

    commute: async (a: ToolArgs['commute']): Promise<ToolResults['commute']> => {
      const m = await metroOf(a.city)
      const from = nodeOf(m, a.from),
        to = nodeOf(m, a.to ?? 'office')
      const at = a.departMin ?? here(a.city)?.mobility?.depart ?? 510
      const sky: Sky = a.weather ?? 'clear'
      const day = a.day ?? 1
      const toWork = a.to === undefined || a.to === 'office'
      const tripAt = (u: number, v: number, w: number): Trip => ({
        pace: { ...skyPace[sky], car: skyPace[sky].car * congestion(at, u) },
        slip: Math.floor(v * (sky === 'clear' || sky === 'heat' ? 3 : 6)),
        wait: Math.round((RATES.rideWait.value.min + w * (RATES.rideWait.value.max - RATES.rideWait.value.min)) * (sky === 'storm' ? RATES.rideWait.value.storm : 1)),
        surge: sky === 'rain' || sky === 'storm' || sky === 'snow' ? RATES.rideSurge.value[sky] : 1,
        parking: a.mode === 'car' && toWork ? m.offer.parking * 100 : 0,
        anchor: 'to',
      })
      const typical = m.router.journey(from.node, to.node, at, a.mode, tripAt(0.5, 0, 0.5))
      // The bad day: the 90th percentile over 40 matched draws of congestion, timetable slip and pickup wait.
      const runs = Array.from({ length: 40 }, (_, k) =>
        m.router.journey(from.node, to.node, at, a.mode, tripAt(draw(seed, 70, day, k), draw(seed, 71, day, k), draw(seed, 72, day, k))).minutes,
      ).sort((x, y) => x - y)
      const legs: ToolResults['commute']['legs'] = []
      let t = at
      for (const l of typical.legs) {
        if (l.start > t) legs.push({ mode: 'wait', minutes: l.start - t, meters: 0 })
        legs.push({ mode: l.via, minutes: l.end - l.start, meters: Math.round(l.path.meters), ...(l.via === 'rail' || l.via === 'bus' ? { line: l.label } : {}) })
        t = l.end
      }
      return {
        city: a.city,
        mode: a.mode,
        departMin: at,
        arriveMin: typical.end,
        minutes: typical.minutes,
        p90Minutes: quantile(runs, 0.9),
        costCents: typical.cost,
        meters: Math.round(typical.meters),
        transfers: Math.max(0, typical.legs.filter((l) => l.via === 'rail' || l.via === 'bus').length - 1),
        legs,
      }
    },

    isochrone: async (a: ToolArgs['isochrone']): Promise<ToolResults['isochrone']> => {
      const m = await metroOf(a.city)
      const o = nodeOf(m, a.origin)
      const iso = m.router.isochrone(o.node, a.mode, a.minutes, { at: a.departMin ?? 510 })
      const reached = new Set(iso.nodes)
      const pts = [...iso.nodes].map((n) => m.router.nodes[n])
      const hull = convexHull(pts.length ? pts : [o.point])
      let area = 0
      for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) area += hull[j][0] * hull[i][1] - hull[i][0] * hull[j][1]
      const toLonLat = (p: XY): [number, number] => {
        const c = m.offer.center
        return [Math.round((c[0] + p[0] / (111320 * Math.cos((c[1] * Math.PI) / 180))) * 1e5) / 1e5, Math.round((c[1] - p[1] / 111320) * 1e5) / 1e5]
      }
      const pois: Partial<Record<PoiKind, number>> = {}
      for (const k of POI_KINDS_ALL) {
        const n = (m.places.get(k as PlaceKind) ?? []).filter((p) => reached.has(p.node)).length
        if (n) pois[k] = n
      }
      return {
        city: a.city,
        mode: a.mode,
        minutes: a.minutes,
        areaKm2: round3(Math.abs(area) / 2 / 1e6),
        ring: hull.map(toLonLat),
        listingsInside: m.listings.filter((l) => reached.has(l.node)).length,
        poisInside: pois,
      }
    },

    simulate_scenario: async (a: ToolArgs['simulate_scenario']): Promise<ToolResults['simulate_scenario']> => {
      const m = await metroOf(a.city)
      const o = opportunityFor(a.city, a.opportunityId)
      const cur = here(a.city, o.id)
      const means: Means = a.mode ?? cur?.mobility?.means ?? 'transit'
      let l: EngineListing
      if (a.listingId) l = listingOf(m, a.listingId)
      else if (cur?.home) l = listingOf(m, cur.home)
      else {
        const best = search(m.listings, m.router, { occupants, commute: { to: workplace(m, o).node, means, at: 510 }, limit: m.listings.length }).matches.find((x) => fits(x.listing))
        if (!best) throw new Error('no listing fits this household')
        l = best.listing
      }
      const food = (persona.household.adults * RATES.groceries.value.adult + persona.household.children.filter((x) => x < 13).length * RATES.groceries.value.child) * RATES.foodIndex.value[m.offer.id]
      const groceries = a.foodCentsPerMonth !== undefined ? Math.max(0.4, Math.min(2, a.foodCentsPerMonth / food)) : 1
      const life = lifestyle()
      const keepDepart = cur?.mobility && means === cur.mobility.means && (!a.listingId || a.listingId === cur.home)
      const scenario: Scenario = {
        persona,
        opportunity: o,
        home: l.id,
        mobility: {
          means,
          depart: a.departMin ?? (keepDepart ? cur!.mobility!.depart : defaultDepart(m, l, means, o)),
          rideHail: cur?.mobility?.rideHail ?? true,
        },
        lifestyle: {
          ...life,
          budget: { ...life.budget, ...(groceries !== 1 ? { groceries } : {}) },
          ...(a.outingsPerWeek !== undefined ? { social: a.outingsPerWeek } : {}),
        },
        seed: a.seed ?? seed,
        days: a.days ?? cur?.days ?? o.duration ?? 90,
        // The person's own unexpected events stay in the world they are planning in; plan changes do not.
        ...(cur?.disruptions?.length ? { disruptions: clone(cur.disruptions) } : {}),
      }
      return simulateView(store(a.label ?? `${l.name.split(',').slice(0, 2).join(',')}, ${neighbourhood(m, l)}, by ${means}`, a.city as City, m, scenario))
    },

    compare_scenarios: async (a: ToolArgs['compare_scenarios']): Promise<ToolResults['compare_scenarios']> => {
      await ready(...a.scenarioIds)
      const rows = a.scenarioIds.map((id) => summary(stored(id)))
      const metrics = ['savingsCents', 'p90Minutes', 'lateDays', 'worstBalanceCents', 'rentCents', 'outings'] as const
      const deltas = rows.slice(1).flatMap((row) =>
        metrics.map((metric) => ({ metric, fromId: rows[0].scenarioId, toId: row.scenarioId, from: rows[0][metric], to: row[metric], delta: row[metric] - rows[0][metric] })),
      )
      const best = (f: (r: (typeof rows)[number]) => number) => rows.slice().sort((x, y) => f(y) - f(x))[0].scenarioId
      return {
        scenarios: rows,
        deltas,
        best: { savings: best((r) => r.savingsCents), commute: best((r) => -r.p90Minutes), risk: best((r) => r.worstBalanceCents) },
      }
    },

    run_ensemble: async (a: ToolArgs['run_ensemble']): Promise<ToolResults['run_ensemble']> => {
      await ready(a.scenarioId)
      const s = stored(a.scenarioId)
      const m = await metroOf(s.city)
      const runs = a.runs ?? 64
      const hazards = a.hazards ?? true
      const e = ensemble(m, s.scenario, runs, s.scenario.seed, { hazards })
      const savings = e.runs.map((r) => r.savings).sort((x, y) => x - y)
      const p90 = e.runs.map((r) => r.commuteP90).sort((x, y) => x - y)
      return {
        scenarioId: s.id,
        runs,
        savingsCents: {
          p10: quantile(savings, 0.1),
          p50: quantile(savings, 0.5),
          p90: quantile(savings, 0.9),
          mean: Math.round(savings.reduce((x, y) => x + y, 0) / runs),
          min: savings[0],
          max: savings[runs - 1],
        },
        p90CommuteMinutes: { p10: quantile(p90, 0.1), p50: quantile(p90, 0.5), p90: quantile(p90, 0.9) },
        probabilityNegative: round3(e.belowZero),
        probabilityBelowGoal: a.goalSavingsCents === undefined ? null : round3(savings.filter((v) => v < a.goalSavingsCents!).length / runs),
        hazards,
      }
    },

    optimize_plan: async (a: ToolArgs['optimize_plan']): Promise<ToolResults['optimize_plan']> => {
      const m = await metroOf(a.city)
      const o = opportunityFor(a.city)
      const cur = here(a.city)
      const keys = [...new Set(a.objectives.map((k) => OBJECTIVE_IN[k]))]
      if (keys.length < 2) keys.push(keys[0] === 'money' ? 'travel' : 'money')
      const c = a.constraints ?? {}
      const base: ExploreBase = {
        persona,
        opportunity: o,
        seed,
        days: cur?.days ?? o.duration ?? 90,
        lifestyle: lifestyle(),
        ...(cur?.disruptions?.length ? { disruptions: clone(cur.disruptions) } : {}),
        ...(cur?.home && cur.mobility ? { home: cur.home, mobility: cur.mobility } : {}),
      }
      const x = explore(m, base, {
        objectives: keys,
        constraints: {
          ...(c.maxRentCents !== undefined ? { maxRent: c.maxRentCents } : {}),
          ...(c.minSavingsCents !== undefined ? { minMoney: c.minSavingsCents } : {}),
          ...(c.maxP90CommuteMin !== undefined ? { maxCommute: c.maxP90CommuteMin } : {}),
          ...(c.privateOnly ? { home: { private: true } } : {}),
          ...(c.modes?.length ? { means: c.modes } : {}),
        },
        frontSize: Math.max(keys.length, a.limit ?? 6),
        ...options.explore,
      })
      const byId = new Map(x.candidates.map((k) => [k.id, k]))
      // Rank the shown front by the recommendation's weighted score; the recommended plan first.
      const lo = x.objectives.map((_, i) => Math.min(...x.frontAll.map((id) => byId.get(id)!.vector[i])))
      const hi = x.objectives.map((_, i) => Math.max(...x.frontAll.map((id) => byId.get(id)!.vector[i])))
      const score = (id: number) => byId.get(id)!.vector.reduce((s, v, i) => s + (hi[i] > lo[i] ? (v - lo[i]) / (hi[i] - lo[i]) : 1), 0)
      const order = x.front.slice().sort((p, q) => (p === x.recommended?.id ? -1 : q === x.recommended?.id ? 1 : score(q) - score(p) || p - q))
      const front = order.slice(0, a.limit ?? 6).map((id, i) => {
        const k = byId.get(id)!
        const l = m.byId.get(k.choice.home)!
        // The clock time sits inside the label: answers often write "label: …", and "8:25:" no longer reads as a time.
        const s = store(`${k.detail.listing.kindName}, ${l.sqm} m², by ${k.choice.means} leaving ${clock(k.choice.depart)}, ${neighbourhood(m, l)}`, a.city as City, m, scenarioOf(base, k.choice), undefined, undefined, clone(k.choice))
        return {
          scenarioId: s.id,
          label: s.label,
          listingId: k.choice.home,
          mode: k.choice.means as TravelMode,
          departMin: k.choice.depart,
          savingsCents: s.life.metrics.savings,
          p90Minutes: s.life.metrics.commute.p90,
          sqft: Math.round(k.detail.listing.sqm * 10.7639),
          outings: Math.round((s.life.metrics.wellbeing.socialPerWeek * s.life.days.length) / 7),
          probabilityNegative: round3(k.detail.belowZero ?? 0),
          rank: i + 1,
          moneyKeptCents: moneyOf(s.life),
        }
      })
      const rec = front.find((_, i) => order[i] === x.recommended?.id)
      return {
        evaluated: x.stats.evaluated,
        feasible: x.candidates.filter((k) => k.feasible).length,
        objectives: a.objectives,
        front,
        recommendedScenarioId: rec?.scenarioId ?? null,
        ...(x.recommended ? { reason: x.recommended.reason } : {}),
      }
    },

    inject_disruption: async (a: ToolArgs['inject_disruption']): Promise<ToolResults['inject_disruption']> => {
      await ready(a.scenarioId)
      const base = stored(a.scenarioId)
      const m = await metroOf(base.city)
      const horizon = base.life.days.length
      if (a.day > horizon) throw new Error(`day ${a.day} is after the end of the season (${horizon} days)`)
      const severity = a.severity ?? 0.5
      const kind = DISRUPTION_IN[a.kind]
      const scale = 0.5 + severity
      const o = base.scenario.opportunity
      const d: Disruption = { kind, day: a.day - 1 }
      if (a.durationDays !== undefined) d.days = a.durationDays
      if (kind === 'medical-bill') d.amount = Math.round(RATES.disruption.value.medical * scale)
      if (kind === 'repair-bill') d.amount = Math.round(RATES.disruption.value.repair * scale)
      if (kind === 'car-breakdown') d.amount = Math.round(RATES.disruption.value.carRepair * scale)
      if (kind === 'rent-increase') d.share = round3(0.05 + 0.25 * severity)
      if (kind === 'reduced-hours') d.hours = Math.max(1, Math.round(o.hoursPerWeek * (1 - 0.6 * severity)))
      const defaults: Partial<Record<EngineDisruption, number>> = {
        'transit-outage': 14,
        storm: 3,
        'heat-wave': 5,
        'delayed-start': 14,
        'roommate-leaves': 30,
        'bike-theft': 3,
        'car-breakdown': 5,
        'paperwork-delay': 21,
      }
      const durationDays = a.durationDays ?? defaults[kind] ?? (kind === 'reduced-hours' || kind === 'rent-increase' || kind === 'job-loss' ? horizon - a.day + 1 : 1)
      const scenario: Scenario = { ...base.scenario, disruptions: [...(base.scenario.disruptions ?? []), d] }
      const s = store(`${base.label} + ${a.kind} on day ${a.day}`, base.city, m, scenario, base.id)
      const b = base.life,
        x = s.life
      return {
        scenarioId: s.id,
        baseScenarioId: base.id,
        disruption: {
          kind: a.kind,
          day: a.day,
          durationDays,
          severity,
          description:
            disruptionKinds[kind].effect +
            (d.amount ? ` Amount ${usd(d.amount)}.` : '') +
            (d.share ? ` Rent +${Math.round(d.share * 100)} %.` : '') +
            (d.hours ? ` ${d.hours} hours a week.` : ''),
        },
        impact: {
          savingsDeltaCents: x.metrics.savings - b.metrics.savings,
          savingsCents: x.metrics.savings,
          worstBalanceCents: x.risk.lowest,
          negativeDays: x.risk.daysBelowZero,
          lateDaysDelta: x.metrics.commute.late - b.metrics.commute.late,
          p90DeltaMinutes: x.metrics.commute.p90 - b.metrics.commute.p90,
          extraCostCents: x.ledger.outflow - b.ledger.outflow,
        },
      }
    },

    propose_recovery: async (a: ToolArgs['propose_recovery']): Promise<ToolResults['propose_recovery']> => {
      await ready(a.scenarioId)
      const s = stored(a.scenarioId)
      if (!s.scenario.disruptions?.length) throw new Error(`scenario "${a.scenarioId}" has no disruption; call inject_disruption first`)
      const m = await metroOf(s.city)
      const avoid = (a.avoid ?? []).map((k) => (Object.entries(INTERVENTION_OUT).find(([, v]) => v === k)?.[0] ?? k) as EngineIntervention)
      const r = recover(m, s.scenario, {
        maxPlans: a.maxPlans ?? 3,
        ...(a.budgetCents !== undefined ? { budget: a.budgetCents } : {}),
        ...(avoid.length ? { avoid } : {}),
      })
      const plans = r.plans.map((p) => {
        const ps = store(`${s.label} + ${p.steps.map((x) => x.kind).join(' + ')}`, s.city, m, { ...s.scenario, interventions: [...(s.scenario.interventions ?? []), ...p.interventions] }, s.id)
        const planId = `R${nextPlan++}`
        issue({ kind: 'recovery', id: planId, city: s.city, scenarioId: ps.id, from: s.id, interventions: clone(p.interventions), scenario: clone(ps.scenario) })
        return {
          planId,
          scenarioId: ps.id,
          title: fit(p.steps.map((x) => x.detail).join('; '), 150),
          interventions: p.steps.map((x) => ({ kind: INTERVENTION_OUT[x.kind], day: x.day + 1, detail: x.detail, costCents: x.cost })),
          savingsCents: ps.life.metrics.savings,
          recoveredCents: ps.life.metrics.savings - s.life.metrics.savings,
          worstBalanceCents: ps.life.risk.lowest,
          p90Minutes: ps.life.metrics.commute.p90,
          lateDays: ps.life.metrics.commute.late,
          // Restores every goal and never overdraws (the tool's meaning of feasible).
          feasible: p.restores && ps.life.risk.daysBelowZero === 0,
          reason: p.reason,
          robustness: p.robustness.restored,
        }
      })
      return {
        scenarioId: s.id,
        searched: r.searched,
        plans,
        recommendedPlanId: plans[0]?.planId ?? null,
        fullRecovery: r.fullRecovery,
        message: r.message,
      }
    },

    explain_ledger: async (a: ToolArgs['explain_ledger']): Promise<ToolResults['explain_ledger']> => {
      await ready(a.scenarioId)
      const s = stored(a.scenarioId)
      const horizon = s.life.days.length
      const fromDay = a.month ? (a.month - 1) * 30 + 1 : 1
      const toDay = a.month ? Math.min(horizon, a.month * 30) : horizon
      if (fromDay > horizon) throw new Error(`month ${a.month} is after the end of the season`)
      const groups = new Map<string, { category: LedgerCategory; label: string; amountCents: number; count: number; rule: string }>()
      for (const e of s.life.ledger.entries) {
        const day = e.day + 1
        const category = LEDGER[e.cat]
        if (day < fromDay || day > toDay || (a.category && category !== a.category)) continue
        const label = e.cat === 'wages' ? 'Paycheck' : e.memo.split(' · ')[0]
        const key = `${category}|${label}`
        const g = groups.get(key) ?? { category, label, amountCents: 0, count: 0, rule: RULE[e.cat] ?? '' }
        g.amountCents += e.amount
        g.count++
        groups.set(key, g)
      }
      const lines = [...groups.values()].sort((x, y) => Math.abs(y.amountCents) - Math.abs(x.amountCents) || x.label.localeCompare(y.label))
      const inflow = lines.filter((l) => l.amountCents > 0).reduce((x, l) => x + l.amountCents, 0)
      const outflowCents = -lines.filter((l) => l.amountCents < 0).reduce((x, l) => x + l.amountCents, 0)
      return { scenarioId: s.id, period: { fromDay, toDay }, lines, totals: { inflowCents: inflow, outflowCents, netCents: inflow - outflowCents }, taxes: taxesOf(s) }
    },
  }

  const box = bindToolbox({ id: 'engine', label: 'Simulation engine (REACH)', synthetic: false }, handlers)
  return Object.assign(box, {
    scenarios,
    resolve: (id: string) => {
      const a = issued.get(id)
      return a ? clone(a) : null
    },
    applicable: () => [...issued.values()].map(clone),
  })
}

/** Convex hull (monotone chain) of local points, counter-clockwise. */
function convexHull(points: XY[]): XY[] {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: XY[] = [],
    upper: XY[] = []
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}
