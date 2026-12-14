import { workplace, type Metro } from './metro'
import {
  live,
  moneyOf,
  moveInOutflow,
  rentPosted,
  seedsFor,
  withHazards,
  type Life,
  type Scenario,
} from './life'
import { defaultLifestyle, type Lifestyle } from './people'
import { allMeans, type Means } from './route'
import { commuteTimes, unitNames, type Listing, type UnitKind } from './housing'
import type { XY } from './offers'

/** Objectives of a simulated life. Every value is read from `live()` output; see OBJECTIVES for units. */
export type ObjectiveKey = 'money' | 'travel' | 'wellbeing' | 'space' | 'risk' | 'social'
export interface ObjectiveInfo {
  key: ObjectiveKey
  label: string
  unit: string
  /** 'max': larger is better; 'min': smaller is better. */
  direction: 'max' | 'min'
  description: string
}
export const OBJECTIVES: Record<ObjectiveKey, ObjectiveInfo> = {
  money: {
    key: 'money',
    label: 'Money kept',
    unit: 'cents',
    direction: 'max',
    description:
      'Net worth change over the horizon on the base seed: closing cash + security deposits still held − opening cash − loan repayments and deferred obligations still owed.',
  },
  travel: {
    key: 'travel',
    label: 'Travel time',
    unit: 'minutes per day',
    direction: 'min',
    description: 'Mean minutes per day spent travelling (every trip, not only the commute), base seed.',
  },
  wellbeing: {
    key: 'wellbeing',
    label: 'Wellbeing',
    unit: 'index 0–1',
    direction: 'max',
    description:
      'Life.metrics.wellbeing.index: mean of rested nights, min(1, free minutes/180), nature weeks and min(1, social occasions per week/2), base seed.',
  },
  space: {
    key: 'space',
    label: 'Space',
    unit: 'm² per person',
    direction: 'max',
    description: 'Floor area per occupant: a room counts as its own area; other homes are shared by the household.',
  },
  risk: {
    key: 'risk',
    label: 'Cash cushion',
    unit: 'cents',
    direction: 'max',
    description:
      'Cash-flow risk as a cushion: the 10th percentile (nearest rank) across matched seeds, with sampled unexpected events when hazards are on, of the lowest end-of-day balance; with the default 8 seeds it is the worst seed. Higher is safer; below zero means running out of cash.',
  },
  social: {
    key: 'social',
    label: 'Social life',
    unit: 'occasions per week',
    direction: 'max',
    description: 'In-person social occasions with friends per week (evenings and weekend brunches), base seed.',
  },
}
export const defaultObjectives: ObjectiveKey[] = ['money', 'travel', 'wellbeing', 'space', 'risk']

/** Requirements on the home itself (exact filters on listing attributes). */
export interface HomeNeeds {
  kinds?: UnitKind[]
  private?: boolean
  minSqm?: number
  minBedrooms?: number
  parking?: boolean
  furnished?: boolean
  maxLease?: number
  maxDeposit?: number
}
/** Hard constraints. A returned front member satisfies every one of them. */
export interface Constraints {
  /** Floor on money kept (cents). */
  minMoney?: number
  /** Ceiling on the simulated 90th-percentile one-way commute (minutes). */
  maxCommute?: number
  /** Ceiling on monthly rent (cents). */
  maxRent?: number
  /** Floor on the cash cushion (cents); 0: even the worst tenth of seeds never goes below zero. */
  minCushion?: number
  /** Largest share of office days arriving after the shift starts (default 0.1). */
  maxLateShare?: number
  minWellbeing?: number
  /** Ceiling on mean daily travel minutes. */
  maxTravel?: number
  home?: HomeNeeds
  /** Allowed travel means (default all six). */
  means?: Means[]
}
/** One plan a person can choose: home, travel means, departure for work and lifestyle levers. */
export interface Choice {
  home: string
  means: Means
  /** Departure for work, minutes from midnight. */
  depart: number
  /** Use ride-hail when the means is unavailable or a walk exceeds 40 minutes. */
  rideHail: boolean
  /** Social evenings per week. */
  social: number
  exerciseAt: Lifestyle['exerciseAt']
  /** Dining budget multiplier, carried from the base lifestyle and not searched: in the model dining spend buys
   * nothing the objectives measure, so cutting it would always win and is not a trade-off. */
  dining: number
}
export interface CandidateDetail {
  listing: {
    id: string
    name: string
    kind: UnitKind
    kindName: string
    sqm: number
    shared: number
    rent: number
    deposit: number
    point: XY
    lonlat: XY
  }
  savings: number
  /** Lowest end-of-day balance on the base seed. */
  lowest: number
  commute: { mean: number; p90: number; late: number; officeDays: number }
  travelPerDay: number
  freeMinutes: number
  sleepHours: number
  socialPerWeek: number
  /** Share of the matched seeds whose balance goes below zero (exact fidelity), else null. */
  belowZero: number | null
  /** Lowest balance on each matched seed (exact fidelity), else estimated per seed. */
  lows: number[]
  seeds: number
}
export interface Candidate {
  id: number
  choice: Choice
  /** Raw objective values in OBJECTIVES units, every key (risk at the candidate's fidelity). */
  objectives: Record<ObjectiveKey, number>
  /** Values of `Exploration.objectives` in order, oriented so larger is better (travel negated). */
  vector: number[]
  feasible: boolean
  violations: string[]
  /** 'screen': base seed, cushion estimated by control variates; 'exact': every matched seed simulated. */
  fidelity: 'screen' | 'exact'
  origin: 'current' | 'seed' | 'evolution' | 'exhaustive'
  generation: number
  detail: CandidateDetail
}
export interface Space {
  listings: string[]
  means: Means[]
  depart: { min: number; max: number; step: number }
  social: number[]
  exerciseAt: Lifestyle['exerciseAt'][]
  rideHail: boolean[]
}
export interface ExploreOptions {
  objectives?: ObjectiveKey[]
  constraints?: Constraints
  /** Matched seeds for the cash cushion (default 8). */
  seeds?: number
  /** Sample unexpected events per seed from the authored hazard rates (default true). */
  hazards?: boolean
  /** NSGA-II population and generations (defaults 56 and 14). */
  population?: number
  generations?: number
  /** 'evolve' (default) or 'exhaustive': evaluate every point of the (restricted) space. */
  method?: 'evolve' | 'exhaustive'
  /** Thinned front size (default 12); the whole non-dominated set is in `frontAll`. */
  frontSize?: number
  /** Trade-off weights per objective (same order as `objectives`) for the recommendation; default equal. */
  weights?: number[]
  /** Restrict the decision space (tests, exhaustive validation). */
  space?: Partial<Space>
  /** Seed of the evolutionary operators. */
  rngSeed?: number
  /** Simulations allowed for the exact refinement of the front (default 400). */
  refineBudget?: number
}
export interface ExploreBase extends Omit<Scenario, 'home' | 'mobility' | 'interventions'> {
  /** The person's current plan, if any: evaluated and reported with origin 'current'. */
  home?: Scenario['home']
  mobility?: Scenario['mobility']
}
export interface Exploration {
  objectives: ObjectiveInfo[]
  candidates: Candidate[]
  /** Thinned non-dominated set (ids, exact fidelity), always including each objective's best feasible value. */
  front: number[]
  /** Every non-dominated feasible candidate at its best-known fidelity. */
  frontAll: number[]
  recommended: { id: number; reason: string; weights: number[] } | null
  /** Id of the candidate with the best feasible value of each objective (on the front). */
  extremes: Partial<Record<ObjectiveKey, number>>
  /** The current plan's candidate id, when the base had one. */
  current: number | null
  /** No feasible plan: the candidate violating the constraints least. */
  closest: number | null
  /** Exact pruning before any simulation: what was removed and why (counts of listings or listing × means). */
  pruned: Record<string, number>
  stats: {
    /** Points of the decision space before and after exact pruning. */
    space: number
    afterPruning: number
    /** Distinct plans simulated on the base seed, and all `live` runs including matched seeds. */
    evaluated: number
    simulations: number
    exact: number
    generations: number
    /** Hypervolume of the front, objectives scaled 0–1 over the feasible candidates, reference 0.1 beyond the worst. */
    hypervolume: number
    /** Largest |exact − estimated| cushion seen in refinement (cents). */
    estimateError: number
    ms: number
  }
  seeds: number[]
  hazards: boolean
}
export interface ExploreProgress {
  phase: 'prune' | 'seed' | 'evolve' | 'refine' | 'done'
  /** Generations done of total (evolve), or candidates refined. */
  done: number
  total: number
  evaluated: number
  front: number
}

