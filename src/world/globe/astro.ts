import type { XY } from '../../model/offers'

/** Earth-fixed frame of the globe: unit sphere, +y north pole, +x at (0°, 0°), -z at (90°E, 0°). */
export type V3 = [number, number, number]
const rad = Math.PI / 180
export const EARTH_KM = 6360
/** Northern summer, 01:20 UTC: dusk over the central United States (Seattle day, Dallas sunset, New York night). */
export const SUMMER = Date.UTC(2026, 6, 15, 1, 20)

export function earth([lon, lat]: XY): V3 {
  return [
    Math.cos(lon * rad) * Math.cos(lat * rad),
    Math.sin(lat * rad),
    -Math.sin(lon * rad) * Math.cos(lat * rad),
  ]
}
export function lonLat([x, y, z]: V3): XY {
  const n = Math.hypot(x, y, z)
  return [Math.atan2(-z, x) / rad, Math.asin(y / n) / rad]
}
/** Local east, north and up at a ground point. */
export function frame([lon, lat]: XY): { east: V3; north: V3; up: V3 } {
  const l = lon * rad,
    p = lat * rad
  return {
    east: [-Math.sin(l), 0, -Math.cos(l)],
    north: [-Math.cos(l) * Math.sin(p), Math.cos(p), Math.sin(l) * Math.sin(p)],
    up: earth([lon, lat]),
  }
}
const julian = (ms: number) => ms / 86400000 + 2440587.5
/** Greenwich mean sidereal time in degrees. */
export function sidereal(ms: number) {
  const d = julian(ms) - 2451545
  return (((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360
}
/** Apparent solar right ascension and declination in degrees (Astronomical Almanac low-precision formulae, ~0.01°). */
export function solar(ms: number): { ra: number; dec: number } {
  const n = julian(ms) - 2451545
  const L = 280.46 + 0.9856474 * n
  const g = (357.528 + 0.9856003 * n) * rad
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const eps = (23.439 - 0.0000004 * n) * rad
  return {
    ra: Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad,
    dec: Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad,
  }
}
/** Point on Earth with the sun at the zenith, [lon, lat]. */
export function subsolar(ms: number): XY {
  const { ra, dec } = solar(ms)
  return [((((ra - sidereal(ms)) % 360) + 540) % 360) - 180, dec]
}
/** Unit vector toward the sun in the Earth-fixed frame. */
export function sunDirection(ms: number): V3 {
  return earth(subsolar(ms))
}
/** Sun elevation in degrees seen from a ground point. */
export function elevation(ms: number, at: XY) {
  const s = sunDirection(ms),
    u = earth(at)
  return Math.asin(Math.max(-1, Math.min(1, s[0] * u[0] + s[1] * u[1] + s[2] * u[2]))) / rad
}
/** Great-circle initial bearing in degrees clockwise from north, and central angle in radians. */
export function course(from: XY, to: XY): { bearing: number; angle: number } {
  const [l1, p1] = [from[0] * rad, from[1] * rad],
    [l2, p2] = [to[0] * rad, to[1] * rad]
  const y = Math.sin(l2 - l1) * Math.cos(p2)
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1)
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2
  return {
    bearing: (((Math.atan2(y, x) / rad) % 360) + 360) % 360,
    angle: 2 * Math.asin(Math.min(1, Math.sqrt(h))),
  }
}
/** Point reached from `from` after a central angle (radians) on an initial bearing (degrees). */
export function travel(from: XY, bearing: number, angle: number): XY {
  const [l1, p1] = [from[0] * rad, from[1] * rad],
    b = bearing * rad
  const p2 = Math.asin(Math.sin(p1) * Math.cos(angle) + Math.cos(p1) * Math.sin(angle) * Math.cos(b))
  const l2 =
    l1 +
    Math.atan2(Math.sin(b) * Math.sin(angle) * Math.cos(p1), Math.cos(angle) - Math.sin(p1) * Math.sin(p2))
  return [((((l2 / rad) % 360) + 540) % 360) - 180, p2 / rad]
}
