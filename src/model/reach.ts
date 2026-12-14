/**
 * Bayesian preference elicitation. Each hypothesis is the relative value of
 * one hour in USD, not a wage estimate or a population prior. A comparison
 * updates a session-only distribution rather than labelling a person.
 */
export const hourly = [1, 2, 4, 8, 12, 18, 24, 30, 40, 50, 70, 95, 130, 180, 250]
export const prior = hourly.map(() => 1 / hourly.length)
export function preference(belief = prior) {
  let cumulative = 0
  for (let i = 0; i < hourly.length; i++) {
    cumulative += belief[i]
    if (cumulative >= 0.5 - 1e-10) return hourly[i]
  }
  return hourly.at(-1)!
}
function likelihood(value: number, offer: number) {
  return 0.03 + 0.94 / (1 + Math.exp(-3 * Math.log(value / offer)))
}
const entropy = (p: number) => -p * Math.log2(p) - (1 - p) * Math.log2(1 - p)
/** Ask the tradeoff with the greatest expected reduction in posterior entropy. */
export function question(belief = prior) {
  let highest = -Infinity,
    ask = 30
  for (const offer of hourly) {
    let time = 0,
      noise = 0
    for (let i = 0; i < belief.length; i++) {
      const p = likelihood(hourly[i], offer)
      time += p * belief[i]
      noise += entropy(p) * belief[i]
    }
    const gain = entropy(time) - noise
    if (gain > highest) {
      highest = gain
      ask = offer
    }
  }
  return ask
}
export function learn(belief: number[] = prior, keepTime: boolean) {
  const offer = question(belief)
  const posterior = belief.map((weight, i) => {
    const p = likelihood(hourly[i], offer)
    return weight * (keepTime ? p : 1 - p)
  })
  const total = posterior.reduce((a, b) => a + b)
  return posterior.map((p) => p / total)
}
