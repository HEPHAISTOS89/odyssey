/** Aerial imagery for a city: a three-level clipmap of USGS NAIP orthophotos (public domain), all levels centred on
 * the city centre in the app's equirectangular frame, plus tree sites read from the photograph.
 *
 * The local frame is linear in lon/lat, so an image exported in EPSG:4326 on a square's lon/lat box (with
 * `adjustAspectRatio=false`: by default the service widens the box to square degrees) is that square in world metres,
 * pixel edges on the box edges. Each level is fetched as lossless PNG32 tiles (alpha = no data) of
 * at most 2048², sequentially through the raw cache, stitched, holes filled by push-pull so filtering never pulls in
 * black, and re-encoded once as baseline JPEG. Coverage per level goes to one RGB mask; tree sites come from the
 * near-infrared band (false-colour export) of the local level. */
import { PNG } from 'pngjs'
import type { OrthoPack } from '../../src/model/world'
import { cached, USER_AGENT } from './fetch'
import { lonlat, type LonLat } from './frame'
import { encodeJpeg } from './jpeg'
import { encodeRGB } from './png'

export const NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer'
/** Level spans (m) and sizes (px): 1.39 m, 11.1 m and 39 m per pixel. Level 2 covers the region grid's square
 * edge to edge, so it is a drop-in for the land-cover picture. */
export const ORTHO = {
  levels: [
    { span: 5700, size: 4096, quality: 62 },
    { span: 22800, size: 2048, quality: 68 },
    { span: 80000, size: 2048, quality: 70 },
  ],
  tile: 2048,
  mask: 512,
  canopy: 2048,
  /** Tree sites kept per city, best first (the renderer takes a prefix). */
  trees: 48000,
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47]
export const isPNG = (b: Uint8Array) => b.length > 8 && PNG_SIGNATURE.every((v, i) => b[i] === v)

/** Lon/lat box of the square x ∈ [x0, x1], z ∈ [z0, z1] (metres, z south). */
export function box(center: LonLat, x0: number, z0: number, x1: number, z1: number) {
  const [west, north] = lonlat(center, x0, z0)
  const [east, south] = lonlat(center, x1, z1)
  return { west, south, east, north }
}

/** Tile boxes of a level, row-major from the north-west; each covers `tile` pixels of the level. */
export function tiles(center: LonLat, span: number, size: number, tile: number) {
  const k = Math.ceil(size / tile),
    step = span / k
  const out: { i: number; j: number; px: number; bbox: ReturnType<typeof box> }[] = []
  for (let j = 0; j < k; j++)
    for (let i = 0; i < k; i++)
      out.push({ i, j, px: size / k, bbox: box(center, -span / 2 + i * step, -span / 2 + j * step, -span / 2 + (i + 1) * step, -span / 2 + (j + 1) * step) })
  return out
}

/** exportImage URL carrying only the box and the output form. */
export function exportUrl(b: ReturnType<typeof box>, px: number, rendering?: string) {
  const f = (v: number) => v.toFixed(8)
  const q = new URLSearchParams({
    bbox: [b.west, b.south, b.east, b.north].map(f).join(','),
    bboxSR: '4326',
    imageSR: '4326',
    size: px + ',' + px,
    format: rendering ? 'png' : 'png32',
    // the service widens the box to square degrees unless told not to; the app frame wants square metres
    adjustAspectRatio: 'false',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'image',
  })
  if (rendering) q.set('renderingRule', JSON.stringify({ rasterFunction: rendering }))
  return NAIP + '/exportImage?' + q
}

/** One level as RGBA (alpha 0 = no imagery), tiles fetched one at a time. */
export async function fetchLevel(center: LonLat, span: number, size: number, tile: number, rendering?: string) {
  const rgba = new Uint8Array(size * size * 4)
  for (const t of tiles(center, span, size, tile)) {
    const url = exportUrl(t.bbox, t.px, rendering)
    const b = t.bbox
    const key = `naip/exact/${rendering ?? 'natural'}/${t.px}/${[b.west, b.south, b.east, b.north].map((v) => v.toFixed(8)).join('_')}.png`
    const bytes = await cached(url, key, isPNG)
    // exportImage always answers with a picture (transparent where there is no imagery); an empty body is a failed
    // request that the cache kept, and silently skipping it would bake a hole into the pack
    if (!bytes.length) throw Error(`NAIP tile came back empty; delete scripts/geo/.cache/${key} and rebuild`)
    const png = PNG.sync.read(Buffer.from(bytes))
    if (png.width !== t.px || png.height !== t.px) throw Error(`NAIP tile ${png.width}×${png.height}, expected ${t.px}`)
    for (let y = 0; y < t.px; y++) {
      const row = ((t.j * t.px + y) * size + t.i * t.px) * 4
      rgba.set(png.data.subarray(y * t.px * 4, (y + 1) * t.px * 4), row)
    }
  }
  return rgba
}

