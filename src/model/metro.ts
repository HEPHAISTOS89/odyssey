import { connect, type Network } from './graph'
import { local, type City, type Geo, type Offer, type XY } from './offers'
import type { PoiKind, World } from './world'
import { Router } from './route'
import { synthesize, type Listing } from './housing'

export type PlaceKind = PoiKind | 'home' | 'work' | 'venue'
/** A place where an activity happens. `source` says where its location comes from:
 * poi — the world pack's real OSM point of interest; authored — the scenario (office, venues);
 * listing — a synthetic home; osm-park — the centroid of a real OSM park polygon;
 * fallback — no POI data: the largest building footprint in a grid cell stands in (synthetic). */
export interface Place {
  id: string
  kind: PlaceKind
  name: string
  point: XY
  node: number
  source: 'poi' | 'authored' | 'listing' | 'osm-park' | 'fallback'
  /** Price per visit in cents and typical stay in minutes (authored venues). */
  price?: number
  stay?: number
}

/** Climatology by month (January first): mean daily high °C and probability of a wet day (≥ 0.25 mm), with the
 * share of wet days that are thunderstorms. Approximate long-run normals, authored for simulation; not a forecast. */
export interface Climate {
  high: number[]
  wet: number[]
  storm: number[]
  /** Day-to-day persistence of wet weather (lag-1 correlation of the wet/dry chain). */
  persistence: number
}
export const climates: Record<City, Climate> = {
  seattle: {
    high: [8, 9, 12, 15, 18, 21, 24, 25, 21, 16, 11, 8],
    wet: [0.58, 0.54, 0.55, 0.47, 0.35, 0.27, 0.13, 0.16, 0.27, 0.45, 0.6, 0.58],
    storm: [0.02, 0.02, 0.03, 0.04, 0.05, 0.05, 0.05, 0.05, 0.04, 0.03, 0.02, 0.02],
    persistence: 0.4,
  },
  dallas: {
    high: [14, 17, 21, 25, 29, 33, 36, 36, 32, 26, 19, 14],
    wet: [0.23, 0.25, 0.26, 0.27, 0.29, 0.23, 0.16, 0.16, 0.2, 0.23, 0.23, 0.23],
    storm: [0.1, 0.15, 0.3, 0.45, 0.5, 0.45, 0.35, 0.35, 0.35, 0.3, 0.15, 0.1],
    persistence: 0.3,
  },
  nyc: {
    high: [4, 6, 10, 17, 22, 27, 29, 29, 25, 18, 12, 7],
    wet: [0.35, 0.36, 0.35, 0.37, 0.35, 0.33, 0.32, 0.29, 0.3, 0.29, 0.3, 0.35],
    storm: [0.02, 0.03, 0.06, 0.1, 0.2, 0.3, 0.35, 0.3, 0.2, 0.08, 0.04, 0.02],
    persistence: 0.3,
  },
  sf: {
    high: [14, 16, 17, 18, 19, 21, 21, 22, 23, 22, 18, 14],
    wet: [0.35, 0.36, 0.33, 0.2, 0.12, 0.05, 0.02, 0.03, 0.05, 0.12, 0.24, 0.35],
    storm: [0.02, 0.02, 0.02, 0.02, 0.01, 0.01, 0.01, 0.01, 0.02, 0.02, 0.02, 0.02],
    persistence: 0.45,
  },
  chicago: {
    high: [-1, 1, 8, 15, 21, 27, 29, 28, 24, 17, 9, 2],
    wet: [0.36, 0.33, 0.37, 0.4, 0.38, 0.35, 0.33, 0.31, 0.29, 0.33, 0.33, 0.36],
    storm: [0.02, 0.03, 0.08, 0.15, 0.2, 0.3, 0.3, 0.28, 0.2, 0.1, 0.05, 0.02],
    persistence: 0.3,
  },
}

export interface Metro {
  offer: Offer
  geo: Geo
  world: World | null
  net: Network
  router: Router
  listings: Listing[]
  byId: Map<string, Listing>
  places: Map<PlaceKind, Place[]>
  work: Place
  venues: Place[]
  climate: Climate
  /** Nearest place of a kind to a local point (straight line), or null. */
  near(kind: PlaceKind, point: XY): Place | null
}

const workplaces = new WeakMap<Metro, Map<string, Place & { snapped: number }>>()
/** The workplace of an opportunity. A catalogue opportunity (office at the scenario's office) gets `metro.work`;
 * any other office is routed to as given: snapped to the nearest node of the city's connected street graph, with
 * `snapped` the metres the snap moved it. Cached per metro. */
export function workplace(metro: Metro, opp: { office: XY; employer?: string }): Place & { snapped: number } {
  const o = metro.offer.office
  if (Math.abs(opp.office[0] - o[0]) < 1e-7 && Math.abs(opp.office[1] - o[1]) < 1e-7) {
    const p = local(metro.offer.center, o)
    return { ...metro.work, snapped: Math.hypot(p[0] - metro.work.point[0], p[1] - metro.work.point[1]) }
  }
  let cache = workplaces.get(metro)
  if (!cache) workplaces.set(metro, (cache = new Map()))
  const key = opp.office.join(',') + '|' + (opp.employer ?? '')
  let w = cache.get(key)
  if (!w) {
    const point = local(metro.offer.center, opp.office)
    const node = metro.net.streets.nearest(point)
    const at = metro.router.nodes[node]
    w = {
      id: 'work-' + key,
      kind: 'work',
      name: opp.employer || 'Workplace',
      point: at,
      node,
      source: 'authored',
      snapped: Math.hypot(point[0] - at[0], point[1] - at[1]),
    }
    cache.set(key, w)
  }
  return w
}

