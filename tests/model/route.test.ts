import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clear, journey } from '../../src/model/sim'
import { modes, offers, rng } from '../../src/model/offers'
import {
  allMeans,
  BIKE,
  cycling,
  Router,
  skyPace,
  tobler,
  type Itinerary,
  type Means,
} from '../../src/model/route'
import type { World } from '../../src/model/world'
import { flat, geo, metros, networks, worlds } from './fixtures'

/** Every leg starts where the previous one ended, in space and time, and street legs follow graph edges. */
function assertJourney(r: Router, j: Itinerary, from: number, to: number, at: number) {
  assert.equal(j.start, at)
  assert.equal(j.minutes, j.end - j.start)
  let point = r.nodes[from],
    minute = at
  for (const l of j.legs) {
    assert.deepEqual(l.path.points[0], point, 'leg starts where the last one ended')
    assert.ok(l.start >= minute && l.end >= l.start, 'no time reversal')
    assert.ok(Number.isInteger(l.start) && Number.isInteger(l.end) && Number.isSafeInteger(l.cost))
    if (l.via === 'walk' || l.via === 'bike' || l.via === 'car')
      for (let k = 1; k < l.path.points.length; k++) {
        const a = r.nodeAt(l.path.points[k - 1]),
          b = r.nodeAt(l.path.points[k])
        let linked = false
        for (let e = r.start[a]; e < r.start[a + 1]; e++) if (r.head[e] === b) linked = true
        assert.ok(linked, 'consecutive path points are joined by a street edge')
      }
    point = l.path.points.at(-1)!
    minute = l.end
  }
  if (j.legs.length) {
    assert.deepEqual(point, r.nodes[to])
    assert.equal(j.end, minute)
  } else assert.equal(from, to)
}

test('Tobler and the cycling power model are normalised to the level paces and slow down uphill', () => {
  assert.ok(Math.abs(tobler(0) - 1) < 1e-12)
  assert.ok(tobler(-0.05) > tobler(0) && tobler(0) > tobler(0.05) && tobler(0.05) > tobler(0.15))
  assert.ok(Math.abs(cycling(0) - 60 / BIKE) < 1e-9, 'level effective pace equals BIKE m/min')
  for (let g = -0.2; g < 0.2; g += 0.01)
    assert.ok(cycling(g + 0.01) >= cycling(g) - 1e-12, 'cycling time per metre never falls as grade rises')
  assert.ok(cycling(0.05) > 1.8 * cycling(0), 'a 5 % climb roughly halves cycling speed')
})

for (const [i, m] of flat.entries()) {
  const net = networks[i],
    r = m.router,
    city = net.offer.name
  test(city + ': without a world pack the router reproduces the original hub journeys exactly', () => {
    const node = (h: number) => r.nodeAt(net.hubs[h])
    for (let a = 0; a < net.hubs.length; a++)
      for (let b = 0; b < net.hubs.length; b++)
        if (node(a) !== node(b))
          assert.ok(Math.abs(r.path(node(a), node(b), 'walk').track.meters - net.paths[a][b].meters) < 1e-6)
    for (const mode of modes)
      for (let h = 1; h <= 3; h++)
        for (let t = 480; t < 540; t++) {
          const old = journey(net, h, 0, t, mode, clear),
            now = r.journey(node(h), node(0), t, mode)
          assert.equal(now.end, old.end, `${mode} from home ${h} at ${t}`)
          assert.ok(Math.abs(now.meters - old.meters) < 1e-6)
        }
  })
}

