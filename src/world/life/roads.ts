import { rng, type Geo, type XY } from '../../model/offers'
import type { Network } from '../../model/graph'
import type { World } from '../../model/world'
import { drivable, roadHalfWidth, sidewalkWidth } from '../env/ground'

/** Street-level network for traffic and pedestrians. Pure data, no Three.js, so it runs in Node.
 * Built from the routing Network's road polylines: chains through degree-2 nodes become links,
 * junction nodes closer than `clusterGap` merge into one junction, every link gets a class
 * (world pack, else a stroke-length heuristic), lanes per class, stop lines set back from the
 * junction box, lane-to-lane connectors through each junction, two-phase signals at major
 * junctions, stop signs on minor approaches, and a walk graph of sidewalks, corners and crosswalks. */

export const clusterGap = 12
/** Lanes per direction by class: minor, collector, arterial, motorway, path, rail. */
export const lanesByClass = [1, 1, 2, 3, 0, 0]
/** Speed limit (m/s) by class. */
export const limitByClass = [8.9, 11.2, 13.4, 24.6, 0, 0]
export const kerbHeight = 0.15
const crossDepth = 3.2

export interface Link {
  id: number
  a: number
  b: number
  points: XY[]
  cum: number[]
  length: number
  cls: number
  half: number
  lanes: number
  /** Along-distance from each end to the stop line (= where lanes begin/end). */
  setA: number
  setB: number
  /** Motorway carriageways run one way along the source drawing order: 1 a→b, −1 b→a, 0 both. */
  oneway: number
  /** Bit 1: parking on the right of a→b; bit 2: on the right of b→a. */
  parking: number
  /** Lane centre offsets to the right of travel, innermost first: [a→b, b→a]. */
  offsets: [number[], number[]]
  /** Lane path ids, innermost first: [a→b, b→a]. */
  lanes2: [number[], number[]]
  limit: number
  /** Index into Geo.roads of the longest source polyline. */
  geo: number
}
export interface Leg {
  link: number
  /** 1 when the junction is the link's `a` end (travel away from it is a→b), else −1. */
  out: 1 | -1
  /** Heading (atan2(dx, dz)) pointing away from the junction along the link. */
  angle: number
  phase: number
  stop: boolean
  /** Crosswalk path in the walk graph, −1 when this leg has none. */
  cross: number
  /** Painted crosswalk and stop bar. */
  marked: boolean
}
export interface Signal {
  cycle: number
  green: [number, number]
  amber: number
  clear: number
  offset: number
}
export interface Junction {
  id: number
  x: number
  z: number
  legs: Leg[]
  signal: Signal | null
  cls: number
  /** Motorway-only junction: free-flow merge/diverge, no stopping. */
  merge: boolean
  connectors: number[]
  /** Connector conflict lists, filled lazily by `conflicts`. */
  conflict: Map<number, number[]> | null
}
/** A lane (kind 0) or a connector through a junction (kind 1). Vehicles live on paths. */
export interface Path {
  id: number
  kind: 0 | 1
  link: number
  dir: 1 | -1
  lane: number
  offset: number
  length: number
  /** Junction the path ends in (lanes) or crosses (connectors). */
  junction: number
  /** Leg index at `junction` through which a lane arrives; for connectors, the exit leg. */
  leg: number
  from: number
  to: number
  turn: Turn
  pts: Float64Array | null
  cum: Float64Array | null
  next: number[]
  vmax: number
}
export const enum Turn {
  S = 0,
  L = 1,
  R = 2,
}
/** Walk graph: sidewalks (kind 0), crosswalks (kind 1) and path walkways (kind 2), joined at corners. */
export interface Walk {
  id: number
  kind: 0 | 1 | 2
  link: number
  /** Sidewalk: side of the link (1 right of a→b, −1 left). Crosswalk: junction leg index. */
  side: number
  junction: number
  /** Start and end points (x, z), and corner ids at each end. */
  ax: number
  az: number
  bx: number
  bz: number
  ca: number
  cb: number
  /** Sidewalk span along the link centreline. */
  from: number
  to: number
  lateral: number
  length: number
  /** Footpath walkways: further corners they join. */
  extra?: number[]
}
export interface Corner {
  id: number
  junction: number
  x: number
  z: number
  walks: number[]
}
export interface Streets {
  links: Link[]
  junctions: Junction[]
  paths: Path[]
  walks: Walk[]
  corners: Corner[]
  /** Links per 100 m grid cell, for spatial queries. */
  grid: Map<number, number[]>
  /** Local [x, z] bounds of the network. */
  bounds: [number, number, number, number]
}

