import * as T from 'three'
import { local, type Geo } from '../model/offers'
import type { World } from '../model/world'
import type { Ground } from './env/ground'
import { beacons, buildings, footprints, rooftops } from './env/buildings'
import { landmark } from './env/landmarks'
import { imagery, imageryHolder } from './env/imagery'
import { horizonMesh, paintGround, regionMesh, regionPicture, terrainMesh } from './env/land'
import type { EnvUniforms } from './env/patch'
import type { Tier } from './env/quality'
import type { CityProfile, Site } from './env/profile'
import { skyDome } from './env/sky'
import { plantTrees, vegetation } from './env/trees'

/** Objects on this layer are drawn in the far pass (own depth range): sky and regional terrain. */
export const FAR_LAYER = 5
/** Milliseconds spent per construction step, accumulated across views (diagnostics). */
export const timings: Record<string, number> = {}
/** Static shadow casters rendered into the city-wide sun atlas. */
export const ATLAS_LAYER = 3

/** Build the static city: terrain to the horizon, water, buildings, vegetation, landmark and sky. */
export function scenery(
  scene: T.Scene,
  o: Site,
  pr: CityProfile,
  geo: Geo,
  world: World | null,
  ground: Ground,
  env: EnvUniforms,
  compact: boolean,
  tier: Tier,
) {
  let t = performance.now()
  const lap = (name: string) => {
    const now = performance.now()
    timings[name] = (timings[name] ?? 0) + now - t
    t = now
  }
  // imagery uniforms must exist before any material that samples the photograph is built
  const photo = imagery(world, env, compact)
  scene.add(imageryHolder(env))
  const fps = footprints(geo, o.center, (o.landmarks ?? []).map((l) => local(o.center, l.point)), pr, ground, compact)
  lap('footprints')
  const paint = paintGround(geo, o, world, fps, compact)
  lap('paint')
  const picture = regionPicture(world)
  const land = terrainMesh(pr, ground, world, paint, env, picture)
  land.layers.enable(ATLAS_LAYER)
  scene.add(land)
  const region = regionMesh(world, env, paint.span, picture, pr)
  region.layers.set(FAR_LAYER)
  scene.add(region)
  const horizon = horizonMesh(world, env, picture)
  horizon.layers.set(FAR_LAYER)
  scene.add(horizon)
  lap('terrain')
  const facades = buildings(fps, env, compact)
  lap('buildings')
  scene.add(...facades.meshes)
  scene.add(rooftops(facades.equipment, env))
  if (facades.equipment.beacons.length) scene.add(beacons(facades.equipment, env))
  const trees = plantTrees(geo, o, pr, world, ground, fps, compact, tier.trees)
  lap('plant')
  scene.add(vegetation(trees, env, facades.uniforms))
  lap('trees')
  const icon = landmark(o, ground, env)
  if (icon) scene.add(icon.mesh, icon.beacon)
  const dome = skyDome(env, pr.ranges)
  dome.layers.set(FAR_LAYER)
  scene.add(dome)
  return {
    facade: facades.uniforms,
    landmark: icon ? { point: icon.point, height: icon.height, base: icon.base } : null,
    span: paint.span,
    imagery: photo,
  }
}
