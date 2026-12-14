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

/**
 * Synthetic, deterministic stand-in for the simulation engine: same tool names, schemas and
 * result shapes, plausible values, integer cents, seeded randomness. For tests and the demo
 * only; it is labelled synthetic and must be shown as such.
 */

interface City {
  id: string
  name: string
  code: string
  office: [number, number]
  company: string
  role: string
  hourlyCents: number
  rentBase: number
  foodCents: number
  fareCents: number
  parkingCents: number
  stateRate: number
  localRate: number
  stateRule: string
  localRule: string
  transitLines: number
  outingCents: number
  hoods: [string, number, number][]
}

const CITIES: City[] = [
  {
    id: 'seattle',
    name: 'Seattle',
    code: 'sea',
    office: [-122.3376, 47.6217],
    company: 'Cirrus Labs',
    role: 'Cloud engineering intern',
    hourlyCents: 4200,
    rentBase: 1750,
    foodCents: 46000,
    fareCents: 275,
    parkingCents: 1600,
    stateRate: 0,
    localRate: 0,
    stateRule: 'Washington has no state income tax',
    localRule: 'no local income tax',
    transitLines: 6,
    outingCents: 2400,
    hoods: [
      ['Capitol Hill', -122.3168, 47.6201],
      ['South Lake Union', -122.3405, 47.6275],
      ['First Hill', -122.322, 47.6025],
      ['Fremont', -122.35, 47.651],
      ['Ballard', -122.384, 47.668],
      ['Columbia City', -122.287, 47.559],
      ['University District', -122.313, 47.661],
      ['Queen Anne', -122.357, 47.637],
    ],
  },
  {
    id: 'dallas',
    name: 'Dallas',
    code: 'dal',
    office: [-96.8062, 32.7876],
    company: 'Sundial Systems',
    role: 'Data platform intern',
    hourlyCents: 3500,
    rentBase: 1250,
    foodCents: 41000,
    fareCents: 250,
    parkingCents: 900,
    stateRate: 0,
    localRate: 0,
    stateRule: 'Texas has no state income tax',
    localRule: 'no local income tax',
    transitLines: 5,
    outingCents: 2000,
    hoods: [
      ['Deep Ellum', -96.7791, 32.7844],
      ['Victory Park', -96.8103, 32.7904],
      ['The Cedars', -96.792, 32.7667],
      ['Uptown', -96.8016, 32.8003],
      ['Bishop Arts', -96.8279, 32.7489],
      ['Lower Greenville', -96.7699, 32.8143],
      ['Oak Lawn', -96.8165, 32.8122],
    ],
  },
  {
    id: 'nyc',
    name: 'New York',
    code: 'nyc',
    office: [-73.9835, 40.7531],
    company: 'Kite & Co.',
    role: 'Product design intern',
    hourlyCents: 4900,
    rentBase: 2500,
    foodCents: 52000,
    fareCents: 290,
    parkingCents: 4200,
    stateRate: 0.05,
    localRate: 0.035,
    stateRule: 'New York State income tax, modelled flat 5.0%',
    localRule: 'New York City resident tax, modelled flat 3.5%',
    transitLines: 9,
    outingCents: 3000,
    hoods: [
      ['Chelsea', -74.0014, 40.7445],
      ['Murray Hill', -73.9761, 40.7498],
      ['East Village', -73.9894, 40.7321],
      ['Astoria', -73.9301, 40.7644],
      ['Williamsburg', -73.9571, 40.7081],
      ['Harlem', -73.9465, 40.8116],
      ['Long Island City', -73.9485, 40.7447],
      ['Crown Heights', -73.9442, 40.6694],
    ],
  },
]

export interface MockPersona {
  id: string
  label: string
  status: 'student' | 'f1-international' | 'new-grad' | 'professional' | 'family'
  household: number
  startingCashCents: number
  constraints: string[]
}

export interface MockOptions {
  seed?: number
  listingsPerCity?: number
  persona?: Partial<MockPersona>
}

const DEFAULT_PERSONA: MockPersona = {
  id: 'f1-intern',
  label: 'F-1 international summer intern',
  status: 'f1-international',
  household: 1,
  startingCashCents: 300_000,
  constraints: ['no car', 'no US credit history', 'arrives one day before the start date'],
}

function rng(seed: number) {
  let state = seed | 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
}

const round1 = (x: number) => Math.round(x * 10) / 10
const round3 = (x: number) => Math.round(x * 1000) / 1000

function metres(a: [number, number], b: [number, number]) {
  const kx = 111_320 * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180)
  return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_540)
}

function quantile(sorted: number[], q: number) {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))]
}

const PEAK = (t: number) => (t >= 420 && t <= 570) || (t >= 990 && t <= 1140)

interface Trip {
  minutes: number
  p90: number
  cost: number
  meters: number
  transfers: number
  legs: { mode: string; minutes: number; meters: number; line?: string }[]
}