/** The scenario of one choice. */
export function scenarioOf(base: ExploreBase, c: Choice): Scenario {
  const life: Lifestyle = { ...defaultLifestyle, ...base.lifestyle }
  return {
    persona: base.persona,
    opportunity: base.opportunity,
    seed: base.seed,
    ...(base.days !== undefined ? { days: base.days } : {}),
    ...(base.start !== undefined ? { start: base.start } : {}),
    ...(base.disruptions?.length ? { disruptions: base.disruptions } : {}),
    home: c.home,
    mobility: { means: c.means, depart: c.depart, rideHail: c.rideHail },
    lifestyle: { ...life, social: c.social, exerciseAt: c.exerciseAt, budget: { ...life.budget, dining: c.dining } },
  }
}
const occupantsOf = (base: ExploreBase) => base.persona.household.adults + base.persona.household.children.length
/** m² per person: a room is the renter's own; other homes are shared by the household. */
export const spaceOf = (l: Listing, occupants: number) => (l.kind === 'room' ? l.sqm : l.sqm / Math.max(1, occupants))
const q10 = (v: number[]) => v.slice().sort((a, b) => a - b)[Math.max(0, Math.ceil(v.length * 0.1) - 1)]

/** Pareto dominance for vectors oriented larger-is-better. */
export function dominates(a: readonly number[], b: readonly number[]) {
  let strict = false
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i]) return false
    if (a[i] > b[i]) strict = true
  }
  return strict
}
/** Indices of the non-dominated vectors (duplicates all kept). */
export function nondominated(v: readonly (readonly number[])[]) {
  const out: number[] = []
  for (let i = 0; i < v.length; i++) {
    let ok = true
    for (let j = 0; j < v.length && ok; j++) if (j !== i && dominates(v[j], v[i])) ok = false
    if (ok) out.push(i)
  }
  return out
}
/** Exact hypervolume (WFG algorithm) of points oriented larger-is-better, above the reference point `ref`. */
export function hypervolume(points: readonly (readonly number[])[], ref: readonly number[]): number {
  const ps = points.filter((p) => p.every((v, i) => v > ref[i])).map((p) => p.slice())
  return wfg(filterMax(ps), ref)
}
function filterMax(ps: number[][]) {
  const keep: number[][] = []
  for (let i = 0; i < ps.length; i++) {
    let dominated = false
    for (let j = 0; j < ps.length && !dominated; j++) {
      if (i === j) continue
      const weak = ps[j].every((v, k) => v >= ps[i][k])
      if (weak && (ps[j].some((v, k) => v > ps[i][k]) || j < i)) dominated = true
    }
    if (!dominated) keep.push(ps[i])
  }
  return keep
}
function wfg(ps: number[][], ref: readonly number[]): number {
  if (!ps.length) return 0
  if (ps.length === 1) return box(ps[0], ref)
  const d = ref.length
  ps.sort((a, b) => b[d - 1] - a[d - 1])
  let v = 0
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]
    const rest = filterMax(ps.slice(i + 1).map((q) => q.map((x, k) => Math.min(x, p[k]))))
    v += box(p, ref) - wfg(rest, ref)
  }
  return v
}
const box = (p: readonly number[], ref: readonly number[]) => p.reduce((a, x, i) => a * (x - ref[i]), 1)

function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const dollars = (c: number) => (c < 0 ? '−$' : '$') + Math.round(Math.abs(c) / 100).toLocaleString('en-US')

