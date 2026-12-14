// Shared by the shot list, the shoot and the edit: the bar grid, easing and camera interpolation.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const FPS = 60
export const root = fileURLToPath(new URL('..', import.meta.url))
export const cues = JSON.parse(readFileSync(new URL('score/out/cues.json', import.meta.url), 'utf8'))
/** Frames per bar (120 at 120 BPM) and per beat. */
export const BAR = cues.framesPerBar
export const BEAT = BAR / cues.beatsPerBar
export const TOTAL = (cues.totalSamples / cues.sampleRate) * FPS
/** Frame of bar `b` (1-based), beat `beat` (1-based, fractional allowed). */
export const at = (b, beat = 1) => Math.round((b - 1) * BAR + (beat - 1) * BEAT)

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
/** Smooth start and stop (quintic), and the one-sided versions for moves that begin or end in motion. */
export const ease = {
  linear: (t) => clamp(t),
  inOut: (t) => ((t = clamp(t)), t * t * t * (t * (t * 6 - 15) + 10)),
  out: (t) => 1 - (1 - clamp(t)) ** 3,
  in: (t) => clamp(t) ** 3,
  // a gentle S for type: cubic in-out
  soft: (t) => ((t = clamp(t)), t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
}
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

/** City camera pose (CityView's own terms): target [x,y,z] in metres, distance, yaw, pitch (radians), fov (deg). */
export function lerpCity(a, b, t) {
  return {
    target: a.target.map((v, i) => mix(v, b.target[i], t)),
    distance: Math.exp(mix(Math.log(a.distance), Math.log(b.distance), t)),
    yaw: turn(a.yaw, b.yaw, t),
    pitch: mix(a.pitch, b.pitch, t),
    fov: mix(a.fov, b.fov, t),
  }
}
/** A pose moved relative to another: `dy` raises the target, `along`/`across` slide it in the camera's heading frame,
 * `zoom` scales the distance, `yaw`/`pitch`/`fov` add. */
export function offset(p, { along = 0, across = 0, dy = 0, zoom = 1, yaw = 0, pitch = 0, fov = 0 } = {}) {
  // CityView places the camera at target + (sin yaw, ·, cos yaw) * distance: forward is the opposite direction
  const fx = -Math.sin(p.yaw),
    fz = -Math.cos(p.yaw)
  const rx = -fz,
    rz = fx
  return {
    target: [p.target[0] + fx * along + rx * across, p.target[1] + dy, p.target[2] + fz * along + rz * across],
    distance: p.distance * zoom,
    yaw: p.yaw + yaw,
    pitch: p.pitch + pitch,
    fov: p.fov + fov,
  }
}
/** Globe pose: lon/lat in degrees, altitude km, heading/pitch/roll degrees, fov degrees, cx/cy screen centre. */
export function lerpGlobe(a, b, t) {
  const out = { ...a }
  for (const k of ['heading', 'pitch', 'roll', 'fov', 'cx', 'cy']) if (k in a && k in b) out[k] = mix(a[k], b[k], t)
  if (a.altitude && b.altitude) out.altitude = Math.exp(mix(Math.log(a.altitude), Math.log(b.altitude), t))
  if (a.at && b.at) out.at = [a.at[0] + ((((b.at[0] - a.at[0]) % 360) + 540) % 360 - 180) * t, mix(a.at[1], b.at[1], t)]
  return out
}

/** Where the film keeps what it can rebuild: the product built for filming and the encoder's segments. On the
 * system's temporary folder by default, so sustained writes stay off the project's own drive. */
export const scratch = (process.env.FILM_SCRATCH ?? (await import('node:os')).tmpdir() + '/odyssey-film') + '/'
