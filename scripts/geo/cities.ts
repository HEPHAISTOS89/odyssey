import type { LonLat } from './frame'

/** City centres. The first three must equal `offers[].center` in src/model/offers.ts (asserted by tests). */
export const CITIES: Record<string, LonLat> = {
  seattle: [-122.337, 47.614],
  dallas: [-96.799, 32.783],
  nyc: [-73.987, 40.752],
  sf: [-122.401, 37.79],
  chicago: [-87.629, 41.882],
}
/** Cities whose street file `{city}.json` is committed and must not be regenerated. */
export const COMMITTED = ['seattle', 'dallas', 'nyc']

/** Contract grid sizes (src/model/world.ts). */
export const LOCAL = { n: 257, span: 5700, k: 4, zoom: 14, margin: 150 }
export const REGION = { n: 257, span: 80000, k: 4, zoom: 12, margin: 600, picture: 1024 }
export const POI_CAP = 600
