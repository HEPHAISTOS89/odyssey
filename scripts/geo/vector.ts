import { mapLimit } from './fetch'
import { bounds, local, tileLonLat, tilesCovering, type LonLat, type TileId } from './frame'
import { vectorTile } from './sources'

export type Props = Record<string, number | string | boolean>
/** One vector-tile feature in the local frame (metres). Polygons keep the tile's ring order and winding. */
export interface Feature {
  layer: string
  type: 1 | 2 | 3
  props: Props
  parts: [number, number][][]
  tile: TileId
}

/** Decode the named layers of every tile covering the square into local-frame features. */
export async function features(
  snapshot: string,
  center: LonLat,
  span: number,
  z: number,
  layers: string[],
  margin = 0,
): Promise<Feature[]> {
  const tiles = tilesCovering(bounds(center, span, margin), z)
  const decoded = await mapLimit(tiles, 4, (t) => vectorTile(snapshot, t))
  const out: Feature[] = []
  tiles.forEach((t, k) => {
    const vt = decoded[k]
    if (!vt) return
    for (const name of layers) {
      const layer = vt.layers[name]
      if (!layer) continue
      const scale = 1 / layer.extent
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i)
        if (f.type === 0) continue
        const parts = f.loadGeometry().map((ring) =>
          ring.map((p) => {
            const ll = tileLonLat(t.x + p.x * scale, t.y + p.y * scale, z)
            return local(center, ll)
          }),
        )
        out.push({ layer: name, type: f.type, props: f.properties, parts, tile: t })
      }
    }
  })
  return out
}

export const str = (p: Props, k: string) => (typeof p[k] === 'string' ? (p[k] as string) : '')
export const num = (p: Props, k: string) => (typeof p[k] === 'number' ? (p[k] as number) : 0)