/** No data: transparent, or the pure black collar some quarter-quads carry. */
export function validMask(rgba: Uint8Array) {
  const n = rgba.length / 4,
    valid = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const o = i * 4
    valid[i] = rgba[o + 3] >= 128 && rgba[o] + rgba[o + 1] + rgba[o + 2] > 6 ? 1 : 0
  }
  return valid
}

/** Push-pull hole filling: every invalid pixel takes the weighted mean of the valid pixels of the smallest enclosing
 * pyramid cell that has any, so bilinear filtering and mip-mapping near the edge of the data blend toward the
 * neighbouring colour instead of black. Levels hold weight-premultiplied sums. Returns RGB. */
export function pushPull(rgba: Uint8Array, valid: Uint8Array, size: number) {
  const levels: Float32Array[] = []
  let n = size
  let cur = new Float32Array(n * n * 4)
  for (let i = 0; i < n * n; i++)
    if (valid[i]) {
      cur[i * 4] = rgba[i * 4]
      cur[i * 4 + 1] = rgba[i * 4 + 1]
      cur[i * 4 + 2] = rgba[i * 4 + 2]
      cur[i * 4 + 3] = 1
    }
  levels.push(cur)
  while (n > 1) {
    const m = Math.ceil(n / 2),
      next = new Float32Array(m * m * 4)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const s = (y * n + x) * 4,
          d = ((y >> 1) * m + (x >> 1)) * 4
        for (let c = 0; c < 4; c++) next[d + c] += cur[s + c]
      }
    levels.push(next)
    cur = next
    n = m
  }
  // pull: resolve each level from coarse to fine
  for (let l = levels.length - 2; l >= 0; l--) {
    const fine = levels[l],
      coarse = levels[l + 1]
    const fn = Math.round(Math.sqrt(fine.length / 4)),
      cn = Math.round(Math.sqrt(coarse.length / 4))
    for (let y = 0; y < fn; y++)
      for (let x = 0; x < fn; x++) {
        const f = (y * fn + x) * 4
        if (fine[f + 3] > 0) continue
        const c = ((y >> 1) * cn + (x >> 1)) * 4
        const w = coarse[c + 3]
        if (w <= 0) continue
        for (let k = 0; k < 3; k++) fine[f + k] = coarse[c + k] / w
        fine[f + 3] = 1
      }
  }
  const out = new Uint8Array(size * size * 3)
  const base = levels[0]
  for (let i = 0; i < size * size; i++) {
    const w = base[i * 4 + 3] || 1
    out[i * 3] = Math.round(base[i * 4] / w)
    out[i * 3 + 1] = Math.round(base[i * 4 + 1] / w)
    out[i * 3 + 2] = Math.round(base[i * 4 + 2] / w)
  }
  return out
}

/** Box-average a single-channel 0/1 raster of side `size` down to `to` (integer ratio), as 0…255. */
export function coverage(valid: Uint8Array, size: number, to: number) {
  const r = size / to,
    out = new Uint8Array(to * to)
  for (let y = 0; y < to; y++)
    for (let x = 0; x < to; x++) {
      let s = 0
      for (let v = 0; v < r; v++) for (let u = 0; u < r; u++) s += valid[(y * r + v) * size + x * r + u]
      out[y * to + x] = Math.round((s / (r * r)) * 255)
    }
  return out
}

/** Box-average RGBA (alpha ignored) by an integer ratio into RGB. */
export function shrink(rgba: Uint8Array, size: number, to: number) {
  const r = size / to,
    out = new Uint8Array(to * to * 3)
  for (let y = 0; y < to; y++)
    for (let x = 0; x < to; x++)
      for (let c = 0; c < 3; c++) {
        let s = 0
        for (let v = 0; v < r; v++) for (let u = 0; u < r; u++) s += rgba[((y * r + v) * size + x * r + u) * 4 + c]
        out[(y * to + x) * 3 + c] = Math.round(s / (r * r))
      }
  return out
}

