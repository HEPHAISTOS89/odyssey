import * as T from 'three'
import { local, type Geo } from '../../model/offers'
import type { Network } from '../../model/graph'
import type { World } from '../../model/world'
import type { Presence, SceneRoute } from '../scene'
import type { Ground } from '../env/ground'
import type { EnvUniforms } from '../env/patch'
import { buildStreets } from './roads'
import { Traffic } from './traffic'
import { Crowd } from './crowd'
import { vehicleDemand, walkerDemand } from './demand'
import { LAMP_I, Streetscape } from './streetscape'
import { Fleet } from './fleet'
import { People } from './people'
import { TravelerView } from './traveler'
import { Rain } from './weather'
import { LAMPS, lifeUniforms } from './uniforms'
import { profile } from '../env/profile'

/** Contract between the city environment (caller) and street life (implementation).
 * Everything that moves or stands at street level lives behind this one factory. */
export interface LifeContext {
  scene: T.Scene
  net: Network
  geo: Geo
  world: World | null
  ground: Ground
  /** Three-city comparison view: fewer instances, no close-range detail. */
  compact: boolean
  reducedMotion: boolean
  /** Share of ambient cars that are taxis (default 0.05). */
  taxis?: number
  /** The city's environment uniforms (Lighting.uniforms). When given, street-life materials go through `patch()`:
   * shadow atlas and cascades, cloud shadows, aerial perspective and screen-space mirrors on wet ground. */
  env?: EnvUniforms | null
}
export interface LifeFrame {
  /** Where the simulated person is and what they are doing; the traveler follows it exactly. */
  presence: Presence
  /** The day's journeys (for the parked car and the transit vehicle the traveler leaves). */
  routes: SceneRoute[]
  /** Simulated minutes from midnight; drives demand and lights. */
  minute: number
  /** Saturday or Sunday: weekend demand curves. */
  weekend: boolean
  /** Wall-clock seconds; drives ambient animation. */
  stamp: number
  delta: number
  camera: T.PerspectiveCamera
  target: T.Vector3
  distance: number
  street: boolean
  /** 0 night … 1 full day. */
  daylight: number
  wet: boolean
}
export interface TravelerState {
  position: T.Vector3
  /** Radians about +y, 0 looks along +z. */
  heading: number
  riding: boolean
  moving: boolean
  action: string
}
export interface StreetLife {
  traveler: TravelerState
  update(frame: LifeFrame): void
  dispose(): void
}

/** Per-frame cost and population, for profiling (not part of the contract). */
export interface LifeStats {
  ms: number
  avgMs: number
  vehicles: number
  near: number
  far: number
  walkers: number
  tiles: number
  /** Vehicles drawn in close detail (see-through cabin, detailed wheels); `near` counts them too. */
  close: number
  traffic: Traffic
  crowd: Crowd | null
  /** Milliseconds per part in the last frame. */
  parts: Record<string, number>
}
const statsOf = new WeakMap<StreetLife, LifeStats>()
export function lifeStats(life: StreetLife) {
  return statsOf.get(life)
}

/** Street life for one city. Ambient traffic and pedestrians are scenery (labelled as such in their
 * modules); the traveler follows the simulated presence exactly. */