interface Gene {
  h: number
  m: Means
  depart: number
  rideHail: boolean
  social: number
  exerciseAt: Lifestyle['exerciseAt']
}
interface Row extends Candidate {
  key: string
  gene: Gene | null
  /** Estimated lowest balance per seed (control variates) and the exact ones once refined. */
  est: number[]
  exact: number[] | null
  /** Constraint values besides the cushion, for re-checking at either fidelity. */
  p90: number
  lateShare: number
  violation: number
  rank: number
  crowd: number
}

/** Multi-objective search over the plans a person can choose. Generator form: each `next()` does a bounded slice
 * of work and yields progress, so a page can run it in idle slices or a worker; `explore` runs it to the end.
 *
 * 1. Exact pruning, no simulation: home requirements and rent ceiling; money kept is at most the plan-independent
 *    income less taxes and fixed bills (read off one reference run) minus the rent the home certainly posts; the
 *    cushion is at most the opening cash minus the certain move-in outflow; the commute p90 is at least the
 *    zero-wait, clear-weather, uncongested trip to work (half of all commute trips are morning trips), with the
 *    walking and weather fallbacks of the day's means rule; a departure later than the shift minus that floor is
 *    late every day. Only provably infeasible plans are removed.
 * 2. NSGA-II (constrained domination, crowding distance, binary tournaments, uniform crossover, spatial-neighbour
 *    home mutation) over home × means × departure × ride-hail × social evenings × exercise place. Each new plan is
 *    simulated once on the base seed; batches run sorted by location so the router's tree cache stays warm. The
 *    cushion of a screened plan is estimated by control variates: a reference plan's per-seed balance offsets
 *    (weather, incidentals, sampled hazards) added to the plan's own base-seed balance path.
 * 3. Refinement: the thinned front and each objective's best are simulated on every matched seed; any screened plan
 *    whose optimistic vector (estimate + the largest estimation error seen) would dominate a front member is
 *    refined too, until the front is certified. The returned front is exact. */