/** Tree canopy score 0…255 per pixel from the false-colour export (NIR, red, green in R, G, B) and the true-colour
 * picture at the same size. The service's fixed stretch differs between states and years, so vegetation is measured
 * against the image itself: the excess of NIR over the image's own soil line (the median NIR/red ratio of its
 * surfaces), relative to the strongest vegetation it contains (99th percentile). Canopy is vegetation that is dark or
 * rough in visible light, so smooth bright lawns and playing fields are left out. */
export function canopyScore(fc: Uint8Array, rgb: Uint8Array, size: number, valid?: Uint8Array) {
  const n = size * size
  const lum = new Float32Array(n)
  for (let i = 0; i < n; i++) lum[i] = 0.3 * rgb[i * 3] + 0.59 * rgb[i * 3 + 1] + 0.11 * rgb[i * 3 + 2]
  const ratios: number[] = []
  for (let i = 0; i < n; i += 7) if ((!valid || valid[i]) && fc[i * 4 + 1] > 30) ratios.push(fc[i * 4] / fc[i * 4 + 1])
  ratios.sort((a, b) => a - b)
  const soil = ratios.length ? ratios[ratios.length >> 1] : 1
  const excess = new Float32Array(n)
  const sample: number[] = []
  for (let i = 0; i < n; i++) {
    excess[i] = fc[i * 4] - soil * fc[i * 4 + 1]
    if (i % 7 === 0 && (!valid || valid[i])) sample.push(excess[i])
  }
  sample.sort((a, b) => a - b)
  const strong = Math.max(30, sample.length ? sample[Math.floor(sample.length * 0.99)] : 30)
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  // brightness of this image's vegetation: lawns and fields are its bright end, canopy the rest
  const vegLum: number[] = []
  for (let i = 0; i < n; i += 5) if ((!valid || valid[i]) && excess[i] / strong > 0.35 && excess[i] > 12) vegLum.push(lum[i])
  vegLum.sort((a, b) => a - b)
  const pct = (q: number, d: number) => (vegLum.length > 50 ? vegLum[Math.floor(vegLum.length * q)] : d)
  const lo = Math.min(pct(0.7, 90), 105),
    hi = Math.max(lo + 15, Math.min(pct(0.92, 120), 140))
  const out = new Uint8Array(n)
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x
      if (valid && !valid[i]) continue
      let m = 0,
        m2 = 0
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          const l = lum[i + v * size + u]
          m += l
          m2 += l * l
        }
      m /= 9
      const rough = Math.sqrt(Math.max(0, m2 / 9 - m * m))
      const g = rgb[i * 3 + 1],
        r = rgb[i * 3],
        b = rgb[i * 3 + 2]
      const green = (2 * g - r - b) / (r + g + b + 1)
      const veg = ss(0.22, 0.45, excess[i] / strong) * ss(12, 30, excess[i]) * ss(-0.03, 0.05, green)
      const dark = 1 - ss(lo, hi, m)
      const s = veg * Math.max(dark, ss(10, 22, rough) * (1 - ss(hi, hi + 30, m)))
      out[i] = Math.round(s * 255)
    }
  return out
}

/** Tree sites from a canopy score raster covering `span` metres: crowns sized by the distance to the canopy edge
 * (plus a pixel, a crown reaches the edge), placed greedily from the thickest canopy outward with crowns overlapping
 * by `1 − overlap` of their radii, deterministic order. Returns [x, z, r] triples in metres (x east, z south). */
