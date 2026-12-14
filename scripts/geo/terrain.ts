import { mapLimit } from './fetch'
import { bounds, lonlat, pixelMetres, tileXY, tilesCovering, type LonLat } from './frame'
import { fill, vertexFrame, type Frame } from './raster'
import { terrariumTile } from './sources'
import { str, type Feature } from './vector'

/** Terrarium pixels below VOID are no-data artefacts (observed: −22538 m in Elliott Bay, −18081 m in the
 * Hudson at Tarrytown). Land below LAND_FLOOR is an artefact in every region this pipeline serves. */
export const VOID = -500
export const TIDAL_REACH = 3
export const SEA_REACH = 3
export const LAND_FLOOR = -50
/** Water classes in the fine raster. SEA is pinned to 0 m; CHANNEL follows the local surface; LAKE is flat. */
export const SEA = 1,
  CHANNEL = 2,
  LAKE = 3

/** Terrarium tiles stitched into one elevation raster at a single zoom. Pixels are cell-centred. */
export class Mosaic {
  constructor(
    readonly z: number,
    readonly x0: number,
    readonly y0: number,
    readonly width: number,
    readonly height: number,
    readonly data: Float32Array,
  ) {}

  static async load(center: LonLat, span: number, z: number, margin = 0) {
    const tiles = tilesCovering(bounds(center, span, margin), z)
    const x0 = Math.min(...tiles.map((t) => t.x)),
      y0 = Math.min(...tiles.map((t) => t.y))
    const cols = Math.max(...tiles.map((t) => t.x)) - x0 + 1,
      rows = Math.max(...tiles.map((t) => t.y)) - y0 + 1
    const width = cols * 256,
      data = new Float32Array(width * rows * 256)
    const decoded = await mapLimit(tiles, 6, terrariumTile)
    tiles.forEach((t, k) => {
      const tile = decoded[k],
        ox = (t.x - x0) * 256,
        oy = (t.y - y0) * 256
      for (let j = 0; j < 256; j++) data.set(tile.subarray(j * 256, j * 256 + 256), (oy + j) * width + ox)
    })
    const m = new Mosaic(z, x0, y0, width, rows * 256, data)
    m.voids = inpaint(data, width, rows * 256, (v) => v < VOID)
    return m
  }
  voids = 0

  /** Bilinear elevation at a lon/lat; clamps to the mosaic edge. */
  sample(lon: number, lat: number) {
    const [tx, ty] = tileXY(lon, lat, this.z)
    const u = Math.min(this.width - 1, Math.max(0, (tx - this.x0) * 256 - 0.5)),
      v = Math.min(this.height - 1, Math.max(0, (ty - this.y0) * 256 - 0.5))
    const i = Math.min(this.width - 2, Math.floor(u)),
      j = Math.min(this.height - 2, Math.floor(v))
    const f = u - i,
      g = v - j,
      w = this.width,
      d = this.data
    return (
      d[j * w + i] * (1 - f) * (1 - g) +
      d[j * w + i + 1] * f * (1 - g) +
      d[(j + 1) * w + i] * (1 - f) * g +
      d[(j + 1) * w + i + 1] * f * g
    )
  }
}

/** Replace pixels matching `bad` by the mean of their valid 8-neighbours, growing inwards. Returns the count. */
export function inpaint(data: Float32Array, w: number, h: number, bad: (v: number, i: number) => boolean) {
  let front: number[] = []
  const invalid = new Uint8Array(w * h)
  for (let i = 0; i < data.length; i++) if (bad(data[i], i)) (invalid[i] = 1), front.push(i)
  const total = front.length
  while (front.length) {
    const next: number[] = [],
      fixed: [number, number][] = []
    for (const i of front) {
      const x = i % w,
        y = (i / w) | 0
      let sum = 0,
        count = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx,
            yy = y + dy
          if ((dx || dy) && xx >= 0 && yy >= 0 && xx < w && yy < h && !invalid[yy * w + xx]) {
            sum += data[yy * w + xx]
            count++
          }
        }
      if (count) fixed.push([i, sum / count])
      else next.push(i)
    }
    if (!fixed.length) break
    for (const [i, v] of fixed) (data[i] = v), (invalid[i] = 0)
    front = next
  }
  return total
}

/** Highest Terrarium zoom whose pixel is at least 0.6 × the fine sample spacing, capped at 14: the US source
 * (3DEP 1/3″, about 10 m) is fully resolved by z14 and z15 only upsamples it. */
export function chooseZoom(lat: number, finePx: number) {
  for (let z = 14; z > 1; z--) if (pixelMetres(lat, z) >= 0.6 * finePx) return z
  return 1
}

export function waterClass(f: Feature) {
  if (f.layer !== 'water' || f.type !== 3 || f.props.intermittent === 1 || str(f.props, 'brunnel') === 'tunnel')
    return 0
  const c = str(f.props, 'class')
  if (c === 'ocean') return SEA
  if (c === 'river' || c === 'dock' || c === 'canal') return CHANNEL
  if (c === 'swimming_pool') return 0
  return LAKE
}

