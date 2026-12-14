import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PNG } from 'pngjs'
import { local as appLocal, offers } from '../../src/model/offers'
import { decodeGrid, elevationAt } from '../../src/model/world'
import { CITIES } from '../../scripts/geo/cities'
import { local, lonlat, tileLonLat, tileXY, tilesCovering, bounds } from '../../scripts/geo/frame'
import { encodeIndexed } from '../../scripts/geo/png'
import { poiKind } from '../../scripts/geo/pois'
import { fill, imageFrame, vertexFrame } from '../../scripts/geo/raster'
import { roadClass } from '../../scripts/geo/roads'
import { decodeTerrarium } from '../../scripts/geo/sources'
import { chooseZoom, encodeGrid, inpaint, label, lakeLevel } from '../../scripts/geo/terrain'

test('pipeline frame is the app frame and inverts exactly', () => {
  for (const o of offers) {
    assert.deepEqual(CITIES[o.id], o.center)
    for (const p of [o.office, ...o.homes.map((h) => h.point)]) {
      assert.deepEqual(local(o.center, p), appLocal(o.center, p))
      const [x, z] = local(o.center, p)
      const back = lonlat(o.center, x, z)
      assert.ok(Math.abs(back[0] - p[0]) < 1e-9 && Math.abs(back[1] - p[1]) < 1e-9)
    }
  }
})

test('web mercator tile maths round-trips and covers a box in row-major order', () => {
  const [x, y] = tileXY(-122.337, 47.614, 14)
  assert.equal(Math.floor(x), 2624)
  // y = (1 − ln(tan φ + sec φ)/π)/2 · 2^14 = 0.34919 · 16384 = 5721.47 for φ = 47.614°.
  assert.ok(Math.abs(y - 5721.47) < 0.01)
  const back = tileLonLat(x, y, 14)
  assert.ok(Math.abs(back[0] + 122.337) < 1e-9 && Math.abs(back[1] - 47.614) < 1e-9)
  const tiles = tilesCovering(bounds([-122.337, 47.614], 5700), 14)
  assert.ok(tiles.length >= 16 && tiles.length <= 25)
  for (let i = 1; i < tiles.length; i++)
    assert.ok(tiles[i].y > tiles[i - 1].y || (tiles[i].y === tiles[i - 1].y && tiles[i].x > tiles[i - 1].x))
})

test('Terrarium decodes R·256 + G + B/256 − 32768', () => {
  const px = (r: number, g: number, b: number) => decodeTerrarium({ width: 1, height: 1, data: new Uint8Array([r, g, b, 255]) })[0]
  assert.equal(px(128, 0, 0), 0)
  assert.equal(px(128, 100, 128), 100.5)
  assert.equal(px(127, 255, 0), -1)
  assert.equal(chooseZoom(47.6, 5700 / 256 / 4), 14)
  assert.equal(chooseZoom(47.6, 80000 / 1024), 11)
})

test('grid encoding round-trips through the app decoder within quantisation', () => {
  const n = 5,
    h = new Float32Array(n * n)
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) h[r * n + c] = -3.2 + c * 10 + r * 100
  const { min, max, bytes } = encodeGrid(h)
  const e = decodeGrid({ n, span: 400, min, max, file: '' }, bytes.buffer as ArrayBuffer)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const v = elevationAt(e, (c / (n - 1) - 0.5) * 400, (r / (n - 1) - 0.5) * 400)
      assert.ok(Math.abs(v - h[r * n + c]) <= (max - min) / 65535 + 1e-6, `${r},${c}`)
    }
  // Row 0 is north (z = −span/2), column 0 is west (x = −span/2).
  assert.ok(Math.abs(elevationAt(e, -200, -200) - h[0]) < 0.01)
  assert.ok(Math.abs(elevationAt(e, 200, 200) - h[n * n - 1]) < 0.01)
})

test('scanline fill covers polygon area and honours holes', () => {
  const f = imageFrame(100, 100)
  let count = 0
  const square: [number, number][] = [[-30, -30], [30, -30], [30, 30], [-30, 30]]
  fill(f, [square], () => count++)
  assert.equal(count, 3600)
  count = 0
  fill(f, [square, [[-10, -10], [-10, 10], [10, 10], [10, -10]]], () => count++)
  assert.equal(count, 3600 - 400)
  // Vertex frame: cells are centred on grid vertices, so a vertex grid spans n cells.
  const v = vertexFrame(257, 5700, 4)
  assert.equal(v.width, 1028)
  assert.ok(Math.abs(v.x0 + 5700 / 2 + 5700 / 256 / 2) < 1e-9)
})

test('lake level prefers the hydro-flattened mode and falls back to the shoreline', () => {
  const flat = [...Array(80).fill(5.2), 5.4, 7, 9, 12, 30]
  assert.ok(Math.abs(lakeLevel(flat, [6, 7]) - 5.2) < 0.01)
  const bowl = Array.from({ length: 100 }, (_, i) => -i * 0.5)
  assert.equal(lakeLevel(bowl, [1.5, 2, 2.5]), 2)
})

test('inpainting fills voids from valid neighbours', () => {
  const d = new Float32Array([10, 10, 10, 10, -20000, 10, 10, 10, 30])
  assert.equal(inpaint(d, 3, 3, (v) => v < -500), 1)
  assert.equal(d[4], (10 * 7 + 30) / 8)
  const { count } = label(new Uint8Array([1, 0, 1, 1, 0, 1, 0, 0, 1]), 3, 3, (v) => v > 0)
  assert.equal(count, 2)
})

test('OpenMapTiles classes map onto the contract classes and POI kinds', () => {
  assert.equal(roadClass({ class: 'motorway', ramp: 1 }), 3)
  assert.equal(roadClass({ class: 'trunk', expressway: 1 }), 3)
  assert.equal(roadClass({ class: 'trunk' }), 2)
  assert.equal(roadClass({ class: 'secondary' }), 2)
  assert.equal(roadClass({ class: 'tertiary' }), 1)
  assert.equal(roadClass({ class: 'service' }), 0)
  assert.equal(roadClass({ class: 'path', subclass: 'footway' }), 4)
  assert.equal(roadClass({ class: 'transit', subclass: 'subway' }), 5)
  assert.equal(roadClass({ class: 'primary_construction' }), 2)
  assert.equal(roadClass({ class: 'ferry' }), -1)
  assert.deepEqual(poiKind('grocery', 'supermarket'), ['grocery', 0])
  assert.deepEqual(poiKind('railway', 'subway'), ['transit', 0])
  assert.deepEqual(poiKind('beer', 'pub'), ['bar', 0])
  assert.deepEqual(poiKind('hospital', 'clinic'), ['clinic', 0])
  assert.equal(poiKind('grocery', 'department_store'), null)
  assert.equal(poiKind('library', 'books'), null)
})

test('indexed PNG encoder writes a valid palette image', () => {
  const w = 64,
    h = 32,
    rgb = new Uint8Array(w * h * 3)
  for (let i = 0; i < w * h; i++) rgb.set(i % w < 32 ? [30, 53, 73] : [200, 180, 150], i * 3)
  const png = PNG.sync.read(encodeIndexed(w, h, rgb))
  assert.equal(png.width, w)
  assert.equal(png.height, h)
  assert.deepEqual([...png.data.subarray(0, 3)], [30, 53, 73])
  assert.deepEqual([...png.data.subarray((w - 1) * 4, (w - 1) * 4 + 3)], [200, 180, 150])
})
