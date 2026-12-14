import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reconcile } from '../../src/model/finance'
import { sample } from '../../src/model/graph'
import { rng } from '../../src/model/offers'
import {
  disruptionKinds,
  ensemble,
  interventionKinds,
  live,
  locate,
  weather,
  type Disruption,
  type DisruptionKind,
  type Intervention,
  type InterventionKind,
  type Life,
  type Scenario,
} from '../../src/model/life'
import { internship, opportunities, personas, type Persona } from '../../src/model/people'
import type { Means } from '../../src/model/route'
import type { Metro } from '../../src/model/metro'
import { flat, metros } from './fixtures'

const DAY = 1440
function scenario(m: Metro, persona: Persona, extra: Partial<Scenario> = {}): Scenario {
  const family = persona.household.children.length > 0
  const salaried = persona.id === 'graduate' || persona.id === 'professional' || family
  const opportunity = salaried
    ? opportunities.find((o) => o.city === m.offer.id && o.pay.kind === 'salary')!
    : internship(m.offer)
  const home = family
    ? m.listings.find((l) => l.kind === 'three' || l.kind === 'house')!.id
    : m.offer.id + '-home-0'
  const means: Means = persona.owns.car ? 'car' : persona.owns.bike ? 'bike' : 'transit'
  return { persona, opportunity, home, mobility: { means, depart: 495, rideHail: true }, seed: 11, ...extra }
}
/** Structural invariants every simulated life must satisfy. */
function check(m: Metro, life: Life) {
  assert.deepEqual(reconcile(life.ledger, life.days), [])
  let previous = life.ledger.opening
  for (const day of life.days) {
    assert.ok(Number.isSafeInteger(day.balance))
    assert.equal(
      day.balance - previous,
      day.cash.reduce((s, e) => s + e.amount, 0),
      'day cash explains the balance change',
    )
    assert.ok(day.cash.every((e) => e.day === day.index))
    previous = day.balance
    let t = 0,
      here = day.activities[0].place
    for (const a of day.activities) {
      assert.equal(a.start, t, `day ${day.index}: ${a.label} starts where the previous activity ended`)
      assert.ok(a.end > a.start && a.outdoors >= 0 && a.outdoors <= a.end - a.start)
      if (a.kind === 'travel') {
        const j = a.journey!
        assert.equal(a.from!.node, here.node)
        assert.equal(j.from, a.from!.node)
        assert.equal(j.to, a.place.node)
        assert.equal(j.start, a.start)
        assert.equal(j.end, a.end)
        let point = m.router.nodes[j.from],
          minute = j.start
        for (const l of j.legs) {
          assert.deepEqual(l.path.points[0], point, 'no tears between legs')
          assert.ok(l.start >= minute && l.end >= l.start, 'no time reversals')
          point = l.path.points.at(-1)!
          minute = l.end
        }
        assert.deepEqual(point, m.router.nodes[j.to])
        assert.ok(day.journeys.includes(j))
      } else
        assert.equal(a.place.node, here.node, `day ${day.index}: ${a.label} happens where the traveller is`)
      here = a.place
      t = a.end
    }
    assert.equal(t, DAY, 'activities cover the 24 hours')
    assert.equal(day.journeys.length, day.activities.filter((a) => a.kind === 'travel').length)
  }
  const first = life.days[0].activities[0].place
  assert.equal(first.kind, 'home')
}

const everyDisruption: (Disruption | null)[] = [
  null,
  ...(Object.keys(disruptionKinds) as DisruptionKind[]).map((kind) => ({
    kind,
    day: 20,
    days: kind === 'job-loss' ? undefined : 10,
  })),
]
for (const m of metros)
  test(
    m.offer.name +
      ': the ledger reconciles to the cent and every day is whole for every persona under every disruption',
    () => {
      for (const persona of Object.values(personas))
        for (const d of everyDisruption) {
          const life = live(m, scenario(m, persona, { disruptions: d ? [d] : [] }))
          assert.equal(life.days.length, 90)
          check(m, life)
        }
    },
  )

test('every means works for every persona, with and without a world pack', () => {
  for (const m of [metros[2], flat[0]])
    for (const persona of Object.values(personas))
      for (const means of ['walk', 'bike', 'car', 'transit', 'bike+transit', 'ride'] as Means[]) {
        const life = live(
          m,
          scenario(m, persona, { mobility: { means, depart: 480, rideHail: false }, days: 21 }),
        )
        check(m, life)
      }
})