export function* exploring(
  metro: Metro,
  base: ExploreBase,
  options: ExploreOptions = {},
): Generator<ExploreProgress, Exploration, void> {
  const restore = metro.router.reserve(SEARCH_TREES)
  try {
    return yield* search(metro, base, options)
  } finally {
    restore()
  }
}
function* search(metro: Metro, base: ExploreBase, options: ExploreOptions): Generator<ExploreProgress, Exploration, void> {
  const t0 = Date.now()
  const keys = options.objectives?.length ? options.objectives : defaultObjectives
  const infos = keys.map((k) => OBJECTIVES[k])
  const sign = keys.map((k) => (OBJECTIVES[k].direction === 'max' ? 1 : -1))
  const riskAt = keys.indexOf('risk')
  const c: Constraints = { maxLateShare: 0.1, ...options.constraints }
  const h = c.home ?? {}
  /** The first home requirement a listing breaks, or null. Pruning applies it to the pool; judge to every plan,
   * the current one included, which is never pruned. */
  const homeBreak = (l: Listing): string | null =>
    h.kinds && !h.kinds.includes(l.kind)
      ? 'home kind'
      : h.private && l.shared > 0
        ? 'not private'
        : h.minSqm !== undefined && l.sqm < h.minSqm
          ? 'too small'
          : h.minBedrooms !== undefined && l.bedrooms < h.minBedrooms
            ? 'too few bedrooms'
            : h.parking && !l.parking
              ? 'no parking'
              : h.furnished !== undefined && l.furnished !== h.furnished
                ? 'furnishing'
                : h.maxLease !== undefined && l.lease > h.maxLease
                  ? 'lease too long'
                  : h.maxDeposit !== undefined && l.deposit > h.maxDeposit
                    ? 'deposit too high'
                    : null
  const K = Math.max(1, options.seeds ?? 8)
  const sampled = options.hazards ?? true
  const horizon = base.days ?? 90
  const seeds = seedsFor(K, base.seed)
  const persona = base.persona,
    opp = base.opportunity
  const occupants = occupantsOf(base)
  const kids = persona.household.children.some((a) => a < 13)
  const rnd = mulberry(options.rngSeed ?? 20261212)
  const N = Math.max(8, options.population ?? 56)
  const G = Math.max(0, options.generations ?? 14)
  const frontSize = Math.max(keys.length, options.frontSize ?? 12)
  let simulations = 0

  // Decision space.
  const sp = options.space ?? {}
  const shift = Math.min(720, Math.max(360, opp.shift))
  const depart = sp.depart ?? { min: Math.max(300, shift - 120), max: Math.min(720, shift - 5), step: 5 }
  const socialValues = sp.social ?? [0, 1, 2, 3, 4]
  const exercisePlaces = sp.exerciseAt ?? (['gym', 'park', 'home'] as Lifestyle['exerciseAt'][])
  const rideHails = sp.rideHail ?? [true, false]
  const meansAll = (sp.means ?? c.means ?? allMeans).filter((m) => !c.means || c.means.includes(m))
  const pool = sp.listings
    ? sp.listings.map((id) => metro.byId.get(id)).filter((l): l is Listing => !!l)
    : metro.listings
  const departs = Math.floor((depart.max - depart.min) / depart.step) + 1
  const levers = departs * socialValues.length * exercisePlaces.length * rideHails.length
  const pruned: Record<string, number> = {}
  const cut = (why: string, n = 1) => (pruned[why] = (pruned[why] ?? 0) + n)

  const rows: Row[] = []
  const byKey = new Map<string, Row>()
  /** Control variates: per plan class (shared home or not × means family), one reference plan's per-seed balance
   * offsets from its own base-seed path. Hazards hit classes differently (a housemate leaving, a line closing). */
  const references = new Map<string, number[][]>()
  const classOf = (choice: Choice) => {
    const l = metro.byId.get(choice.home)!
    const fam = choice.means === 'bike+transit' ? 'transit' : choice.means
    return `${l.shared > 0 ? 'shared' : 'own'}|${fam}|${choice.rideHail ? 1 : 0}`
  }

  /** Simulate one choice on the base seed (and estimate its cushion). */
  const screen = (choice: Choice, gene: Gene | null, origin: Candidate['origin'], generation: number): Row => {
    const key = keyOf(choice)
    const hit = byKey.get(key)
    if (hit) return hit
    const l = metro.byId.get(choice.home)!
    const life = live(metro, scenarioOf(base, choice))
    simulations++
    const path = life.days.map((d) => d.balance)
    const cls = classOf(choice)
    let offsets = references.get(cls)
    if (!offsets) {
      offsets = seeds.map((seed) => {
        const other = live(metro, seedScenario(choice, seed))
        simulations++
        return other.days.map((d, i) => d.balance - path[i])
      })
      references.set(cls, offsets)
    }
    const est = offsets.map((off) => {
      let low = persona.savings
      for (let d = 0; d < path.length; d++) low = Math.min(low, path[d] + off[d])
      return low
    })
    const m = life.metrics
    const row: Row = {
      id: rows.length,
      key,
      gene,
      choice,
      objectives: {
        money: moneyOf(life),
        travel: m.timeUse.travel / horizon,
        wellbeing: m.wellbeing.index,
        space: spaceOf(l, occupants),
        risk: q10(est),
        social: m.wellbeing.socialPerWeek,
      },
      vector: [],
      feasible: false,
      violations: [],
      fidelity: 'screen',
      origin,
      generation,
      detail: {
        listing: {
          id: l.id,
          name: l.name,
          kind: l.kind,
          kindName: unitNames[l.kind],
          sqm: l.sqm,
          shared: l.shared,
          rent: l.rent,
          deposit: l.deposit,
          point: l.point,
          lonlat: l.lonlat,
        },
        savings: m.savings,
        lowest: life.risk.lowest,
        commute: { mean: m.commute.mean, p90: m.commute.p90, late: m.commute.late, officeDays: m.commute.officeDays },
        travelPerDay: m.timeUse.travel / horizon,
        freeMinutes: m.wellbeing.freeMinutes,
        sleepHours: m.wellbeing.sleepHours,
        socialPerWeek: m.wellbeing.socialPerWeek,
        belowZero: null,
        lows: est,
        seeds: K,
      },
      est,
      exact: null,
      p90: m.commute.p90,
      lateShare: m.commute.officeDays ? m.commute.late / m.commute.officeDays : 0,
      violation: 0,
      rank: 0,
      crowd: 0,
    }
    judge(row)
    rows.push(row)
    byKey.set(key, row)
    return row
  }
  const seedScenario = (choice: Choice, seed: number): Scenario => {
    const s = scenarioOf(base, choice)
    return sampled ? withHazards(metro, s, seed) : { ...s, seed }
  }
  /** Simulate every matched seed of a screened row. */
  const refine = (row: Row) => {
    if (row.exact) return
    const lows = seeds.map((seed) => {
      simulations++
      return live(metro, seedScenario(row.choice, seed)).risk.lowest
    })
    row.exact = lows
    row.fidelity = 'exact'
    row.objectives.risk = q10(lows)
    row.detail.lows = lows
    row.detail.belowZero = lows.filter((x) => x < 0).length / lows.length
    error = Math.max(error, Math.abs(q10(lows) - q10(row.est)))
    judge(row)
  }
  let error = 0
  /** Constraint check and oriented vector at the row's current fidelity. */
  const judge = (row: Row, optimistic = 0) => {
    const o = row.objectives
    const cushion = o.risk + (row.exact ? 0 : optimistic)
    const v: string[] = []
    let amount = 0
    const over = (bad: boolean, why: string, by: number) => {
      if (!bad) return
      v.push(why)
      amount += by
    }
    const l = metro.byId.get(row.choice.home)!
    const home = homeBreak(l)
    if (home) over(true, `home fails a requirement (${home})`, 1)
    if (c.maxRent !== undefined)
      over(l.rent > c.maxRent, `rent ${dollars(l.rent)} over the ${dollars(c.maxRent)} ceiling`, (l.rent - c.maxRent) / 1e5)
    if (c.means) over(!c.means.includes(row.choice.means), `travel by ${row.choice.means} is not allowed`, 1)
    if (c.minMoney !== undefined)
      over(o.money < c.minMoney, `keeps ${dollars(o.money)}, below the ${dollars(c.minMoney)} floor`, (c.minMoney - o.money) / 1e5)
    if (c.maxCommute !== undefined)
      over(row.p90 > c.maxCommute, `bad-day commute ${row.p90} min, over ${c.maxCommute}`, (row.p90 - c.maxCommute) / 10)
    if (c.maxLateShare !== undefined)
      over(
        row.lateShare > c.maxLateShare + 1e-9,
        `late on ${Math.round(row.lateShare * 100)} % of office days`,
        (row.lateShare - c.maxLateShare) / 0.1,
      )
    if (c.minWellbeing !== undefined)
      over(o.wellbeing < c.minWellbeing, `wellbeing ${o.wellbeing.toFixed(2)} below ${c.minWellbeing}`, (c.minWellbeing - o.wellbeing) / 0.05)
    if (c.maxTravel !== undefined)
      over(o.travel > c.maxTravel, `travel ${Math.round(o.travel)} min a day, over ${c.maxTravel}`, (o.travel - c.maxTravel) / 10)
    if (c.minCushion !== undefined)
      over(cushion < c.minCushion, `cash cushion ${dollars(cushion)}, below ${dollars(c.minCushion)}`, (c.minCushion - cushion) / 1e5)
    if (!optimistic) {
      row.violations = v
      row.feasible = v.length === 0
      row.violation = amount
      row.vector = keys.map((k, i) => sign[i] * o[k])
    }
    return { feasible: v.length === 0, vector: keys.map((k, i) => sign[i] * (k === 'risk' ? cushion : o[k])) }
  }

  // 1. Exact pruning.
  const homes: { l: Listing; means: Means[]; latest: Map<Means, number> }[] = []
  {
    const ref = base.home && base.mobility ? currentChoice(base) : null
    const bound = planBounds(metro, base, pool, ref ?? defaultChoice((pool[0] ?? metro.listings[0]).id, base))
    simulations++
    const office = opp.remoteDays < opp.daysPerWeek
    pool.forEach((l, i) => {
      const home = homeBreak(l)
      if (home) return cut(home)
      if (occupants > 1 && (l.kind === 'room' || Math.max(1, l.bedrooms) * 2 < occupants)) return cut('too small for the household')
      if (c.maxRent !== undefined && l.rent > c.maxRent) return cut('rent over the ceiling')
      if (c.minMoney !== undefined && bound.money(l) < c.minMoney) return cut('money floor unreachable at this rent')
      if (c.minCushion !== undefined && bound.cushion(l) < c.minCushion) return cut('cushion floor unreachable at move-in')
      const ok: Means[] = []
      const latest = new Map<Means, number>()
      for (const m of meansAll) {
        const floor = bound.commute(i, m)
        if (office && !kids && c.maxCommute !== undefined && floor > c.maxCommute) {
          cut('commute floor over the ceiling')
          continue
        }
        const last = kids || !office || (c.maxLateShare ?? 1) >= 1 ? depart.max : Math.min(depart.max, shift - floor)
        if (last < depart.min) {
          cut('late every day at any departure')
          continue
        }
        ok.push(m)
        latest.set(m, depart.min + Math.floor((last - depart.min) / depart.step) * depart.step)
      }
      if (ok.length) homes.push({ l, means: ok, latest })
    })
  }
  const total = pool.length * meansAll.length * levers
  let after = 0
  for (const x of homes)
    for (const m of x.means)
      after +=
        (Math.floor((x.latest.get(m)! - depart.min) / depart.step) + 1) *
        socialValues.length *
        exercisePlaces.length *
        rideHails.length
  yield { phase: 'prune', done: 1, total: 1, evaluated: 0, front: 0 }

  const dining = base.lifestyle?.budget?.dining ?? 1
  const choiceOf = (g: Gene): Choice => ({
    home: homes[g.h].l.id,
    means: g.m,
    depart: g.depart,
    rideHail: g.rideHail,
    social: g.social,
    exerciseAt: g.exerciseAt,
    dining,
  })
  const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  const repair = (g: Gene): Gene => {
    const x = homes[g.h]
    const m = x.means.includes(g.m) ? g.m : pick(x.means)
    const hi = x.latest.get(m)!
    const d = Math.min(hi, Math.max(depart.min, depart.min + Math.round((g.depart - depart.min) / depart.step) * depart.step))
    return { ...g, m, depart: d }
  }
  const randomGene = (): Gene =>
    repair({
      h: Math.floor(rnd() * homes.length),
      m: pick(meansAll),
      depart: depart.min + Math.floor(rnd() * departs) * depart.step,
      rideHail: pick(rideHails),
      social: pick(socialValues),
      exerciseAt: pick(exercisePlaces),
    })
  /** Evaluate a batch in location order (warm router caches); returns rows in input order. */
  const batch = (genes: (Gene | null)[], choices: Choice[], origin: Candidate['origin'], generation: number) => {
    const order = choices.map((_, i) => i)
    const point = (i: number) => metro.byId.get(choices[i].home)!.point
    order.sort((a, b) => point(a)[0] - point(b)[0] || point(a)[1] - point(b)[1] || a - b)
    const out: Row[] = new Array(choices.length)
    for (const i of order) out[i] = screen(choices[i], genes[i], origin, generation)
    return out
  }

  let current: Row | null = null
  if (base.home && base.mobility) {
    const choice = currentChoice(base)
    if (metro.byId.has(choice.home)) current = screen(choice, null, 'current', 0)
  }
  let generations = 0
  if (homes.length) {
    if (options.method === 'exhaustive') {
      // Every point of the pruned space, a slice of homes per step.
      for (let hi = 0; hi < homes.length; hi++) {
        const genes: Gene[] = []
        for (const m of homes[hi].means)
          for (let d = depart.min; d <= homes[hi].latest.get(m)!; d += depart.step)
            for (const rideHail of rideHails)
              for (const social of socialValues)
                for (const exerciseAt of exercisePlaces) genes.push({ h: hi, m, depart: d, rideHail, social, exerciseAt })
        batch(genes, genes.map(choiceOf), 'exhaustive', 0)
        if (hi % 8 === 7) yield { phase: 'evolve', done: hi + 1, total: homes.length, evaluated: rows.length, front: 0 }
      }
    } else {
      // Spatial and rent neighbours for home mutation.
      const feat = homes.map(({ l }) => [l.point[0] / 500, l.point[1] / 500, Math.log(l.rent) / 0.15])
      const near = feat.map((f, i) =>
        feat
          .map((g, j) => ({ j, d: (f[0] - g[0]) ** 2 + (f[1] - g[1]) ** 2 + (f[2] - g[2]) ** 2 }))
          .filter((x) => x.j !== i)
          .sort((a, b) => a.d - b.d || a.j - b.j)
          .slice(0, 10)
          .map((x) => x.j),
      )
      // Initial population: each exact bound's best home with default levers, then random plans.
      const seedsG: Gene[] = []
      const lev = (h: number, m: Means): Gene =>
        repair({
          h,
          m,
          depart: shift - 30,
          rideHail: true,
          social: socialValues.includes(persona.habits.social) ? persona.habits.social : socialValues[0],
          exerciseAt: exercisePlaces.includes(base.lifestyle?.exerciseAt ?? 'gym') ? (base.lifestyle?.exerciseAt ?? 'gym') : exercisePlaces[0],
        })
      const argBest = (f: (i: number) => number) => {
        let b = 0
        for (let i = 1; i < homes.length; i++) if (f(i) > f(b)) b = i
        return b
      }
      const cheap = argBest((i) => -homes[i].l.rent)
      const roomy = argBest((i) => spaceOf(homes[i].l, occupants))
      const office = workplace(metro, opp).point
      const close = argBest((i) => -Math.hypot(homes[i].l.point[0] - office[0], homes[i].l.point[1] - office[1]))
      for (const hIdx of [cheap, roomy, close]) for (const m of homes[hIdx].means) seedsG.push(lev(hIdx, m))
      while (seedsG.length < N) seedsG.push(randomGene())
      let pop = batch(seedsG, seedsG.map(choiceOf), 'seed', 0)
      rankAndCrowd(pop)
      yield { phase: 'seed', done: 1, total: 1, evaluated: rows.length, front: pop.filter((r) => r.rank === 0).length }
      const tournament = () => {
        const a = pop[Math.floor(rnd() * pop.length)],
          b = pop[Math.floor(rnd() * pop.length)]
        return a.rank < b.rank || (a.rank === b.rank && a.crowd > b.crowd) ? a : b
      }
      const pm = 1 / 6
      const mutate = (g: Gene): Gene => {
        const x = { ...g }
        if (rnd() < pm) x.h = rnd() < 0.6 && near[x.h].length ? pick(near[x.h]) : Math.floor(rnd() * homes.length)
        if (rnd() < pm) x.m = pick(homes[x.h].means)
        if (rnd() < pm) x.depart += Math.round(((rnd() + rnd() + rnd() - 1.5) * 30) / depart.step) * depart.step
        if (rnd() < pm) x.rideHail = pick(rideHails)
        if (rnd() < pm) {
          const i = socialValues.indexOf(x.social) + (rnd() < 0.5 ? -1 : 1)
          x.social = socialValues[Math.max(0, Math.min(socialValues.length - 1, i))]
        }
        if (rnd() < pm) x.exerciseAt = pick(exercisePlaces)
        return repair(x)
      }
      const cross = (a: Gene, b: Gene): [Gene, Gene] => {
        if (rnd() > 0.9) return [{ ...a }, { ...b }]
        const x = { ...a },
          y = { ...b }
        for (const k of ['h', 'm', 'rideHail', 'social', 'exerciseAt'] as const)
          if (rnd() < 0.5) {
            const t = x[k] as never
            ;(x as Record<string, unknown>)[k] = y[k]
            ;(y as Record<string, unknown>)[k] = t
          }
        const u = rnd() * 1.5 - 0.25
        x.depart = Math.round(a.depart + u * (b.depart - a.depart))
        y.depart = Math.round(b.depart + u * (a.depart - b.depart))
        return [repair(x), repair(y)]
      }
      for (let g = 1; g <= G; g++) {
        const kids2: Gene[] = []
        const seen = new Set<string>()
        let tries = 0
        while (kids2.length < N && tries++ < N * 8) {
          const [x, y] = cross(tournament().gene ?? randomGene(), tournament().gene ?? randomGene())
          for (const k of [mutate(x), mutate(y)]) {
            let z = k
            for (let r = 0; r < 3 && (byKey.has(keyOf(choiceOf(z))) || seen.has(keyOf(choiceOf(z)))); r++) z = mutate(z)
            const key = keyOf(choiceOf(z))
            if (seen.has(key) || kids2.length >= N) continue
            seen.add(key)
            kids2.push(z)
          }
        }
        const offspring = batch(kids2, kids2.map(choiceOf), 'evolution', g)
        const merged = [...new Set([...pop, ...offspring])]
        rankAndCrowd(merged)
        merged.sort((a, b) => a.rank - b.rank || b.crowd - a.crowd || a.id - b.id)
        pop = merged.slice(0, N)
        generations = g
        yield { phase: 'evolve', done: g, total: G, evaluated: rows.length, front: pop.filter((r) => r.rank === 0).length }
      }
    }
  }

  // 3. Refinement and certification of the front.
  const budget = options.refineBudget ?? 400
  let refined = 0
  const doRefine = (r: Row) => {
    if (r.exact) return
    refine(r)
    refined += K
  }
  const bestKnown = () => rows.filter((r) => r.feasible)
  let front: Row[] = []
  let all: Row[] = []
  const extremes: Partial<Record<ObjectiveKey, number>> = {}
  for (let round = 0; round < 24; round++) {
    const feasible = bestKnown()
    const idx = nondominated(feasible.map((r) => r.vector))
    all = idx.map((i) => feasible[i])
    // Each objective's best: among the rows with the best value, a non-dominated one.
    const ex: Row[] = []
    keys.forEach((k, i) => {
      if (!all.length) return
      let best = all[0]
      for (const r of all) if (r.vector[i] > best.vector[i] || (r.vector[i] === best.vector[i] && r.id < best.id)) best = r
      ex.push(best)
      extremes[k] = best.id
    })
    front = thin(all, ex, frontSize)
    const pending = front.filter((r) => !r.exact)
    if (pending.length) {
      if (riskAt < 0) for (const r of pending) markExactFree(r)
      else {
        pending.sort((a, b) => a.detail.listing.point[0] - b.detail.listing.point[0] || a.id - b.id)
        for (const r of pending) doRefine(r)
      }
      yield { phase: 'refine', done: refined, total: budget, evaluated: rows.length, front: front.length }
      continue
    }
    if (riskAt < 0) break
    // Certify: no screened plan may dominate a front member even with its estimate raised by the worst error seen.
    const threat = new Set<Row>()
    for (const r of rows) {
      if (r.exact) continue
      const o = judge(r, error)
      if (!o.feasible) continue
      for (const f of front) if (dominates(o.vector, f.vector)) threat.add(r)
    }
    if (!threat.size || refined >= budget) break
    const list = [...threat].sort((a, b) => a.detail.listing.point[0] - b.detail.listing.point[0] || a.id - b.id)
    for (const r of list.slice(0, Math.max(4, Math.floor((budget - refined) / K)))) doRefine(r)
    yield { phase: 'refine', done: refined, total: budget, evaluated: rows.length, front: front.length }
  }
  function markExactFree(r: Row) {
    // Without the cushion objective every objective is exact on the base seed.
    r.fidelity = 'exact'
    r.exact = r.est
  }

  // Recommendation: largest weighted sum of objectives scaled 0–1 over the non-dominated set.
  const w0 = options.weights && options.weights.length === keys.length ? options.weights : keys.map(() => 1)
  const wsum = w0.reduce((a, b) => a + Math.max(0, b), 0) || 1
  const weights = w0.map((x) => Math.max(0, x) / wsum)
  const lo = keys.map((_, i) => Math.min(...all.map((r) => r.vector[i])))
  const hi = keys.map((_, i) => Math.max(...all.map((r) => r.vector[i])))
  const scaled = (r: Row) => r.vector.map((v, i) => (hi[i] > lo[i] ? (v - lo[i]) / (hi[i] - lo[i]) : 1))
  let recommended: Exploration['recommended'] = null
  if (front.length) {
    const scored = front
      .map((r) => ({ r, u: scaled(r), s: scaled(r).reduce((a, v, i) => a + weights[i] * v, 0) }))
      .sort((a, b) => b.s - a.s || a.r.id - b.r.id)
    const best = scored[0]
    const strong = keys.filter((_, i) => best.u[i] >= 0.75).map((k) => OBJECTIVES[k].label.toLowerCase())
    const weak = keys.filter((_, i) => best.u[i] <= 0.25).map((k) => OBJECTIVES[k].label.toLowerCase())
    const o = best.r.objectives
    const parts = [
      `${best.r.detail.listing.name} by ${best.r.choice.means}, leaving ${clock(best.r.choice.depart)}`,
      `keeps ${dollars(o.money)}, ${Math.round(o.travel)} min a day travelling, wellbeing ${o.wellbeing.toFixed(2)}, ${Math.round(o.space)} m² per person, cushion ${dollars(o.risk)}`,
    ]
    const why =
      `Highest weighted score (${keys.map((k, i) => `${OBJECTIVES[k].label.toLowerCase()} ${weights[i].toFixed(2)}`).join(', ')}) ` +
      `among the ${front.length} Pareto-optimal plans shown (${all.length} in all)` +
      (strong.length ? `; near the best on ${strong.join(', ')}` : '') +
      (weak.length ? `; gives up ${weak.join(', ')}` : '') +
      '.'
    const next = scored[1]
    const versus = next
      ? ` Next best: ${next.r.detail.listing.name} by ${next.r.choice.means} (score ${next.s.toFixed(3)} vs ${best.s.toFixed(3)}).`
      : ''
    recommended = { id: best.r.id, reason: `${parts.join('; ')}. ${why}${versus}`, weights }
  }
  // Hypervolume of the exact front in the scaled space of all feasible rows.
  const feasible = bestKnown()
  const flo = keys.map((_, i) => Math.min(...feasible.map((r) => r.vector[i])))
  const fhi = keys.map((_, i) => Math.max(...feasible.map((r) => r.vector[i])))
  const unit = (v: number[]) => v.map((x, i) => (fhi[i] > flo[i] ? (x - flo[i]) / (fhi[i] - flo[i]) : 1))
  const hv = front.length ? hypervolume(front.map((r) => unit(r.vector)), keys.map(() => -0.1)) : 0
  let closest: number | null = null
  if (!feasible.length && rows.length) closest = rows.slice().sort((a, b) => a.violation - b.violation || a.id - b.id)[0].id
  yield { phase: 'done', done: 1, total: 1, evaluated: rows.length, front: front.length }
  return {
    objectives: infos,
    candidates: rows.map(publicRow),
    front: front.map((r) => r.id),
    frontAll: all.map((r) => r.id),
    recommended,
    extremes,
    current: current ? current.id : null,
    closest,
    pruned,
    stats: {
      space: total,
      afterPruning: after,
      evaluated: rows.length,
      simulations,
      exact: rows.filter((r) => r.exact).length,
      generations,
      hypervolume: hv,
      estimateError: error,
      ms: Date.now() - t0,
    },
    seeds,
    hazards: sampled,
  }
}

