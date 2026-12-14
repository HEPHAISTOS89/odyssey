import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PNG } from 'pngjs'
import { local, offers, type Geo, type XY } from '../../src/model/offers'
import { decodeGrid, elevationAt, type Elevation, type PoiKind, type WorldPack } from '../../src/model/world'

/** GEO_DIR points the same checks at a freshly built pack (for example a scratch rebuild). */
const DIR = process.env.GEO_DIR ? process.env.GEO_DIR.replace(/\/?$/, '/') : new URL('../../public/geo/', import.meta.url).pathname
const read = (file: string) => {
  const b = readFileSync(decodeURIComponent(DIR) + file)
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
}
const KINDS: PoiKind[] = ['grocery', 'gym', 'cafe', 'restaurant', 'bar', 'park', 'school', 'clinic', 'pharmacy', 'library', 'transit']

const packs = offers.map((o) => {
  const pack: WorldPack = JSON.parse(new TextDecoder().decode(read(o.id + '.world.json')))
  const geo: Geo = JSON.parse(new TextDecoder().decode(read(o.id + '.json')))
  const png = PNG.sync.read(Buffer.from(read(pack.region.color)))
  return {
    o,
    pack,
    geo,
    dem: decodeGrid(pack.dem, read(pack.dem.file)),
    region: decodeGrid(pack.region, read(pack.region.file)),
    mask: new Uint8Array(read(pack.region.mask)),
    png,
  }
})
const city = (id: string) => packs.find((p) => p.o.id === id)!
const at = (e: Elevation, center: XY, p: XY) => elevationAt(e, ...local(center, p))
const maskAt = (c: (typeof packs)[number], p: XY) => {
  const [x, z] = local(c.pack.center, p)
  const s = c.pack.region.n - 1
  return c.mask[Math.round((z / c.pack.region.span + 0.5) * s) * c.pack.region.n + Math.round((x / c.pack.region.span + 0.5) * s)]
}
const rgbAt = (c: (typeof packs)[number], p: XY) => {
  const [x, z] = local(c.pack.center, p)
  const i = Math.floor((x / c.pack.region.span + 0.5) * c.png.width),
    j = Math.floor((z / c.pack.region.span + 0.5) * c.png.height)
  const o = (j * c.png.width + i) * 4
  return [c.png.data[o], c.png.data[o + 1], c.png.data[o + 2]]
}
/** Spread of elevations over a square patch (metres), to prove water is flat. */
const spread = (e: Elevation, center: XY, p: XY, half: number) => {
  const [x0, z0] = local(center, p)
  let lo = Infinity,
    hi = -Infinity
  for (let dz = -half; dz <= half; dz += half / 4)
    for (let dx = -half; dx <= half; dx += half / 4) {
      const h = elevationAt(e, x0 + dx, z0 + dz)
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
    }
  return hi - lo
}

test('every city has a complete pack matching the contract', () => {
  for (const c of packs) {
    const { pack } = c
    assert.equal(pack.version, 1)
    assert.deepEqual(pack.center, c.o.center, c.o.id + ' centre')
    assert.equal(pack.dem.n, 257)
    assert.equal(pack.dem.span, 5700)
    assert.equal(pack.region.n, 257)
    assert.equal(pack.region.span, 80000)
    for (const meta of [pack.dem, pack.region]) {
      assert.equal(read(meta.file).byteLength, meta.n * meta.n * 2, meta.file)
      assert.ok(meta.max > meta.min, meta.file + ' range')
    }
    assert.equal(c.mask.length, pack.region.n * pack.region.n)
    assert.equal(c.png.width, 1024)
    assert.equal(c.png.height, 1024)
    for (const f of [pack.dem.file, pack.region.file, pack.region.mask, pack.region.color])
      assert.ok(f.startsWith(c.o.id + '.') && !f.includes('/'), f)
    const bytes = [pack.dem.file, pack.region.file, pack.region.mask, pack.region.color, c.o.id + '.world.json'].reduce(
      (s, f) => s + read(f).byteLength,
      0,
    )
    assert.ok(bytes < 1.5e6, c.o.id + ' assets ' + bytes + ' bytes')
  }
})