test('the same seed gives identical output; a different plan keeps the weather, delays and incidentals', () => {
  const m = metros[0],
    base = scenario(m, personas.student)
  const a = live(m, base),
    b = live(m, base)
  assert.deepEqual(a, b)
  const plans: Partial<Scenario>[] = [
    { mobility: { means: 'bike', depart: 470, rideHail: false } },
    { home: m.listings[40].id },
    { lifestyle: { exerciseAt: 'park', venue: 1, budget: { dining: 0.5 }, social: 1 } },
    { persona: personas.international },
  ]
  const incidentals = (l: Life) => l.ledger.entries.filter((e) => e.cat === 'incidentals')
  for (const p of plans) {
    const c = live(m, { ...base, ...p })
    assert.deepEqual(
      c.days.map((d) => d.weather),
      a.days.map((d) => d.weather),
    )
    assert.deepEqual(incidentals(c), incidentals(a))
  }
  assert.notDeepEqual(
    live(m, { ...base, seed: 12 }).days.map((d) => d.weather),
    a.days.map((d) => d.weather),
  )
  assert.deepEqual(
    weather(m.climate, 11, '2026-06-01', 90),
    a.days.map((d) => d.weather),
  )
})

const everyIntervention: Intervention[] = (Object.keys(interventionKinds) as InterventionKind[]).map(
  (kind) => ({
    kind,
    day: 30,
    means: 'bike',
    listing: 'seattle-010',
    category: 'dining',
    share: 0.6,
    amount: 25000,
    hours: 5,
    minutes: -20,
    count: 2,
    months: 4,
    days: 20,
  }),
)
test('an intervention or disruption changes nothing before its day, and something from it', () => {
  const m = metros[0],
    base = scenario(m, personas.graduate, { home: 'seattle-home-2' })
  const plain = live(m, base)
  const all: (Intervention | Disruption)[] = [
    ...everyIntervention,
    ...everyDisruption.filter((d): d is Disruption => !!d).map((d) => ({ ...d, day: 30 })),
  ]
  for (const e of all) {
    const isDisruption = e.kind in disruptionKinds
    const changed = live(
      m,
      isDisruption
        ? { ...base, disruptions: [e as Disruption] }
        : { ...base, interventions: [e as Intervention] },
    )
    check(m, changed)
    assert.deepEqual(
      changed.days.slice(0, 30),
      plain.days.slice(0, 30),
      e.kind + ' leaves earlier days untouched',
    )
    assert.notDeepEqual(changed.days.slice(30), plain.days.slice(30), e.kind + ' changes something')
  }
})

test('disruptions act on the right days with the right money', () => {
  const m = metros[0],
    base = scenario(m, personas.student)
  const plain = live(m, base)
  const repair = live(m, { ...base, disruptions: [{ kind: 'repair-bill', day: 10, amount: 65000 }] })
  assert.equal(plain.ledger.closing - repair.ledger.closing, 65000)
  const outage = live(m, { ...base, disruptions: [{ kind: 'transit-outage', day: 15, days: 14 }] })
  const transitLegs = (l: Life, from: number, to: number) =>
    l.days
      .slice(from, to)
      .flatMap((d) => d.journeys.flatMap((j) => j.legs))
      .filter((x) => x.via === 'rail' || x.via === 'bus').length
  assert.equal(transitLegs(outage, 15, 29), 0)
  assert.ok(transitLegs(outage, 29, 60) > 0 && transitLegs(plain, 15, 29) > 0)
  const storm = live(m, { ...base, disruptions: [{ kind: 'storm', day: 40, days: 3 }] })
  assert.deepEqual(
    storm.days.slice(40, 43).map((d) => d.weather.sky),
    ['storm', 'storm', 'storm'],
  )
  const lost = live(m, { ...base, disruptions: [{ kind: 'job-loss', day: 45 }] })
  assert.ok(lost.days.slice(45).every((d) => d.employment === 'lost' && d.type === 'off'))
  assert.ok(lost.metrics.income.gross < plain.metrics.income.gross)
  const delayed = live(m, { ...base, disruptions: [{ kind: 'delayed-start', day: 0, days: 14 }] })
  assert.equal(
    delayed.days.findIndex((d) => d.type === 'office'),
    14,
  )
  const f1 = scenario(m, personas.international)
  const papers = live(m, { ...f1, disruptions: [{ kind: 'paperwork-delay', day: 0, days: 21 }] })
  assert.ok(
    papers.days
      .slice(0, 21)
      .every((d) => d.employment === 'blocked' && d.activities.every((a) => a.kind !== 'work')),
  )
  assert.ok(papers.metrics.income.gross < live(m, f1).metrics.income.gross)
  const raise = live(m, { ...base, disruptions: [{ kind: 'rent-increase', day: 5, share: 0.1 }] })
  const rents = (l: Life) =>
    l.ledger.entries.filter((e) => e.cat === 'rent' && e.day > 5).map((e) => e.amount)
  assert.deepEqual(
    rents(raise),
    rents(plain).map((r) => Math.round(r * 1.1)),
  )
  const shared = m.byId.get(base.home as string)!
  const roommate = live(m, { ...base, disruptions: [{ kind: 'roommate-leaves', day: 25, days: 40 }] })
  assert.deepEqual(
    rents(roommate),
    rents(plain).map((r) => Math.round((r * (shared.shared + 1)) / shared.shared)),
  )
  const hourly = live(m, { ...base, disruptions: [{ kind: 'reduced-hours', day: 0, hours: 20 }] })
  assert.ok(
    Math.abs(
      hourly.metrics.income.gross +
        hourly.metrics.income.unpaid -
        (plain.metrics.income.gross + plain.metrics.income.unpaid) / 2,
    ) < 100,
  )
  const biker = { ...base, mobility: { means: 'bike' as Means, depart: 495, rideHail: false } }
  const theft = live(m, { ...biker, disruptions: [{ kind: 'bike-theft', day: 20, days: 5 }] })
  assert.ok(theft.days.slice(20, 25).every((d) => d.means === 'transit'))
  assert.ok(theft.ledger.entries.some((e) => e.day === 25 && e.cat === 'bike'))
  const driver = scenario(m, personas.professional)
  const broken = live(m, { ...driver, disruptions: [{ kind: 'car-breakdown', day: 22, days: 5 }] })
  assert.ok(broken.days.slice(22, 27).every((d) => d.means === 'ride'))
  assert.ok(broken.metrics.commute.rideHail > 0)
})

