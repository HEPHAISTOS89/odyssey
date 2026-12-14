import * as T from 'three'
import { bound, dist, local, rng, type Geo, type XY } from '../../model/offers'
import type { Ground } from './ground'
import { orthoGLSL } from './imagery'
import { patch, type EnvUniforms } from './patch'
import { BRICK, GLASS, HOUSE, STONE, edgeKeep, type CityProfile } from './profile'
import { AWNING, SHOPS, bayKind, facade, facadeTexture } from './facade'
import { facadeFragmentPars, facadeMaterial, facadeNormal, facadeOcclusion, facadeSurface, facadeVertex, facadeVertexPars, roofSurface } from './facadeShader'

/** Surface parts, read by the facade shader from seg.w. */
const WALL = 0,
  ROOF = 1,
  PARAPET = 2,
  PITCH = 3,
  CANOPY = 4

export interface Footprint {
  p: XY[]
  h: number
  seed: number
  center: XY
  area: number
  base: number
  top: number
  type: number
  flat: boolean
  /** City id the footprint belongs to (facade palettes and habits). */
  city?: string
  /** Highest ground under the footprint (m): the first storey sits level with it. */
  datum?: number
  /** Ground height under each ring vertex (m). */
  ground?: number[]
}

export function footprints(geo: Geo, origin: XY, landmarks: XY[], pr: CityProfile, ground: Ground, compact: boolean): Footprint[] {
  const random = rng(4177)
  const out: Footprint[] = []
  for (const b of geo.buildings) {
    let p = b.p.slice(0, -1).map((point) => local(origin, point))
    p = p.filter((v, i) => dist(v, p[(i + 1) % p.length]) > 0.05)
    if (p.length < 3) continue
    let area = 0
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i],
        [u, v] = p[(i + 1) % p.length]
      area += x * v - u * z
    }
    area /= 2
    if (area < 0) {
      p.reverse()
      area = -area
    }
    const center = p.reduce<XY>((acc, v) => [acc[0] + v[0] / p.length, acc[1] + v[1] / p.length], [0, 0])
    const seed = random()
    if (landmarks.some((v) => dist(v, center) < 36)) continue
    if (!edgeKeep(center[0], center[1], (seed * 13.37) % 1)) continue
    const h = bound(b.h || 9 + seed * 15, 4, 465)
    if (compact && h < 16 && (Math.abs(center[0]) > 1700 || Math.abs(center[1]) > 1700)) continue
    const heights = p.map(([x, z]) => ground.height(x, z))
    const base = Math.min(...heights) - 0.4
    const top = ground.height(center[0], center[1]) + h
    const type = pr.family(h, area, (seed * 7.31) % 1)
    // a steep site steps its floors: never more than a storey between the low corner and the first floor
    const datum = Math.min(Math.max(...heights), base + 0.4 + Math.min(h * 0.3, 3.6))
    out.push({ p, h, seed, center, area, base, top, type, flat: true, city: pr.id, datum, ground: heights })
  }
  return out
}

interface Buffers {
  pos: number[]
  nor: number[]
  uv: number[]
  seg: number[]
  ident: number[]
  idx: number[]
}
const buffers = (): Buffers => ({ pos: [], nor: [], uv: [], seg: [], ident: [], idx: [] })

/** Merged geometry for one tile, walls (and awnings) apart from roofs so each gets its own, leaner program. Per
 * vertex: position, normal, uv = (metres along the wall segment, metres above the footprint base), seg = (segment
 * length, ground at its two ends above the base, part) and ident = building index × 64 + segment number, which keys
 * the facade data texture and every hash in the shader. */
