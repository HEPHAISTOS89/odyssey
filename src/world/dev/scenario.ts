import { cityOffers, opportunities } from '../../model/cities'
import { search } from '../../model/housing'
import { live, locate, type Life, type LifeDay } from '../../model/life'
import { openMetro, type Metro } from '../../model/metro'
import type { Geo } from '../../model/offers'
import { personas } from '../../model/people'
import type { Means } from '../../model/route'
import { loadWorld } from '../../model/world'
import type { SceneInput, ScenePlace, SceneRoute, SceneOverlay } from '../scene'

/** Development only: what the interface will do, done crudely so the 3D layer can be judged on its own. Runs the
 * engine (`openMetro`, `live`, `locate`) and turns one simulated moment into a `SceneInput`. */
export interface DevScenario {
  metro: Metro
  life: Life
  input(day: number, minute: number, extra?: { wet?: boolean; overlays?: SceneOverlay[] }): SceneInput
  /** Commute-time field to work and the best-ranked candidate homes, from the engine's router and housing search. */
  reach(limit: number, means: Means): SceneOverlay
  pins(count: number, means: Means): SceneOverlay
}

const kindOf = (k: string): ScenePlace['kind'] =>
  k === 'home' ? 'home' : k === 'work' ? 'work' : k === 'venue' || k === 'bar' || k === 'restaurant' || k === 'cafe' ? 'venue' : k === 'school' ? 'school' : k === 'transit' ? 'transit' : k === 'grocery' || k === 'pharmacy' || k === 'clinic' || k === 'library' ? 'errand' : 'other'

export async function devScenario(
  city: string,
  opts: { persona?: keyof typeof personas; means?: Means; depart?: number; seed?: number; home?: number } = {},
): Promise<DevScenario> {
  const offer = cityOffers.find((o) => o.id === city) ?? cityOffers[0]
  const [geo, world] = await Promise.all([
    fetch((import.meta.env?.BASE_URL ?? '/') + 'geo/' + offer.id + '.json').then((r) => r.json() as Promise<Geo>),
    loadWorld(offer.id),
  ])
  const metro = openMetro(offer, geo, world)
  const persona = personas[opts.persona ?? 'student']
  const opportunity = opportunities.find((o) => o.city === offer.id && o.pay.kind === 'hourly') ?? opportunities.find((o) => o.city === offer.id)!
  const means: Means = opts.means ?? 'transit'
  // The engine is being edited in parallel: if one home fails, try the others before giving up.
  const homes = [offer.id + '-home-' + (opts.home ?? 0), offer.id + '-home-0', offer.id + '-home-1', offer.id + '-home-2', ...metro.listings.slice(0, 5).map((l) => l.id)]
  let life: Life | null = null
  for (const home of homes) {
    try {
      life = live(metro, { persona, opportunity, home, mobility: { means, depart: opts.depart ?? 495, rideHail: true }, seed: opts.seed ?? 11 })
      break
    } catch (e) {
      console.warn('engine: live() failed for', home, (e as Error).message)
    }
  }
  // Fallback while live() fails for this city: one commute day routed by the engine's router, placed with `locate`.
  if (!life) {
    const home = metro.byId.get(homes[1]) ?? metro.listings[0]
    const homePlace = { id: 'home', kind: 'home' as const, name: home.name, point: home.point, node: home.node, source: 'listing' as const }
    const out = metro.router.journey(home.node, metro.work.node, opts.depart ?? 495, means)
    const back = metro.router.journey(metro.work.node, home.node, 1050, means)
    const act = (kind: string, start: number, end: number, place: typeof homePlace | typeof metro.work, extra = {}) =>
      ({ kind, start, end, label: kind, place, outdoors: 0, nature: false, company: 'alone', ...extra }) as LifeDay['activities'][number]
    const day = {
      index: 1,
      date: '2026-06-02',
      weekday: 1,
      weather: { sky: 'clear', high: 20 },
      activities: [
        act('sleep', 0, 450, homePlace),
        act('personal', 450, out.start, homePlace),
        act('travel', out.start, out.end, metro.work, { from: homePlace, journey: out }),
        act('work', out.end, 1050, metro.work),
        act('travel', 1050, back.end, homePlace, { from: metro.work, journey: back }),
        act('leisure', back.end, 1440, homePlace),
      ],
    } as unknown as LifeDay
    life = { days: Array.from({ length: 91 }, (_, i) => ({ ...day, index: i })) } as unknown as Life
    console.warn('engine: using a routed fallback day for', offer.id)
  }
  const start = life.days[0].date ?? '2026-06-01'
  const routesOf = (d: LifeDay, minute: number): SceneRoute[] => {
    const acts = d.activities.filter((a) => a.journey)
    const current = acts.findIndex((a) => a.end > minute)
    return acts.flatMap((a, i) =>
      a.journey!.legs.filter((l) => l.path.points.length > 1).map((l) => ({ path: l.path, via: l.via, active: i === current })),
    )
  }
  const placesOf = (d: LifeDay): ScenePlace[] => {
    const seen = new Map<string, ScenePlace>()
    for (const a of d.activities) {
      const p = a.place
      if (!seen.has(p.id)) seen.set(p.id, { id: p.id, kind: kindOf(p.kind), name: p.name, point: p.point })
    }
    const order = ['home', 'work']
    return [...seen.values()].sort((a, b) => {
      const ia = order.indexOf(a.kind),
        ib = order.indexOf(b.kind)
      return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib)
    })
  }
  return {
    metro,
    life: life!,
    input(day, minute, extra = {}) {
      const days = life!.days
      const d = days[Math.max(0, Math.min(days.length - 1, day - 1))]
      const at = locate(d, minute)
      return {
        net: metro.net,
        geo,
        world,
        day,
        start,
        minute,
        wet: extra.wet ?? (d.weather.sky === 'rain' || d.weather.sky === 'storm'),
        presence: { point: at.point, ahead: at.ahead, via: at.via, action: at.action, wait: at.wait },
        routes: routesOf(d, minute),
        places: placesOf(d),
        overlays: extra.overlays,
      }
    },
    reach(limit, m) {
      const f = metro.router.field(metro.work.node, m, { toward: true, at: 510 })
      const points: [number, number][] = [],
        minutes: number[] = []
      metro.router.nodes.forEach((p, i) => {
        if (f[i] <= limit * 1.8) {
          points.push(p)
          minutes.push(f[i])
        }
      })
      return { kind: 'reach', id: 'reach-' + m + '-' + limit, points, minutes, limit }
    },
    pins(count, m) {
      const s = search(metro.listings, metro.router, { commute: { to: metro.work.node, means: m }, limit: count })
      return {
        kind: 'pins',
        id: 'pins',
        points: s.matches.map((x) => x.listing.point),
        scores: s.matches.map((x) => x.score),
        selected: 0,
      }
    },
  }
}
