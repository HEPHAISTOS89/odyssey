import type { XY } from '../../model/offers'

/** Facade families; kept in sync with the GLSL in buildings.ts. */
export const GLASS = 0,
  BRICK = 1,
  CONCRETE = 2,
  STONE = 3,
  HOUSE = 4

/** The parts of a scenario's offer the renderer reads; any city id is accepted. */
export interface Site {
  id: string
  center: XY
  landmarks?: { name: string; point: XY; kind: string }[]
}

/** Everything city-specific the renderer looks up. Known cities are tuned by hand; any other id gets
 * defaults derived from its position, so a new pack (sf, chicago, …) renders without code changes. */
export interface CityProfile {
  id: string
  /** Summer (daylight-saving) clock offset from UTC, minutes. */
  utcOffset: number
  /** Fair-weather cloud cover 0…1, aerosol (Mie) multiplier and haze-layer extinction per metre. */
  cloud: number
  mie: number
  haze: number
  /** Share of conifers among planted trees. */
  conifer: number
  /** Distant ranges painted on the sky dome (Seattle's Olympics, Cascades and Rainier). */
  ranges: number
  /** Street-lamp colour (linear RGB); high-pressure sodium is orange, LED white-warm. */
  lamp: [number, number, number]
  /** Share of lit windows at night relative to the default (Manhattan towers stay lit). */
  nightlife: number
  /** Taxi share of ambient cars. */
  taxis: number
  /** Facade family for a building of height h (m) and footprint area (m²); s is uniform 0…1. */
  family(h: number, area: number, s: number): number
}

const LED: [number, number, number] = [1, 0.82, 0.62]
const SODIUM: [number, number, number] = [1, 0.62, 0.32]

const generic = (h: number, area: number, s: number) => {
  if (h > 60) return s < 0.7 ? GLASS : CONCRETE
  if (h > 16) return s < 0.4 ? CONCRETE : s < 0.68 ? GLASS : s < 0.88 ? BRICK : STONE
  if (h <= 10 && area < 420) return s < 0.78 ? HOUSE : BRICK
  return s < 0.45 ? CONCRETE : s < 0.75 ? BRICK : HOUSE
}
const tuned: Record<string, Partial<CityProfile>> = {
  seattle: { utcOffset: -420, cloud: 0.34, mie: 1.2, haze: 4e-5, conifer: 0.32, ranges: 1, lamp: LED, nightlife: 1 },
  dallas: {
    utcOffset: -300,
    cloud: 0.2,
    mie: 1.25,
    haze: 3.4e-5,
    conifer: 0.08,
    lamp: SODIUM,
    family: (h, area, s) => (h > 60 ? (s < 0.78 ? GLASS : STONE) : generic(h, area, s)),
  },
  nyc: {
    utcOffset: -240,
    cloud: 0.26,
    mie: 1.2,
    haze: 5.5e-5,
    conifer: 0.04,
    lamp: [1, 0.72, 0.45],
    nightlife: 1.45,
    taxis: 0.32,
    family: (h, _area, s) => {
      if (h > 150) return s < 0.55 ? GLASS : STONE
      if (h > 40) return s < 0.33 ? STONE : s < 0.62 ? BRICK : s < 0.85 ? GLASS : CONCRETE
      return s < 0.62 ? BRICK : s < 0.8 ? STONE : CONCRETE
    },
  },
  sf: { utcOffset: -420, cloud: 0.3, mie: 1.3, haze: 5e-5, conifer: 0.12, lamp: SODIUM },
  chicago: {
    utcOffset: -300,
    cloud: 0.28,
    mie: 1.25,
    haze: 4.5e-5,
    conifer: 0.06,
    lamp: SODIUM,
    nightlife: 1.2,
    family: (h, area, s) => (h > 60 ? (s < 0.6 ? GLASS : s < 0.8 ? STONE : CONCRETE) : generic(h, area, s)),
  },
}

/** Share of buildings and trees kept at local (x, z): 1 inside, thinning to 0 over the last ~700 m of the 5.7 km
 * patch along a ragged, position-hashed line, so the detailed city never stops on a straight edge. `u` is a stable
 * uniform 0…1 per object. */
export function edgeKeep(x: number, z: number, u: number) {
  const d = Math.max(Math.abs(x), Math.abs(z))
  const wobble = Math.sin(x * 0.0031 + z * 0.0017) * 140 + Math.sin(x * 0.011 - z * 0.013) * 60
  const t = Math.min(1, Math.max(0, (d + wobble - 2050) / 700))
  return u >= t * t * (3 - 2 * t)
}

/** Summer clock offset from the longitude: standard zone plus an hour of daylight saving north of 25°N. */
export function zoneOffset([lon, lat]: XY) {
  return Math.round(lon / 15) * 60 + (lat > 25 ? 60 : 0)
}

export function profile(id: string, center: XY): CityProfile {
  const t = tuned[id] ?? {}
  return {
    id,
    utcOffset: t.utcOffset ?? zoneOffset(center),
    cloud: t.cloud ?? 0.26,
    mie: t.mie ?? 1.25,
    haze: t.haze ?? 4.5e-5,
    conifer: t.conifer ?? (center[1] > 45 ? 0.25 : 0.08),
    ranges: t.ranges ?? 0,
    lamp: t.lamp ?? LED,
    nightlife: t.nightlife ?? 1,
    taxis: t.taxis ?? 0.05,
    family: t.family ?? generic,
  }
}