const variants = [
  ...flat.map((m) => ({ m, label: 'flat' })),
  ...metros.filter((_, i) => worlds[i]).map((m) => ({ m, label: 'terrain' })),
]
for (const [k, { m, label }] of variants.entries()) {
  const i = offers.indexOf(m.offer),
    net = networks[i],
    r = m.router,
    city = net.offer.name + ' (' + label + ')'
  test(city + ': any node is an origin or destination; journeys have no tears and transit is FIFO', () => {
    const random = rng(17 + k)
    for (let k = 0; k < 12; k++) {
      const from = Math.floor(random() * r.n),
        to = Math.floor(random() * r.n)
      for (const means of allMeans) {
        let last = -Infinity
        for (let t = 470; t < 530; t += 3) {
          const j = r.journey(from, to, t, means, { pace: skyPace.rain, slip: 2 })
          assertJourney(r, j, from, to, t)
          assert.ok(j.end >= last, 'a later departure never arrives earlier')
          last = j.end
        }
      }
    }
  })
  test(city + ': travel-time fields equal journey minutes and isochrones grow with the budget', () => {
    const random = rng(29 + k),
      root = r.nodeAt(net.hubs[0])
    const sample = Array.from({ length: 25 }, () => Math.floor(random() * r.n))
    for (const means of allMeans) {
      const toward = r.field(root, means, { toward: true, at: 500 }),
        away = r.field(root, means, { at: 1050 })
      for (const v of sample) {
        assert.equal(toward[v], r.journey(v, root, 500, means).minutes, `${means} toward from ${v}`)
        assert.equal(away[v], r.journey(root, v, 1050, means).minutes, `${means} away to ${v}`)
      }
      const aligned = r.field(root, means, { toward: true, at: 500, nodes: sample })
      assert.deepEqual(
        Array.from(aligned),
        sample.map((v) => toward[v]),
      )
      let previous = new Set<number>()
      for (const budget of [5, 10, 20, 40, 80]) {
        const iso = r.isochrone(root, means, budget, { at: 500 })
        const now = new Set(iso.nodes)
        for (const v of previous) assert.ok(now.has(v), 'isochrones are nested')
        assert.ok(now.size >= previous.size)
        for (let k = 1; k < iso.minutes.length; k++)
          assert.ok(iso.minutes[k] >= iso.minutes[k - 1] && iso.minutes[k] <= budget)
        previous = now
      }
      assert.ok(previous.size > r.n * 0.2, means + ' reaches a fifth of the city within 80 minutes')
    }
  })
}

test('weather, parking and ride-hail change time and cost the documented way', () => {
  const m = flat[0],
    r = m.router,
    net = networks[0]
  const home = r.nodeAt(net.hubs[1]),
    work = r.nodeAt(net.hubs[0])
  const dry = (x: Means) => r.journey(home, work, 500, x),
    wet = (x: Means) => r.journey(home, work, 500, x, { pace: skyPace.storm })
  for (const x of ['walk', 'bike', 'car'] as Means[])
    assert.ok(wet(x).minutes > dry(x).minutes, x + ' is slower in a storm')
  const car = r.journey(home, work, 500, 'car', { parking: 1600 })
  assert.equal(car.cost, Math.round(car.meters * r.tariff.perMeter) + 1600)
  const ride = r.journey(home, work, 500, 'ride', { wait: 7 })
  assert.equal(ride.legs[0].start, 507)
  assert.ok(ride.cost >= r.tariff.ride.minimum && ride.cost > dry('transit').cost)
  assert.equal(
    r.journey(home, work, 500, 'ride', { wait: 7, surge: 1.5 }).cost,
    Math.round(
      Math.max(
        r.tariff.ride.minimum,
        r.tariff.ride.base +
          (ride.meters / 1000) * r.tariff.ride.km +
          (ride.legs[0].end - 507) * r.tariff.ride.minute,
      ) * 1.5,
    ) + r.tariff.ride.surcharge,
  )
  const outage = r.journey(home, work, 500, 'transit', { outage: true })
  assert.ok(outage.legs.every((l) => l.via === 'walk'))
  const bt = r.journey(home, work, 500, 'bike+transit')
  assert.ok(
    bt.legs[0].via === 'bike' || bt.legs.every((l) => l.via === 'bike'),
    'bike+transit starts on the bike',
  )
  const back = r.journey(work, home, 1050, 'bike+transit', { bike: 'last' })
  assert.ok(
    back.legs.at(-1)!.via === 'bike' || back.legs.every((l) => l.via === 'walk'),
    'the bike waits at the home end',
  )
  let fares = 0
  for (const l of r.journey(home, work, 500, 'transit').legs) fares += l.cost
  assert.ok(fares <= r.tariff.fare, 'transfers within the window are free')
})