export interface Relief {
  /** Fine raster: k×k samples per contract-grid cell, centred on the grid vertices. */
  frame: Frame
  k: number
  zoom: number
  heights: Float32Array
  water: Uint8Array
  /** Water surface per fine pixel (0 where tidal), meaningful where `water` > 0. */
  level: Float32Array
  /** n×n contract grid and its water fraction. */
  grid: Float32Array
  coverage: Float32Array
  voids: number
  bodies: { kind: 'sea' | 'lake' | 'channel'; pixels: number; level: number }[]
}

/** Terrain for an n×n grid of side `span`: sampled bilinearly from Terrarium on a fine raster, artefacts
 * inpainted, every water body set to its surface (sea 0 m, lakes one robust level, channels the local
 * median of their own surface, tidal where connected to the sea), then box-filtered per grid cell with
 * land and water averaged separately so shorelines stay crisp and water stays flat. */
export async function relief(center: LonLat, n: number, span: number, k: number, water: Feature[]): Promise<Relief> {
  const frame = vertexFrame(n, span, k)
  const zoom = chooseZoom(center[1], frame.px)
  const mosaic = await Mosaic.load(center, span, zoom, span / (n - 1))
  const W = frame.width,
    H = frame.height,
    heights = new Float32Array(W * H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const [lon, lat] = lonlat(center, frame.x0 + (i + 0.5) * frame.px, frame.z0 + (j + 0.5) * frame.px)
      heights[j * W + i] = mosaic.sample(lon, lat)
    }
  const cls = new Uint8Array(W * H)
  for (const order of [LAKE, CHANNEL, SEA])
    for (const f of water) if (waterClass(f) === order) fill(frame, f.parts, (i) => (cls[i] = order))
  const voids = mosaic.voids + inpaint(heights, W, H, (v, i) => !cls[i] && v < LAND_FLOOR)

  const bodies: Relief['bodies'] = []
  const level = new Float32Array(W * H)
  const whole = label(cls, W, H, (c) => c > 0)
  const tidal = new Uint8Array(whole.count + 1)
  for (let i = 0; i < cls.length; i++) if (cls[i] === SEA) tidal[whole.id[i]] = 1
  // Water joined to the sea is tidal below TIDAL_REACH: the hydro-flattened Hudson sits at +1…2 m in 3DEP
  // (and parts of it are mapped as a lake) although it is tidal to Troy; Lake Union (5.2 m) stays a lake.
  const settle = (comp: number, v: number) => (tidal[comp] && v < TIDAL_REACH ? 0 : v)

  const lakes = label(cls, W, H, (c) => c === LAKE)
  const members: number[][] = Array.from({ length: lakes.count + 1 }, () => [])
  for (let i = 0; i < cls.length; i++) if (lakes.id[i]) members[lakes.id[i]].push(i)
  for (let c = 1; c <= lakes.count; c++) {
    const px = members[c]
    const shore = px.filter((i) => {
      const x = i % W
      return (x > 0 && !cls[i - 1]) || (x < W - 1 && !cls[i + 1]) || (i >= W && !cls[i - W]) || (i + W < cls.length && !cls[i + W])
    })
    const v = settle(whole.id[px[0]], lakeLevel(px.map((i) => heights[i]), shore.map((i) => heights[i])))
    for (const i of px) level[i] = v
    bodies.push({ kind: 'lake', pixels: px.length, level: v })
  }

  const B = 16,
    blocks = new Map<number, number[]>()
  const blockKey = (i: number) => whole.id[i] * 1e6 + (((i / W / B) | 0) * 1000 + (((i % W) / B) | 0))
  for (let i = 0; i < cls.length; i++)
    if (cls[i] === CHANNEL) {
      const key = blockKey(i)
      let list = blocks.get(key)
      if (!list) blocks.set(key, (list = []))
      list.push(heights[i])
    }
  const blockLevel = new Map<number, number>()
  let channelPixels = 0
  for (const [key, list] of blocks) blockLevel.set(key, settle(Math.floor(key / 1e6), median(list)))
  for (let i = 0; i < cls.length; i++)
    if (cls[i] === CHANNEL) {
      level[i] = blockLevel.get(blockKey(i))!
      channelPixels++
    }
  if (channelPixels) bodies.push({ kind: 'channel', pixels: channelPixels, level: median([...blockLevel.values()]) })
  let seaPixels = 0
  for (let i = 0; i < cls.length; i++) if (cls[i] === SEA) (level[i] = 0), seaPixels++
  if (seaPixels) bodies.push({ kind: 'sea', pixels: seaPixels, level: 0 })

  for (let i = 0; i < cls.length; i++) if (cls[i]) heights[i] = level[i]
  // Bilinear bleed of bathymetry must not cut a trench along the shore.
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const p = j * W + i
      if (cls[p]) continue
      let top = -Infinity
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = i + dx,
            y = j + dy
          if (x >= 0 && y >= 0 && x < W && y < H && cls[y * W + x]) top = Math.max(top, level[y * W + x])
        }
      if (heights[p] < top) heights[p] = top
    }
  // Land within SEA_REACH samples of tidal water is not below the sea: bridge piers, salt ponds and mudflats
  // left out of the OSM water polygons otherwise keep bathymetry (seen: −28.7 m at the Richmond bridge).
  let near = new Uint8Array(W * H)
  for (let i = 0; i < cls.length; i++) if (cls[i] && level[i] === 0) near[i] = 1
  for (let pass = 0; pass < SEA_REACH; pass++) {
    const next = near.slice()
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++)
        if (!near[j * W + i])
          for (let d = 0; d < 4 && !next[j * W + i]; d++) {
            const x = i + [1, -1, 0, 0][d],
              y = j + [0, 0, 1, -1][d]
            if (x >= 0 && y >= 0 && x < W && y < H && near[y * W + x]) next[j * W + i] = 1
          }
    near = next
  }
  for (let p = 0; p < cls.length; p++) if (!cls[p] && near[p] && heights[p] < 0) heights[p] = 0

  const grid = new Float32Array(n * n),
    coverage = new Float32Array(n * n)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let land = 0,
        landN = 0,
        wet = 0,
        wetN = 0
      for (let a = 0; a < k; a++)
        for (let b = 0; b < k; b++) {
          const p = (r * k + a) * W + c * k + b
          if (cls[p]) (wet += heights[p]), wetN++
          else (land += heights[p]), landN++
        }
      coverage[r * n + c] = wetN / (k * k)
      grid[r * n + c] = wetN * 2 >= k * k ? wet / wetN : land / landN
    }
  bodies.sort((a, b) => b.pixels - a.pixels || a.level - b.level)
  return { frame, k, zoom, heights, water: cls, level, grid, coverage, voids, bodies }
}