class Builder {
  sets = [buffers(), buffers()]
  private get d() {
    return this.sets[this.cur[3] === WALL || this.cur[3] === CANOPY ? 0 : 1]
  }
  /** Current segment record and identity, stamped on every vertex emitted. */
  cur = [0, 0, 0, 0]
  id = 0
  bid = 0
  segments = 0
  /** Outward offset of this building's walls (m): OSM often stacks an outline and its building parts on the same
   * edges, and coplanar walls z-fight when seen along the street; a few centimetres per building settle it. */
  offset = 0
  begin(bid: number) {
    this.bid = bid
    this.segments = 0
    this.id = bid * 64
  }
  part(part: number) {
    this.cur = [0, 0, 0, part]
    this.id = this.bid * 64
  }
  private vertex(x: number, y: number, z: number, n: number[], u: number, v: number) {
    const d = this.d
    d.pos.push(x, y, z)
    d.nor.push(n[0], n[1], n[2])
    d.uv.push(u, v)
    d.seg.push(this.cur[0], this.cur[1], this.cur[2], this.cur[3])
    d.ident.push(this.id)
    return d.pos.length / 3 - 1
  }
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], uv: number[]) {
    const i = this.vertex(a[0], a[1], a[2], n, uv[0], uv[1])
    this.vertex(b[0], b[1], b[2], n, uv[2], uv[3])
    this.vertex(c[0], c[1], c[2], n, uv[4], uv[5])
    this.vertex(d[0], d[1], d[2], n, uv[6], uv[7])
    // wind counter-clockwise as seen from the side the normal points to
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const facing =
      (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2]
    if (facing >= 0) this.d.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
    else this.d.idx.push(i, i + 2, i + 1, i, i + 3, i + 2)
  }
  tri(a: number[], b: number[], c: number[], uv: number[]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const l = Math.hypot(n[0], n[1], n[2]) || 1
    n = n.map((v) => v / l)
    if (n[1] < 0) n = n.map((v) => -v)
    const i = this.vertex(a[0], a[1], a[2], n, uv[0], uv[1])
    this.vertex(b[0], b[1], b[2], n, uv[2], uv[3])
    this.vertex(c[0], c[1], c[2], n, uv[4], uv[5])
    // keep the face pointing up whatever the winding
    const up = e1[2] * e2[0] - e1[0] * e2[2]
    if (up >= 0) this.d.idx.push(i, i + 1, i + 2)
    else this.d.idx.push(i, i + 2, i + 1)
  }
  /** Flat polygon at height y, facing up. */
  cap(ring: XY[], y: number) {
    y += this.offset * 0.5
    const first = this.d.pos.length / 3
    for (const [x, z] of ring) this.vertex(x, y, z, [0, 1, 0], x, z)
    const tris = T.ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new T.Vector2(x, z)),
      [],
    )
    for (const [a, b, c] of tris) {
      const [ax, az] = ring[a],
        [bx, bz] = ring[b],
        [cx, cz] = ring[c]
      // three's ShapeUtils winds CCW in (x, z); the up-facing order in world space is the reverse
      const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
      if (cross > 0) this.d.idx.push(first + a, first + c, first + b)
      else this.d.idx.push(first + a, first + b, first + c)
    }
  }
  /** Outward-facing walls of a ring between y0 and y1, one numbered segment per edge; `ground` (heights under the
   * ring's vertices) lets the shader stand shopfronts on the pavement. Returns the segments for street furniture. */
  walls(ring: XY[], y0: number, y1: number, base: number, part: number, ground?: number[], inward = false) {
    const out: { a: XY; b: XY; d: number; seg: number; g0: number; g1: number }[] = []
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length
      const [x, z] = ring[i],
        [x2, z2] = ring[j]
      const d = Math.hypot(x2 - x, z2 - z)
      if (d < 0.05) continue
      const g0 = ground ? ground[i] - base : -50,
        g1 = ground ? ground[j] - base : -50
      const seg = this.segments++ & 63
      this.cur = [d, g0, g1, part]
      this.id = this.bid * 64 + seg
      let n = [(z2 - z) / d, 0, -(x2 - x) / d]
      const o = inward ? 0 : this.offset
      const a = [x + n[0] * o, y0, z + n[2] * o],
        b = [x2 + n[0] * o, y0, z2 + n[2] * o],
        c = [x2 + n[0] * o, y1, z2 + n[2] * o],
        e = [x + n[0] * o, y1, z + n[2] * o]
      const uv = [0, y0 - base, d, y0 - base, d, y1 - base, 0, y1 - base]
      if (inward) {
        n = n.map((v) => -v)
        this.quad(b, a, e, c, n, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]])
      } else this.quad(a, b, c, e, n, uv)
      out.push({ a: [x, z], b: [x2, z2], d, seg, g0, g1 })
    }
    return out
  }
  geometry(k: number) {
    const d = this.sets[k]
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(d.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(d.nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(d.uv, 2))
    g.setAttribute('seg', new T.Float32BufferAttribute(d.seg, 4))
    g.setAttribute('ident', new T.Float32BufferAttribute(d.ident, 1))
    g.setIndex(d.idx)
    g.computeBoundingSphere()
    g.computeBoundingBox()
    return g
  }
}

