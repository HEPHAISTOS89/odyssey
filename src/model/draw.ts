/** Counter-based random draws: a uniform in [0, 1) that depends only on (seed, channel, a, b). Two plans that
 * share a seed see the same weather, delays and incidentals because no draw depends on what was drawn before
 * or on the plan; adding a new consumer on a new channel never shifts existing ones. */
function mix(h: number) {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}
export function draw(seed: number, channel: number, a = 0, b = 0) {
  let h = mix((seed | 0) ^ 0x9e3779b9)
  h = mix(h ^ Math.imul(channel + 1, 0x27d4eb2d))
  h = mix(h ^ Math.imul(a + 1, 0x165667b1))
  h = mix(h ^ Math.imul(b + 1, 0x61c88647))
  return h / 4294967296
}
/** Standard normal from two matched draws (Box–Muller). */
export function normal(seed: number, channel: number, a = 0, b = 0) {
  const u = Math.max(1e-12, draw(seed, channel, a, b * 2)),
    v = draw(seed, channel, a, b * 2 + 1)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
/** Index chosen from weights by a uniform u. */
export function pick(u: number, weights: readonly number[]) {
  const total = weights.reduce((a, b) => a + b, 0)
  let x = u * total
  for (let i = 0; i < weights.length; i++) if ((x -= weights[i]) < 0) return i
  return weights.length - 1
}
/** Draw channels; never renumber an existing one. */
export const CH = {
  weather: 1,
  heat: 2,
  slip: 3,
  congestion: 4,
  incidental: 5,
  incidentalAmount: 6,
  rideWait: 7,
  wear: 8,
  listing: 20,
  kind: 21,
  size: 22,
  furnish: 23,
  lease: 24,
  noise: 25,
  share: 26,
  parking: 27,
  utilities: 28,
  deposit: 29,
  building: 30,
  hazardCount: 40,
  hazardDay: 41,
  hazardParam: 42,
  hazardSize: 43,
  hazardLine: 44,
  search: 50,
} as const
