import type { JSONSchema, Tool, ToolContext, Toolbox, ToolSpec } from './types'

/**
 * The tool surface every agent sees. Handlers are bound later: the mock toolbox for tests and
 * the demo, the simulation engine in production. Money is integer cents, time of day is minutes
 * after midnight, distances are metres, coordinates are [lon, lat] degrees.
 */

export type TravelMode = 'walk' | 'bike' | 'transit' | 'car' | 'bike+transit' | 'ride'
export type ListingKind = 'studio' | 'one-bed' | 'shared' | 'room' | 'two-bed' | 'three-bed' | 'house'
export type PoiKind =
  | 'grocery'
  | 'gym'
  | 'cafe'
  | 'restaurant'
  | 'bar'
  | 'park'
  | 'school'
  | 'clinic'
  | 'pharmacy'
  | 'library'
  | 'transit'
export type Objective = 'savings' | 'commute' | 'space' | 'social' | 'risk' | 'wellbeing'
export type DisruptionKind =
  | 'transit_outage'
  | 'rent_increase'
  | 'hours_cut'
  | 'medical_bill'
  | 'car_repair'
  | 'storm'
  | 'roommate_leaves'
  | 'job_delay'
  | 'heat_wave'
  | 'repair_bill'
  | 'job_loss'
  | 'bike_theft'
  | 'paperwork_delay'
export type InterventionKind =
  | 'change_mode'
  | 'move_home'
  | 'cut_budget'
  | 'side_income'
  | 'shift_departure'
  | 'work_from_home'
  | 'buy_bike'
  | 'emergency_loan'
  | 'defer_obligations'
export type LedgerCategory = 'income' | 'tax' | 'housing' | 'food' | 'travel' | 'fun' | 'bills' | 'shock'

export const TRAVEL_MODES: TravelMode[] = ['walk', 'bike', 'transit', 'car', 'bike+transit', 'ride']
export const LISTING_KINDS: ListingKind[] = ['studio', 'one-bed', 'shared', 'room', 'two-bed', 'three-bed', 'house']
export const POI_KINDS: PoiKind[] = [
  'grocery',
  'gym',
  'cafe',
  'restaurant',
  'bar',
  'park',
  'school',
  'clinic',
  'pharmacy',
  'library',
  'transit',
]
export const OBJECTIVES: Objective[] = ['savings', 'commute', 'space', 'social', 'risk', 'wellbeing']
export const DISRUPTIONS: DisruptionKind[] = [
  'transit_outage',
  'rent_increase',
  'hours_cut',
  'medical_bill',
  'car_repair',
  'storm',
  'roommate_leaves',
  'job_delay',
  'heat_wave',
  'repair_bill',
  'job_loss',
  'bike_theft',
  'paperwork_delay',
]
export const INTERVENTIONS: InterventionKind[] = [
  'change_mode',
  'move_home',
  'cut_budget',
  'side_income',
  'shift_departure',
  'work_from_home',
  'buy_bike',
  'emergency_loan',
  'defer_obligations',
]
export const LEDGER_CATEGORIES: LedgerCategory[] = ['income', 'tax', 'housing', 'food', 'travel', 'fun', 'bills', 'shock']

export type Place = { listingId: string } | { lon: number; lat: number } | 'office'

