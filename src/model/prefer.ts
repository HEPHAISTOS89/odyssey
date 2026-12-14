import { draw } from './draw'

/** Learned trade-off weights over the objective vector: the multi-objective generalisation of ./reach (which
 * learns one number, the value of an hour). A session-only belief over how much the person cares about each
 * objective, updated by "which of these two lives would you rather have?" answers; it describes choices made in
 * this session, it does not label the person.
 *
 * Belief: weight vectors w on the simplex (w ≥ 0, Σw = 1), a fixed cloud of particles drawn uniformly from the
 * simplex (flat Dirichlet prior, sorted-uniform spacings on a counter-based draw), each with a probability.
 * Utility of a life: U(x; w) = Σ wᵢ·uᵢ(x), with uᵢ its objective scaled 0–1 over the options on the table (1 best).
 * Response model — AUTHORED, NOT FITTED: P(prefers a over b | w) = λ/2 + (1 − λ)·σ(β·(U(a) − U(b))) with β = 10
 * (a 0.1 utility gap is chosen about 73 % of the time) and lapse λ = 0.1 (one answer in ten is noise), so one
 * answer never rules a weight vector out.
 * Questions: the pair with the largest expected information gain about w, H(p̄) − E_w[H(p_w)].
 * Recommendation: the option with the largest posterior expected utility (linear, so the posterior mean weights). */
export const RESPONSE = {
  beta: 10,
  lapse: 0.1,
  note: 'Authored response model (logistic in the utility gap with a lapse rate), not fitted to anyone’s answers.',
}
export interface Belief {
  /** Number of objectives. */
  k: number
  /** Weight vectors on the simplex (each sums to 1). */
  particles: number[][]
  /** Posterior probability of each particle; sums to 1. */
  p: number[]
  answers: number
}
const CHANNEL = 60
/** Flat prior over the simplex of `k` weights, `count` particles (deterministic). */
export function prior(k: number, count = 512): Belief {
  const particles: number[][] = []
  for (let i = 0; i < count; i++) {
    const cuts = [0, 1]
    for (let j = 0; j < k - 1; j++) cuts.push(draw(1, CHANNEL, i, j))
    cuts.sort((a, b) => a - b)
    particles.push(Array.from({ length: k }, (_, j) => cuts[j + 1] - cuts[j]))
  }
  return { k, particles, p: particles.map(() => 1 / count), answers: 0 }
}
/** Objective vectors (larger is better) scaled 0–1 per objective over the set (1 = best; 1 when all equal). */
export function scale(options: readonly (readonly number[])[]): number[][] {
  if (!options.length) return []
  const k = options[0].length
  const lo = Array.from({ length: k }, (_, i) => Math.min(...options.map((o) => o[i])))
  const hi = Array.from({ length: k }, (_, i) => Math.max(...options.map((o) => o[i])))
  return options.map((o) => o.map((v, i) => (hi[i] > lo[i] ? (v - lo[i]) / (hi[i] - lo[i]) : 1)))
}
const dot = (w: readonly number[], u: readonly number[]) => w.reduce((s, x, i) => s + x * u[i], 0)
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
/** P(a is preferred to b | w) under the authored response model; a and b are scaled utilities. */
export function choiceProbability(w: readonly number[], a: readonly number[], b: readonly number[]) {
  return RESPONSE.lapse / 2 + (1 - RESPONSE.lapse) * sigmoid(RESPONSE.beta * (dot(w, a) - dot(w, b)))
}
const entropy = (p: number) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p))

/** The most informative pair of options to ask about (indices into `options`), or null with fewer than two. */
export function question(
  belief: Belief,
  options: readonly (readonly number[])[],
  asked: readonly [number, number][] = [],
): { a: number; b: number; gain: number } | null {
  const u = scale(options)
  let best: { a: number; b: number; gain: number } | null = null
  const done = new Set(asked.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)))
  for (let a = 0; a < u.length; a++)
    for (let b = a + 1; b < u.length; b++) {
      if (done.has(`${a}|${b}`)) continue
      let mean = 0,
        noise = 0
      for (let i = 0; i < belief.particles.length; i++) {
        const q = choiceProbability(belief.particles[i], u[a], u[b])
        mean += belief.p[i] * q
        noise += belief.p[i] * entropy(q)
      }
      const gain = entropy(mean) - noise
      if (!best || gain > best.gain + 1e-12) best = { a, b, gain }
    }
  return best
}
/** Posterior after the person said whether they prefer life `a` to life `b` (objective vectors, larger is
 * better). Pass `options`, the list `question` chose them from, so utilities are scaled over the same set; without
 * it they are scaled over the pair alone (each objective then only says which of the two is better). */
export function answer(
  belief: Belief,
  a: readonly number[],
  b: readonly number[],
  preferA: boolean,
  options?: readonly (readonly number[])[],
): Belief {
  const u = scale([...(options ?? []), a, b])
  const ua = u[u.length - 2],
    ub = u[u.length - 1]
  const p = belief.p.map((x, i) => {
    const q = choiceProbability(belief.particles[i], ua, ub)
    return x * (preferA ? q : 1 - q)
  })
  const total = p.reduce((s, x) => s + x, 0)
  return { ...belief, p: p.map((x) => x / total), answers: belief.answers + 1 }
}
/** Posterior mean and standard deviation of each weight. */
export function weights(belief: Belief): { mean: number[]; sd: number[] } {
  const mean = Array.from({ length: belief.k }, (_, j) => belief.particles.reduce((s, w, i) => s + belief.p[i] * w[j], 0))
  const sd = mean.map((m, j) => Math.sqrt(Math.max(0, belief.particles.reduce((s, w, i) => s + belief.p[i] * (w[j] - m) ** 2, 0))))
  return { mean, sd }
}
/** The option with the largest posterior expected utility, and the posterior probability that it is the best. */
export function recommend(
  belief: Belief,
  options: readonly (readonly number[])[],
): { index: number; utility: number; confidence: number } | null {
  if (!options.length) return null
  const u = scale(options)
  const { mean } = weights(belief)
  let index = 0
  for (let i = 1; i < u.length; i++) if (dot(mean, u[i]) > dot(mean, u[index]) + 1e-12) index = i
  let confidence = 0
  for (let i = 0; i < belief.particles.length; i++) {
    const w = belief.particles[i]
    let top = 0
    for (let j = 1; j < u.length; j++) if (dot(w, u[j]) > dot(w, u[top]) + 1e-12) top = j
    if (top === index) confidence += belief.p[i]
  }
  return { index, utility: dot(mean, u[index]), confidence }
}
