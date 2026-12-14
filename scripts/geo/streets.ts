import { classifyRings } from '@mapbox/vector-tile'
import type { Geo, XY } from '../../src/model/offers'
import { mapLimit } from './fetch'
import { bounds, local, lonlat, tileLonLat, tilesCovering, type LonLat, type TileId } from './frame'
import { round6 } from './pois'
import { fill, imageFrame, type Frame } from './raster'
import { vectorTile } from './sources'
import { str, num } from './vector'

/** Street-file generator for a new centre, in the format of the committed `{city}.json` (src/model/offers.ts Geo):
 * streets noded and simplified (largest component), building footprints with render heights under a budget,
 * water and vegetation as unioned, clipped exterior rings. All within ±HALF metres of the centre. */
export const HALF = 2700
export const BUDGET = 6000
const STREETS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'])
const VEGETATION_USE = new Set(['cemetery', 'pitch', 'playground'])
const SNAP = 1
const SIMPLIFY = 1
const FOOTPRINT_TOLERANCE = 1
const AREA_TOLERANCE = 2.5

type P = [number, number]
type Ring = P[]

interface Tiled {
  t: TileId
  core: { x0: number; x1: number; z0: number; z1: number }
  lines: { level: number; parts: P[][] }[]
  buildings: { ring: Ring; h: number }[]
  water: Ring[][]
  vegetation: Ring[][]
}

async function load(snapshot: string, center: LonLat): Promise<Tiled[]> {
  const tiles = tilesCovering(bounds(center, 2 * HALF), 14)
  const decoded = await mapLimit(tiles, 4, (t) => vectorTile(snapshot, t))
  return tiles.map((t, k) => {
    const vt = decoded[k]
    const [x0, z0] = local(center, tileLonLat(t.x, t.y, 14)),
      [x1, z1] = local(center, tileLonLat(t.x + 1, t.y + 1, 14))
    const out: Tiled = {
      t,
      core: { x0: Math.max(x0, -HALF), x1: Math.min(x1, HALF), z0: Math.max(z0, -HALF), z1: Math.min(z1, HALF) },
      lines: [],
      buildings: [],
      water: [],
      vegetation: [],
    }
    if (!vt) return out
    const at = (extent: number) => (p: { x: number; y: number }): P =>
      local(center, tileLonLat(t.x + p.x / extent, t.y + p.y / extent, 14))
    const road = vt.layers.transportation
    for (let i = 0; road && i < road.length; i++) {
      const f = road.feature(i),
        p = f.properties
      if (f.type !== 2 || !STREETS.has(str(p, 'class')) || str(p, 'brunnel') === 'tunnel') continue
      out.lines.push({ level: str(p, 'brunnel') === 'bridge' ? 1 : 0, parts: f.loadGeometry().map((l) => l.map(at(road.extent))) })
    }
    const building = vt.layers.building
    for (let i = 0; building && i < building.length; i++) {
      const f = building.feature(i)
      if (f.type !== 3 || f.properties.hide_3d === true) continue
      for (const poly of classifyRings(f.loadGeometry())) {
        const ring = poly[0]
        let cx = 0,
          cy = 0
        for (const q of ring) (cx += q.x), (cy += q.y)
        cx /= ring.length
        cy /= ring.length
        // A footprint near a tile edge is repeated in the neighbour's buffer: keep it in the tile owning its centroid.
        if (cx < 0 || cy < 0 || cx >= building.extent || cy >= building.extent) continue
        out.buildings.push({ ring: ring.map(at(building.extent)), h: Math.max(0, Math.round(num(f.properties, 'render_height'))) })
      }
    }
    for (const [name, list, keep] of [
      ['water', out.water, (c: string) => c !== 'swimming_pool'],
      ['landcover', out.vegetation, (c: string) => ['grass', 'wood', 'wetland', 'farmland'].includes(c)],
      ['landuse', out.vegetation, (c: string) => VEGETATION_USE.has(c)],
    ] as const) {
      const layer = vt.layers[name]
      for (let i = 0; layer && i < layer.length; i++) {
        const f = layer.feature(i)
        if (f.type !== 3 || !keep(str(f.properties, 'class'))) continue
        list.push(f.loadGeometry().map((r) => r.map(at(layer.extent))))
      }
    }
    return out
  })
}