export function treeSites(score: Uint8Array, size: number, span: number, threshold = 128, maxR = 7.5, minR = 3, overlap = 0.8) {
  const px = span / size
  const inside = new Uint8Array(size * size)
  for (let i = 0; i < inside.length; i++) inside[i] = score[i] >= threshold ? 1 : 0
  // chamfer (3-4) distance to the nearest non-canopy pixel, in pixels
  const INF = 1e9
  const d = new Float32Array(size * size)
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + 3)
      if (y > 0) {
        v = Math.min(v, d[i - size] + 3)
        if (x > 0) v = Math.min(v, d[i - size - 1] + 4)
        if (x < size - 1) v = Math.min(v, d[i - size + 1] + 4)
      }
      d[i] = v
    }
  for (let y = size - 1; y >= 0; y--)
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x
      if (!d[i]) continue
      let v = d[i]
      if (x < size - 1) v = Math.min(v, d[i + 1] + 3)
      if (y < size - 1) {
        v = Math.min(v, d[i + size] + 3)
        if (x < size - 1) v = Math.min(v, d[i + size + 1] + 4)
        if (x > 0) v = Math.min(v, d[i + size - 1] + 4)
      }
      d[i] = v
    }
  const order: number[] = []
  for (let i = 0; i < d.length; i++) if (d[i] >= 3) order.push(i)
  const hash = (i: number) => ((i * 2654435761) >>> 0) / 4294967296
  order.sort((a, b) => d[b] - d[a] || hash(a) - hash(b))
  const cell = Math.ceil((maxR * 2) / px)
  const grid = new Map<number, number[]>()
  const sites: number[] = []
  const gw = Math.ceil(size / cell)
  for (const i of order) {
    const x = i % size,
      y = (i / size) | 0
    const r = Math.min(maxR, Math.max(minR, (d[i] / 3 + 0.5) * px))
    const gx = Math.floor(x / cell),
      gy = Math.floor(y / cell)
    let ok = true
    for (let v = -1; v <= 1 && ok; v++)
      for (let u = -1; u <= 1 && ok; u++) {
        const list = grid.get((gy + v) * gw + gx + u)
        if (!list) continue
        for (const k of list) {
          const dx = (sites[k] - x) * px,
            dz = (sites[k + 1] - y) * px
          const rr = (r + sites[k + 2]) * overlap
          if (dx * dx + dz * dz < rr * rr) {
            ok = false
            break
          }
        }
      }
    if (!ok) continue
    const key = gy * gw + gx
    let list = grid.get(key)
    if (!list) grid.set(key, (list = []))
    list.push(sites.length)
    sites.push(x, y, r)
  }
  const out: number[] = []
  for (let k = 0; k < sites.length; k += 3) out.push((sites[k] + 0.5) * px - span / 2, (sites[k + 1] + 0.5) * px - span / 2, sites[k + 2])
  return out
}

/** Most telling first: by crown radius, a hashed third of the order shuffled so a prefix (the renderer's budget)
 * keeps some small trees everywhere instead of only the big stands; capped at `cap` sites. */
export function rankSites(sites: number[], cap: number) {
  const keys: [number, number][] = []
  for (let k = 0; k < sites.length; k += 3) {
    const h = Math.abs(Math.sin(sites[k] * 12.9898 + sites[k + 1] * 78.233) * 43758.5453) % 1
    keys.push([sites[k + 2] * (0.62 + 0.38 * h), k])
  }
  keys.sort((a, b) => b[0] - a[0] || a[1] - b[1])
  const out: number[] = []
  for (const [, k] of keys.slice(0, cap)) out.push(sites[k], sites[k + 1], sites[k + 2])
  return out
}

/** Sites as Int16 LE triples: x and z in decimetres, crown radius in centimetres. */
export function encodeSites(sites: number[]) {
  const out = new Int16Array(sites.length)
  for (let k = 0; k < sites.length; k += 3) {
    out[k] = Math.round(sites[k] * 10)
    out[k + 1] = Math.round(sites[k + 1] * 10)
    out[k + 2] = Math.round(sites[k + 2] * 100)
  }
  return new Uint8Array(out.buffer)
}

