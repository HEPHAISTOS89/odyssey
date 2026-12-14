/** Rendering budgets. Shadow and atlas sizes are fixed when a view is built; the rest adapts live. */
export interface Tier {
  name: 'high' | 'medium' | 'low'
  /** Internal resolution relative to the canvas pixels. */
  scale: number
  samples: number
  bloom: number
  shadow: number
  atlas: number
  /** Share of scattered trees kept. */
  trees: number
  /** Camera-fitted cascades for close views (single view only). */
  cascades: boolean
}
export const tiers: Tier[] = [
  { name: 'high', scale: 1, samples: 4, bloom: 6, shadow: 2048, atlas: 4096, trees: 1, cascades: true },
  { name: 'medium', scale: 0.86, samples: 4, bloom: 5, shadow: 2048, atlas: 4096, trees: 0.8, cascades: true },
  { name: 'low', scale: 0.7, samples: 2, bloom: 4, shadow: 1024, atlas: 2048, trees: 0.6, cascades: false },
]

/** Steps the tier down when frames arrive late and back up after a long healthy stretch.
 * Intervals are what the page loop measured; the loop itself caps a compact view at ~30 Hz. */
export class Governor {
  index: number
  private budget: number
  private samples: number[] = []
  private calm = 0
  private warm = 0
  constructor(compact: boolean, forced?: string | null) {
    const pick = tiers.findIndex((t) => t.name === forced)
    this.index = pick >= 0 ? pick : compact ? 1 : 0
    this.fixed = pick >= 0
    this.budget = compact ? 1 / 30 : 1 / 55
  }
  private fixed: boolean
  get tier() {
    return tiers[this.index]
  }
  /** Returns true when the tier changed. */
  sample(delta: number) {
    if (this.fixed || delta <= 0 || delta > 0.5) return false
    if (this.warm++ < 45) return false
    this.samples.push(delta)
    if (this.samples.length < 50) return false
    const sorted = this.samples.slice().sort((a, b) => a - b)
    this.samples.length = 0
    const typical = sorted[Math.floor(sorted.length * 0.6)]
    if (typical > this.budget * 1.12 && this.index < tiers.length - 1) {
      this.index++
      this.calm = 0
      this.warm = 0
      return true
    }
    this.calm = typical < this.budget * 0.8 ? this.calm + 1 : 0
    if (this.calm > 12 && this.index > 0) {
      this.index--
      this.calm = 0
      this.warm = 0
      return true
    }
    return false
  }
}
