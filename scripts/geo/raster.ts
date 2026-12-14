/** Software rasteriser for the local frame. A Frame is a W×H pixel raster whose pixel (i, j) covers
 * x ∈ [x0 + i·px, x0 + (i+1)·px), z ∈ [z0 + j·px, z0 + (j+1)·px): row 0 north, column 0 west. */
export interface Frame {
  width: number
  height: number
  x0: number
  z0: number
  px: number
}
type Ring = [number, number][]

/** Image covering a centred square of side `span` (pixel-area convention, as a texture is sampled). */
export const imageFrame = (span: number, size: number): Frame => ({
  width: size,
  height: size,
  x0: -span / 2,
  z0: -span / 2,
  px: span / size,
})

/** Cells centred on the vertices of an n×n contract grid (vertex convention, edges inclusive). */
export function vertexFrame(n: number, span: number, sub = 1): Frame {
  const cell = span / (n - 1)
  return { width: n * sub, height: n * sub, x0: -span / 2 - cell / 2, z0: -span / 2 - cell / 2, px: cell / sub }
}

export const scaled = (f: Frame, sub: number): Frame => ({
  ...f,
  width: f.width * sub,
  height: f.height * sub,
  px: f.px / sub,
})

/** Even-odd scanline fill of all rings (outer rings and holes together); calls `put(index)` per covered pixel centre. */
export function fill(f: Frame, rings: Ring[], put: (index: number) => void) {
  let zmin = Infinity,
    zmax = -Infinity
  for (const ring of rings)
    for (const p of ring) {
      zmin = Math.min(zmin, p[1])
      zmax = Math.max(zmax, p[1])
    }
  const j0 = Math.max(0, Math.ceil((zmin - f.z0) / f.px - 0.5)),
    j1 = Math.min(f.height - 1, Math.floor((zmax - f.z0) / f.px - 0.5))
  if (j1 < j0) return
  const rows: number[][] = Array.from({ length: j1 - j0 + 1 }, () => [])
  for (const ring of rings) {
    const m = ring.length
    for (let k = 0; k < m; k++) {
      const a = ring[k],
        b = ring[(k + 1) % m]
      if (a[1] === b[1]) continue
      const lo = a[1] < b[1] ? a : b,
        hi = a[1] < b[1] ? b : a
      const ja = Math.max(j0, Math.ceil((lo[1] - f.z0) / f.px - 0.5)),
        jb = Math.min(j1, Math.ceil((hi[1] - f.z0) / f.px - 0.5) - 1)
      for (let j = ja; j <= jb; j++) {
        const zc = f.z0 + (j + 0.5) * f.px
        rows[j - j0].push(lo[0] + ((zc - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]))
      }
    }
  }
  for (let r = 0; r < rows.length; r++) {
    const xs = rows[r].sort((p, q) => p - q),
      j = r + j0
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const ia = Math.max(0, Math.ceil((xs[k] - f.x0) / f.px - 0.5)),
        ib = Math.min(f.width - 1, Math.ceil((xs[k + 1] - f.x0) / f.px - 0.5) - 1)
      for (let i = ia; i <= ib; i++) put(j * f.width + i)
    }
  }
}

/** Anti-aliased stroke of a polyline of `width` metres; `put(index, coverage 0..1)` keeps the max per call site. */
export function stroke(f: Frame, line: Ring, width: number, put: (index: number, coverage: number) => void) {
  const half = width / 2,
    reach = half + f.px
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, az] = line[k],
      [bx, bz] = line[k + 1]
    const dx = bx - ax,
      dz = bz - az,
      len2 = dx * dx + dz * dz
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - f.x0) / f.px)),
      i1 = Math.min(f.width - 1, Math.floor((Math.max(ax, bx) + reach - f.x0) / f.px))
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach - f.z0) / f.px)),
      j1 = Math.min(f.height - 1, Math.floor((Math.max(az, bz) + reach - f.z0) / f.px))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = f.x0 + (i + 0.5) * f.px,
          z = f.z0 + (j + 0.5) * f.px
        const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2)) : 0
        const d = Math.hypot(x - ax - t * dx, z - az - t * dz)
        const c = Math.min(1, Math.max(0, (half + f.px / 2 - d) / f.px))
        if (c > 0) put(j * f.width + i, c)
      }
  }
}

/** Average sub×sub blocks of a supersampled 0/1 raster into 0..1 coverage. */
export function downsample(src: Uint8Array, f: Frame, sub: number) {
  const w = f.width / sub,
    h = f.height / sub,
    out = new Float32Array(w * h)
  for (let j = 0; j < f.height; j++)
    for (let i = 0; i < f.width; i++) if (src[j * f.width + i]) out[((j / sub) | 0) * w + ((i / sub) | 0)]++
  for (let k = 0; k < out.length; k++) out[k] /= sub * sub
  return out
}
