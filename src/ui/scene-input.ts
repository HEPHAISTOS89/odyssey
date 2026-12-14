import type { Metro, Place } from '../model/metro'
import { locate, type Life, type LifeDay } from '../model/life'
import type { SceneInput, SceneOverlay, ScenePlace, SceneRoute } from '../world/scene'

/** Builds the frozen 3D contract (src/world/scene.ts) from the engine. The 3D layer never sees the engine. */

const kindOf = (p: Place): ScenePlace['kind'] => {
  switch (p.kind) {
    case 'home':
    case 'work':
    case 'venue':
    case 'school':
    case 'transit':
      return p.kind
    case 'grocery':
    case 'pharmacy':
    case 'clinic':
    case 'library':
    case 'cafe':
    case 'restaurant':
    case 'bar':
      return 'errand'
    default:
      return 'other'
  }
}
const glyphs: Partial<Record<Place['kind'], string>> = {
  home: 'Home',
  work: 'Work',
  venue: 'Evening',
  grocery: 'Grocery',
  gym: 'Gym',
  cafe: 'Café',
  restaurant: 'Food',
  bar: 'Bar',
  park: 'Park',
  school: 'School',
  clinic: 'Clinic',
  pharmacy: 'Pharmacy',
  library: 'Library',
  transit: 'Stop',
}
const placeKind = new Map<string, Place['kind']>()
/** Short tag for a place label: what kind of place it is. */
export const glyphOf = (id: string) => glyphs[placeKind.get(id) ?? 'home'] ?? 'Place'
/** "Capitol Hill · Shared loft" → "Capitol Hill"; "Studio, 39 m², …" → "Studio". */
export const shortName = (name: string) => name.split(' · ')[0].split(',')[0]
const placeCache = new WeakMap<LifeDay, ScenePlace[]>()
/** Home, work, then every other place of the day in order of first visit. Stable for a given day. */
export function placesOf(day: LifeDay, workplace?: Place): ScenePlace[] {
  let out = placeCache.get(day)
  if (out) return out
  const seen = new Map<string, ScenePlace>()
  const add = (p: Place | undefined) => {
    if (!p || seen.has(p.id)) return
    placeKind.set(p.id, p.kind)
    seen.set(p.id, { id: p.id, kind: kindOf(p), name: p.kind === 'home' ? shortName(p.name) : p.name, point: p.point })
  }
  const home = day.activities.find((a) => a.place.kind === 'home')?.place
  // the office is drawn from the life's own workplace, also on remote days and weekends
  const work = workplace ?? day.activities.find((a) => a.place.kind === 'work')?.place
  add(home)
  add(work)
  for (const a of day.activities) {
    add(a.from)
    add(a.place)
  }
  out = [...seen.values()]
  placeCache.set(day, out)
  return out
}
const routeCache = new WeakMap<LifeDay, { legs: { path: SceneRoute['path']; via: SceneRoute['via']; j: number }[] }>()
export function routesOf(day: LifeDay, minute: number): SceneRoute[] {
  let cached = routeCache.get(day)
  if (!cached) {
    cached = { legs: day.journeys.flatMap((j, i) => j.legs.filter((l) => l.path.points.length > 1).map((l) => ({ path: l.path, via: l.via, j: i }))) }
    routeCache.set(day, cached)
  }
  let active = day.journeys.findIndex((j) => minute <= j.end)
  if (active < 0) active = day.journeys.length - 1
  return cached.legs.map((l) => ({ path: l.path, via: l.via, active: l.j === active }))
}

/** Panel-driven additions to a life's scene: overlays (isochrone, candidate pins) and a previewed trip. */
export interface SceneExtras {
  overlays?: SceneOverlay[]
  preview?: SceneRoute[] | null
}
const extras = new Map<string, SceneExtras>()
export const sceneExtras = {
  get: (id: string) => extras.get(id),
  set(id: string, value: SceneExtras | null) {
    if (value) extras.set(id, value)
    else extras.delete(id)
  },
}

/** `tint` colours this life's trajectories: the accent for the one life in view, the life's colour in parallel. */
export function sceneInput(metro: Metro, life: Life, dayIndex: number, minute: number, lifeId: string, tint?: number): SceneInput {
  const day = life.days[Math.max(0, Math.min(life.days.length - 1, dayIndex))]
  const at = locate(day, minute)
  const x = extras.get(lifeId)
  return {
    net: metro.net,
    geo: metro.geo,
    world: metro.world,
    day: day.index + 1,
    start: life.scenario.start,
    minute,
    wet: day.weather.sky === 'rain' || day.weather.sky === 'storm' || day.weather.sky === 'snow',
    presence: { point: at.point, ahead: at.ahead, via: at.via, action: at.action, wait: at.wait },
    routes: x?.preview ?? routesOf(day, minute),
    places: placesOf(day, life.work),
    overlays: x?.overlays,
    tint,
  }
}
