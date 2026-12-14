import * as T from 'three'
import { local, rng, type Geo, type XY } from '../../model/offers'
import { edgeKeep, type CityProfile, type Site } from './profile'
import type { World } from '../../model/world'
import type { Footprint } from './buildings'
import { roadHalfWidth, sidewalkWidth, type Ground } from './ground'
import { patch, type EnvUniforms } from './patch'

const clearGLSL = /* glsl */ `
uniform vec3 focus;
uniform float clearance;
float keepClear(vec3 c){
  if(clearance<=0.)return 1.;
  vec3 ray=focus-cameraPosition;
  float k=clamp(dot(c-cameraPosition,ray)/max(.01,dot(ray,ray)),0.,1.);
  float gap=distance(c,cameraPosition+k*ray);
  #ifdef USE_INSTANCING
  float r=max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)*.43);
  #else
  float r=1.;
  #endif
  return smoothstep(r+clearance*.55,r+clearance+1.5,gap);
}
`

/** Crown archetypes: round broadleaf (maple, linden, plane), oval (pear, hornbeam, eucalyptus), conifer (fir,
 * cedar, cypress), spreading (oak, elm, honey locust), palm. */
export const ROUND = 0,
  OVAL = 1,
  CONIFER = 2,
  SPREAD = 3,
  PALM = 4
const KINDS = 5

/** Street- and park-tree mix by city (share of each archetype), from municipal street-tree inventories in broad
 * strokes: Seattle's maples and Douglas firs, Dallas's live oaks and cedar elms, New York's London planes, pears
 * and honey locusts, San Francisco's planes, cypresses, eucalyptus and palms, Chicago's honey locusts and lindens. */
const MIX: Record<string, number[]> = {
  seattle: [0.42, 0.14, 0.32, 0.12, 0],
  dallas: [0.28, 0.16, 0.05, 0.47, 0.04],
  nyc: [0.38, 0.27, 0.03, 0.32, 0],
  sf: [0.32, 0.16, 0.16, 0.14, 0.22],
  chicago: [0.4, 0.2, 0.05, 0.35, 0],
}
export function treeMix(pr: CityProfile, lat: number) {
  const known = MIX[pr.id]
  if (known) return known
  const c = pr.conifer
  return lat < 34 ? [0.3, 0.15, c, 0.4 - c, 0.15] : [0.45 - c / 2, 0.2, c, 0.35 - c / 2, 0]
}

export interface Tree {
  x: number
  z: number
  y: number
  r: number
  h: number
  kind: number
  tone: number
}

/** Occupancy raster (buildings, carriageways, water) used to keep trees on open ground. */
function occupancy(geo: Geo, o: Site, fps: Footprint[], span: number, classes: number[] | null) {
  const n = 1400
  const c = document.createElement('canvas')
  c.width = c.height = n
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.setTransform(n / span, 0, 0, n / span, n / 2, n / 2)
  ctx.fillStyle = '#000'
  ctx.fillRect(-span / 2, -span / 2, span, span)
  ctx.fillStyle = '#f00'
  ctx.beginPath()
  for (const f of fps) {
    ctx.moveTo(f.p[0][0], f.p[0][1])
    for (const [x, z] of f.p) ctx.lineTo(x, z)
    ctx.closePath()
  }
  ctx.fill()
  ctx.beginPath()
  for (const w of geo.water) {
    const p = w.map((q) => local(o.center, q))
    if (!p.length) continue
    ctx.moveTo(p[0][0], p[0][1])
    for (const [x, z] of p) ctx.lineTo(x, z)
    ctx.closePath()
  }
  ctx.fill()
  ctx.strokeStyle = '#f00'
  ctx.lineCap = 'round'
  geo.roads.forEach((r, i) => {
    const k = classes ? classes[i] : 0
    ctx.lineWidth = roadHalfWidth[k] * 2 + 1
    ctx.beginPath()
    r.forEach((q, j) => {
      const [x, z] = local(o.center, q)
      if (j) ctx.lineTo(x, z)
      else ctx.moveTo(x, z)
    })
    ctx.stroke()
  })
  const img = ctx.getImageData(0, 0, n, n).data
  return (x: number, z: number) => {
    const i = Math.floor((x / span + 0.5) * n),
      j = Math.floor((z / span + 0.5) * n)
    if (i < 0 || j < 0 || i >= n || j >= n) return true
    return img[(j * n + i) * 4] > 60
  }
}

