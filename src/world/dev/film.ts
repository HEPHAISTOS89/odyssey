import type { Pose } from '../globe/flight'

/** Hooks for the product film (film/ at the repository root). Compiled in only with VITE_FILM=1 and active only when
 * the page starts with `?film` in its address; otherwise `film` is null and its call sites do nothing. The film drives the page on
 * a virtual clock (film/clock.js) and may set, frame by frame, a camera pose the product does not offer itself: a
 * slow push-in, a lateral drift, the limb of the Earth. Nothing here changes what the product computes or draws,
 * only where the camera stands. The film reads and writes it as `window.__film`. */

/** A city camera as CityView keeps it: what it looks at, how far, which way, how steep, the field of view. */
export interface CityPose {
  target: [number, number, number]
  distance: number
  yaw: number
  pitch: number
  fov: number
}
/** The parts of a city view the film reads and steers (CityView satisfies it). */
export interface Steerable {
  readonly profile: { id: string }
  target: { x: number; y: number; z: number; set(x: number, y: number, z: number): unknown }
  distance: number
  yaw: number
  pitch: number
  fov: number
  operation: string
  ground: { height(x: number, z: number): number }
}

export interface Film {
  /** The globe, once it has computed a pose (read-only for the film; the product owns it). */
  globe: unknown
  /** City views in the order the last frame drew them. */
  views: Steerable[]
  /** Centre the orbit view in the frame (the product sets it right of centre, beside the landing's copy). */
  center: boolean
  /** Overrides fields of the orbit view's pose while set. */
  globePose: Partial<Pose> | null
  /** Replaces a city view's camera while set, by city id, or '*' for every view. */
  cityPose: Record<string, CityPose | undefined>
  /** The last orbit pose the product computed, before any film change. */
  lastGlobePose: Pose | null
  /** The interface's simulation clock, when the interface registers it (src/ui/clock.ts): the film sets fractional
   * minutes through it for a smooth time-lapse, where the time slider moves by whole minutes. */
  clock: { get(): { day: number; minute: number; playing: boolean }; set(change: { day?: number; minute?: number; playing?: boolean }): void } | null
  /** Called with every orbit pose the product computes; returns the pose to draw. */
  orbit(globe: unknown, pose: Pose): Pose
  /** Called once per city view per frame, after the product has moved its camera and before it is placed. */
  steer(view: Steerable): void
}

function create(): Film {
  let drawing: Steerable[] = []
  const f: Film = {
    globe: null,
    views: [],
    center: false,
    globePose: null,
    cityPose: {},
    lastGlobePose: null,
    clock: null,
    orbit(globe, pose) {
      f.globe = globe
      f.lastGlobePose = pose
      const p = f.center ? { ...pose, cx: 0.5, cy: 0.5 } : pose
      return f.globePose ? { ...p, ...f.globePose } : p
    },
    steer(view) {
      // a view drawn a second time starts a new frame
      if (drawing.includes(view)) drawing = []
      drawing.push(view)
      if (drawing.length >= f.views.length || !f.views.includes(view)) f.views = drawing.slice()
      const pose = f.cityPose[view.profile.id] ?? f.cityPose['*']
      if (!pose) return
      view.target.set(pose.target[0], pose.target[1], pose.target[2])
      view.distance = pose.distance
      view.yaw = pose.yaw
      view.pitch = pose.pitch
      view.fov = pose.fov
    },
  }
  ;(window as { __film?: Film }).__film = f
  return f
}

/** Built in only when the bundle is built with VITE_FILM=1 (film/shoot.mjs does); the product's own build has none of
 * this code. Even then it stays off unless the page starts with `?film`. */
export const film: Film | null = import.meta.env.VITE_FILM && new URLSearchParams(location.search).has('film') ? create() : null