/** Acquisition record of the primary NAIP rasters intersecting a box: state, year, first and last date, count. */
export async function acquisitions(b: ReturnType<typeof box>) {
  const q = new URLSearchParams({
    where: 'Category=1',
    geometry: JSON.stringify({ xmin: b.west, ymin: b.south, xmax: b.east, ymax: b.north, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryEnvelope',
    spatialRel: 'esriSpatialRelIntersects',
    outStatistics: JSON.stringify([
      { statisticType: 'min', onStatisticField: 'acquisition_date', outStatisticFieldName: 'first' },
      { statisticType: 'max', onStatisticField: 'acquisition_date', outStatisticFieldName: 'last' },
      { statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' },
      { statisticType: 'min', onStatisticField: 'resolution_value', outStatisticFieldName: 'res' },
    ]),
    groupByFieldsForStatistics: 'State,Year',
    f: 'json',
  })
  const key = `naip/catalog/${[b.west, b.south, b.east, b.north].map((v) => v.toFixed(6)).join('_')}.json`
  const bytes = await cached(NAIP + '/query?' + q, key, (body) => {
    try {
      return Array.isArray(JSON.parse(new TextDecoder().decode(body)).features)
    } catch {
      return false
    }
  })
  type Row = { State: string; Year: number; first: number; last: number; n: number; res: number }
  const rows: Row[] = JSON.parse(new TextDecoder().decode(bytes)).features.map((f: { attributes: Row }) => f.attributes)
  const day = (t: number) => new Date(t).toISOString().slice(0, 10)
  return rows
    .map((r) => ({ state: r.State, year: r.Year, first: day(r.first), last: day(r.last), rasters: r.n, metres: r.res }))
    .sort((a, b) => a.state.localeCompare(b.state) || b.year - a.year)
}

export interface OrthoBuild {
  pack: OrthoPack
  files: [string, Uint8Array | string][]
  stats: Record<string, unknown>
}

/** Build every imagery file of one city from the cache (network on a miss). */
export async function buildOrtho(city: string, center: LonLat): Promise<OrthoBuild> {
  const files: [string, Uint8Array | string][] = []
  const masks: Uint8Array[] = []
  const shares: number[] = []
  let local: Uint8Array | null = null
  let localValid: Uint8Array | null = null
  for (const [k, level] of ORTHO.levels.entries()) {
    const rgba = await fetchLevel(center, level.span, level.size, ORTHO.tile)
    const valid = validMask(rgba)
    let count = 0
    for (const v of valid) count += v
    shares.push(count / valid.length)
    const rgb = pushPull(rgba, valid, level.size)
    files.push([`${city}.ortho${k}.jpg`, encodeJpeg(level.size, level.size, rgb, level.quality)])
    masks.push(coverage(valid, level.size, ORTHO.mask))
    if (k === 0) {
      local = rgba
      localValid = valid
    }
  }
  const mask = new Uint8Array(ORTHO.mask * ORTHO.mask * 3)
  for (let i = 0; i < ORTHO.mask * ORTHO.mask; i++) for (let c = 0; c < 3; c++) mask[i * 3 + c] = masks[c][i]
  files.push([`${city}.orthomask.png`, encodeRGB(ORTHO.mask, ORTHO.mask, mask)])

  const l0 = ORTHO.levels[0]
  const fc = await fetchLevel(center, l0.span, ORTHO.canopy, ORTHO.canopy, 'FalseColorComposite')
  const rgb = shrink(local!, l0.size, ORTHO.canopy)
  const valid = coverage(localValid!, l0.size, ORTHO.canopy).map((v) => (v > 200 ? 1 : 0))
  const score = canopyScore(fc, rgb, ORTHO.canopy, valid)
  const all = treeSites(score, ORTHO.canopy, l0.span)
  const sites = rankSites(all, ORTHO.trees)
  files.push([`${city}.trees.bin`, encodeSites(sites)])

  const acquired = await acquisitions(box(center, -ORTHO.levels[2].span / 2, -ORTHO.levels[2].span / 2, ORTHO.levels[2].span / 2, ORTHO.levels[2].span / 2))
  const localAcquired = await acquisitions(box(center, -l0.span / 2, -l0.span / 2, l0.span / 2, l0.span / 2))
  const pack: OrthoPack = {
    version: 1,
    center,
    levels: ORTHO.levels.map((l, k) => ({ span: l.span, size: l.size, file: `${city}.ortho${k}.jpg`, coverage: Math.round(shares[k] * 1e4) / 1e4 })),
    mask: `${city}.orthomask.png`,
    trees: { file: `${city}.trees.bin`, count: sites.length / 3, span: l0.span },
    source: 'USGS NAIP Imagery (USDA FSA), The National Map ImageServer, public domain',
    acquired: localAcquired,
    region: acquired,
  }
  files.push([`${city}.ortho.json`, JSON.stringify(pack)])
  let canopy = 0
  for (const v of score) if (v >= 128) canopy++
  return {
    pack,
    files,
    stats: { coverage: shares.map((s) => +s.toFixed(4)), canopy: +(canopy / score.length).toFixed(4), trees: sites.length / 3, found: all.length / 3, agent: USER_AGENT.split(' ')[0] },
  }
}
