/** Coordinate frames shared by every stage of the geodata pipeline.
 * The local frame is the app's contract (src/model/offers.ts `local`): x east, z south, metres,
 * equirectangular about the city centre. Tests assert the two stay identical. */
export type LonLat = [number, number]

export const METRES_PER_DEGREE = 111320

export function local(center: LonLat, p: LonLat): [number, number] {
  return [
    (p[0] - center[0]) * METRES_PER_DEGREE * Math.cos((center[1] * Math.PI) / 180),
    (center[1] - p[1]) * METRES_PER_DEGREE,
  ]
}

export function lonlat(center: LonLat, x: number, z: number): LonLat {
  return [
    center[0] + x / (METRES_PER_DEGREE * Math.cos((center[1] * Math.PI) / 180)),
    center[1] - z / METRES_PER_DEGREE,
  ]
}

/** Grid vertex (col, row) of an n×n grid spanning `span` metres: row 0 north, col 0 west, edges inclusive. */
export const vertex = (n: number, span: number, i: number) => (i / (n - 1) - 0.5) * span

/** Bounding box in lon/lat of a square of side `span` metres about the centre, plus a margin. */
export function bounds(center: LonLat, span: number, margin = 0) {
  const h = span / 2 + margin
  const [west, north] = lonlat(center, -h, -h)
  const [east, south] = lonlat(center, h, h)
  return { west, south, east, north }
}

/** Web Mercator, fractional tile coordinates at zoom z. */
export function tileXY(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n]
}

export function tileLonLat(x: number, y: number, z: number): LonLat {
  const n = 2 ** z
  return [(x / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI]
}

export interface TileId {
  z: number
  x: number
  y: number
}

/** Tiles at zoom z covering a lon/lat box, in row-major order (deterministic). */
export function tilesCovering(box: ReturnType<typeof bounds>, z: number): TileId[] {
  const [x0, y0] = tileXY(box.west, box.north, z)
  const [x1, y1] = tileXY(box.east, box.south, z)
  const out: TileId[] = []
  for (let y = Math.floor(y0); y <= Math.floor(y1); y++)
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) out.push({ z, x, y })
  return out
}

/** Ground size of one 256-px tile pixel at a latitude, metres. */
export const pixelMetres = (lat: number, z: number) =>
  (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (256 * 2 ** z)
