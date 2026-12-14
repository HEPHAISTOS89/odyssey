import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applicationFeeOf, depositCapOf, depositOf, live } from '../../src/model/life'
import { internship, personas, type Persona } from '../../src/model/people'
import { annualTax, RATES, reconcile } from '../../src/model/finance'
import { creditTerms, DEPOSITS, ENGINE_ASSUMPTIONS, FARES } from '../../src/model/rules'
import { offers } from '../../src/model/offers'
import { cities, cityById, opportunities } from '../../src/model/cities'
import { connect } from '../../src/model/graph'
import { readFileSync } from 'node:fs'
import { metros, worldFromDisk } from './fixtures'
import { openMetro } from '../../src/model/metro'
import { explore } from '../../src/model/optimize'
import { recover } from '../../src/model/recovery'

test('rules: Seattle deposit plus move-in fees never exceed one month’s rent; no-credit renters pay a guarantor instead', () => {
  const m = metros[0]
  const rule = DEPOSITS.seattle!.value
  for (const l of m.listings) {
    assert.ok(l.deposit <= l.rent, `${l.id}: listing deposit ${l.deposit} > rent ${l.rent}`)
    for (const p of [personas.student, personas.international]) {
      const fee = applicationFeeOf(l, 'seattle')
      assert.ok(fee <= Math.round(l.rent * rule.feeShare))
      assert.ok(depositOf(p, l, 'seattle') + fee <= l.rent)
    }
  }
  const life = live(m, { persona: personas.international, opportunity: internship(m.offer), home: 'seattle-home-0', mobility: { means: 'transit', depart: 495, rideHail: true }, seed: 1 })
  const day0 = life.days[0].cash
  const l = m.byId.get('seattle-home-0')!
  const deposit = -day0.filter((e) => e.cat === 'deposit').reduce((s, e) => s + e.amount, 0)
  const fees = day0.filter((e) => e.cat === 'fees' && e.memo.startsWith('Application')).reduce((s, e) => s - e.amount, 0)
  // The cap covers the approving landlord's fee; a no-credit renter also paid a rejected application elsewhere.
  assert.equal(fees, applicationFeeOf(l, 'seattle') * creditTerms(personas.international).applications)
  assert.ok(deposit + applicationFeeOf(l, 'seattle') <= l.rent)
  assert.ok(day0.some((e) => e.memo.startsWith('Guarantor')), 'a no-credit renter in Seattle pays the guarantor fee')
  // Dallas (no cap) keeps the larger no-credit deposit.
  const d = metros[1].byId.get('dallas-home-0')!
  assert.equal(depositOf(personas.international, d, 'dallas'), d.deposit + Math.round(d.rent * RATES.noCreditDeposit.value))
})

test('rules: the REACH tariff uses current fares; New York ride-hail surcharges follow geography', () => {
  const [sea, dal, nyc] = metros
  assert.equal(sea.router.tariff.fare, FARES.seattle!.value.fare)
  assert.equal(dal.router.tariff.window, 180)
  assert.equal(offers[0].fare, 275, 'the original engine keeps its historical fare')
  const r = nyc.router
  assert.equal(r.tariff.ride.surcharge, 0)
  assert.equal(r.tariff.zones!.length, 2)
  const inMidtown = r.journey(nyc.listings[0].node, nyc.work.node, 500, 'ride')
  assert.equal(inMidtown.cost, r.fareFor(inMidtown.meters, inMidtown.legs[0].end - inMidtown.legs[0].start) + 275 + 150)
  const queens = (lon: number, lat: number) => r.nearest([(lon + 73.987) * 111320 * Math.cos((40.752 * Math.PI) / 180), (40.752 - lat) * 111320])
  const q = r.journey(queens(-73.945, 40.745), queens(-73.94, 40.75), 500, 'ride')
  assert.equal(q.cost, r.fareFor(q.meters, q.legs[0].end - q.legs[0].start), 'a Queens-only trip pays no Manhattan surcharge')
})

test('rules: per-worker Social Security — a high-earning partner does not stop the person’s own contributions', () => {
  const m = metros[0]
  const person = (partnerIncome: number): Persona => ({
    ...personas.graduate,
    status: { ...personas.graduate.status, filing: 'joint' },
    household: { adults: 2, children: [], partnerIncome },
  })
  const opp = { ...internship(m.offer) }
  const run = (p: Persona) => live(m, { persona: p, opportunity: opp, home: m.listings.find((l) => l.kind === 'two')!.id, mobility: { means: 'transit', depart: 495, rideHail: true }, seed: 3 })
  const b = run(person(30_000_000))
  const gross = b.metrics.income.gross
  // Against the old household-only formula, the person's own Social Security and WA PFML (capped at the wage base)
  // come back: the couple is far above the base, the person alone is not.
  const profile = { resident: true, filing: 'joint' as const, ficaExempt: false, treaty: null, state: 'WA' as const, nyc: false }
  const household = personas.graduate.priorIncome + 30_000_000
  const old = annualTax(household + gross, profile).total - annualTax(household, profile).total
  const expected = gross * (RATES.socialSecurityRate.value + RATES.waPfml.value)
  assert.ok(Math.abs(b.metrics.taxes.liability - old - expected) <= 3, `${b.metrics.taxes.liability - old} vs ${expected}`)
  assert.match(
    live(m, { persona: { ...personas.international, status: { ...personas.international.status, filing: 'joint' } }, opportunity: opp, home: 'seattle-home-0', mobility: { means: 'transit', depart: 495, rideHail: true }, seed: 3 }).warnings.join(' '),
    /married-filing-separately/,
  )
})

