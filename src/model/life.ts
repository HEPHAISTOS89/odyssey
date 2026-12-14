import {
  annualTax,
  Book,
  RATES,
  stateOf,
  TAX_YEAR,
  withhold,
  type Category,
  type Entry,
  type Ledger,
  type TaxProfile,
} from './finance'
import { CH, draw, normal } from './draw'
import { congestion, skyPace, type Itinerary, type Means, type Sky, type Trip } from './route'
import { position } from './sim'
import type { Listing } from './housing'
import { workplace, type Climate, type Metro, type Place } from './metro'
import { defaultLifestyle, type Lifestyle, type Mobility, type Opportunity, type Persona } from './people'
import { hazards, type Hazard } from './hazards'
import { creditTerms, DEPOSITS } from './rules'

/** Disruptions and interventions are data: any kind, any day (0-based run day), applied deterministically in
 * (day, list order). `days` bounds a window; amounts are cents; `share` is a fraction. */
export type DisruptionKind =
  | 'transit-outage'
  | 'storm'
  | 'heat-wave'
  | 'repair-bill'
  | 'medical-bill'
  | 'rent-increase'
  | 'delayed-start'
  | 'reduced-hours'
  | 'job-loss'
  | 'roommate-leaves'
  | 'bike-theft'
  | 'car-breakdown'
  | 'paperwork-delay'
export interface Disruption {
  kind: DisruptionKind
  day: number
  days?: number
  amount?: number
  share?: number
  hours?: number
  lines?: string[]
  /** Drawn by the hazard model (./hazards), not chosen: no "no effect" warning when it does not apply. */
  sampled?: boolean
}
export const disruptionKinds: Record<DisruptionKind, { label: string; params: string; effect: string }> = {
  'transit-outage': {
    label: 'Transit outage',
    params: 'days = 14, lines? (all when absent)',
    effect: 'Rides on the named lines (or all) are removed; trips walk or fall back to ride-hail.',
  },
  storm: {
    label: 'Storm period',
    params: 'days = 3',
    effect:
      'Weather is a storm: slower walking, cycling and driving; cyclists switch to transit; ride-hail surges.',
  },
  'heat-wave': {
    label: 'Heat wave',
    params: 'days = 5',
    effect: 'Dry days are heat days: slower walking and cycling, no outdoor exercise.',
  },
  'repair-bill': { label: 'Repair bill', params: 'amount = $650', effect: 'One-off cost on the day.' },
  'medical-bill': { label: 'Medical bill', params: 'amount = $1,200', effect: 'One-off cost on the day.' },
  'rent-increase': {
    label: 'Rent increase',
    params: 'share (fraction) or amount (cents per month)',
    effect: 'Applies from the next rent due date.',
  },
  'delayed-start': {
    label: 'Delayed start date',
    params: 'days = 14',
    effect: 'Employment starts and ends later; no pay until it starts.',
  },
  'reduced-hours': {
    label: 'Reduced hours',
    params: 'hours per week, days? (permanent when absent)',
    effect: 'Shorter shifts; hourly pay falls, salaried pay is pro-rated.',
  },
  'job-loss': {
    label: 'Job loss',
    params: '',
    effect: 'Employment ends; earned pay arrives on the next payday.',
  },
  'roommate-leaves': {
    label: 'Roommate leaves',
    params: 'days = 30 until replaced',
    effect: 'Shared homes only: the renter covers the missing share of rent and utilities.',
  },
  'bike-theft': {
    label: 'Bike theft',
    params: 'amount = $450, days = 3 until replaced',
    effect: 'No bike until replaced (transit instead); replacement cost when replaced.',
  },
  'car-breakdown': {
    label: 'Car breakdown',
    params: 'amount = $900, days = 5',
    effect: 'Repair cost on the day; no car for the window (ride-hail or transit).',
  },
  'paperwork-delay': {
    label: 'Work authorisation delay',
    params: 'days = 21',
    effect: 'F-1/J-1: cannot work or be paid during the window.',
  },
}
export type InterventionKind =
  | 'change-mode'
  | 'move-home'
  | 'cut-budget'
  | 'side-income'
  | 'shift-departure'
  | 'work-from-home'
  | 'buy-bike'
  | 'emergency-loan'
  | 'defer-obligations'
export interface Intervention {
  kind: InterventionKind
  day: number
  days?: number
  means?: Means
  listing?: string
  category?: 'groceries' | 'dining' | 'fun' | 'fitness'
  share?: number
  amount?: number
  hours?: number
  minutes?: number
  count?: number
  months?: number
  apr?: number
  rideHail?: boolean
}
export const interventionKinds: Record<InterventionKind, { label: string; params: string; effect: string }> =
  {
    'change-mode': {
      label: 'Change travel mode',
      params: 'means, rideHail?',
      effect: 'From the day; buys a bike or rents a car if needed.',
    },
    'move-home': {
      label: 'Move home',
      params: 'listing id, amount = $600 moving cost',
      effect:
        'Lease-break fee if early, old deposit returned after the state deadline less wear, new deposit and prorated rent.',
    },
    'cut-budget': {
      label: 'Cut a budget category',
      params: 'category, share',
      effect:
        'Scales spending; dining or fun cuts of ≥ 50 % halve social evenings, a fitness cut of ≥ 50 % cancels the gym (exercise moves to a park). Groceries floor at 60 %.',
    },
    'side-income': {
      label: 'Add side income',
      params: 'amount per week (cents), hours per week',
      effect:
        'Paid Fridays; hours replace evening leisure. Flags F-1 status (off-campus work is generally not permitted).',
    },
    'shift-departure': {
      label: 'Shift departure',
      params: 'minutes (signed)',
      effect: 'Leaves for work earlier or later from the day.',
    },
    'work-from-home': {
      label: 'Work from home',
      params: 'count days per week',
      effect: 'Remote days have no commute.',
    },
    'buy-bike': { label: 'Buy a bike', params: 'amount = $400', effect: 'Owns a bike from the day.' },
    'emergency-loan': {
      label: 'Emergency loan',
      params: 'amount, months = 6, apr = 0.24',
      effect: 'Cash on the day; level monthly repayments from 30 days later.',
    },
    'defer-obligations': {
      label: 'Defer obligations',
      params: 'days = 30',
      effect: 'Remittances and loans in the window are paid together when it ends.',
    },
  }

export interface Scenario {
  persona: Persona
  opportunity: Opportunity
  /** Listing id (Metro.byId) or a Listing. */
  home: string | Listing
  mobility: Mobility
  lifestyle?: Lifestyle
  disruptions?: Disruption[]
  interventions?: Intervention[]
  seed: number
  /** Horizon in days (default 90). */
  days?: number
  /** ISO date of day 0, arrival and move-in (default: the opportunity's start). */
  start?: string
}
export type ActivityKind =
  | 'sleep'
  | 'personal'
  | 'meal'
  | 'travel'
  | 'work'
  | 'errand'
  | 'exercise'
  | 'social'
  | 'care'
  | 'leisure'
  | 'side-work'