/** Miter inset of a counter-clockwise ring (x, z), clamped at sharp corners. */
function inset(ring: XY[], d: number): XY[] {
  const n = ring.length
  return ring.map(([x, z], i) => {
    const [px, pz] = ring[(i + n - 1) % n],
      [nx, nz] = ring[(i + 1) % n]
    const l1 = Math.hypot(x - px, z - pz) || 1,
      l2 = Math.hypot(nx - x, nz - z) || 1
    const n1 = [(z - pz) / l1, -(x - px) / l1],
      n2 = [(nz - z) / l2, -(nx - x) / l2]
    const k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1])
    return [x - ((n1[0] + n2[0]) * d) / k, z - ((n1[1] + n2[1]) * d) / k] as XY
  })
}
function scaled(ring: XY[], c: XY, s: number): XY[] {
  return ring.map(([x, z]) => [c[0] + (x - c[0]) * s, c[1] + (z - c[1]) * s] as XY)
}
function convex(ring: XY[]) {
  let sign = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length],
      c = ring[(i + 2) % ring.length]
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
    if (Math.abs(cr) < 1e-6) continue
    if (sign && Math.sign(cr) !== sign) return false
    sign = Math.sign(cr)
  }
  return true
}

/** Hip roof over a convex footprint: every corner rises to its projection on the ridge. */
function pitched(b: Builder, ring: XY[], eave: number, pitch: number) {
  let best = 0,
    axis: XY = [1, 0]
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      c = ring[(i + 1) % ring.length]
    const d = dist(a, c)
    if (d > best) {
      best = d
      axis = [(c[0] - a[0]) / d, (c[1] - a[1]) / d]
    }
  }
  const perp: XY = [-axis[1], axis[0]]
  const sv = ring.map((p) => p[0] * axis[0] + p[1] * axis[1]),
    wv = ring.map((p) => p[0] * perp[0] + p[1] * perp[1])
  const s0 = Math.min(...sv),
    s1 = Math.max(...sv),
    w0 = Math.min(...wv),
    w1 = Math.max(...wv)
  const W = w1 - w0,
    L = s1 - s0,
    wm = (w0 + w1) / 2
  const r0 = L > W ? s0 + W / 2 : (s0 + s1) / 2,
    r1 = L > W ? s1 - W / 2 : (s0 + s1) / 2
  const rise = (W / 2) * Math.tan(pitch)
  const ridge = sv.map((sval) => {
    const t = Math.min(r1, Math.max(r0, sval))
    return [axis[0] * t + perp[0] * wm, eave + rise, axis[1] * t + perp[1] * wm]
  })
  b.part(PITCH)
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    const a = [ring[i][0], eave, ring[i][1]],
      c = [ring[j][0], eave, ring[j][1]]
    const ri = ridge[i],
      rj = ridge[j]
    const edge = dist(ring[i], ring[j])
    const slope = Math.hypot(W / 2, rise)
    b.tri(a, c, rj, [0, 0, edge, 0, edge, slope])
    if (Math.hypot(ri[0] - rj[0], ri[2] - rj[2]) > 0.05) b.tri(a, rj, ri, [0, 0, edge, slope, 0, slope])
  }
}

