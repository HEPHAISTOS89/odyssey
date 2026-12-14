import { fill, imageFrame, scaled, stroke } from './raster'
import { roadClass, ARTERIAL, MOTORWAY, PATH, RAIL } from './roads'
import { hillshade, waterClass, type Relief } from './terrain'
import { str, type Feature } from './vector'

/** Land-cover classes of the region picture; ORDER is the painting order (later wins), water last. */
const C = {
  Natural: 0,
  Residential: 1,
  Commercial: 2,
  Industrial: 3,
  Institutional: 4,
  Farm: 5,
  Grass: 6,
  Scrub: 7,
  Wetland: 8,
  Wood: 9,
  Sand: 10,
  Rock: 11,
  Ice: 12,
  Aerodrome: 13,
  Runway: 14,
  Lake: 15,
  Sea: 16,
} as const
type RGB = [number, number, number]
/** Natural palette tuned for ground seen from 5–40 km: desaturated, dark vegetation, warm grey built-up land. */
const COLOR: Record<number, RGB> = {
  [C.Residential]: [122, 119, 106],
  [C.Commercial]: [148, 142, 132],
  [C.Industrial]: [136, 134, 129],
  [C.Institutional]: [126, 127, 108],
  [C.Farm]: [140, 137, 94],
  [C.Grass]: [106, 120, 72],
  [C.Scrub]: [90, 100, 64],
  [C.Wetland]: [80, 94, 72],
  [C.Wood]: [50, 72, 45],
  [C.Sand]: [198, 186, 152],
  [C.Rock]: [130, 126, 118],
  [C.Ice]: [234, 239, 243],
  [C.Aerodrome]: [130, 134, 114],
  [C.Runway]: [178, 174, 164],
  [C.Lake]: [36, 62, 80],
  [C.Sea]: [30, 53, 73],
}
const ROAD: RGB = [196, 190, 176]

function landClass(f: Feature): number {
  const c = str(f.props, 'class'),
    s = str(f.props, 'subclass')
  if (f.layer === 'landcover') {
    if (c === 'wood') return C.Wood
    if (c === 'farmland') return C.Farm
    if (c === 'wetland') return C.Wetland
    if (c === 'sand') return C.Sand
    if (c === 'rock') return C.Rock
    if (c === 'ice') return C.Ice
    if (c === 'grass') return s === 'scrub' || s === 'heath' ? C.Scrub : C.Grass
  }
  if (f.layer === 'landuse') {
    if (c === 'residential') return C.Residential
    if (c === 'commercial' || c === 'retail' || c === 'bus_station') return C.Commercial
    if (c === 'industrial' || c === 'railway' || c === 'garages') return C.Industrial
    if (['school', 'university', 'college', 'hospital', 'stadium', 'kindergarten', 'library'].includes(c))
      return C.Institutional
    if (['cemetery', 'pitch', 'playground', 'track', 'theme_park', 'zoo'].includes(c)) return C.Grass
    if (c === 'quarry') return C.Rock
  }
  if (f.layer === 'aeroway') return c === 'aerodrome' ? C.Aerodrome : C.Runway
  return -1
}
const ORDER: number[] = [
  C.Residential,
  C.Commercial,
  C.Industrial,
  C.Institutional,
  C.Farm,
  C.Grass,
  C.Scrub,
  C.Wetland,
  C.Wood,
  C.Sand,
  C.Rock,
  C.Ice,
  C.Aerodrome,
  C.Runway,
]

/** Deterministic smooth value noise in 0..1 on a lattice of `cell` pixels. */
function noise(i: number, j: number, cell: number, seed: number) {
  const hash = (x: number, y: number) => {
    let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
  }
  const x = i / cell,
    y = j / cell,
    x0 = Math.floor(x),
    y0 = Math.floor(y)
  const fx = x - x0,
    fy = y - y0,
    sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy)
  const top = hash(x0, y0) + (hash(x0 + 1, y0) - hash(x0, y0)) * sx
  const bottom = hash(x0, y0 + 1) + (hash(x0 + 1, y0 + 1) - hash(x0, y0 + 1)) * sx
  return top + (bottom - top) * sy
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function blur(src: Float32Array, w: number, r: number, passes = 3) {
  let a = src.slice()
  const b = new Float32Array(a.length)
  for (let p = 0; p < passes; p++) {
    for (const horizontal of [true, false]) {
      for (let line = 0; line < w; line++) {
        let sum = 0
        const at = (k: number) => (horizontal ? line * w + k : k * w + line)
        for (let k = -r; k <= r; k++) sum += a[at(Math.min(w - 1, Math.max(0, k)))]
        for (let k = 0; k < w; k++) {
          b[at(k)] = sum / (2 * r + 1)
          sum += a[at(Math.min(w - 1, k + r + 1))] - a[at(Math.max(0, k - r))]
        }
      }
      a = b.slice()
    }
  }
  return a
}

export interface RegionPicture {
  size: number
  rgb: Uint8Array
  shares: Record<string, number>
}

/** Land-cover picture of the region square, north up, pixel-area convention (pixel (0,0) is the north-west
 * corner). Classes are painted at 2× and box-filtered; areas no polygon covers are blended between the
 * region's own natural mix and built-up land by street density; major roads are faint; land is hill-shaded
 * from the region relief. */