function inside(p: XY[], x: number, z: number) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c
  return c
}

/** Height and archetype for a crown of radius r (m), from a uniform `u`, by the city's mix: wide crowns are oaks and
 * planes, narrow ones pears, cypresses and palms. */
export function species(r: number, u: number, v: number, mix: number[]) {
  const w = mix.slice()
  if (r > 5.5) (w[OVAL] *= 0.3), (w[PALM] *= 0.1), (w[SPREAD] *= 1.6)
  if (r < 3) (w[SPREAD] *= 0.3), (w[OVAL] *= 1.5), (w[PALM] *= 1.6)
  const total = w.reduce((a, b) => a + b, 0)
  let acc = 0,
    kind = ROUND
  for (let k = 0; k < KINDS; k++) {
    acc += w[k] / total
    if (u < acc) {
      kind = k
      break
    }
  }
  const s = 0.85 + v * 0.3
  const h =
    kind === CONIFER ? (3.6 * r + 5) * s : kind === PALM ? (9 + 6 * v) : kind === SPREAD ? (1.55 * r + 4) * s : kind === OVAL ? (2.9 * r + 3) * s : (2.1 * r + 3.5) * s
  return { kind, h, r: kind === PALM ? Math.min(r, 3.4) : kind === CONIFER ? Math.min(r, 4.6) : r }
}