/** Liang–Barsky clip of a polyline to an axis-aligned box; returns the inside pieces. */
export function clipLine(line: P[], x0: number, x1: number, z0: number, z1: number): P[][] {
  const out: P[][] = []
  let cur: P[] = []
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, az] = line[k],
      [bx, bz] = line[k + 1]
    const dx = bx - ax,
      dz = bz - az
    let t0 = 0,
      t1 = 1,
      ok = true
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dz, az - z0],
      [dz, z1 - az],
    ]) {
      if (p === 0) {
        if (q < 0) ok = false
      } else {
        const r = q / p
        if (p < 0) t0 = Math.max(t0, r)
        else t1 = Math.min(t1, r)
      }
    }
    if (!ok || t0 > t1) {
      if (cur.length > 1) out.push(cur)
      cur = []
      continue
    }
    const a: P = [ax + t0 * dx, az + t0 * dz],
      b: P = [ax + t1 * dx, az + t1 * dz]
    if (!cur.length) cur.push(a)
    cur.push(b)
    if (t1 < 1) {
      if (cur.length > 1) out.push(cur)
      cur = []
    }
  }
  if (cur.length > 1) out.push(cur)
  return out
}

/** Douglas–Peucker with fixed ends. */
export function simplify(points: P[], tol: number): P[] {
  if (points.length <= 2) return points.slice()
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, az] = points[a],
      [bx, bz] = points[b]
    const dx = bx - ax,
      dz = bz - az,
      len = Math.hypot(dx, dz)
    let worst = -1,
      far = tol
    for (let i = a + 1; i < b; i++) {
      const [px, pz] = points[i]
      const d = len > 0 ? Math.abs(dx * (az - pz) - dz * (ax - px)) / len : Math.hypot(px - ax, pz - az)
      if (d > far) (far = d), (worst = i)
    }
    if (worst > 0) {
      keep[worst] = 1
      stack.push([a, worst], [worst, b])
    }
  }
  return points.filter((_, i) => keep[i])
}

/** Douglas–Peucker on a closed ring (first = last), split at the vertex farthest from the first. */
export function simplifyRing(ring: P[], tol: number): P[] {
  const open = ring.slice(0, -1)
  if (open.length < 4) return ring.slice()
  let far = 0,
    best = 0
  for (let i = 1; i < open.length; i++) {
    const d = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1])
    if (d > best) (best = d), (far = i)
  }
  const a = simplify(open.slice(0, far + 1), tol),
    b = simplify([...open.slice(far), open[0]], tol)
  return [...a, ...b.slice(1)]
}

/** Street graph: snap vertices within SNAP metres, node T-junctions and same-level crossings geometrically,
 * keep the largest connected component, emit one simplified polyline per edge chain between junctions. */