export const activityKinds: ActivityKind[] = [
  'sleep',
  'personal',
  'meal',
  'travel',
  'work',
  'errand',
  'exercise',
  'social',
  'care',
  'leisure',
  'side-work',
]
export interface Activity {
  kind: ActivityKind
  start: number
  end: number
  label: string
  /** Where it happens; for travel the destination. */
  place: Place
  from?: Place
  journey?: Itinerary
  /** Minutes of the activity spent outdoors; `nature` marks park or green time. */
  outdoors: number
  nature: boolean
  company: 'alone' | 'household' | 'friends' | 'colleagues' | 'public'
}
export interface Weather {
  sky: Sky
  /** Daily high, °C. */
  high: number
}
export interface LifeDay {
  index: number
  date: string
  /** 0 Monday … 6 Sunday. */
  weekday: number
  weather: Weather
  type: 'office' | 'remote' | 'off'
  employment: 'before' | 'employed' | 'ended' | 'lost' | 'blocked'
  holiday: string | null
  home: string
  means: Means
  activities: Activity[]
  journeys: Itinerary[]
  /** This day's ledger entries. */
  cash: Entry[]
  /** Cash at the end of the day, cents. */
  balance: number
  events: string[]
}
export interface Wellbeing {
  /** Mean nightly sleep (h) and share of nights ≥ 7 h (AASM/CDC adult recommendation). */
  sleepHours: number
  restedNights: number
  /** Mean discretionary minutes per day: leisure + social + exercise. */
  freeMinutes: number
  /** Mean minutes outdoors per day (walking, cycling, waiting, parks, outdoor exercise). */
  outdoorMinutes: number
  /** Share of whole weeks with ≥ 120 min in parks or green space (White et al., Sci. Rep. 2019). */
  natureWeeks: number
  /** In-person social occasions with friends per week. */
  socialPerWeek: number
  /** Mean of four 0–1 scores: restedNights, min(1, freeMinutes/180), natureWeeks, min(1, socialPerWeek/2). */
  index: number
}
export interface Metrics {
  income: { gross: number; net: number; stipend: number; side: number; retirement: number; unpaid: number }
  taxes: {
    federal: number
    fica: number
    state: number
    local: number
    payroll: number
    withheld: number
    /** Year-end estimate for this job's earnings: marginal liability and expected refund (+) or balance due (−). */
    liability: number
    refund: number
  }
  spending: Partial<Record<Category, number>>
  savings: number
  /** Loan repayments scheduled after the horizon plus deferred obligations not yet paid, cents (a liability). */
  owed: number
  commute: {
    trips: number
    mean: number
    p90: number
    late: number
    officeDays: number
    rideHail: number
    meters: number
  }
  timeUse: Record<ActivityKind, number>
  wellbeing: Wellbeing
}
export interface Risk {
  lowest: number
  lowestDay: number
  daysBelowZero: number
  /** Days the closing cash would cover at the run's mean daily outflow. */
  runway: number
  shortfall: number
  deposits: number
}
export interface Life {
  /** Where the person works: the scenario office, or a custom opportunity's own office snapped to the streets. */
  work: Place
  scenario: {
    persona: string
    opportunity: string
    home: string
    means: Means
    seed: number
    days: number
    start: string
  }
  days: LifeDay[]
  ledger: Ledger
  metrics: Metrics
  risk: Risk
  warnings: string[]
}

interface Day0 {
  iso: string
  weekday: number
  month: number
  dom: number
  monthDays: number
  year: number
}
function calendar(start: string, days: number): Day0[] {
  const [y, m, d] = start.split('-').map(Number)
  const t0 = Date.UTC(y, m - 1, d)
  return Array.from({ length: days + 1 }, (_, i) => {
    const t = new Date(t0 + i * 864e5),
      year = t.getUTCFullYear(),
      month = t.getUTCMonth()
    return {
      iso: t.toISOString().slice(0, 10),
      weekday: (t.getUTCDay() + 6) % 7,
      month,
      dom: t.getUTCDate(),
      monthDays: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
      year,
    }
  })
}
/** Observed holidays of RATES.holidays (Saturday holidays observed Friday, Sunday holidays Monday). */
export function holiday(c: {
  month: number
  dom: number
  weekday: number
  monthDays: number
}): string | null {
  const { month: m, dom, weekday: w, monthDays } = c
  if (m === 4 && w === 0 && dom + 7 > monthDays) return 'Memorial Day'
  if (m === 8 && w === 0 && dom <= 7) return 'Labor Day'
  if (m === 10 && w === 3 && dom > 21 && dom <= 28) return 'Thanksgiving'
  const fixed: [number, number, string][] = [
    [0, 1, 'New Year’s Day'],
    [6, 4, 'Independence Day'],
    [11, 25, 'Christmas Day'],
  ]
  for (const [fm, fd, name] of fixed) {
    if (m !== fm) continue
    if (dom === fd && w < 5) return name
    if (dom === fd - 1 && w === 4) return name + ' (observed)'
    if (dom === fd + 1 && w === 0) return name + ' (observed)'
  }
  // A Saturday 1 January is observed on Friday 31 December of the year before.
  if (m === 11 && dom === 31 && w === 4) return 'New Year’s Day (observed)'
  return null
}
/** Daily weather from the city climatology: a wet/dry Markov chain (lag-1 persistence), storms and snow as
 * shares of wet days, heat when a dry day's high (monthly mean + 3 °C noise) makes a logistic draw around 33 °C.
 * Depends only on (climate, seed, dates): every plan with the same seed sees the same weather. */
export function weather(climate: Climate, seed: number, start: string, days: number): Weather[] {
  const cal = calendar(start, days)
  let wet = draw(seed, CH.weather, -1) < climate.wet[cal[0].month]
  const out: Weather[] = []
  for (let d = 0; d < days; d++) {
    const m = cal[d].month,
      p = climate.wet[m]
    wet = draw(seed, CH.weather, d) < p + climate.persistence * ((wet ? 1 : 0) - p)
    const high = Math.round((climate.high[m] + 3 * normal(seed, CH.heat, d)) * 10) / 10
    let sky: Sky = 'clear'
    if (wet)
      sky =
        draw(seed, CH.weather, d, 1) < climate.storm[m]
          ? 'storm'
          : high < 5 && draw(seed, CH.weather, d, 2) < (5 - high) / 6
            ? 'snow'
            : 'rain'
    else if (draw(seed, CH.heat, d, 1) < 1 / (1 + Math.exp(-(high - 33) / 1.5))) sky = 'heat'
    out.push({ sky, high })
  }
  return out
}

interface Places {
  home: Place
  work: Place
  grocery: Place
  gym: Place
  park: Place
  venue: Place
  school: Place
  library: Place
  cafe: Place
  clinic: Place
}
const socialOrder = [4, 5, 2, 3, 1, 6, 0],
  exerciseOrder = [0, 3, 5, 1, 4, 2, 6],
  remoteOrder = [4, 0, 2, 3, 1],
  lunchOrder = [0, 2, 4, 1, 3]
/** Trip purpose codes key the matched delay and congestion draws, so a trip's draw does not depend on how many
 * other trips the plan makes that day. */
const PURPOSE: Record<string, number> = {
  work: 0,
  home: 1,
  school: 2,
  grocery: 3,
  gym: 4,
  park: 5,
  venue: 6,
  library: 7,
  cafe: 8,
  clinic: 9,
}
const DAY = 1440

const isoDay = (x: unknown) => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false
  const [y, m, d] = x.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === x
}
/** A named error for a scenario that cannot be simulated honestly, instead of NaN in the ledger or a TypeError deep
 * inside: every number finite, a horizon of whole days ≥ 1, real YYYY-MM-DD dates, whole-cent opening cash. */
