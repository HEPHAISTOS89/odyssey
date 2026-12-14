import { encodeRGB } from './png'
import { hillshade } from './terrain'

/** Diagnostic picture of a height grid: hypsometric tint × hillshade, water (mask ≥ 0.5) in blue, north up.
 * Used to catch flipped, shifted or mis-scaled grids by eye. */
export function previewGrid(h: Float32Array, n: number, span: number, water?: Float32Array, scale = 2) {
  const s = hillshade(h, n, n, span / (n - 1), 315, 45, 2)
  let lo = Infinity,
    hi = -Infinity
  for (const v of h) (lo = Math.min(lo, v)), (hi = Math.max(hi, v))
  const W = n * scale,
    rgb = new Uint8Array(W * W * 3)
  const ramp: [number, number[]][] = [
    [0, [70, 120, 60]],
    [0.25, [150, 170, 90]],
    [0.5, [190, 160, 110]],
    [0.75, [150, 110, 80]],
    [1, [245, 245, 245]],
  ]
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const i = ((y / scale) | 0) * n + ((x / scale) | 0)
      const t = (h[i] - lo) / Math.max(1e-6, hi - lo)
      let k = 0
      while (k < ramp.length - 2 && t > ramp[k + 1][0]) k++
      const f = (t - ramp[k][0]) / (ramp[k + 1][0] - ramp[k][0])
      let c = [0, 1, 2].map((q) => ramp[k][1][q] + (ramp[k + 1][1][q] - ramp[k][1][q]) * f)
      if (water && water[i] >= 0.5) c = [40, 80, 140]
      const l = 0.35 + 0.75 * s[i]
      for (let q = 0; q < 3; q++) rgb[(y * W + x) * 3 + q] = Math.max(0, Math.min(255, Math.round(c[q] * l)))
    }
  return encodeRGB(W, W, rgb)
}
