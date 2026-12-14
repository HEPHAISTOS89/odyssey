import * as T from 'three'
import { loadWorld } from '../../model/world'
import type { XY } from '../../model/offers'

/** The 80 km regional pack under the end of a descent: land-cover picture, relief and water. */
export interface Region {
  center: XY
  /** Side length, km. */
  span: number
  /** Grid spacing, metres. */
  cell: number
  n: number
  color: T.Texture | null
  /** Aerial photograph on the same 80 km frame (widest imagery level); null when the city has none. The land-cover
   * picture stays the source for classification (built-up land, lamps, water), the photograph only colours land. */
  photo: T.Texture | null
  height: T.DataTexture
  mask: T.DataTexture
  dispose(): void
}

/** Resolves to null when the pack, a grid or the picture is missing; the globe then keeps its global textures. */
export async function loadRegion(city: string, anisotropy: number, base = (import.meta.env?.BASE_URL ?? '/') + 'geo/'): Promise<Region | null> {
  const world = await loadWorld(city, base)
  if (!world) return null
  const { pack, region, mask } = world
  const n = region.n
  const metres = new Uint16Array(n * n)
  for (let i = 0; i < n * n; i++)
    metres[i] = T.DataUtils.toHalfFloat(region.min + (region.data[i] / 65535) * (region.max - region.min))
  const grid = (data: Uint16Array | Uint8Array, type: T.TextureDataType) => {
    const t = new T.DataTexture(data, n, n, T.RedFormat, type)
    t.minFilter = t.magFilter = T.LinearFilter
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping
    t.needsUpdate = true
    return t
  }
  const height = grid(metres, T.HalfFloatType),
    water = grid(mask, T.UnsignedByteType)
  let color: T.Texture | null = null
  try {
    color = await new T.TextureLoader().loadAsync(base + pack.region.color)
    color.colorSpace = T.SRGBColorSpace
    color.flipY = false
    color.anisotropy = anisotropy
    color.wrapS = color.wrapT = T.ClampToEdgeWrapping
    color.needsUpdate = true
  } catch {
    color = null
  }
  let photo: T.Texture | null = null
  const wide = world.ortho?.levels[2]?.file
  if (wide) {
    try {
      photo = await new T.TextureLoader().loadAsync(base + wide)
      photo.colorSpace = T.SRGBColorSpace
      photo.flipY = false
      photo.anisotropy = anisotropy
      photo.wrapS = photo.wrapT = T.ClampToEdgeWrapping
      photo.needsUpdate = true
    } catch {
      photo = null
    }
  }
  return {
    center: pack.center,
    span: pack.region.span / 1000,
    cell: pack.region.span / (n - 1),
    n,
    color,
    photo,
    height,
    mask: water,
    dispose() {
      height.dispose()
      water.dispose()
      color?.dispose()
      photo?.dispose()
    },
  }
}