export function renderRegion(features: Feature[], relief: Relief, span: number, size: number): RegionPicture {
  const S = 2,
    frame = imageFrame(span, size),
    fine = scaled(frame, S),
    W = fine.width
  const label = new Uint8Array(W * W)
  const area = new Float64Array(32)
  for (const cls of ORDER)
    for (const f of features) if (f.type === 3 && landClass(f) === cls) fill(fine, f.parts, (i) => (label[i] = cls))
  for (const f of features) {
    const w = waterClass(f)
    if (w) fill(fine, f.parts, (i) => (label[i] = w === 1 ? C.Sea : C.Lake))
  }
  for (const v of label) area[v]++

  // Street density stands in for built-up land where no land-use polygon exists.
  const density = new Float32Array(size * size)
  for (const f of features) {
    if (f.layer !== 'transportation' || f.type !== 2) continue
    const c = roadClass(f.props)
    if (c < 0 || c === PATH || c === RAIL) continue
    for (const line of f.parts)
      stroke(frame, line, frame.px * 0.5, (i, cov) => (density[i] += cov * (c >= ARTERIAL ? 1.5 : 1)))
  }
  const dense = blur(density, size, 3)
  const inside = (cls: number) => {
    const values: number[] = []
    for (let j = 0; j < size; j += 2)
      for (let i = 0; i < size; i += 2) if (label[j * S * W + i * S] === cls) values.push(dense[j * size + i])
    values.sort((a, b) => a - b)
    return values.length ? values[values.length >> 1] : 0
  }
  const built = Math.max(inside(C.Residential), 1e-3),
    wild = Math.min(inside(C.Wood), built * 0.5)

  const natural = area[C.Wood] + area[C.Scrub] + area[C.Grass] + area[C.Farm] + area[C.Wetland]
  const share = (c: number) => (natural > 0 ? area[c] / natural : 0)
  const woodShare = share(C.Wood) + 0.5 * share(C.Scrub)
  const open = mix(COLOR[C.Grass], COLOR[C.Farm], share(C.Farm) / Math.max(1e-6, share(C.Farm) + share(C.Grass)))
  const residential = mix(COLOR[C.Residential], COLOR[C.Wood], 0.15 + 0.3 * woodShare)

  const off = relief.k / 2,
    rw = relief.frame.width
  if (relief.frame.px !== frame.px || relief.frame.x0 + off * relief.frame.px !== frame.x0)
    throw Error('Region relief and picture rasters are not aligned')
  const tidal = (i: number, j: number) => {
    const p = (j + off) * rw + i + off
    return relief.water[p] > 0 && relief.level[p] < 0.5
  }
  const rgb = new Float32Array(size * size * 3)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const urban = smooth(wild, built, dense[j * size + i])
      const patch = (noise(i, j, 24, 1) - 0.5) * 0.7 + (noise(i, j, 7, 2) - 0.5) * 0.3
      const natural = mix(open, COLOR[C.Wood], Math.min(0.92, Math.max(0, Math.min(0.85, woodShare) + patch)))
      const base = mix(natural, residential, urban * 0.9)
      const sea = tidal(i, j)
      let r = 0,
        g = 0,
        b = 0
      for (let a = 0; a < S; a++)
        for (let q = 0; q < S; q++) {
          const cls = label[(j * S + a) * W + i * S + q]
          const c =
            cls === C.Natural
              ? base
              : cls === C.Residential
                ? residential
                : cls === C.Lake && sea
                  ? COLOR[C.Sea]
                  : COLOR[cls]
          r += c[0]
          g += c[1]
          b += c[2]
        }
      const p = (j * size + i) * 3
      rgb[p] = r / (S * S)
      rgb[p + 1] = g / (S * S)
      rgb[p + 2] = b / (S * S)
    }

  for (const f of features) {
    if (f.layer !== 'transportation' || f.type !== 2) continue
    const c = roadClass(f.props),
      cls = str(f.props, 'class')
    if (c !== MOTORWAY && !(c === ARTERIAL && (cls === 'primary' || cls === 'trunk'))) continue
    const alpha = c === MOTORWAY ? 0.34 : 0.2
    for (const line of f.parts)
      stroke(frame, line, frame.px * (c === MOTORWAY ? 0.9 : 0.6), (i, cov) => {
        if (label[((i / size) | 0) * S * W + (i % size) * S] >= C.Lake) return
        const t = alpha * cov
        for (let q = 0; q < 3; q++) rgb[i * 3 + q] += (ROAD[q] - rgb[i * 3 + q]) * t
      })
  }

  // Relief: the fine relief raster is centred on grid vertices, offset k/2 pixels from the picture.
  const crop = new Float32Array(size * size)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) crop[j * size + i] = relief.heights[(j + off) * rw + i + off]
  const shade = hillshade(crop, size, size, frame.px, 315, 45, 2)
  const flat = Math.sin(Math.PI / 4)
  const out = new Uint8Array(size * size * 3)
  for (let p = 0; p < size * size; p++) {
    const wet = relief.water[(((p / size) | 0) + off) * rw + (p % size) + off] > 0
    const f = wet ? 1 : Math.min(1.25, Math.max(0.6, 1 + 0.55 * (shade[p] - flat)))
    for (let q = 0; q < 3; q++) out[p * 3 + q] = Math.max(0, Math.min(255, Math.round(rgb[p * 3 + q] * f)))
  }
  const total = W * W
  const shares: Record<string, number> = {}
  ;(
    [
      ['water', area[C.Sea] + area[C.Lake]],
      ['wood', area[C.Wood] + area[C.Scrub]],
      ['grass/farm', area[C.Grass] + area[C.Farm] + area[C.Wetland]],
      ['built', area[C.Residential] + area[C.Commercial] + area[C.Industrial] + area[C.Institutional]],
      ['unmapped', area[C.Natural]],
    ] as const
  ).forEach(([k, v]) => (shares[k] = Math.round((v / total) * 1000) / 1000))
  return { size, rgb: out, shares }
}
