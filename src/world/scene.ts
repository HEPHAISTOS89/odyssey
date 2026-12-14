import type { Geo, XY } from '../model/offers'
import type { Network, Track, Transport } from '../model/graph'
import type { World } from '../model/world'

/** Everything a city view needs for one frame, independent of which simulation produced it.
 * The interface layer builds this from the engine (`live`, `locate`); the 3D layer only reads it. */
export interface SceneInput {
  net: Network
  geo: Geo
  world: World | null
  /** Day of the season, 1-based; with `start` it fixes the sun's date. */
  day: number
  /** ISO date of day 1; defaults to 1 June of the modelled year. */
  start?: string
  /** Simulated minutes from midnight. */
  minute: number
  /** Raining now. */
  wet: boolean
  /** Where the simulated person is and what they are doing (from the engine's `locate`). */
  presence: Presence
  /** The day's journeys to draw as trajectories; `active` marks the one in progress or next. */
  routes: SceneRoute[]
  /** Labelled places of the day (home, work, and wherever the schedule goes). Order is stable. */
  places: ScenePlace[]
  /** Optional overlays on the ground: an isochrone, candidate homes, a highlighted listing. */
  overlays?: SceneOverlay[]
  /** Colour of this life's trajectories (sRGB hex). Unset: the per-mode colours. */
  tint?: number
}
export interface Presence {
  point: XY
  ahead: XY
  via: Transport
  action: string
  wait: boolean
}
export interface SceneRoute {
  path: Track
  via: Transport
  active: boolean
}
export interface ScenePlace {
  id: string
  kind: 'home' | 'work' | 'venue' | 'errand' | 'school' | 'transit' | 'other'
  name: string
  point: XY
}
export type SceneOverlay =
  | { kind: 'reach'; id: string; points: XY[]; minutes: number[]; limit: number }
  | { kind: 'pins'; id: string; points: XY[]; selected?: number; scores?: number[] }

/** HTML elements the view positions each frame; the interface owns their content and style. */
export interface SceneLabels {
  traveler?: HTMLElement | null
  /** One element per entry of `SceneInput.places`, same order; missing entries are skipped. */
  places: (HTMLElement | null | undefined)[]
}