const key = (p: XY) => Math.round(p[0] * 2) * 100003 + Math.round(p[1] * 2)
export const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a <= -Math.PI) a += Math.PI * 2
  return a
}
export const cellOf = (x: number, z: number) => Math.floor(x / 100) * 1000 + Math.floor(z / 100)

/** Point and unit tangent on a link at along-distance `m` (clamped). */
export function along(l: Link, m: number, out: number[]) {
  const c = l.cum,
    p = l.points
  m = Math.max(0, Math.min(l.length, m))
  let lo = 0,
    hi = c.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (c[mid] <= m) lo = mid
    else hi = mid
  }
  const span = c[hi] - c[lo] || 1
  const f = (m - c[lo]) / span
  const dx = (p[hi][0] - p[lo][0]) / span,
    dz = (p[hi][1] - p[lo][1]) / span
  out[0] = p[lo][0] + (p[hi][0] - p[lo][0]) * f
  out[1] = p[lo][1] + (p[hi][1] - p[lo][1]) * f
  out[2] = dx
  out[3] = dz
  return out
}

const tmp = [0, 0, 0, 0]
/** Position (x, z) and travel direction (dx, dz) of a point `s` metres along a path, with an extra
 * lateral offset (metres to the right of travel). Writes into `out`. */
export function pose(n: Streets, p: Path, s: number, out: number[], lateral = 0) {
  if (p.kind === 0) {
    const l = n.links[p.link]
    const m = p.dir === 1 ? l.setA + s : l.length - l.setB - s
    along(l, m, tmp)
    const dx = tmp[2] * p.dir,
      dz = tmp[3] * p.dir
    const o = p.offset + lateral
    out[0] = tmp[0] - dz * o
    out[1] = tmp[1] + dx * o
    out[2] = dx
    out[3] = dz
    return out
  }
  const pts = p.pts!,
    c = p.cum!
  s = Math.max(0, Math.min(p.length, s))
  let i = 1
  while (i < c.length - 1 && c[i] < s) i++
  const span = c[i] - c[i - 1] || 1
  const f = (s - c[i - 1]) / span
  const ax = pts[i * 2 - 2],
    az = pts[i * 2 - 1],
    bx = pts[i * 2],
    bz = pts[i * 2 + 1]
  const dx = (bx - ax) / span,
    dz = (bz - az) / span
  out[0] = ax + (bx - ax) * f - dz * lateral
  out[1] = az + (bz - az) * f + dx * lateral
  out[2] = dx
  out[3] = dz
  return out
}

/** Signal aspect for a phase at time t (s): 2 green, 1 amber, 0 red. */
export function aspect(s: Signal, phase: number, t: number) {
  const u = (((t + s.offset) % s.cycle) + s.cycle) % s.cycle
  const start = phase === 0 ? 0 : s.green[0] + s.amber + s.clear
  const d = u - start
  if (d >= 0 && d < s.green[phase]) return 2
  if (d >= s.green[phase] && d < s.green[phase] + s.amber) return 1
  return 0
}
/** Seconds of green left for a phase (0 when not green). */
export function greenLeft(s: Signal, phase: number, t: number) {
  const u = (((t + s.offset) % s.cycle) + s.cycle) % s.cycle
  const start = phase === 0 ? 0 : s.green[0] + s.amber + s.clear
  const d = u - start
  return d >= 0 && d < s.green[phase] ? s.green[phase] - d : 0
}

function laneOffsets(cls: number, parkingRight: boolean): number[] {
  if (cls === 0) return [parkingRight ? 0.75 : 1.8]
  if (cls === 1) return [1.45]
  if (cls === 2) return [1.6, 4.6]
  if (cls === 3) return [1.9, 5.0, 8.1]
  return []
}

class Union {
  p: Int32Array
  constructor(n: number) {
    this.p = new Int32Array(n).map((_, i) => i)
  }
  find(i: number): number {
    while (this.p[i] !== i) i = this.p[i] = this.p[this.p[i]]
    return i
  }
  join(a: number, b: number) {
    a = this.find(a)
    b = this.find(b)
    if (a !== b) this.p[Math.max(a, b)] = Math.min(a, b)
  }
}

function cumulative(points: XY[]) {
  const cum = [0]
  for (let i = 1; i < points.length; i++)
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  return cum
}