function trip(city: City, from: [number, number], to: [number, number], mode: TravelMode, depart: number, weather: string): Trip {
  const straight = metres(from, to)
  const d = Math.max(150, straight * 1.3)
  const wet = weather === 'rain' ? 1 : weather === 'snow' || weather === 'storm' ? 2 : 0
  const peak = PEAK(depart)
  const legs: Trip['legs'] = []
  let cost = 0,
    transfers = 0,
    spread = 1.1
  if (mode === 'walk') {
    legs.push({ mode: 'walk', minutes: (d / 80) * (1 + 0.08 * wet), meters: d })
    spread = 1.05
  } else if (mode === 'bike') {
    legs.push({ mode: 'bike', minutes: (d / 250) * (1 + 0.15 * wet) + 3, meters: d })
    spread = 1.12
  } else if (mode === 'car') {
    const congestion = peak ? 1.35 : 1.05
    legs.push({ mode: 'car', minutes: (d / 420) * congestion * (1 + 0.15 * wet), meters: d })
    legs.push({ mode: 'park', minutes: 7, meters: 0 })
    cost = city.parkingCents / 2 + Math.round(d * 0.025)
    spread = peak ? 1.45 : 1.2
  } else if (mode === 'ride') {
    const congestion = peak ? 1.35 : 1.05
    legs.push({ mode: 'wait', minutes: 5 * (1 + 0.5 * wet), meters: 0 })
    legs.push({ mode: 'car', minutes: (d / 420) * congestion * (1 + 0.15 * wet), meters: d })
    cost = 300 + Math.round(d * 0.15)
    spread = peak ? 1.5 : 1.25
  } else {
    const access = mode === 'bike+transit' ? 1200 : 450
    const headway = peak ? 8 : 15
    const line = `${city.code.toUpperCase()} ${1 + (Math.round(straight) % city.transitLines)}`
    legs.push({
      mode: mode === 'bike+transit' ? 'bike' : 'walk',
      minutes: mode === 'bike+transit' ? access / 250 + 2 : access / 80,
      meters: access,
    })
    legs.push({ mode: 'wait', minutes: headway / 2, meters: 0 })
    const ride = Math.max(300, d - access - 300)
    legs.push({ mode: 'transit', minutes: (ride / 450) * (1 + 0.08 * wet), meters: ride, line })
    if (ride > 6000) {
      transfers = 1
      legs.push({ mode: 'wait', minutes: 5, meters: 0 })
    }
    legs.push({ mode: 'walk', minutes: 300 / 80, meters: 300 })
    cost = city.fareCents
    spread = 1.28
  }
  const minutes = legs.reduce((s, l) => s + l.minutes, 0)
  return {
    minutes: round1(minutes),
    p90: Math.round(minutes * spread),
    cost: Math.round(cost),
    meters: Math.round(d),
    transfers,
    legs: legs.map((l) => ({ ...l, minutes: round1(l.minutes), meters: Math.round(l.meters) })),
  }
}

interface Plan {
  city: string
  listingId: string
  mode: TravelMode
  departMin: number
  outingsPerWeek: number
  foodCents: number
  days: number
  seed: number
  disruptions: { kind: DisruptionKind; day: number; durationDays: number; severity: number }[]
  interventions: { kind: InterventionKind; day: number; detail: string; costCents: number }[]
}

interface Txn {
  day: number
  category: LedgerCategory
  label: string
  amount: number
  rule: string
}

interface SimResult {
  ledger: ToolResults['simulate_scenario']['ledger']
  taxes: ToolResults['simulate_scenario']['taxes']
  commute: { avgMinutes: number; p90Minutes: number; lateDays: number }
  life: { outings: number; freeHoursPerWorkday: number }
  events: { day: number; kind: string; detail: string }[]
  txns: Txn[]
  rentCents: number
}

interface Scenario {
  id: string
  label: string
  plan: Plan
  sim: SimResult
  parent?: string
}

const DISRUPTION_TEXT: Record<DisruptionKind, string> = {
  transit_outage: 'Transit line closed: trips fall back to rideshare unless the plan changes mode',
  rent_increase: 'Rent rises for the rest of the season',
  hours_cut: 'Paid hours are cut',
  medical_bill: 'An unexpected medical bill arrives',
  car_repair: 'Vehicle repair bill',
  storm: 'Storm: wet commutes, cancelled outings, grocery delivery',
  roommate_leaves: 'Roommate leaves: the full shared rent falls on the person',
  job_delay: 'Start date slips: no pay until the new start',
  heat_wave: 'Heat wave: slower walks and rides',
  repair_bill: 'A household repair bill arrives',
  job_loss: 'The job ends: no pay from this day',
  bike_theft: 'The bike is stolen and must be replaced',
  paperwork_delay: 'Work authorisation is delayed: no pay until it clears',
}

const DEFAULT_DURATION: Record<DisruptionKind, number> = {
  transit_outage: 14,
  rent_increase: 365,
  hours_cut: 21,
  medical_bill: 1,
  car_repair: 1,
  storm: 3,
  roommate_leaves: 365,
  job_delay: 10,
  heat_wave: 5,
  repair_bill: 1,
  job_loss: 365,
  bike_theft: 3,
  paperwork_delay: 21,
}