function prism(b: Builder, ring: XY[], y0: number, y1: number, f: Footprint, parapet: number, roof: 'flat' | 'pitched' | 'none', ground?: number[]) {
  const segs = b.walls(ring, y0, y1 + (roof === 'flat' ? parapet : 0), f.base, WALL, ground)
  if (roof === 'flat') {
    if (parapet > 0) {
      const inner = inset(ring, 0.32)
      b.walls(inner, y1, y1 + parapet, f.base, PARAPET, undefined, true)
      b.part(PARAPET)
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length
        const yy = y1 + parapet
        b.quad(
          [ring[i][0], yy, ring[i][1]],
          [inner[i][0], yy, inner[i][1]],
          [inner[j][0], yy, inner[j][1]],
          [ring[j][0], yy, ring[j][1]],
          [0, 1, 0],
          [ring[i][0], ring[i][1], inner[i][0], inner[i][1], inner[j][0], inner[j][1], ring[j][0], ring[j][1]],
        )
      }
      b.part(ROOF)
      b.cap(inner, y1)
    } else {
      b.part(ROOF)
      b.cap(ring, y1)
    }
  } else if (roof === 'pitched') pitched(b, ring, y1, 0.42 + ((f.seed * 13.1) % 1) * 0.22)
  return segs
}

/** Canvas awnings over the shopfront bays the shader marks for one (same hash, same bay cut). */
function awnings(b: Builder, f: Footprint, segs: ReturnType<Builder['walls']>, G: number, bay: number) {
  const fb = Math.fround(bay)
  for (const s of segs) {
    const L = Math.fround(s.d)
    if (L < 3) continue
    const nb = Math.max(1, Math.floor(L / fb + 0.5)),
      bw = L / nb
    const ex = (s.b[0] - s.a[0]) / s.d,
      ez = (s.b[1] - s.a[1]) / s.d
    const nx = ez,
      nz = -ex
    const pier = Math.min(0.5, bw * 0.12)
    for (let k = 0; k < nb; k++) {
      if (bayKind(b.bid, s.seg, k) !== AWNING) continue
      const u0 = k * bw + pier * 0.5 + 0.05,
        u1 = (k + 1) * bw - pier * 0.5 - 0.05
      const g = f.base + s.g0 + (s.g1 - s.g0) * ((k + 0.5) / nb)
      const yT = g + G - 1.28,
        out = 1.15,
        drop = 0.62,
        val = 0.24
      const P = (u: number, o: number, y: number) => [s.a[0] + ex * u + nx * o, y, s.a[1] + ez * u + nz * o]
      b.cur = [s.d, s.g0, s.g1, CANOPY]
      b.id = b.bid * 64 + s.seg
      const l = Math.hypot(out, drop)
      const up = [(nx * drop) / l, out / l, (nz * drop) / l]
      const dn = up.map((v) => -v)
      const slope = [u0, 0, u1, 0, u1, l, u0, l]
      b.quad(P(u0, 0, yT), P(u1, 0, yT), P(u1, out, yT - drop), P(u0, out, yT - drop), up, slope)
      b.quad(P(u0, 0, yT), P(u0, out, yT - drop), P(u1, out, yT - drop), P(u1, 0, yT), dn, [u0, 0, u0, l, u1, l, u1, 0])
      const front = [u0, l, u1, l, u1, l + val, u0, l + val]
      b.quad(P(u0, out, yT - drop), P(u1, out, yT - drop), P(u1, out, yT - drop - val), P(u0, out, yT - drop - val), [nx, 0, nz], front)
      b.quad(P(u0, out, yT - drop), P(u0, out, yT - drop - val), P(u1, out, yT - drop - val), P(u1, out, yT - drop), [-nx, 0, -nz], front)
    }
  }
}

export interface Equipment {
  /** tone: 0 light plant, 1 dark plant, 2 mast, 3 penthouse (the building's own concrete) */
  boxes: { x: number; y: number; z: number; w: number; h: number; d: number; a: number; tone: number }[]
  tanks: { x: number; y: number; z: number; r: number; h: number }[]
  /** Cooling towers: a squat louvred drum with a fan stack. */
  fans: { x: number; y: number; z: number; r: number; h: number }[]
  beacons: { x: number; y: number; z: number }[]
}
/** Rotation about y that lays a box's x axis along the footprint's longest edge. */
function roofAxis(p: XY[]) {
  let best = 0,
    a = 0
  for (let i = 0; i < p.length; i++) {
    const [x, z] = p[i],
      [u, v] = p[(i + 1) % p.length]
    const d = Math.hypot(u - x, v - z)
    if (d > best) {
      best = d
      a = -Math.atan2(v - z, u - x)
    }
  }
  return a
}