test('grids decode to plausible ranges and the two grids agree where they overlap', () => {
  for (const c of packs) {
    assert.ok(c.pack.dem.min >= -10 && c.pack.dem.max < 400, c.o.id + ' dem range')
    assert.ok(c.pack.region.min >= -10 && c.pack.region.max < 2500, c.o.id + ' region range')
    for (let z = -2400; z <= 2400; z += 600)
      for (let x = -2400; x <= 2400; x += 600) {
        const d = Math.abs(elevationAt(c.dem, x, z) - elevationAt(c.region, x, z))
        // The region grid is a 312 m average; steep bluffs differ, a shifted or flipped grid differs far more.
        assert.ok(d < 45, `${c.o.id} dem vs region at ${x},${z}: ${d.toFixed(1)} m`)
      }
    let sum = 0
    for (let z = -2400; z <= 2400; z += 300) for (let x = -2400; x <= 2400; x += 300) sum += Math.abs(elevationAt(c.dem, x, z) - elevationAt(c.region, x, z))
    assert.ok(sum / 289 < 8, c.o.id + ' mean dem/region difference ' + (sum / 289).toFixed(1))
  }
})

test('road classes align with the street file', () => {
  for (const c of packs) {
    assert.equal(c.pack.roadClass.length, c.geo.roads.length, c.o.id)
    assert.ok(c.pack.roadClass.every((k) => Number.isInteger(k) && k >= 0 && k <= 5), c.o.id)
    const counts = [0, 0, 0, 0, 0, 0]
    for (const k of c.pack.roadClass) counts[k]++
    assert.ok(counts[0] > 0 && counts[2] > 0 && counts[3] > 0, c.o.id + ' has minor, arterial and motorway: ' + counts)
  }
})

test('points of interest are real named places inside the square', () => {
  for (const c of packs) {
    const { pois } = c.pack
    assert.ok(pois.length >= 300 && pois.length <= 650, c.o.id + ' ' + pois.length)
    const seen = new Set<string>()
    for (const p of pois) {
      assert.ok(KINDS.includes(p.k), p.k)
      assert.ok(p.n.trim().length > 0)
      const [x, z] = local(c.pack.center, p.p)
      assert.ok(Math.abs(x) <= 2851 && Math.abs(z) <= 2851, `${p.n} at ${x},${z}`)
      const key = p.k + p.n + p.p.join()
      assert.ok(!seen.has(key), 'duplicate ' + key)
      seen.add(key)
    }
    for (const k of ['grocery', 'cafe', 'restaurant', 'bar', 'park', 'school', 'clinic', 'pharmacy', 'transit'] as PoiKind[])
      assert.ok(pois.some((p) => p.k === k), c.o.id + ' has ' + k)
  }
})

