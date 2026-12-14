import { RATES, type Rate } from './finance'
import { local, type City, type XY } from './offers'
import type { Persona } from './people'

/** City-level rules and tariffs the state-keyed RATES table (./finance) cannot express, in the same Rate shape.
 * The original engine (./sim, ./offers) keeps its historical fares; the REACH engine (./route, ./life) reads these. */
const r = <T>(value: T, unit: string, year: number, basis: string, confidence: Rate['confidence']): Rate<T> => ({
  value,
  unit,
  year,
  basis,
  confidence,
})

/** Transit fare per paid boarding (cents) and the minutes after it in which further boardings are free. Cities
 * without a row use the catalogue's fare and RATES.transferWindow. */
export const FARES: Partial<Record<City, Rate<{ fare: number; window: number }>>> = {
  seattle: r(
    { fare: 300, window: 120 },
    'cents per boarding; transfer window minutes',
    2026,
    'King County Metro adult fare $3.00 since 2025-09-01, two-hour ORCA transfer window (per the tax verifier’s sources, 2026-12-12). Sound Transit Link fares are distance-based and not modelled.',
    'verify',
  ),
  dallas: r(
    { fare: 300, window: 180 },
    'cents per boarding; transfer window minutes',
    2026,
    'DART local fare is a $3 3-Hour Pass since 2025-03-01 (https://dartdaily.dart.org/home/agency-implements-new-fares-in-2025, per the tax verifier), so boardings within three hours are free.',
    'verify',
  ),
  nyc: r(
    { fare: 300, window: 120 },
    'cents per boarding; transfer window minutes',
    2026,
    'MTA subway and local bus fare $3.00 with OMNY; one free transfer within two hours, simplified to every boarding in the window.',
    'verify',
  ),
}

/** Security deposits where a city rule is stricter than its state's (RATES.depositCapMonths is by state). */
export interface DepositRule {
  /** Deposit plus non-refundable move-in fees at most this many months of rent. */
  months: number
  /** Move-in fees (screening included) at most this share of the first month's rent. */
  feeShare: number
  /** Renters with no US credit history: what replaces a larger deposit, which the rule forbids. */
  noCredit: 'guarantor'
}
export const DEPOSITS: Partial<Record<City, Rate<DepositRule>>> = {
  seattle: r(
    { months: 1, feeShare: 0.1, noCredit: 'guarantor' },
    'months of rent; share of first month; no-credit alternative',
    2026,
    'Seattle Municipal Code 7.24: security deposit plus move-in fees may not exceed one month’s rent and move-in fees may not exceed 10 % of the first month’s rent (seattle.gov SDCI "Move-In Charges", per the tax verifier 2026-12-12). ASSUMPTION: a renter with no US credit history, who elsewhere is asked for half a month more deposit, here pays a one-off institutional guarantor fee (RATES.guarantorFee) instead; Seattle’s instalment-payment right for deposits is not modelled.',
    'verify',
  ),
}

