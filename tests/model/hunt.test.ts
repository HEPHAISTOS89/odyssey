import { test } from 'node:test'
import assert from 'node:assert/strict'
import { annualTax, RATES, withhold, type State, type TaxProfile } from '../../src/model/finance'
import { commuteTimes, search } from '../../src/model/housing'
import { ensemble, holiday, live, moneyOf, type Life, type Scenario } from '../../src/model/life'
import { explore, type Constraints, type ExploreBase } from '../../src/model/optimize'
import { recover, type Outcome } from '../../src/model/recovery'
import { internship, opportunities, personas } from '../../src/model/people'
import { metros } from './fixtures'

// Regression and property tests from the wave 4 bug hunt: each test failed before its fix.

const seattle = metros[0]
const engineer = opportunities.find((o) => o.id === 'seattle-engineer')!
const season = (start: string, extra: Partial<Scenario> = {}): Life =>
  live(seattle, {
    persona: personas.graduate,
    opportunity: { ...engineer, start },
    home: seattle.listings[5].id,
    mobility: { means: 'transit', depart: 480, rideHail: true },
    seed: 3,
    ...extra,
  })
const wagesByYear = (life: Life) => {
  const out = new Map<number, number>()
  for (const e of life.ledger.entries)
    if (e.cat === 'wages') {
      const y = Number(life.days[e.day].date.slice(0, 4))
      out.set(y, (out.get(y) ?? 0) + e.amount)
    }
  return out
}

test('the year-end tax estimate covers every tax year of the season, not only 2026', () => {
  // The same $128,000 job for 90 days from a Monday, in summer 2026 and from 4 January 2027. Salaried holidays are
  // paid, so both seasons earn the same; with the 2026 tables applied to both, the estimates must be equal.
  const summer = season('2026-06-01'),
    winter = season('2027-01-04')
  assert.equal(winter.metrics.income.gross, summer.metrics.income.gross)
  assert.equal(winter.metrics.taxes.withheld, summer.metrics.taxes.withheld)
  assert.ok(summer.metrics.taxes.liability > 0)
  // Before the fix: liability $0 and every withheld dollar reported as an "expected refund" ($8,341.96).
  assert.equal(winter.metrics.taxes.liability, summer.metrics.taxes.liability)
  assert.equal(winter.metrics.taxes.refund, summer.metrics.taxes.refund)
  assert.ok(winter.warnings.some((w) => /2027/.test(w) && /2026 tables/.test(w)))
  assert.ok(!summer.warnings.some((w) => /tables/.test(w)))

  // A season across New Year: each year's wages are taxed in their own year, the person's earlier wages
  // (priorIncome) only in the year of arrival.
  const across = season('2026-11-02')
  const byYear = wagesByYear(across)
  assert.deepEqual([...byYear.keys()], [2026, 2027])
  const p = personas.graduate
  const profile: TaxProfile = { resident: true, filing: 'single', ficaExempt: false, treaty: null, state: 'WA', nyc: false }
  const marginal = (own: number, gross: number) => {
    const hh = own + p.household.partnerIncome
    const h0 = annualTax(hh, profile),
      h1 = annualTax(hh + gross, profile),
      w0 = annualTax(own, profile),
      w1 = annualTax(own + gross, profile)
    return (
      h1.federal + h1.state + h1.local - (h0.federal + h0.state + h0.local) +
      (h1.medicare - h0.medicare) +
      (w1.socialSecurity + w1.payroll - (w0.socialSecurity + w0.payroll))
    )
  }
  const expected = marginal(p.priorIncome, byYear.get(2026)!) + marginal(0, byYear.get(2027)!)
  assert.equal(across.metrics.taxes.liability, expected)
  assert.equal(across.metrics.taxes.refund, across.metrics.taxes.withheld - expected)
  assert.ok(RATES.federalBrackets.year === 2026)
})

test('explore: the current plan obeys the hard rules too; a plan that breaks one is never feasible or on the front', () => {
  // The person's current plan is screened directly, never pruned, so rent, means and home rules must be judged.
  const base: ExploreBase = {
    persona: personas.student,
    opportunity: internship(seattle.offer),
    seed: 128,
    home: 'seattle-home-0',
    mobility: { means: 'transit', depart: 495, rideHail: true },
  }
  const home = seattle.byId.get('seattle-home-0')!
  assert.ok(home.sqm < 30 && home.shared > 0)
  const rules: [Constraints, (c: { choice: { means: string; home: string } }) => boolean][] = [
    [{ maxRent: home.rent - 100 }, (c) => seattle.byId.get(c.choice.home)!.rent > home.rent - 100],
    [{ means: ['bike', 'walk'] }, (c) => !['bike', 'walk'].includes(c.choice.means)],
    [{ home: { private: true } }, (c) => seattle.byId.get(c.choice.home)!.shared > 0],
    [{ home: { minSqm: 30 } }, (c) => seattle.byId.get(c.choice.home)!.sqm < 30],
  ]
  for (const [constraints, breaks] of rules) {
    const x = explore(seattle, base, { constraints, population: 24, generations: 3, rngSeed: 1, seeds: 2 })
    const current = x.candidates[x.current!]
    assert.ok(breaks(current), 'the current plan breaks the rule under test')
    assert.equal(current.feasible, false, `current plan reported feasible under ${JSON.stringify(constraints)}`)
    assert.ok(current.violations.length > 0)
    for (const id of x.frontAll) assert.ok(!breaks(x.candidates[id]), `front member ${id} breaks ${JSON.stringify(constraints)}`)
    if (x.recommended) assert.ok(!breaks(x.candidates[x.recommended.id]))
  }
})