/** Exact bounds used for pruning, for listings of `pool` (indices into it), computed without simulating them:
 * - money(l) ≥ money kept by any plan in home l: the plan-independent ledger categories (pay, taxes, benefits,
 *   phone, insurance, health, obligations, incidentals, childcare, disruption bills), read off one reference run
 *   on the same seed, minus the rent that home certainly posts; every other category only takes money out.
 * - cushion(l) ≥ the lowest balance of any plan in home l on any seed: opening cash minus the certain move-in
 *   outflow of day 0.
 * - commute(i, m) ≤ every morning commute by means m from pool[i] (so ≤ the p90, since morning trips are half of
 *   the commute trips): clear weather, no congestion, minimum pickup wait, zero waiting at stops, over the means
 *   the day's rule can fall back to (walking short hops, transit when a bike cannot be ridden, and the disruption
 *   fallbacks present in the base). Not valid for households with children (morning trips start at school). */
export function planBounds(metro: Metro, base: ExploreBase, pool: readonly Listing[], reference: Choice) {
  const horizon = base.days ?? 90
  const start = base.start ?? base.opportunity.start
  const t = live(metro, scenarioOf(base, reference)).ledger.totals
  const fixed = [
    'wages',
    'stipend',
    'side',
    'loan',
    'deposit-return',
    'federal',
    'fica',
    'state-tax',
    'local-tax',
    'payroll',
    'benefits',
    'phone',
    'insurance',
    'health',
    'obligations',
    'incidentals',
    'childcare',
    'repairs',
    'medical',
  ] as const
  const income = fixed.reduce((s, k) => s + (t[k] ?? 0), 0)
  const rentCut = (base.disruptions ?? []).some((d) => d.kind === 'rent-increase' && ((d.share ?? 0) < 0 || (d.amount ?? 0) < 0))
  const work = workplace(metro, base.opportunity).node
  const nodes = pool.map((l) => l.node)
  const floors = new Map<Means, Float64Array>()
  const floorOf = (m: Means) => {
    let f = floors.get(m)
    if (!f)
      floors.set(
        m,
        (f =
          m === 'transit' || m === 'bike+transit'
            ? metro.router.field(work, m, { toward: true, nodes, floor: true })
            : commuteTimes(metro.router, pool as Listing[], work, m, 510)),
      )
    return f
  }
  const fallback: Record<Means, Means[]> = {
    walk: ['walk'],
    bike: ['bike', 'transit', 'walk'],
    car: ['car'],
    transit: ['transit', 'walk'],
    'bike+transit': ['bike+transit', 'transit', 'walk'],
    ride: ['ride', 'walk'],
  }
  const disrupts = new Set((base.disruptions ?? []).map((d) => d.kind))
  if (disrupts.has('transit-outage')) {
    fallback.transit.push('ride')
    fallback['bike+transit'].push('bike', 'ride')
  }
  if (disrupts.has('car-breakdown')) fallback.car.push('ride', 'transit', 'walk')
  return {
    money: (l: Listing) => (rentCut ? Infinity : income - rentPosted(l, start, horizon)),
    cushion: (l: Listing) => base.persona.savings - moveInOutflow(base.persona, base.opportunity, l, metro.offer.id, start),
    commute: (i: number, m: Means) => Math.min(...fallback[m].map((e) => floorOf(e)[i])),
  }
}
/** Run `exploring` to completion. */
export function explore(metro: Metro, base: ExploreBase, options: ExploreOptions = {}): Exploration {
  const it = exploring(metro, base, options)
  for (;;) {
    const r = it.next()
    if (r.done) return r.value
  }
}
/** Shortest-path trees a search keeps warm: the plans of one city touch about 300–400 roots × modes. */
export const SEARCH_TREES = 512