/** Builds one footprint; returns how far its outer walls rise above the roof line (the parapet), so the shader can
 * set the crown at the true top of the wall. */
function assemble(b: Builder, f: Footprint, bid: number, spec: { ground: number; G: number; bay: number }, compact: boolean, eq: Equipment, random: () => number) {
  const { p, h, center, area, type, base, top } = f
  b.begin(bid)
  const s3 = (f.seed * 31.3) % 1
  b.offset = 0.012 + 0.05 * ((f.seed * 91.7) % 1)
  const house = type === HOUSE && p.length <= 8 && convex(p) && area < 420
  if (house) {
    const eave = top - Math.min(3.2, h * 0.32)
    prism(b, p, base, eave, f, 0, 'pitched', f.ground)
    f.flat = false
    return 0
  }
  const parapet = compact ? 0 : h < 7 ? 0.5 : 1.05
  const r = Math.sqrt(area / Math.PI)
  const towers = h > 70 && area > 380 && r > 9
  let segs: ReturnType<Builder['walls']>
  let rise = parapet
  if (!towers) {
    segs = prism(b, p, base, top, f, parapet, 'flat', f.ground)
  } else if (type === STONE || type === BRICK) {
    // stepped "wedding cake" massing
    const y1 = top - h * (0.3 + 0.12 * s3),
      y2 = top - h * (0.1 + 0.05 * s3)
    segs = prism(b, p, base, y1, f, parapet, 'flat', f.ground)
    prism(b, scaled(p, center, 0.8), y1, y2, f, parapet, 'flat')
    prism(b, scaled(p, center, 0.58), y2, top, f, parapet, 'flat')
  } else if (type === GLASS) {
    const crown = s3 < 0.45
    const y1 = crown ? top - Math.min(14, h * 0.08) : top
    segs = prism(b, p, base, y1, f, crown ? 0 : parapet, 'flat', f.ground)
    if (crown) prism(b, scaled(p, center, 0.9), y1, top, f, 2.4, 'flat')
    if (crown) rise = 2.4
    if (h > 180 && s3 > 0.7) eq.boxes.push({ x: center[0], y: top + 2.4 + 9, z: center[1], w: 0.9, h: 18, d: 0.9, a: 0, tone: 2 })
  } else {
    const y1 = top - Math.min(6, h * 0.06)
    segs = prism(b, p, base, y1, f, parapet, 'flat', f.ground)
    prism(b, scaled(p, center, 0.48), y1, top, f, 0.6, 'flat')
    rise = 0.6
  }
  if (!compact && spec.ground === SHOPS && spec.G > 3) awnings(b, f, segs, spec.G, spec.bay)
  if (h > 170 && s3 > 0.35) eq.beacons.push({ x: center[0], y: top + 2.6, z: center[1] })
  if (compact || h < 9) return rise
  // rooftop plant: HVAC units, stair and lift overruns laid square to the building; NYC mid-rise gets timber water
  // tanks; towers a mechanical floor over the core with cooling towers beside it
  const roofY = top
  const axis = roofAxis(p)
  const ca = Math.cos(axis),
    sa = Math.sin(axis)
  // a point at (u, v) metres along and across the building's axis from its centre
  const at = (u: number, v: number): XY => [center[0] + u * ca + v * sa, center[1] - u * sa + v * ca]
  let core = 0
  if (h > 32 && area > 520 && r > 9) {
    const pw = r * (0.5 + random() * 0.35),
      pd = r * (0.36 + random() * 0.28),
      ph = 3.4 + random() * 2.8
    const [x, z] = at((random() - 0.5) * r * 0.2, (random() - 0.5) * r * 0.2)
    eq.boxes.push({ x, y: roofY + ph / 2, z, w: pw, h: ph, d: pd, a: axis, tone: 3 })
    core = pw * 0.5
    const fans = 1 + Math.floor(random() * (area > 1600 ? 4 : 2))
    const side = random() < 0.5 ? -1 : 1
    for (let i = 0; i < fans; i++) {
      const fr = 1.3 + random() * 1.1
      const [fx, fz] = at(side * (core + fr + 1.2), (i - (fans - 1) / 2) * (fr * 2.3))
      eq.fans.push({ x: fx, y: roofY, z: fz, r: fr, h: 2.6 + random() * 1.4 })
    }
  }
  if (f.p.length && r > 6) {
    const count = Math.min(7, Math.floor(area / 240) + (random() < 0.5 ? 1 : 0))
    for (let i = 0; i < count; i++) {
      const u = (random() - 0.5) * r * 0.95,
        v = (random() - 0.5) * r * 0.8
      if (core && Math.abs(u) < core + 2 && Math.abs(v) < core) continue
      const [x, z] = at(u, v)
      const w = 1.5 + random() * 3.2
      const hh = 1.2 + random() * 1.6
      eq.boxes.push({ x, y: roofY + hh / 2, z, w, h: hh, d: w * (0.6 + random() * 0.6), a: axis + (random() < 0.3 ? Math.PI / 2 : 0), tone: random() < 0.7 ? 0 : 1 })
    }
  }
  if (type === BRICK && h > 22 && h < 90 && random() < 0.55 && r > 7)
    eq.tanks.push({ x: center[0] + (random() - 0.5) * r * 0.5, y: roofY + 3.2, z: center[1] + (random() - 0.5) * r * 0.5, r: 2.6 + random() * 1.4, h: 4.2 + random() * 1.6 })
  return rise
}