test('recover never returns a plan that does worse than doing nothing on any goal, broken or kept', () => {
  // Found by the property search: doing nothing misses the cash floor by 25 cents; switching from a rented car to
  // transit meets it but takes the bad-day commute to 37 minutes against a 31-minute goal doing nothing kept.
  const nyc = metros.find((m) => m.offer.id === 'nyc')!
  const scenario: Scenario = {
    persona: personas.student,
    opportunity: opportunities.find((o) => o.id === 'nyc-scientist')!,
    home: 'nyc-013',
    mobility: { means: 'car', depart: 480, rideHail: false },
    seed: 23,
    disruptions: [{ kind: 'storm', day: 10 }],
  }
  const r = recover(nyc, scenario, { maxPlans: 3 })
  const g = r.goals
  const gaps = (o: Outcome) => ({
    cash: Math.max(0, g.cashFloor - o.lowest),
    commute: Math.max(0, o.commuteP90 - g.maxCommute),
    late: Math.max(0, o.lateShare - g.maxLateShare - 1e-9),
  })
  const nothing = gaps(r.nothing)
  assert.ok(nothing.cash > 0 && nothing.commute === 0, 'doing nothing breaks the cash goal only')
  assert.ok(r.plans.length > 0)
  for (const p of r.plans) {
    const x = gaps(p.outcome)
    for (const k of ['cash', 'commute', 'late'] as const)
      assert.ok(x[k] <= nothing[k], `${p.id} (${p.steps.map((s) => s.detail).join(', ')}) is worse than doing nothing on ${k}`)
  }
})

const plain: Scenario = {
  persona: personas.graduate,
  opportunity: engineer,
  home: seattle.listings[5].id,
  mobility: { means: 'transit', depart: 480, rideHail: true },
  seed: 3,
}

test('hostile scenario values give a named error, never NaN in the ledger or a TypeError deep inside', () => {
  const cases: [string, Scenario, RegExp][] = [
    ['savings NaN', { ...plain, persona: { ...plain.persona, savings: NaN } }, /persona\.savings/],
    ['departure NaN', { ...plain, mobility: { ...plain.mobility, depart: NaN } }, /mobility\.depart/],
    ['shift Infinity', { ...plain, opportunity: { ...engineer, shift: Infinity } }, /opportunity\.shift/],
    ['disruption day NaN', { ...plain, disruptions: [{ kind: 'job-loss', day: NaN }] }, /disruptions\[0\]\.day/],
    ['horizon of 0 days', { ...plain, days: 0 }, /days/],
    ['horizon NaN', { ...plain, days: NaN }, /days/],
    ['start "June"', { ...plain, start: 'June' }, /date/],
    ['start 2026-13-45', { ...plain, start: '2026-13-45' }, /date/],
    ['opportunity start 2026-02-30', { ...plain, opportunity: { ...engineer, start: '2026-02-30' } }, /date/],
    ['savings of half a cent', { ...plain, persona: { ...plain.persona, savings: 150.5 } }, /whole cents/],
  ]
  for (const [name, s, message] of cases) {
    assert.throws(() => live(seattle, s), (e: Error) => !(e instanceof TypeError) && !(e instanceof RangeError) && message.test(e.message), name)
    assert.throws(() => recover(seattle, { ...s, disruptions: [...(s.disruptions ?? []), { kind: 'storm', day: 1 }] }), (e: Error) => message.test(e.message), `recover: ${name}`)
  }
  // A leap day is a real date.
  assert.equal(live(seattle, { ...plain, start: '2028-02-29', days: 3 }).days[0].date, '2028-02-29')
})

