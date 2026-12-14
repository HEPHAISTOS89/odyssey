import { useSyncExternalStore } from 'react'

/** Coordinates the space-to-street hand-over between the globe (Orbit) and the city view (CityView).
 * down: the globe descends; when the city has drawn its first frame and the descent reaches the haze,
 * `handoff` turns true, the city starts `arrive()` and the globe fades out over it.
 * up: the city climbs (`depart()`), the globe fades in over the haze and climbs back to orbit. */
export interface Flight {
  direction: 'down' | 'up' | null
  city: string | null
  /** Globe descent progress, 0…1. */
  progress: number
  /** The city view exists and has rendered. */
  cityReady: boolean
  handoff: boolean
  /** The globe layer covers the screen (opacity 1) when true. */
  globeOver: boolean
}
type Listener = () => void
const listeners = new Set<Listener>()
let state: Flight = { direction: null, city: null, progress: 0, cityReady: false, handoff: false, globeOver: false }
export const flightStore = {
  get: () => state,
  set(change: Partial<Flight>) {
    const next = { ...state, ...change }
    if ((Object.keys(next) as (keyof Flight)[]).every((k) => next[k] === state[k])) return
    state = next
    listeners.forEach((l) => l())
  },
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}
export function useFlight<T>(select: (f: Flight) => T): T {
  return useSyncExternalStore(flightStore.subscribe, () => select(flightStore.get()))
}
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
