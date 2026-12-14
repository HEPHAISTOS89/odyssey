import { elevationAt, type World } from '../../model/world'

/** The one height authority for everything drawn in a city: terrain mesh, buildings, roads,
 * vehicles, people, labels and cameras all ask here. Flat when the city has no world pack. */
export class Ground {
  readonly datum: number
  constructor(readonly world: World | null) {
    this.datum = world ? world.dem.min : 0
  }
  /** Rendered height (metres above the lowest point of the local terrain) at local [x east, z south]. */
  height(x: number, z: number) {
    return this.world ? elevationAt(this.world.dem, x, z) - this.datum : 0
  }
  /** Same datum, sampled from the 80 km context grid; use beyond the local terrain's edge. */
  far(x: number, z: number) {
    return this.world ? elevationAt(this.world.region, x, z) - this.datum : 0
  }
  /** Unit normal of the local terrain, from central differences over `step` metres. */
  normal(x: number, z: number, step = 12): [number, number, number] {
    const dx = this.height(x + step, z) - this.height(x - step, z),
      dz = this.height(x, z + step) - this.height(x, z - step)
    const l = Math.hypot(dx, 2 * step, dz)
    return [-dx / l, (2 * step) / l, -dz / l]
  }
}

/** Carriageway half-width in metres by road class (see WorldPack.roadClass); shared by the
 * painted ground texture and the close-range street geometry so they always agree. */
export const roadHalfWidth = [3.6, 4.6, 6.4, 9.5, 1.4, 1.8]
export const sidewalkWidth = 2.6
/** Classes that carry general traffic. */
export const drivable = [true, true, true, true, false, false]