export function createMockToolbox(options: MockOptions = {}): Toolbox {
  const persona: MockPersona = { ...DEFAULT_PERSONA, ...options.persona }
  const seed = options.seed ?? 128
  const perCity = options.listingsPerCity ?? 120
  const listings = new Map<string, Listing[]>()
  const scenarios = new Map<string, Scenario>()
  let nextScenario = 1,
    nextPlan = 1

  const ficaExempt = persona.status === 'f1-international'
  const standardDeductionCents = ficaExempt ? 0 : 1_500_000
  const household = Math.max(1, persona.household)

  function cityOf(id: string): City {
    const city = CITIES.find((c) => c.id === id)
    if (!city) throw new Error(`unknown city "${id}"; known: ${CITIES.map((c) => c.id).join(', ')}`)
    return city
  }

  function listingsOf(city: City): Listing[] {
    const cached = listings.get(city.id)
    if (cached) return cached
    const random = rng(seed ^ (city.code.charCodeAt(0) * 7919 + city.code.charCodeAt(2) * 104729))
    const out: Listing[] = []
    for (let i = 0; i < perCity; i++) {
      const [hood, lon, lat] = city.hoods[i % city.hoods.length]
      const r = random()
      const kind: ListingKind = r < 0.3 ? 'studio' : r < 0.52 ? 'one-bed' : r < 0.82 ? 'shared' : 'room'
      const point: [number, number] = [lon + (random() - 0.5) * 0.012, lat + (random() - 0.5) * 0.008]
      const km = metres(point, city.office) / 1000
      const location = Math.min(1.3, Math.max(0.72, 1.28 - 0.055 * km))
      const kindFactor = { studio: 1, 'one-bed': 1.32, shared: 0.68, room: 0.52 }[kind]
      const rent = Math.round((city.rentBase * kindFactor * location * (0.86 + random() * 0.28)) / 5) * 5 * 100
      const sqft = Math.round(
        { studio: 380 + random() * 160, 'one-bed': 560 + random() * 240, shared: 900 + random() * 420, room: 140 + random() * 90 }[kind],
      )
      const nearby: Partial<Record<PoiKind, number>> = {
        grocery: Math.floor(random() * 4 + (km < 3 ? 1 : 0)),
        transit: Math.max(1, Math.floor(6 - km + random() * 2)),
        gym: Math.floor(random() * 3),
        cafe: Math.floor(random() * 6),
        park: Math.floor(random() * 3),
        restaurant: Math.floor(random() * 8),
      }
      const commute = trip(city, point, city.office, 'transit', 510, 'clear')
      out.push({
        id: `${city.code}-${String(i + 1).padStart(3, '0')}`,
        title: `${{ studio: 'Studio', 'one-bed': 'One-bedroom', shared: 'Shared flat', room: 'Room' }[kind]} in ${hood}`,
        neighborhood: hood,
        kind,
        private: kind === 'studio' || kind === 'one-bed',
        bedrooms: kind === 'studio' ? 0 : kind === 'shared' ? 2 + Math.floor(random() * 2) : 1,
        sqft,
        rentCents: rent,
        depositCents: kind === 'room' ? rent / 2 : rent,
        utilitiesCents: { studio: 9000, 'one-bed': 11000, shared: 6500, room: 4500 }[kind],
        lon: Math.round(point[0] * 1e5) / 1e5,
        lat: Math.round(point[1] * 1e5) / 1e5,
        commuteMin: commute.minutes,
        commuteMode: 'transit',
        nearby,
        score: 0,
      })
    }
    const maxRent = Math.max(...out.map((l) => l.rentCents))
    for (const l of out)
      l.score = Math.round(
        100 *
          (0.45 * (1 - l.rentCents / maxRent) +
            0.35 * (1 - Math.min(l.commuteMin, 60) / 60) +
            0.2 * Math.min(1, ((l.nearby.grocery ?? 0) + (l.nearby.transit ?? 0) + (l.nearby.gym ?? 0)) / 8)),
      )
    listings.set(city.id, out)
    return out
  }

  function listing(city: City, id: string): Listing {
    const found = listingsOf(city).find((l) => l.id === id)
    if (!found) throw new Error(`unknown listing "${id}" in ${city.id}`)
    return found
  }

  function pointOf(city: City, place: Place | undefined): [number, number] {
    if (!place || place === 'office') return city.office
    if ('listingId' in place) {
      const l = listing(city, place.listingId)
      return [l.lon, l.lat]
    }
    return [place.lon, place.lat]
  }

  function taxesFor(city: City, grossCents: number): ToolResults['simulate_scenario']['taxes'] {
    const taxable = Math.max(0, grossCents - standardDeductionCents)
    const brackets: [number, number][] = [
      [1_192_500, 0.1],
      [4_847_500, 0.12],
      [10_335_000, 0.22],
      [Infinity, 0.24],
    ]
    let federal = 0,
      floor = 0
    for (const [top, rate] of brackets) {
      if (taxable > floor) federal += (Math.min(taxable, top) - floor) * rate
      floor = top
    }
    const exemptions: string[] = []
    if (ficaExempt) exemptions.push('FICA: F-1 nonresident students are exempt (IRC 3121(b)(19))')
    if (!standardDeductionCents) exemptions.push('No standard deduction for nonresident aliens (modelled)')
    return {
      federalCents: Math.round(federal),
      stateCents: Math.round(grossCents * city.stateRate),
      localCents: Math.round(grossCents * city.localRate),
      ficaCents: ficaExempt ? 0 : Math.round(grossCents * 0.0765),
      exemptions,
    }
  }

  function simulate(plan: Plan): SimResult {
    const city = cityOf(plan.city)
    const home = listing(city, plan.listingId)
    const random = rng(plan.seed)
    const txns: Txn[] = []
    const events: SimResult['events'] = []
    const has = (k: InterventionKind) => plan.interventions.find((i) => i.kind === k)
    const active = (k: DisruptionKind, day: number) =>
      plan.disruptions.find((d) => d.kind === k && day >= d.day && day < d.day + d.durationDays)
    const delay = plan.disruptions.find((d) => d.kind === 'job_delay' || d.kind === 'paperwork_delay')
    const lost = plan.disruptions.find((d) => d.kind === 'job_loss')
    const startDay = delay ? 1 + delay.durationDays : 1

    let estGross = 0
    for (let day = startDay; day <= plan.days; day++) if ((day - 1) % 7 < 5) estGross += 8 * city.hourlyCents
    const est = taxesFor(city, estGross)
    const rate = estGross ? (est.federalCents + est.stateCents + est.localCents + est.ficaCents) / estGross : 0
    let hoursGross = 0
    const homePoint: [number, number] = [home.lon, home.lat]
    const moved = has('move_home')
    const cheaper = moved
      ? listingsOf(city)
          .filter((l) => l.rentCents < home.rentCents && l.commuteMin <= home.commuteMin + 10 && l.kind !== 'room')
          .sort((a, b) => a.rentCents - b.rentCents)[0]
      : undefined

    let balance = persona.startingCashCents,
      worst = balance,
      negative = 0,
      late = 0,
      outings = 0,
      trips = 0,
      commuteTotal = 0,
      workdays = 0
    const durations: number[] = []
    const add = (day: number, category: LedgerCategory, label: string, amount: number, rule: string) => {
      if (!amount) return
      txns.push({ day, category, label, amount, rule })
      balance += amount
    }
    let rentPaid = 0
    for (let day = 1; day <= plan.days; day++) {
      const weekday = (day - 1) % 7 < 5
      const r = random(),
        delayDraw = random(),
        incident = random()
      const living = cheaper && day >= moved!.day ? cheaper : home
      if ((day - 1) % 30 === 0) {
        let rent = living.rentCents
        const increase = plan.disruptions.find((d) => d.kind === 'rent_increase' && day >= d.day)
        if (increase) rent = Math.round(rent * (1 + (0.1 + 0.2 * increase.severity)))
        const alone = plan.disruptions.find((d) => d.kind === 'roommate_leaves' && day >= d.day)
        if (alone && !living.private) rent = Math.round(rent * 1.8)
        add(day, 'housing', 'Rent', -rent, `monthly rent for ${living.id}`)
        add(day, 'bills', 'Utilities', -living.utilitiesCents, 'monthly utilities')
        rentPaid += rent
      }
      if (day === 1) {
        add(day, 'housing', 'Security deposit', -home.depositCents, 'refundable deposit, returned at the end')
        add(day, 'shock', 'Arrival setup', -40_000, 'bedding, kitchen basics, SIM card')
      }
      if (moved && day === moved.day && cheaper) add(day, 'shock', 'Moving', -35_000, `move to ${cheaper.id}`)
      if ((day - 1) % 7 === 0) {
        const storm = active('storm', day)
        add(day, 'food', 'Groceries', -Math.round((plan.foodCents * 7 * (1 + 0.6 * (household - 1))) / 30), 'weekly share of the food budget')
        if (storm) add(day, 'food', 'Grocery delivery', -6_000, 'storm: delivery fees')
      }
      const working = weekday && day >= startDay && !(lost && day >= lost.day)
      const remote = has('work_from_home') && day >= has('work_from_home')!.day && (day - 1) % 7 >= 3
      if (working) {
        const cut = active('hours_cut', day)
        let hours = 8 * (cut ? 1 - 0.5 * cut.severity : 1)
        if (has('side_income') && day >= has('side_income')!.day) hours += 1.2
        hoursGross += Math.round(hours * city.hourlyCents)
        workdays++
        const outage = active('transit_outage', day)
        const storm = active('storm', day)
        let mode = plan.mode
        const switched = has('change_mode')
        if (outage && (mode === 'transit' || mode === 'bike+transit')) mode = switched && day >= switched.day ? 'bike' : 'car'
        const depart = plan.departMin - (has('shift_departure') && day >= has('shift_departure')!.day ? 20 : 0)
        const out = trip(city, cheaper && day >= moved!.day ? [cheaper.lon, cheaper.lat] : homePoint, city.office, mode, depart, storm ? 'rain' : r < 0.11 ? 'rain' : 'clear')
        const jitter = delayDraw < 0.08 ? 10 + delayDraw * 180 : delayDraw * 6
        const minutes = round1(out.minutes + jitter * (mode === 'transit' || mode === 'bike+transit' ? 1 : 0.5))
        const fare = outage && mode === 'car' && plan.mode !== 'car' ? 1_850 : out.cost
        if (!remote) {
          add(day, 'travel', outage && fare === 1_850 ? 'Rideshare (outage)' : 'Commute', -fare * 2, `${mode} round trip`)
          durations.push(minutes, round1(out.minutes))
          commuteTotal += minutes + out.minutes
          trips += 2
          if (depart + minutes > 540) late++
        }
      }
      const outingDays = [3, 5, 1, 4, 0, 2, 6].slice(0, plan.outingsPerWeek - (has('cut_budget') && day >= has('cut_budget')!.day ? Math.min(2, plan.outingsPerWeek) : 0))
      if (outingDays.includes((day - 1) % 7) && !active('storm', day)) {
        add(day, 'fun', 'Outing', -city.outingCents, 'evening out')
        outings++
      }
      if (incident < 0.05) {
        const cost = Math.round(1_400 + incident * 180_000)
        add(day, 'shock', 'Incidental', -cost, 'seeded incident (phone, laundry, pharmacy)')
        events.push({ day, kind: 'incident', detail: `incidental cost ${cost} cents` })
      }
      for (const d of plan.disruptions)
        if (d.day === day) {
          events.push({ day, kind: d.kind, detail: DISRUPTION_TEXT[d.kind] })
          if (d.kind === 'medical_bill') add(day, 'shock', 'Medical bill', -Math.round(85_000 * (0.5 + d.severity)), 'urgent care visit')
          if (d.kind === 'repair_bill') add(day, 'shock', 'Repair bill', -Math.round(65_000 * (0.5 + d.severity)), 'household repair')
          if (d.kind === 'bike_theft' && (plan.mode === 'bike' || plan.mode === 'bike+transit'))
            add(day, 'shock', 'Replacement bike', -45_000, 'replace the stolen bike')
          if (d.kind === 'car_repair')
            add(day, 'shock', plan.mode === 'car' ? 'Car repair' : 'Bike repair', plan.mode === 'car' ? -65_000 : -12_000, 'repair bill')
        }
      for (const i of plan.interventions)
        if (i.day === day) {
          events.push({ day, kind: i.kind, detail: i.detail })
          if (i.costCents) add(day, 'shock', i.detail, -i.costCents, 'recovery intervention')
          if (i.kind === 'emergency_loan') add(day, 'income', 'Emergency loan', 80_000, 'emergency loan, repaid at the end')
        }
      if (day % 14 === 0 || day === plan.days) {
        if (hoursGross) {
          add(day, 'income', 'Paycheck', hoursGross, `hourly pay ${city.hourlyCents} cents`)
          add(day, 'tax', 'Withholding', -Math.round(hoursGross * rate), 'withholding at the estimated season rate')
          hoursGross = 0
        }
      }
      if (day === plan.days) {
        add(day, 'housing', 'Deposit refund', home.depositCents, 'deposit returned')
        if (has('emergency_loan')) add(day, 'income', 'Emergency loan repayment', -80_000, 'repay the emergency loan')
      }
      worst = Math.min(worst, balance)
      if (balance < 0) negative++
    }
    // Season withholding is trued up so the season total equals the modelled liability.
    const gross = txns.filter((t) => t.label === 'Paycheck').reduce((s, t) => s + t.amount, 0)
    const taxes = taxesFor(city, gross)
    const liability = taxes.federalCents + taxes.stateCents + taxes.localCents + taxes.ficaCents
    const withheld = -txns.filter((t) => t.category === 'tax').reduce((s, t) => s + t.amount, 0)
    if (withheld !== liability) add(plan.days, 'tax', 'Withholding true-up', withheld - liability, 'season liability true-up')
    const sum = (f: (t: Txn) => boolean) => -txns.filter(f).reduce((s, t) => s + t.amount, 0)
    durations.sort((a, b) => a - b)
    const commuteMinutesPerDay = workdays ? commuteTotal / workdays : 0
    return {
      ledger: {
        grossCents: gross,
        taxCents: liability,
        netIncomeCents: gross - liability,
        rentCents: sum((t) => t.label === 'Rent'),
        depositCents: home.depositCents,
        utilitiesCents: sum((t) => t.label === 'Utilities'),
        foodCents: sum((t) => t.category === 'food'),
        travelCents: sum((t) => t.category === 'travel'),
        funCents: sum((t) => t.category === 'fun'),
        otherCents: sum((t) => t.category === 'shock'),
        savingsCents: balance - persona.startingCashCents,
        worstBalanceCents: worst,
        negativeDays: negative,
      },
      taxes,
      commute: {
        avgMinutes: trips ? round1(commuteTotal / trips) : 0,
        p90Minutes: durations.length ? Math.round(quantile(durations, 0.9)) : 0,
        lateDays: late,
      },
      life: { outings, freeHoursPerWorkday: round1(Math.max(0, 24 * 60 - 480 - 480 - 60 - commuteMinutesPerDay) / 60) },
      events: events.slice(0, 16),
      txns,
      rentCents: rentPaid,
    }
  }

  function store(label: string, plan: Plan, parent?: string): Scenario {
    const id = `S${nextScenario++}`
    const scenario: Scenario = { id, label, plan, sim: simulate(plan), ...(parent ? { parent } : {}) }
    scenarios.set(id, scenario)
    return scenario
  }

  function scenario(id: string): Scenario {
    const s = scenarios.get(id)
    if (!s) throw new Error(`unknown scenario "${id}"; simulate first`)
    return s
  }

  function simulateView(s: Scenario): ToolResults['simulate_scenario'] {
    return {
      scenarioId: s.id,
      label: s.label,
      city: s.plan.city,
      listingId: s.plan.listingId,
      mode: s.plan.mode,
      departMin: s.plan.departMin,
      days: s.plan.days,
      ledger: s.sim.ledger,
      taxes: s.sim.taxes,
      commute: s.sim.commute,
      life: s.sim.life,
      events: s.sim.events,
    }
  }

  function summary(s: Scenario) {
    return {
      scenarioId: s.id,
      label: s.label,
      savingsCents: s.sim.ledger.savingsCents,
      p90Minutes: s.sim.commute.p90Minutes,
      lateDays: s.sim.commute.lateDays,
      worstBalanceCents: s.sim.ledger.worstBalanceCents,
      rentCents: s.sim.rentCents,
      outings: s.sim.life.outings,
    }
  }

  function ensemble(plan: Plan, runs: number) {
    const savings: number[] = [],
      p90: number[] = []
    let negative = 0
    for (let i = 0; i < runs; i++) {
      const sim = simulate({ ...plan, seed: plan.seed + i * 977 })
      savings.push(sim.ledger.savingsCents)
      p90.push(sim.commute.p90Minutes)
      if (sim.ledger.negativeDays > 0) negative++
    }
    return { savings: savings.sort((a, b) => a - b), p90: p90.sort((a, b) => a - b), negative }
  }

  function basePlan(city: City, listingId: string, a: Partial<Plan>): Plan {
    return {
      city: city.id,
      listingId,
      mode: a.mode ?? 'transit',
      departMin: a.departMin ?? 510,
      outingsPerWeek: a.outingsPerWeek ?? 2,
      foodCents: a.foodCents ?? city.foodCents,
      days: a.days ?? 90,
      seed: a.seed ?? seed,
      disruptions: [],
      interventions: [],
    }
  }

  const handlers = {
    get_context: (): ToolResults['get_context'] => ({
      persona: {
        id: persona.id,
        label: persona.label,
        status: persona.status,
        household,
        constraints: persona.constraints,
      },
      opportunities: CITIES.map((c) => ({
        id: `${c.id}-intern`,
        city: c.id,
        cityName: c.name,
        company: c.company,
        role: c.role,
        startDate: '2027-06-07',
        days: 90,
        hourlyCents: c.hourlyCents,
        hoursPerWeek: 40,
        office: { lon: c.office[0], lat: c.office[1] },
      })),
      cities: CITIES.map((c) => ({ id: c.id, name: c.name, listings: perCity, transitLines: c.transitLines })),
      horizonDays: 90,
    }),

    search_listings: (a: ToolArgs['search_listings']): ToolResults['search_listings'] => {
      const city = cityOf(a.city)
      const mode = a.mode ?? 'transit'
      const depart = a.departMin ?? 510
      const all = listingsOf(city).map((l) => {
        if (mode === 'transit' && depart === 510) return l
        const t = trip(city, [l.lon, l.lat], city.office, mode, depart, 'clear')
        return { ...l, commuteMin: t.minutes, commuteMode: mode }
      })
      const matched = all.filter(
        (l) =>
          (a.maxRentCents === undefined || l.rentCents <= a.maxRentCents) &&
          (a.minRentCents === undefined || l.rentCents >= a.minRentCents) &&
          (!a.kinds?.length || a.kinds.includes(l.kind)) &&
          (!a.privateOnly || l.private) &&
          (a.maxCommuteMin === undefined || l.commuteMin <= a.maxCommuteMin) &&
          (!a.near?.length || a.near.every((k) => (l.nearby[k] ?? 0) > 0)),
      )
      const sort = a.sort ?? 'score'
      matched.sort((x, y) =>
        sort === 'rent'
          ? x.rentCents - y.rentCents || x.id.localeCompare(y.id)
          : sort === 'commute'
            ? x.commuteMin - y.commuteMin || x.id.localeCompare(y.id)
            : y.score - x.score || x.rentCents - y.rentCents,
      )
      const returned = matched.slice(0, a.limit ?? 8)
      return { city: city.id, total: all.length, matched: matched.length, returned: returned.length, listings: returned }
    },

    commute: (a: ToolArgs['commute']): ToolResults['commute'] => {
      const city = cityOf(a.city)
      const depart = a.departMin ?? 510
      const t = trip(city, pointOf(city, a.from), pointOf(city, a.to), a.mode, depart, a.weather ?? 'clear')
      return {
        city: city.id,
        mode: a.mode,
        departMin: depart,
        arriveMin: Math.round(depart + t.minutes),
        minutes: t.minutes,
        p90Minutes: t.p90,
        costCents: t.cost,
        meters: t.meters,
        transfers: t.transfers,
        legs: t.legs,
      }
    },

    isochrone: (a: ToolArgs['isochrone']): ToolResults['isochrone'] => {
      const city = cityOf(a.city)
      const origin = pointOf(city, a.origin)
      const speed = { walk: 80, bike: 230, transit: 330, car: 380, 'bike+transit': 360, ride: 380 }[a.mode]
      const overhead = a.mode === 'transit' || a.mode === 'bike+transit' ? 9 : a.mode === 'car' || a.mode === 'ride' ? 7 : 0
      const radius = Math.max(150, (a.minutes - overhead) * speed) / 1.3
      const random = rng(Math.round(origin[0] * 1e4) ^ Math.round(origin[1] * 1e4) ^ a.minutes)
      const kx = 111_320 * Math.cos((origin[1] * Math.PI) / 180)
      const ring: [number, number][] = []
      const local: [number, number][] = []
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2
        const r = radius * (0.72 + random() * 0.38)
        const x = Math.cos(angle) * r,
          y = Math.sin(angle) * r
        local.push([x, y])
        ring.push([Math.round((origin[0] + x / kx) * 1e5) / 1e5, Math.round((origin[1] + y / 110_540) * 1e5) / 1e5])
      }
      let area = 0
      for (let i = 0; i < local.length; i++) {
        const [x1, y1] = local[i],
          [x2, y2] = local[(i + 1) % local.length]
        area += x1 * y2 - x2 * y1
      }
      const areaKm2 = round3(Math.abs(area) / 2 / 1e6)
      const inside = (p: [number, number]) => {
        let hit = false
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i],
            [xj, yj] = ring[j]
          if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit
        }
        return hit
      }
      const density: Partial<Record<PoiKind, number>> = { grocery: 1.2, cafe: 4.1, gym: 0.9, park: 1.4, transit: 3.2, clinic: 0.5, library: 0.2 }
      return {
        city: city.id,
        mode: a.mode,
        minutes: a.minutes,
        areaKm2,
        ring,
        listingsInside: listingsOf(city).filter((l) => inside([l.lon, l.lat])).length,
        poisInside: Object.fromEntries(Object.entries(density).map(([k, d]) => [k, Math.round(areaKm2 * d!)])),
      }
    },

    simulate_scenario: (a: ToolArgs['simulate_scenario']): ToolResults['simulate_scenario'] => {
      const city = cityOf(a.city)
      if (a.opportunityId && a.opportunityId !== `${city.id}-intern`) throw new Error(`unknown opportunity "${a.opportunityId}"`)
      const listingId = a.listingId ?? listingsOf(city).slice().sort((x, y) => y.score - x.score)[0].id
      listing(city, listingId)
      const plan = basePlan(city, listingId, {
        mode: a.mode,
        departMin: a.departMin,
        outingsPerWeek: a.outingsPerWeek,
        foodCents: a.foodCentsPerMonth,
        days: a.days,
        seed: a.seed,
      })
      return simulateView(store(a.label ?? `${listingId} by ${plan.mode}`, plan))
    },

    compare_scenarios: (a: ToolArgs['compare_scenarios']): ToolResults['compare_scenarios'] => {
      const list = a.scenarioIds.map(scenario)
      const rows = list.map(summary)
      const metrics = ['savingsCents', 'p90Minutes', 'lateDays', 'worstBalanceCents', 'rentCents', 'outings'] as const
      const deltas = rows.slice(1).flatMap((row) =>
        metrics.map((metric) => ({
          metric,
          fromId: rows[0].scenarioId,
          toId: row.scenarioId,
          from: rows[0][metric],
          to: row[metric],
          delta: row[metric] - rows[0][metric],
        })),
      )
      const best = (f: (r: (typeof rows)[number]) => number) => rows.slice().sort((x, y) => f(y) - f(x))[0].scenarioId
      return {
        scenarios: rows,
        deltas,
        best: { savings: best((r) => r.savingsCents), commute: best((r) => -r.p90Minutes), risk: best((r) => r.worstBalanceCents) },
      }
    },

    run_ensemble: (a: ToolArgs['run_ensemble']): ToolResults['run_ensemble'] => {
      const s = scenario(a.scenarioId)
      const runs = a.runs ?? 64
      const e = ensemble(s.plan, runs)
      const mean = Math.round(e.savings.reduce((x, y) => x + y, 0) / runs)
      return {
        scenarioId: s.id,
        runs,
        savingsCents: {
          p10: quantile(e.savings, 0.1),
          p50: quantile(e.savings, 0.5),
          p90: quantile(e.savings, 0.9),
          mean,
          min: e.savings[0],
          max: e.savings[runs - 1],
        },
        p90CommuteMinutes: { p10: quantile(e.p90, 0.1), p50: quantile(e.p90, 0.5), p90: quantile(e.p90, 0.9) },
        probabilityNegative: round3(e.negative / runs),
        probabilityBelowGoal:
          a.goalSavingsCents === undefined ? null : round3(e.savings.filter((v) => v < a.goalSavingsCents!).length / runs),
      }
    },

    optimize_plan: (a: ToolArgs['optimize_plan']): ToolResults['optimize_plan'] => {
      const city = cityOf(a.city)
      const c = a.constraints ?? {}
      const candidates = listingsOf(city)
        .filter((l) => (c.maxRentCents === undefined || l.rentCents <= c.maxRentCents) && (!c.privateOnly || l.private))
        .sort((x, y) => y.score - x.score)
        .slice(0, 18)
      const modes: TravelMode[] = c.modes ?? (persona.constraints.includes('no car') ? ['transit', 'bike', 'walk'] : ['transit', 'bike', 'car', 'walk'])
      type Row = { plan: Plan; sim: SimResult; l: Listing; neg: number; social: number }
      const rows: Row[] = []
      let evaluated = 0
      for (const l of candidates)
        for (const mode of modes) {
          if (mode === 'walk' && metres([l.lon, l.lat], city.office) > 3500) continue
          for (const departMin of [480, 510]) {
            const plan = basePlan(city, l.id, { mode, departMin })
            const sim = simulate(plan)
            evaluated++
            if (c.minSavingsCents !== undefined && sim.ledger.savingsCents < c.minSavingsCents) continue
            if (c.maxP90CommuteMin !== undefined && sim.commute.p90Minutes > c.maxP90CommuteMin) continue
            const e = ensemble(plan, 8)
            rows.push({ plan, sim, l, neg: e.negative / 8, social: (l.nearby.restaurant ?? 0) + (l.nearby.cafe ?? 0) })
          }
        }
      const value = (r: Row, o: Objective) =>
        o === 'savings' ? r.sim.ledger.savingsCents : o === 'commute' ? -r.sim.commute.p90Minutes : o === 'space' ? r.l.sqft : o === 'social' ? r.social : -r.neg
      const dominated = (x: Row) =>
        rows.some(
          (y) => y !== x && a.objectives.every((o) => value(y, o) >= value(x, o)) && a.objectives.some((o) => value(y, o) > value(x, o)),
        )
      const front = rows.filter((r) => !dominated(r))
      const span = (o: Objective) => {
        const vs = front.map((r) => value(r, o))
        return [Math.min(...vs), Math.max(...vs)] as const
      }
      const spans = Object.fromEntries(a.objectives.map((o) => [o, span(o)])) as Record<Objective, readonly [number, number]>
      const utility = (r: Row) =>
        a.objectives.reduce((s, o) => {
          const [lo, hi] = spans[o]
          return s + (hi > lo ? (value(r, o) - lo) / (hi - lo) : 1)
        }, 0)
      front.sort((x, y) => utility(y) - utility(x) || x.l.id.localeCompare(y.l.id) || x.plan.mode.localeCompare(y.plan.mode))
      const kept = front.slice(0, a.limit ?? 6).map((r, i) => {
        const s = store(`${r.l.title} by ${r.plan.mode}, leave ${Math.floor(r.plan.departMin / 60)}:${String(r.plan.departMin % 60).padStart(2, '0')}`, r.plan)
        return {
          scenarioId: s.id,
          label: s.label,
          listingId: r.l.id,
          mode: r.plan.mode,
          departMin: r.plan.departMin,
          savingsCents: s.sim.ledger.savingsCents,
          p90Minutes: s.sim.commute.p90Minutes,
          sqft: r.l.sqft,
          outings: s.sim.life.outings,
          probabilityNegative: round3(r.neg),
          rank: i + 1,
        }
      })
      return {
        evaluated,
        feasible: rows.length,
        objectives: a.objectives,
        front: kept,
        recommendedScenarioId: kept[0]?.scenarioId ?? null,
      }
    },

    inject_disruption: (a: ToolArgs['inject_disruption']): ToolResults['inject_disruption'] => {
      const base = scenario(a.scenarioId)
      if (a.day > base.plan.days) throw new Error(`day ${a.day} is after the end of the season (${base.plan.days} days)`)
      const disruption = {
        kind: a.kind,
        day: a.day,
        durationDays: a.durationDays ?? DEFAULT_DURATION[a.kind],
        severity: a.severity ?? 0.5,
      }
      const plan: Plan = { ...base.plan, disruptions: [...base.plan.disruptions, disruption] }
      const s = store(`${base.label} + ${a.kind} on day ${a.day}`, plan, base.id)
      const b = base.sim,
        d = s.sim
      return {
        scenarioId: s.id,
        baseScenarioId: base.id,
        disruption: { ...disruption, description: DISRUPTION_TEXT[a.kind] },
        impact: {
          savingsDeltaCents: d.ledger.savingsCents - b.ledger.savingsCents,
          savingsCents: d.ledger.savingsCents,
          worstBalanceCents: d.ledger.worstBalanceCents,
          negativeDays: d.ledger.negativeDays,
          lateDaysDelta: d.commute.lateDays - b.commute.lateDays,
          p90DeltaMinutes: d.commute.p90Minutes - b.commute.p90Minutes,
          extraCostCents: d.ledger.travelCents + d.ledger.otherCents + d.rentCents - (b.ledger.travelCents + b.ledger.otherCents + b.rentCents),
        },
      }
    },

    propose_recovery: (a: ToolArgs['propose_recovery']): ToolResults['propose_recovery'] => {
      const disrupted = scenario(a.scenarioId)
      const last = disrupted.plan.disruptions.at(-1)
      if (!last) throw new Error(`scenario "${a.scenarioId}" has no disruption; call inject_disruption first`)
      const day = last.day
      const options: Record<DisruptionKind, InterventionKind[]> = {
        transit_outage: ['change_mode', 'shift_departure', 'cut_budget', 'side_income'],
        rent_increase: ['move_home', 'side_income', 'cut_budget', 'emergency_loan'],
        hours_cut: ['side_income', 'cut_budget', 'emergency_loan', 'move_home'],
        medical_bill: ['emergency_loan', 'cut_budget', 'side_income'],
        car_repair: ['emergency_loan', 'change_mode', 'cut_budget', 'side_income'],
        storm: ['shift_departure', 'cut_budget', 'side_income'],
        roommate_leaves: ['move_home', 'side_income', 'cut_budget'],
        job_delay: ['emergency_loan', 'cut_budget', 'move_home'],
        heat_wave: ['shift_departure', 'work_from_home'],
        repair_bill: ['emergency_loan', 'cut_budget'],
        job_loss: ['side_income', 'emergency_loan', 'cut_budget', 'move_home'],
        bike_theft: ['buy_bike', 'change_mode'],
        paperwork_delay: ['emergency_loan', 'cut_budget', 'defer_obligations'],
      }
      const detail: Record<InterventionKind, [string, number]> = {
        change_mode: ['Switch to cycling while the disruption lasts (bike share pass)', 2_000],
        shift_departure: ['Leave 20 minutes earlier', 0],
        cut_budget: ['Cut two outings a week', 0],
        side_income: ['Pick up six extra paid hours a week', 0],
        work_from_home: ['Work from home two days a week', 0],
        buy_bike: ['Buy a used bike', 40_000],
        emergency_loan: ['Bridge the gap with an $800 emergency loan', 2_000],
        defer_obligations: ['Defer obligations for 30 days', 0],
        move_home: ['Move to a cheaper listing with a similar commute', 0],
      }
      const allowed = options[last.kind].filter((k) => !a.avoid?.includes(k))
      const combos: InterventionKind[][] = [...allowed.map((k) => [k])]
      for (let i = 0; i < allowed.length; i++) for (let j = i + 1; j < allowed.length; j++) combos.push([allowed[i], allowed[j]])
      const evaluated = combos
        .map((kinds) => {
          const interventions = kinds.map((kind) => ({ kind, day, detail: detail[kind][0], costCents: detail[kind][1] }))
          const cost = interventions.reduce((s, i) => s + i.costCents, 0)
          if (a.budgetCents !== undefined && cost > a.budgetCents) return null
          const plan: Plan = { ...disrupted.plan, interventions }
          return { kinds, interventions, plan, sim: simulate(plan) }
        })
        .filter((x): x is NonNullable<typeof x> => !!x)
      evaluated.sort(
        (x, y) =>
          y.sim.ledger.savingsCents - x.sim.ledger.savingsCents ||
          y.sim.ledger.worstBalanceCents - x.sim.ledger.worstBalanceCents ||
          x.kinds.length - y.kinds.length,
      )
      const plans = evaluated.slice(0, a.maxPlans ?? 3).map((e) => {
        const s = store(`${disrupted.label} + ${e.kinds.join(' + ')}`, e.plan, disrupted.id)
        return {
          planId: `R${nextPlan++}`,
          scenarioId: s.id,
          title: e.interventions.map((i) => i.detail).join('; '),
          interventions: e.interventions,
          savingsCents: s.sim.ledger.savingsCents,
          recoveredCents: s.sim.ledger.savingsCents - disrupted.sim.ledger.savingsCents,
          worstBalanceCents: s.sim.ledger.worstBalanceCents,
          p90Minutes: s.sim.commute.p90Minutes,
          lateDays: s.sim.commute.lateDays,
          feasible: s.sim.ledger.negativeDays === 0,
        }
      })
      return { scenarioId: disrupted.id, searched: evaluated.length, plans, recommendedPlanId: plans[0]?.planId ?? null }
    },

    explain_ledger: (a: ToolArgs['explain_ledger']): ToolResults['explain_ledger'] => {
      const s = scenario(a.scenarioId)
      const fromDay = a.month ? (a.month - 1) * 30 + 1 : 1
      const toDay = a.month ? Math.min(s.plan.days, a.month * 30) : s.plan.days
      if (fromDay > s.plan.days) throw new Error(`month ${a.month} is after the end of the season`)
      const groups = new Map<string, { category: LedgerCategory; label: string; amountCents: number; count: number; rule: string }>()
      for (const t of s.sim.txns) {
        if (t.day < fromDay || t.day > toDay || (a.category && t.category !== a.category)) continue
        const key = `${t.category}|${t.label}`
        const g = groups.get(key) ?? { category: t.category, label: t.label, amountCents: 0, count: 0, rule: t.rule }
        g.amountCents += t.amount
        g.count++
        groups.set(key, g)
      }
      const lines = [...groups.values()].sort((x, y) => Math.abs(y.amountCents) - Math.abs(x.amountCents))
      const inflow = lines.filter((l) => l.amountCents > 0).reduce((x, l) => x + l.amountCents, 0)
      const outflow = -lines.filter((l) => l.amountCents < 0).reduce((x, l) => x + l.amountCents, 0)
      return {
        scenarioId: s.id,
        period: { fromDay, toDay },
        lines,
        totals: { inflowCents: inflow, outflowCents: outflow, netCents: inflow - outflow },
        taxes: s.sim.taxes,
      }
    },
  }

  return bindToolbox({ id: 'mock', label: 'Mock toolbox (synthetic data, not the simulation engine)', synthetic: true }, handlers)
}