test('interventions do what they say', () => {
  const m = metros[0],
    base = scenario(m, personas.student)
  const plain = live(m, base)
  const moved = live(m, { ...base, interventions: [{ kind: 'move-home', day: 20, listing: 'seattle-050' }] })
  assert.ok(moved.days.slice(20).every((d) => d.home === 'seattle-050') && moved.days[19].home === base.home)
  assert.ok(
    moved.ledger.entries.some((e) => e.cat === 'deposit-return' && e.day === 50),
    'Washington returns the deposit within 30 days',
  )
  const remote = live(m, { ...base, interventions: [{ kind: 'work-from-home', day: 0, count: 2 }] })
  assert.ok(remote.metrics.commute.officeDays < plain.metrics.commute.officeDays)
  assert.ok(
    remote.days
      .filter((d) => d.type === 'remote')
      .every((d) => d.journeys.every((j) => j.to !== m.work.node)),
  )
  const early = live(m, { ...base, interventions: [{ kind: 'shift-departure', day: 0, minutes: -30 }] })
  assert.equal(early.days[0].journeys[0].start, base.mobility.depart - 30)
  const side = live(m, { ...base, interventions: [{ kind: 'side-income', day: 0, amount: 20000, hours: 5 }] })
  assert.ok(side.metrics.income.side > 0 && side.metrics.timeUse['side-work'] > 0)
  assert.ok(side.metrics.wellbeing.freeMinutes < plain.metrics.wellbeing.freeMinutes)
  const f1 = live(m, {
    ...scenario(m, personas.international),
    interventions: [{ kind: 'side-income', day: 3, amount: 10000, hours: 4 }],
  })
  assert.ok(f1.warnings.some((w) => w.includes('F-1')))
  const loan = live(m, {
    ...base,
    interventions: [{ kind: 'emergency-loan', day: 5, amount: 300000, months: 6 }],
  })
  assert.ok(loan.risk.lowest > plain.risk.lowest)
  const cut = live(m, {
    ...base,
    interventions: [{ kind: 'cut-budget', day: 0, category: 'dining', share: 0.5 }],
  })
  assert.ok(
    cut.metrics.spending.dining! < plain.metrics.spending.dining! &&
      cut.metrics.wellbeing.socialPerWeek < plain.metrics.wellbeing.socialPerWeek,
  )
  const defer = live(m, {
    ...scenario(m, personas.graduate),
    interventions: [{ kind: 'defer-obligations', day: 0, days: 40 }],
  })
  const loans = defer.ledger.entries.filter((e) => e.cat === 'obligations')
  assert.ok(loans.every((e) => e.day >= 40) && loans.length > 0)
})

