/** Low-precision solar and lunar ephemeris (after Meeus as condensed in suncalc), good to ~0.3° for the sun
 * and ~1° for the moon. Directions are local: x east, y up, z south. */
const rad = Math.PI / 180
const J1970 = 2440588,
  J2000 = 2451545,
  dayMs = 86400000
const obliquity = rad * 23.4397

const toDays = (ms: number) => ms / dayMs - 0.5 + J1970 - J2000
const rightAscension = (l: number, b: number) =>
  Math.atan2(Math.sin(l) * Math.cos(obliquity) - Math.tan(b) * Math.sin(obliquity), Math.cos(l))
const declination = (l: number, b: number) =>
  Math.asin(Math.sin(b) * Math.cos(obliquity) + Math.cos(b) * Math.sin(obliquity) * Math.sin(l))
const sidereal = (d: number, lw: number) => rad * (280.16 + 360.9856235 * d) - lw

function sunCoords(d: number) {
  const M = rad * (357.5291 + 0.98560028 * d)
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const L = M + C + rad * 102.9372 + Math.PI
  return { dec: declination(L, 0), ra: rightAscension(L, 0) }
}
function moonCoords(d: number) {
  const L = rad * (218.316 + 13.176396 * d),
    M = rad * (134.963 + 13.064993 * d),
    F = rad * (93.272 + 13.22935 * d)
  const l = L + rad * 6.289 * Math.sin(M),
    b = rad * 5.128 * Math.sin(F)
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) }
}
function horizontal(H: number, phi: number, dec: number, out: [number, number, number]) {
  // Azimuth from south, positive towards west.
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  out[0] = -Math.sin(az) * Math.cos(alt)
  out[1] = Math.sin(alt)
  out[2] = Math.cos(az) * Math.cos(alt)
  return out
}

export interface Sky {
  sun: [number, number, number]
  moon: [number, number, number]
  /** Illuminated fraction of the lunar disc, 0 new … 1 full. */
  phase: number
  /** Position angle of the bright limb relative to the local vertical, radians. */
  limb: number
}

/** Default first simulated day: Monday 1 June 2026. */
export const seasonStart = Date.UTC(2026, 5, 1)
const dayStart = (iso: string | undefined) => {
  const m = iso && /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : seasonStart
}

export function ephemeris(lon: number, lat: number, utcMs: number, out?: Sky): Sky {
  const s = out ?? { sun: [0, 1, 0], moon: [0, 1, 0], phase: 0, limb: 0 }
  const d = toDays(utcMs),
    lw = -rad * lon,
    phi = rad * lat
  const st = sidereal(d, lw)
  const c = sunCoords(d),
    m = moonCoords(d)
  horizontal(st - c.ra, phi, c.dec, s.sun)
  horizontal(st - m.ra, phi, m.dec, s.moon)
  const sdist = 149598000
  const elong = Math.acos(
    Math.sin(c.dec) * Math.sin(m.dec) + Math.cos(c.dec) * Math.cos(m.dec) * Math.cos(c.ra - m.ra),
  )
  const inc = Math.atan2(sdist * Math.sin(elong), m.dist - sdist * Math.cos(elong))
  s.phase = (1 + Math.cos(inc)) / 2
  s.limb = Math.atan2(
    Math.cos(c.dec) * Math.sin(c.ra - m.ra),
    Math.sin(c.dec) * Math.cos(m.dec) - Math.cos(c.dec) * Math.sin(m.dec) * Math.cos(c.ra - m.ra),
  )
  return s
}

/** UTC instant for a local clock minute on day `day` (1-based) counted from the ISO date `start` (day 1),
 * in a city whose clock runs `offset` minutes from UTC. */
export function instant(offset: number, day: number, minute: number, start?: string) {
  return dayStart(start) + Math.max(0, day - 1) * dayMs + (minute - offset) * 60000
}
/** Weekday of day `day` (1-based) from `start`: 0 Monday … 6 Sunday. */
export function weekday(day: number, start?: string) {
  return (new Date(dayStart(start) + Math.max(0, day - 1) * dayMs).getUTCDay() + 6) % 7
}
