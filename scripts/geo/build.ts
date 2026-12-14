/** Odyssey geodata pipeline: one command per city pack.
 *
 *   npx tsx scripts/geo/build.ts --city seattle            one city into public/geo
 *   npx tsx scripts/geo/build.ts --all                     seattle, dallas, nyc
 *   npx tsx scripts/geo/build.ts --city sf --streets       also generate sf.json (new cities only)
 *   npx tsx scripts/geo/build.ts --ortho-only --all        only the aerial imagery, all five cities
 *   options: --out <dir>  --snapshot <id|latest>  --offline  --preview <dir>  --center lon,lat  --skip-ortho
 *
 * Inputs are OpenFreeMap z14/z12 vector tiles (pinned snapshot), AWS Terrain Tiles (Terrarium) and USGS NAIP
 * orthoimagery, fetched politely and cached under scripts/geo/.cache. Output is deterministic for a given cache. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { WorldPack } from '../../src/model/world'
import { CITIES, COMMITTED, LOCAL, POI_CAP, REGION } from './cities'
import { setOffline, stats } from './fetch'
import type { LonLat } from './frame'
import { renderRegion } from './landcover'
import { encodeIndexed } from './png'
import { selectPois, KINDS } from './pois'
import { previewGrid } from './preview'
import { buildOrtho } from './ortho'
import { matchRoads } from './roads'
import { DEFAULT_SNAPSHOT, resolveSnapshot } from './sources'
import { streets } from './streets'
import { encodeGrid, relief } from './terrain'
import { features } from './vector'

const { values } = parseArgs({
  options: {
    city: { type: 'string', multiple: true },
    all: { type: 'boolean' },
    out: { type: 'string', default: 'public/geo' },
    snapshot: { type: 'string', default: DEFAULT_SNAPSHOT },
    offline: { type: 'boolean' },
    preview: { type: 'string' },
    center: { type: 'string' },
    streets: { type: 'boolean' },
    'ortho-only': { type: 'boolean' },
    'skip-ortho': { type: 'boolean' },
  },
})
const orthoOnly = !!values['ortho-only']
const cities = values.all ? (orthoOnly ? Object.keys(CITIES) : COMMITTED) : (values.city ?? [])
if (orthoOnly && (values.streets || values['skip-ortho'])) throw Error('--ortho-only excludes --streets and --skip-ortho')
if (!cities.length) throw Error('Pass --city <name> (repeatable) or --all')
if (values.center && cities.length !== 1) throw Error('--center applies to exactly one --city')
setOffline(!!values.offline)
const out = resolve(values.out!)
mkdirSync(out, { recursive: true })
const snapshot = await resolveSnapshot(values.snapshot!)

for (const city of cities) {
  const center: LonLat | undefined = values.center
    ? (values.center.split(',').map(Number) as LonLat)
    : CITIES[city]
  if (!center || center.some((v) => !Number.isFinite(v))) throw Error('Unknown city ' + city + '; pass --center lon,lat')
  const t0 = performance.now()
  if (!values['skip-ortho']) {
    const ortho = await buildOrtho(city, center)
    const sizes: Record<string, number> = {}
    for (const [name, data] of ortho.files) {
      writeFileSync(join(out, name), data)
      sizes[name] = typeof data === 'string' ? Buffer.byteLength(data) : data.length
    }
    const total = Object.values(sizes).reduce((a, b) => a + b, 0)
    console.log(JSON.stringify({ city, ortho: { ms: Math.round(performance.now() - t0), bytes: total, files: sizes, ...ortho.stats, acquired: ortho.pack.acquired } }))
    if (orthoOnly) continue
  }
  const near = await features(snapshot, center, LOCAL.span, LOCAL.zoom, ['transportation', 'poi', 'water'], LOCAL.margin)
  const local = await relief(center, LOCAL.n, LOCAL.span, LOCAL.k, near)
  const far = await features(
    snapshot,
    center,
    REGION.span,
    REGION.zoom,
    ['water', 'landcover', 'landuse', 'transportation', 'aeroway'],
    REGION.margin,
  )
  const region = await relief(center, REGION.n, REGION.span, REGION.k, far)
  const picture = renderRegion(far, region, REGION.span, REGION.picture)

  let streetFile = join(out, city + '.json')
  if (values.streets) {
    if (COMMITTED.includes(city) && resolve(out) === resolve('public/geo'))
      throw Error(`Refusing to overwrite committed public/geo/${city}.json; pass --out <dir>`)
    const geo = await streets(snapshot, center)
    writeFileSync(streetFile, JSON.stringify(geo.geo))
    console.log(city, 'streets', JSON.stringify(geo.stats))
  } else if (!existsSync(streetFile)) streetFile = join('public/geo', city + '.json')
  const roads: LonLat[][] = JSON.parse(readFileSync(streetFile, 'utf8')).roads
  const match = matchRoads(center, roads, near)
  const { pois, found } = selectPois(center, LOCAL.span, near, POI_CAP)

  const dem = encodeGrid(local.grid),
    reg = encodeGrid(region.grid)
  const mask = new Uint8Array(region.coverage.length)
  region.coverage.forEach((c, i) => (mask[i] = Math.round(c * 255)))
  const png = encodeIndexed(picture.size, picture.size, picture.rgb)
  const pack: WorldPack = {
    version: 1,
    center,
    dem: { n: LOCAL.n, span: LOCAL.span, min: dem.min, max: dem.max, file: city + '.dem.bin' },
    region: {
      n: REGION.n,
      span: REGION.span,
      min: reg.min,
      max: reg.max,
      file: city + '.region.bin',
      mask: city + '.regionmask.bin',
      color: city + '.region.png',
    },
    roadClass: match.classes,
    pois,
  }
  const files: [string, Uint8Array | string][] = [
    [pack.dem.file, dem.bytes],
    [pack.region.file, reg.bytes],
    [pack.region.mask, mask],
    [pack.region.color, png],
    [city + '.world.json', JSON.stringify(pack)],
  ]
  let bytes = 0
  for (const [name, data] of files) {
    writeFileSync(join(out, name), data)
    bytes += typeof data === 'string' ? Buffer.byteLength(data) : data.length
  }
  if (values.preview) {
    mkdirSync(values.preview, { recursive: true })
    writeFileSync(join(values.preview, city + '.dem.preview.png'), previewGrid(local.grid, LOCAL.n, LOCAL.span, local.coverage))
    writeFileSync(join(values.preview, city + '.region.preview.png'), previewGrid(region.grid, REGION.n, REGION.span, region.coverage))
  }
  const kinds: Record<string, string> = {}
  for (const k of KINDS) kinds[k] = pois.filter((p) => p.k === k).length + '/' + (found[k] ?? 0)
  const classes = [0, 0, 0, 0, 0, 0]
  for (const c of match.classes) classes[c]++
  console.log(
    JSON.stringify({
      city,
      ms: Math.round(performance.now() - t0),
      bytes,
      files: Object.fromEntries(files.map(([n, d]) => [n, typeof d === 'string' ? Buffer.byteLength(d) : d.length])),
      dem: { zoom: local.zoom, min: dem.min, max: dem.max, voids: local.voids, bodies: local.bodies.slice(0, 4) },
      region: { zoom: region.zoom, min: reg.min, max: reg.max, voids: region.voids, bodies: region.bodies.slice(0, 6) },
      picture: picture.shares,
      roads: { ...match.stats, classes },
      pois: { total: pois.length, kinds },
    }),
  )
}
console.log('fetch', JSON.stringify({ snapshot, ...stats }))