export function plantTrees(geo: Geo, o: Site, pr: CityProfile, world: World | null, ground: Ground, fps: Footprint[], compact: boolean, share: number) {
  const span = world?.dem.span ?? 5700
  const classes = world && world.pack.roadClass.length === geo.roads.length ? world.pack.roadClass : null
  const blocked = occupancy(geo, o, fps, span, classes)
  const r = rng(718)
  const mix = treeMix(pr, o.center[1])
  const trees: Tree[] = []
  const sites = world?.trees
  if (sites && sites.length >= 3) {
    // where the photograph shows canopy: a crown of the canopy's size at each site, the trunk nudged off the
    // carriageway or building it overhangs onto the nearest open ground within the crown
    // sites come ranked (big crowns first, some small ones mixed in): the budget is a prefix
    const budget = Math.round((compact ? 6000 : 18000) * share)
    const keep: number[] = []
    for (let k = 0; k < sites.length && keep.length < budget; k += 3) keep.push(k)
    const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
    for (const k of keep) {
      let x = sites[k],
        z = sites[k + 1]
      const cr = sites[k + 2]
      const u = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
      if (!edgeKeep(x, z, u) || Math.abs(x) > span / 2 - 20 || Math.abs(z) > span / 2 - 20) continue
      if (blocked(x, z)) {
        let moved = false
        for (const d of [2, 3.5, 5, Math.min(7, cr)])
          for (const [dx, dz] of dirs)
            if (!moved && !blocked(x + dx * d, z + dz * d)) {
              x += dx * d
              z += dz * d
              moved = true
            }
        if (!moved) continue
      }
      const s = species(cr, r(), r(), mix)
      trees.push({ x, z, y: ground.height(x, z), r: s.r, h: s.h, kind: s.kind, tone: r() })
    }
    return trees
  }
  const budget = Math.round((compact ? 6500 : 24000) * share)
  const add = (x: number, z: number, scale: number) => {
    if (!edgeKeep(x, z, Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1)) return
    if (Math.abs(x) > span / 2 - 20 || Math.abs(z) > span / 2 - 20 || blocked(x, z)) return
    const s = species(3.4 * scale * (0.7 + r() * 0.6), r(), r(), mix)
    trees.push({ x, z, y: ground.height(x, z), r: s.r, h: s.h, kind: s.kind, tone: r() })
  }
  // street trees on residential and collector streets, both sides
  geo.roads.forEach((road, i) => {
    const k = classes ? classes[i] : 0
    if (k > 2) return
    const pts = road.map((q) => local(o.center, q))
    const off = roadHalfWidth[k] + sidewalkWidth * 0.62
    const every = k === 2 ? 15 : 12
    for (let j = 1; j < pts.length; j++) {
      const [ax, az] = pts[j - 1],
        [bx, bz] = pts[j]
      const d = Math.hypot(bx - ax, bz - az)
      if (d < 8) continue
      const nx = (bz - az) / d,
        nz = -(bx - ax) / d
      for (let m = 4 + r() * 6; m < d - 3; m += every + r() * 8) {
        if (r() > (k === 0 ? 0.62 : 0.5)) continue
        const t = m / d
        const side = r() < 0.5 ? 1 : -1
        add(ax + (bx - ax) * t + nx * off * side, az + (bz - az) * t + nz * off * side, k === 0 ? 1 : 0.9)
      }
    }
  })
  // parks: clustered stands with open lawns between them
  for (const park of geo.parks) {
    const p = park.map((q) => local(o.center, q))
    if (p.length < 3) continue
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity
    for (const [x, z] of p) {
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      z0 = Math.min(z0, z)
      z1 = Math.max(z1, z)
    }
    const area = (x1 - x0) * (z1 - z0)
    const tries = Math.min(900, Math.round(area / 180))
    for (let t = 0; t < tries; t++) {
      const x = x0 + r() * (x1 - x0),
        z = z0 + r() * (z1 - z0)
      const cluster = Math.sin(x * 0.021 + o.center[0]) * Math.sin(z * 0.017) + Math.sin(x * 0.006 - z * 0.009)
      if (cluster < 0.15 || !inside(p, x, z)) continue
      add(x, z, 1.15)
    }
  }
  // gardens around detached houses
  for (const f of fps) {
    if (f.type !== 4 || r() > 0.75) continue
    for (let k = 0; k < 2; k++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(f.area) * 0.7 + 3 + r() * 5
      add(f.center[0] + Math.cos(a) * d, f.center[1] + Math.sin(a) * d, 1.05)
    }
  }
  // keep a stable, evenly thinned subset within budget
  if (trees.length > budget) {
    const step = trees.length / budget
    const kept: Tree[] = []
    for (let i = 0; i < budget; i++) kept.push(trees[Math.floor(i * step)])
    return kept
  }
  return trees
}

/** Foliage atlas, 4 cells of 256²: broadleaf cluster, needle spray, palm frond, fine-leaf cluster. The pixels are
 * drawn once per page with a seeded generator (transparent texels carry the mean leaf tone so mip-maps do not darken
 * the edges); each view wraps them in a texture of its own, which `disposeTree` frees with the view. */
