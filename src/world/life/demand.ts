import type { PoiKind } from '../../model/world'

/** Time-of-day profiles for ambient street life (scenery). Values are fractions of the peak.
 * Weekdays: two rush hours (≈ 8:00 and 17:30), a lunch shoulder, quiet nights (≈ 8 % at 3–4 AM).
 * Weekends: a late, broad midday hump and a lively evening. */
const gauss = (m: number, at: number, width: number) => Math.exp(-0.5 * ((m - at) / width) ** 2)
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Vehicle demand 0..1 at minute `m` (minutes from midnight). */
export function vehicleDemand(m: number, weekend: boolean) {
  m = ((m % 1440) + 1440) % 1440
  const h = m / 60
  if (weekend)
    return Math.min(
      1,
      0.07 + 0.42 * smooth(8, 12, h) * (1 - smooth(21, 24.5, h)) + 0.16 * gauss(h, 14, 2.2) + 0.08 * gauss(h, 20, 1.5),
    )
  const day = smooth(5.2, 7.5, h) * (1 - smooth(20, 23.8, h))
  return Math.min(1, 0.08 + 0.4 * day + 0.55 * gauss(h, 8.1, 0.85) + 0.6 * gauss(h, 17.5, 1.05) + 0.1 * gauss(h, 12.4, 1))
}

/** Pedestrian demand 0..1: commute peaks, a strong lunch peak, a dining evening. */
export function walkerDemand(m: number, weekend: boolean) {
  m = ((m % 1440) + 1440) % 1440
  const h = m / 60
  if (weekend)
    return Math.min(1, 0.04 + 0.55 * smooth(9, 12, h) * (1 - smooth(20, 23.5, h)) + 0.35 * gauss(h, 14, 2.5) + 0.2 * gauss(h, 20.5, 1.4))
  const day = smooth(6.5, 8.5, h) * (1 - smooth(21, 24, h))
  return Math.min(1, 0.03 + 0.32 * day + 0.4 * gauss(h, 8.3, 0.7) + 0.6 * gauss(h, 12.5, 0.9) + 0.45 * gauss(h, 17.7, 0.9) + 0.25 * gauss(h, 20, 1.3))
}

/** How strongly each kind of place draws people at minute `m` (0..1). */
export function poiPull(k: PoiKind, m: number, weekend: boolean) {
  const h = (((m % 1440) + 1440) % 1440) / 60
  switch (k) {
    case 'cafe':
      return Math.max(gauss(h, 8.3, 1.3), 0.5 * gauss(h, 15, 1.5), weekend ? 0.8 * gauss(h, 11, 2) : 0)
    case 'restaurant':
      return Math.max(0.75 * gauss(h, 12.5, 1), gauss(h, 19.5, 1.4))
    case 'bar':
      return Math.max(gauss(h, 21.5, 1.8), h < 2 ? 0.7 : 0)
    case 'park':
      return weekend ? smooth(9, 11, h) * (1 - smooth(18, 21, h)) : Math.max(0.5 * gauss(h, 12.5, 1), 0.45 * gauss(h, 18.5, 1.3))
    case 'grocery':
      return Math.max(0.4 * gauss(h, 11, 2), gauss(h, 18, 1.5))
    case 'gym':
      return Math.max(0.8 * gauss(h, 7, 1), gauss(h, 18, 1.2))
    case 'school':
      return weekend ? 0 : Math.max(gauss(h, 8, 0.5), 0.8 * gauss(h, 15.2, 0.5))
    case 'library':
      return smooth(9.5, 10.5, h) * (1 - smooth(18, 20, h)) * 0.6
    case 'transit':
      return weekend ? 0.5 * smooth(9, 11, h) * (1 - smooth(21, 23, h)) : Math.max(gauss(h, 8.1, 0.8), gauss(h, 17.6, 1))
    default:
      return 0.4 * smooth(9, 10, h) * (1 - smooth(18, 19, h))
  }
}
