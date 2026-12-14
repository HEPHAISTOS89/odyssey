import { local, type LonLat } from './frame'
import { num, str, type Feature, type Props } from './vector'

/** Contract road classes (src/model/world.ts WorldPack.roadClass). */
export const MINOR = 0,
  COLLECTOR = 1,
  ARTERIAL = 2,
  MOTORWAY = 3,
  PATH = 4,
  RAIL = 5

/** OpenMapTiles transportation class → contract class; -1 for ways that are not streets, paths or rails. */
export function roadClass(p: Props) {
  const c = str(p, 'class').replace(/_construction$/, '')
  switch (c) {
    case 'motorway':
      return MOTORWAY
    case 'trunk':
      return num(p, 'expressway') === 1 ? MOTORWAY : ARTERIAL
    case 'primary':
    case 'secondary':
      return ARTERIAL
    case 'tertiary':
      return COLLECTOR
    case 'minor':
    case 'service':
    case 'track':
    case 'busway':
    case 'raceway':
      return MINOR
    case 'path':
    case 'pier':
      return PATH
    case 'rail':
    case 'transit':
      return RAIL
    default:
      return -1
  }
}

/** The source polylines are a street network: a path or rail centreline must be this much closer than the
 * nearest street to win a sample (tram tracks and subways run along street centrelines). */
const STREET_PRIOR = 3

interface Seg {
  ax: number
  az: number
  bx: number
  bz: number
  cls: number
}

/** Uniform-grid index of classified segments for nearest-with-heading queries. */
class SegmentIndex {
  cells = new Map<number, Seg[]>()
  constructor(
    segs: Seg[],
    readonly size: number,
    readonly pad: number,
  ) {
    for (const s of segs) {
      const i0 = Math.floor((Math.min(s.ax, s.bx) - pad) / size),
        i1 = Math.floor((Math.max(s.ax, s.bx) + pad) / size)
      const j0 = Math.floor((Math.min(s.az, s.bz) - pad) / size),
        j1 = Math.floor((Math.max(s.az, s.bz) + pad) / size)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const key = (j + 50000) * 100000 + (i + 50000)
          const list = this.cells.get(key)
          if (list) list.push(s)
          else this.cells.set(key, [s])
        }
    }
  }
  /** Nearest segment within `tol` metres whose undirected heading is within `maxAngle` radians of (dx, dz). */
  nearest(x: number, z: number, dx: number, dz: number, tol: number, maxAngle: number, accept: (s: Seg) => boolean) {
    const list = this.cells.get((Math.floor(z / this.size) + 50000) * 100000 + Math.floor(x / this.size) + 50000)
    if (!list) return null
    const len = Math.hypot(dx, dz),
      cosMax = Math.cos(maxAngle)
    let best: Seg | null = null,
      bestD = tol
    for (const s of list) {
      if (!accept(s)) continue
      const sx = s.bx - s.ax,
        sz = s.bz - s.az,
        sl = Math.hypot(sx, sz)
      if (len > 0.5 && sl > 0.01 && Math.abs(sx * dx + sz * dz) / (sl * len) < cosMax) continue
      const t = sl > 0.01 ? Math.max(0, Math.min(1, ((x - s.ax) * sx + (z - s.az) * sz) / (sl * sl))) : 0
      const d = Math.hypot(x - s.ax - t * sx, z - s.az - t * sz)
      if (d < bestD) (bestD = d), (best = s)
    }
    return best ? { seg: best, d: bestD } : null
  }
}

export interface RoadMatch {
  classes: number[]
  /** How each road got its class: 1 strict match, 2 relaxed match, 3 inherited from a collinear neighbour, 0 default minor. */
  tier: number[]
  stats: { roads: number; strict: number; relaxed: number; inherited: number; defaulted: number; lengthMatched: number }
}

/** Classify existing polylines (lon/lat) by matching them to classified tile geometry in the local frame.
 * Each road is sampled every ≤ 4 m away from its ends; each sample votes, weighted by length, for the class
 * of the nearest tile segment within tolerance and heading (streets preferred, see STREET_PRIOR). Unmatched roads inherit from collinear matched
 * neighbours, then default to minor. */
