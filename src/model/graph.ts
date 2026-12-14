import { bound, dist, local, mix, type Geo, type Offer, type XY } from './offers'

export interface Track {
  points: XY[]
  along: number[]
  meters: number
}
export function track(points: XY[]): Track {
  const along = [0]
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + dist(points[i - 1], points[i]))
  return { points, along, meters: along[along.length - 1] }
}
export function sample(path: Track, t: number): XY {
  if (path.meters === 0) return path.points[0]
  const m = bound(t) * path.meters
  let lo = 0,
    hi = path.points.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (path.along[mid] <= m) lo = mid
    else hi = mid
  }
  const f = (m - path.along[lo]) / Math.max(0.00001, path.along[hi] - path.along[lo])
  const a = path.points[lo],
    b = path.points[hi]
  return [mix(a[0], b[0], f), mix(a[1], b[1], f)]
}

type Pair = [number, number]
class Heap {
  queue: Pair[] = []
  put(v: Pair) {
    const q = this.queue
    let i = q.length
    while (i > 0) {
      const j = (i - 1) >> 1
      if (q[j][1] <= v[1]) break
      q[i] = q[j]
      i = j
    }
    q[i] = v
  }
  take(): Pair {
    const q = this.queue,
      out = q[0],
      end = q.pop()!
    if (q.length > 0) {
      let i = 0
      while (i * 2 + 1 < q.length) {
        let j = 2 * i + 1
        if (j + 1 < q.length && q[j + 1][1] < q[j][1]) j++
        if (q[j][1] >= end[1]) break
        q[i] = q[j]
        i = j
      }
      q[i] = end
    }
    return out
  }
}

/** Route only in the largest connected component; keep isolated geometry for display. */
export class Streets {
  nodes: XY[] = []
  edges: Pair[][] = []
  connected: number[] = []
  constructor(roads: XY[][]) {
    const seen = new Map<string, number>()
    const add = (p: XY) => {
      const key = Math.round(p[0] * 2) + ':' + Math.round(p[1] * 2)
      let i = seen.get(key)
      if (i === undefined) {
        i = this.nodes.length
        this.nodes.push(p)
        this.edges.push([])
        seen.set(key, i)
      }
      return i
    }
    for (const road of roads) {
      let a = -1
      for (const point of road) {
        const b = add(point)
        if (a >= 0 && a !== b) {
          const meters = dist(this.nodes[a], this.nodes[b])
          this.edges[a].push([b, meters])
          this.edges[b].push([a, meters])
        }
        a = b
      }
    }
    const checked = new Uint8Array(this.nodes.length)
    for (let i = 0; i < this.nodes.length; i++) {
      if (checked[i]) continue
      const cluster = [i]
      checked[i] = 1
      for (let j = 0; j < cluster.length; j++) {
        for (const [k] of this.edges[cluster[j]])
          if (!checked[k]) {
            checked[k] = 1
            cluster.push(k)
          }
      }
      if (cluster.length > this.connected.length) this.connected = cluster
    }
    if (this.connected.length < 2) throw Error('The road network is unavailable.')
  }
  nearest(x: XY) {
    let best = Infinity,
      node = 0
    for (const i of this.connected) {
      const p = this.nodes[i],
        d = (p[0] - x[0]) ** 2 + (p[1] - x[1]) ** 2
      if (d < best) {
        best = d
        node = i
      }
    }
    return node
  }
  paths(from: number, to: number[]): Track[] {
    const costs = new Float64Array(this.nodes.length).fill(Infinity)
    const prev = new Int32Array(this.nodes.length).fill(-1)
    const q = new Heap(),
      targets = new Set(to)
    q.put([from, 0])
    costs[from] = 0
    while (q.queue.length > 0 && targets.size) {
      const [i, d] = q.take()
      if (d > costs[i]) continue
      targets.delete(i)
      for (const [j, m] of this.edges[i]) {
        if (d + m >= costs[j]) continue
        costs[j] = d + m
        prev[j] = i
        q.put([j, d + m])
      }
    }
    return to.map((t) => {
      const points: XY[] = []
      for (let i = t; i >= 0; i = prev[i]) points.push(this.nodes[i])
      return track(points.reverse())
    })
  }
}

export type Transport = 'rail' | 'bus' | 'walk' | 'bike' | 'car'
export interface Service {
  to: number
  via: 'rail' | 'bus' | 'walk'
  label: string
  duration: number
  every: number
  offset: number
  path: Track
}
export interface Network {
  offer: Offer
  roads: XY[][]
  hubs: XY[]
  venueStart: number
  paths: Track[][]
  out: Service[][]
  streets: Streets
}
export function connect(offer: Offer, geo: Geo): Network {
  const xy = (point: XY) => local(offer.center, point)
  const roads = geo.roads.filter((r) => r.length >= 2).map((r) => r.map(xy))
  const streets = new Streets(roads)
  // Hub 0 = work, 1..3 = homes, the rest are scenario stops.
  const points = [offer.office, ...offer.homes.map((h) => h.point), ...offer.lines.flatMap((l) => l.points)]
  const venueStart = points.length
  points.push(...offer.venues.map((v) => v.point))
  const ids = points.map((p) => streets.nearest(xy(p)))
  const hubs = ids.map((i) => streets.nodes[i])
  const paths = ids.map((i) => streets.paths(i, ids))
  const out: Service[][] = paths.map((row) =>
    row.map((path, to) => ({
      to,
      via: 'walk',
      label: 'Walk',
      duration: Math.ceil(path.meters / 79),
      every: 0,
      offset: 0,
      path,
    })),
  )
  let first = offer.homes.length + 1
  for (const line of offer.lines) {
    const stops = line.points.map((_, i) => first + i)
    for (const order of [stops, stops.slice().reverse()]) {
      let offset = line.offset
      for (let i = 0; i < order.length - 1; i++) {
        const from = order[i]
        let duration = 0,
          hop = 0
        const route = [hubs[from]]
        // Direct ride arcs avoid charging a new fare/wait at each intermediate stop.
        for (let j = i + 1; j < order.length; j++) {
          const to = order[j],
            path = paths[order[j - 1]][to]
          route.push(...path.points.slice(1))
          duration += Math.ceil(path.meters / line.speed) + 1
          if (j === i + 1) hop = duration
          out[from].push({
            to,
            via: line.type,
            label: line.name,
            duration,
            every: line.every,
            offset,
            path: track(route.slice()),
          })
        }
        offset += hop
      }
    }
    first += stops.length
  }
  return { offer, roads, hubs, venueStart, paths, out, streets }
}