function network(tiles: Tiled[]) {
  const nodes: P[] = []
  const grid = new Map<string, number[]>()
  const node = (p: P) => {
    const gx = Math.floor(p[0] / SNAP),
      gz = Math.floor(p[1] / SNAP)
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const i of grid.get(gx + a + ':' + (gz + b)) ?? [])
          if (Math.hypot(nodes[i][0] - p[0], nodes[i][1] - p[1]) <= SNAP) return i
    nodes.push(p)
    const key = gx + ':' + gz
    const list = grid.get(key)
    if (list) list.push(nodes.length - 1)
    else grid.set(key, [nodes.length - 1])
    return nodes.length - 1
  }
  // Segments as node pairs with a level; duplicates (tile seams) collapse.
  const segs: { a: number; b: number; level: number }[] = []
  const seen = new Set<string>()
  const addSeg = (a: number, b: number, level: number) => {
    if (a === b) return
    const key = Math.min(a, b) + ':' + Math.max(a, b)
    if (seen.has(key)) return
    seen.add(key)
    segs.push({ a, b, level })
  }
  for (const tile of tiles)
    for (const { level, parts } of tile.lines)
      for (const part of parts)
        for (const piece of clipLine(part, tile.core.x0, tile.core.x1, tile.core.z0, tile.core.z1)) {
          let prev = node(piece[0])
          for (let k = 1; k < piece.length; k++) {
            const next = node(piece[k])
            addSeg(prev, next, level)
            prev = next
          }
        }

  // Split segments at nodes lying on them (T-junctions) and at proper same-level crossings.
  const CELL = 64
  const cells = new Map<string, number[]>()
  const cellKeys = (s: { a: number; b: number }) => {
    const [ax, az] = nodes[s.a],
      [bx, bz] = nodes[s.b]
    const keys: string[] = []
    for (let gx = Math.floor((Math.min(ax, bx) - SNAP) / CELL); gx <= Math.floor((Math.max(ax, bx) + SNAP) / CELL); gx++)
      for (let gz = Math.floor((Math.min(az, bz) - SNAP) / CELL); gz <= Math.floor((Math.max(az, bz) + SNAP) / CELL); gz++)
        keys.push(gx + ':' + gz)
    return keys
  }
  segs.forEach((s, i) => {
    for (const key of cellKeys(s)) {
      const list = cells.get(key)
      if (list) list.push(i)
      else cells.set(key, [i])
    }
  })
  const cuts: number[][] = segs.map(() => [])
  segs.forEach((s, i) => {
    const [ax, az] = nodes[s.a],
      [bx, bz] = nodes[s.b]
    const dx = bx - ax,
      dz = bz - az,
      len2 = dx * dx + dz * dz
    const others = new Set<number>()
    for (const key of cellKeys(s)) for (const j of cells.get(key) ?? []) if (j > i) others.add(j)
    for (const j of [...others].sort((p, q) => p - q)) {
      const o = segs[j]
      if (o.level !== s.level || o.a === s.a || o.a === s.b || o.b === s.a || o.b === s.b) continue
      const [cx, cz] = nodes[o.a],
        [ex, ez] = nodes[o.b]
      const fx = ex - cx,
        fz = ez - cz
      const den = dx * fz - dz * fx
      if (Math.abs(den) > 1e-9) {
        const t = ((cx - ax) * fz - (cz - az) * fx) / den,
          u = ((cx - ax) * dz - (cz - az) * dx) / den
        const eps = SNAP / Math.sqrt(len2),
          epsO = SNAP / Math.hypot(fx, fz)
        if (t > -eps && t < 1 + eps && u > -epsO && u < 1 + epsO) {
          const k = node([ax + Math.max(0, Math.min(1, t)) * dx, az + Math.max(0, Math.min(1, t)) * dz])
          cuts[i].push(k)
          cuts[j].push(k)
        }
      }
    }
  })
  const edges = new Map<number, Set<number>>()
  const link = (a: number, b: number) => {
    if (a === b) return
    if (!edges.has(a)) edges.set(a, new Set())
    if (!edges.has(b)) edges.set(b, new Set())
    edges.get(a)!.add(b)
    edges.get(b)!.add(a)
  }
  segs.forEach((s, i) => {
    const [ax, az] = nodes[s.a]
    const chain = [...new Set([s.a, ...cuts[i], s.b])].sort(
      (p, q) => Math.hypot(nodes[p][0] - ax, nodes[p][1] - az) - Math.hypot(nodes[q][0] - ax, nodes[q][1] - az),
    )
    for (let k = 0; k + 1 < chain.length; k++) link(chain[k], chain[k + 1])
  })

  // Largest component.
  const comp = new Map<number, number>()
  let best = -1,
    bestSize = 0
  for (const start of [...edges.keys()].sort((p, q) => p - q)) {
    if (comp.has(start)) continue
    const stack = [start]
    comp.set(start, start)
    let size = 0
    while (stack.length) {
      const v = stack.pop()!
      size++
      for (const w of edges.get(v)!) if (!comp.has(w)) comp.set(w, start), stack.push(w)
    }
    if (size > bestSize) (bestSize = size), (best = start)
  }
  // Chains between junctions (degree ≠ 2).
  const done = new Set<string>()
  const roads: P[][] = []
  const ids = [...edges.keys()].filter((v) => comp.get(v) === best).sort((p, q) => p - q)
  const walk = (from: number, to: number) => {
    const chain = [from, to]
    let prev = from,
      cur = to
    done.add(Math.min(from, to) + ':' + Math.max(from, to))
    while (edges.get(cur)!.size === 2 && cur !== from) {
      const next = [...edges.get(cur)!].find((w) => w !== prev)!
      const key = Math.min(cur, next) + ':' + Math.max(cur, next)
      if (done.has(key)) break
      done.add(key)
      chain.push(next)
      prev = cur
      cur = next
    }
    roads.push(simplify(chain.map((i) => nodes[i]), SIMPLIFY))
  }
  for (const v of ids)
    if (edges.get(v)!.size !== 2)
      for (const w of [...edges.get(v)!].sort((p, q) => p - q)) if (!done.has(Math.min(v, w) + ':' + Math.max(v, w))) walk(v, w)
  for (const v of ids) for (const w of [...edges.get(v)!].sort((p, q) => p - q)) if (!done.has(Math.min(v, w) + ':' + Math.max(v, w))) walk(v, w)
  return { roads, nodes: bestSize, segments: segs.length }
}

/** Union polygons on a 1 m raster of the square and trace exterior boundaries (crack following, right turns
 * at saddles keep 4-connected regions apart), then simplify. Holes are dropped, as in the committed files. */
