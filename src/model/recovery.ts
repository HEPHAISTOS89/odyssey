import { workplace, type Metro } from './metro'
import {
  interventionKinds,
  live,
  moneyOf,
  seedsFor,
  withHazards,
  type Disruption,
  type Intervention,
  type InterventionKind,
  type Life,
  type Scenario,
} from './life'
import { RATES } from './finance'
import { allMeans, meansNames, type Means } from './route'
import { commuteTimes, type Listing } from './housing'
import { SEARCH_TREES, spaceOf } from './optimize'

export interface RecoveryGoals {
  /** Lowest allowed end-of-day balance, cents. Default: 0, or the undisrupted plan's own lowest if that is lower. */
  cashFloor?: number
  /** Floor on money kept, cents (default none). */
  minMoney?: number
  /** Ceiling on the 90th-percentile one-way commute, minutes. Default: the undisrupted value + 15. */
  maxCommute?: number
  /** Largest share of office days arriving late. Default: max(0.1, the undisrupted share). */
  maxLateShare?: number
}
export interface RecoverOptions {
  goals?: RecoveryGoals
  /** Plans returned (default 3). */
  maxPlans?: number
  /** Beam width and most interventions in one plan (defaults 6 and 3). */
  beam?: number
  depth?: number
  /** Largest one-off spend (cents) any single intervention may cost. */
  budget?: number
  avoid?: InterventionKind[]
  /** Seeds for the robustness check (default 8) and whether they also sample unexpected events (default false). */
  seeds?: number
  hazards?: boolean
  /** Weights of the life cost per objective (default 1 each). */
  weights?: Partial<Record<'money' | 'travel' | 'wellbeing' | 'space', number>>
  /** Allow side income for F-1/J-1 students (off-campus work is generally not permitted; default false). */
  allowStudentWork?: boolean
}
/** Simulated outcome of one plan on the scenario's seed. */
export interface Outcome {
  /** Net worth change, cents (savings + deposits held − owed). */
  money: number
  /** Mean minutes per day travelling. */
  travel: number
  wellbeing: number
  /** m² per person in the home at the horizon. */
  space: number
  /** Lowest end-of-day balance, cents. */
  lowest: number
  savings: number
  daysBelowZero: number
  commuteP90: number
  lateShare: number
  /** Loan repayments and deferred obligations still due after the horizon, cents. */
  owed: number
}
export interface RecoveryStep {
  day: number
  kind: InterventionKind
  label: string
  detail: string
  /** One-off cash it costs on the day (purchase, movers, rental), cents; 0 for none. */
  cost: number
}
export interface RecoveryPlan {
  id: string
  rank: number
  interventions: Intervention[]
  steps: RecoveryStep[]
  outcome: Outcome
  /** Plan minus doing nothing, and plan minus the undisrupted life, field by field. */
  versusNothing: Outcome
  versusBaseline: Outcome
  restores: boolean
  /** Goals this plan still misses. */
  violations: string[]
  /** Broken goals this plan improves on doing nothing (it never does worse on any goal). */
  fixes: string[]
  /** Life cost versus the undisrupted life (lower is better; see LIFE_COST). */
  cost: number
  robustness: { seeds: number; restored: number; lowestP10: number; moneyP10: number }
  reason: string
}
export interface Recovery {
  /** Day the person learns of the first disruption; no intervention is earlier. */
  known: number
  goals: Required<Pick<RecoveryGoals, 'cashFloor' | 'maxCommute' | 'maxLateShare'>> & Pick<RecoveryGoals, 'minMoney'>
  baseline: Outcome
  nothing: Outcome
  /** Goals doing nothing violates. */
  broken: string[]
  /** True when a returned plan meets every goal (or nothing was broken). */
  fullRecovery: boolean
  plans: RecoveryPlan[]
  /** Plans simulated; actions considered and pruned (by reason). */
  searched: number
  actions: number
  pruned: Record<string, number>
  ms: number
  message: string
}

/** Life cost, AUTHORED: losses versus the undisrupted life, each in a unit that is roughly one "unit of harm":
 * $1,000 of money kept, 10 minutes a day of travel, 0.05 of the wellbeing index, 5 m² per person; plus a burden
 * of 0.25 per intervention (each change to daily life is worth about $250 of hassle). Gains count as zero. */