/** Ride-hail surcharges charged by geography: a trip that begins, ends or passes through the zone pays it. */
export interface RideZone {
  name: string
  /** Cents per trip. */
  charge: number
  /** Polygon, lon/lat. */
  polygon: XY[]
}
const manhattanWest: XY[] = [
  [-74.019, 40.7005],
  [-74.017, 40.712],
  [-74.013, 40.727],
  [-74.011, 40.742],
  [-74.0075, 40.754],
  [-73.9993, 40.7617],
]
const manhattanEast: XY[] = [
  [-73.968, 40.748],
  [-73.972, 40.743],
  [-73.974, 40.735],
  [-73.975, 40.728],
  [-73.977, 40.718],
  [-73.99, 40.708],
  [-74.0, 40.7065],
  [-74.012, 40.7005],
]
export const RIDE_ZONES: Partial<Record<City, Rate<RideZone[]>>> = {
  nyc: r(
    [
      {
        name: 'Manhattan south of 96th Street (state congestion surcharge)',
        charge: 275,
        polygon: [...manhattanWest, [-73.9915, 40.7712], [-73.9853, 40.781], [-73.975, 40.7955], [-73.943, 40.784], [-73.948, 40.771], [-73.958, 40.759], ...manhattanEast],
      },
      {
        name: 'Congestion Relief Zone, Manhattan south of and including 60th Street',
        charge: 150,
        polygon: [...manhattanWest, [-73.9905, 40.773], [-73.959, 40.76], ...manhattanEast],
      },
    ],
    'cents per ride-hail trip touching the zone',
    2026,
    'The $2.75 surcharge applies to for-hire trips that begin, end or pass through Manhattan south of 96th St and the $1.50 charge to app-based trips to, from, within or through Manhattan south of and including 60th St (sources in RATES.rideHail). The polygons are AUTHORED approximations of the shoreline and street lines (about 100 m); a trip pays when any point of its routed path lies inside. FDR Drive and West Side Highway exemptions are not modelled.',
    'estimate',
  ),
}
/** Zones in local metres around a city centre. */
export function zonesFor(city: City, center: XY): { name: string; charge: number; polygon: XY[] }[] {
  return (RIDE_ZONES[city]?.value ?? []).map((z) => ({ ...z, polygon: z.polygon.map((p) => local(center, p)) }))
}
export function inside(q: XY, p: readonly XY[]) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > q[1] !== p[j][1] > q[1] && q[0] < ((p[j][0] - p[i][0]) * (q[1] - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
      c = !c
  return c
}

/** What a renter's US credit standing changes at move-in. Read by ./life (deposit, guarantor, applications). */
export interface CreditTerms {
  tier: 'none' | 'poor' | 'fair' | 'good' | 'very good'
  /** Extra months of rent asked as deposit where no state or city cap applies. */
  extraDepositMonths: number
  /** Where a cap forbids a larger deposit: pay a one-off institutional guarantor fee (RATES.guarantorFee). */
  guarantor: boolean
  /** Applications (each with its screening fee) until a landlord approves. */
  applications: number
}
export const CREDIT = r(
  {
    none: { tier: 'none', extraDepositMonths: RATES.noCreditDeposit.value, guarantor: true, applications: 2 } as CreditTerms,
    /** Has a US credit history but no score given: treated as fair. */
    unscored: 'fair' as CreditTerms['tier'],
    bands: [
      { min: 740, tier: 'very good', extraDepositMonths: 0, guarantor: false, applications: 1 },
      { min: 670, tier: 'good', extraDepositMonths: 0, guarantor: false, applications: 1 },
      { min: 580, tier: 'fair', extraDepositMonths: 0.25, guarantor: false, applications: 2 },
      { min: 0, tier: 'poor', extraDepositMonths: 1, guarantor: true, applications: 3 },
    ] as CreditTerms[] & { min: number }[],
  },
  'months of rent; guarantor where deposits are capped; applications until approved',
  2026,
  'Score bands follow FICO’s published ranges (300–579 poor, 580–669 fair, 670–739 good, 740+ very good). AUTHORED ASSUMPTIONS, not data: landlords ask half a month more security from renters with no US credit history (RATES.noCreditDeposit), a quarter month from fair scores and a month from poor ones, and approve good scores on the first application, fair or unscored ones on the second, poor ones on the third; where a state or city cap forbids the larger deposit, no-history and poor-credit renters pay an institutional guarantor instead. A history of "none" overrides any score.',
  'estimate',
)
/** Move-in terms for a persona: history "none" is the no-credit path; otherwise the score's band. */
export function creditTerms(persona: Pick<Persona, 'credit'>): CreditTerms {
  const { history, score } = persona.credit
  if (history === 'none') return CREDIT.value.none
  const bands = CREDIT.value.bands as (CreditTerms & { min: number })[]
  const band = score === null ? bands.find((b) => b.tier === CREDIT.value.unscored)! : bands.find((b) => score >= b.min)!
  return { tier: band.tier, extraDepositMonths: band.extraDepositMonths, guarantor: band.guarantor, applications: band.applications }
}

/** Named modelling assumptions of the decision engine for the interface's assumptions table (RATES rows are in
 * finance.assumptions()). Every one is authored, not fitted or verified, unless its basis says otherwise. */
export interface Assumption {
  key: string
  title: string
  text: string
  where: string
  confidence: Rate['confidence']
}
export const ENGINE_ASSUMPTIONS: Assumption[] = [
  {
    key: 'nyc-residency',
    title: 'New York City residency',
    text: 'Anyone living in New York City is taxed as a city resident, including a ten-week intern who may not be a resident for tax purposes. Open question left by the tax verifier; the behaviour is kept.',
    where: 'life.ts (TaxProfile.nyc)',
    confidence: 'estimate',
  },
  {
    key: 'hazards',
    title: 'Unexpected events',
    text: 'Per-seed unexpected events (medical and repair bills, transit outages, cut hours, job loss, a housemate leaving, bike theft, car breakdown, late start, authorisation delay) are drawn from authored annual rates, matched across plans.',
    where: 'hazards.ts (HAZARDS)',
    confidence: 'estimate',
  },
  {
    key: 'objectives',
    title: 'What the optimiser maximises',
    text: 'Money kept counts deposits still held as yours and loans still owed against you; travel is every trip, not only the commute; wellbeing is the engine’s 0–1 index; space is m² per person; the cash cushion is the 10th-percentile lowest balance over matched seeds.',
    where: 'optimize.ts (OBJECTIVES)',
    confidence: 'estimate',
  },
  {
    key: 'preferences',
    title: 'How answers become weights',
    text: 'Choices between two lives update a belief over trade-off weights through an authored response model (logistic in the utility gap, 10 % lapses), not one fitted to anyone’s answers.',
    where: 'prefer.ts (RESPONSE)',
    confidence: 'estimate',
  },
  {
    key: 'life-cost',
    title: 'Cost of a recovery plan',
    text: 'Recovery plans are ranked by losses versus the undisrupted life in units of $1,000, 10 minutes a day of travel, 0.05 wellbeing and 5 m² per person, plus 0.25 per change to daily life; moving takes 14 days to arrange and side work 7.',
    where: 'recovery.ts (LIFE_COST, LEAD)',
    confidence: 'estimate',
  },
  {
    key: 'recovery-goals',
    title: 'What recovery restores',
    text: 'Unless the person sets goals, recovery keeps cash above zero (or above the undisrupted plan’s own lowest point when that is already negative), the bad-day commute within 15 minutes of the undisrupted one, and late arrivals at most 10 % of office days.',
    where: 'recovery.ts (RecoveryGoals)',
    confidence: 'estimate',
  },
  {
    key: 'seattle-deposits',
    title: 'Seattle deposits',
    text: DEPOSITS.seattle!.basis,
    where: 'rules.ts (DEPOSITS)',
    confidence: 'verify',
  },
  {
    key: 'nyc-ride-zones',
    title: 'New York ride-hail surcharges',
    text: RIDE_ZONES.nyc!.basis,
    where: 'rules.ts (RIDE_ZONES)',
    confidence: 'estimate',
  },
  {
    key: 'credit',
    title: 'Credit score at move-in',
    text: CREDIT.basis,
    where: 'rules.ts (CREDIT, creditTerms)',
    confidence: 'estimate',
  },
  {
    key: 'workplace',
    title: 'Custom workplaces',
    text: 'A custom opportunity’s office is routed to as given, snapped to the nearest street of the city’s connected street graph (a warning says how far the snap moved it); the scenario’s office parking price still applies.',
    where: 'metro.ts (workplace)',
    confidence: 'estimate',
  },
  {
    key: 'fares',
    title: 'Transit fares',
    text: 'The REACH engine uses current fares (Seattle and Dallas $3.00, Dallas with a three-hour pass; New York $3.00); the original engine keeps the historical fares its tests and case study were measured with. San Francisco and Chicago fares are approximate.',
    where: 'rules.ts (FARES), cities.ts',
    confidence: 'verify',
  },
]