/** A hydro-flattened lake has one dominant 0.25 m bin; without one (bathymetry), use the shoreline median. */
export function lakeLevel(values: number[], shore: number[]) {
  if (values.length < 8) return median(values)
  const bins = new Map<number, number>()
  for (const v of values) bins.set(Math.round(v * 4), (bins.get(Math.round(v * 4)) ?? 0) + 1)
  let mode = 0,
    best = -1
  for (const [b, count] of [...bins].sort((p, q) => p[0] - q[0])) if (count > best) (best = count), (mode = b)
  const near = values.filter((v) => Math.abs(Math.round(v * 4) - mode) <= 1)
  if (near.length >= 0.3 * values.length) return median(near)
  return median(shore.length ? shore : values)
}

export function median(values: number[]) {
  const s = values.slice().sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** 4-connected component labelling of pixels where `inside(value)`; ids start at 1. */
export function label(values: Uint8Array, w: number, h: number, inside: (v: number) => boolean) {
  const id = new Int32Array(w * h)
  let count = 0
  const stack: number[] = []
  for (let s = 0; s < values.length; s++) {
    if (id[s] || !inside(values[s])) continue
    id[s] = ++count
    stack.push(s)
    while (stack.length) {
      const i = stack.pop()!,
        x = i % w
      const visit = (q: number) => {
        if (!id[q] && inside(values[q])) (id[q] = count), stack.push(q)
      }
      if (x > 0) visit(i - 1)
      if (x < w - 1) visit(i + 1)
      if (i >= w) visit(i - w)
      if (i + w < w * h) visit(i + w)
    }
  }
  return { id, count }
}

/** Quantise to the contract's Uint16 LE grid. min/max are widened to whole centimetres. */
export function encodeGrid(heights: Float32Array) {
  let lo = Infinity,
    hi = -Infinity
  for (const h of heights) {
    lo = Math.min(lo, h)
    hi = Math.max(hi, h)
  }
  const min = Math.floor(lo * 100) / 100
  const max = Math.max(min + 0.01, Math.ceil(hi * 100) / 100)
  const bytes = new Uint8Array(heights.length * 2),
    view = new DataView(bytes.buffer)
  for (let i = 0; i < heights.length; i++)
    view.setUint16(i * 2, Math.round(((heights[i] - min) / (max - min)) * 65535), true)
  return { min, max, bytes }
}

/** Lambertian hillshade (Horn gradients), light from azimuth/altitude in degrees; row 0 north. 0..1. */
export function hillshade(h: Float32Array, w: number, ht: number, px: number, azimuth = 315, altitude = 45, exaggerate = 1) {
  const out = new Float32Array(w * ht)
  const az = (azimuth * Math.PI) / 180,
    al = (altitude * Math.PI) / 180
  const lx = Math.sin(az) * Math.cos(al),
    ly = Math.cos(az) * Math.cos(al),
    lz = Math.sin(al)
  const at = (x: number, y: number) => h[Math.min(ht - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]
  for (let y = 0; y < ht; y++)
    for (let x = 0; x < w; x++) {
      const dzdx =
        (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) /
        (8 * px)
      const dzds =
        (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) /
        (8 * px)
      const nx = -dzdx * exaggerate,
        ny = dzds * exaggerate
      out[y * w + x] = Math.max(0, (nx * lx + ny * ly + lz) / Math.hypot(nx, ny, 1))
    }
  return out
}