export const LIFE_COST = { money: 100_000, travel: 10, wellbeing: 0.05, space: 5, burden: 0.25 }
/** Lead times, AUTHORED: days after the person learns of a disruption before an intervention can take effect. */
export const LEAD: Partial<Record<InterventionKind, number>> = { 'side-income': 7, 'move-home': 14 }

const dollars = (c: number) => (c < 0 ? '−$' : '$') + Math.round(Math.abs(c) / 100).toLocaleString('en-US')
const q10 = (v: number[]) => v.slice().sort((a, b) => a - b)[Math.max(0, Math.ceil(v.length * 0.1) - 1)]

/** Search sequences of interventions that restore the person's goals after the scenario's disruptions.
 *
 * Beam search with branch-and-bound (depth ≤ 3, beam 6): level k extends each kept plan by one intervention of a
 * kind it does not yet use, in canonical order so no permutation is simulated twice. Every plan is an exact
 * `live` run on the scenario's seed. Pruning: structural no-ops (same means, no obligations to defer, no gym to
 * cancel), the one-off budget and the avoid list before simulation; a plan is extended only if it improved on
 * its parent, and never when the burden of its interventions alone already reaches the cost of the best plan
 * that restores every goal (costs are non-negative, so no extension can win: an exact bound).
 * Why beam and not MCTS: plans are short (≤ 3 changes) and every evaluation is deterministic under matched seeds,
 * so the stochastic-rollout machinery of MCTS buys nothing; exhaustive depth 3 over ~30 actions is ~4,000 runs;
 * a beam evaluates ~150–300 and the bound cuts the tail. The returned plans are ranked (goals met, then life
 * cost), kept genuinely different (distinct sets of intervention kinds), and re-run on matched seeds for
 * robustness. When no plan meets every goal the result says so (`fullRecovery: false`). */
export function recover(metro: Metro, scenario: Scenario, options: RecoverOptions = {}): Recovery {
  const restore = metro.router.reserve(SEARCH_TREES)
  try {
    return search(metro, scenario, options)
  } finally {
    restore()
  }
}