export function checkScenario(s: Scenario) {
  const bad: string[] = []
  const walk = (v: unknown, path: string, depth: number) => {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) bad.push(path)
    } else if (depth < 8 && Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1))
    else if (depth < 8 && v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`, depth + 1)
  }
  const { home: _home, ...rest } = s
  walk(rest, 'scenario', 0)
  if (bad.length) throw Error(`Scenario numbers must be finite: ${bad.slice(0, 3).join(', ')}.`)
  const days = s.days ?? 90
  if (!Number.isInteger(days) || days < 1) throw Error(`Scenario days must be a whole number, at least 1 (got ${days}).`)
  for (const [name, d] of [
    ['start', s.start ?? s.opportunity.start],
    ['opportunity.start', s.opportunity.start],
  ] as const)
    if (!isoDay(d)) throw Error(`Scenario ${name} must be a real date as YYYY-MM-DD (got ${JSON.stringify(d)}).`)
  if (!Number.isSafeInteger(s.persona.savings)) throw Error('Scenario persona.savings must be whole cents.')
}

/** Simulate one scenario for `days` days (default 90). Pure and deterministic in (metro, scenario). */
export function live(metro: Metro, s: Scenario): Life {
  checkScenario(s)
  const horizon = s.days ?? 90,
    seed = s.seed,
    persona = s.persona,
    opp = s.opportunity,
    life = { ...defaultLifestyle, ...s.lifestyle }
  const start = s.start ?? opp.start,
    cal = calendar(start, horizon),
    router = metro.router,
    city = metro.offer.id
  const warnings: string[] = []
  const resolve = (h: string | Listing) => {
    const l = typeof h === 'string' ? metro.byId.get(h) : h
    if (!l) throw Error('Unknown listing ' + h)
    return l
  }
  const sky0 = weather(metro.climate, seed, start, horizon)
  type Ev = Omit<Disruption, 'kind'> &
    Omit<Intervention, 'kind'> & { kind: DisruptionKind | InterventionKind; src: 'd' | 'i'; order: number }
  const events: Ev[] = [
    ...(s.disruptions ?? []).map((e, i): Ev => ({ ...e, src: 'd', order: i })),
    ...(s.interventions ?? []).map((e, i): Ev => ({ ...e, src: 'i', order: 1000 + i })),
  ].sort((a, b) => a.day - b.day || a.order - b.order)
  const within = (e: Ev, d: number, dflt: number) => d >= e.day && d < e.day + (e.days ?? dflt)
  const dayOf = (iso: string) =>
    Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 864e5)

  // Mutable state, changed only by events on or before the current day.
  let home = resolve(s.home),
    moveIn = 0,
    means = s.mobility.means,
    depart = clamp(s.mobility.depart, 300, 720),
    rideHail = s.mobility.rideHail,
    remote = opp.remoteDays,
    exerciseAt = life.exerciseAt,
    ownsBike = persona.owns.bike,
    ownsCar = persona.owns.car,
    lost = false,
    rentFactor = 1,
    rentAdd = 0,
    side = { weekly: 0, hours: 0 },
    hours = opp.hoursPerWeek
  const budget = { groceries: 1, dining: 1, fun: 1, fitness: 1, ...life.budget }
  const habits = {
    ...persona.habits,
    wake: clamp(persona.habits.wake, 300, 720),
    sleep: clamp(persona.habits.sleep, 300, 660),
  }
  const shift = clamp(opp.shift, 360, 720)
  let social = life.social ?? habits.social,
    exercise = life.exercise ?? habits.exercise
  const groceryEvery = Math.max(1, life.groceryEvery ?? habits.groceryEvery)
  const anchorDay = dayOf(opp.start)
  let workStart = anchorDay,
    workEnd = opp.duration === null ? Infinity : anchorDay + opp.duration
  const firstSat = (((5 - cal[0].weekday) % 7) + 7) % 7

  const book = new Book(persona.savings)
  const state = stateOfCity(city)
  const profile: TaxProfile = {
    resident: persona.status.resident,
    filing: persona.status.filing,
    ficaExempt: persona.status.ficaExempt,
    treaty: persona.status.treaty,
    state,
    nyc: city === 'nyc',
  }
  if (!persona.status.resident && persona.status.filing === 'joint')
    warnings.push(
      'Nonresident aliens cannot file jointly: married-filing-separately federal brackets and single state schedules are used.',
    )
  const work = workplace(metro, opp)
  if (work.snapped > 300)
    warnings.push(`The workplace is ${Math.round(work.snapped)} m from the nearest street of the city model; it was moved there.`)
  const placesCache = new Map<string, Places>()
  const placesFor = (l: Listing): Places => {
    let p = placesCache.get(l.id)
    if (p) return p
    const h: Place = { id: l.id, kind: 'home', name: l.name, point: l.point, node: l.node, source: 'listing' }
    const near = (k: Parameters<Metro['near']>[0], from = l.point) => metro.near(k, from) ?? h
    p = {
      home: h,
      work,
      grocery: near('grocery'),
      gym: near('gym'),
      park: near('park'),
      venue: metro.venues[life.venue] ?? metro.venues[0] ?? h,
      school: near('school'),
      library: near('library'),
      cafe: near('cafe'),
      clinic: near('clinic'),
    }
    placesCache.set(l.id, p)
    return p
  }
  const usesBike = (m: Means) => m === 'bike' || m === 'bike+transit'
  // Driving without owning a car rents one in 30-day blocks from the first day it is chosen.
  let rentalNext = Infinity
  const buyFor = (d: number, m: Means) => {
    if (usesBike(m) && !ownsBike) {
      book.post(d, 'bike', -RATES.bike.value.purchase, 'Used bike and lock')
      ownsBike = true
    }
    if (m === 'car' && !ownsCar && rentalNext === Infinity) rentalNext = d
  }
  buyFor(0, means)
  const weekFood = Math.round(
    ((persona.household.adults * RATES.groceries.value.adult +
      persona.household.children.length * RATES.groceries.value.child) *
      RATES.foodIndex.value[city] *
      12) /
      52,
  )
  const depositFor = (l: Listing) => depositOf(persona, l, city)
  const moveInto = (d: number, l: Listing, cost: number) => {
    const c = cal[d],
      deposit = depositFor(l)
    book.post(d, 'deposit', -deposit, 'Security deposit · ' + l.name)
    book.deposits += deposit
    book.post(
      d,
      'rent',
      -Math.round((rentOf(l, d) * (c.monthDays - c.dom + 1)) / c.monthDays),
      'Rent, rest of the month',
    )
    const terms = creditTerms(persona)
    book.post(
      d,
      'fees',
      -applicationFeeOf(l, city) * terms.applications,
      terms.applications > 1
        ? `Application and screening fees (${terms.applications} applications, ${terms.tier} credit)`
        : 'Application and screening fee',
    )
    if (terms.guarantor && depositCapOf(city) !== null)
      book.post(
        d,
        'fees',
        -Math.round(l.rent * RATES.guarantorFee.value),
        terms.tier === 'none' ? 'Guarantor service (no US credit history)' : `Guarantor service (${terms.tier} credit)`,
      )
    if (!l.utilities) book.post(d, 'fees', -RATES.utilityHookup.value, 'Utility connection')
    if (cost) book.post(d, 'move', -cost, d === 0 ? 'Household setup' : 'Movers and setup')
  }
  const rentOf = (l: Listing, d: number) => {
    const roommate =
      l.shared > 0 && events.some((e) => e.kind === 'roommate-leaves' && e.day >= moveIn && within(e, d, 30))
    // A rent cut can take rent to zero, never below: the renter is not paid to live there.
    return Math.max(0, Math.round((l.rent * rentFactor + rentAdd) * (roommate ? (l.shared + 1) / l.shared : 1)))
  }
  let occupied = 0
  const utilityBill = (d: number, l: Listing, month: number, monthDays: number) => {
    if (l.utilities || occupied === 0) return
    const people = l.shared + 1,
      size = l.kind === 'room' ? l.sqm * people : l.sqm
    const monthly = RATES.utilities.value[city] * (size / 55) ** 0.6 * RATES.utilitySeason.value[city][month]
    book.post(
      d,
      'utilities',
      -Math.round(((monthly / people) * occupied) / monthDays),
      'Utilities · ' + l.name,
    )
    occupied = 0
  }
  moveInto(0, home, setupOf(opp, home))

  // Payroll.
  const perYear = RATES.payFrequency.value[opp.frequency]
  const periodEnd = (d: number) => {
    const c = cal[Math.max(0, Math.min(horizon, d))]
    if (opp.frequency === 'weekly' || opp.frequency === 'biweekly') {
      const len = opp.frequency === 'weekly' ? 7 : 14
      return anchorDay + len * Math.floor((d - anchorDay) / len) + len - 1
    }
    if (opp.frequency === 'semimonthly' && c.dom <= 15) return d + 15 - c.dom
    return d + c.monthDays - c.dom
  }
  const pending: { end: number; gross: number }[] = []
  let ytd = { gross: 0, fica: 0, year: cal[0].year },
    stipendPaid = false
  const taxTotals = { federal: 0, fica: 0, state: 0, local: 0, payroll: 0 }
  let grossTotal = 0,
    retirement = 0,
    stipend = 0,
    sideTotal = 0
  // Wages and side earnings by calendar year: each tax year gets its own year-end estimate.
  const yearGross = new Map<number, number>(),
    yearSide = new Map<number, number>()
  const addTo = (m: Map<number, number>, y: number, x: number) => m.set(y, (m.get(y) ?? 0) + x)
  const payday = (d: number) => {
    for (let k = 0; k < pending.length; k++) {
      const p = pending[k]
      if (p.end + RATES.payLag.value !== d) continue
      pending.splice(k--, 1)
      let gross = p.gross
      if (!stipendPaid && opp.stipend > 0) {
        gross += opp.stipend
        stipend = opp.stipend
        stipendPaid = true
      }
      if (gross <= 0) continue
      if (cal[d].year !== ytd.year) ytd = { gross: 0, fica: 0, year: cal[d].year }
      const health = Math.round((opp.benefits.health * 12) / perYear),
        saved = Math.round(gross * opp.benefits.retirement)
      const w = withhold(gross, perYear, ytd, profile, { health, retirement: saved })
      ytd.gross += gross
      ytd.fica += profile.ficaExempt && !profile.resident ? 0 : gross - health
      book.post(
        d,
        'wages',
        gross,
        'Paycheck, gross' + (stipend && gross > p.gross ? ' incl. relocation stipend' : ''),
      )
      book.post(d, 'federal', -w.federal, 'Federal income tax withheld')
      book.post(d, 'fica', -(w.socialSecurity + w.medicare), 'Social Security and Medicare')
      book.post(d, 'state-tax', -w.state, 'State income tax withheld')
      book.post(d, 'local-tax', -w.local, 'City income tax withheld')
      book.post(d, 'payroll', -w.payroll, 'State payroll programmes')
      book.post(d, 'benefits', -(health + saved), 'Health premium and 401(k)')
      taxTotals.federal += w.federal
      taxTotals.fica += w.socialSecurity + w.medicare
      taxTotals.state += w.state
      taxTotals.local += w.local
      taxTotals.payroll += w.payroll
      grossTotal += gross
      retirement += saved
      addTo(yearGross, cal[d].year, gross)
    }
  }
  const accrue = (d: number, gross: number) => {
    const end = periodEnd(d)
    const p = pending.find((q) => q.end === end)
    if (p) p.gross += gross
    else pending.push({ end, gross })
  }

  // Obligations and loans.
  let deferred = 0
  const loans: { day: number; amount: number; held?: number; label: string }[] = []
  let paidRides: number[] = []
  let subsidyLeft = 0

  const days: LifeDay[] = []
  let balanceLow = Infinity,
    lowDay = 0,
    below = 0
  const commutes: number[] = []
  let late = 0,
    officeDays = 0,
    rideHailTrips = 0,
    meters = 0,
    unpaid = 0
  const timeUse = Object.fromEntries(activityKinds.map((k) => [k, 0])) as Record<ActivityKind, number>
  const morningSleep: number[] = [],
    eveningSleep: number[] = [],
    free: number[] = [],
    outdoors: number[] = [],
    nature: number[] = []
  let socialCount = 0

  for (let d = 0; d < horizon; d++) {
    const c = cal[d],
      next = cal[d + 1]
    const labels: string[] = []
    const startEntries = d === 0 ? 0 : book.entries.length
    // 1. Events starting today.
    for (const e of events) {
      if (e.day !== d) continue
      const label =
        e.src === 'd'
          ? disruptionKinds[e.kind as DisruptionKind].label
          : interventionKinds[e.kind as InterventionKind].label
      labels.push(label)
      switch (e.kind) {
        case 'repair-bill':
          book.post(d, 'repairs', -(e.amount ?? RATES.disruption.value.repair), 'Repair bill')
          break
        case 'medical-bill':
          book.post(d, 'medical', -(e.amount ?? RATES.disruption.value.medical), 'Medical bill')
          break
        case 'rent-increase':
          if (e.share) rentFactor *= 1 + e.share
          if (e.amount) rentAdd += e.amount
          break
        case 'delayed-start':
          if (d <= workStart) {
            workStart += e.days ?? 14
            workEnd += e.days ?? 14
          } else if (!e.sampled) warnings.push(`Day ${d}: delayed-start after the job started has no effect.`)
          break
        case 'job-loss':
          lost = true
          workEnd = Math.min(workEnd, d)
          break
        case 'roommate-leaves':
          if (home.shared === 0 && !e.sampled)
            warnings.push(`Day ${d}: roommate-leaves has no effect in a home without housemates.`)
          break
        case 'bike-theft':
          if (!ownsBike && !e.sampled) warnings.push(`Day ${d}: bike-theft has no effect without a bike.`)
          break
        case 'car-breakdown':
          if (ownsCar) book.post(d, 'car', -(e.amount ?? RATES.disruption.value.carRepair), 'Car repair')
          else if (!e.sampled) warnings.push(`Day ${d}: car-breakdown has no effect without an owned car.`)
          break
        case 'paperwork-delay':
          if (persona.status.authorisation === null && !e.sampled)
            warnings.push(`Day ${d}: paperwork-delay applies to F-1/J-1 work authorisation.`)
          break
        case 'change-mode':
          if (e.means) {
            means = e.means
            buyFor(d, means)
          }
          if (e.rideHail !== undefined) rideHail = e.rideHail
          break
        case 'move-home': {
          const next = e.listing ? metro.byId.get(e.listing) : undefined
          if (!next) {
            warnings.push(`Day ${d}: move-home to unknown listing ${e.listing}.`)
            break
          }
          utilityBill(d, home, c.month, c.monthDays)
          const leaseDays = Math.round(home.lease * 30.44)
          if (d - moveIn < leaseDays)
            book.post(d, 'fees', -home.rent * RATES.leaseBreakMonths.value, 'Lease-break fee · ' + home.name)
          const held = depositFor(home),
            wear = Math.round(held * RATES.depositWear.value * draw(seed, CH.wear, d))
          loans.push({
            day: d + RATES.depositReturnDays.value[state],
            amount: held - wear,
            held,
            label: 'deposit',
          })
          home = next
          moveIn = d
          rentFactor = 1
          rentAdd = 0
          moveInto(d, home, e.amount ?? RATES.disruption.value.move)
          break
        }
        case 'cut-budget':
          if (e.category) {
            budget[e.category] = Math.max(
              e.category === 'groceries' ? 0.6 : 0,
              budget[e.category] * (1 - (e.share ?? 0.5)),
            )
            if ((e.category === 'dining' || e.category === 'fun') && (e.share ?? 0.5) >= 0.5)
              social = Math.floor(social / 2)
            if (e.category === 'fitness' && (e.share ?? 0.5) >= 0.5 && exerciseAt === 'gym')
              exerciseAt = 'park'
          }
          break
        case 'side-income':
          side = { weekly: side.weekly + (e.amount ?? 0), hours: side.hours + (e.hours ?? 0) }
          if (persona.status.visa === 'F-1')
            warnings.push(
              `Day ${d}: F-1 students generally may not take off-campus side work; check with the DSO.`,
            )
          break
        case 'shift-departure':
          depart = clamp(depart + (e.minutes ?? 0), 300, 720)
          break
        case 'work-from-home':
          remote = Math.max(0, Math.min(opp.daysPerWeek, e.count ?? 1))
          break
        case 'buy-bike':
          if (!ownsBike) book.post(d, 'bike', -(e.amount ?? RATES.bike.value.purchase), 'Bike purchase')
          ownsBike = true
          break
        case 'emergency-loan': {
          // At least one whole repayment and no negative interest: a loan never adds net worth.
          const amount = e.amount ?? 0,
            n = Math.max(1, Math.round(e.months ?? 6)),
            r = Math.max(0, e.apr ?? 0.24) / 12
          book.post(d, 'loan', amount, 'Emergency loan')
          const payment = Math.round(r > 0 ? (amount * r) / (1 - (1 + r) ** -n) : amount / n)
          for (let k = 1; k <= n; k++) loans.push({ day: d + 30 * k, amount: -payment, label: 'loan' })
          break
        }
      }
    }
    // 2. Today's state.
    const active = (kind: string, dflt: number) => events.find((e) => e.kind === kind && within(e, d, dflt))
    const storm = active('storm', 3),
      heat = active('heat-wave', 5)
    let sky = sky0[d].sky
    if (storm) sky = 'storm'
    else if (heat && sky === 'clear') sky = 'heat'
    const wx: Weather = { sky, high: heat ? Math.max(sky0[d].high, 36) : sky0[d].high }
    const outage = active('transit-outage', 14)
    const outageLines: boolean | string[] = outage ? (outage.lines?.length ? outage.lines : true) : false
    const blocked = !!active('paperwork-delay', 21)
    const reduced = events
      .filter((e) => e.kind === 'reduced-hours' && d >= e.day && (e.days === undefined || d < e.day + e.days))
      .at(-1)
    const weekHours = reduced ? (reduced.hours ?? hours / 2) : hours
    const theft = active('bike-theft', 3),
      broken = active('car-breakdown', 5)
    const theftEnd = events.find((e) => e.kind === 'bike-theft' && ownsBike && d === e.day + (e.days ?? 3))
    if (theftEnd) book.post(d, 'bike', -(theftEnd.amount ?? RATES.bike.value.theft), 'Replacement bike')
    const employment: LifeDay['employment'] =
      d < workStart
        ? 'before'
        : lost && d >= workEnd
          ? 'lost'
          : d >= workEnd
            ? 'ended'
            : blocked
              ? 'blocked'
              : 'employed'
    const hol = holiday(c)
    const workday = employment === 'employed' && c.weekday < opp.daysPerWeek && !hol
    const type: LifeDay['type'] = !workday
      ? 'off'
      : remoteOrder.slice(0, remote).includes(c.weekday)
        ? 'remote'
        : 'office'
    let dayMeans: Means = means
    if (usesBike(dayMeans) && (!ownsBike || theft)) dayMeans = 'transit'
    if (dayMeans === 'car' && broken && ownsCar) dayMeans = rideHail ? 'ride' : 'transit'
    if (usesBike(dayMeans) && (sky === 'storm' || sky === 'snow')) dayMeans = 'transit'
    const P = placesFor(home)
    const kids = persona.household.children.filter((a) => a < 13)
    const exerciseDay = exerciseOrder.slice(0, exercise).includes(c.weekday)
    const socialDay = socialOrder.slice(0, social).includes(c.weekday)
    const groceryDay = (((d - firstSat) % groceryEvery) + groceryEvery) % groceryEvery === 0
    const dry = sky === 'clear' || sky === 'heat',
      outdoorsOk = sky === 'clear'
    const dailyHours = Math.min(12, weekHours / Math.max(1, opp.daysPerWeek))
    // Tomorrow's wake as known today (today's state, tomorrow's calendar).
    const tomorrowWork =
      next &&
      d + 1 >= workStart &&
      d + 1 < workEnd &&
      !lost &&
      next.weekday < opp.daysPerWeek &&
      !holiday(next) &&
      !remoteOrder.slice(0, remote).includes(next.weekday)
    const tomorrowRemote =
      next &&
      d + 1 >= workStart &&
      d + 1 < workEnd &&
      !lost &&
      next.weekday < opp.daysPerWeek &&
      !holiday(next) &&
      !tomorrowWork
    const routine = kids.length ? 60 : 45
    const wakeTomorrow = tomorrowWork
      ? Math.max(240, depart - routine)
      : tomorrowRemote
        ? Math.min(habits.wake, shift - 60)
        : habits.wake
    const bed = Math.max(1200, Math.min(DAY, DAY + wakeTomorrow - habits.sleep))

    // 3. The day's schedule.
    const acts: Activity[] = [],
      journeys: Itinerary[] = []
    let t = 0,
      at = P.home,
      dined = false,
      dining = 0,
      fun = 0,
      groceries = false
    const push = (
      kind: ActivityKind,
      end: number,
      label: string,
      company: Activity['company'] = 'alone',
      out = 0,
      green = false,
    ) => {
      end = Math.min(DAY, end)
      if (end <= t) return
      acts.push({
        kind,
        start: t,
        end,
        label,
        place: at,
        outdoors: Math.min(out, end - t),
        nature: green,
        company,
      })
      t = end
    }
    /** The routed trip from → to leaving at `when`, with today's means rule and matched draws; pure. */
    const plan = (from: Place, to: Place, when: number) => {
      const purpose =
        PURPOSE[
          to.kind === 'home' ? 'home' : to.kind === 'work' ? 'work' : to.kind === 'venue' ? 'venue' : to.kind
        ] ?? 10
      const anchor: 'from' | 'to' = from === P.home ? 'to' : 'from'
      const walk = router.minutes(from.node, to.node, 'walk', anchor)
      let m: Means = dayMeans
      if (m === 'bike+transit' && from !== P.home && to !== P.home) m = 'transit'
      // A car or bike stays with the traveller all day; without one, short hops are walked.
      if (m !== 'car' && m !== 'bike' && walk * skyPace[sky].walk <= 12) m = 'walk'
      if (m === 'bike+transit' && outageLines === true) m = 'bike'
      if (m === 'transit' && outageLines === true)
        m = rideHail && walk * skyPace[sky].walk > 40 ? 'ride' : 'walk'
      const pace = skyPace[sky],
        cong = congestion(when, draw(seed, CH.congestion, d, purpose))
      const wait = RATES.rideWait.value
      const trip: Trip = {
        pace: { walk: pace.walk, bike: pace.bike, car: pace.car * cong },
        slip: Math.floor(draw(seed, CH.slip, d, purpose) * (dry ? 3 : 6)),
        outage: outageLines,
        wait: Math.round(
          (wait.min + draw(seed, CH.rideWait, d, purpose) * (wait.max - wait.min)) *
            (sky === 'storm' ? wait.storm : 1),
        ),
        surge: sky === 'rain' || sky === 'storm' || sky === 'snow' ? RATES.rideSurge.value[sky] : 1,
        bike: to === P.home ? 'last' : 'first',
        parking: m === 'car' && to.kind === 'work' ? metro.offer.parking * 100 : 0,
        anchor,
      }
      return router.journey(from.node, to.node, when, m, trip)
    }
    const go = (to: Place) => {
      if (to === at) return
      const j = plan(at, to, t),
        m = j.means
      if (j.legs.length) {
        journeys.push(j)
        let out = 0
        for (let k = 0; k < j.legs.length; k++) {
          const l = j.legs[k]
          if (l.via === 'walk' || l.via === 'bike') out += l.end - l.start
          if ((l.via === 'rail' || l.via === 'bus') && k > 0) out += l.start - j.legs[k - 1].end
        }
        if (m === 'ride') rideHailTrips++
        meters += j.meters
        acts.push({
          kind: 'travel',
          start: t,
          end: j.end,
          label: travelLabel(j, to),
          place: to,
          from: at,
          journey: j,
          outdoors: Math.min(out, j.end - t),
          nature: false,
          company: 'public',
        })
        if (to.kind === 'work' || at.kind === 'work') commutes.push(j.minutes)
        t = j.end
      }
      at = to
    }
    let exercised = false
    const household = persona.household.adults + kids.length > 1 ? 'household' : 'alone'
    /** An optional evening stop is made only if, travelling there, staying and travelling home, the person is
     * home by 23:30 — checked with the actual routed trips. */
    const curfew = (stay: number, stop: Place, by = 1410) => {
      const there = stop === at ? t : plan(at, stop, t).end
      return (stop === P.home ? there + stay : plan(stop, P.home, there + stay).end) <= by
    }
    const evening = (work: boolean, allowSocial: boolean) => {
      if (work && kids.length) {
        go(P.school)
        push('care', t + 10, 'Pick up children', 'household')
      }
      // Parents collect the children and skip the gym and evening outings on workdays.
      const unencumbered = !(work && kids.length)
      if (unencumbered && work && exerciseDay && exerciseAt === 'gym' && curfew(60, P.gym)) {
        go(P.gym)
        push('exercise', t + 60, 'Gym session')
        exercised = true
      } else if (
        unencumbered &&
        work &&
        exerciseDay &&
        exerciseAt === 'park' &&
        outdoorsOk &&
        curfew(40, P.park)
      ) {
        go(P.park)
        push('exercise', t + 40, 'Run in the park', 'alone', 40, true)
        exercised = true
      }
      if (work && groceryDay && curfew(30, P.grocery)) {
        go(P.grocery)
        push('errand', t + 30, 'Groceries')
        groceries = true
      }
      if (unencumbered && allowSocial && socialDay && curfew(P.venue.stay ?? 90, P.venue)) {
        go(P.venue)
        push('social', t + (P.venue.stay ?? 90), P.venue.name, 'friends')
        fun += Math.round((P.venue.price ?? 0) * budget.fun)
        dining += Math.round(RATES.mealOut.value[city] * budget.dining)
        dined = true
        socialCount++
      }
      go(P.home)
      if (!dined) push('meal', Math.min(DAY, t + 40), 'Dinner at home', household)
      if (d === 0) push('personal', Math.min(bed, t + 120), 'Unpacking and settling in')
      if (side.hours > 0 && c.weekday < 5)
        push('side-work', Math.min(bed, t + Math.round((side.hours * 60) / 5)), 'Side work')
      if (exerciseDay && !exercised && t + 30 <= bed) {
        push('exercise', t + 30, 'Home workout')
        exercised = true
      }
      push('leisure', bed, 'Evening at home', household)
      push('sleep', DAY, 'Sleep')
    }
    if (type !== 'off') {
      const wake = Math.max(240, type === 'office' ? depart - routine : Math.min(habits.wake, shift - 60))
      push('sleep', wake, 'Sleep')
      push('personal', t + 25, 'Getting ready')
      push('meal', type === 'office' ? Math.max(t, depart) : t + 30, 'Breakfast', household)
      if (kids.length) {
        go(P.school)
        push('care', t + 10, 'Drop off children', 'household')
      }
      go(type === 'office' ? P.work : P.home)
      if (type === 'office') {
        officeDays++
        if (t > shift) late++
      }
      const begin = Math.max(t, shift),
        minutes = Math.round(dailyHours * 60),
        lunch = begin + Math.round(minutes / 2)
      const company = type === 'office' ? 'colleagues' : 'alone'
      push('personal', begin, type === 'office' ? 'Coffee before work' : 'Morning at home')
      push('work', lunch, 'Work', company)
      const lunchOut =
        type === 'office' && lunchOrder.slice(0, Math.round(habits.lunchOut * 5)).includes(c.weekday)
      if (lunchOut) dining += Math.round(RATES.lunchOut.value[city] * budget.dining)
      push('meal', t + 30, lunchOut ? 'Lunch out' : 'Lunch', company)
      if (type === 'remote' && outdoorsOk) push('leisure', t + 20, 'Walk around the block', 'alone', 20)
      push('work', Math.min(1200, t + minutes - (lunch - begin)), 'Work', company)
      evening(true, true)
    } else {
      push('sleep', habits.wake + (c.weekday === 6 ? 30 : 0), 'Sleep')
      push('personal', t + 30, 'Getting up')
      push('meal', t + 30, 'Breakfast', household)
      if (employment === 'lost') push('personal', t + 180, 'Job search')
      if (d === 0) push('personal', t + 180, 'Moving in')
      // Daytime stops on free days must leave the person home by 21:00.
      if (groceryDay && curfew(45, P.grocery, 1260)) {
        go(P.grocery)
        push('errand', t + 45, 'Weekly groceries')
        groceries = true
      }
      if (exerciseDay && exerciseAt === 'gym' && curfew(60, P.gym, 1260)) {
        go(P.gym)
        push('exercise', t + 60, 'Gym session')
        exercised = true
      }
      const weekend = c.weekday >= 5,
        brunch = socialDay && weekend && t <= 720 && curfew(120, P.cafe, 1260)
      if (brunch) {
        go(P.cafe)
        push('leisure', 690, 'Waiting for friends', 'alone')
        push('social', t + 90, 'Brunch with friends', 'friends')
        dining += Math.round(RATES.mealOut.value[city] * budget.dining)
        socialCount++
      }
      const outing = outdoorsOk ? P.park : c.weekday % 2 ? P.library : P.cafe
      const run = exerciseDay && !exercised && exerciseAt === 'park' && outing === P.park
      if (curfew(90, outing, 1260)) {
        go(outing)
        push(
          run ? 'exercise' : 'leisure',
          t + 90,
          outing === P.park
            ? kids.length
              ? 'Park and playground'
              : run
                ? 'Run and time in the park'
                : 'Time in the park'
            : outing === P.library
              ? 'Library'
              : 'Café',
          kids.length || persona.household.adults > 1 ? 'household' : 'alone',
          outing === P.park ? 90 : 0,
          outing === P.park,
        )
        exercised ||= run
      }
      go(P.home)
      if (!brunch) {
        push('leisure', 750, 'Late morning at home', household)
        push('meal', t + 40, 'Lunch at home', household)
      }
      push('personal', t + 60, 'Chores and laundry')
      push('leisure', 1050, 'Afternoon at home', household)
      evening(false, !weekend)
    }
    if (t !== DAY) {
      // Only a required trip (work → school → home) longer than four hours can get here; keep the day whole.
      warnings.push(`Day ${d}: the schedule overran midnight by ${t - DAY} min and was truncated.`)
      while (acts.length > 1 && acts.at(-1)!.start >= DAY) acts.pop()
      acts.at(-1)!.end = DAY
      t = DAY
    }

    // 4. Money for the day.
    occupied++
    if (d > 0 && c.dom === 1) {
      const prev = cal[d - 1]
      utilityBill(d, home, prev.month, prev.monthDays)
      book.post(d, 'rent', -rentOf(home, d), 'Rent · ' + home.name)
    }
    const billDay = d === 0 || c.dom === Math.min(cal[0].dom, c.monthDays)
    if (billDay) {
      const people = home.shared + 1
      if (!home.utilities) book.post(d, 'internet', -Math.round(RATES.internet.value / people), 'Internet')
      book.post(d, 'phone', -RATES.phone.value * persona.household.adults, 'Phone')
      book.post(d, 'insurance', -RATES.rentersInsurance.value, "Renter's insurance")
      const plan = RATES.healthPlan.value[persona.health]
      if (plan)
        book.post(
          d,
          'health',
          -plan * (persona.health === 'marketplace' ? persona.household.adults : 1),
          'Health insurance',
        )
      if (ownsCar) {
        book.post(d, 'car', -RATES.carInsurance.value[city], 'Car insurance')
        if (!home.parking) book.post(d, 'car', -RATES.homeParking.value[city], 'Parking at home')
      }
      if (exerciseAt === 'gym' && exercise > 0)
        book.post(d, 'fitness', -Math.round(RATES.gym.value[city] * budget.fitness), 'Gym membership')
      for (const age of kids)
        if (age < 5) book.post(d, 'childcare', -RATES.daycare.value[city], 'Daycare')
        else if (c.month < 5 || c.month > 7)
          book.post(d, 'childcare', -RATES.afterSchool.value[city], 'After-school care')
      subsidyLeft = opp.benefits.transit
    }
    if (c.weekday === 0 && c.month >= 5 && c.month <= 7)
      for (const age of kids)
        if (age >= 5) book.post(d, 'childcare', -RATES.dayCamp.value[city], 'Summer day camp')
    if (means === 'car' && !ownsCar && d >= rentalNext) {
      book.post(d, 'car', -RATES.carRental.value, 'Car rental, 30 days')
      rentalNext = d + 30
    }
    const deferring = !!active('defer-obligations', 30)
    for (const o of persona.obligations) {
      const due = o.every === 'month' ? c.dom === Math.min(o.on, c.monthDays) : c.weekday === o.on
      if (!due) continue
      if (deferring) deferred += o.amount
      else book.post(d, 'obligations', -o.amount, o.label)
    }
    if (!deferring && deferred) {
      book.post(d, 'obligations', -deferred, 'Deferred obligations')
      deferred = 0
    }
    for (const l of loans)
      if (l.day === d) {
        if (l.label === 'deposit') {
          book.post(d, 'deposit-return', l.amount, 'Deposit returned, less wear')
          book.deposits -= l.held ?? 0
        } else book.post(d, 'loan', l.amount, 'Loan repayment')
      }
    if (groceries)
      book.post(d, 'groceries', -Math.round(weekFood * (groceryEvery / 7) * budget.groceries), 'Groceries')
    book.post(d, 'dining', -dining, 'Meals out')
    book.post(d, 'fun', -fun, 'Evening out')
    let fares = 0,
      driving = 0,
      rides = 0
    for (const j of journeys)
      for (const l of j.legs) {
        if (l.via === 'rail' || l.via === 'bus') {
          if (!l.cost) continue
          const cap = RATES.fareCap.value[city]
          paidRides = paidRides.filter((x) => x > d - (cap?.days ?? 0))
          if (cap && paidRides.length >= cap.rides) continue
          paidRides.push(d)
          fares += l.cost
        } else if (j.means === 'ride') rides += l.cost
        else driving += l.cost
      }
    const covered = Math.min(fares, subsidyLeft)
    subsidyLeft -= covered
    book.post(d, 'transport', -(fares - covered), 'Transit fares')
    book.post(d, 'transport', -rides, 'Ride-hail')
    book.post(d, 'car', -driving, 'Fuel, wear and parking')
    if (draw(seed, CH.incidental, d) < RATES.incidentals.value.chance) {
      const i = RATES.incidentals.value
      book.post(
        d,
        'incidentals',
        -Math.round(i.min + draw(seed, CH.incidentalAmount, d) * (i.max - i.min)),
        'Unplanned small cost',
      )
    }
    if (side.weekly && c.weekday === 4) {
      book.post(d, 'side', side.weekly, 'Side income')
      sideTotal += side.weekly
      addTo(yearSide, c.year, side.weekly)
    }
    // Earnings accrue to the pay period; paychecks post on payday.
    if (employment === 'employed' && c.weekday < opp.daysPerWeek) {
      const paid = !hol || opp.pay.kind === 'salary'
      const gross = !paid
        ? 0
        : opp.pay.kind === 'hourly'
          ? Math.round(dailyHours * opp.pay.rate)
          : Math.round(
              (opp.pay.annual / ((RATES.salaryDays.value / 5) * Math.min(7, opp.daysPerWeek))) *
                (weekHours / opp.hoursPerWeek),
            )
      if (gross) accrue(d, gross)
    }
    payday(d)

    const balance = book.balance
    if (balance < balanceLow) {
      balanceLow = balance
      lowDay = d
    }
    if (balance < 0) below++
    // Time use and wellbeing inputs.
    let freeToday = 0,
      outToday = 0,
      green = 0
    for (const a of acts) {
      const len = a.end - a.start
      timeUse[a.kind] += len
      if (a.kind === 'leisure' || a.kind === 'social' || a.kind === 'exercise') freeToday += len
      outToday += a.outdoors
      if (a.nature) green += a.outdoors
    }
    morningSleep.push(acts[0].kind === 'sleep' ? acts[0].end : 0)
    eveningSleep.push(acts.at(-1)!.kind === 'sleep' ? DAY - acts.at(-1)!.start : 0)
    free.push(freeToday)
    outdoors.push(outToday)
    nature.push(green)
    for (const e of events)
      if (e.day < d && e.days !== undefined && d < e.day + e.days)
        labels.push(
          e.src === 'd'
            ? disruptionKinds[e.kind as DisruptionKind].label
            : interventionKinds[e.kind as InterventionKind].label,
        )
    days.push({
      index: d,
      date: c.iso,
      weekday: c.weekday,
      weather: wx,
      type,
      employment,
      holiday: hol,
      home: home.id,
      means: dayMeans,
      activities: acts,
      journeys,
      cash: book.entries.slice(startEntries),
      balance,
      events: labels,
    })
  }
  for (const p of pending) unpaid += p.gross
  let owed = deferred
  for (const l of loans) if (l.label === 'loan' && l.day >= horizon) owed -= l.amount
  const ledger = book.close()
  const spending: Partial<Record<Category, number>> = {}
  for (const [k, v] of Object.entries(ledger.totals) as [Category, number][]) if (v < 0) spending[k] = -v
  const withheld = taxTotals.federal + taxTotals.fica + taxTotals.state + taxTotals.local + taxTotals.payroll
  // Income taxes and the Additional Medicare Tax are on the household's combined income; Social Security (wage
  // base) and state payroll programmes are per worker, on the person's own wages. Side earnings are not wages.
  // Each calendar year is its own tax year; the person's earlier wages (priorIncome) count in the year of arrival.
  let liability = 0
  for (const y of [...new Set([...yearGross.keys(), ...yearSide.keys()])].sort((a, b) => a - b)) {
    const wages = yearGross.get(y) ?? 0,
      sideY = yearSide.get(y) ?? 0
    const own = y === cal[0].year ? persona.priorIncome : 0,
      household = own + persona.household.partnerIncome
    // Nonresident aliens owe no self-employment tax (IRC §1402(b)).
    const sideAnnual =
      profile.resident && sideY > 40000 ? Math.round(sideY * 0.9235 * RATES.selfEmployment.value) : 0
    const h0 = annualTax(household, profile),
      hi = annualTax(household + wages + sideY, profile),
      hw = annualTax(household + wages, profile),
      w0 = annualTax(own, profile),
      w1 = annualTax(own + wages, profile)
    liability +=
      hi.federal +
      hi.state +
      hi.local -
      (h0.federal + h0.state + h0.local) +
      (hw.medicare - h0.medicare) +
      (w1.socialSecurity + w1.payroll - (w0.socialSecurity + w0.payroll)) +
      sideAnnual
    if (y !== TAX_YEAR) warnings.push(`Year-end tax on ${y} earnings uses the ${TAX_YEAR} tables, the only ones modelled.`)
  }
  const sorted = commutes.slice().sort((a, b) => a - b)
  const nights = morningSleep.map((m, i) => m + (i > 0 ? eveningSleep[i - 1] : eveningSleep[0]))
  const weeks = Math.floor(horizon / 7)
  let natureWeeks = 0
  for (let w = 0; w < weeks; w++)
    if (nature.slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0) >= 120) natureWeeks++
  const mean = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0)
  const sleepHours = mean(nights) / 60,
    restedNights = nights.filter((n) => n >= 420).length / Math.max(1, nights.length)
  const freeMinutes = mean(free),
    socialPerWeek = (socialCount * 7) / horizon
  const wellbeing: Wellbeing = {
    sleepHours,
    restedNights,
    freeMinutes,
    outdoorMinutes: mean(outdoors),
    natureWeeks: weeks ? natureWeeks / weeks : 0,
    socialPerWeek,
    index:
      (restedNights +
        Math.min(1, freeMinutes / 180) +
        (weeks ? natureWeeks / weeks : 0) +
        Math.min(1, socialPerWeek / 2)) /
      4,
  }
  const net =
    grossTotal -
    taxTotals.federal -
    taxTotals.fica -
    taxTotals.state -
    taxTotals.local -
    taxTotals.payroll -
    (ledger.totals.benefits ? -ledger.totals.benefits : 0)
  return {
    work: { id: work.id, kind: work.kind, name: work.name, point: work.point, node: work.node, source: work.source },
    scenario: {
      persona: persona.id,
      opportunity: opp.id,
      home: resolve(s.home).id,
      means: s.mobility.means,
      seed,
      days: horizon,
      start,
    },
    days,
    ledger,
    metrics: {
      income: { gross: grossTotal, net, stipend, side: sideTotal, retirement, unpaid },
      taxes: {
        ...taxTotals,
        withheld,
        liability,
        refund:
          taxTotals.federal +
          taxTotals.fica +
          taxTotals.state +
          taxTotals.local +
          taxTotals.payroll -
          liability,
      },
      spending,
      savings: ledger.closing - ledger.opening,
      owed,
      commute: {
        trips: commutes.length,
        mean: mean(commutes),
        p90: sorted.length ? sorted[Math.ceil(sorted.length * 0.9) - 1] : 0,
        late,
        officeDays,
        rideHail: rideHailTrips,
        meters: Math.round(meters),
      },
      timeUse,
      wellbeing,
    },
    risk: {
      lowest: Math.min(balanceLow, persona.savings),
      lowestDay: balanceLow < persona.savings ? lowDay : 0,
      daysBelowZero: below,
      runway: ledger.closing <= 0 ? 0 : ledger.closing / Math.max(1, ledger.outflow / horizon),
      shortfall: Math.max(0, -Math.min(balanceLow, persona.savings)),
      deposits: ledger.deposits,
    },
    warnings,
  }
}
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
/** Security deposit asked of this persona for a listing: within the state or city cap, or, uncapped, plus the
 * extra months its credit standing brings (./rules CREDIT). */
export function depositOf(persona: Persona, l: Listing, city: Metro['offer']['id']) {
  const cap = depositCapOf(city)
  const extra = cap === null ? Math.round(l.rent * creditTerms(persona).extraDepositMonths) : 0
  if (cap === null) return l.deposit + extra
  // A city cap (./rules DEPOSITS) counts non-refundable move-in fees against the deposit.
  const fees = DEPOSITS[city] ? applicationFeeOf(l, city) : 0
  return Math.max(0, Math.min(l.deposit, Math.round(l.rent * cap) - fees))
}
/** Months of rent a deposit may reach: the city rule where there is one, else the state's; null = no cap. */
export function depositCapOf(city: Metro['offer']['id']): number | null {
  const state = stateOfCity(city)
  return DEPOSITS[city]?.value.months ?? RATES.depositCapMonths.value[state]
}
/** The state of a city, or a named error when ./finance has no rate rows for it (instead of NaN in the ledger). */
export function stateOfCity(city: Metro['offer']['id']) {
  const state = stateOf[city]
  if (!state || !(state in RATES.depositCapMonths.value))
    throw Error(`No tax and rate tables for city "${city}" in src/model/finance.ts (stateOf and the per-city RATES rows).`)
  return state
}
/** Application and screening fee; a city rule may cap move-in fees at a share of the first month's rent. */
export function applicationFeeOf(l: Listing, city: Metro['offer']['id']) {
  const fee = RATES.applicationFee.value[stateOf[city]]
  const rule = DEPOSITS[city]?.value
  return rule ? Math.min(fee, Math.round(l.rent * rule.feeShare)) : fee
}
/** Household setup on arrival; a furnished home needs 40 % of it. */
export const setupOf = (opp: Opportunity, l: Listing) => Math.round(opp.setup * (l.furnished ? 0.4 : 1))
/** Cash that certainly leaves on move-in day 0 (deposit, rest-of-month rent, application, guarantor and utility
 * connection fees, setup), cents: the day-0 balance is at most the opening cash minus this, on every seed. */
export function moveInOutflow(persona: Persona, opp: Opportunity, l: Listing, city: Metro['offer']['id'], start: string) {
  const [y, m, d] = start.split('-').map(Number)
  const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return (
    depositOf(persona, l, city) +
    Math.round((l.rent * (monthDays - d + 1)) / monthDays) +
    applicationFeeOf(l, city) * creditTerms(persona).applications +
    (creditTerms(persona).guarantor && depositCapOf(city) !== null
      ? Math.round(l.rent * RATES.guarantorFee.value)
      : 0) +
    (l.utilities ? 0 : RATES.utilityHookup.value) +
    setupOf(opp, l)
  )
}
/** Rent posted over a horizon with no rent changes: rest of the first month on day 0, then a month's rent on
 * every 1st (cents). Rent increases and departing housemates only add to it. */
export function rentPosted(l: Listing, start: string, days: number) {
  const [y, m, d] = start.split('-').map(Number)
  const t0 = Date.UTC(y, m - 1, d)
  const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate()
  let total = Math.round((l.rent * (monthDays - d + 1)) / monthDays)
  for (let k = 1; k < days; k++) if (new Date(t0 + k * 864e5).getUTCDate() === 1) total += Math.round(l.rent)
  return total
}
function travelLabel(j: Itinerary, to: Place) {
  const ride = j.legs.find((l) => l.via === 'rail' || l.via === 'bus')
  const verb = j.means === 'ride' ? 'Ride-hail' : ride ? ride.label : j.legs[0].label
  return `${verb} to ${to.kind === 'home' ? 'home' : to.name}`
}

/** Where the person is at minute `t` (0–1440) of a simulated day: the current activity, a point in local metres
 * (sampled along the journey's leg when travelling, as the original `position` does) and a look-ahead point. */
export function locate(day: LifeDay, t: number) {
  const m = Math.max(0, Math.min(DAY - 1e-6, t))
  let lo = 0,
    hi = day.activities.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (day.activities[mid].start <= m) lo = mid
    else hi = mid - 1
  }
  const a = day.activities[lo]
  const moving = a.journey ? position(a.journey, m) : null
  if (moving)
    return {
      activity: a,
      point: moving.point,
      ahead: moving.ahead,
      via: moving.via,
      action: moving.action,
      wait: moving.wait,
    }
  const at = a.kind === 'travel' ? a.from! : a.place
  return { activity: a, point: at.point, ahead: at.point, via: 'walk' as const, action: a.label, wait: true }
}

export interface EnsembleRun {
  seed: number
  closing: number
  lowest: number
  daysBelowZero: number
  savings: number
  /** Net worth change: savings + deposits held − owed (cents). */
  money: number
  commuteP90: number
  /** Unexpected events sampled for this seed (empty without hazards). */
  hazards: Disruption[]
}
export interface Ensemble {
  seeds: number[]
  /** Per-day percentiles of the end-of-day balance across seeds, cents. */
  bands: { p10: number[]; p50: number[]; p90: number[] }
  finals: number[]
  lows: number[]
  /** Share of seeds whose balance dips below zero at least once. */
  belowZero: number
  runs: EnsembleRun[]
  hazards: boolean
}
export const baseSeed = 128
/** The matched seed list: base + 977·i. */
export const seedsFor = (count: number, base = baseSeed) => Array.from({ length: count }, (_, i) => base + i * 977)
/** The scenario of one seed with its sampled unexpected events appended (hazard model ./hazards). */
export function withHazards(metro: Metro, s: Scenario, seed: number, rates?: Hazard[]): Scenario {
  const extra = hazards(seed, s.days ?? 90, {
    persona: s.persona,
    lines: metro.offer.lines.map((l) => l.name),
    rates,
  })
  return { ...s, seed, disruptions: [...(s.disruptions ?? []), ...extra] }
}
/** Net worth change of a life: savings plus deposits still held minus what is still owed (cents). */
export const moneyOf = (l: Life) => l.metrics.savings + l.ledger.deposits - l.metrics.owed
/** Matched-seed Monte Carlo: `count` runs with seeds base + 977·i, the same list for every plan, so plan A's run i
 * and plan B's run i share weather, delays, incidentals and (with `hazards`) unexpected events, and their
 * difference isolates the plan. */
export function ensemble(
  metro: Metro,
  s: Scenario,
  count = 64,
  base = baseSeed,
  opts: { hazards?: boolean | Hazard[] } = {},
): Ensemble {
  const seeds = seedsFor(Math.max(1, Math.floor(count) || 0), base)
  const rates = Array.isArray(opts.hazards) ? opts.hazards : undefined
  const sampled = rates !== undefined || opts.hazards === true
  const runs = seeds.map((seed) => {
    const sc = sampled ? withHazards(metro, s, seed, rates) : { ...s, seed }
    return { life: live(metro, sc), hazards: sampled ? sc.disruptions!.slice(s.disruptions?.length ?? 0) : [] }
  })
  const horizon = runs[0].life.days.length
  const q = (sorted: number[], p: number) => sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)]
  const bands = { p10: [] as number[], p50: [] as number[], p90: [] as number[] }
  for (let d = 0; d < horizon; d++) {
    const v = runs.map((r) => r.life.days[d].balance).sort((a, b) => a - b)
    bands.p10.push(q(v, 0.1))
    bands.p50.push(q(v, 0.5))
    bands.p90.push(q(v, 0.9))
  }
  return {
    seeds,
    bands,
    finals: runs.map((r) => r.life.ledger.closing),
    lows: runs.map((r) => r.life.risk.lowest),
    belowZero: runs.filter((r) => r.life.risk.daysBelowZero > 0).length / seeds.length,
    runs: runs.map(({ life: l, hazards: h }, i) => ({
      seed: seeds[i],
      closing: l.ledger.closing,
      lowest: l.risk.lowest,
      daysBelowZero: l.risk.daysBelowZero,
      savings: l.metrics.savings,
      money: moneyOf(l),
      commuteP90: l.metrics.commute.p90,
      hazards: h,
    })),
    hazards: sampled,
  }
}
