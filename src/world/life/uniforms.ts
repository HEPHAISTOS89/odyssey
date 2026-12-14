import * as T from 'three'
import type { EnvUniforms } from '../env/patch'

/** Street lamps lighting street-life surfaces after dark with their full photometry (diffuse, specular, any
 * orientation): the nearest few as uniforms, evaluated only in street-life shaders (scene lights would make every
 * material in the city pay for them). Every other lamp, and the light spilling from shopfronts, reaches the same
 * shaders through the light field (`lifeField`). */
export const LAMPS = 8

/** Uniforms shared by every street-life material; one object per StreetLife, updated once a frame. */
export interface LifeUniforms {
  /** Wall-clock seconds; blinkers, idle sway, rain. */
  lifeTime: T.IUniform<number>
  /** 0 dry … 1 soaked; lowers roughness and darkens paint and asphalt. */
  lifeWet: T.IUniform<number>
  /** 0 day … 1 night (1 − frame.daylight); scales lamps that only glow after dark. */
  lifeNight: T.IUniform<number>
  /** Nearest street lamps: xyz luminaire position, w intensity (0 = off). */
  lifeLamp: T.IUniform<T.Vector4[]>
  /** The traveler's headlights: [position + intensity, direction + cos half-angle] × 2. */
  lifeBeam: T.IUniform<T.Vector4[]>
  /** Light field: RGB horizontal illuminance at street level from every lamp not in `lifeLamp` and from lit
   * shopfronts, over the box `lifeFieldBox` (null when there is none). */
  lifeField?: T.IUniform<T.Texture | null>
  /** Ground box of `lifeField`: x and z of its west and north edges, 1 / span, and 1 when the field is on. */
  lifeFieldBox?: T.IUniform<T.Vector4>
  /** Colour of the city's street lamps (linear, luminance about 1): LED white-warm or sodium orange. */
  lifeLampColor?: T.IUniform<T.Color>
  /** The city's environment uniforms when the caller supplies them: materials then go through `patch()` (shadow
   * atlas, cloud shadows, aerial perspective, screen-space mirrors). Not a uniform itself. */
  env?: EnvUniforms | null
}
export function lifeUniforms(env?: EnvUniforms | null): LifeUniforms {
  return {
    lifeTime: { value: 0 },
    lifeWet: { value: 0 },
    lifeNight: { value: 0 },
    lifeLamp: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) },
    lifeBeam: { value: Array.from({ length: 4 }, () => new T.Vector4()) },
    lifeField: { value: null },
    lifeFieldBox: { value: new T.Vector4() },
    lifeLampColor: { value: new T.Color(1, 0.84, 0.64) },
    env: env ?? null,
  }
}
