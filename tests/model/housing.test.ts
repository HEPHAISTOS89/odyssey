import { test } from 'node:test'
import assert from 'node:assert/strict'
import { offers } from '../../src/model/offers'
import { commuteTimes, hedonicRent, search, synthesize, unitKinds } from '../../src/model/housing'
import { flat, metros } from './fixtures'

for (const m of [...metros, ...flat.slice(0, 1)]) {
  const city = m.offer.name + (m.world ? '' : ' (no world pack)')
  test(city + ': a few hundred synthetic listings on real footprints, with the authored homes intact', () => {
    assert.ok(m.listings.length >= 250 && m.listings.length <= 400)
    assert.equal(new Set(m.listings.map((l) => l.id)).size, m.listings.length)
    for (const l of m.listings) {
      assert.equal(l.synthetic, true)
      assert.ok(l.provenance.length > 20)
      assert.ok(Number.isSafeInteger(l.rent) && l.rent > 0 && Number.isSafeInteger(l.deposit))
      assert.ok(unitKinds.includes(l.kind) && l.sqm > 5 && l.lease >= 1)
      assert.ok(l.node >= 0 && l.node < m.router.n)
      assert.ok(l.origin === 'authored' || l.building.index >= 0)
    }
    m.offer.homes.forEach((h, i) => {
      const l = m.byId.get(`${m.offer.id}-home-${i}`)!
      assert.equal(l.origin, 'authored')
      assert.equal(l.rent, h.rent * 100)
      assert.equal(l.home, i)
    })
    const kinds = new Set(m.listings.map((l) => l.kind))
    assert.ok(kinds.size >= 4, 'from rooms to family homes')
    const again = synthesize({ offer: m.offer, geo: m.geo, router: m.router, stops: [] }, { seed: 1 })
    assert.deepEqual(
      again.map((l) => [l.id, l.building.index, l.kind, l.sqm]),
      m.listings.map((l) => [l.id, l.building.index, l.kind, l.sqm]),
    )
    const other = synthesize({ offer: m.offer, geo: m.geo, router: m.router, stops: [] }, { seed: 2 })
    assert.notDeepEqual(
      other.map((l) => l.building.index),
      again.map((l) => l.building.index),
    )
  })
}

test('the hedonic model rises with size, jobs access, parks, water and short leases; falls with distance to transit', () => {
  const unit = { kind: 'one' as const, sqm: 55, floors: 6, furnished: false, lease: 12 }
  const access = { transit: 400, park: 400, water: 2000, jobs: 0.5 }
  const rent = (u = unit, a = access) => hedonicRent('seattle', u, a).rent
  const base = rent()
  assert.ok(rent({ ...unit, sqm: 70 }) > base)
  assert.ok(rent(unit, { ...access, jobs: 0.9 }) > base)
  assert.ok(rent(unit, { ...access, park: 50 }) > base)
  assert.ok(rent(unit, { ...access, water: 100 }) > base)
  assert.ok(rent(unit, { ...access, transit: 900 }) < base)
  assert.ok(rent({ ...unit, lease: 1 }) > rent({ ...unit, lease: 6 }))
  assert.ok(rent({ ...unit, furnished: true }) > base)
  assert.equal(base % 500, 0, 'rents are whole $5 steps')
  const h = hedonicRent('nyc', unit, access, 0.3)
  assert.ok(
    Math.abs(Math.log(h.rent / h.base) - h.terms.reduce((s, t) => s + t.log, 0)) < 0.01,
    'terms explain the rent',
  )
})

for (const m of metros) {
  test(m.offer.name + ': search applies hard filters, commute isochrones and explains its ranking', () => {
    const q = {
      maxRent: 350000,
      kinds: ['studio', 'one', 'two'] as const,
      minSqm: 30,
      commute: { to: m.work.node, means: 'transit' as const, maxMinutes: 25, at: 510 },
      limit: 400,
    }
    const res = search(m.listings, m.router, { ...q, kinds: [...q.kinds] })
    assert.equal(res.considered, m.listings.length)
    assert.equal(res.passed + Object.values(res.rejected).reduce((a, b) => a + b, 0), res.considered)
    assert.equal(res.matches.length, res.passed)
    const times = commuteTimes(m.router, m.listings, m.work.node, 'transit', 510)
    const passed = new Set(res.matches.map((x) => x.listing.id))
    m.listings.forEach((l, i) => {
      const ok = l.rent <= q.maxRent && q.kinds.includes(l.kind as never) && l.sqm >= 30 && times[i] <= 25
      assert.equal(passed.has(l.id), ok, l.id)
    })
    for (const x of res.matches.slice(0, 8)) {
      assert.equal(
        x.commute,
        m.router.journey(x.listing.node, m.work.node, 510, 'transit').minutes,
        'the field is the simulated commute',
      )
      assert.ok(Math.abs(x.parts.reduce((s, p) => s + p.contribution, 0) - x.score) < 1e-12)
      assert.ok(x.why.includes('$') && x.versus.length > 10)
    }
    res.matches.forEach((x, i) => {
      assert.equal(x.rank, i + 1)
      if (i) assert.ok(res.matches[i - 1].score >= x.score)
    })
    const cheap = search(m.listings, m.router, {
      weights: { rent: 1, commute: 0, space: 0, green: 0, transit: 0 },
      limit: 5,
    })
    assert.equal(cheap.matches[0].listing.rent, Math.min(...m.listings.map((l) => l.rent)))
    const priv = search(m.listings, m.router, { private: true, minBedrooms: 2, occupants: 4, limit: 500 })
    assert.ok(priv.matches.every((x) => x.listing.shared === 0 && x.listing.bedrooms >= 2))
  })
}

test('commute fields per mode are cached and cheap enough for interactive filtering', () => {
  const m = metros[offers.findIndex((o) => o.id === 'dallas')]
  for (const means of ['walk', 'bike', 'car', 'transit', 'bike+transit', 'ride'] as const) {
    const start = performance.now()
    const f = commuteTimes(m.router, m.listings, m.work.node, means, 495)
    assert.ok(performance.now() - start < 500)
    assert.equal(f.length, m.listings.length)
    assert.equal(commuteTimes(m.router, m.listings, m.work.node, means, 495), f)
  }
})
