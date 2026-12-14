import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PNG } from 'pngjs'
import { local as appLocal, type Geo } from '../../src/model/offers'
import { decodeSites, orthoFile, type OrthoPack, type WorldPack } from '../../src/model/world'
import { CITIES } from '../../scripts/geo/cities'
import { local } from '../../scripts/geo/frame'
import { decodeJpeg, encodeJpeg, quantTable } from '../../scripts/geo/jpeg'
import { box, canopyScore, coverage, encodeSites, exportUrl, isPNG, ORTHO, pushPull, rankSites, tiles, treeSites, validMask } from '../../scripts/geo/ortho'

const DIR = decodeURIComponent(process.env.GEO_DIR ? process.env.GEO_DIR.replace(/\/?$/, '/') : new URL('../../public/geo/', import.meta.url).pathname)
const psnr = (a: Uint8Array, b: Uint8Array) => {
  let se = 0
  for (let i = 0; i < a.length; i++) se += (a[i] - b[i]) ** 2
  return 10 * Math.log10((255 * 255) / (se / a.length))
}
const synthetic = (w: number, h: number) => {
  const rgb = new Uint8Array(w * h * 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 3
      rgb[o] = (x * 255) / (w - 1)
      rgb[o + 1] = (y * 255) / (h - 1)
      rgb[o + 2] = 128 + 100 * Math.sin(x * 0.2) * Math.cos(y * 0.15)
    }
  return rgb
}
/** SOF0 dimensions straight from the bytes. */
const sof = (b: Uint8Array) => {
  for (let p = 2; p < b.length - 9; ) {
    const m = b[p + 1]
    if (m === 0xc0) return { height: (b[p + 5] << 8) | b[p + 6], width: (b[p + 7] << 8) | b[p + 8], comps: b[p + 9] }
    p += 2 + ((b[p + 2] << 8) | b[p + 3])
  }
  throw Error('no SOF0')
}

test('JPEG encoder writes deterministic baseline 4:2:0 files the decoder reads back faithfully', () => {
  for (const [w, h] of [
    [64, 48],
    [37, 21],
  ]) {
    const rgb = synthetic(w, h)
    const a = encodeJpeg(w, h, rgb, 90)
    assert.deepEqual([a[0], a[1], a[a.length - 2], a[a.length - 1]], [0xff, 0xd8, 0xff, 0xd9])
    assert.deepEqual(sof(a), { width: w, height: h, comps: 3 })
    assert.deepEqual(encodeJpeg(w, h, rgb, 90), a, 'same input, same bytes')
    const d = decodeJpeg(a)
    assert.equal(d.width, w)
    assert.equal(d.height, h)
    assert.ok(psnr(rgb, d.rgb) > 30, `PSNR ${psnr(rgb, d.rgb).toFixed(1)} dB at q90, ${w}×${h}`)
    // lower quality: smaller file, still recognisable
    const low = encodeJpeg(w, h, rgb, 40)
    assert.ok(low.length < a.length)
    assert.ok(psnr(rgb, decodeJpeg(low).rgb) > 24)
  }
  // flat colour survives exactly enough to be the same colour
  const flat = new Uint8Array(16 * 16 * 3).fill(0)
  for (let i = 0; i < 256; i++) flat.set([200, 120, 40], i * 3)
  const back = decodeJpeg(encodeJpeg(16, 16, flat, 85)).rgb
  for (let c = 0; c < 3; c++) assert.ok(Math.abs(back[8 * 16 * 3 + 8 * 3 + c] - flat[c]) <= 3)
  assert.deepEqual(quantTable([16, 11, 10, 16], 50), [16, 11, 10, 16])
  assert.deepEqual(quantTable([16, 11, 10, 16], 100), [1, 1, 1, 1])
  assert.deepEqual(quantTable([16, 11], 25), [32, 22])
})