/** Metres from the eye inside which walls take the full facade program. */
const NEAR = 700
let blank: T.DataTexture | null = null
/** Inert stand-ins for any imagery uniform `orthoGLSL` declares that `imagery()` has not put in `env` (it must run
 * before materials are built; a sampler left unbound would alias the shadow map's unit and void the draw). */
export function orthoFallback(env: EnvUniforms) {
  const out: EnvUniforms = {}
  for (const [, type, name] of orthoGLSL.matchAll(/uniform\s+(\w+)\s+(ortho\w+)\s*;/g)) {
    if (env[name]) continue
    if (type === 'sampler2D') {
      blank ??= new T.DataTexture(new Uint8Array(4), 1, 1)
      blank.needsUpdate = true
      out[name] = { value: blank }
    } else out[name] = { value: type === 'vec3' ? new T.Vector3(1, 1, 1) : type === 'vec2' ? new T.Vector2(1, 1) : type === 'vec4' ? new T.Vector4() : 0 }
  }
  return out
}

/** Packs facades into a few spatial tiles (each one draw); returns meshes plus rooftop plant. */
export function buildings(fps: Footprint[], env: EnvUniforms, compact: boolean) {
  const random = rng(911)
  const tiles = compact ? 2 : 6
  const builders = Array.from({ length: tiles * tiles }, () => new Builder())
  const eq: Equipment = { boxes: [], tanks: [], fans: [], beacons: [] }
  // a building's look is keyed on its own seed, so compact views (which drop some) dress the rest the same way
  const specs = fps.map((f) => facade(f, Math.floor(f.seed * 2 ** 24), f.city ?? ''))
  const walls = fps.map((f, i) => {
    const tx = bound(Math.floor(((f.center[0] + 2850) / 5700) * tiles), 0, tiles - 1),
      tz = bound(Math.floor(((f.center[1] + 2850) / 5700) * tiles), 0, tiles - 1)
    return f.top - f.base + assemble(builders[tz * tiles + tx], f, i, specs[i], compact, eq, random)
  })
  const data = facadeTexture(specs, walls)
  const uniforms = {
    focus: { value: new T.Vector3() },
    clearance: { value: 0 },
  }
  const shared = { ...orthoFallback(env), ...uniforms, fcData: { value: data } }
  const program = (key: string, surface: string, mirror?: string, defines = '') =>
    patch(new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), env, {
      key: key + (compact ? '-lite' : ''),
      mirror,
      uniforms: shared,
      vertexPars: facadeVertexPars,
      vertex: facadeVertex,
      fragmentPars: (compact ? '#define FC_LITE\n' : '') + defines + facadeFragmentPars,
      surface,
      roughness: 'roughnessFactor=fcRough;',
      metalness: 'metalnessFactor=fcMetal;',
      normal: facadeNormal,
      emissive: 'totalEmissiveRadiance+=fcGlow;',
      material: facadeMaterial,
      // reflections come from scene.environment alone; an IBL hook, even empty, selects the environment weight light
      // gives surfaces with their own specular handling
      ibl: '',
      occlusion: facadeOcclusion,
    })
  const material = program('facade', facadeSurface, 'fcMirror')
  const far = program('facade-far', facadeSurface, 'fcMirror', '#define FC_FAR\n')
  const cut = program('facade-cut', facadeSurface, 'fcMirror', '#define FC_CUT\n')
  const roofs = program('roof', roofSurface, 'fcMirror')
  // a tile holds one of the two wall programs when the view is destroyed: whichever goes first takes the other along
  let gone = false
  const release = () => {
    if (gone) return
    gone = true
    data.dispose()
    for (const m of [material, far, cut]) m.dispose()
  }
  for (const m of [material, far, cut]) m.addEventListener('dispose', release)
  material.userData.facades = far.userData.facades = cut.userData.facades = roofs.userData.facades = data
  const meshes: T.Mesh[] = []
  for (const b of builders)
    for (const k of [0, 1]) {
      if (!b.sets[k].idx.length) continue
      const g = b.geometry(k)
      const m = new T.Mesh(g, k ? roofs : material)
      m.castShadow = true
      m.receiveShadow = true
      m.name = k ? 'roofs' : 'facades'
      m.layers.enable(3)
      // walls more than NEAR metres from the eye cannot show relief or interiors: they take the lean program; near
      // walls take the cutting one only while the street camera's cut is open. The choice lags one frame (it is made
      // as the tile is drawn); the first two frames draw every wall with the full and the cutting program so all
      // three compile while the view loads rather than on the first walk down a street.
      if (!k) {
        let frame = 0
        m.material = material
        m.onBeforeRender = (_r, _s, camera) => {
          if (!(camera as T.PerspectiveCamera).isPerspectiveCamera) return
          // the reflection probe's cube faces draw before the main pass: they must not choose its level of detail
          if ((camera.parent as T.CubeCamera | null)?.type === 'CubeCamera') return
          const near = g.boundingBox!.distanceToPoint(camera.position) < NEAR
          m.material = frame++ === 0 ? cut : !near ? far : uniforms.clearance.value > 0 ? cut : material
        }
      }
      meshes.push(m)
    }
  return { meshes, material, uniforms, equipment: eq }
}