export interface ToolArgs {
  get_context: Record<string, never>
  search_listings: {
    city: string
    maxRentCents?: number
    minRentCents?: number
    kinds?: ListingKind[]
    privateOnly?: boolean
    maxCommuteMin?: number
    mode?: TravelMode
    departMin?: number
    near?: PoiKind[]
    sort?: 'score' | 'rent' | 'commute'
    limit?: number
  }
  commute: {
    city: string
    from: Place
    to?: Place
    mode: TravelMode
    departMin?: number
    weather?: 'clear' | 'rain' | 'snow' | 'storm' | 'heat'
    day?: number
  }
  isochrone: { city: string; origin: Place; mode: TravelMode; minutes: number; departMin?: number }
  simulate_scenario: {
    city: string
    opportunityId?: string
    listingId?: string
    mode?: TravelMode
    departMin?: number
    outingsPerWeek?: number
    foodCentsPerMonth?: number
    label?: string
    days?: number
    seed?: number
  }
  compare_scenarios: { scenarioIds: string[] }
  run_ensemble: { scenarioId: string; runs?: number; goalSavingsCents?: number; hazards?: boolean }
  optimize_plan: {
    city: string
    objectives: Objective[]
    constraints?: {
      maxRentCents?: number
      minSavingsCents?: number
      maxP90CommuteMin?: number
      privateOnly?: boolean
      modes?: TravelMode[]
    }
    limit?: number
  }
  inject_disruption: {
    scenarioId: string
    kind: DisruptionKind
    day: number
    durationDays?: number
    severity?: number
  }
  propose_recovery: { scenarioId: string; maxPlans?: number; budgetCents?: number; avoid?: InterventionKind[] }
  explain_ledger: { scenarioId: string; month?: number; category?: LedgerCategory }
}

export interface Listing {
  id: string
  title: string
  neighborhood: string
  kind: ListingKind
  private: boolean
  bedrooms: number
  sqft: number
  rentCents: number
  depositCents: number
  utilitiesCents: number
  lon: number
  lat: number
  commuteMin: number
  commuteMode: TravelMode
  nearby: Partial<Record<PoiKind, number>>
  score: number
}

export interface Ledger {
  grossCents: number
  taxCents: number
  netIncomeCents: number
  rentCents: number
  depositCents: number
  utilitiesCents: number
  foodCents: number
  travelCents: number
  funCents: number
  otherCents: number
  savingsCents: number
  worstBalanceCents: number
  negativeDays: number
}

export interface Taxes {
  federalCents: number
  stateCents: number
  localCents: number
  ficaCents: number
  exemptions: string[]
}

export interface ScenarioSummary {
  scenarioId: string
  label: string
  savingsCents: number
  p90Minutes: number
  lateDays: number
  worstBalanceCents: number
  rentCents: number
  outings: number
}