test('level tiles cover the square exactly, in the app frame, and requests carry only a box', () => {
  const c = CITIES.seattle
  for (const level of ORTHO.levels) {
    const list = tiles(c, level.span, level.size, ORTHO.tile)
    const k = Math.round(Math.sqrt(list.length))
    assert.equal(k * k, list.length)
    assert.equal(list[0].px * k, level.size)
    assert.ok(list[0].px <= 4000, 'the service caps exports at 4000 px')
    for (const t of list) {
      // corners back to metres land on the tile grid
      const [x0, z0] = local(c, [t.bbox.west, t.bbox.north])
      const [x1, z1] = local(c, [t.bbox.east, t.bbox.south])
      const step = level.span / k
      assert.ok(Math.abs(x0 - (-level.span / 2 + t.i * step)) < 1e-6 && Math.abs(z1 - (-level.span / 2 + (t.j + 1) * step)) < 1e-6)
      assert.ok(Math.abs(x1 - x0 - step) < 1e-6 && Math.abs(z1 - z0 - step) < 1e-6)
      assert.deepEqual(appLocal(c, [t.bbox.west, t.bbox.north]), [x0, z0])
      const right = list.find((u) => u.i === t.i + 1 && u.j === t.j)
      if (right) assert.equal(right.bbox.west, t.bbox.east)
      const below = list.find((u) => u.i === t.i && u.j === t.j + 1)
      if (below) assert.equal(below.bbox.north, t.bbox.south)
    }
  }
  const url = new URL(exportUrl(box(c, -100, -100, 100, 100), 512))
  assert.deepEqual([...url.searchParams.keys()].sort(), ['adjustAspectRatio', 'bbox', 'bboxSR', 'f', 'format', 'imageSR', 'interpolation', 'size'])
  assert.equal(url.searchParams.get('adjustAspectRatio'), 'false')
  assert.equal(url.searchParams.get('imageSR'), '4326')
  assert.equal(url.searchParams.get('bbox')!.split(',').length, 4)
  assert.ok(new URL(exportUrl(box(c, -1, -1, 1, 1), 8, 'FalseColorComposite')).searchParams.get('renderingRule')!.includes('FalseColorComposite'))
  assert.ok(isPNG(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])))
  assert.ok(!isPNG(new TextEncoder().encode('{"error":{"code":500}}')))
})

test('holes are filled from their neighbours, never black, and coverage counts them', () => {
  const n = 16
  const rgba = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4
      const hole = x >= 8
      rgba.set(hole ? [0, 0, 0, 0] : [40 + x * 10, 90, 160, 255], o)
    }
  rgba.set([0, 0, 0, 255], (3 * n + 3) * 4) // a black collar pixel counts as no data
  const valid = validMask(rgba)
  assert.equal(valid[3 * n + 3], 0)
  assert.equal(valid[0], 1)
  const rgb = pushPull(rgba, valid, n)
  for (let i = 0; i < n * n; i++) {
    if (valid[i]) assert.deepEqual([...rgb.subarray(i * 3, i * 3 + 3)], [...rgba.subarray(i * 4, i * 4 + 3)])
    else assert.ok(rgb[i * 3 + 2] > 100, 'filled with the blue of the valid side, not black')
  }
  const cov = coverage(valid, n, 4)
  assert.equal(cov[0], Math.round((15 / 16) * 255))
  assert.equal(cov[3], 0)
  assert.equal(cov[1], 255)
})

test('canopy reads dark rough vegetation as trees, not lawns, roofs or water', () => {
  const n = 12
  const fc = new Uint8Array(n * n * 4),
    rgb = new Uint8Array(n * n * 3)
  const paint = (x0: number, f: number[], c: number[], rough = 0) => {
    for (let y = 0; y < n; y++)
      for (let x = x0; x < x0 + 3; x++) {
        const i = y * n + x
        fc.set([...f, 255], i * 4)
        const j = rough && (x + y) % 2 ? rough : 0
        rgb.set([c[0] + j, c[1] + j, c[2] + j], i * 3)
      }
  }
  paint(0, [170, 30, 50], [45, 70, 40], 12) // tree canopy: bright NIR, dark green, textured
  paint(3, [230, 90, 110], [120, 150, 90]) // lawn: vegetation but bright and smooth
  paint(6, [120, 125, 120], [130, 128, 125]) // roof
  paint(9, [15, 12, 30], [20, 30, 45]) // water
  const s = canopyScore(fc, rgb, n)
  const col = (x: number) => s[6 * n + x]
  assert.ok(col(1) > 200, 'canopy ' + col(1))
  assert.ok(col(4) < 40, 'lawn ' + col(4))
  assert.equal(col(7), 0)
  assert.equal(col(10), 0)
})

test('tree sites fill a canopy disc with crowns sized to it and stay out of the open', () => {
  const n = 128,
    span = 128 * 2.5
  const score = new Uint8Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) score[y * n + x] = Math.hypot(x - 64, y - 64) < 30 ? 255 : 0
  const sites = treeSites(score, n, span)
  assert.ok(sites.length / 3 > 10)
  let biggest = 0
  for (let k = 0; k < sites.length; k += 3) {
    const d = Math.hypot(sites[k], sites[k + 1])
    assert.ok(d < 31 * 2.5, 'inside the disc')
    assert.ok(sites[k + 2] >= 3 && sites[k + 2] <= 7.5)
    biggest = Math.max(biggest, sites[k + 2])
    for (let m = k + 3; m < sites.length; m += 3) {
      const gap = Math.hypot(sites[k] - sites[m], sites[k + 1] - sites[m + 1])
      assert.ok(gap >= (sites[k + 2] + sites[m + 2]) * 0.8 - 1e-6)
    }
  }
  assert.equal(biggest, 7.5)
  const ranked = rankSites(sites, 5)
  assert.equal(ranked.length, 15)
  assert.ok(ranked[2] >= ranked[ranked.length - 1] * 0.6)
  const back = decodeSites(encodeSites(ranked).buffer as ArrayBuffer)
  for (let i = 0; i < ranked.length; i++) assert.ok(Math.abs(back[i] - ranked[i]) <= (i % 3 === 2 ? 0.0051 : 0.051))
})