test('Seattle: hills, lakes and the Sound sit where they are', () => {
  const s = city('seattle'),
    c = s.pack.center
  const capitolHill = at(s.dem, c, [-122.3165, 47.6235]),
    unionShore = at(s.dem, c, [-122.3375, 47.6265])
  assert.ok(capitolHill > 100 && capitolHill < 150, 'Capitol Hill ' + capitolHill)
  assert.ok(unionShore < 20, 'Lake Union shore ' + unionShore)
  assert.ok(capitolHill - unionShore > 80)
  assert.ok(at(s.dem, c, [-122.357, 47.635]) > 90, 'Queen Anne Hill')
  const elliott = at(s.dem, c, [-122.355, 47.603])
  assert.ok(Math.abs(elliott) < 0.5, 'Elliott Bay at sea level ' + elliott)
  assert.ok(spread(s.dem, c, [-122.357, 47.6], 300) < 0.05, 'Elliott Bay is flat')
  const lakeUnion = at(s.dem, c, [-122.3365, 47.638])
  assert.ok(lakeUnion > 3 && lakeUnion < 8, 'Lake Union surface ' + lakeUnion)
  assert.ok(spread(s.dem, c, [-122.3365, 47.6385], 150) < 0.05, 'Lake Union is flat')
  // Region: the Sound to the west, Lake Washington to the east, mountains to the east and south.
  assert.equal(maskAt(s, [-122.455, 47.62]), 255)
  assert.equal(maskAt(s, [-122.255, 47.62]), 255)
  assert.equal(maskAt(s, [-122.3165, 47.6235]), 0)
  assert.ok(Math.abs(at(s.region, c, [-122.455, 47.62])) < 0.5, 'Puget Sound at sea level')
  assert.ok(spread(s.region, c, [-122.455, 47.62], 1500) < 0.05, 'Puget Sound is flat')
  const band = (c0: number, c1: number, r0: number, r1: number) => {
    let m = -Infinity
    for (let r = r0; r < r1; r++)
      for (let k = c0; k < c1; k++) m = Math.max(m, s.region.min + (s.region.data[r * 257 + k] / 65535) * (s.region.max - s.region.min))
    return m
  }
  const east = band(171, 257, 0, 257),
    west = band(0, 86, 0, 257),
    north = band(0, 257, 0, 86),
    south = band(0, 257, 171, 257),
    southEast = band(128, 257, 128, 257)
  assert.ok(east > 900 && east > 1.5 * west, `east ${east} west ${west}`)
  assert.ok(south > 900 && south > 1.5 * north, `south ${south} north ${north}`)
  assert.ok(southEast > 900, 'south-east foothills ' + southEast)
  const [r, g, b] = rgbAt(s, [-122.455, 47.62])
  assert.ok(b > r + 20 && b > g, 'Puget Sound is blue in the picture ' + [r, g, b])
  const [r2, , b2] = rgbAt(s, [-121.97, 47.49])
  assert.ok(r2 >= b2 - 10, 'Tiger Mountain is not water in the picture')
})

test('Dallas sits on the Blackland Prairie with its reservoirs east and south-west', () => {
  const d = city('dallas'),
    c = d.pack.center
  const centre = elevationAt(d.dem, 0, 0)
  assert.ok(centre > 120 && centre < 170, 'Dallas centre ' + centre)
  assert.ok(d.pack.dem.min > 105 && d.pack.dem.max < 180)
  assert.equal(maskAt(d, [-96.515, 32.86]), 255, 'Lake Ray Hubbard')
  assert.equal(maskAt(d, [-96.7265, 32.8275]), 255, 'White Rock Lake')
  assert.equal(maskAt(d, [-97.0, 32.63]), 255, 'Joe Pool Lake')
  const ray = at(d.region, c, [-96.515, 32.86])
  assert.ok(ray > 128 && ray < 137, 'Lake Ray Hubbard pool ' + ray)
  assert.ok(spread(d.region, c, [-96.52, 32.86], 600) < 0.05, 'Lake Ray Hubbard is flat')
  assert.equal(maskAt(d, [-96.799, 32.783]), 0)
})

test('New York: the Hudson and East River are flat at sea level around a hilly Manhattan', () => {
  const n = city('nyc'),
    c = n.pack.center
  for (const p of [[-74.012, 40.76], [-73.9615, 40.748]] as XY[]) {
    assert.ok(Math.abs(at(n.dem, c, p)) < 0.5, 'river at sea level ' + p)
    assert.ok(spread(n.dem, c, p, 120) < 0.05, 'river is flat ' + p)
  }
  const park = at(n.dem, c, [-73.968, 40.772]),
    midtown = at(n.dem, c, [-73.985, 40.758])
  assert.ok(park > 10 && park < 45, 'Central Park ' + park)
  assert.ok(midtown > 5 && midtown < 35, 'Midtown ' + midtown)
  assert.equal(maskAt(n, [-73.95, 40.45]), 255, 'Atlantic to the south')
  assert.equal(maskAt(n, [-73.8, 41.05]), 0, 'Westchester to the north')
  assert.ok(at(n.region, c, [-73.8, 41.05]) > 40, 'Westchester is above the sea')
  assert.ok(Math.abs(at(n.region, c, [-73.95, 40.45])) < 0.5)
})