test('daily life: real places, weekends with outings, groceries on cadence, childcare runs for families', () => {
  const m = metros[2]
  const student = live(m, scenario(m, personas.student))
  for (const d of student.days.filter((x) => x.weekday >= 5)) {
    assert.ok(
      d.activities.some((a) => a.place.kind !== 'home' && a.kind !== 'travel'),
      d.date + ' has an outing',
    )
    assert.ok(d.activities.filter((a) => a.kind !== 'sleep').length >= 6)
  }
  const grocery = student.days.filter((d) =>
    d.activities.some((a) => a.kind === 'errand' && a.place.kind === 'grocery'),
  ).length
  assert.ok(Math.abs(grocery - 90 / personas.student.habits.groceryEvery) <= 1)
  if (m.world) assert.ok(student.days.flatMap((d) => d.activities).some((a) => a.place.source === 'poi'))
  const fallback = live(flat[2], scenario(flat[2], personas.student))
  assert.ok(fallback.days.flatMap((d) => d.activities).every((a) => a.place.source !== 'poi'))
  const family = live(m, scenario(m, personas.family))
  for (const d of family.days.filter((x) => x.type === 'office')) {
    const care = d.activities.filter((a) => a.kind === 'care')
    assert.equal(care.length, 2, 'drop-off and pick-up')
    assert.ok(care.every((a) => a.place.kind === 'school'))
  }
  assert.ok(family.metrics.spending.childcare! > 0)
  const office = student.days.find((d) => d.type === 'office')!
  assert.deepEqual(
    office.activities
      .filter((a) => a.kind !== 'travel')
      .map((a) => a.kind)
      .slice(0, 4),
    ['sleep', 'personal', 'meal', 'personal'],
  )
})

test('metrics: time use sums to the horizon, wellbeing follows its formulas, taxes follow the persona', () => {
  const m = metros[2]
  for (const persona of Object.values(personas)) {
    const life = live(m, scenario(m, persona))
    const minutes = Object.values(life.metrics.timeUse).reduce((a, b) => a + b, 0)
    assert.equal(minutes, 90 * DAY)
    const w = life.metrics.wellbeing
    assert.ok(
      Math.abs(
        w.index -
          (w.restedNights +
            Math.min(1, w.freeMinutes / 180) +
            w.natureWeeks +
            Math.min(1, w.socialPerWeek / 2)) /
            4,
      ) < 1e-12,
    )
    assert.ok(w.sleepHours > 5 && w.sleepHours < 11 && w.restedNights >= 0 && w.restedNights <= 1)
    const fica = life.ledger.totals.fica ?? 0
    if (persona.status.ficaExempt) assert.equal(fica, 0)
    else assert.ok(fica < 0)
    assert.ok((life.ledger.totals['local-tax'] ?? 0) < 0, 'New York City residents pay city tax')
    assert.equal(life.risk.daysBelowZero, life.days.filter((d) => d.balance < 0).length)
    assert.equal(life.risk.lowest, Math.min(persona.savings, ...life.days.map((d) => d.balance)))
  }
  const seattle = live(metros[0], scenario(metros[0], personas.student))
  assert.equal(seattle.ledger.totals['state-tax'] ?? 0, 0)
})

test('matched-seed ensembles give ordered daily bands and pair runs across plans', () => {
  const m = metros[1],
    s = scenario(m, personas.graduate)
  const a = ensemble(m, s, 16),
    b = ensemble(m, { ...s, mobility: { ...s.mobility, means: 'car' } }, 16)
  assert.deepEqual(a.seeds, b.seeds)
  assert.equal(a.bands.p50.length, 90)
  for (let d = 0; d < 90; d++) assert.ok(a.bands.p10[d] <= a.bands.p50[d] && a.bands.p50[d] <= a.bands.p90[d])
  assert.deepEqual(a, ensemble(m, s, 16))
  assert.equal(a.finals[3], live(m, { ...s, seed: a.seeds[3] }).ledger.closing)
  assert.ok(a.belowZero >= 0 && a.belowZero <= 1)
})

test('extreme inputs are clamped, never throw and still give whole days', () => {
  const m = metros[1]
  const busy: Persona = {
    ...personas.family,
    habits: { sleep: 900, wake: 1400, exercise: 7, social: 7, groceryEvery: 1, lunchOut: 1 },
  }
  const opp = {
    ...opportunities.find((o) => o.city === 'dallas' && o.pay.kind === 'salary')!,
    hoursPerWeek: 70,
    shift: 1300,
  }
  const life = live(m, {
    ...scenario(m, busy),
    opportunity: opp,
    mobility: { means: 'walk', depart: 1380, rideHail: false },
    interventions: [
      { kind: 'shift-departure', day: 10, minutes: 600 },
      { kind: 'side-income', day: 5, amount: 1000, hours: 40 },
    ],
    disruptions: [{ kind: 'storm', day: 0, days: 90 }],
  })
  check(m, life)
  assert.ok(life.warnings.every((w) => !w.includes('overran')))
})

