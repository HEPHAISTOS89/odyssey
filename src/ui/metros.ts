import type { Geo } from '../model/offers'
import { openMetro, type Metro } from '../model/metro'
import { loadWorld } from '../model/world'
import { cityById } from './catalog'

import { readyMetros as ready, peekMetro } from './metro-cache'

const metros = new Map<string, Promise<Metro>>()
/** Loads a city's street graph, terrain pack and synthetic listings once per session (main thread and worker). */
export function loadMetro(city: string): Promise<Metro> {
  let p = metros.get(city)
  if (!p) {
    const entry = cityById(city)
    if (!entry) return Promise.reject(Error('Unknown city ' + city))
    p = Promise.all([
      fetch((import.meta.env?.BASE_URL ?? '/') + 'geo/' + city + '.json').then((r) => {
        if (!r.ok) throw Error('No street data for ' + entry.name)
        return r.json() as Promise<Geo>
      }),
      loadWorld(city),
    ]).then(([geo, world]) => {
      const m = openMetro(entry.offer, geo, world)
      ready.set(city, m)
      return m
    })
    p.catch(() => metros.delete(city))
    metros.set(city, p)
  }
  return p
}
export { peekMetro }