const ATLAS = 512
let atlasPixels: Uint8Array | null = null
function foliageAtlas() {
  atlasPixels ??= drawAtlas()
  const t = new T.DataTexture(atlasPixels, ATLAS, ATLAS, T.RGBAFormat)
  t.colorSpace = T.SRGBColorSpace
  t.flipY = false
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
function drawAtlas() {
  const N = ATLAS,
    C = 256
  const c = document.createElement('canvas')
  c.width = c.height = N
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const rand = rng(4242)
  const leaf = (x: number, y: number, len: number, wid: number, a: number, l: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.fillStyle = `rgb(${l},${l},${l})`
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(wid, len * 0.45, 0, len)
    ctx.quadraticCurveTo(-wid, len * 0.45, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  // 0: broadleaf cluster, light from the upper left baked faintly into leaf tone
  const cluster = (ox: number, oy: number, count: number, size: number) => {
    ctx.strokeStyle = 'rgb(70,60,50)'
    ctx.lineWidth = 2
    for (let b = 0; b < 5; b++) {
      const a = rand() * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(ox + C / 2, oy + C / 2)
      ctx.lineTo(ox + C / 2 + Math.cos(a) * 80, oy + C / 2 + Math.sin(a) * 80)
      ctx.stroke()
    }
    for (let i = 0; i < count; i++) {
      const rr = Math.sqrt(rand()) * 108,
        a = rand() * Math.PI * 2
      const x = ox + C / 2 + Math.cos(a) * rr,
        y = oy + C / 2 + Math.sin(a) * rr
      const lit = 175 + 60 * (0.5 - (Math.cos(a) * rr + Math.sin(a) * rr) / 300) + rand() * 40 - 20
      leaf(x, y, size * (0.7 + rand() * 0.6), size * 0.42, rand() * Math.PI * 2, Math.max(120, Math.min(255, Math.round(lit))))
    }
  }
  cluster(0, 0, 230, 22)
  cluster(0, C, 420, 13)
  // 1: needle spray, a dense curtain of drooping twigs packed with short needles (the cone cards show it whole)
  for (let t = 0; t < 46; t++) {
    let x = C + 8 + rand() * (C - 16),
      y = rand() * 40 - 10
    const dir = (rand() - 0.5) * 0.9
    const len = 26 + Math.floor(rand() * 18)
    for (let s = 0; s < len; s++) {
      x += Math.sin(dir + s * 0.03) * 3
      y += 6
      if (y > C - 4) break
      for (const side of [-1, 1]) {
        const l = 140 + Math.round(rand() * 100)
        ctx.strokeStyle = `rgb(${l},${l},${l})`
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + side * (8 + rand() * 7), y + 6 + rand() * 5)
        ctx.stroke()
      }
    }
  }
  // 2: palm frond, a rib with leaflets tapering to the tip (base at the bottom of the cell)
  ctx.save()
  ctx.translate(C, C)
  ctx.strokeStyle = 'rgb(150,140,110)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(C / 2, C - 4)
  ctx.quadraticCurveTo(C / 2 + 8, C / 2, C / 2, 6)
  ctx.stroke()
  for (let s = 0; s < 46; s++) {
    const t = s / 46
    const y = C - 10 - t * (C - 20)
    const x = C / 2 + 8 * Math.sin(t * Math.PI) * (1 - t)
    const len = 95 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.95) + 10
    for (const side of [-1, 1]) {
      const l = 170 + Math.round(rand() * 70)
      ctx.strokeStyle = `rgb(${l},${l},${l})`
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + side * len * 0.5, y - len * 0.15, x + side * len, y + len * 0.35)
      ctx.stroke()
    }
  }
  ctx.restore()
  const img = ctx.getImageData(0, 0, N, N).data
  const data = new Uint8Array(img.length)
  for (let i = 0; i < img.length; i += 4) {
    const a = img[i + 3]
    data[i + 3] = a
    const v = a < 8 ? 190 : img[i]
    data[i] = data[i + 1] = data[i + 2] = v
  }
  return data
}

/** Leaf cards for one archetype in unit crown space (crown centre at the origin, radius 1, height 1 for conifers
 * and palms measured from the crown base). Normals point away from the crown's axis (soft volumetric light); `aShade`
 * carries depth into the crown for occlusion and `aSway` how freely the card moves in the wind. */