export interface ToolResults {
  get_context: {
    persona: { id: string; label: string; status: string; household: number; constraints: string[] }
    opportunities: {
      id: string
      city: string
      cityName: string
      company: string
      role: string
      startDate: string
      days: number
      hourlyCents: number
      hoursPerWeek: number
      office: { lon: number; lat: number }
      /** Engine only: an opportunity the person defined (not in the catalogue). */
      custom?: boolean
    }[]
    cities: { id: string; name: string; listings: number; transitLines: number }[]
    horizonDays: number
    /** Engine only: the life the person is looking at; scenarioId is a simulated scenario other tools can use. */
    current?: {
      scenarioId: string | null
      city: string
      opportunityId: string
      listingId: string | null
      mode: TravelMode | null
      departMin: number | null
    }
  }
  search_listings: { city: string; total: number; matched: number; returned: number; listings: Listing[] }
  commute: {
    city: string
    mode: TravelMode
    departMin: number
    arriveMin: number
    minutes: number
    p90Minutes: number
    costCents: number
    meters: number
    transfers: number
    legs: { mode: string; minutes: number; meters: number; line?: string }[]
  }
  isochrone: {
    city: string
    mode: TravelMode
    minutes: number
    areaKm2: number
    ring: [number, number][]
    listingsInside: number
    poisInside: Partial<Record<PoiKind, number>>
  }
  simulate_scenario: {
    scenarioId: string
    label: string
    city: string
    listingId: string
    mode: TravelMode
    departMin: number
    days: number
    ledger: Ledger
    taxes: Taxes
    commute: { avgMinutes: number; p90Minutes: number; lateDays: number }
    life: { outings: number; freeHoursPerWorkday: number }
    events: { day: number; kind: string; detail: string }[]
  }
  compare_scenarios: {
    scenarios: ScenarioSummary[]
    deltas: { metric: string; fromId: string; toId: string; from: number; to: number; delta: number }[]
    best: { savings: string; commute: string; risk: string }
  }
  run_ensemble: {
    scenarioId: string
    runs: number
    savingsCents: { p10: number; p50: number; p90: number; mean: number; min: number; max: number }
    p90CommuteMinutes: { p10: number; p50: number; p90: number }
    probabilityNegative: number
    probabilityBelowGoal: number | null
    /** Engine only: whether unexpected events were sampled per run (authored hazard rates). */
    hazards?: boolean
  }
  optimize_plan: {
    evaluated: number
    feasible: number
    objectives: Objective[]
    front: {
      scenarioId: string
      label: string
      listingId: string
      mode: TravelMode
      departMin: number
      savingsCents: number
      p90Minutes: number
      sqft: number
      outings: number
      probabilityNegative: number
      rank: number
      /** Engine only: net worth change (cash saved + deposits still held − amounts still owed), cents. */
      moneyKeptCents?: number
    }[]
    recommendedScenarioId: string | null
    /** Engine only: why the recommended plan was chosen. */
    reason?: string
  }
  inject_disruption: {
    scenarioId: string
    baseScenarioId: string
    disruption: { kind: DisruptionKind; day: number; durationDays: number; severity: number; description: string }
    impact: {
      savingsDeltaCents: number
      savingsCents: number
      worstBalanceCents: number
      negativeDays: number
      lateDaysDelta: number
      p90DeltaMinutes: number
      extraCostCents: number
    }
  }
  propose_recovery: {
    scenarioId: string
    searched: number
    plans: {
      planId: string
      scenarioId: string
      title: string
      interventions: { kind: InterventionKind; day: number; detail: string; costCents: number }[]
      savingsCents: number
      recoveredCents: number
      worstBalanceCents: number
      p90Minutes: number
      lateDays: number
      feasible: boolean
      /** Engine only: plain-language reason and the share of matched seeds on which the plan still holds. */
      reason?: string
      robustness?: number
    }[]
    recommendedPlanId: string | null
    /** Engine only: false when no searched plan restores every goal; the message says what remains. */
    fullRecovery?: boolean
    message?: string
  }
  explain_ledger: {
    scenarioId: string
    period: { fromDay: number; toDay: number }
    lines: { category: LedgerCategory; label: string; amountCents: number; count: number; rule: string }[]
    totals: { inflowCents: number; outflowCents: number; netCents: number }
    taxes: Taxes
  }
}

export type ToolName = keyof ToolArgs

const cents = (description: string): JSONSchema => ({ type: 'integer', minimum: 0, description })
const city: JSONSchema = {
  type: 'string',
  pattern: '^[a-z][a-z0-9-]{1,31}$',
  description: 'City id from get_context, e.g. "seattle".',
}
const mode: JSONSchema = { type: 'string', enum: TRAVEL_MODES, description: 'Travel mode.' }
const departMin: JSONSchema = {
  type: 'integer',
  minimum: 0,
  maximum: 1439,
  description: 'Departure time in minutes after midnight (510 = 08:30).',
}
const scenarioId: JSONSchema = {
  type: 'string',
  minLength: 1,
  maxLength: 64,
  description: 'Scenario id returned by an earlier tool call.',
}
const place: JSONSchema = {
  anyOf: [
    { type: 'string', enum: ['office'], description: 'The opportunity office.' },
    {
      type: 'object',
      properties: { listingId: { type: 'string', minLength: 1, maxLength: 64 } },
      required: ['listingId'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        lon: { type: 'number', minimum: -180, maximum: 180 },
        lat: { type: 'number', minimum: -90, maximum: 90 },
      },
      required: ['lon', 'lat'],
      additionalProperties: false,
    },
  ],
  description: '"office", {"listingId": "..."} or {"lon": .., "lat": ..}.',
}
const object = (properties: Record<string, JSONSchema>, required: string[] = []): JSONSchema => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