export function createStreetLife(ctx: LifeContext): StreetLife {
  const { net, ground, compact } = ctx
  const u = lifeUniforms(ctx.env)
  // the city's lamp colour at unit luminance, as the terrain's own lamp field uses it from afar
  const [lr, lg, lb] = profile(net.offer.id, net.offer.center).lamp
  const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
  u.lifeLampColor?.value.setRGB(lr / lum, lg / lum, lb / lum)
  const streets = buildStreets(net, ctx.geo, ctx.world)
  let seed = 0
  for (const ch of net.offer.id) seed = (seed * 31 + ch.charCodeAt(0)) | 0
  const traffic = new Traffic(streets, { capacity: compact ? 450 : 2200, seed })
  const pois = ctx.world?.pack.pois ?? []
  const crowd = compact
    ? null
    : new Crowd(streets, { capacity: 900, seed: seed ^ 0x5bd1, pois, poiXY: pois.map((p) => local(net.offer.center, p.p)) })
  if (crowd) crowd.traffic = { clear: (j, leg) => traffic.legClear(j, leg), crossBusy: traffic.crossBusy }
  const scape = compact ? null : new Streetscape(streets, ground, net, u, ctx.geo)
  const fleet = new Fleet(traffic, streets, ground, u, scape?.parked ?? [], {
    compact,
    taxis: ctx.taxis ?? 0.05,
  })
  const people = crowd ? new People(crowd, ground, u) : null
  const traveler = new TravelerView(streets, ground, u)
  traveler.stops = scape?.stops ?? []
  const rain = compact ? null : new Rain(ground, u, 7000)
  const root = new T.Group()
  root.name = 'street-life'
  root.add(fleet.group, traveler.group)
  if (scape) root.add(scape.group)
  if (people) root.add(people.group)
  if (rain) root.add(rain.group)
  ctx.scene.add(root)
  // The light field is rendered on the GPU at the start of the frame's first render of the scene (the renderer is
  // not part of the frame contract); the hook chains whatever the scene had.
  const before = ctx.scene.onBeforeRender
  const dev: { scape: Streetscape | null; u: typeof u; renderer: T.WebGLRenderer | null } = { scape, u, renderer: null }
  const hook: typeof before = function (this: T.Object3D, ...args) {
    before.apply(this, args)
    dev.renderer = args[0]
    scape?.renderField(args[0])
  }
  if (scape) ctx.scene.onBeforeRender = hook
  // Light that falls on street-life surfaces after dark: the nearest street lamps and the traveler's headlights as
  // uniforms read by street-life shaders (lampGLSL), every other lamp and the shopfronts through the light field;
  // not scene lights, so the rest of the city's materials pay nothing for them.
  const near: number[][] = []
  const nearIds: number[] = []
  const none: number[] = []
  const dir = new T.Vector3()
  let started = false
  let wet = 0
  const stats: LifeStats = { ms: 0, avgMs: 0, vehicles: 0, near: 0, far: 0, walkers: 0, tiles: 0, close: 0, traffic, crowd, parts: {} }
  let mark = 0
  const lap = (name: string) => {
    const t = performance.now()
    stats.parts[name] = t - mark
    mark = t
  }
  const life: StreetLife = {
    traveler: traveler.state,
    update(f) {
      const t0 = performance.now()
      const reduced = ctx.reducedMotion
      const night = 1 - f.daylight
      wet += ((f.wet ? 1 : 0) - wet) * Math.min(1, f.delta * 0.5)
      u.lifeTime.value = reduced ? 0 : f.stamp
      u.lifeNight.value = night
      u.lifeWet.value = f.wet ? Math.max(wet, 0.6) : wet
      const weekend = f.weekend
      const cam = f.camera.position
      // Traffic: dense near the focus, sparse beyond; nothing pops in near the camera.
      traffic.demand = vehicleDemand(f.minute, weekend)
      traffic.wet = f.wet
      traffic.night = night > 0.7
      traffic.setFocus(f.target.x, f.target.z, Math.min(2600, Math.max(450, f.distance * 0.7)))
      traffic.setView(cam.x, cam.z, f.distance < 1200 ? 240 : 0)
      // From far away cars are a pixel or two: fewer of them, spread over a wider area.
      traffic.budget = compact ? 450 : f.distance < 900 ? 1600 : 850
      if (!started) {
        traffic.fill()
        started = true
      }
      if (!reduced) traffic.step(Math.min(f.delta, 0.1))
      mark = performance.now()
      stats.parts.traffic = mark - t0
      // Pedestrians only matter up close.
      const walkers = !!crowd && f.distance < 650
      if (crowd) {
        crowd.minute = f.minute
        crowd.weekend = weekend
        crowd.wet = f.wet
        crowd.demand = walkers ? walkerDemand(f.minute, weekend) : 0
        crowd.setFocus(f.target.x, f.target.z, Math.min(320, Math.max(170, f.distance * 1.1)))
        crowd.setView(cam.x, cam.z, walkers ? 70 : 0)
        if (walkers && crowd.count === 0) crowd.fill()
        if (!reduced || !walkers) crowd.step(Math.min(f.delta, 0.1))
      }
      if (people) {
        people.group.visible = walkers
        if (walkers) people.update(f.delta, reduced, f.camera.position)
      }
      lap('crowd')
      fleet.update({ camera: f.camera, near: f.distance < 900 ? 230 : 0, night, wet: f.wet, stamp: f.stamp })
      lap('fleet')
      // the nearest lamps are lit per pixel, chosen around a point a little ahead of the camera's focus so the ones
      // in view (and their streaks on a wet road) come first; the light field takes every other lamp
      const lit = !compact && night > 0.05 && f.distance < 420
      if (scape && lit) {
        dir.set(f.target.x - cam.x, 0, f.target.z - cam.z)
        const ahead = Math.min(14, dir.length())
        dir.normalize().multiplyScalar(ahead)
        scape.nearestLamps(f.target.x + dir.x, f.target.z + dir.z, LAMPS, near, nearIds)
      } else {
        near.length = 0
        nearIds.length = 0
      }
      const radius = f.distance < 760 ? Math.min(720, Math.max(320, f.distance * 1.6)) : 0
      if (scape) {
        scape.update(f.target.x, f.target.z, radius, traffic.time, 4)
        scape.light(f.target.x, f.target.z, Math.min(radius, 640), night, f.minute, u.lifeWet.value, lit ? nearIds : none)
      }
      lap('streets')
      traveler.update(f.presence, f.routes, f.minute, f.delta, f.stamp, reduced, night, f.wet)
      // From afar the person is below a pixel; the caller's marker stands in (saves ~15 draw calls).
      traveler.group.visible = f.distance < 900
      lap('traveler')
      const lamps = u.lifeLamp.value
      for (let i = 0; i < lamps.length; i++) {
        const p = lit ? near[i] : undefined
        if (p && i < near.length) lamps[i].set(p[0], p[1], p[2], LAMP_I * night)
        else lamps[i].w = 0
      }
      const b = traveler.beams
      const beam = u.lifeBeam.value
      for (let i = 0; i < 2; i++) {
        const on = b.on && lit
        beam[i * 2].w = on ? 90 * night : 0
        if (!on) continue
        const side = i ? 0.62 : -0.62
        beam[i * 2].set(b.x + b.dz * side, b.y, b.z - b.dx * side, 90 * night)
        dir.set(b.dx, b.dy - 0.1, b.dz).normalize()
        beam[i * 2 + 1].set(dir.x, dir.y, dir.z, Math.cos(0.42))
      }
      rain?.update(f.wet && f.distance < 600, f.camera, f.delta, f.daylight, reduced)
      lap('rain')
      stats.ms = performance.now() - t0
      stats.avgMs += (stats.ms - stats.avgMs) * 0.05
      stats.vehicles = traffic.count
      stats.near = fleet.nearCount
      stats.far = fleet.farCount
      stats.close = fleet.closeCount
      stats.walkers = walkers ? (crowd?.count ?? 0) : 0
      stats.tiles = scape?.visibleTiles ?? 0
    },
    dispose() {
      ctx.scene.remove(root)
      if (ctx.scene.onBeforeRender === hook) ctx.scene.onBeforeRender = before
      fleet.dispose()
      scape?.dispose()
      people?.dispose()
      traveler.dispose()
      rain?.dispose()
    },
  }
  statsOf.set(life, stats)
  // Non-enumerable handles for dev tooling (window.__cityViews[i].life.stats, .dev).
  Object.defineProperty(life, 'stats', { value: stats, enumerable: false })
  Object.defineProperty(life, 'dev', { value: dev, enumerable: false })
  return life
}