export function unionRings(polygons: Ring[][], frame: Frame, minArea: number, tol: number): Ring[] {
  const W = frame.width,
    H = frame.height
  const inside = new Uint8Array(W * H)
  for (const rings of polygons) fill(frame, rings, (i) => (inside[i] = 1))
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && inside[j * W + i] === 1
  const out = new Map<number, number[]>()
  const V = W + 1
  const edge = (a: number, b: number) => {
    const list = out.get(a)
    if (list) list.push(b)
    else out.set(a, [b])
  }
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      if (!inside[j * W + i]) continue
      if (!at(i, j - 1)) edge(j * V + i, j * V + i + 1)
      if (!at(i + 1, j)) edge(j * V + i + 1, (j + 1) * V + i + 1)
      if (!at(i, j + 1)) edge((j + 1) * V + i + 1, (j + 1) * V + i)
      if (!at(i - 1, j)) edge((j + 1) * V + i, j * V + i)
    }
  const rings: Ring[] = []
  for (const start of [...out.keys()].sort((p, q) => p - q)) {
    while (out.get(start)?.length) {
      const ring: number[] = [start]
      let prev = start,
        cur = out.get(start)!.shift()!
      while (cur !== start) {
        ring.push(cur)
        const options = out.get(cur)!
        let pick = 0
        if (options.length > 1) {
          const [dx, dy] = [(cur % V) - (prev % V), Math.floor(cur / V) - Math.floor(prev / V)]
          const right = (cur % V) - dy + (Math.floor(cur / V) + dx) * V
          pick = Math.max(0, options.indexOf(right))
        }
        prev = cur
        cur = options.splice(pick, 1)[0]
      }
      const pts: P[] = ring.map((v) => [v % V, Math.floor(v / V)])
      let area = 0
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k],
          q = pts[(k + 1) % pts.length]
        area += p[0] * q[1] - q[0] * p[1]
      }
      area = (area / 2) * frame.px * frame.px
      if (area < minArea) continue
      const closed = simplifyRing([...pts, pts[0]], tol / frame.px)
      if (closed.length >= 4) rings.push(closed.map(([i, j]) => [frame.x0 + i * frame.px, frame.z0 + j * frame.px]))
    }
  }
  return rings
}

export async function streets(snapshot: string, center: LonLat) {
  const tiles = await load(snapshot, center)
  const net = network(tiles)
  const ll = (p: P): XY => {
    const [lon, lat] = lonlat(center, p[0], p[1])
    return [round6(lon), round6(lat)]
  }
  const dedupe = (r: XY[]) => r.filter((p, i) => i === 0 || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1])
  const roads = net.roads.map((r) => dedupe(r.map(ll))).filter((r) => r.length >= 2)

  const candidates: { ring: Ring; h: number; score: number; cx: number; cz: number }[] = []
  for (const tile of tiles)
    for (const b of tile.buildings) {
      let area = 0,
        cx = 0,
        cz = 0
      const r = b.ring
      for (let k = 0; k < r.length; k++) {
        const p = r[k],
          q = r[(k + 1) % r.length]
        area += p[0] * q[1] - q[0] * p[1]
        cx += p[0]
        cz += p[1]
      }
      area = Math.abs(area / 2)
      cx /= r.length
      cz /= r.length
      const d = Math.max(Math.abs(cx), Math.abs(cz))
      if (d > HALF || area < 20) continue
      // Prominence (footprint × height) decaying with distance from the centre: matches 93 % of the
      // committed Seattle selection.
      candidates.push({ ring: r, h: b.h, score: area * Math.max(b.h, 3) * Math.exp(-d / 800), cx, cz })
    }
  candidates.sort((a, b) => b.score - a.score || a.cx - b.cx || a.cz - b.cz)
  const buildings: Geo['buildings'] = []
  for (const c of candidates.slice(0, BUDGET)) {
    const p = dedupe(simplifyRing([...c.ring, c.ring[0]], FOOTPRINT_TOLERANCE).map(ll))
    if (p.length >= 4) buildings.push({ p, h: c.h })
  }

  const frame = imageFrame(2 * HALF, 2 * HALF)
  const water = unionRings(tiles.flatMap((t) => t.water), frame, 200, AREA_TOLERANCE).map((r) => dedupe(r.map(ll)))
  const parks = unionRings(tiles.flatMap((t) => t.vegetation), frame, 200, AREA_TOLERANCE).map((r) => dedupe(r.map(ll)))
  const geo: Geo = { roads, buildings, water, parks }
  const stats = {
    roads: roads.length,
    roadPoints: roads.reduce((s, r) => s + r.length, 0),
    networkNodes: net.nodes,
    segments: net.segments,
    buildings: buildings.length,
    candidates: candidates.length,
    water: water.length,
    parks: parks.length,
  }
  return { geo, stats }
}