export const TOOL_SPECS: Record<ToolName, ToolSpec> = {
  get_context: {
    name: 'get_context',
    description:
      'Who the person is and which opportunities and cities exist. Call this first when you do not already know the city ids, offices or pay.',
    schema: object({}),
  },
  search_listings: {
    name: 'search_listings',
    description:
      'Search housing listings in one city with filters; each listing carries rent, deposit, utilities (integer cents) and the commute to the office for the chosen mode. Call it whenever the user asks about homes, rent or neighbourhoods.',
    schema: object(
      {
        city,
        maxRentCents: cents('Monthly rent ceiling in cents (200000 = $2,000).'),
        minRentCents: cents('Monthly rent floor in cents.'),
        kinds: { type: 'array', items: { type: 'string', enum: LISTING_KINDS }, uniqueItems: true, maxItems: 4 },
        privateOnly: { type: 'boolean', description: 'Only homes without shared space.' },
        maxCommuteMin: { type: 'integer', minimum: 5, maximum: 120, description: 'Door-to-door commute ceiling.' },
        mode,
        departMin,
        near: {
          type: 'array',
          items: { type: 'string', enum: POI_KINDS },
          uniqueItems: true,
          maxItems: 6,
          description: 'Require at least one of each within 800 m in a straight line (about a 10-minute walk).',
        },
        sort: { type: 'string', enum: ['score', 'rent', 'commute'] },
        limit: { type: 'integer', minimum: 1, maximum: 25 },
      },
      ['city'],
    ),
  },
  commute: {
    name: 'commute',
    description:
      'Door-to-door trip between two places for one mode and departure time, with legs, cost and the 90th-percentile duration. Use it to check a specific home against the office.',
    schema: object(
      {
        city,
        from: place,
        to: place,
        mode,
        departMin,
        weather: { type: 'string', enum: ['clear', 'rain', 'snow', 'storm', 'heat'] },
        day: { type: 'integer', minimum: 1, maximum: 365, description: 'Simulation day, for day-specific service.' },
      },
      ['city', 'from', 'mode'],
    ),
  },
  isochrone: {
    name: 'isochrone',
    description:
      'Area reachable from a place within a time budget for one mode, with the listings and points of interest inside it.',
    schema: object(
      { city, origin: place, mode, minutes: { type: 'integer', minimum: 5, maximum: 90 }, departMin },
      ['city', 'origin', 'mode', 'minutes'],
    ),
  },
  simulate_scenario: {
    name: 'simulate_scenario',
    description:
      'Simulate one version of the season day by day (integer-cent ledger with modelled taxes, commutes, outings, seeded incidents). Returns a scenarioId for later comparison, ensembles, disruptions and ledger explanations.',
    schema: object(
      {
        city,
        opportunityId: { type: 'string', minLength: 1, maxLength: 64 },
        listingId: { type: 'string', minLength: 1, maxLength: 64 },
        mode,
        departMin,
        outingsPerWeek: { type: 'integer', minimum: 0, maximum: 7 },
        foodCentsPerMonth: cents('Monthly grocery budget in cents.'),
        label: { type: 'string', maxLength: 80 },
        days: { type: 'integer', minimum: 7, maximum: 365 },
        seed: { type: 'integer', minimum: 0, maximum: 2147483647 },
      },
      ['city'],
    ),
  },
  compare_scenarios: {
    name: 'compare_scenarios',
    description:
      'Side-by-side metrics of 2 to 4 simulated scenarios and the deltas from the first one. Use it instead of subtracting numbers yourself.',
    schema: object(
      { scenarioIds: { type: 'array', items: scenarioId, minItems: 2, maxItems: 4, uniqueItems: true } },
      ['scenarioIds'],
    ),
  },
  run_ensemble: {
    name: 'run_ensemble',
    description:
      'Monte Carlo band for a scenario: rerun it with matched seeds and report savings quantiles, commute quantiles and the probability of a negative balance.',
    schema: object(
      {
        scenarioId,
        runs: { type: 'integer', minimum: 8, maximum: 512 },
        goalSavingsCents: cents('Savings goal for the probability of falling short.'),
        hazards: {
          type: 'boolean',
          description: 'Also sample unexpected events (bills, outages, job loss) per run from authored annual rates (default true).',
        },
      },
      ['scenarioId'],
    ),
  },
  optimize_plan: {
    name: 'optimize_plan',
    description:
      'Search homes, modes and departure times for a Pareto front over two or more objectives under constraints. Every front member is a simulated scenario.',
    schema: object(
      {
        city,
        objectives: { type: 'array', items: { type: 'string', enum: OBJECTIVES }, minItems: 2, uniqueItems: true },
        constraints: object({
          maxRentCents: cents('Monthly rent ceiling in cents.'),
          minSavingsCents: cents('Floor on money kept over the season in cents (cash saved plus deposits still held).'),
          maxP90CommuteMin: { type: 'integer', minimum: 5, maximum: 180 },
          privateOnly: { type: 'boolean' },
          modes: { type: 'array', items: mode, uniqueItems: true, minItems: 1 },
        }),
        limit: { type: 'integer', minimum: 1, maximum: 12 },
      },
      ['city', 'objectives'],
    ),
  },
  inject_disruption: {
    name: 'inject_disruption',
    description:
      'Apply a disruption to a simulated scenario on a given day and re-simulate. Returns the disrupted scenarioId and its impact.',
    schema: object(
      {
        scenarioId,
        kind: { type: 'string', enum: DISRUPTIONS },
        day: { type: 'integer', minimum: 1, maximum: 365, description: 'Day of the season it happens, 1 = the first day.' },
        durationDays: { type: 'integer', minimum: 1, maximum: 60 },
        severity: {
          type: 'number',
          minimum: 0,
          maximum: 1,
          description: 'Scales the size: bills and rent increases grow with it, hours cut deeper (default 0.5).',
        },
      },
      ['scenarioId', 'kind', 'day'],
    ),
  },
  propose_recovery: {
    name: 'propose_recovery',
    description:
      'Search interventions for a disrupted scenario and return ranked recovery plans, each simulated. Call it after inject_disruption.',
    schema: object(
      {
        scenarioId,
        maxPlans: { type: 'integer', minimum: 1, maximum: 5 },
        budgetCents: cents('Largest one-off spend allowed for an intervention.'),
        avoid: { type: 'array', items: { type: 'string', enum: INTERVENTIONS }, uniqueItems: true },
      },
      ['scenarioId'],
    ),
  },
  explain_ledger: {
    name: 'explain_ledger',
    description:
      'Line-by-line ledger of a simulated scenario with the rule behind each line (tax brackets, exemptions, fares). Use it to explain where money went.',
    schema: object(
      {
        scenarioId,
        month: { type: 'integer', minimum: 1, maximum: 12 },
        category: { type: 'string', enum: LEDGER_CATEGORIES },
      },
      ['scenarioId'],
    ),
  },
}

export const TOOL_NAMES = Object.keys(TOOL_SPECS) as ToolName[]

export type ToolHandler<K extends ToolName> = (
  args: ToolArgs[K],
  ctx: ToolContext,
) => ToolResults[K] | Promise<ToolResults[K]>
export type ToolHandlers = { [K in ToolName]: ToolHandler<K> }

export function createToolbox(
  meta: { id: string; label: string; synthetic: boolean },
  tools: readonly Tool[],
): Toolbox {
  const byName = new Map(tools.map((t) => [t.name, t]))
  return {
    ...meta,
    list: () => tools.map(({ name, description, schema }) => ({ name, description, schema })),
    get: (name) => byName.get(name),
  }
}

/** Binds handlers to the canonical tool specs. Arguments are schema-validated by the runtime before a handler runs. */
export function bindToolbox(
  meta: { id: string; label: string; synthetic: boolean },
  handlers: Partial<ToolHandlers>,
): Toolbox {
  const tools: Tool[] = []
  for (const name of TOOL_NAMES) {
    const handler = handlers[name] as ((args: unknown, ctx: ToolContext) => unknown) | undefined
    if (handler) tools.push({ ...TOOL_SPECS[name], run: handler })
  }
  return createToolbox(meta, tools)
}
