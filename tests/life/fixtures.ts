import { readFileSync } from 'node:fs'
import { connect, type Network } from '../../src/model/graph'
import { offers, type Geo, type XY } from '../../src/model/offers'
import { decodeGrid, type World } from '../../src/model/world'

const root = new URL('../../public/geo/', import.meta.url)
const bytes = (file: string) => {
  const b = readFileSync(new URL(file, root))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
}
/** Node loader for the world pack (the browser one uses fetch); null when absent. */
export function world(city: string): World | null {
  try {
    const pack = JSON.parse(readFileSync(new URL(city + '.world.json', root), 'utf8'))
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
const cache = new Map<string, { net: Network; geo: Geo }>()
export function city(id: string) {
  let c = cache.get(id)
  if (!c) {
    const offer = offers.find((o) => o.id === id)!
    const geo: Geo = JSON.parse(readFileSync(new URL(id + '.json', root), 'utf8'))
    c = { net: connect(offer, geo), geo }
    cache.set(id, c)
  }
  return c
}
/** A closed ring road (radius r) with two short dead-end stubs so it has two junctions. */
export function ring(r = 160, points = 72): Network {
  const loop: XY[] = []
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    loop.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  loop[points] = loop[0]
  const stub = (a: number): XY[] => [
    [Math.cos(a) * r, Math.sin(a) * r],
    [Math.cos(a) * (r + 25), Math.sin(a) * (r + 25)],
  ]
  return { roads: [loop, stub(0), stub(Math.PI)] } as unknown as Network
}