/** Build the street network. `geo` aligns road classes from the world pack with `net.roads`. */
export function buildStreets(net: Network, geo: Geo | null, world: World | null, seed = 977): Streets {
  // Network.roads keeps only Geo.roads with ≥ 2 points, in order.
  const source: number[] = []
  if (geo) geo.roads.forEach((r, i) => r.length >= 2 && source.push(i))
  const classes = world?.pack.roadClass
  const roadClass = (r: number) => {
    const g = source[r] ?? r
    const c = classes?.[g]
    return c === undefined ? -1 : c
  }

  // 1. Nodes and unique undirected edges.
  const ids = new Map<number, number>()
  const nodes: XY[] = []
  const adj: { to: number; road: number; fwd: boolean }[][] = []
  const node = (p: XY) => {
    const k = key(p)
    let i = ids.get(k)
    if (i === undefined) {
      i = nodes.length
      ids.set(k, i)
      nodes.push(p)
      adj.push([])
    }
    return i
  }
  net.roads.forEach((road, r) => {
    let prev = -1
    for (const p of road) {
      const i = node(p)
      if (prev >= 0 && prev !== i && !adj[prev].some((e) => e.to === i)) {
        adj[prev].push({ to: i, road: r, fwd: true })
        adj[i].push({ to: prev, road: r, fwd: false })
      }
      prev = i
    }
  })

  // 2. Chains between junction nodes (degree ≠ 2) become raw links.
  const isJunction = new Uint8Array(nodes.length)
  for (let i = 0; i < nodes.length; i++) isJunction[i] = adj[i].length !== 2 ? 1 : 0
  const used = new Set<number>()
  const edgeKey = (a: number, b: number) => (a < b ? a * 1e7 + b : b * 1e7 + a)
  interface Raw {
    a: number
    b: number
    /** Metres traversed along / against the source polylines' drawing order. */
    sense: number[]
    nodes: number[]
    roads: Map<number, number>
  }
  const raws: Raw[] = []
  const trace = (start: number, first: { to: number; road: number; fwd: boolean }) => {
    const chain = [start]
    const roads = new Map<number, number>()
    const sense = [0, 0]
    let prev = start,
      cur = first.to,
      road = first.road,
      fwd = first.fwd
    used.add(edgeKey(start, cur))
    for (;;) {
      const len = Math.hypot(nodes[cur][0] - nodes[prev][0], nodes[cur][1] - nodes[prev][1])
      roads.set(road, (roads.get(road) ?? 0) + len)
      sense[fwd ? 0 : 1] += len
      chain.push(cur)
      if (isJunction[cur] || cur === start) break
      const e = adj[cur][0].to === prev ? adj[cur][1] : adj[cur][0]
      if (used.has(edgeKey(cur, e.to))) break
      used.add(edgeKey(cur, e.to))
      prev = cur
      cur = e.to
      road = e.road
      fwd = e.fwd
    }
    raws.push({ a: start, b: cur, nodes: chain, roads, sense })
  }
  for (let i = 0; i < nodes.length; i++)
    if (isJunction[i]) for (const e of adj[i]) if (!used.has(edgeKey(i, e.to))) trace(i, e)
  for (let i = 0; i < nodes.length; i++)
    if (!isJunction[i])
      for (const e of adj[i])
        if (!used.has(edgeKey(i, e.to))) {
          isJunction[i] = 1
          trace(i, e)
        }

  const rawLength = (r: Raw) => {
    let m = 0
    for (let i = 1; i < r.nodes.length; i++)
      m += Math.hypot(nodes[r.nodes[i]][0] - nodes[r.nodes[i - 1]][0], nodes[r.nodes[i]][1] - nodes[r.nodes[i - 1]][1])
    return m
  }

  // 3. Merge junction nodes whose connecting link would leave no room for a car between the two
  // stop lines (dual carriageways, offset T's, slip lanes), keeping each cluster under ~26 m radius.
  const union = new Union(nodes.length)
  const short = new Uint8Array(raws.length)
  const reachOf = new Float64Array(nodes.length)
  for (let i = 0; i < nodes.length; i++) {
    // Motorway nodes are grade-separated merges and diverges: never clustered.
    let h = 0,
      motorway = false
    for (const e of adj[i]) {
      const c = roadClass(e.road)
      if (c === 3) motorway = true
      if (c < 0) h = Math.max(h, roadHalfWidth[1])
      else if (drivable[c]) h = Math.max(h, roadHalfWidth[c])
    }
    reachOf[i] = h > 0 && !motorway ? h + crossDepth + 1 : 0
  }
  const sum = new Map<number, { x: number; z: number; m: number[] }>()
  const groupOf = (i: number) => {
    const root = union.find(i)
    let g = sum.get(root)
    if (!g) sum.set(root, (g = { x: nodes[i][0], z: nodes[i][1], m: [i] }))
    return [root, g] as const
  }
  const candidates = raws
    .map((r, i) => ({ r, i, m: rawLength(r) }))
    .filter(
      ({ r, m }) =>
        r.a !== r.b &&
        adj[r.a].length >= 3 &&
        adj[r.b].length >= 3 &&
        reachOf[r.a] > 0 &&
        reachOf[r.b] > 0 &&
        m < Math.max(clusterGap, reachOf[r.a] + reachOf[r.b] + 6),
    )
    .sort((p, q) => p.m - q.m)
  for (const { r } of candidates) {
    const [ra, ga] = groupOf(r.a),
      [rb, gb] = groupOf(r.b)
    if (ra === rb) continue
    const all = ga.m.concat(gb.m)
    let cx = 0,
      cz = 0
    for (const m of all) {
      cx += nodes[m][0] / all.length
      cz += nodes[m][1] / all.length
    }
    if (all.some((m) => Math.hypot(nodes[m][0] - cx, nodes[m][1] - cz) > 26)) continue
    union.join(ra, rb)
    sum.delete(ra)
    sum.delete(rb)
    sum.set(union.find(ra), { x: cx, z: cz, m: all })
  }
  raws.forEach((r, i) => {
    if (r.a !== r.b && union.find(r.a) === union.find(r.b) && rawLength(r) < 60) short[i] = 1
  })
  const junctionOf = new Map<number, number>()
  const junctions: Junction[] = []
  const members: number[][] = []
  for (let i = 0; i < nodes.length; i++) {
    if (!isJunction[i]) continue
    const root = union.find(i)
    let j = junctionOf.get(root)
    if (j === undefined) {
      j = junctions.length
      junctionOf.set(root, j)
      junctions.push({ id: j, x: 0, z: 0, legs: [], signal: null, cls: 0, merge: false, connectors: [], conflict: null })
      members.push([])
    }
    junctionOf.set(i, j)
    members[j].push(i)
  }
  junctions.forEach((j, k) => {
    for (const m of members[k]) {
      j.x += nodes[m][0] / members[k].length
      j.z += nodes[m][1] / members[k].length
    }
  })

  // 4. Links with classes.
  const links: Link[] = []
  raws.forEach((r, i) => {
    if (short[i]) return
    const a = junctionOf.get(r.a)!,
      b = junctionOf.get(r.b)!
    const points = r.nodes.map((n) => nodes[n])
    const cum = cumulative(points)
    const length = cum[cum.length - 1]
    if (length < 0.5 || (a === b && length < 30)) return
    let best = -1,
      most = -1,
      geoRoad = 0
    const weight = new Map<number, number>()
    for (const [road, m] of r.roads) {
      const c = roadClass(road)
      weight.set(c, (weight.get(c) ?? 0) + m)
      if (m > most) {
        most = m
        geoRoad = source[road] ?? road
      }
    }
    let top = 0
    for (const [c, m] of weight)
      if (m > top) {
        top = m
        best = c
      }
    links.push({
      id: links.length,
      a,
      b,
      points,
      cum,
      length,
      cls: best,
      half: 0,
      lanes: 0,
      setA: 0,
      setB: 0,
      parking: 0,
      offsets: [[], []],
      lanes2: [[], []],
      limit: 0,
      geo: geoRoad,
      oneway: r.sense[1] === 0 ? 1 : r.sense[0] === 0 ? -1 : 0,
    })
  })

  // Heading leaving each end, measured over the first ~10 m so tiny first segments do not dominate.
  const heading = (l: Link, out: 1 | -1) => {
    const p = [0, 0, 0, 0],
      q = [0, 0, 0, 0]
    const d = Math.min(10, l.length * 0.5)
    if (out === 1) {
      along(l, 0, p)
      along(l, d, q)
    } else {
      along(l, l.length, p)
      along(l, l.length - d, q)
    }
    return Math.atan2(q[0] - p[0], q[1] - p[1])
  }
  for (const l of links) {
    junctions[l.a].legs.push({ link: l.id, out: 1, angle: heading(l, 1), phase: 0, stop: false, cross: -1, marked: false })
    junctions[l.b].legs.push({ link: l.id, out: -1, angle: heading(l, -1), phase: 0, stop: false, cross: -1, marked: false })
  }
  for (const j of junctions) j.legs.sort((p, q) => p.angle - q.angle)

  // No world pack: classes from stroke length (continuations within 35° across junctions).
  if (links.some((l) => l.cls < 0)) {
    const strokes = new Union(links.length)
    for (const j of junctions) {
      const taken = new Set<number>()
      const pairs: [number, number, number][] = []
      for (let p = 0; p < j.legs.length; p++)
        for (let q = p + 1; q < j.legs.length; q++)
          pairs.push([Math.abs(Math.PI - Math.abs(wrap(j.legs[p].angle - j.legs[q].angle))), p, q])
      pairs.sort((u, v) => u[0] - v[0])
      for (const [deflection, p, q] of pairs) {
        if (deflection > 0.61 || taken.has(p) || taken.has(q)) continue
        taken.add(p)
        taken.add(q)
        strokes.join(j.legs[p].link, j.legs[q].link)
      }
    }
    const total = new Map<number, number>()
    for (const l of links) total.set(strokes.find(l.id), (total.get(strokes.find(l.id)) ?? 0) + l.length)
    for (const l of links)
      if (l.cls < 0) {
        const m = total.get(strokes.find(l.id))!
        l.cls = m > 2000 ? 2 : m > 900 ? 1 : 0
      }
  }
  const random = rng(seed)
  for (const l of links) {
    l.half = roadHalfWidth[l.cls]
    l.lanes = lanesByClass[l.cls]
    l.limit = limitByClass[l.cls]
    if (l.length > 30) l.parking = l.cls === 1 ? 3 : l.cls === 0 ? (l.id % 2 ? 1 : 2) : 0
    if (l.cls !== 3) l.oneway = 0
    l.offsets = [laneOffsets(l.cls, (l.parking & 1) > 0), laneOffsets(l.cls, (l.parking & 2) > 0)]
    if (l.oneway) {
      // One carriageway: lanes spread across the full width, leftmost first.
      const spread = [-3.4, 0, 3.4]
      l.offsets = l.oneway === 1 ? [spread, []] : [[], spread]
    }
  }
  const drive = (l: Link) => drivable[l.cls]

  // 5. Junction control: signals where three or more legs are collectors or above; else minor legs stop.
  // Priority rank: motorway ramps meeting surface streets rank between minor and collector.
  const rank = (c: number) => (c === 3 ? 0.5 : c)
  for (const j of junctions) {
    const roads = j.legs.filter((g) => drive(links[g.link]))
    j.cls = Math.max(0, ...roads.map((g) => links[g.link].cls))
    j.merge = roads.length >= 2 && roads.every((g) => links[g.link].cls === 3)
    if (roads.length < 3 || j.merge) continue
    let axis = roads[0].angle,
      top = -1
    for (const g of roads)
      if (links[g.link].cls > top) {
        top = links[g.link].cls
        axis = g.angle
      }
    for (const g of j.legs) {
      const d = Math.abs(wrap(g.angle - axis))
      g.phase = d < Math.PI / 4 || d > (Math.PI * 3) / 4 ? 0 : 1
    }
    const major = roads.filter((g) => links[g.link].cls >= 1 && links[g.link].cls <= 3).length
    if (major >= 3 && j.cls <= 2 && roads.some((g) => g.phase === 1) && roads.some((g) => g.phase === 0)) {
      const w = [0, 0]
      for (const g of roads) w[g.phase] += 1 + links[g.link].cls
      const cycle = j.cls >= 2 ? 72 : 60,
        amber = 3.5,
        clear = 1.5
      const avail = cycle - 2 * (amber + clear)
      const g0 = Math.max(16, Math.min(avail - 16, Math.round((avail * w[0]) / (w[0] + w[1]))))
      j.signal = { cycle, green: [g0, avail - g0], amber, clear, offset: Math.floor(random() * cycle) }
    } else {
      // Two or more motorway legs: the motorway runs through and has priority; one: a ramp ends here.
      const through = roads.filter((g) => links[g.link].cls === 3).length >= 2
      const level = (c: number) => (c === 3 && through ? 3 : rank(c))
      const top = Math.max(...roads.map((g) => level(links[g.link].cls)))
      for (const g of roads) g.stop = level(links[g.link].cls) < top
    }
    for (const g of roads) g.marked = links[g.link].cls <= 2 && (!!j.signal || (j.cls >= 1 && links[g.link].cls >= 1))
  }

  // 6. Stop lines: clear of every other carriageway, plus a crosswalk when marked.
  const pt = [0, 0, 0, 0]
  for (const j of junctions) {
    const roads = j.legs.filter((g) => drive(links[g.link]))
    for (const g of j.legs) {
      const l = links[g.link]
      // Along g, the carriageway edge clears road o at half_o/|sin Δ| + half_g·|cot Δ|; straight
      // continuations (Δ ≈ π) do not constrain.
      let reach = 0
      for (const o of roads) {
        if (o === g) continue
        const d = wrap(o.angle - g.angle)
        const sin = Math.abs(Math.sin(d)),
          cos = Math.cos(d)
        if (cos < -0.9) continue
        const s = Math.max(0.6, sin)
        reach = Math.max(reach, Math.min(16, links[o.link].half / s + (0.5 * l.half * Math.abs(cos)) / s))
      }
      if (roads.length <= 1) reach = 0
      else reach += g.marked ? crossDepth + 1.0 : 1.0
      // Along-distance where the link is `reach` clear of both its own end node and the junction
      // centre (they differ for merged clusters).
      let m = 0
      if (reach > 0) {
        const step = 0.5
        along(l, g.out === 1 ? 0 : l.length, pt)
        const ex = pt[0],
          ez = pt[1]
        for (m = 0; m <= l.length; m += step) {
          along(l, g.out === 1 ? m : l.length - m, pt)
          if (Math.hypot(pt[0] - j.x, pt[1] - j.z) >= reach && Math.hypot(pt[0] - ex, pt[1] - ez) >= reach * 0.8) break
        }
      }
      if (g.out === 1) l.setA = m
      else l.setB = m
    }
  }
  for (const l of links) {
    const room = l.length - 2
    if (l.setA + l.setB > room) {
      const f = Math.max(0, room) / (l.setA + l.setB)
      l.setA *= f
      l.setB *= f
    }
  }

  // 7. Lanes.
  const paths: Path[] = []
  for (const l of links) {
    if (!drive(l) || l.a === l.b) continue
    const len = Math.max(0.5, l.length - l.setA - l.setB)
    for (const dir of [1, -1] as const) {
      const d = dir === 1 ? 0 : 1
      const end = junctions[dir === 1 ? l.b : l.a]
      const leg = end.legs.findIndex((g) => g.link === l.id && g.out === -dir)
      l.offsets[d].forEach((offset, lane) => {
        const id = paths.length
        paths.push({
          id,
          kind: 0,
          link: l.id,
          dir,
          lane,
          offset,
          length: len,
          junction: end.id,
          leg,
          from: -1,
          to: -1,
          turn: Turn.S,
          pts: null,
          cum: null,
          next: [],
          vmax: l.limit,
        })
        l.lanes2[d].push(id)
      })
    }
  }

  // 8. Connectors: lane-to-lane curves through each junction.
  const n0 = { links } as Streets
  const p0 = [0, 0, 0, 0],
    p3 = [0, 0, 0, 0]
  for (const j of junctions) {
    const roads = j.legs.map((g, i) => ({ g, i })).filter(({ g }) => drive(links[g.link]) && links[g.link].a !== links[g.link].b)
    if (roads.length < 2) continue
    for (const inc of roads) {
      const li = links[inc.g.link]
      const into = li.lanes2[inc.g.out === 1 ? 1 : 0]
      if (!into.length) continue
      const hin = wrap(inc.g.angle + Math.PI)
      for (const outg of roads) {
        if (outg === inc) continue
        const lo = links[outg.g.link]
        const away = lo.lanes2[outg.g.out === 1 ? 0 : 1]
        if (!away.length) continue
        const delta = wrap(outg.g.angle - hin)
        if (Math.abs(delta) > 2.75) continue
        const turn = roads.length === 2 || Math.abs(delta) < 0.61 ? Turn.S : delta > 0 ? Turn.L : Turn.R
        const pairs: [number, number][] = []
        const ni = into.length,
          no = away.length
        if (turn === Turn.L) pairs.push([0, 0])
        else if (turn === Turn.R) pairs.push([ni - 1, no - 1])
        else {
          for (let k = 0; k < ni; k++) pairs.push([k, Math.min(k, no - 1)])
          for (let k = ni; k < no; k++) pairs.push([ni - 1, k])
        }
        for (const [a, b] of pairs) {
          const from = paths[into[a]],
            to = paths[away[b]]
          pose(n0, from, from.length, p0)
          pose(n0, to, 0, p3)
          const chord = Math.hypot(p3[0] - p0[0], p3[1] - p0[1])
          const k = Math.max(0.5, Math.min(25, chord * 0.42))
          const c1x = p0[0] + p0[2] * k,
            c1z = p0[1] + p0[3] * k,
            c2x = p3[0] - p3[2] * k,
            c2z = p3[1] - p3[3] * k
          const steps = turn === Turn.S && Math.abs(delta) < 0.2 ? 3 : 8
          const pts = new Float64Array((steps + 1) * 2)
          const cum = new Float64Array(steps + 1)
          for (let s = 0; s <= steps; s++) {
            const t = s / steps,
              u = 1 - t
            pts[s * 2] = u * u * u * p0[0] + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * p3[0]
            pts[s * 2 + 1] = u * u * u * p0[1] + 3 * u * u * t * c1z + 3 * u * t * t * c2z + t * t * t * p3[1]
            if (s) cum[s] = cum[s - 1] + Math.hypot(pts[s * 2] - pts[s * 2 - 2], pts[s * 2 + 1] - pts[s * 2 - 1])
          }
          const length = Math.max(0.3, cum[steps])
          const radius = length / Math.max(0.08, Math.abs(delta))
          const id = paths.length
          paths.push({
            id,
            kind: 1,
            link: -1,
            dir: 1,
            lane: b,
            offset: 0,
            length,
            junction: j.id,
            leg: outg.i,
            from: from.id,
            to: to.id,
            turn,
            pts,
            cum,
            next: [to.id],
            vmax: Math.max(3.2, Math.min(from.vmax, to.vmax, Math.sqrt(2.6 * radius))),
          })
          from.next.push(id)
          j.connectors.push(id)
        }
      }
    }
  }

  // 9. Walk graph: two sidewalks per carriageway, walkways along paths, corners, crosswalks.
  const walks: Walk[] = []
  const corners: Corner[] = []
  // Sidewalk end point at a junction for each (leg, side), side relative to travel away from the junction.
  const ends = junctions.map((j) =>
    j.legs.map((g) => {
      const l = links[g.link]
      const foot = drive(l)
      const set = g.out === 1 ? l.setA : l.setB
      // Crosswalk centre: marked bands sit just inside the stop line; unmarked crossings at the corner.
      const m = foot ? Math.max(0, g.marked ? set - 1.0 - crossDepth * 0.5 : set - 0.6) : set
      along(l, g.out === 1 ? m : l.length - m, pt)
      const dx = pt[2] * g.out,
        dz = pt[3] * g.out
      const off = foot ? l.half + sidewalkWidth * 0.5 : 0
      return {
        m,
        right: [pt[0] - dz * off, pt[1] + dx * off] as XY,
        left: [pt[0] + dz * off, pt[1] - dx * off] as XY,
        corner: [-1, -1],
      }
    }),
  )
  for (const j of junctions) {
    const e = ends[j.id]
    const k = j.legs.length
    for (let i = 0; i < k; i++) {
      // Corner between leg i (its left side, counter-clockwise) and leg i+1 (its right side).
      const n = (i + 1) % k
      const a = e[i].left,
        b = e[n].right
      const c: Corner = { id: corners.length, junction: j.id, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, walks: [] }
      corners.push(c)
      e[i].corner[1] = c.id
      e[n].corner[0] = c.id
    }
  }
  const link = (w: Walk) => {
    walks.push(w)
    if (w.ca >= 0) corners[w.ca].walks.push(w.id)
    if (w.cb >= 0 && w.cb !== w.ca) corners[w.cb].walks.push(w.id)
    // A walkway on a footpath leg joins the corners on both of its sides.
    if (w.kind === 2) for (const extra of w.extra ?? []) if (!corners[extra].walks.includes(w.id)) corners[extra].walks.push(w.id)
  }
  for (const l of links) {
    if (l.cls === 5 || l.cls === 3 || l.a === l.b) continue
    const ja = junctions[l.a],
      jb = junctions[l.b]
    const ia = ja.legs.findIndex((g) => g.link === l.id && g.out === 1)
    const ib = jb.legs.findIndex((g) => g.link === l.id && g.out === -1)
    const ea = ends[l.a][ia],
      eb = ends[l.b][ib]
    const from = ea.m,
      to = l.length - eb.m
    if (to - from < 1) continue
    const sides = drive(l) ? [1, -1] : [0]
    for (const side of sides) {
      // Right of a→b is the right side leaving a and the left side leaving b.
      const ca = side >= 0 ? ea.corner[0] : ea.corner[1]
      const cb = side >= 0 ? eb.corner[1] : eb.corner[0]
      const sa = side >= 0 ? ea.right : ea.left,
        sb = side >= 0 ? eb.left : eb.right
      link({
        extra: side === 0 ? [ea.corner[1], eb.corner[0]].filter((c) => c >= 0) : undefined,
        id: walks.length,
        kind: side === 0 ? 2 : 0,
        link: l.id,
        side,
        junction: -1,
        ax: sa[0],
        az: sa[1],
        bx: sb[0],
        bz: sb[1],
        ca,
        cb,
        from,
        to,
        lateral: side * (l.half + sidewalkWidth * 0.5),
        length: to - from,
      })
    }
  }
  for (const j of junctions) {
    const roads = j.legs.filter((g) => drive(links[g.link]))
    if (roads.length < 2) continue
    j.legs.forEach((g, i) => {
      const l = links[g.link]
      if (!drive(l) || l.cls === 3 || l.a === l.b) return
      const e = ends[j.id][i]
      g.cross = walks.length
      link({
        id: walks.length,
        kind: 1,
        link: g.link,
        side: i,
        junction: j.id,
        ax: e.right[0],
        az: e.right[1],
        bx: e.left[0],
        bz: e.left[1],
        ca: e.corner[0],
        cb: e.corner[1],
        from: 0,
        to: 0,
        lateral: 0,
        length: Math.hypot(e.left[0] - e.right[0], e.left[1] - e.right[1]),
      })
    })
  }

  const grid = new Map<number, number[]>()
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity
  for (const l of links) {
    const cells = new Set<number>()
    for (let m = 0; m <= l.length; m += 25) {
      along(l, m, pt)
      cells.add(cellOf(pt[0], pt[1]))
      x0 = Math.min(x0, pt[0])
      z0 = Math.min(z0, pt[1])
      x1 = Math.max(x1, pt[0])
      z1 = Math.max(z1, pt[1])
    }
    along(l, l.length, pt)
    cells.add(cellOf(pt[0], pt[1]))
    for (const c of cells) {
      let list = grid.get(c)
      if (!list) grid.set(c, (list = []))
      list.push(l.id)
    }
  }
  return { links, junctions, paths, walks, corners, grid, bounds: [x0, z0, x1, z1] }
}