const fallbackCell: Partial<Record<PoiKind, number>> = {
  grocery: 450,
  gym: 700,
  cafe: 350,
  restaurant: 350,
  bar: 500,
  school: 800,
  clinic: 900,
  pharmacy: 600,
  library: 1200,
}
const kindName: Record<PoiKind, string> = {
  grocery: 'Grocery',
  gym: 'Gym',
  cafe: 'Café',
  restaurant: 'Restaurant',
  bar: 'Bar',
  park: 'Park',
  school: 'School and daycare',
  clinic: 'Clinic',
  pharmacy: 'Pharmacy',
  library: 'Library',
  transit: 'Transit stop',
}

/** Build the city model: street network, router (terrain and road classes when the world pack is present),
 * synthetic listings and places. Deterministic in its inputs. */
export function openMetro(
  offer: Offer,
  geo: Geo,
  world: World | null = null,
  opts: { net?: Network; listings?: number; seed?: number } = {},
): Metro {
  const net = opts.net ?? connect(offer, geo)
  const router = new Router(net, { world, geo })
  const xy = (p: XY) => local(offer.center, p)
  const places = new Map<PlaceKind, Place[]>()
  const add = (p: Omit<Place, 'id' | 'node'>) => {
    const list = places.get(p.kind) ?? []
    if (!places.has(p.kind)) places.set(p.kind, list)
    list.push({ ...p, id: p.kind + '-' + list.length, node: router.nearest(p.point) })
  }
  for (const poi of world?.pack.pois ?? [])
    add({ kind: poi.k, name: poi.n || kindName[poi.k], point: xy(poi.p), source: 'poi' })
  geo.parks.forEach((ring) => {
    if (ring.length < 3) return
    const p = ring.map(xy)
    let a = 0,
      cx = 0,
      cy = 0
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]
      a += f
      cx += (p[j][0] + p[i][0]) * f
      cy += (p[j][1] + p[i][1]) * f
    }
    if (Math.abs(a / 2) < 2000) return
    add({ kind: 'park', name: 'Park', point: [cx / (3 * a), cy / (3 * a)], source: 'osm-park' })
  })
  // Fallback: the largest footprint per grid cell hosts each missing kind.
  const footprints = geo.buildings.map((b) => {
    const p = b.p.map(xy)
    let a = 0,
      x = 0,
      y = 0
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1])
    for (const q of p) {
      x += q[0]
      y += q[1]
    }
    return { area: Math.abs(a / 2), point: [x / p.length, y / p.length] as XY }
  })
  for (const [kind, cell] of Object.entries(fallbackCell) as [PoiKind, number][]) {
    if (places.get(kind)?.length) continue
    const best = new Map<number, { area: number; point: XY }>()
    for (const f of footprints) {
      if (f.area < 300 || Math.hypot(f.point[0], f.point[1]) > 2700) continue
      const c = Math.floor(f.point[0] / cell + 64) * 256 + Math.floor(f.point[1] / cell + 64)
      const b = best.get(c)
      if (!b || f.area > b.area) best.set(c, f)
    }
    for (const c of [...best.keys()].sort((a, b) => a - b))
      add({
        kind,
        name: kindName[kind] + ' (modelled location)',
        point: best.get(c)!.point,
        source: 'fallback',
      })
  }
  const stops = [
    ...offer.lines.flatMap((l) => l.points.map((p) => ({ point: xy(p), line: l.name }))),
    ...(places.get('transit') ?? []).map((p) => ({ point: p.point, line: p.name })),
  ]
  const listings = synthesize({ offer, geo, router, stops }, { count: opts.listings, seed: opts.seed })
  const work: Place = {
    id: 'work',
    kind: 'work',
    name: offer.company,
    point: net.hubs[0],
    node: router.nodeAt(net.hubs[0]),
    source: 'authored',
  }
  const venues: Place[] = offer.venues.map((v, i) => ({
    id: 'venue-' + i,
    kind: 'venue',
    name: v.name,
    point: net.hubs[net.venueStart + i],
    node: router.nodeAt(net.hubs[net.venueStart + i]),
    source: 'authored',
    price: v.price * 100,
    stay: v.stay,
  }))
  places.set('venue', venues)
  return {
    offer,
    geo,
    world,
    net,
    router,
    listings,
    byId: new Map(listings.map((l) => [l.id, l])),
    places,
    work,
    venues,
    climate: climates[offer.id],
    near(kind, point) {
      let best: Place | null = null,
        d = Infinity
      for (const p of places.get(kind) ?? []) {
        const e = (p.point[0] - point[0]) ** 2 + (p.point[1] - point[1]) ** 2
        if (e < d) {
          d = e
          best = p
        }
      }
      return best
    },
  }
}
