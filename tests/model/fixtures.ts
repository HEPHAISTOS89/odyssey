import { existsSync, readFileSync } from 'node:fs'
import { decodeGrid, type World, type WorldPack } from '../../src/model/world'
import { offers } from '../../src/model/offers'
import { openMetro } from '../../src/model/metro'
import { geo, networks } from '../support'

const base = new URL('../../public/geo/', import.meta.url)
const bytes = (file: string) => {
  const b = readFileSync(new URL(file, base))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}
/** Node loader for a city's world pack; null when it is absent or incomplete (the engine then runs flat, no POIs). */
export function worldFromDisk(city: string): World | null {
  const file = new URL(city + '.world.json', base)
  if (!existsSync(file)) return null
  try {
    const pack: WorldPack = JSON.parse(readFileSync(file, 'utf8'))
    return {
      pack,
      dem: decodeGrid(pack.dem, bytes(pack.dem.file)),
      region: decodeGrid(pack.region, bytes(pack.region.file)),
      mask: new Uint8Array(bytes(pack.region.mask)),
    }
  } catch {
    return null
  }
}
export { geo, networks }
export const worlds = offers.map((o) => worldFromDisk(o.id))
/** City models with the world pack when present (terrain, road classes, real POIs). */
export const metros = offers.map((o, i) => openMetro(o, geo[i], worlds[i], { net: networks[i] }))
/** City models without a world pack: flat ground, unclassified roads, fallback places. */
export const flat = offers.map((o, i) => openMetro(o, geo[i], null, { net: networks[i] }))