test('trees are cached and symmetric costs answer reverse queries from the forward tree', () => {
  const r = flat[1].router
  const a = r.tree(10, 'walk'),
    b = r.tree(10, 'walk', true)
  assert.equal(a, b)
  assert.equal(r.tree(10, 'walk'), a)
  assert.equal(r.minutes(5, 10, 'walk'), r.minutes(10, 5, 'walk', 'from'))
})

/** A plane rising 100 m from west to east over the 5.7 km grid, with every road an arterial. */
function tilted(city: number): World {
  const n = 65,
    data = new Uint16Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = Math.round((i / (n - 1)) * 65535)
  const grid = { n, span: 5700, min: 0, max: 100, file: '' }
  return {
    pack: {
      version: 1,
      center: offers[city].center,
      dem: grid,
      region: { ...grid, mask: '', color: '' },
      roadClass: geo[city].roads.map(() => 2),
      pois: [],
    },
    dem: { ...grid, data },
    region: { ...grid, data },
    mask: new Uint8Array(n * n),
  }
}
test('terrain makes walking and cycling direction-dependent; road classes set driving speed', () => {
  const net = networks[1],
    level = flat[1].router,
    hill = new Router(net, { world: tilted(1), geo: geo[1] })
  assert.ok(hill.height && hill.roadClass)
  assert.equal(hill.symmetric.walk, false)
  const west = level.nearest([-1500, 0]),
    east = level.nearest([1500, 0])
  const up = hill.journey(west, east, 500, 'walk'),
    down = hill.journey(east, west, 500, 'walk')
  assertJourney(hill, up, west, east, 500)
  assertJourney(hill, down, east, west, 500)
  assert.ok(up.minutes > down.minutes, 'uphill walking takes longer')
  assert.ok(hill.journey(west, east, 500, 'bike').minutes > hill.journey(east, west, 500, 'bike').minutes)
  const lw = level.journey(west, east, 500, 'walk').minutes
  assert.ok(up.minutes > lw && down.minutes < lw)
  assert.ok(
    hill.journey(west, east, 500, 'car').minutes < level.journey(west, east, 500, 'car').minutes,
    'arterials beat the unclassified pace',
  )
  const field = hill.field(east, 'walk', { toward: true })
  assert.equal(field[west], up.minutes)
})

test(
  'real world packs, when present, add terrain, road classes and real places',
  { skip: worlds.every((w) => !w) },
  () => {
    for (const [i, m] of metros.entries()) {
      if (!worlds[i]) continue
      assert.ok(m.router.height && m.router.roadClass, m.offer.name + ' has terrain and classes')
      assert.ok((m.places.get('grocery') ?? []).some((p) => p.source === 'poi'))
      const net = networks[i],
        r = m.router
      const home = r.nodeAt(net.hubs[1]),
        work = r.nodeAt(net.hubs[0])
      for (const means of allMeans) {
        assertJourney(r, r.journey(home, work, 500, means), home, work, 500)
        assertJourney(r, r.journey(work, home, 1050, means), work, home, 1050)
      }
    }
    const seattle = metros[0].router,
      net = networks[0]
    const hill = seattle.nodeAt(net.hubs[1]),
      office = seattle.nodeAt(net.hubs[0])
    assert.ok(
      seattle.journey(office, hill, 1050, 'walk').minutes >
        seattle.journey(hill, office, 500, 'walk').minutes,
      'Capitol Hill is uphill from the office',
    )
  },
)