test('a move resets rent changes, and drivers without a car rent one', () => {
  const m = metros[0],
    base = scenario(m, personas.student)
  const raised = live(m, {
    ...base,
    disruptions: [{ kind: 'rent-increase', day: 2, share: 0.2 }],
    interventions: [{ kind: 'move-home', day: 40, listing: 'seattle-020' }],
  })
  const after = raised.ledger.entries.filter(
    (e) => e.cat === 'rent' && e.day > 40 && e.memo.startsWith('Rent ·'),
  )
  assert.ok(after.length > 0 && after.every((e) => e.amount === -m.byId.get('seattle-020')!.rent))
  const driver = live(m, { ...base, mobility: { means: 'car', depart: 495, rideHail: false } })
  const rentals = driver.ledger.entries.filter((e) => e.memo.startsWith('Car rental'))
  assert.deepEqual(
    rentals.map((e) => e.day),
    [0, 30, 60],
  )
  const switched = live(m, { ...base, interventions: [{ kind: 'change-mode', day: 45, means: 'car' }] })
  assert.deepEqual(
    switched.ledger.entries.filter((e) => e.memo.startsWith('Car rental')).map((e) => e.day),
    [45, 75],
  )
})

test('locate follows the day: at home asleep, on the journey legs while travelling, at the office at work', () => {
  const m = metros[0],
    life = live(m, scenario(m, personas.student))
  const day = life.days.find((d) => d.type === 'office')!
  assert.deepEqual(locate(day, 60).point, day.activities[0].place.point)
  const trip = day.activities.find((a) => a.kind === 'travel')!
  for (const l of trip.journey!.legs)
    if (l.end > l.start) assert.deepEqual(locate(day, (l.start + l.end) / 2).point, sample(l.path, 0.5))
  const work = day.activities.find((a) => a.kind === 'work')!
  assert.deepEqual(locate(day, work.start + 1).point, m.work.point)
  assert.equal(locate(day, work.start + 1).action, 'Work')
})

test('property: random personas, homes, means, lifestyles and stacked events always give whole, reconciled days', () => {
  const r = rng(2026),
    pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const dk = Object.keys(disruptionKinds) as DisruptionKind[],
    ik = Object.keys(interventionKinds) as InterventionKind[]
  for (let k = 0; k < 150; k++) {
    const m = pick([...metros, ...flat])
    const life = live(m, {
      persona: pick(Object.values(personas)),
      opportunity: pick([internship(m.offer), ...opportunities.filter((o) => o.city === m.offer.id)]),
      home: pick(m.listings).id,
      mobility: {
        means: pick(['walk', 'bike', 'car', 'transit', 'bike+transit', 'ride'] as Means[]),
        depart: 360 + Math.floor(r() * 300),
        rideHail: r() < 0.5,
      },
      lifestyle: {
        exerciseAt: pick(['gym', 'park', 'home'] as const),
        venue: Math.floor(r() * 3),
        budget: {},
        social: Math.floor(r() * 8),
        exercise: Math.floor(r() * 8),
        groceryEvery: 1 + Math.floor(r() * 10),
      },
      disruptions: Array.from({ length: Math.floor(r() * 5) }, () => ({
        kind: pick(dk),
        day: Math.floor(r() * 90),
        days: 1 + Math.floor(r() * 40),
        amount: Math.floor(r() * 300000),
        share: r() * 0.5,
        hours: Math.floor(r() * 40),
      })),
      interventions: Array.from({ length: Math.floor(r() * 5) }, () => ({
        kind: pick(ik),
        day: Math.floor(r() * 90),
        days: 1 + Math.floor(r() * 40),
        means: pick(['walk', 'bike', 'car', 'transit', 'bike+transit', 'ride'] as Means[]),
        listing: pick(m.listings).id,
        category: pick(['groceries', 'dining', 'fun', 'fitness'] as const),
        share: r(),
        amount: Math.floor(r() * 200000),
        hours: Math.floor(r() * 20),
        minutes: Math.floor(r() * 120) - 60,
        count: Math.floor(r() * 6),
        months: 1 + Math.floor(r() * 12),
      })),
      seed: Math.floor(r() * 1e6),
      days: 30 + Math.floor(r() * 120),
      start: pick(['2026-06-01', '2026-01-15', '2026-11-20', '2026-12-28']),
    })
    check(m, life)
    assert.ok(!life.warnings.some((w) => w.includes('overran')))
  }
})