test('cities: five catalogued cities; the two new ones are fictional scenarios on real streets, outside the old list', () => {
  assert.deepEqual(cities.map((c) => c.id), ['seattle', 'dallas', 'nyc', 'sf', 'chicago'])
  assert.equal(offers.length, 3)
  for (const id of ['sf', 'chicago']) {
    const c = cityById(id)!
    assert.equal(c.original, false)
    assert.match(c.fictional, /fictional/)
    assert.equal(c.offer.homes.length, 3)
    assert.equal(c.offer.lines.length, 2)
    assert.ok(c.opportunities.some((o) => o.pay.kind === 'hourly') && c.opportunities.some((o) => o.pay.kind === 'salary'))
    const geo = JSON.parse(readFileSync(new URL('../../public/geo/' + c.geo, import.meta.url), 'utf8'))
    const net = connect(c.offer, geo)
    // Every authored anchor (office, homes, stops, venues) lies within 100 m of the real street graph.
    const anchors = [c.offer.office, ...c.offer.homes.map((h) => h.point), ...c.offer.lines.flatMap((l) => l.points), ...c.offer.venues.map((v) => v.point)]
    anchors.forEach((p, i) => {
      const q = [(p[0] - c.center[0]) * 111320 * Math.cos((c.center[1] * Math.PI) / 180), (c.center[1] - p[1]) * 111320]
      const h = net.hubs[i]
      assert.ok(Math.hypot(h[0] - q[0], h[1] - q[1]) < 100, `${id} anchor ${i} is ${Math.round(Math.hypot(h[0] - q[0], h[1] - q[1]))} m from a street`)
    })
  }
  assert.equal(opportunities.filter((o) => o.city === 'sf' || o.city === 'chicago').length, 4)
  assert.ok(ENGINE_ASSUMPTIONS.some((a) => a.key === 'nyc-residency'))
})

test('cities: San Francisco and Chicago run through the whole decision engine', () => {
  for (const id of ['sf', 'chicago']) {
    const c = cityById(id)!
    const geo = JSON.parse(readFileSync(new URL('../../public/geo/' + c.geo, import.meta.url), 'utf8'))
    const m = openMetro(c.offer, geo, worldFromDisk(id))
    assert.ok(m.world && m.listings.length === 303)
    for (const o of c.opportunities) {
      const l = live(m, { persona: o.pay.kind === 'hourly' ? personas.international : personas.graduate, opportunity: o, home: id + '-home-0', mobility: { means: 'transit', depart: 495, rideHail: true }, seed: 128 })
      assert.deepEqual(reconcile(l.ledger, l.days), [])
      assert.ok(l.metrics.taxes.state > 0, `${id}: state income tax`)
      assert.ok(l.metrics.commute.officeDays > 30, `${o.id}: ${l.metrics.commute.officeDays} office days`)
    }
    const base = { persona: personas.student, opportunity: c.opportunities[0], seed: 128 }
    const x = explore(m, base, { constraints: { maxCommute: 45 }, population: 24, generations: 4 })
    assert.ok(x.front.length >= 5 && x.recommended)
    const r = recover(m, { ...base, persona: personas.international, home: id + '-home-0', mobility: { means: 'transit', depart: 495, rideHail: true }, disruptions: [{ kind: 'medical-bill', day: 20, amount: 250_000 }] })
    assert.ok(r.broken.length && r.fullRecovery && r.plans[0].restores)
  }
})

test('cities: every city × every persona × authored and synthetic homes simulates with a reconciling integer-cent ledger', () => {
  let runs = 0
  for (const c of cities) {
    const geo = JSON.parse(readFileSync(new URL('../../public/geo/' + c.geo, import.meta.url), 'utf8'))
    const m = openMetro(c.offer, geo, worldFromDisk(c.id))
    const homes = m.listings.filter((l, i) => l.origin === 'authored' || i % 30 === 0)
    assert.ok(homes.some((l) => l.origin === 'authored') && homes.some((l) => l.origin === 'hedonic'))
    for (const persona of Object.values(personas))
      for (const opportunity of c.opportunities)
        for (const l of homes) {
          const life = live(m, { persona, opportunity, home: l.id, mobility: { means: persona.owns.car ? 'car' : 'transit', depart: 480, rideHail: true }, seed: 5 })
          assert.deepEqual(reconcile(life.ledger, life.days), [], `${c.id} ${persona.id} ${opportunity.id} ${l.id}`)
          assert.ok(life.ledger.entries.every((e) => Number.isSafeInteger(e.amount)))
          runs++
        }
  }
  assert.ok(runs > 500, `${runs} runs`)
  // A city without rate rows fails with a named error, never with NaN in the ledger.
  assert.throws(() => depositCapOf('atlantis' as never), /No tax and rate tables for city "atlantis"/)
})