test('hostile but finite values stay sane: rent is never paid to the renter, a loan is always repaid, payroll tax is never negative', () => {
  const base = live(seattle, plain)
  // A rent "increase" of −200 % used to make the landlord pay the renter every month.
  const cut = live(seattle, { ...plain, disruptions: [{ kind: 'rent-increase', day: 5, share: -2 }] })
  assert.ok(cut.ledger.entries.every((e) => e.cat !== 'rent' || e.amount <= 0))
  // A loan over 0 months (or 2.5, or at a negative rate) used to leave money that was never repaid nor owed.
  for (const loan of [{ months: 0 }, { months: 2.5 }, { months: 6, apr: -12 }]) {
    const l = live(seattle, { ...plain, interventions: [{ kind: 'emergency-loan', day: 5, amount: 100_000, ...loan }] })
    assert.ok(moneyOf(l) <= moneyOf(base), `borrowing ${JSON.stringify(loan)} raised net worth by ${moneyOf(l) - moneyOf(base)}`)
  }
  for (const state of ['WA', 'NY', 'CA', 'IL', 'TX'] as State[]) {
    const p: TaxProfile = { resident: true, filing: 'single', ficaExempt: false, treaty: null, state, nyc: state === 'NY' }
    for (const wages of [-1, -100_000, -1e9]) {
      for (const [k, v] of Object.entries(annualTax(wages, p))) assert.ok(v >= 0, `annualTax(${wages}) ${state} ${k} = ${v}`)
      for (const [k, v] of Object.entries(withhold(wages, 26, { gross: 0, fica: 0 }, p))) assert.ok(v >= 0, `withhold(${wages}) ${state} ${k} = ${v}`)
    }
  }
  // An ensemble of no runs is one run, not a TypeError.
  assert.equal(ensemble(seattle, { ...plain, days: 7 }, 0).runs.length, 1)
  // Scenario.home may be a Listing object; recover used to throw on one that is not in the metro's index.
  const own = { ...seattle.listings[5], id: 'my-own-flat' }
  const r = recover(seattle, { ...plain, home: own, days: 30, disruptions: [{ kind: 'repair-bill', day: 3, amount: 900_000 }] }, { maxPlans: 1, seeds: 1 })
  assert.ok(r.baseline.space > 0)
})

test('commuteTimes keys its cache by the listings asked about, not by their count and first id', () => {
  const work = seattle.work.node
  const a = [seattle.listings[3], seattle.listings[10], seattle.listings[20]]
  const b = [seattle.listings[3], seattle.listings[100], seattle.listings[200]]
  const fa = Array.from(commuteTimes(seattle.router, a, work, 'walk', 510))
  const fb = Array.from(commuteTimes(seattle.router, b, work, 'walk', 510))
  const direct = (l: typeof a) => Array.from(seattle.router.field(work, 'walk', { toward: true, at: 510, nodes: l.map((x) => x.node) }))
  assert.deepEqual(fa, direct(a))
  assert.deepEqual(fb, direct(b), 'a second list of the same length and first listing got the first list\'s times')
})

test('New Year’s Day on a Saturday is observed on Friday 31 December, as the other fixed holidays are', () => {
  // 1 January 2028 is a Saturday. Weekday 0 = Monday … 4 = Friday.
  assert.equal(holiday({ month: 11, dom: 31, weekday: 4, monthDays: 31 }), 'New Year’s Day (observed)')
  assert.equal(holiday({ month: 6, dom: 3, weekday: 4, monthDays: 31 }), 'Independence Day (observed)')
  assert.equal(holiday({ month: 11, dom: 24, weekday: 4, monthDays: 31 }), 'Christmas Day (observed)')
  assert.equal(holiday({ month: 11, dom: 31, weekday: 3, monthDays: 31 }), null)
  const life = live(seattle, { ...plain, start: '2027-12-27', days: 10 })
  assert.equal(life.days.find((d) => d.date === '2027-12-31')!.holiday, 'New Year’s Day (observed)')
})

test('a salary is the same salary over 3 to 7 working days a week; the days spread it, they do not scale it', () => {
  // The day rate was annual / 260 on every scheduled day: 4 days a week earned 80 % of the salary, 6 days 120 %.
  const annual = (engineer.pay as { annual: number }).annual
  for (const daysPerWeek of [3, 4, 5, 6, 7]) {
    const l = live(seattle, {
      ...plain,
      opportunity: { ...engineer, daysPerWeek, remoteDays: 0, start: '2026-09-07' },
      start: '2026-09-07',
      days: 182,
    })
    const earned = l.metrics.income.gross - l.metrics.income.stipend + l.metrics.income.unpaid
    assert.ok(Math.abs(earned - annual / 2) <= 26 * daysPerWeek, `${daysPerWeek} days a week earned ${earned} over 26 weeks, not ${annual / 2}`)
  }
})

test('search: "cheaper than X % of matches" counts only the matches that are dearer', () => {
  // It counted the listing itself and every tie: the second cheapest home claimed to be cheaper than 100 %.
  const r = search(seattle.listings, seattle.router, { limit: 40, weights: { rent: 1, commute: 0, space: 0, green: 0, transit: 0 } })
  const rents = seattle.listings.map((l) => l.rent)
  for (const m of r.matches) {
    const said = /\((cheaper|dearer) than (\d+)% of matches\)/.exec(m.why)!
    const share = (said[1] === 'cheaper' ? rents.filter((x) => x > m.listing.rent) : rents.filter((x) => x < m.listing.rent)).length / rents.length
    assert.equal(Number(said[2]), Math.round(share * 100), m.why)
  }
})