function crown(kind: number) {
  const pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    shade: number[] = [],
    sway: number[] = []
  const rand = rng(91 + kind * 17)
  const cell = (k: number) => [k === 1 || k === 2 ? 0.5 : 0, k === 3 || k === 2 ? 0.5 : 0]
  // card centred at c, spanning u and v (half extents), atlas cell k, normal n
  const card = (c: T.Vector3, u: T.Vector3, v: T.Vector3, k: number, n: T.Vector3, depth: number, free: number, bend = 0) => {
    const [cu, cv] = cell(k)
    const base = pos.length / 3
    const rows = bend ? 3 : 2
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 2; i++) {
        const s = i * 2 - 1,
          t = (j / (rows - 1)) * 2 - 1
        const p = c.clone().addScaledVector(u, s).addScaledVector(v, t)
        if (bend) p.y -= bend * (t + 1) * (t + 1) * 0.25
        pos.push(p.x, p.y, p.z)
        nor.push(n.x, n.y, n.z)
        // card bottom (t = −1) at the bottom row of its atlas cell (rows run top-down, flipY off)
        uv.push(cu + i * 0.5, cv + (1 - j / (rows - 1)) * 0.5)
        shade.push(depth)
        sway.push(free * (bend ? (t + 1) / 2 : 1))
      }
    const idx = (j: number, i: number) => base + j * 2 + i
    for (let j = 0; j < rows - 1; j++) indices.push(idx(j, 0), idx(j, 1), idx(j + 1, 0), idx(j, 1), idx(j + 1, 1), idx(j + 1, 0))
  }
  const indices: number[] = []
  const up = new T.Vector3(0, 1, 0)
  const tangent = (n: T.Vector3) => {
    const a = Math.abs(n.y) > 0.9 ? new T.Vector3(1, 0, 0) : up
    return new T.Vector3().crossVectors(a, n).normalize()
  }
  if (kind === CONIFER) {
    // a cone of crossed vertical sprays gives the silhouette from the street; drooping tiers fill it from above
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + 0.3
      const d = new T.Vector3(Math.cos(a), 0, Math.sin(a))
      const base = pos.length / 3
      const rows = 4
      for (let j = 0; j < rows; j++) {
        const f = j / (rows - 1)
        const y = 0.02 + f * 0.98
        const w = (1 - f) * 0.95 + 0.04
        for (const side of [-1, 1]) {
          const q = d.clone().multiplyScalar(w * side)
          pos.push(q.x, y - (1 - f) * 0.05, q.z)
          const n = new T.Vector3(q.x, 0.45, q.z).normalize()
          nor.push(n.x, n.y, n.z)
          uv.push(0.5 + (side > 0 ? 0.5 : 0), 0.5 - f * 0.5)
          shade.push(0.35 * (1 - f))
          sway.push(0.3 + f * 0.7)
        }
      }
      for (let j = 0; j < rows - 1; j++) {
        const i0 = base + j * 2
        indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2)
      }
    }
    const tiers = 4
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1)
      const y = 0.08 + f * 0.8
      const rad = (1 - f) * 0.95 + 0.08
      const count = Math.max(3, Math.round(5 * (1 - f) + 3))
      for (let s = 0; s < count; s++) {
        const a = ((s + rand() * 0.6 + t * 0.37) / count) * Math.PI * 2
        const out = new T.Vector3(Math.cos(a), 0, Math.sin(a))
        const c = out.clone().multiplyScalar(rad * 0.55).setY(y)
        const along = out.clone().multiplyScalar(rad * 0.55).setY(-0.05)
        const side = tangent(out).multiplyScalar(0.22 + rad * 0.28)
        const n = out.clone().multiplyScalar(0.8).setY(0.6).normalize()
        card(c, side, along, 1, n, 1 - rad, 0.6 + f * 0.4, 0.05)
      }
    }
  } else if (kind === PALM) {
    // fronds radiating from the crown top, arched down toward their tips
    const fronds = 13
    for (let s = 0; s < fronds; s++) {
      const a = ((s + rand() * 0.4) / fronds) * Math.PI * 2
      const rise = s % 3 === 0 ? 0.55 : s % 3 === 1 ? 0.2 : -0.15
      const out = new T.Vector3(Math.cos(a), rise, Math.sin(a)).normalize()
      const c = out.clone().multiplyScalar(0.5).setY(0.92 + out.y * 0.45)
      const v = out.clone().multiplyScalar(0.5)
      const u = tangent(new T.Vector3(out.x, 0, out.z)).multiplyScalar(0.36)
      card(c, u, v, 2, new T.Vector3(0, 1, 0).addScaledVector(out, 0.4).normalize(), 0.2, 1, 0.5)
    }
  } else {
    // broadleaf: cards over an ellipsoid shell and a few inside, facing outward with random roll
    const count = kind === SPREAD ? 24 : kind === OVAL ? 18 : 20
    const cellK = kind === OVAL ? 3 : 0
    const sy = kind === SPREAD ? 0.62 : kind === OVAL ? 1.55 : 0.95
    const sxz = kind === OVAL ? 0.72 : 1
    for (let s = 0; s < count; s++) {
      const shell = s < count * 0.78
      const yy = 1 - (2 * (s + 0.5)) / count
      const rr = Math.sqrt(1 - yy * yy)
      const a = s * 2.39996 + rand() * 0.4
      const dir = new T.Vector3(Math.cos(a) * rr, yy * 0.9 + 0.05, Math.sin(a) * rr).normalize()
      const depth = shell ? 0.62 + rand() * 0.25 : 0.25 + rand() * 0.3
      const c = new T.Vector3(dir.x * depth * sxz, dir.y * depth * sy, dir.z * depth * sxz)
      const n = new T.Vector3(c.x / (sxz * sxz), c.y / (sy * sy), c.z / (sxz * sxz)).normalize()
      const facing = n.clone().lerp(new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5), 0.35).normalize()
      const t1 = tangent(facing)
      const t2 = new T.Vector3().crossVectors(facing, t1)
      const roll = rand() * Math.PI
      const size = (kind === SPREAD ? 0.64 : 0.6) * (shell ? 1 : 0.85)
      const u = t1.clone().multiplyScalar(Math.cos(roll)).addScaledVector(t2, Math.sin(roll)).multiplyScalar(size * sxz)
      const v = t2.clone().multiplyScalar(Math.cos(roll)).addScaledVector(t1, -Math.sin(roll)).multiplyScalar(size * Math.min(1.25, sy))
      card(c, u, v, cellK, n, 1 - depth, shell ? 1 : 0.5)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('aShade', new T.Float32BufferAttribute(shade, 1))
  g.setAttribute('aSway', new T.Float32BufferAttribute(sway, 1))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

/** Trunk with three primary limbs reaching into the crown (broadleaf), a plain pole for conifers and palms. Unit
 * height to the crown base. */
function trunk(kind: number) {
  const parts: T.BufferGeometry[] = [new T.CylinderGeometry(kind === PALM ? 0.55 : 0.62, 1, 1, 6, 1, true).translate(0, 0.5, 0)]
  if (kind !== CONIFER && kind !== PALM)
    for (let k = 0; k < 3; k++) {
      const limb = new T.CylinderGeometry(0.25, 0.5, 0.9, 5, 1, true).translate(0, 0.45, 0)
      limb.rotateZ(0.55 + k * 0.08)
      limb.rotateY((k * Math.PI * 2) / 3 + 0.4)
      limb.translate(0, 0.92, 0)
      parts.push(limb)
    }
  const merged = mergeSimple(parts)
  parts.forEach((p) => p.dispose())
  return merged
}

function mergeSimple(list: T.BufferGeometry[]) {
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = []
  let base = 0
  for (const g of list) {
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
    }
    const index = g.index!
    for (let i = 0; i < index.count; i++) idx.push(base + index.getX(i))
    base += p.count
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  out.setIndex(idx)
  return out
}

/** Summer foliage albedo by archetype (linear RGB), four tones each; instance colours pick one and vary it. */
const GREENS: [number, number, number][][] = [
  [[0.1, 0.16, 0.045], [0.12, 0.17, 0.05], [0.085, 0.145, 0.045], [0.13, 0.165, 0.06]],
  [[0.095, 0.15, 0.055], [0.115, 0.16, 0.065], [0.09, 0.14, 0.06], [0.125, 0.155, 0.065]],
  [[0.045, 0.085, 0.045], [0.052, 0.092, 0.05], [0.04, 0.075, 0.042], [0.058, 0.09, 0.048]],
  [[0.085, 0.13, 0.045], [0.1, 0.14, 0.055], [0.08, 0.12, 0.045], [0.115, 0.145, 0.06]],
  [[0.11, 0.15, 0.055], [0.12, 0.155, 0.06], [0.1, 0.14, 0.05], [0.13, 0.16, 0.065]],
]

/** `sight` (focus, clearance) shrinks trees standing between the street camera and the traveller. */
export function vegetation(trees: Tree[], env: EnvUniforms, sight: EnvUniforms) {
  const group = new T.Group()
  const atlas = foliageAtlas()
  const leafMaterial = (key: string, kind: number) => {
    const m = new T.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, roughness: 0.78, side: T.DoubleSide, alphaToCoverage: true })
    return patch(m, env, {
      key,
      uniforms: sight,
      vertexPars: 'attribute float aShade;attribute float aSway;varying float vShade;varying float vHeight;uniform float stamp;uniform vec2 wind;' + clearGLSL,
      displace: /* glsl */ `
        vShade=aShade;
        vHeight=position.y;
        #ifdef USE_INSTANCING
        vec3 origin=instanceMatrix[3].xyz;
        float scaleY=length(instanceMatrix[1].xyz);
        #else
        vec3 origin=vec3(0.);
        float scaleY=1.;
        #endif
        transformed*=keepClear(origin);
        // the whole crown leans with the gusts, each card flutters on its own
        vec2 wd=length(wind)>.01?normalize(wind):vec2(.94,.34);
        float ph=origin.x*.043+origin.z*.061;
        float gust=.55+.45*sin(stamp*.37+ph*.3);
        float lean=(sin(stamp*1.05+ph)*.6+sin(stamp*1.9+ph*1.7)*.25+.5)*gust;
        float hy=max(0.,position.y+${kind === CONIFER || kind === PALM ? '0.' : '1.'});
        transformed.xz+=wd*lean*.035*hy*hy/max(scaleY,1.)*${kind === PALM ? '6.' : '3.'};
        float fl=sin(stamp*(5.3+aSway*2.)+dot(position,vec3(13.1,7.7,11.3))+ph);
        transformed+=normal*fl*.03*aSway;
      `,
      fragmentPars: 'varying float vShade;varying float vHeight;uniform float daylight;\n#define lightLum dot(cloudSun,vec3(.2,.7,.1))',
      surface: /* glsl */ `
        // crisp alpha-tested edges that keep their coverage in the distance (alpha sharpened by its own gradient)
        diffuseColor.a=clamp((diffuseColor.a-.5)/max(fwidth(diffuseColor.a),1e-4)+.5,0.,1.);
        float inner=1.-vShade;
        diffuseColor.rgb*=(.5+.5*inner)*(${kind === CONIFER || kind === PALM ? '1.' : '.82+.22*smoothstep(-.8,.6,vHeight)'});
        diffuseColor.rgb*=.9+.2*fbm(vWorld.xz*.7+vWorld.y);
      `,
      // light through the leaves (unshadowed: a leaf in its neighbours' shade still transmits): forward-scattered sun
      // when the crown stands against it, a little diffuse transmission and sky fill everywhere, so no leaf goes black
      emissive: /* glsl */ `
        float back=pow(max(0.,dot(-eyeDir,lightDir)),4.);
        float thin=.35+.65*inner;
        vec3 leafT=diffuseColor.rgb*vec3(.8,1.,.45);
        totalEmissiveRadiance+=leafT*(back*.5+.06)*thin*daylight*lightLum;
        totalEmissiveRadiance+=diffuseColor.rgb*cloudAmb*.25*(.5+.5*inner);
      `,
      // both faces of a card take the crown's outward normal, not one flipped inward
      normal: 'normal=normalize(vNormal);',
      occlusion: 'reflectedLight.indirectDiffuse*=.4+.6*inner;reflectedLight.directDiffuse*=.55+.45*inner;reflectedLight.indirectSpecular*=.35;',
    })
  }
  const crownMats = Array.from({ length: KINDS }, (_, k) => leafMaterial('leaf' + k, k))
  const crownGeoms = Array.from({ length: KINDS }, (_, k) => crown(k))
  const trunkGeoms = Array.from({ length: KINDS }, (_, k) => trunk(k))
  const trunkMat = patch(new T.MeshStandardMaterial({ color: new T.Color(0.12, 0.095, 0.075), roughness: 0.95 }), env, {
    key: 'trunk',
    uniforms: sight,
    vertexPars: clearGLSL,
    displace: '#ifdef USE_INSTANCING\ntransformed*=keepClear(instanceMatrix[3].xyz+vec3(0.,3.,0.));\n#endif',
    surface: 'diffuseColor.rgb*=.8+.4*fbm(vWorld.xz*3.+vWorld.y*vec2(.3,7.));',
  })
  // instances are split into spatial tiles so the main pass and each shadow cascade cull whole neighbourhoods
  const tiles = new Map<string, Tree[]>()
  for (const t of trees) {
    // big crowns cast cascade shadows; small ones only into the city atlas, which costs nothing per frame
    const key = t.kind + ':' + (t.r >= 4.5 ? 1 : 0) + ':' + Math.floor((t.x + 2850) / 712) + ':' + Math.floor((t.z + 2850) / 712)
    let list = tiles.get(key)
    if (!list) tiles.set(key, (list = []))
    list.push(t)
  }
  const m = new T.Object3D(),
    c = new T.Color()
  for (const list of tiles.values()) {
    const kind = list[0].kind
    const crowns = new T.InstancedMesh(crownGeoms[kind], crownMats[kind], list.length)
    const trunks = new T.InstancedMesh(trunkGeoms[kind], trunkMat, list.length)
    list.forEach((t, i) => {
      const flat = kind === CONIFER || kind === PALM
      // conifers and palms: crown from its base; broadleaf: crown centre one radius above the crown base
      const base = kind === CONIFER ? t.h * 0.12 : kind === PALM ? t.h * 0.82 : Math.max(2.2, t.h - t.r * (kind === SPREAD ? 1.3 : kind === OVAL ? 2.6 : 1.9))
      const sy = kind === CONIFER ? t.h - base : kind === PALM ? t.r * 0.9 : kind === OVAL ? t.r * 1.05 : t.r
      m.position.set(t.x, t.y + base + (flat ? 0 : sy * (kind === SPREAD ? 0.55 : kind === OVAL ? 1.4 : 0.85)), t.z)
      m.rotation.set(0, t.tone * 6.28, 0)
      m.scale.set(t.r, sy, t.r)
      m.updateMatrix()
      crowns.setMatrixAt(i, m.matrix)
      const tones = GREENS[kind]
      const g = tones[Math.floor(t.tone * 97) % tones.length]
      const v = 0.85 + ((t.tone * 7.31) % 1) * 0.3
      crowns.setColorAt(i, c.setRGB(g[0] * v, g[1] * v, g[2] * v))
      m.position.set(t.x, t.y - 0.3, t.z)
      m.rotation.set(0, t.tone * 6.28, 0)
      const tr = kind === CONIFER ? 0.3 + t.h * 0.012 : kind === PALM ? 0.24 : 0.16 + t.r * 0.035
      m.scale.set(tr, base + (kind === PALM ? 0.4 : flat ? 1 : t.r * 0.3), tr)
      m.updateMatrix()
      trunks.setMatrixAt(i, m.matrix)
    })
    const big = list[0].r >= 4.5
    for (const mesh of [crowns, trunks]) {
      mesh.castShadow = big
      mesh.receiveShadow = true
      mesh.layers.enable(3)
      mesh.computeBoundingSphere()
      group.add(mesh)
    }
    crowns.name = 'canopy'
  }
  return group
}