function search(metro: Metro, scenario: Scenario, o: RecoverOptions): Recovery {
  const t0 = Date.now()
  const horizon = scenario.days ?? 90
  const persona = scenario.persona,
    opp = scenario.opportunity
  const occupants = persona.household.adults + persona.household.children.length
  const disruptions = (scenario.disruptions ?? []).filter((d) => d.day < horizon)
  const existing = scenario.interventions ?? []
  const pruned: Record<string, number> = {}
  const cut = (why: string, n = 1) => (pruned[why] = (pruned[why] ?? 0) + n)
  let searched = 0
  const run = (s: Scenario) => {
    searched++
    return live(metro, s)
  }
  // Scenario.home may be a Listing of the person's own, outside the metro's index.
  const own = typeof scenario.home === 'string' ? null : scenario.home
  const listing = (id: string) => metro.byId.get(id) ?? (own?.id === id ? own : undefined)
  const outcome = (l: Life): Outcome => {
    const home = listing(l.days.at(-1)!.home)!
    const m = l.metrics
    return {
      money: moneyOf(l),
      travel: m.timeUse.travel / horizon,
      wellbeing: m.wellbeing.index,
      space: spaceOf(home, occupants),
      lowest: l.risk.lowest,
      savings: m.savings,
      daysBelowZero: l.risk.daysBelowZero,
      commuteP90: m.commute.p90,
      lateShare: m.commute.officeDays ? m.commute.late / m.commute.officeDays : 0,
      owed: m.owed,
    }
  }
  const baseLife = run({ ...scenario, disruptions: [] })
  const baseline = outcome(baseLife)
  const nothingLife = run(scenario)
  const nothing = outcome(nothingLife)
  const goals = {
    cashFloor: o.goals?.cashFloor ?? Math.min(0, baseline.lowest),
    maxCommute: o.goals?.maxCommute ?? baseline.commuteP90 + 15,
    maxLateShare: o.goals?.maxLateShare ?? Math.max(0.1, baseline.lateShare),
    ...(o.goals?.minMoney !== undefined ? { minMoney: o.goals.minMoney } : {}),
  }
  type Check = { key: string; label: string; ok: (x: Outcome) => boolean; gap: (x: Outcome) => number; describe: (x: Outcome) => string }
  const checks: Check[] = [
    {
      key: 'cash',
      label: `cash never below ${dollars(goals.cashFloor)}`,
      ok: (x) => x.lowest >= goals.cashFloor,
      gap: (x) => Math.max(0, goals.cashFloor - x.lowest) / 1e5,
      describe: (x) => `lowest balance ${dollars(x.lowest)}`,
    },
    {
      key: 'commute',
      label: `bad-day commute at most ${goals.maxCommute} min`,
      ok: (x) => x.commuteP90 <= goals.maxCommute,
      gap: (x) => Math.max(0, x.commuteP90 - goals.maxCommute) / 10,
      describe: (x) => `bad-day commute ${x.commuteP90} min`,
    },
    {
      key: 'late',
      label: `late on at most ${Math.round(goals.maxLateShare * 100)} % of office days`,
      ok: (x) => x.lateShare <= goals.maxLateShare + 1e-9,
      gap: (x) => Math.max(0, x.lateShare - goals.maxLateShare) / 0.1,
      describe: (x) => `late on ${Math.round(x.lateShare * 100)} % of office days`,
    },
  ]
  if (goals.minMoney !== undefined) {
    const floor = goals.minMoney
    checks.push({
      key: 'money',
      label: `keeps at least ${dollars(floor)}`,
      ok: (x) => x.money >= floor,
      gap: (x) => Math.max(0, floor - x.money) / 1e5,
      describe: (x) => `keeps ${dollars(x.money)}`,
    })
  }
  const misses = (x: Outcome) => checks.filter((c) => !c.ok(x))
  const gapOf = (x: Outcome) => checks.reduce((s, c) => s + c.gap(x), 0)
  const broken = misses(nothing).map((c) => c.label)
  const brokenChecks = misses(nothing)
  const w = { money: 1, travel: 1, wellbeing: 1, space: 1, ...o.weights }
  const costOf = (x: Outcome, n: number) =>
    w.money * Math.max(0, (baseline.money - x.money) / LIFE_COST.money) +
    w.travel * Math.max(0, (x.travel - baseline.travel) / LIFE_COST.travel) +
    w.wellbeing * Math.max(0, (baseline.wellbeing - x.wellbeing) / LIFE_COST.wellbeing) +
    w.space * Math.max(0, (baseline.space - x.space) / LIFE_COST.space) +
    LIFE_COST.burden * n
  const nothingCost = costOf(nothing, 0)
  const base = (msg: string, plans: RecoveryPlan[] = [], full = true, actions = 0): Recovery => ({
    known: disruptions.length ? Math.min(...disruptions.map((d) => d.day)) : 0,
    goals,
    baseline,
    nothing,
    broken,
    fullRecovery: full,
    plans,
    searched,
    actions,
    pruned,
    ms: Date.now() - t0,
    message: msg,
  })
  if (!disruptions.length) return base('The scenario has no disruption to recover from.')

  // Actions: kind × parameters × timing (on or after the day each disruption becomes known, plus lead times).
  const anchors = [...new Set(disruptions.map((d) => d.day))].sort((a, b) => a - b)
  const home0 = listing(typeof scenario.home === 'string' ? scenario.home : scenario.home.id)!
  const means0 = scenario.mobility.means
  const avoid = new Set(o.avoid ?? [])
  const student = persona.status.visa === 'F-1' || persona.status.visa === 'J-1'
  const exerciseAt = scenario.lifestyle?.exerciseAt ?? 'gym'
  const actions: { iv: Intervention; cost: number; detail: string }[] = []
  const add = (iv: Intervention, cost: number, detail: string) => {
    if (avoid.has(iv.kind)) return cut('avoided')
    if (o.budget !== undefined && cost > o.budget) return cut('over the one-off budget')
    const day = iv.day + (LEAD[iv.kind] ?? 0)
    if (day >= horizon) return cut('too late in the horizon')
    actions.push({ iv: { ...iv, day }, cost, detail })
  }
  const field = commuteTimes(metro.router, metro.listings, workplace(metro, opp).node, means0 === 'ride' ? 'car' : means0, 510)
  const fits = (l: Listing) =>
    l.id !== home0.id &&
    (occupants <= 1 ? true : l.kind !== 'room' && Math.max(1, l.bedrooms) * 2 >= occupants) &&
    (home0.shared === 0 ? l.shared === 0 : true)
  const homes = metro.listings.map((l, i) => ({ l, t: field[i] })).filter((x) => fits(x.l) && Number.isFinite(x.t))
  const cheaper = homes.filter((x) => x.l.rent < home0.rent).sort((a, b) => a.l.rent - b.l.rent || a.l.id.localeCompare(b.l.id))
  const quicker = homes
    .filter((x) => x.l.rent <= home0.rent * 1.1)
    .sort((a, b) => a.t - b.t || a.l.rent - b.l.rent || a.l.id.localeCompare(b.l.id))
  const moves = [...new Set([...cheaper.slice(0, 2), ...quicker.slice(0, 2)].map((x) => x.l))]
  for (const day of anchors) {
    for (const m of allMeans) {
      if (m === means0) {
        cut('no-op')
        continue
      }
      const buy =
        (m === 'bike' || m === 'bike+transit') && !persona.owns.bike
          ? RATES.bike.value.purchase
          : m === 'car' && !persona.owns.car
            ? RATES.carRental.value
            : 0
      add({ kind: 'change-mode', day, means: m, rideHail: true }, buy, `Switch to ${meansNames[m].toLowerCase()}`)
    }
    if (!scenario.mobility.rideHail) add({ kind: 'change-mode', day, rideHail: true }, 0, 'Allow ride-hail when stuck')
    for (const minutes of [-30, -15, 15]) add({ kind: 'shift-departure', day, minutes }, 0, `Leave ${Math.abs(minutes)} min ${minutes < 0 ? 'earlier' : 'later'}`)
    for (const [category, share] of [
      ['dining', 0.5],
      ['fun', 0.5],
      ['groceries', 0.25],
      ['fitness', 0.5],
    ] as const) {
      if (category === 'fitness' && exerciseAt !== 'gym') {
        cut('no-op')
        continue
      }
      add({ kind: 'cut-budget', day, category, share }, 0, `Cut ${category} by ${share * 100} %`)
    }
    if (student && !o.allowStudentWork) cut('not permitted (F-1/J-1 off-campus work)', 2)
    else
      for (const [amount, hours] of [
        [20_000, 10],
        [40_000, 20],
      ])
        add({ kind: 'side-income', day, amount, hours }, 0, `Side work ${hours} h a week for ${dollars(amount)}`)
    for (const count of [1, 2]) {
      if (count <= opp.remoteDays) {
        cut('no-op')
        continue
      }
      add({ kind: 'work-from-home', day, count }, 0, `Work from home ${count} day${count > 1 ? 's' : ''} a week (needs the employer’s agreement)`)
    }
    for (const amount of [50_000, 100_000, 250_000])
      add({ kind: 'emergency-loan', day, amount, months: 6, apr: 0.24 }, 0, `Borrow ${dollars(amount)} over 6 months at 24 % APR`)
    if (persona.obligations.length) for (const days of [30, 60]) add({ kind: 'defer-obligations', day, days }, 0, `Defer obligations ${days} days`)
    else cut('no-op', 2)
    for (const l of moves) {
      const cost = RATES.disruption.value.move + l.deposit
      add({ kind: 'move-home', day, listing: l.id }, cost, `Move to ${l.name} (${dollars(l.rent)}/mo)`)
    }
  }
  const detailOf = new Map(actions.map((a) => [keyOf(a.iv), a]))

  type Node = {
    ivs: Intervention[]
    key: string
    out: Outcome
    cost: number
    gap: number
    restores: boolean
    depth: number
  }
  /** Plans meeting every goal first, by life cost; then by residual shortfall (one goal unit = 4 cost units) + cost. */
  const score = (n: Node) => (n.restores ? n.cost : 1e6 + n.gap * 4 + n.cost)
  const seen = new Map<string, Node>()
  const evaluate = (ivs: Intervention[]): Node => {
    const sorted = ivs.slice().sort(order)
    const key = sorted.map(keyOf).join(';')
    const hit = seen.get(key)
    if (hit) return hit
    const out = outcome(run({ ...scenario, interventions: [...existing, ...sorted] }))
    const node: Node = {
      ivs: sorted,
      key,
      out,
      cost: costOf(out, sorted.length),
      gap: gapOf(out),
      restores: misses(out).length === 0,
      depth: sorted.length,
    }
    seen.set(key, node)
    return node
  }
  const root: Node = {
    ivs: [],
    key: '',
    out: nothing,
    cost: nothingCost,
    gap: gapOf(nothing),
    restores: broken.length === 0,
    depth: 0,
  }
  const B = Math.max(1, o.beam ?? 6),
    D = Math.max(1, o.depth ?? 3)
  let incumbent = root.restores ? root.cost : Infinity
  let beam: Node[] = [root]
  for (let depth = 1; depth <= D && beam.length; depth++) {
    const children: Node[] = []
    for (const parent of beam) {
      if (LIFE_COST.burden * depth >= incumbent) {
        cut('bound: burden alone reaches the best restoring plan')
        continue
      }
      const used = new Set(parent.ivs.map((i) => i.kind))
      for (const a of actions) {
        if (used.has(a.iv.kind)) continue
        const key = [...parent.ivs, a.iv].sort(order).map(keyOf).join(';')
        if (seen.has(key)) {
          // A permutation of a plan already simulated (plans are sets applied in day order).
          cut('already simulated')
          continue
        }
        const child = evaluate([...parent.ivs, a.iv])
        if (child.restores) incumbent = Math.min(incumbent, child.cost)
        if (score(child) < score(parent)) children.push(child)
        else cut('no improvement on the parent')
      }
    }
    // Keep the best B, first one per set of intervention kinds, so the beam stays diverse.
    children.sort((a, b) => score(a) - score(b) || a.key.localeCompare(b.key))
    const next: Node[] = []
    const kindsOf = (n: Node) => n.ivs.map((i) => i.kind).sort().join('+')
    for (const c of children) if (next.length < B && !next.some((n) => kindsOf(n) === kindsOf(c))) next.push(c)
    for (const c of children) if (next.length < B && !next.includes(c)) next.push(c)
    beam = next
  }

  // Candidates for the answer: every evaluated plan that helps; distinct kind sets.
  const brokenFix = (x: Outcome) => brokenChecks.filter((c) => c.gap(x) < c.gap(nothing) - 1e-12 || (c.ok(x) && !c.ok(nothing))).map((c) => c.key)
  // Worse than doing nothing on any goal, including one doing nothing keeps.
  const worse = (x: Outcome) => checks.some((c) => c.gap(x) > c.gap(nothing) + 1e-12)
  // Minimal plans only: dropping any one intervention must make the plan worse.
  const redundant = (n: Node) =>
    n.ivs.length > 1 &&
    n.ivs.some((_, i) => {
      const sub = seen.get(n.ivs.filter((_, j) => j !== i).map(keyOf).join(';'))
      return sub !== undefined && score(sub) <= score(n) + 1e-9
    })
  const pool = [...seen.values()].filter((n) => {
    if (worse(n.out) || redundant(n)) return false
    return broken.length ? brokenFix(n.out).length > 0 : n.cost < nothingCost - 1e-9
  })
  pool.sort((a, b) => score(a) - score(b) || a.depth - b.depth || a.key.localeCompare(b.key))
  const chosen: Node[] = []
  const max = Math.max(1, o.maxPlans ?? 3)
  for (const n of pool) {
    const kinds = new Set(n.ivs.map((i) => i.kind))
    const similar = chosen.some((c) => {
      const other = new Set(c.ivs.map((i) => i.kind))
      const inter = [...kinds].filter((k) => other.has(k)).length
      return inter / (kinds.size + other.size - inter) >= 0.5
    })
    if (similar) continue
    chosen.push(n)
    if (chosen.length >= max) break
  }
  // Robustness on matched seeds.
  const K = Math.max(1, o.seeds ?? 8)
  const seeds = seedsFor(K, scenario.seed)
  const plans: RecoveryPlan[] = chosen.map((n, i) => {
    const runs = seeds.map((seed) => {
      const s: Scenario = { ...scenario, interventions: [...existing, ...n.ivs] }
      return outcome(run(o.hazards ? withHazards(metro, s, seed) : { ...s, seed }))
    })
    const steps: RecoveryStep[] = n.ivs.map((iv) => {
      const a = detailOf.get(keyOf(iv))
      return { day: iv.day, kind: iv.kind, label: interventionKinds[iv.kind].label, detail: a?.detail ?? iv.kind, cost: a?.cost ?? 0 }
    })
    const fixes = brokenFix(n.out)
    const missed = misses(n.out)
    const delta = (a: Outcome, b: Outcome): Outcome => {
      const out = {} as Outcome
      for (const k of Object.keys(a) as (keyof Outcome)[]) out[k] = a[k] - b[k]
      return out
    }
    const vn = delta(n.out, nothing)
    const fixedText = fixes.length
      ? `${n.restores ? 'Meets every goal' : 'Improves'} (${brokenChecks
          .filter((c) => fixes.includes(c.key))
          .map((c) => `${c.describe(n.out)} vs ${c.describe(nothing)} doing nothing`)
          .join('; ')})`
      : 'Lowers the cost of the disruption'
    const costText =
      `; versus doing nothing it ${vn.money >= 0 ? 'adds' : 'costs'} ${dollars(Math.abs(vn.money))} of money kept` +
      (Math.abs(vn.travel) >= 0.5 ? `, ${vn.travel > 0 ? 'adds' : 'saves'} ${Math.abs(Math.round(vn.travel))} min a day of travel` : '') +
      (Math.abs(vn.wellbeing) >= 0.005 ? `, wellbeing ${vn.wellbeing > 0 ? '+' : '−'}${Math.abs(vn.wellbeing).toFixed(2)}` : '') +
      (n.out.owed ? `; ${dollars(n.out.owed)} still owed after the season` : '')
    const restored = runs.filter((x) => misses(x).length === 0).length / K
    return {
      id: `R${i + 1}`,
      rank: i + 1,
      interventions: n.ivs,
      steps,
      outcome: n.out,
      versusNothing: vn,
      versusBaseline: delta(n.out, baseline),
      restores: n.restores,
      violations: missed.map((c) => `${c.label}: ${c.describe(n.out)}`),
      fixes,
      cost: n.cost,
      robustness: {
        seeds: K,
        restored,
        lowestP10: q10(runs.map((x) => x.lowest)),
        moneyP10: q10(runs.map((x) => x.money)),
      },
      reason: `${fixedText}${costText}. Holds on ${Math.round(restored * 100)} % of ${K} matched seeds.`,
    }
  })
  const full = broken.length === 0 || plans.some((p) => p.restores)
  const message = !broken.length
    ? plans.length
      ? 'Doing nothing already keeps every goal; these plans reduce the cost of the disruption.'
      : 'Doing nothing already keeps every goal, and no searched plan lowers the cost further.'
    : full
      ? (() => {
          const n = plans.filter((p) => p.restores).length
          return `${n} plan${n === 1 ? ' restores' : 's restore'} every goal.`
        })()
      : plans.length
        ? `Nothing searched fully fixes this: the best plan still misses ${plans[0].violations.join('; ')}.`
        : 'Nothing searched fully fixes this, and no searched plan improves on doing nothing.'
  return { ...base(message, plans, full, actions.length), searched }
}
const ORDER: InterventionKind[] = [
  'move-home',
  'change-mode',
  'work-from-home',
  'shift-departure',
  'buy-bike',
  'side-income',
  'cut-budget',
  'emergency-loan',
  'defer-obligations',
]
function order(a: Intervention, b: Intervention) {
  return a.day - b.day || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || keyOf(a).localeCompare(keyOf(b))
}
function keyOf(i: Intervention) {
  return [i.kind, i.day, i.means ?? '', i.listing ?? '', i.category ?? '', i.share ?? '', i.amount ?? '', i.hours ?? '', i.minutes ?? '', i.count ?? '', i.days ?? '', i.months ?? '', i.rideHail ?? ''].join(',')
}
export type { Disruption, Means }