test('local terrain registers with the committed water polygons (catches shifted grids)', () => {
  for (const id of ['seattle', 'nyc']) {
    const c = city(id)
    const rings = c.geo.water.map((r) => r.map((p) => local(c.pack.center, p)))
    const inside = (x: number, z: number) => {
      let hit = false
      for (const r of rings)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++)
          if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit
      return hit
    }
    const ring = [[40, 0], [-40, 0], [0, 40], [0, -40], [28, 28], [-28, 28], [28, -28], [-28, -28]]
    let deep = 0,
      flat = 0
    for (let z = -2700; z <= 2700; z += 30)
      for (let x = -2700; x <= 2700; x += 30) {
        if (!inside(x, z) || ring.some(([dx, dz]) => !inside(x + dx, z + dz))) continue
        deep++
        const h = elevationAt(c.dem, x, z)
        if (Math.abs(elevationAt(c.dem, x + 15, z) - h) < 0.02 && Math.abs(elevationAt(c.dem, x, z + 15) - h) < 0.02) flat++
      }
    // Measured 99.8 % (Seattle) and 99.96 % (New York); a two-cell shift drops below 99.2 % in most directions.
    assert.ok(deep > 5000, id + ' water sample ' + deep)
    assert.ok(flat / deep > 0.995, `${id}: ${((flat / deep) * 100).toFixed(2)} % of open water is flat`)
  }
})

test('generated packs for new centres (sf, chicago) are complete and geographically sane', (t) => {
  const extra = { sf: [-122.401, 37.79] as XY, chicago: [-87.629, 41.882] as XY }
  for (const [id, center] of Object.entries(extra)) {
    let pack: WorldPack
    try {
      pack = JSON.parse(new TextDecoder().decode(read(id + '.world.json')))
    } catch {
      t.skip(id + ' pack not built')
      continue
    }
    const geo: Geo = JSON.parse(new TextDecoder().decode(read(id + '.json')))
    const dem = decodeGrid(pack.dem, read(pack.dem.file)),
      region = decodeGrid(pack.region, read(pack.region.file))
    const mask = new Uint8Array(read(pack.region.mask))
    assert.deepEqual(pack.center, center)
    assert.equal(pack.roadClass.length, geo.roads.length)
    assert.ok(geo.buildings.length > 1000 && geo.buildings.length <= 6000, id + ' buildings')
    assert.ok(geo.roads.length > 1000 && geo.water.length >= 1 && geo.parks.length > 10, id + ' street file')
    for (const r of geo.roads) for (const p of r) {
      const [x, z] = local(center, p)
      assert.ok(Math.abs(x) <= 2700.5 && Math.abs(z) <= 2700.5)
    }
    const idx = (p: XY) => {
      const [x, z] = local(center, p)
      return Math.round((z / 80000 + 0.5) * 256) * 257 + Math.round((x / 80000 + 0.5) * 256)
    }
    if (id === 'sf') {
      assert.equal(mask[idx([-122.36, 37.8])], 255, 'the Bay east of the Embarcadero')
      assert.equal(mask[idx([-122.55, 37.7])], 255, 'the Pacific to the west')
      assert.ok(Math.abs(elevationAt(dem, ...local(center, [-122.385, 37.8]))) < 0.5, 'the Bay at sea level')
      assert.ok(elevationAt(region, ...local(center, [-122.4475, 37.7544])) > 200, 'Twin Peaks')
    } else {
      assert.equal(mask[idx([-87.55, 41.9])], 255, 'Lake Michigan to the east')
      assert.equal(mask[idx([-87.75, 41.88])], 0, 'the city to the west')
      const lake = elevationAt(dem, ...local(center, [-87.605, 41.885]))
      assert.ok(lake > 173 && lake < 178, 'Lake Michigan surface ' + lake)
      assert.ok(elevationAt(dem, 0, 0) > lake, 'the Loop stands above the lake')
    }
  }
})
