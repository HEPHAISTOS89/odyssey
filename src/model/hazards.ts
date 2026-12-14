import { CH, draw, normal } from './draw'
import type { Disruption, DisruptionKind } from './life'
import type { Persona } from './people'

/** Hazard model, version 1: unexpected events sampled per seed so the Monte Carlo band carries the shocks a
 * real season can bring, not only weather and small incidentals. Every rate and size below is an AUTHORED
 * ASSUMPTION (not fitted to data, not a forecast); `basis` says what it was loosely anchored on.
 *
 * Sampling: for each kind, the number of events in the horizon is Poisson(perYear · days / 365) by inverse CDF
 * of one uniform, each event's day and parameters come from further uniforms. Every uniform is a counter-based
 * draw on the hazard channels keyed by (seed, kind, event), so the events depend only on (seed, horizon,
 * persona status, rates) and never on the plan: counterfactual plans that share a seed see the same events.
 * `once` kinds can only happen at the start (probability per placement, day 0). Kinds that do not apply to a
 * plan (a bike theft without a bike) are applied by `live` with no effect and no warning. */
export interface Hazard {
  kind: DisruptionKind
  /** Expected events per year, or, for `once`, the probability per placement. */
  perYear: number
  once?: boolean
  /** Who can be hit; the draw is still made for everyone so the stream stays matched. */
  applies: 'everyone' | 'visa' | 'renters'
  basis: string
  /** Parameters from uniforms u(0), u(1), … and a standard normal z(0). */
  params: (u: (i: number) => number, z: (i: number) => number) => Omit<Disruption, 'kind' | 'day'>
}
const $ = (d: number) => Math.round(d * 100)
const between = (u: number, lo: number, hi: number) => lo + Math.floor(u * (hi - lo + 1))
const lognormal = (z: number, median: number, sigma: number, lo: number, hi: number) =>
  Math.round(Math.min(hi, Math.max(lo, median * Math.exp(sigma * z))) / 100) * 100

export const HAZARDS: { version: 1; note: string; rates: Hazard[] } = {
  version: 1,
  note: 'Authored assumptions for simulation, not fitted rates or forecasts.',
  rates: [
    {
      kind: 'medical-bill',
      perYear: 0.5,
      applies: 'everyone',
      basis: 'Authored: an unplanned out-of-pocket medical cost about every two years; median $600.',
      params: (_u, z) => ({ amount: lognormal(z(0), $(600), 0.8, $(150), $(4000)) }),
    },
    {
      kind: 'repair-bill',
      perYear: 0.8,
      applies: 'everyone',
      basis: 'Authored: a phone, laptop or appliance repair most years; median $300.',
      params: (_u, z) => ({ amount: lognormal(z(0), $(300), 0.6, $(80), $(1500)) }),
    },
    {
      kind: 'transit-outage',
      perYear: 1.5,
      applies: 'everyone',
      basis: 'Authored: a multi-day service suspension on one line (works, strike or failure) a year and a half.',
      params: (u) => ({ days: between(u(0), 2, 10) }),
    },
    {
      kind: 'reduced-hours',
      perYear: 0.25,
      applies: 'everyone',
      basis: 'Authored: hours cut for two to six weeks about once in four years.',
      params: (u) => ({ hours: between(u(0), 20, 32), days: between(u(1), 14, 42) }),
    },
    {
      kind: 'job-loss',
      perYear: 0.12,
      applies: 'everyone',
      basis:
        'Authored near the US layoffs-and-discharges rate of roughly 1 % of employment per month (JOLTS, as recalled).',
      params: () => ({}),
    },
    {
      kind: 'roommate-leaves',
      perYear: 0.6,
      applies: 'renters',
      basis: 'Authored: in a shared home a housemate leaves about every 20 months; replaced in 2–6 weeks.',
      params: (u) => ({ days: between(u(0), 14, 42) }),
    },
    {
      kind: 'bike-theft',
      perYear: 0.2,
      applies: 'everyone',
      basis: 'Authored: about one bike in five stolen per year of city riding.',
      params: (u) => ({ amount: $(450), days: between(u(0), 2, 7) }),
    },
    {
      kind: 'car-breakdown',
      perYear: 0.4,
      applies: 'everyone',
      basis: 'Authored: an unplanned repair that takes the car off the road every two to three years.',
      params: (u, z) => ({ amount: lognormal(z(0), $(700), 0.7, $(200), $(3000)), days: between(u(0), 2, 7) }),
    },
    {
      kind: 'delayed-start',
      perYear: 0.03,
      once: true,
      applies: 'everyone',
      basis: 'Authored: 3 % of placements start one to three weeks late (onboarding, background checks).',
      params: (u) => ({ days: between(u(0), 7, 21) }),
    },
    {
      kind: 'paperwork-delay',
      perYear: 0.05,
      once: true,
      applies: 'visa',
      basis: 'Authored: 5 % of F-1/J-1 placements wait two to four weeks for work authorisation (CPT/OPT).',
      params: (u) => ({ days: between(u(0), 14, 30) }),
    },
  ],
}
const CH_COUNT = CH.hazardCount,
  CH_DAY = CH.hazardDay,
  CH_PARAM = CH.hazardParam,
  CH_SIZE = CH.hazardSize,
  CH_LINE = CH.hazardLine

/** Poisson(λ) by inverse CDF of one uniform. */
export function poisson(u: number, lambda: number) {
  let k = 0,
    p = Math.exp(-lambda),
    c = p
  while (u > c && k < 50) {
    k++
    p *= lambda / k
    c += p
  }
  return k
}

/** The unexpected events of one seed over `days` days, sorted by day. Matched across plans (see above). */
export function hazards(
  seed: number,
  days: number,
  o: { persona?: Persona; lines?: string[]; rates?: Hazard[] } = {},
): Disruption[] {
  const out: Disruption[] = []
  const rates = o.rates ?? HAZARDS.rates
  rates.forEach((h, i) => {
    const visa = o.persona ? o.persona.status.authorisation !== null : true
    const u0 = draw(seed, CH_COUNT, i)
    const n = h.once ? (u0 < h.perYear ? 1 : 0) : poisson(u0, (h.perYear * days) / 365)
    if (h.applies === 'visa' && !visa) return
    for (let k = 0; k < n; k++) {
      const day = h.once ? 0 : Math.min(days - 1, Math.floor(draw(seed, CH_DAY, i, k) * days))
      const e: Disruption = {
        kind: h.kind,
        day,
        ...h.params(
          (j) => draw(seed, CH_PARAM, i * 64 + k, j),
          (j) => normal(seed, CH_SIZE, i * 64 + k, j),
        ),
        sampled: true,
      }
      if (h.kind === 'transit-outage' && o.lines?.length)
        e.lines = [o.lines[Math.floor(draw(seed, CH_LINE, i, k) * o.lines.length)]]
      out.push(e)
    }
  })
  return out.sort((a, b) => a.day - b.day)
}