/** Simulate one choice and return its life (for drilling into a candidate). */
export function lifeOf(metro: Metro, base: ExploreBase, choice: Choice): Life {
  return live(metro, scenarioOf(base, choice))
}

const keyOf = (c: Choice) => `${c.home}|${c.means}|${c.depart}|${c.rideHail ? 1 : 0}|${c.social}|${c.exerciseAt}`
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
function currentChoice(base: ExploreBase): Choice {
  const life = { ...defaultLifestyle, ...base.lifestyle }
  const home = typeof base.home === 'string' ? base.home : base.home!.id
  return {
    home,
    means: base.mobility!.means,
    depart: base.mobility!.depart,
    rideHail: base.mobility!.rideHail,
    social: life.social ?? base.persona.habits.social,
    exerciseAt: life.exerciseAt,
    dining: life.budget.dining ?? 1,
  }
}
function defaultChoice(home: string, base: ExploreBase): Choice {
  return {
    home,
    means: 'transit',
    depart: Math.max(300, base.opportunity.shift - 30),
    rideHail: true,
    social: base.persona.habits.social,
    exerciseAt: base.lifestyle?.exerciseAt ?? 'gym',
    dining: base.lifestyle?.budget?.dining ?? 1,
  }
}
function publicRow(r: Row): Candidate {
  return {
    id: r.id,
    choice: r.choice,
    objectives: { ...r.objectives },
    vector: r.vector.slice(),
    feasible: r.feasible,
    violations: r.violations.slice(),
    fidelity: r.fidelity,
    origin: r.origin,
    generation: r.generation,
    detail: { ...r.detail, lows: r.detail.lows.slice() },
  }
}
/** Constrained non-dominated sorting and crowding distance (Deb et al., 2002), in place. */
function rankAndCrowd(pop: Row[]) {
  const n = pop.length
  const better = (a: Row, b: Row) => {
    if (a.feasible !== b.feasible) return a.feasible
    if (!a.feasible) return a.violation < b.violation
    return dominates(a.vector, b.vector)
  }
  const beats: number[][] = pop.map(() => [])
  const count = new Array<number>(n).fill(0)
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (better(pop[i], pop[j])) {
        beats[i].push(j)
        count[j]++
      } else if (better(pop[j], pop[i])) {
        beats[j].push(i)
        count[i]++
      }
    }
  let layer = pop.map((_, i) => i).filter((i) => count[i] === 0)
  let rank = 0
  while (layer.length) {
    for (const i of layer) pop[i].rank = rank
    crowding(layer.map((i) => pop[i]))
    const next: number[] = []
    for (const i of layer)
      for (const j of beats[i])
        if (--count[j] === 0) next.push(j)
    layer = next
    rank++
  }
}
function crowding(front: Row[]) {
  for (const r of front) r.crowd = 0
  if (!front.length) return
  const d = front[0].vector.length
  for (let k = 0; k < d; k++) {
    const s = front.slice().sort((a, b) => a.vector[k] - b.vector[k] || a.id - b.id)
    const span = s[s.length - 1].vector[k] - s[0].vector[k] || 1
    s[0].crowd = s[s.length - 1].crowd = Infinity
    for (let i = 1; i < s.length - 1; i++) s[i].crowd += (s[i + 1].vector[k] - s[i - 1].vector[k]) / span
  }
}
/** Keep the extremes, then add the member farthest (scaled objective space) from those kept, up to `size`. */
function thin(all: Row[], extremes: Row[], size: number): Row[] {
  if (all.length <= size) return all.slice()
  const d = all[0].vector.length
  const lo = Array.from({ length: d }, (_, i) => Math.min(...all.map((r) => r.vector[i])))
  const hi = Array.from({ length: d }, (_, i) => Math.max(...all.map((r) => r.vector[i])))
  const u = (r: Row) => r.vector.map((v, i) => (hi[i] > lo[i] ? (v - lo[i]) / (hi[i] - lo[i]) : 0))
  const kept = [...new Set(extremes)]
  const gap = new Map<Row, number>()
  for (const r of all) gap.set(r, Math.min(...kept.map((k) => dist(u(r), u(k)))))
  while (kept.length < size) {
    let best: Row | null = null
    for (const r of all) if (!kept.includes(r) && (!best || gap.get(r)! > gap.get(best)! || (gap.get(r) === gap.get(best) && r.id < best.id))) best = r
    if (!best) break
    kept.push(best)
    for (const r of all) gap.set(r, Math.min(gap.get(r)!, dist(u(r), u(best))))
  }
  return kept.sort((a, b) => a.id - b.id)
}
const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0))
