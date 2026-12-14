import type { XY } from './offers'

/** Optional per-city world pack: terrain, regional context, road classes and points of interest.
 * Produced by scripts/geo; every consumer must degrade to flat ground and no POIs when it is absent. */
export type PoiKind =
  | 'grocery'
  | 'gym'
  | 'cafe'
  | 'restaurant'
  | 'bar'
  | 'park'
  | 'school'
  | 'clinic'
  | 'pharmacy'
  | 'library'
  | 'transit'
export interface Poi {
  k: PoiKind
  n: string
  p: XY
}
export interface GridMeta {
  n: number
  /** Side length in metres, centred on the city centre. */
  span: number
  min: number
  max: number
  file: string
}
export interface WorldPack {
  version: 1
  center: XY
  dem: GridMeta
  /** `mask` is the water fraction of each grid cell (0 land … 255 water). `color` is a land-cover picture
   * covering the square edge to edge, pixel (0,0) at the north-west corner; grids put vertices on the edges. */
  region: GridMeta & { mask: string; color: string }
  /** Aligned with Geo.roads: 0 minor, 1 collector, 2 arterial, 3 motorway, 4 path, 5 rail. */
  roadClass: number[]
  pois: Poi[]
}
/** Orthometric metres. Sea and tidal water are exactly 0; every lake and river reach is flat at its own level. */
export interface Elevation {
  n: number
  span: number
  min: number
  max: number
  data: Uint16Array
}
/** Aerial imagery manifest `{city}.ortho.json` (scripts/geo/ortho.ts), found by convention next to the world pack.
 * Every level is a JPEG of a square of side `span` metres centred on `center`, pixel (0,0) at the north-west corner,
 * pixel edges on the square's edges (as `region.color`). `mask` is an RGB PNG of the coverage of levels 0, 1 and 2
 * in R, G and B, each over its own level's square. `trees` holds Int16 LE triples: x and z in decimetres, crown
 * radius in centimetres, read from the canopy in the photograph over the local square. */
export interface OrthoPack {
  version: 1
  center: XY
  levels: { span: number; size: number; file: string; coverage: number }[]
  mask: string | null
  trees: { file: string; count: number; span: number } | null
  source: string
  acquired: { state: string; year: number; first: string; last: string; rasters: number; metres: number }[]
  region?: OrthoPack['acquired']
}
export interface World {
  pack: WorldPack
  dem: Elevation
  region: Elevation
  /** Water fraction of each region grid cell, 0 land … 255 water. */
  mask: Uint8Array
  /** Imagery manifest when the city has one. */
  ortho?: OrthoPack | null
  /** Tree sites from the imagery: x, z (m), crown radius (m) per site. */
  trees?: Float32Array | null
}

/** Manifest name for a pack: `{city}.ortho.json` beside `{city}.dem.bin`. */
export const orthoFile = (pack: WorldPack) => pack.dem.file.replace(/\.dem\.bin$/, '') + '.ortho.json'

/** Int16 LE triples (dm, dm, cm) to metres. */
export function decodeSites(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  const out = new Float32Array(Math.floor(buffer.byteLength / 6) * 3)
  for (let k = 0; k < out.length; k += 3) {
    out[k] = view.getInt16(k * 2, true) / 10
    out[k + 1] = view.getInt16(k * 2 + 2, true) / 10
    out[k + 2] = view.getInt16(k * 2 + 4, true) / 100
  }
  return out
}

/** Row 0 is north, column 0 is west; little-endian Uint16. */
export function decodeGrid(meta: GridMeta, buffer: ArrayBuffer): Elevation {
  const data = new Uint16Array(meta.n * meta.n)
  const view = new DataView(buffer)
  for (let i = 0; i < data.length; i++) data[i] = view.getUint16(i * 2, true)
  return { n: meta.n, span: meta.span, min: meta.min, max: meta.max, data }
}

/** Bilinear elevation in metres above sea level at local [x east, z south]; clamps at the edge. */
export function elevationAt(e: Elevation | null | undefined, x: number, z: number) {
  if (!e) return 0
  const s = e.n - 1
  const u = Math.min(s, Math.max(0, (x / e.span + 0.5) * s)),
    v = Math.min(s, Math.max(0, (z / e.span + 0.5) * s))
  const i = Math.min(s - 1, Math.floor(u)),
    j = Math.min(s - 1, Math.floor(v))
  const f = u - i,
    g = v - j
  const at = (a: number, b: number) => e.data[b * e.n + a]
  const raw =
    at(i, j) * (1 - f) * (1 - g) + at(i + 1, j) * f * (1 - g) + at(i, j + 1) * (1 - f) * g + at(i + 1, j + 1) * f * g
  return e.min + (raw / 65535) * (e.max - e.min)
}

/** Browser loader. Resolves to null when the pack or one of its grids is missing. */
export async function loadWorld(city: string, base = (import.meta.env?.BASE_URL ?? '/') + 'geo/'): Promise<World | null> {
  try {
    const response = await fetch(base + city + '.world.json')
    if (!response.ok) return null
    const pack: WorldPack = await response.json()
    const grid = async (file: string) => {
      const r = await fetch(base + file)
      if (!r.ok) throw Error(file)
      return r.arrayBuffer()
    }
    // imagery is optional: a missing or broken manifest or site list leaves the pack intact
    const imagery = fetch(base + orthoFile(pack))
      .then((r) => (r.ok ? (r.json() as Promise<OrthoPack>) : null))
      .then(async (ortho) => {
        if (!ortho || ortho.version !== 1) return { ortho: null, trees: null }
        // warm the cache for the renderer, which decodes the photographs when the city view is built
        if (typeof document !== 'undefined') for (const l of ortho.levels) fetch(base + l.file).catch(() => {})
        const r = ortho.trees ? await fetch(base + ortho.trees.file) : null
        return { ortho, trees: r?.ok ? decodeSites(await r.arrayBuffer()) : null }
      })
      .catch(() => ({ ortho: null, trees: null }))
    const [dem, region, mask, extra] = await Promise.all([
      grid(pack.dem.file),
      grid(pack.region.file),
      grid(pack.region.mask),
      imagery,
    ])
    return {
      pack,
      dem: decodeGrid(pack.dem, dem),
      region: decodeGrid(pack.region, region),
      mask: new Uint8Array(mask),
      ortho: extra.ortho,
      trees: extra.trees,
    }
  } catch {
    return null
  }
}
