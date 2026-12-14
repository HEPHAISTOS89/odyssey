import { PNG } from 'pngjs'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { cached, USER_AGENT } from './fetch'
import type { TileId } from './frame'

/** Pinned so a rebuild reproduces the committed city files; `--snapshot latest` resolves the live TileJSON. */
export const DEFAULT_SNAPSHOT = '20261122_124456_pt'
export const OPENFREEMAP = 'https://tiles.openfreemap.org/planet'
export const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'

export async function resolveSnapshot(choice: string) {
  if (choice !== 'latest') return choice
  const r = await fetch(OPENFREEMAP, { headers: { 'User-Agent': USER_AGENT } })
  if (!r.ok) throw Error('TileJSON ' + r.status)
  const url: string = (await r.json()).tiles[0]
  const m = /planet\/([^/]+)\//.exec(url)
  if (!m) throw Error('Unexpected TileJSON tile URL ' + url)
  return m[1]
}

export async function vectorTile(snapshot: string, t: TileId): Promise<VectorTile | null> {
  const key = `openfreemap/${snapshot}/${t.z}/${t.x}/${t.y}.pbf`
  const bytes = await cached(`${OPENFREEMAP}/${snapshot}/${t.z}/${t.x}/${t.y}.pbf`, key)
  return bytes.length ? new VectorTile(new PbfReader(bytes)) : null
}

/** Terrarium tile decoded to metres (R·256 + G + B/256 − 32768), 256×256 row-major, row 0 north. */
export async function terrariumTile(t: TileId): Promise<Float32Array> {
  const bytes = await cached(`${TERRARIUM}/${t.z}/${t.x}/${t.y}.png`, `terrarium/${t.z}/${t.x}/${t.y}.png`)
  if (!bytes.length) throw Error(`Terrarium tile missing ${t.z}/${t.x}/${t.y}`)
  return decodeTerrarium(PNG.sync.read(Buffer.from(bytes)))
}

export function decodeTerrarium(png: { width: number; height: number; data: Uint8Array }) {
  const out = new Float32Array(png.width * png.height)
  for (let i = 0; i < out.length; i++) {
    const r = png.data[i * 4],
      g = png.data[i * 4 + 1],
      b = png.data[i * 4 + 2]
    out[i] = r * 256 + g + b / 256 - 32768
  }
  return out
}