export function matchRoads(center: LonLat, roads: LonLat[][], tiles: Feature[]): RoadMatch {
  const segs: Seg[] = []
  for (const f of tiles) {
    if (f.layer !== 'transportation' || f.type !== 2) continue
    const cls = roadClass(f.props)
    if (cls < 0) continue
    for (const line of f.parts)
      for (let k = 0; k + 1 < line.length; k++)
        segs.push({ ax: line[k][0], az: line[k][1], bx: line[k + 1][0], bz: line[k + 1][1], cls })
  }
  const index = new SegmentIndex(segs, 32, 24)
  const xy = roads.map((r) => r.map((p) => local(center, p)))
  const classes = new Array<number>(roads.length).fill(-1)
  const tier = new Array<number>(roads.length).fill(0)
  const stats = { roads: roads.length, strict: 0, relaxed: 0, inherited: 0, defaulted: 0, lengthMatched: 0 }
  let totalLength = 0
  const vote = (r: [number, number][], tol: number, angle: number) => {
    const votes = new Map<number, number>()
    let total = 0
    for (let k = 0; k + 1 < r.length; k++) total += Math.hypot(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])
    let along = 0
    for (let k = 0; k + 1 < r.length; k++) {
      const [ax, az] = r[k],
        [bx, bz] = r[k + 1]
      const len = Math.hypot(bx - ax, bz - az),
        steps = Math.max(1, Math.ceil(len / 4))
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps,
          at = along + t * len
        if (total > 8 && (at < Math.min(3, total * 0.15) || at > total - Math.min(3, total * 0.15))) continue
        const x = ax + t * (bx - ax),
          z = az + t * (bz - az)
        const street = index.nearest(x, z, bx - ax, bz - az, tol, angle, (s) => s.cls <= MOTORWAY)
        const other = index.nearest(x, z, bx - ax, bz - az, tol, angle, (s) => s.cls > MOTORWAY)
        const hit = street && (!other || street.d <= other.d + STREET_PRIOR) ? street : other
        if (hit) votes.set(hit.seg.cls, (votes.get(hit.seg.cls) ?? 0) + len / steps)
      }
      along += len
    }
    let best = -1,
      weight = 0
    for (const [cls, w] of [...votes].sort((p, q) => p[0] - q[0])) if (w > weight) (weight = w), (best = cls)
    return best
  }
  xy.forEach((r, i) => {
    let len = 0
    for (let k = 0; k + 1 < r.length; k++) len += Math.hypot(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])
    totalLength += len
    let c = vote(r, 8, (30 * Math.PI) / 180)
    if (c >= 0) (tier[i] = 1), stats.strict++
    else if ((c = vote(r, 20, (45 * Math.PI) / 180)) >= 0) (tier[i] = 2), stats.relaxed++
    if (c >= 0) (classes[i] = c), (stats.lengthMatched += len)
  })
  stats.lengthMatched = totalLength > 0 ? stats.lengthMatched / totalLength : 0

  // Inherit along straight continuations, in input order, until nothing changes.
  const ends = new Map<string, number[]>()
  const key = (p: [number, number]) => Math.round(p[0] * 2) + ':' + Math.round(p[1] * 2)
  xy.forEach((r, i) => {
    if (r.length < 2) return
    for (const p of [r[0], r[r.length - 1]]) {
      const list = ends.get(key(p))
      if (list) list.push(i)
      else ends.set(key(p), [i])
    }
  })
  const heading = (r: [number, number][], atStart: boolean) => {
    const a = atStart ? r[0] : r[r.length - 1],
      b = atStart ? r[1] : r[r.length - 2]
    return Math.atan2(b[1] - a[1], b[0] - a[0])
  }
  for (let changed = true; changed; ) {
    changed = false
    xy.forEach((r, i) => {
      if (classes[i] >= 0 || r.length < 2) return
      let best = -1,
        straightest = Math.PI
      for (const atStart of [true, false]) {
        const p = atStart ? r[0] : r[r.length - 1],
          out = heading(r, atStart)
        for (const j of ends.get(key(p)) ?? []) {
          if (j === i || classes[j] < 0) continue
          const s = xy[j],
            theirs = key(s[0]) === key(p) ? heading(s, true) : heading(s, false)
          const bend = Math.PI - Math.abs(((out - theirs + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
          if (bend < (30 * Math.PI) / 180 && bend < straightest) (straightest = bend), (best = classes[j])
        }
      }
      if (best >= 0) {
        classes[i] = best
        tier[i] = 3
        stats.inherited++
        changed = true
      }
    })
  }
  classes.forEach((c, i) => {
    if (c < 0) {
      classes[i] = MINOR
      stats.defaulted++
    }
  })
  return { classes, tier, stats }
}
