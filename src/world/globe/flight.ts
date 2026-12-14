import * as T from 'three'
import type { XY } from '../../model/offers'
import { EARTH_KM, course, earth, frame, lonLat, travel, type V3 } from './astro'

const rad = Math.PI / 180
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x: number) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
const smoother = (x: number) => {
  x = clamp(x)
  return x * x * x * (x * (6 * x - 15) + 10)
}
const turn = (a: number, b: number, t: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * t

/** A camera above the planet: ground point under it, altitude, and attitude in the local horizon frame. */
export interface Pose {
  at: XY
  /** Kilometres above the sphere. */
  altitude: number
  /** Degrees clockwise from north. */
  heading: number
  /** Degrees above the horizon; -90 looks straight down. */
  pitch: number
  roll: number
  /** Vertical field of view, degrees. */
  fov: number
  /** Screen position of the optical centre, 0…1 (the orbit view sits right of centre on wide screens). */
  cx: number
  cy: number
}
export interface Path {
  start: Pose
  target: XY
  heading: number
  end: Pose
}
export interface Approach {
  /** Final heading in degrees. By default the sun stays behind the camera's shoulder (side-lit city, no glare);
   * at night, the direction of travel from the start view. */
  heading?: number
  /** Sun azimuth (degrees clockwise from north) and elevation at the target, for the default heading. */
  sun?: { azimuth: number; elevation: number }
  /** Final altitude, km. */
  altitude?: number
  /** Final pitch, degrees. */
  pitch?: number
  fov?: number
}

/** Central angle (radians) from the camera's nadir to where its optical axis meets the ground. */
export function sight(altitude: number, pitch: number) {
  const r = EARTH_KM + altitude,
    k = Math.max(0.5, -pitch) * rad
  const q = EARTH_KM * EARTH_KM - r * r * Math.cos(k) ** 2
  if (q <= 0) return Math.acos(EARTH_KM / r)
  const t = r * Math.sin(k) - Math.sqrt(q)
  return Math.atan2(t * Math.cos(k), r - t * Math.sin(k))
}

export function plan(start: Pose, target: XY, options: Approach = {}): Path {
  const back = course(target, start.at)
  const travel = back.angle > 0.035 ? (back.bearing + 180) % 360 : 20
  let heading = options.heading ?? travel
  if (options.heading === undefined && options.sun && options.sun.elevation > -4) {
    const away = options.sun.azimuth + 180
    const left = away - 50,
      right = away + 50
    const off = (a: number) => Math.abs(((((a - travel) % 360) + 540) % 360) - 180)
    heading = (off(left) < off(right) ? left : right + 360) % 360
  }
  const path: Path = { start, target, heading, end: start }
  path.end = {
    ...sample(
      {
        ...path,
        end: {
          ...start,
          altitude: options.altitude ?? 2.4,
          pitch: options.pitch ?? -21,
          fov: options.fov ?? 52,
        },
      },
      1,
    ),
  }
  return path
}

const slerp = (a: V3, b: V3, t: number): V3 => {
  const va = new T.Vector3(...a),
    vb = new T.Vector3(...b)
  const angle = va.angleTo(vb)
  if (angle < 1e-7) return b
  const s = Math.sin(angle)
  const out = va.multiplyScalar(Math.sin((1 - t) * angle) / s).add(vb.multiplyScalar(Math.sin(t * angle) / s))
  return [out.x, out.y, out.z]
}

/** Pose along the descent, p = 0 at the orbit view and 1 a few kilometres above the city. Altitude falls
 * exponentially; the camera tilts from nadir toward the horizon as it falls through 3000 km, turns onto its approach
 * heading and banks into the turn, then glides in and settles. */
export function sample(path: Path, p: number): Pose {
  const { start, end, target } = path
  const altitude = Math.exp(
    Math.log(start.altitude) + (Math.log(end.altitude) - Math.log(start.altitude)) * smoother(p),
  )
  const lh = Math.log(altitude)
  const t1 = smooth((Math.log(3000) - lh) / (Math.log(3000) - Math.log(350)))
  const t2 = smooth((Math.log(350) - lh) / (Math.log(350) - Math.log(end.altitude)))
  const pitch = -90 + 58 * t1 + (end.pitch + 32) * t2
  const w = smooth(t1 * 1.35)
  const heading = turn(start.heading, path.heading, w)
  // The last quarter glides 3 km toward the city so the camera is still moving as it settles.
  const glide = (3 * (1 - smooth((p - 0.72) / 0.28))) / EARTH_KM
  const aim = travel(target, heading + 180, sight(altitude, pitch) + glide)
  const at = lonLat(slerp(earth(start.at), earth(aim), smooth(p / 0.5)))
  // Bank into the turn: proportional to the turn rate, at most 9 degrees.
  const dw = smooth(t1 * 1.35 + 0.02) - w
  const swing = ((((path.heading - start.heading) % 360) + 540) % 360) - 180
  const roll = clamp(-swing * dw * 4, -9, 9) * Math.sin(Math.PI * w)
  const k = smooth(p / 0.32)
  return {
    at,
    altitude,
    heading: ((heading % 360) + 360) % 360,
    pitch,
    roll,
    fov: start.fov + (end.fov - start.fov) * (0.55 * t1 + 0.45 * t2),
    cx: start.cx + (0.5 - start.cx) * k,
    cy: start.cy + (0.5 - start.cy) * k,
  }
}

const m = new T.Matrix4(),
  x = new T.Vector3(),
  y = new T.Vector3(),
  z = new T.Vector3()
/** Puts a three.js camera at a pose; world units are Earth radii (6360 km). */
export function place(pose: Pose, camera: T.PerspectiveCamera, w: number, h: number) {
  const f = frame(pose.at)
  const north = new T.Vector3(...f.north),
    east = new T.Vector3(...f.east),
    up = new T.Vector3(...f.up)
  const hd = pose.heading * rad,
    pt = pose.pitch * rad,
    rl = pose.roll * rad
  const forward = north.clone().multiplyScalar(Math.cos(hd)).addScaledVector(east, Math.sin(hd))
  const view = forward.clone().multiplyScalar(Math.cos(pt)).addScaledVector(up, Math.sin(pt))
  y.copy(forward).multiplyScalar(-Math.sin(pt)).addScaledVector(up, Math.cos(pt))
  x.crossVectors(view, y)
  y.multiplyScalar(Math.cos(rl)).addScaledVector(x, Math.sin(rl))
  x.crossVectors(view, y).normalize()
  y.normalize()
  z.copy(view).negate()
  m.makeBasis(x, y, z)
  camera.quaternion.setFromRotationMatrix(m)
  camera.position.copy(up).multiplyScalar(1 + pose.altitude / EARTH_KM)
  camera.fov = pose.fov
  camera.near = clamp((pose.altitude / EARTH_KM) * 0.25, 2e-6, 0.03)
  camera.far = 120
  camera.aspect = w / h
  camera.setViewOffset(w, h, w * (0.5 - pose.cx), h * (0.5 - pose.cy), w, h)
  camera.updateMatrixWorld()
}