const shipped = Object.keys(CITIES).filter((c) => existsSync(DIR + c + '.ortho.json'))

test('shipped imagery packs match their manifest and the size budget', (t) => {
  if (!shipped.length) return t.skip('no imagery built')
  for (const city of shipped) {
    const pack: WorldPack = JSON.parse(readFileSync(DIR + city + '.world.json', 'utf8'))
    assert.equal(orthoFile(pack), city + '.ortho.json')
    const ortho: OrthoPack = JSON.parse(readFileSync(DIR + city + '.ortho.json', 'utf8'))
    assert.equal(ortho.version, 1)
    assert.deepEqual(ortho.center, pack.center)
    assert.equal(ortho.levels.length, 3)
    assert.equal(ortho.levels[0].span, pack.dem.span, 'level 0 is the local square')
    assert.equal(ortho.levels[2].span, pack.region.span, 'level 2 is the region square')
    let bytes = 0
    for (const [k, l] of ortho.levels.entries()) {
      const jpg = new Uint8Array(readFileSync(DIR + l.file))
      bytes += jpg.length
      assert.deepEqual(sof(jpg), { width: l.size, height: l.size, comps: 3 }, l.file)
      assert.ok(l.coverage > 0.5 && l.coverage <= 1, `${l.file} coverage ${l.coverage}`)
      if (k) assert.ok(ortho.levels[k].span > ortho.levels[k - 1].span)
    }
    const mask = PNG.sync.read(readFileSync(DIR + ortho.mask!))
    assert.equal(mask.width, ORTHO.mask)
    const trees = readFileSync(DIR + ortho.trees!.file)
    assert.equal(trees.length, ortho.trees!.count * 6)
    bytes += trees.length + readFileSync(DIR + ortho.mask!).length
    assert.ok(bytes < 6.2e6, `${city} imagery ${(bytes / 1e6).toFixed(2)} MB`)
    assert.ok(ortho.acquired.length >= 1 && /^\d{4}-\d\d-\d\d$/.test(ortho.acquired[0].first))
    const sites = decodeSites(trees.buffer.slice(trees.byteOffset, trees.byteOffset + trees.byteLength) as ArrayBuffer)
    for (let k = 0; k < sites.length; k += 3) assert.ok(Math.abs(sites[k]) <= 2850 && Math.abs(sites[k + 1]) <= 2850)
  }
})

test('the local photograph registers with the OSM footprints (Seattle): outlines sit on the photo edges', (t) => {
  if (!shipped.includes('seattle')) return t.skip('no imagery built')
  const ortho: OrthoPack = JSON.parse(readFileSync(DIR + 'seattle.ortho.json', 'utf8'))
  const l0 = ortho.levels[0]
  const img = decodeJpeg(new Uint8Array(readFileSync(DIR + l0.file)))
  const geo: Geo = JSON.parse(readFileSync(DIR + 'seattle.json', 'utf8'))
  const px = l0.span / l0.size
  // samples every 2 m along every footprint outline (roof against ground is the photo's sharpest edge)
  const pts: number[] = []
  for (const b of geo.buildings) {
    const p = b.p.map((q) => appLocal(ortho.center, q))
    for (let i = 1; i < p.length; i++) {
      const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
      for (let s = 0; s < d; s += 2) pts.push(p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * s) / d, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * s) / d)
    }
  }
  const lum = (i: number, j: number) => {
    const o = (Math.min(l0.size - 1, Math.max(0, j)) * l0.size + Math.min(l0.size - 1, Math.max(0, i))) * 3
    return 0.3 * img.rgb[o] + 0.59 * img.rgb[o + 1] + 0.11 * img.rgb[o + 2]
  }
  const edge = (dx: number, dz: number) => {
    let s = 0
    for (let k = 0; k < pts.length; k += 2) {
      const i = Math.floor(((pts[k] + dx) / l0.span + 0.5) * l0.size),
        j = Math.floor(((pts[k + 1] + dz) / l0.span + 0.5) * l0.size)
      s += Math.hypot(lum(i + 1, j) - lum(i - 1, j), lum(i, j + 1) - lum(i, j - 1))
    }
    return s / (pts.length / 2)
  }
  let best = [0, 0, -Infinity]
  for (let dz = -6; dz <= 6; dz++)
    for (let dx = -6; dx <= 6; dx++) {
      const v = edge(dx * px, dz * px)
      if (v > best[2]) best = [dx, dz, v]
    }
  assert.ok(Math.abs(best[0]) <= 2 && Math.abs(best[1]) <= 2, `sharpest at ${best[0]},${best[1]} px (${px.toFixed(2)} m/px)`)
  assert.ok(edge(0, 0) > edge(12 * px, 12 * px) * 1.1, 'outlines are on edges, not on average ground')
})