/** Rooftop boxes, timber water tanks and spire masts, instanced. */
export function rooftops(eq: Equipment, env: EnvUniforms) {
  const group = new T.Group()
  // louvred sides and grilled tops on plant (scale-aware: averages once a slat is under a pixel), plain concrete on
  // penthouses (their instance colour is the darker grey); wet in rain
  const material = patch(new T.MeshStandardMaterial({ roughness: 0.7, metalness: 0.2 }), env, {
    key: 'plant',
    fragmentPars: 'uniform float wet;',
    surface: /* glsl */ `
      vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
      float slat=fract(vWorld.y*4.);
      float fw=max(length(vec2(sx.y,sy.y))*4.,1e-3);
      float louvre=1.-smoothstep(.5-fw,.5+fw,abs(slat-.5)*2.)*(1.-smoothstep(.3,1.,fw));
      float plant=step(diffuseColor.g,.55)*step(.15,diffuseColor.g);
      float side=1.-abs(Nw.y);
      diffuseColor.rgb*=mix(1.,.72+.28*louvre,side*plant);
      vec2 gq=fract(vWorld.xz*1.6);
      float fwt=max(length(sx.xz)+length(sy.xz),1e-3)*1.6;
      float grille=(1.-smoothstep(.0,.08+fwt,min(gq.x,gq.y)))*(1.-smoothstep(.3,1.,fwt));
      diffuseColor.rgb*=mix(1.,.8-.2*grille,step(.9,Nw.y)*plant);
      diffuseColor.rgb*=1.-.3*wet;
    `,
    roughness: 'roughnessFactor=mix(roughnessFactor,roughnessFactor*.5,wet);',
  })
  if (eq.boxes.length) {
    const boxes = new T.InstancedMesh(new T.BoxGeometry(), material, eq.boxes.length)
    const m = new T.Object3D(),
      c = new T.Color()
    eq.boxes.forEach((b, i) => {
      m.position.set(b.x, b.y, b.z)
      m.rotation.set(0, b.a, 0)
      m.scale.set(b.w, b.h, b.d)
      m.updateMatrix()
      boxes.setMatrixAt(i, m.matrix)
      const tone = b.tone === 0 ? [0.42, 0.43, 0.42] : b.tone === 1 ? [0.2, 0.21, 0.22] : b.tone === 2 ? [0.6, 0.6, 0.6] : [0.52, 0.51, 0.49]
      boxes.setColorAt(i, c.setRGB(tone[0], tone[1], tone[2]))
    })
    boxes.castShadow = boxes.receiveShadow = true
    boxes.layers.enable(3)
    group.add(boxes)
  }
  if (eq.tanks.length) {
    const g = new T.CylinderGeometry(1, 1, 1, 12)
    const roof = new T.ConeGeometry(1.05, 0.5, 12).translate(0, 0.75, 0)
    const legs = new T.CylinderGeometry(0.75, 0.9, 0.6, 6).translate(0, -0.8, 0)
    const merged = mergeSimple([g, roof, legs])
    const wood = patch(new T.MeshStandardMaterial({ color: new T.Color(0.13, 0.085, 0.055), roughness: 0.9 }), env, { key: 'tank' })
    const tanks = new T.InstancedMesh(merged, wood, eq.tanks.length)
    const m = new T.Object3D()
    eq.tanks.forEach((t, i) => {
      m.position.set(t.x, t.y, t.z)
      m.scale.set(t.r, t.h, t.r)
      m.updateMatrix()
      tanks.setMatrixAt(i, m.matrix)
    })
    tanks.castShadow = true
    tanks.layers.enable(3)
    group.add(tanks)
  }
  if (eq.fans.length) {
    // drum on a sump, fan stack on top
    const drum = new T.CylinderGeometry(1, 1.04, 1, 16, 1, true).translate(0, 0.5, 0)
    const lid = new T.CylinderGeometry(1, 1, 0.05, 16).translate(0, 1, 0)
    const stack = new T.CylinderGeometry(0.55, 0.62, 0.45, 16).translate(0, 1.22, 0)
    const merged = mergeSimple([drum, lid, stack])
    const fans = new T.InstancedMesh(merged, material, eq.fans.length)
    const m = new T.Object3D(),
      c = new T.Color(0.4, 0.41, 0.4)
    eq.fans.forEach((t, i) => {
      m.position.set(t.x, t.y, t.z)
      m.scale.set(t.r, t.h, t.r)
      m.updateMatrix()
      fans.setMatrixAt(i, m.matrix)
      fans.setColorAt(i, c)
    })
    fans.castShadow = fans.receiveShadow = true
    fans.layers.enable(3)
    group.add(fans)
  }
  return group
}

function mergeSimple(parts: T.BufferGeometry[]) {
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = []
  for (const p of parts) {
    const g = p.index ? p : p
    const base = pos.length / 3
    pos.push(...(g.getAttribute('position').array as Float32Array))
    nor.push(...(g.getAttribute('normal').array as Float32Array))
    const index = g.index!.array
    for (let i = 0; i < index.length; i++) idx.push(index[i] + base)
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  out.setIndex(idx)
  return out
}

/** Red obstruction lights on the tallest roofs, blinking in step across the city. */
export function beacons(eq: Equipment, env: EnvUniforms) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(eq.beacons.flatMap((b) => [b.x, b.y, b.z]), 3))
  const points = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { stamp: env.stamp, night: env.night },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */ `
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(2600./(-p.z),2.,14.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float stamp;
        uniform float night;
        void main(){
          float d=length(gl_PointCoord-.5);
          float on=step(.45,fract(stamp*.5));
          gl_FragColor=vec4(vec3(1.,.08,.03)*exp(-d*d*40.)*on*(.4+3.*night),1.);
        }`,
    }),
  )
  points.frustumCulled = false
  return points
}