/** Connector pairs in a junction whose swept paths cross or merge (computed on first use). */
export function conflicts(n: Streets, j: Junction): Map<number, number[]> {
  if (j.conflict) return j.conflict
  const map = new Map<number, number[]>()
  const cs = j.connectors.map((id) => n.paths[id])
  for (const c of cs) map.set(c.id, [])
  for (let a = 0; a < cs.length; a++)
    for (let b = a + 1; b < cs.length; b++) {
      const p = cs[a],
        q = cs[b]
      if (p.from === q.from) continue
      const fromLink = (x: Path) => n.paths[x.from].link
      let hit = p.to === q.to
      // Opposite straight-through movements on the same pair of links never cross.
      if (!hit && !(p.turn === Turn.S && q.turn === Turn.S && fromLink(p) === n.paths[q.to].link && fromLink(q) === n.paths[p.to].link))
        hit = crosses(p.pts!, q.pts!)
      if (!hit && p.to !== q.to && n.paths[p.to].link === n.paths[q.to].link && n.paths[p.to].dir === n.paths[q.to].dir)
        hit = p.turn !== Turn.S || q.turn !== Turn.S
      if (hit) {
        map.get(p.id)!.push(q.id)
        map.get(q.id)!.push(p.id)
      }
    }
  j.conflict = map
  return map
}
function crosses(a: Float64Array, b: Float64Array) {
  for (let i = 0; i + 3 < a.length; i += 2)
    for (let k = 0; k + 3 < b.length; k += 2) {
      const ax = a[i],
        az = a[i + 1],
        bx = a[i + 2],
        bz = a[i + 3],
        cx = b[k],
        cz = b[k + 1],
        dx = b[k + 2],
        dz = b[k + 3]
      const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax),
        d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax),
        d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx),
        d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx)
      if (d1 * d2 < 0 && d3 * d4 < 0) return true
    }
  return false
}

/** Links whose geometry passes within ~100 m cells of a disc. */
export function linksNear(n: Streets, x: number, z: number, r: number, out: Set<number>) {
  out.clear()
  const c0 = Math.floor((x - r) / 100),
    c1 = Math.floor((x + r) / 100),
    r0 = Math.floor((z - r) / 100),
    r1 = Math.floor((z + r) / 100)
  for (let i = c0; i <= c1; i++)
    for (let k = r0; k <= r1; k++) {
      const list = n.grid.get(i * 1000 + k)
      if (list) for (const l of list) out.add(l)
    }
  return out
}
