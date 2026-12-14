import * as T from 'three'
import { rng, local, type Geo, type XY } from '../../model/offers'
import type { Network } from '../../model/graph'
import type { Ground } from '../env/ground'
import { sidewalkWidth } from '../env/ground'
import { along, aspect, greenLeft, kerbHeight, type Junction, type Link, type Streets } from './roads'
import { propModels, lampHeadAt, signalHeadMounts, walkHeadAt, type PropKind } from './props'
import { glow, lampPhotometryGLSL, propMaterial } from './materials'
import { streetMaterial, Surf } from './surface'
import { bikeLaneSide, bikeLaneWidth, driveways, gutterWidth, inDriveway, kerbScale, laneCentre } from './layout'
import type { LifeUniforms } from './uniforms'

/** Close-range street geometry and furniture, draped on the terrain.
 * Road surfaces with concrete gutter pans, kerbs with a chamfered edge that drop at driveways, scored pavements,
 * junction aprons with rounded kerbs and tactile pads, lane markings by class with lane arrows, painted bike lanes,
 * parking ticks, bus stop boxes, crosswalks and stop bars are built per 250 m tile on demand and shown near the focus
 * only; their surface detail is procedural (surface.ts).
 * Furniture (lamps, signals with live aspects, stop signs, hydrants, bins, benches, pay stations,
 * news boxes, street signs, shelters and platforms at the scenario's stops) is one InstancedMesh per
 * kind, refilled with the instances near the focus when it moves. Parked cars are handed to the
 * fleet so they share its meshes.
 * After dark the street is lit by its own lamps and shopfronts: the nearest lamps per pixel (lampGLSL), every other
 * lamp and the light spilling from lit ground floors through a light field rendered around the focus (LightField),
 * with halos round lamp heads and signal lenses that swell in rain (Glows). */

const tileSize = 250
const tall = new Set<PropKind>(['lampPost', 'lampHead', 'signalPole', 'signalHead', 'walkHead', 'shelter', 'platform'])
const roadLift = 0.06
const paintLift = 0.075
const colors = {
  asphalt: [0x5a5958, 0x565554, 0x52514f, 0x545352, 0x8e8b84, 0x5b5650],
  pavement: 0xa29e95,
  kerb: 0xb4afa5,
  gutter: 0x9a968d,
  white: 0xe6e6de,
  yellow: 0xd9a31a,
  green: 0x2f7d4a,
  tactile: 0xd2a422,
  path: 0x8f8a7f,
}
export interface Parked {
  x: number
  z: number
  heading: number
  style: number
  color: number
  /** Where it stands: link, along-distance and side (right of a→b = 1). */
  link?: number
  m?: number
  side?: 1 | -1
}
interface Placement {
  kind: PropKind
  m: T.Matrix4
  x: number
  z: number
  /** Signal heads: junction, leg; walk heads: junction, leg (crosswalk). */
  j?: number
  leg?: number
  walk?: boolean
}

/** A vertex: world x, y, z and the road-local along / lateral coordinates. */
type P = [number, number, number, number, number]
class Builder {
  pos: number[] = []
  col: number[] = []
  nrm: number[] = []
  road: number[] = []
  private c = new T.Color()
  constructor(private ground: Ground) {}
  h(x: number, z: number) {
    return this.ground.height(x, z)
  }
  private put(p: P, nx: number, ny: number, nz: number, kind: number, lc: number) {
    this.pos.push(p[0], p[1], p[2])
    this.col.push(this.c.r, this.c.g, this.c.b)
    this.nrm.push(nx, ny, nz)
    this.road.push(p[3], p[4], kind, lc)
  }
  /** Upward-facing triangle (wound counter-clockwise seen from +y). */
  tri(a: P, b: P, c: P, hex: number, kind: number, lc = 0) {
    this.c.setHex(hex)
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2]
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    if (ny < 0 && Math.abs(ny) > 1e-9) {
      ;[b, c] = [c, b]
      nx = -nx
      ny = -ny
      nz = -nz
    }
    const l = Math.hypot(nx, ny, nz) || 1
    for (const p of [a, b, c]) this.put(p, nx / l, ny / l, nz / l, kind, lc)
  }
  /** Quad a0 a1 (bottom, top at one end) → b0 b1, facing the horizontal direction (nx, nz). */
  wall(a0: P, a1: P, b0: P, b1: P, nx: number, nz: number, hex: number, kind: number, lc = 0) {
    this.c.setHex(hex)
    const ex = b0[0] - a0[0],
      ez = b0[2] - a0[2]
    const flip = ex * nz - ez * nx > 0
    const quad = flip ? [a0, b1, b0, a0, a1, b1] : [a0, b0, b1, a0, b1, a1]
    for (const p of quad) this.put(p, nx, 0, nz, kind, lc)
  }
  /** Quads between two polylines of vertices. */
  strip(left: P[], right: P[], hex: number, kind: number, lc = 0) {
    for (let i = 1; i < left.length; i++) {
      this.tri(left[i - 1], right[i - 1], right[i], hex, kind, lc)
      this.tri(left[i - 1], right[i], left[i], hex, kind, lc)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    g.setAttribute('road', new T.Float32BufferAttribute(this.road, 4))
    g.computeBoundingSphere()
    return g
  }
}

/** Sample stations along a link between two along-distances: every ≤ step metres and at vertices. */
function stations(l: Link, from: number, to: number, step: number, breaks: number[] = []) {
  const out: number[] = [from]
  for (let k = 1; k < l.cum.length - 1; k++) if (l.cum[k] > from + 0.3 && l.cum[k] < to - 0.3) out.push(l.cum[k])
  for (const m of breaks) if (m > from + 0.05 && m < to - 0.05) out.push(m)
  out.push(to)
  out.sort((a, b) => a - b)
  const fine: number[] = [out[0]]
  for (let k = 1; k < out.length; k++) {
    const span = out[k] - out[k - 1]
    const n = Math.ceil(span / step)
    for (let s = 1; s <= n; s++) fine.push(out[k - 1] + (span * s) / n)
  }
  return fine
}

/** A street lamp: luminaire position and the street level under it. */
interface StreetLamp {
  x: number
  y: number
  z: number
  g: number
}
/** A stretch of ground-floor frontage that can be lit after dark: a → b with the street on the right (x, z), its
 * light (linear RGB times illuminance at the wall) and the share of the evening it stays lit below which it is on. */
interface Frontage {
  ax: number
  az: number
  bx: number
  bz: number
  r: number
  g: number
  b: number
  key: number
}
interface Tile {
  mesh: T.Mesh | null
  links: number[]
  junctions: number[]
  buildings: number[]
  front: Frontage[] | null
  x: number
  z: number
}

/** Luminous intensity of a street lamp (scene units): a pool of about 0.6 under the head, at the city view's night
 * exposure the brightest ground in the street after the shopfronts. Shared by the light field and the per-pixel
 * lamps. */
export const LAMP_I = 120
/** Light field resolution (texels a side). */
const FIELD = 1024
const signalKinds = ['signalHead', 'walkHead'] as const
const hash = (n: number) => {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Share of shopfronts lit by minute of the day: most shops shut between six and eleven, bars and lobbies stay on. */
const litShare = (m: number) => 0.2 + 0.5 * smooth(300, 420, m) * (1 - smooth(1290, 1420, m))
// shopfront light: tungsten and warm LED mostly, some cool white, now and then a coloured sign
const spillColours: [number, number, number, number][] = [
  [1, 0.7, 0.42, 0.5],
  [1, 0.84, 0.66, 0.26],
  [0.78, 0.88, 1, 0.14],
  [1, 0.32, 0.26, 0.03],
  [0.36, 0.58, 1, 0.03],
  [0.5, 1, 0.62, 0.02],
  [1, 0.45, 0.85, 0.02],
]
function quad() {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.instanceCount = 0
  return g
}
/** Instanced attribute that grows by doubling; `array` is rewritten in place each update. */
function grow(g: T.InstancedBufferGeometry, name: string, size: number, n: number) {
  let a = g.getAttribute(name) as T.InstancedBufferAttribute | undefined
  if (!a || a.count < n) {
    const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, n))))
    a = new T.InstancedBufferAttribute(new Float32Array(cap * size), size).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, a)
  }
  return a
}
const additive = {
  side: T.DoubleSide,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: T.CustomBlending,
  blendEquation: T.AddEquation,
  blendSrc: T.OneFactor,
  blendDst: T.OneFactor,
  blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneFactor,
} as const

/** Horizontal illuminance at street level from street lamps and lit shopfronts over a square box around the focus,
 * rendered on the GPU as additive splats with the lamps' own photometry (lampPhotometryGLSL) and read by every
 * street-life material through `lifeField`. One 1024² half-float target; rendered only when its content changed. */
class LightField {
  readonly target = new T.WebGLRenderTarget(FIELD, FIELD, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  })
  readonly lamps = quad()
  readonly spill = quad()
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1)
  private clear = new T.Color()
  dirty = false
  constructor(readonly box: T.Vector4) {
    const toClip = 'gl_Position = vec4( ( w - box.xy ) * box.z * 2. - 1., 0., 1. );'
    const lampMat = new T.ShaderMaterial({
      ...additive,
      uniforms: { box: { value: box } },
      vertexShader: /* glsl */ `
        attribute vec4 lamp;
        attribute vec3 tint;
        uniform vec4 box;
        varying vec2 vOff;
        varying float vH;
        varying vec3 vTint;
        void main(){
          vOff = position.xy * 45.;
          vH = lamp.z;
          vTint = tint;
          vec2 w = lamp.xy + vOff;
          ${toClip}
        }`,
      fragmentShader: /* glsl */ `
        ${lampPhotometryGLSL}
        varying vec2 vOff;
        varying float vH;
        varying vec3 vTint;
        void main(){
          float d2 = dot( vOff, vOff ) + vH * vH;
          float c = vH * inversesqrt( d2 );
          gl_FragColor = vec4( vTint * ( lifeLampI( c ) * c / d2 * lifeLampWin( d2 ) ), 1. );
        }`,
    })
    // a shopfront lights the pavement in front of it: bright at the glass, fading over a few metres, soft at the ends
    const spillMat = new T.ShaderMaterial({
      ...additive,
      uniforms: { box: { value: box } },
      vertexShader: /* glsl */ `
        attribute vec4 seg;
        attribute vec3 spill;
        uniform vec4 box;
        varying vec2 vSt;
        varying float vLen;
        varying vec3 vSpill;
        void main(){
          vec2 t = seg.zw - seg.xy;
          float len = max( length( t ), .01 );
          t /= len;
          vec2 n = vec2( t.y, -t.x );
          float along = ( position.x * .5 + .5 ) * ( len + 3. ) - 1.5;
          float out_ = mix( -.6, 11., position.y * .5 + .5 );
          vSt = vec2( along, out_ );
          vLen = len;
          vSpill = spill;
          vec2 w = seg.xy + t * along + n * out_;
          ${toClip}
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vSt;
        varying float vLen;
        varying vec3 vSpill;
        void main(){
          float ends = smoothstep( -1.5, .6, vSt.x ) * smoothstep( -1.5, .6, vLen - vSt.x );
          float across = smoothstep( -.6, .1, vSt.y ) * exp( -max( vSt.y, 0. ) * .26 ) * ( 1. - smoothstep( 7.5, 11., vSt.y ) );
          gl_FragColor = vec4( vSpill * ends * across, 1. );
        }`,
    })
    for (const [g, m] of [
      [this.lamps, lampMat],
      [this.spill, spillMat],
    ] as const) {
      const mesh = new T.Mesh(g, m)
      mesh.frustumCulled = false
      this.scene.add(mesh)
    }
    this.target.texture.name = 'street-life:light-field'
  }
  /** Render into the field if it changed; restores the caller's target, clear colour and auto-clear. */
  render(r: T.WebGLRenderer) {
    if (!this.dirty) return
    this.dirty = false
    const previous = r.getRenderTarget(),
      face = r.getActiveCubeFace(),
      level = r.getActiveMipmapLevel()
    const auto = r.autoClear,
      alpha = r.getClearAlpha()
    r.getClearColor(this.clear)
    r.setRenderTarget(this.target)
    r.setClearColor(0x000000, 0)
    r.clear(true, false, false)
    r.autoClear = false
    r.render(this.scene, this.camera)
    r.autoClear = auto
    r.setClearColor(this.clear, alpha)
    r.setRenderTarget(previous, face, level)
  }
  dispose() {
    this.target.dispose()
    for (const o of this.scene.children as T.Mesh[]) {
      o.geometry.dispose()
      ;(o.material as T.Material).dispose()
    }
  }
}

/** Soft halos round lamp heads and lit signal lenses: the glare of a bright source in damp air, wider in rain.
 * Camera-facing additive sprites that keep the target's mirror alpha (`glow`). */
class Glows {
  readonly geometry = quad()
  readonly mesh: T.Mesh
  count = 0
  private at!: Float32Array
  private tint!: Float32Array
  constructor(name: string) {
    this.mesh = new T.Mesh(
      this.geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        ...glow,
        vertexShader: /* glsl */ `
          attribute vec4 at;
          attribute vec3 tint;
          varying vec2 vUv;
          varying vec3 vTint;
          void main(){
            vec4 mv = modelViewMatrix * vec4( at.xyz, 1. );
            float dist = -mv.z;
            // drawn a little in front of the source so its own housing does not cut the halo
            mv.z += min( at.w * .7, dist * .4 );
            mv.xy += position.xy * at.w;
            vUv = position.xy;
            vTint = tint * smoothstep( 1.5, 6., dist );
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vTint;
          void main(){
            float r2 = dot( vUv, vUv );
            float g = ( exp( -r2 * 9. ) * .6 + exp( -r2 * 42. ) * .4 ) * ( 1. - smoothstep( .55, 1., r2 ) );
            gl_FragColor = vec4( vTint * g, 1. );
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    this.mesh.name = name
    this.ensure(64)
  }
  ensure(n: number) {
    const a = grow(this.geometry, 'at', 4, n)
    this.at = a.array as Float32Array
    this.tint = grow(this.geometry, 'tint', 3, n).array as Float32Array
  }
  begin() {
    this.count = 0
  }
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number) {
    const i = this.count++
    if (i * 4 + 4 > this.at.length) {
      const at = this.at,
        tint = this.tint
      this.ensure(i + 1)
      this.at.set(at)
      this.tint.set(tint)
    }
    this.at[i * 4] = x
    this.at[i * 4 + 1] = y
    this.at[i * 4 + 2] = z
    this.at[i * 4 + 3] = size
    this.tint[i * 3] = r
    this.tint[i * 3 + 1] = g
    this.tint[i * 3 + 2] = b
  }
  end() {
    this.geometry.instanceCount = this.count
    this.geometry.getAttribute('at').needsUpdate = true
    this.geometry.getAttribute('tint').needsUpdate = true
    this.mesh.visible = this.count > 0
  }
  dispose() {
    this.geometry.dispose()
    ;(this.mesh.material as T.Material).dispose()
  }
}

export class Streetscape {
  readonly group = new T.Group()
  readonly parked: Parked[] = []
  /** Where people wait at the scenario's stops: standing spot, facing the road, and stop type. */
  readonly stops: { x: number; z: number; face: number; type: 'bus' | 'rail' }[] = []
  private tiles = new Map<number, Tile>()
  private material: T.Material
  private props = new Map<PropKind, { mesh: T.InstancedMesh; list: Placement[] }>()
  private lamps: StreetLamp[] = []
  private lampTiles = new Map<number, number[]>()
  /** Link ids by 32 m cell, for finding the street a building faces. */
  private roadCells = new Map<number, number[]>()
  readonly field: LightField
  private lampGlow = new Glows('street-life:lamp-halos')
  private signalGlow = new Glows('street-life:signal-halos')
  private lastX = Infinity
  private lastZ = Infinity
  private lastR = 0
  private fieldKey = ''
  private pt = [0, 0, 0, 0]
  private missing: [number, number][] = []
  private bestD = new Float64Array(32)
  private bestI = new Int32Array(32)
  private v3 = new T.Vector3()
  private center: XY
  /** Bus stops by link: along-distance and side, for the kerb box and lettering. */
  private busZones = new Map<number, { m: number; side: 1 | -1 }[]>()
  visibleTiles = 0

  constructor(
    readonly n: Streets,
    readonly ground: Ground,
    net: Network,
    readonly u: LifeUniforms,
    /** Building footprints, for the light shopfronts spill on the pavement after dark (none without). */
    readonly geo: Geo | null = null,
  ) {
    this.group.name = 'street-life:streetscape'
    this.material = streetMaterial(u)
    this.center = net.offer.center
    // Tiles by link midpoint and junction centre.
    for (const l of n.links) {
      along(l, l.length / 2, this.pt)
      this.tile(this.pt[0], this.pt[1]).links.push(l.id)
    }
    for (const j of n.junctions) this.tile(j.x, j.z).junctions.push(j.id)
    if (geo)
      geo.buildings.forEach((b, i) => {
        if (b.p.length < 3) return
        const [x, z] = local(this.center, b.p[0])
        this.tile(x, z).buildings.push(i)
      })
    for (const l of n.links) {
      if (l.cls > 3 || l.a === l.b) continue
      for (let k = 1; k < l.points.length; k++) {
        const a = l.points[k - 1],
          b = l.points[k]
        for (let cx = Math.floor(Math.min(a[0], b[0]) / 32); cx <= Math.floor(Math.max(a[0], b[0]) / 32); cx++)
          for (let cz = Math.floor(Math.min(a[1], b[1]) / 32); cz <= Math.floor(Math.max(a[1], b[1]) / 32); cz++) {
            const key = cx * 4096 + cz
            let list = this.roadCells.get(key)
            if (!list) this.roadCells.set(key, (list = []))
            if (list[list.length - 1] !== l.id) list.push(l.id)
          }
      }
    }
    this.place(net)
    const lampColor = u.lifeLampColor?.value ?? new T.Color(1, 0.84, 0.64)
    const models = propModels([lampColor.r, lampColor.g, lampColor.b])
    const material = propMaterial(u)
    for (const [kind, list] of this.groupProps()) {
      const geometry = models[kind]
      geometry.setAttribute('signal', new T.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(T.DynamicDrawUsage))
      const mesh = new T.InstancedMesh(geometry, material, Math.max(1, list.length))
      mesh.count = 0
      mesh.castShadow = kind !== 'lampHead' && kind !== 'signalHead' && kind !== 'walkHead'
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.name = 'street-life:' + kind
      this.group.add(mesh)
      this.props.set(kind, { mesh, list })
    }
    for (const [kind, g] of Object.entries(models)) if (!this.props.has(kind as PropKind)) g.dispose()
    this.field = new LightField(u.lifeFieldBox?.value ?? new T.Vector4())
    if (u.lifeField) u.lifeField.value = this.field.target.texture
    this.group.add(this.lampGlow.mesh, this.signalGlow.mesh)
  }

  private tile(x: number, z: number) {
    const ix = Math.floor(x / tileSize),
      iz = Math.floor(z / tileSize)
    const k = ix * 1000 + iz
    let t = this.tiles.get(k)
    if (!t) this.tiles.set(k, (t = { mesh: null, links: [], junctions: [], buildings: [], front: null, x: (ix + 0.5) * tileSize, z: (iz + 0.5) * tileSize }))
    return t
  }

  private placements: Placement[] = []
  private groupProps() {
    const by = new Map<PropKind, Placement[]>()
    for (const p of this.placements) {
      let list = by.get(p.kind)
      if (!list) by.set(p.kind, (list = []))
      list.push(p)
    }
    return by
  }

  /** Decide where every piece of furniture and every parked car stands (deterministic). */
  private place(net: Network) {
    const n = this.n,
      pt = this.pt,
      r = rng(4127)
    const add = (kind: PropKind, x: number, z: number, heading: number, extra?: Partial<Placement>, y?: number) => {
      const m = new T.Matrix4().compose(
        new T.Vector3(x, y ?? this.ground.height(x, z) + kerbHeight, z),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), heading),
        new T.Vector3(1, 1, 1),
      )
      const p: Placement = { kind, m, x, z, ...extra }
      this.placements.push(p)
      return p
    }
    // Point on a link at along m, lateral o (right of a→b), and the heading facing the road centre.
    const at = (l: Link, m: number, o: number) => {
      along(l, m, pt)
      const x = pt[0] - pt[3] * o,
        z = pt[1] + pt[2] * o
      // Facing the road: towards −lateral.
      const face = Math.atan2(pt[3] * Math.sign(o), -pt[2] * Math.sign(o))
      return { x, z, face, dx: pt[2], dz: pt[3] }
    }
    // Each stop with the point a little way along the line's own street, so the shelter or platform
    // lines up with the street the vehicle actually uses.
    const hubStops: { x: number; z: number; type: 'bus' | 'rail'; ax: number; az: number }[] = []
    let first = net.offer.homes.length + 1
    for (const line of net.offer.lines) {
      line.points.forEach((_, k) => {
        const hub = first + k
        const [x, z] = net.hubs[hub]
        const other = k + 1 < line.points.length ? hub + 1 : hub - 1
        const pts = net.paths[hub][other].points
        let ax = x,
          az = z
        for (let i = 1; i < pts.length; i++) {
          const d = Math.hypot(pts[i][0] - x, pts[i][1] - z)
          ax = pts[i][0]
          az = pts[i][1]
          if (d > 8) {
            const f = 8 / d
            ax = x + (pts[i][0] - x) * f
            az = z + (pts[i][1] - z) * f
            break
          }
        }
        if (!hubStops.some((h) => Math.hypot(h.x - x, h.z - z) < 25 && h.type === line.type)) hubStops.push({ x, z, type: line.type, ax, az })
      })
      first += line.points.length
    }
    /** A lamp post with its head over the road, unless another lamp already stands within `clear` metres. */
    const lamp = (x: number, z: number, face: number, clear = 0) => {
      if (clear > 0 && this.lampNear(x, z, clear)) return
      const post = add('lampPost', x, z, face)
      const head = new T.Vector3(...lampHeadAt).applyMatrix4(post.m)
      add('lampHead', head.x, head.z, face, undefined, head.y)
      const id = this.lamps.push({ x: head.x, y: head.y - 0.05, z: head.z, g: this.ground.height(head.x, head.z) + roadLift }) - 1
      const key = Math.floor(head.x / tileSize) * 1000 + Math.floor(head.z / tileSize)
      let bucket = this.lampTiles.get(key)
      if (!bucket) this.lampTiles.set(key, (bucket = []))
      bucket.push(id)
    }
    for (const l of n.links) {
      if (l.cls === 3 && l.a !== l.b) {
        // highways: a lamp every 48 m on the near side of each carriageway
        const start = l.setA + 4,
          end = l.length - l.setB - 4
        let k = 0
        for (let m = start + 12; m < end - 4; m += 48) {
          const side = l.oneway ? l.oneway : k++ % 2 ? 1 : -1
          const p = at(l, m, side * (l.half + 0.9))
          lamp(p.x, p.z, p.face, 20)
        }
      }
      const drive = l.cls <= 3 && l.cls !== 3
      if (!drive || l.a === l.b) continue
      const start = l.setA + 4,
        end = l.length - l.setB - 4
      if (end - start < 8) continue
      const edge = l.half + 0.55
      // Lamps: alternate sides on minor streets, both sides on arterials.
      const gap = l.cls === 0 ? 36 : 32
      let k = 0
      for (let m = start + 6 + r() * 8; m < end - 4; m += gap) {
        const sides = l.cls >= 2 ? [1, -1] : [k++ % 2 ? 1 : -1]
        for (const side of sides) {
          const p = at(l, m + (side < 0 ? gap / 2 : 0), side * edge)
          if (m + (side < 0 ? gap / 2 : 0) > end - 2) continue
          if (inDriveway(l, side as 1 | -1, m + (side < 0 ? gap / 2 : 0), 0.6)) continue
          lamp(p.x, p.z, p.face)
        }
      }
      // Hydrants, bins, benches, pay stations, news boxes.
      for (let m = start + 10 + r() * 30; m < end; m += 70 + r() * 50) {
        const side = r() < 0.5 ? 1 : -1
        if (inDriveway(l, side, m, 0.6)) continue
        const p = at(l, m, side * (l.half + 0.45))
        add('hydrant', p.x, p.z, p.face)
      }
      // Benches, bins, planters, news boxes and bike racks on the busier streets; mailboxes now and then.
      if (l.cls >= 1)
        for (let m = start + 14 + r() * 24; m < end; m += 34 + r() * 40) {
          const side = r() < 0.5 ? 1 : -1
          const x = r()
          const kind: PropKind = x < 0.24 ? 'bench' : x < 0.46 ? 'bin' : x < 0.62 ? 'planter' : x < 0.78 ? 'bikeRack' : x < 0.88 ? 'newsBox' : x < 0.94 ? 'mailbox' : 'bin'
          const o = kind === 'bikeRack' || kind === 'planter' ? l.half + sidewalkWidth - 0.55 : l.half + sidewalkWidth - 0.5
          const p = at(l, m, side * o)
          add(kind, p.x, p.z, kind === 'bikeRack' || kind === 'planter' ? p.face + Math.PI / 2 : p.face)
        }
      else
        for (let m = start + 25 + r() * 40; m < end; m += 80 + r() * 70) {
          const side = r() < 0.5 ? 1 : -1
          if (inDriveway(l, side, m, 1)) continue
          const p = at(l, m, side * (l.half + sidewalkWidth - 0.45))
          add(r() < 0.5 ? 'bin' : 'mailbox', p.x, p.z, p.face)
        }
      // Speed limit near the start of each direction on collectors and arterials.
      if (l.cls >= 1 && end - start > 50)
        for (const side of [1, -1] as const) {
          const m = side === 1 ? start + 8 : end - 8
          const p = at(l, m, side * (l.half + 0.5))
          add('speedSign', p.x, p.z, Math.atan2(pt[2] * side, pt[3] * side) + Math.PI)
        }
      // Parking lanes with pay stations and parked cars.
      for (const side of [1, -1]) {
        const bit = side === 1 ? 1 : 2
        if (!(l.parking & bit) || bikeLaneSide(l) === side) continue
        const lateral = side * (l.half - 1.05)
        for (let m = start + 4; m < end - 3; m += 6.4) {
          if (r() < 0.32) continue
          if (inDriveway(l, side as 1 | -1, m, 2.6)) continue
          const p = at(l, m, lateral)
          if (hubStops.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 30)) continue
          const heading = Math.atan2(pt[2] * side, pt[3] * side)
          this.parked.push({ x: p.x, z: p.z, heading, style: Math.floor(r() * 256), color: Math.floor(r() * 16777216), link: l.id, m, side: side as 1 | -1 })
        }
        if (l.cls === 1 && end - start > 60) {
          const p = at(l, start + 12, side * (l.half + 0.5))
          add('payStation', p.x, p.z, p.face)
          for (let m = start + 20; m < end - 6; m += 12.8) {
            const q = at(l, m, side * (l.half + 0.45))
            add('meter', q.x, q.z, q.face)
          }
        }
        // parking regulation plates every half block
        for (let m = start + 6; m < end - 4; m += 45) {
          if (inDriveway(l, side as 1 | -1, m, 1)) continue
          const q = at(l, m, side * (l.half + 0.4))
          add('signPost', q.x, q.z, Math.atan2(pt[2] * side, pt[3] * side) + Math.PI)
        }
      }
    }
    // Junction furniture.
    for (const j of n.junctions) {
      const roads = j.legs.map((g, i) => ({ g, i })).filter(({ g }) => n.links[g.link].cls <= 2 && n.links[g.link].a !== n.links[g.link].b)
      if (roads.length < 3) continue
      for (const { g, i } of roads) {
        const l = n.links[g.link]
        const set = g.out === 1 ? l.setA : l.setB
        const m = g.out === 1 ? set + 0.8 : l.length - set - 0.8
        // Arriving traffic keeps to the left of the outward direction (the right of its own travel).
        const side = -g.out
        const o = side * (l.half + 0.7)
        const p = at(l, m, o)
        const outward = Math.atan2(pt[2] * g.out, pt[3] * g.out)
        if (j.signal) {
          // Near-side mast arm over the arriving lanes; heads face arriving drivers.
          const pole = add('signalPole', p.x, p.z, p.face)
          signalHeadMounts.forEach((mount, k) => {
            if (k > 0 && l.lanes < 2 && l.half < 5) return
            const head = new T.Vector3(...mount).applyMatrix4(pole.m)
            add('signalHead', head.x, head.z, outward, { j: j.id, leg: i }, head.y)
          })
          // Walk head facing across this leg's crosswalk.
          const wh = new T.Vector3(...walkHeadAt).applyMatrix4(pole.m)
          if (g.cross >= 0) add('walkHead', wh.x, wh.z, outward + (Math.PI / 2) * side, { j: j.id, leg: i, walk: true }, wh.y)
        } else if (g.stop) {
          add('stopSign', p.x, p.z, outward)
        }
        // a lamp on every other corner, just past the crossing on the departing side, where the blocks between
        // junctions are too short for lamps of their own
        if (i % 2 === 0) {
          const c = at(l, g.out === 1 ? set + 3.5 : l.length - set - 3.5, g.out * (l.half + 0.55))
          lamp(c.x, c.z, c.face, 16)
        }
        // corner clutter on busy junctions: a bin, sometimes news boxes or a bike rack, bollards by the crossing
        if (j.signal || j.cls >= 1) {
          const c = at(l, g.out === 1 ? set + 2.2 : l.length - set - 2.2, side * (l.half + sidewalkWidth - 0.5))
          const x = r()
          if (x < 0.45) add('bin', c.x, c.z, c.face)
          else if (x < 0.62) add('newsBox', c.x, c.z, c.face)
          else if (x < 0.74 && l.cls >= 1) {
            const d = at(l, g.out === 1 ? set + 4.5 : l.length - set - 4.5, side * (l.half + sidewalkWidth - 0.55))
            add('bikeRack', d.x, d.z, d.face + Math.PI / 2)
          }
          if (j.signal && g.cross >= 0 && r() < 0.5)
            for (const dm of [-0.9, 0.9]) {
              const b = at(l, g.out === 1 ? set - 1.5 + dm : l.length - set + 1.5 + dm, -side * (l.half + 0.45))
              add('bollard', b.x, b.z, b.face)
            }
        }
      }
      if (j.cls >= 1 || j.signal) {
        const { g } = roads[0]
        const l = n.links[g.link]
        const set = g.out === 1 ? l.setA : l.setB
        const p = at(l, g.out === 1 ? Math.max(0, set - 1) : l.length - Math.max(0, set - 1), g.out * (l.half + sidewalkWidth - 0.4))
        add('streetSign', p.x, p.z, p.face)
      }
    }
    // Shelters and platforms at the scenario's stops, on both sides of the nearest street.
    for (const s of hubStops) {
      let best = -1,
        bestD = Infinity,
        bestM = 0
      for (const l of n.links) {
        if (l.cls > 2 || l.a === l.b) continue
        for (let k = 1; k < l.points.length; k++) {
          const a = l.points[k - 1],
            b = l.points[k]
          const dx = b[0] - a[0],
            dz = b[1] - a[1]
          const len2 = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((s.ax - a[0]) * dx + (s.az - a[1]) * dz) / len2))
          const d = Math.hypot(a[0] + dx * t - s.ax, a[1] + dz * t - s.az)
          if (d < bestD) {
            bestD = d
            best = l.id
            bestM = l.cum[k - 1] + Math.sqrt(len2) * t
          }
        }
      }
      if (best < 0) continue
      const l = n.links[best]
      const lo = l.setA + 8,
        hi = l.length - l.setB - 8
      const m = hi > lo ? Math.max(lo, Math.min(hi, bestM)) : l.length / 2
      for (const side of [1, -1]) {
        if (s.type === 'bus') {
          const zones = this.busZones.get(l.id) ?? []
          zones.push({ m, side: side as 1 | -1 })
          this.busZones.set(l.id, zones)
          const p = at(l, m, side * (l.half + sidewalkWidth - 0.85))
          // Shelter is 4.3 m along its x axis with the open side at +z (towards the road).
          add('shelter', p.x, p.z, p.face)
          const w = at(l, m + 2.5, side * (l.half + 0.7))
          this.stops.push({ x: w.x, z: w.z, face: w.face, type: 'bus' })
        } else {
          const p = at(l, m, side * (l.half + 1.5))
          add('platform', p.x, p.z, p.face, undefined, this.ground.height(p.x, p.z) + roadLift)
          const w = at(l, m + 3, side * (l.half + 0.9))
          this.stops.push({ x: w.x, z: w.z, face: w.face, type: 'rail' })
        }
      }
    }
  }

  /** Builds the surface mesh for one tile. */
  private build(key: number) {
    const t = this.tiles.get(key)!
    const n = this.n,
      g = this.ground
    const b = new Builder(g)
    const pt = this.pt
    for (const id of t.links) {
      const l = n.links[id]
      if (l.cls === 5) continue
      const from = l.cls === 4 ? 0 : l.setA,
        to = l.cls === 4 ? l.length : l.length - l.setB
      if (to - from < 0.2) continue
      const half = l.half
      const P = (m: number, o: number, lift: number): P => {
        along(l, m, pt)
        const x = pt[0] - pt[3] * o,
          z = pt[1] + pt[2] * o
        return [x, g.height(x, z) + lift, z, m, o]
      }
      const breaks: number[] = []
      for (const sd of [1, -1] as const) for (const [a, c] of driveways(l, sd)) breaks.push(a - 0.9, a, c, c + 0.9)
      const st = stations(l, from, to, l.cls === 3 ? 10 : 6, breaks)
      const footpath = l.cls >= 4
      const gw = l.cls <= 2 ? gutterWidth : 0
      const lat = footpath ? [-half, 0, half] : gw ? [-half, -half + gw, 0, half - gw, half] : [-half, 0, half]
      const rows = lat.map((o) => st.map((m) => P(m, o, roadLift)))
      const lc = laneCentre(l)
      for (let k = 0; k < rows.length - 1; k++) {
        const gut = gw > 0 && (k === 0 || k === rows.length - 2)
        if (footpath) b.strip(rows[k], rows[k + 1], colors.path, Surf.pavement, -1)
        else b.strip(rows[k], rows[k + 1], gut ? colors.gutter : colors.asphalt[l.cls], gut ? Surf.gutter : Surf.asphalt, gut ? half : lc)
      }
      if (footpath) continue
      if (l.cls !== 3) for (const sd of [1, -1] as const) this.pavement(b, l, st, sd, P)
      this.markings(b, l, st, P)
    }
    for (const id of t.junctions) this.junction(b, n.junctions[id])
    if (!b.pos.length) return null
    const mesh = new T.Mesh(b.geometry(), this.material)
    mesh.receiveShadow = true
    mesh.name = 'street-life:tile'
    return mesh
  }

  /** Kerb (face, chamfer, top band) and pavement on one side, dropping to a low lip across driveways. */
  private pavement(b: Builder, l: Link, st: number[], sd: 1 | -1, P: (m: number, o: number, lift: number) => P) {
    const half = l.half,
      w = sidewalkWidth,
      kh = kerbHeight
    const pt = this.pt,
      g = this.ground
    const o = (d: number) => sd * (half + d)
    const rows: P[][] = [[], [], [], [], [], []]
    for (const m of st) {
      const hk = kh * kerbScale(l, sd, m)
      rows[0].push(P(m, o(0), roadLift))
      rows[1].push(P(m, o(0), roadLift + hk - 0.015))
      rows[2].push(P(m, o(0.015), roadLift + hk))
      rows[3].push(P(m, o(0.16), roadLift + hk))
      rows[4].push(P(m, o(0.95), roadLift + kh))
      rows[5].push(P(m, o(w), roadLift + kh))
    }
    for (let k = 1; k < st.length; k++) {
      along(l, (st[k] + st[k - 1]) / 2, pt)
      const nx = pt[3] * sd,
        nz = -pt[2] * sd
      // kerb face: lateral carries height above the road for the grime gradient
      const a0 = rows[0][k - 1],
        a1 = rows[1][k - 1],
        b0 = rows[0][k],
        b1 = rows[1][k]
      const hgt = (p: P, h: number): P => [p[0], p[1], p[2], p[3], h]
      b.wall(hgt(a0, 0), hgt(a1, a1[1] - a0[1]), hgt(b0, 0), hgt(b1, b1[1] - b0[1]), nx, nz, colors.kerb, Surf.kerb)
      // outer edge down into the ground
      const oa = rows[5][k - 1],
        ob = rows[5][k]
      const ga: P = [oa[0], g.height(oa[0], oa[2]) - 0.3, oa[2], oa[3], oa[4]],
        gb: P = [ob[0], g.height(ob[0], ob[2]) - 0.3, ob[2], ob[3], ob[4]]
      b.wall(ga, oa, gb, ob, -nx, -nz, colors.kerb, Surf.kerb)
    }
    const top = (r: P[]) => r.map((p) => [p[0], p[1], p[2], p[3], 0.3] as P)
    b.strip(top(rows[1]), top(rows[2]), colors.kerb, Surf.kerb)
    b.strip(top(rows[2]), top(rows[3]), colors.kerb, Surf.kerb)
    b.strip(rows[3], rows[4], colors.pavement, Surf.pavement, half)
    b.strip(rows[4], rows[5], colors.pavement, Surf.pavement, half)
  }

  private markings(b: Builder, l: Link, st: number[], P: (m: number, o: number, lift: number) => P) {
    const from = st[0],
      to = st[st.length - 1]
    const len = to - from
    if (len < 6) return
    const span = (m0: number, m1: number) => {
      const out = [m0]
      for (const m of st) if (m > m0 + 0.2 && m < m1 - 0.2) out.push(m)
      out.push(m1)
      return out
    }
    const bar = (m0: number, m1: number, o0: number, o1: number, hex: number, kind: number) => {
      const ms = span(Math.max(from, m0), Math.min(to, m1))
      if (ms[ms.length - 1] - ms[0] < 0.02) return
      b.strip(
        ms.map((m) => P(m, o0, paintLift)),
        ms.map((m) => P(m, o1, paintLift)),
        hex,
        kind,
      )
    }
    const line = (o: number, w: number, hex: number, dash = 0, gap = 0, m0 = from, m1 = to) => {
      const kind = hex === colors.yellow ? Surf.yellow : Surf.white
      if (!dash) return bar(m0, m1, o - w / 2, o + w / 2, hex, kind)
      for (let m = m0 + 1.5; m + dash < m1 - 1; m += dash + gap) bar(m, m + dash, o - w / 2, o + w / 2, hex, kind)
    }
    /** A thin stroke between two road-local points (glyphs: arrows, bike symbols, letters). */
    const stroke = (m0: number, o0: number, m1: number, o1: number, w: number, hex: number, kind = Surf.white) => {
      const dm = m1 - m0,
        dd = o1 - o0
      const l2 = Math.hypot(dm, dd) || 1
      const nm = (-dd / l2) * (w / 2),
        no = (dm / l2) * (w / 2)
      const a = P(m0 + nm, o0 + no, paintLift),
        c = P(m0 - nm, o0 - no, paintLift),
        d = P(m1 + nm, o1 + no, paintLift),
        e = P(m1 - nm, o1 - no, paintLift)
      b.tri(a, c, e, hex, kind)
      b.tri(a, e, d, hex, kind)
    }
    const W = colors.white
    if (l.oneway) {
      line(-l.half + 0.5, 0.12, colors.yellow)
      line(l.half - 0.5, 0.15, W)
      line(-1.7, 0.12, W, 3, 9)
      line(1.7, 0.12, W, 3, 9)
      return
    }
    if (l.cls >= 1) {
      line(-0.11, 0.1, colors.yellow)
      line(0.11, 0.1, colors.yellow)
    } else if (len > 70) line(0, 0.1, colors.yellow, 3, 9)
    const bike = bikeLaneSide(l)
    if (l.cls === 1)
      for (const sd of [1, -1] as const) {
        const bit = sd === 1 ? 1 : 2
        if (bike === sd) {
          // painted bike lane: solid line, green conflict zones at both ends, a bike symbol every 55 m
          const edge = l.half - gutterWidth - bikeLaneWidth
          line(sd * edge, 0.15, W)
          const inner = sd * (edge + 0.1),
            outer = sd * (l.half - gutterWidth - 0.05)
          bar(from, from + 10, inner, outer, colors.green, Surf.green)
          bar(to - 16, to, inner, outer, colors.green, Surf.green)
          for (let m = from + 22; m < to - 22; m += 55) {
            const c = sd * (edge + bikeLaneWidth / 2)
            const dir = sd
            for (const wm of [-0.55, 0.55]) {
              const cm = m + wm * dir
              for (let k = 0; k < 8; k++) {
                const a0 = (k / 8) * Math.PI * 2,
                  a1 = ((k + 1) / 8) * Math.PI * 2
                stroke(cm + Math.cos(a0) * 0.32, c + Math.sin(a0) * 0.32, cm + Math.cos(a1) * 0.32, c + Math.sin(a1) * 0.32, 0.06, W)
              }
            }
            stroke(m - 0.55 * dir, c, m, c, 0.06, W)
            stroke(m, c, m + 0.55 * dir, c, 0.06, W)
            stroke(m - 0.2 * dir, c, m + 0.05 * dir, c + 0.38, 0.06, W)
            stroke(m + 0.05 * dir, c + 0.38, m + 0.35 * dir, c + 0.38, 0.06, W)
          }
        } else if (l.parking & bit) {
          line(sd * 2.5, 0.1, W)
          // parking stall ticks
          for (let m = from + 4; m < to - 3; m += 6.4) bar(m - 0.05, m + 0.05, sd * 2.5, sd * 3.15, W, Surf.white)
        }
      }
    if (l.cls === 0 && len > 30)
      for (const sd of [1, -1] as const) {
        if (!(l.parking & (sd === 1 ? 1 : 2))) continue
        for (let m = from + 4; m < to - 3; m += 6.4) if (!inDriveway(l, sd, m)) bar(m - 0.05, m + 0.05, sd * (l.half - 2.1), sd * (l.half - 1.7), W, Surf.white)
      }
    if (l.cls === 2) {
      for (const s of [1, -1]) {
        line(s * 3.1, 0.12, W, 3, 9)
        line(s * 6.1, 0.14, W)
      }
    }
    if (l.cls === 3) {
      for (const s of [1, -1]) {
        line(s * 3.45, 0.12, W, 3, 9)
        line(s * 6.55, 0.12, W, 3, 9)
        line(s * 9.1, 0.15, W)
      }
    }
    // lane arrows on the approach to junctions of three or more streets
    if (l.cls >= 1 && l.cls <= 2 && len > 40) {
      for (const dir of [1, -1] as const) {
        const end = this.n.junctions[dir === 1 ? l.b : l.a]
        if (end.legs.length < 3) continue
        const offs = l.offsets[dir === 1 ? 0 : 1]
        const m = dir === 1 ? to - 14 : from + 14
        for (const off of offs) {
          const c = dir * off
          stroke(m - 3 * dir, c, m + 0.6 * dir, c, 0.16, W)
          b.tri(P(m + 0.5 * dir, c - 0.48, paintLift), P(m + 0.5 * dir, c + 0.48, paintLift), P(m + 2.3 * dir, c, paintLift), W, Surf.white)
        }
      }
    }
    // bus stop: a dashed box along the kerb and BUS in block letters, elongated along the road and reading left to
    // right for the driver pulling in
    for (const stop of this.busZones.get(l.id) ?? []) {
      const sd = stop.side
      if (bikeLaneSide(l) === sd) continue
      const m0 = stop.m - 9,
        m1 = stop.m + 9
      const inner = sd * (l.half - gutterWidth - 2.6),
        outer = sd * (l.half - gutterWidth - 0.1)
      for (let m = m0; m < m1; m += 1.2) bar(m, Math.min(m1, m + 0.6), inner - 0.06, inner + 0.06, W, Surf.white)
      bar(m0 - 0.08, m0 + 0.08, inner, outer, W, Surf.white)
      bar(m1 - 0.08, m1 + 0.08, inner, outer, W, Surf.white)
      const dir = sd // travel direction of traffic on this side
      const c = (inner + outer) / 2
      const hgt = 2.1,
        wid = 0.46,
        gap = 0.62
      const base = stop.m - (hgt / 2) * dir
      // letter-local x (left → right for the driver) maps to lateral, y (bottom → top) to along
      const glyph = (k: number, segs: number[][]) => {
        const x0 = (k - 1) * gap - wid / 2
        for (const [ax, ay, bx, by] of segs)
          stroke(base + ay * hgt * dir, c + (x0 + ax) * dir, base + by * hgt * dir, c + (x0 + bx) * dir, 0.12, W)
      }
      const w = wid
      glyph(0, [
        [0, 0, 0, 1],
        [0, 1, w * 0.75, 1],
        [0, 0.5, w * 0.75, 0.5],
        [0, 0, w * 0.75, 0],
        [w * 0.75, 1, w, 0.78],
        [w, 0.78, w * 0.75, 0.5],
        [w * 0.75, 0.5, w, 0.22],
        [w, 0.22, w * 0.75, 0],
      ])
      glyph(1, [
        [0, 1, 0, 0.1],
        [0, 0.1, w * 0.2, 0],
        [w * 0.2, 0, w * 0.8, 0],
        [w * 0.8, 0, w, 0.1],
        [w, 0.1, w, 1],
      ])
      glyph(2, [
        [w, 1, w * 0.15, 1],
        [w * 0.15, 1, 0, 0.9],
        [0, 0.9, 0, 0.6],
        [0, 0.6, w * 0.15, 0.5],
        [w * 0.15, 0.5, w * 0.85, 0.5],
        [w * 0.85, 0.5, w, 0.4],
        [w, 0.4, w, 0.1],
        [w, 0.1, w * 0.85, 0],
        [w * 0.85, 0, 0, 0],
      ])
    }
  }

  private junction(b: Builder, j: Junction) {
    const n = this.n,
      g = this.ground,
      pt = this.pt
    const legs = j.legs.filter((leg) => n.links[leg.link].cls <= 3 && n.links[leg.link].a !== n.links[leg.link].b)
    if (legs.length < 2) return
    interface Edge {
      right: XY
      left: XY
      ro: XY
      lo: XY
      u: XY
      cls: number
      leg: (typeof legs)[number]
      l: Link
      set: number
    }
    const edges: Edge[] = legs.map((leg) => {
      const l = n.links[leg.link]
      const set = leg.out === 1 ? l.setA : l.setB
      along(l, leg.out === 1 ? set : l.length - set, pt)
      const ux = pt[2] * leg.out,
        uz = pt[3] * leg.out
      const h = l.half,
        w = l.cls === 3 || l.cls === 4 ? 0 : sidewalkWidth
      return {
        right: [pt[0] - uz * h, pt[1] + ux * h],
        left: [pt[0] + uz * h, pt[1] - ux * h],
        ro: [pt[0] - uz * (h + w), pt[1] + ux * (h + w)],
        lo: [pt[0] + uz * (h + w), pt[1] - ux * (h + w)],
        u: [ux, uz],
        cls: l.cls,
        leg,
        l,
        set,
      }
    })
    // Rounded kerb from leg i's left edge to leg i+1's right edge (quadratic through the kerb lines' meeting point).
    const curve = (a: XY, ua: XY, c: XY, uc: XY, steps: number): XY[] => {
      // Solve a − ua·s = c − uc·t.
      const det = -ua[0] * uc[1] + ua[1] * uc[0]
      let ctrl: XY | null = null
      if (Math.abs(det) > 0.05) {
        const rx = c[0] - a[0],
          rz = c[1] - a[1]
        const s = (-rx * uc[1] + rz * uc[0]) / det
        const tt = (ua[0] * rz - ua[1] * rx) / det
        if (s > -1 && s < 22 && tt > -1 && tt < 22) ctrl = [a[0] - ua[0] * s, a[1] - ua[1] * s]
      }
      const out: XY[] = []
      for (let k = 0; k <= steps; k++) {
        const t = k / steps
        if (!ctrl) out.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t])
        else {
          const v = 1 - t
          out.push([v * v * a[0] + 2 * v * t * ctrl[0] + t * t * c[0], v * v * a[1] + 2 * v * t * ctrl[1] + t * t * c[1]])
        }
      }
      return out
    }
    const at3 = (p: XY, lift: number, lat = 0): P => [p[0], g.height(p[0], p[1]) + lift, p[1], 0, lat]
    const mixXY = (a: XY, c: XY, t: number): XY => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
    const ring: XY[] = []
    const k = edges.length
    const kh = kerbHeight
    for (let i = 0; i < k; i++) {
      const e = edges[i],
        f = edges[(i + 1) % k]
      ring.push(e.right, e.left)
      const kerb = curve(e.left, e.u, f.right, f.u, 8)
      ring.push(...kerb.slice(1, -1))
      // Corner pavement: kerb face, chamfer, kerb band, then slabs to the outer curve.
      if (e.cls <= 2 && f.cls <= 2 && k > 1) {
        const outer = curve(e.lo, e.u, f.ro, f.u, 8)
        const at = (t: number) => kerb.map((p, s) => mixXY(p, outer[s], t))
        const w = sidewalkWidth
        const r1 = at(0.015 / w),
          r2 = at(0.16 / w)
        b.strip(
          kerb.map((p) => at3(p, roadLift + kh - 0.015, 0.3)),
          r1.map((p) => at3(p, roadLift + kh, 0.3)),
          colors.kerb,
          Surf.kerb,
        )
        b.strip(
          r1.map((p) => at3(p, roadLift + kh, 0.3)),
          r2.map((p) => at3(p, roadLift + kh, 0.3)),
          colors.kerb,
          Surf.kerb,
        )
        b.strip(
          r2.map((p) => at3(p, roadLift + kh)),
          outer.map((p) => at3(p, roadLift + kh)),
          colors.pavement,
          Surf.pavement,
          -1,
        )
        for (let s = 1; s < kerb.length; s++) {
          const a = kerb[s - 1],
            c = kerb[s]
          const nx = j.x - (a[0] + c[0]) / 2,
            nz = j.z - (a[1] + c[1]) / 2
          const nl = Math.hypot(nx, nz) || 1
          b.wall(at3(a, roadLift, 0), at3(a, roadLift + kh - 0.015, kh), at3(c, roadLift, 0), at3(c, roadLift + kh - 0.015, kh), nx / nl, nz / nl, colors.kerb, Surf.kerb)
        }
      }
    }
    // Asphalt apron: the ring of stop lines and kerb curves, triangulated (merged junctions are not
    // star-shaped around their centre, so a fan would leave gaps). Fall back to a fan if it fails.
    const asphalt = colors.asphalt[Math.min(2, j.cls)]
    const lift = (p: XY) => at3(p, roadLift)
    let tris: number[][] = []
    try {
      tris = T.ShapeUtils.triangulateShape(
        ring.map((p) => new T.Vector2(p[0], p[1])),
        [],
      )
    } catch {
      tris = []
    }
    let area = 0
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i],
        q = ring[(i + 1) % ring.length]
      area += p[0] * q[1] - q[0] * p[1]
    }
    let covered = 0
    for (const [x, y, z] of tris) {
      const p = ring[x],
        q = ring[y],
        r = ring[z]
      covered += Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]))
    }
    if (tris.length && Math.abs(covered - Math.abs(area)) < Math.abs(area) * 0.05 + 1)
      for (const [x, y, z] of tris) b.tri(lift(ring[x]), lift(ring[y]), lift(ring[z]), asphalt, Surf.junction)
    else {
      const centre: P = [j.x, g.height(j.x, j.z) + roadLift, j.z, 0, 0]
      for (let i = 0; i < ring.length; i++) b.tri(centre, lift(ring[i]), lift(ring[(i + 1) % ring.length]), asphalt, Surf.junction)
    }
    // Crosswalks (continental bars), stop bars and tactile pads where the crossing meets the kerb.
    for (const e of edges) {
      if (!e.leg.marked || e.cls > 2) continue
      const set = e.set
      const l = e.l
      const sign = e.leg.out
      const m0 = Math.max(0, set - 1.0 - 3.2),
        m1 = Math.max(0, set - 1.0)
      const at = (m: number, o: number, lift = paintLift): P => {
        along(l, sign === 1 ? m : l.length - m, pt)
        const ux = pt[2] * sign,
          uz = pt[3] * sign
        const x = pt[0] - uz * o,
          z = pt[1] + ux * o
        return [x, g.height(x, z) + lift, z, sign === 1 ? m : l.length - m, o]
      }
      for (let o = -l.half + 0.5; o < l.half - 0.4; o += 1.1) {
        b.strip([at(m0, o), at(m1, o)], [at(m0, o + 0.55), at(m1, o + 0.55)], colors.white, Surf.crossing)
      }
      // Stop bar across the arriving lanes (left of outward), just behind the crosswalk.
      b.strip([at(set - 0.55, -l.half + 0.2), at(set - 0.05, -l.half + 0.2)], [at(set - 0.55, -0.15), at(set - 0.05, -0.15)], colors.white, Surf.white)
      const mc = (m0 + m1) / 2
      for (const sd of [1, -1]) {
        const lift = roadLift + kerbHeight + 0.004
        const o0 = sd * (l.half + 0.18),
          o1 = sd * (l.half + 0.8)
        b.strip([at(mc - 0.75, o0, lift), at(mc + 0.75, o0, lift)], [at(mc - 0.75, o1, lift), at(mc + 0.75, o1, lift)], colors.tactile, Surf.tactile)
      }
    }
  }

  /** Whether a lamp head stands within `r` metres of (x, z). */
  private lampNear(x: number, z: number, r: number) {
    const ix = Math.floor(x / tileSize),
      iz = Math.floor(z / tileSize)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const id of this.lampTiles.get((ix + dx) * 1000 + iz + dz) ?? []) {
          const p = this.lamps[id]
          if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) return true
        }
    return false
  }

  /** The `k` lamp heads nearest to (x, z) within 160 m, nearest first, written into `out` as [x, y, z] (reusing its
   * arrays) and their ids into `ids`. Allocation-free once `out` holds k arrays. */
  nearestLamps(x: number, z: number, k: number, out: number[][], ids?: number[]) {
    k = Math.min(k, this.bestD.length)
    const D = this.bestD,
      I = this.bestI
    let n = 0
    const ix = Math.floor(x / tileSize),
      iz = Math.floor(z / tileSize)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.lampTiles.get((ix + dx) * 1000 + iz + dz)
        if (!list) continue
        for (const id of list) {
          const p = this.lamps[id]
          const d = (p.x - x) ** 2 + (p.z - z) ** 2
          if (d > 160 * 160 || (n === k && d >= D[n - 1])) continue
          let j = n < k ? n++ : n - 1
          while (j > 0 && D[j - 1] > d) {
            D[j] = D[j - 1]
            I[j] = I[j - 1]
            j--
          }
          D[j] = d
          I[j] = id
        }
      }
    out.length = n
    if (ids) ids.length = n
    for (let j = 0; j < n; j++) {
      const p = this.lamps[I[j]]
      const o = (out[j] ??= [0, 0, 0])
      o[0] = p.x
      o[1] = p.y
      o[2] = p.z
      if (ids) ids[j] = I[j]
    }
    return out
  }

  /** Ground-floor frontages of one tile that face a street: building edges of 3.5 m or more with a carriageway
   * within 15 m outside them and running alongside, cut into shop-sized stretches, each with its own light. */
  private frontages(t: Tile) {
    const out: Frontage[] = []
    const geo = this.geo
    if (!geo) return out
    const n = this.n
    for (const bi of t.buildings) {
      const b = geo.buildings[bi]
      const pts = b.p.map((q) => local(this.center, q))
      let m = pts.length
      if (m > 3 && pts[0][0] === pts[m - 1][0] && pts[0][1] === pts[m - 1][1]) m--
      let area = 0
      for (let i = 0; i < m; i++) {
        const a = pts[i],
          c = pts[(i + 1) % m]
        area += a[0] * c[1] - c[0] * a[1]
      }
      const shop = b.h >= 9
      for (let i = 0; i < m; i++) {
        let a = pts[i],
          c = pts[(i + 1) % m]
        // the outside on the right of a → c
        if (area < 0) [a, c] = [c, a]
        let tx = c[0] - a[0],
          tz = c[1] - a[1]
        const len = Math.hypot(tx, tz)
        if (len < 3.5) continue
        tx /= len
        tz /= len
        const nx = tz,
          nz = -tx
        const mx = (a[0] + c[0]) / 2,
          mz = (a[1] + c[1]) / 2
        let facing = false
        const cx = Math.floor(mx / 32),
          cz = Math.floor(mz / 32)
        for (let dx = -1; dx <= 1 && !facing; dx++)
          for (let dz = -1; dz <= 1 && !facing; dz++)
            for (const id of this.roadCells.get((cx + dx) * 4096 + cz + dz) ?? []) {
              const l = n.links[id]
              for (let k = 1; k < l.points.length; k++) {
                const p = l.points[k - 1],
                  q = l.points[k]
                const sx = q[0] - p[0],
                  sz = q[1] - p[1]
                const sl = Math.hypot(sx, sz) || 1
                if (Math.abs((sx * tx + sz * tz) / sl) < 0.75) continue
                const u = Math.max(0, Math.min(1, ((mx - p[0]) * sx + (mz - p[1]) * sz) / (sl * sl)))
                const rx = p[0] + sx * u - mx,
                  rz = p[1] + sz * u - mz
                const gap = Math.hypot(rx, rz) - l.half
                if (rx * nx + rz * nz > 0.5 && gap > -1 && gap < 15) {
                  facing = true
                  break
                }
              }
              if (facing) break
            }
        if (!facing) continue
        const parts = Math.max(1, Math.round(len / 7))
        for (let j = 0; j < parts; j++) {
          const seed = (bi * 7919 + i * 131 + j * 17) | 0
          const r1 = hash(seed),
            r2 = hash(seed + 0x9e37),
            r3 = hash(seed + 0x51ed)
          let colour = spillColours[0]
          for (let x = r2, k = 0; k < spillColours.length; k++) if ((x -= spillColours[k][3]) <= 0 || k === spillColours.length - 1) {
            colour = spillColours[k]
            break
          }
          // shops and lobbies under taller buildings; a porch light or a lit front room in front of houses
          const e = shop ? 0.45 + 0.6 * r3 : 0.15 + 0.12 * r3
          if (!shop) colour = spillColours[0]
          const f0 = j / parts,
            f1 = (j + 1) / parts
          out.push({
            ax: a[0] + (c[0] - a[0]) * f0,
            az: a[1] + (c[1] - a[1]) * f0,
            bx: a[0] + (c[0] - a[0]) * f1,
            bz: a[1] + (c[1] - a[1]) * f1,
            r: colour[0] * e,
            g: colour[1] * e,
            b: colour[2] * e,
            key: shop ? r1 : r1 * 2.2,
          })
        }
      }
    }
    return out
  }

  /** Street light after dark around the focus (fx, fz): the light field over `half` metres either side from every
   * lamp but `skip` (the ones lit per pixel) and from lit frontages, plus the lamp halos. `night` 0…1, `minute` of
   * the day (which shops are still lit), `wet` 0…1. Frontages are found tile by tile within `budgetMs`. */
  light(fx: number, fz: number, half: number, night: number, minute: number, wet: number, skip: readonly number[], budgetMs = 2) {
    const box = this.u.lifeFieldBox?.value
    if (!box || !this.u.lifeField || night < 0.03 || half <= 0) {
      if (box) box.w = 0
      this.fieldKey = ''
      this.lampGlow.begin()
      this.lampGlow.end()
      return
    }
    const texel = (2 * half) / FIELD
    const x0 = Math.floor((fx - half) / texel) * texel,
      z0 = Math.floor((fz - half) / texel) * texel
    const span = 2 * half
    const t0 = Math.floor(x0 / tileSize),
      t1 = Math.floor((x0 + span) / tileSize),
      s0 = Math.floor(z0 / tileSize),
      s1 = Math.floor((z0 + span) / tileSize)
    let fronts = 0
    const start = performance.now()
    for (let ix = t0; ix <= t1; ix++)
      for (let iz = s0; iz <= s1; iz++) {
        const t = this.tiles.get(ix * 1000 + iz)
        if (!t) continue
        if (!t.front && performance.now() - start < budgetMs) t.front = this.frontages(t)
        if (t.front) fronts += t.front.length
      }
    const share = litShare(minute)
    const key = x0 + ',' + z0 + ',' + span + ',' + Math.round(night * 60) + ',' + Math.round(share * 60) + ',' + fronts + ',' + skip.join(' ')
    if (key === this.fieldKey) return
    this.fieldKey = key
    box.set(x0, z0, 1 / span, 1)
    const lc = this.u.lifeLampColor?.value
    const lr = lc?.r ?? 1,
      lg = lc?.g ?? 0.84,
      lb = lc?.b ?? 0.64
    const f = this.field
    // lamps: every one in the box, those lit per pixel left out; halos for all of them
    let n = 0
    for (let ix = t0; ix <= t1; ix++)
      for (let iz = s0; iz <= s1; iz++) n += this.lampTiles.get(ix * 1000 + iz)?.length ?? 0
    const lampAttr = grow(f.lamps, 'lamp', 4, n),
      tintAttr = grow(f.lamps, 'tint', 3, n)
    const L = lampAttr.array as Float32Array,
      C = tintAttr.array as Float32Array
    const I = LAMP_I * night
    const size = 1.4 + 0.9 * wet,
      haze = night * (0.3 + 0.55 * wet)
    let k = 0
    this.lampGlow.begin()
    for (let ix = t0; ix <= t1; ix++)
      for (let iz = s0; iz <= s1; iz++)
        for (const id of this.lampTiles.get(ix * 1000 + iz) ?? []) {
          const p = this.lamps[id]
          if (p.x < x0 || p.z < z0 || p.x > x0 + span || p.z > z0 + span) continue
          this.lampGlow.push(p.x, p.y - 0.1, p.z, size, lr * haze, lg * haze, lb * haze)
          if (skip.includes(id)) continue
          L[k * 4] = p.x
          L[k * 4 + 1] = p.z
          L[k * 4 + 2] = p.y - p.g
          C[k * 3] = lr * I
          C[k * 3 + 1] = lg * I
          C[k * 3 + 2] = lb * I
          k++
        }
    this.lampGlow.end()
    f.lamps.instanceCount = k
    lampAttr.needsUpdate = tintAttr.needsUpdate = true
    // shopfronts
    const segAttr = grow(f.spill, 'seg', 4, fronts),
      spillAttr = grow(f.spill, 'spill', 3, fronts)
    const S = segAttr.array as Float32Array,
      P = spillAttr.array as Float32Array
    k = 0
    for (let ix = t0; ix <= t1; ix++)
      for (let iz = s0; iz <= s1; iz++)
        for (const fr of this.tiles.get(ix * 1000 + iz)?.front ?? []) {
          if (fr.key > share) continue
          S[k * 4] = fr.ax
          S[k * 4 + 1] = fr.az
          S[k * 4 + 2] = fr.bx
          S[k * 4 + 3] = fr.bz
          P[k * 3] = fr.r * night
          P[k * 3 + 1] = fr.g * night
          P[k * 3 + 2] = fr.b * night
          k++
        }
    f.spill.instanceCount = k
    segAttr.needsUpdate = spillAttr.needsUpdate = true
    f.dirty = true
  }

  /** Render the light field if it changed. Call from inside a render (the scene's onBeforeRender): it switches the
   * renderer's target and restores it. */
  renderField(r: T.WebGLRenderer) {
    this.field.render(r)
  }

  /** Show tiles and furniture near the focus. `time` is the traffic clock (s) for signal aspects. */
  update(fx: number, fz: number, radius: number, time: number, budgetMs = 4) {
    const show = radius > 0
    this.group.visible = show
    if (!show) return
    // Tiles: queue missing ones by distance, build within a time budget.
    let visible = 0
    const missing = this.missing
    missing.length = 0
    for (const [key, t] of this.tiles) {
      const d = Math.hypot(t.x - fx, t.z - fz) - tileSize * 0.71
      const want = d < radius
      if (want && !t.mesh) missing.push([d, key])
      if (t.mesh) t.mesh.visible = want
      if (want && t.mesh) visible++
    }
    this.visibleTiles = visible
    missing.sort((a, b) => a[0] - b[0])
    const start = performance.now()
    for (const [, key] of missing) {
      const t = this.tiles.get(key)!
      const mesh = this.build(key)
      t.mesh = mesh ?? new T.Mesh()
      t.mesh.visible = true
      this.group.add(t.mesh)
      if (performance.now() - start > budgetMs) break
    }
    // Furniture: refill when the focus moved.
    const near = Math.min(radius, 420)
    if (Math.hypot(fx - this.lastX, fz - this.lastZ) > 15 || Math.abs(near - this.lastR) > 20) {
      this.lastX = fx
      this.lastZ = fz
      this.lastR = near
      for (const [kind, { mesh, list }] of this.props) {
        // tall pieces carry the street's rhythm from afar; small ones only matter close by
        const reach = tall.has(kind) ? near : Math.min(near, 210)
        const ids = ((mesh as unknown as { ids?: Placement[] }).ids ??= [])
        let c = 0
        for (const p of list) {
          if (Math.abs(p.x - fx) > reach || Math.abs(p.z - fz) > reach) continue
          mesh.setMatrixAt(c, p.m)
          ids[c] = p
          c++
        }
        mesh.count = c
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    // Live signal aspects on visible heads, and a halo on each lit lens after dark.
    const night = this.u.lifeNight.value,
      wet = this.u.lifeWet.value
    const glows = this.signalGlow
    glows.begin()
    const halo = night * (0.45 + 1.1 * wet),
      size = 0.75 + 0.75 * wet
    for (const kind of signalKinds) {
      const entry = this.props.get(kind)
      if (!entry) continue
      const ids = (entry.mesh as unknown as { ids?: Placement[] }).ids
      if (!ids) continue
      const attr = entry.mesh.geometry.getAttribute('signal') as T.InstancedBufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < entry.mesh.count; i++) {
        const p = ids[i]
        const j = this.n.junctions[p.j!]
        const leg = j.legs[p.leg!]
        if (!j.signal) continue
        let lens = -1
        if (p.walk) {
          const walk = aspect(j.signal, leg.phase, time) === 0 && greenLeft(j.signal, 1 - leg.phase, time) > 8
          arr[i * 4] = walk ? 0 : 1
          arr[i * 4 + 3] = walk ? 1 : 0
          lens = walk ? 4 : 3
        } else {
          const a = aspect(j.signal, leg.phase, time)
          arr[i * 4] = a === 0 ? 1 : 0
          arr[i * 4 + 1] = a === 1 ? 1 : 0
          arr[i * 4 + 2] = a === 2 ? 1 : 0
          lens = a
        }
        if (halo < 0.02 || lens < 0 || (p.x - fx) ** 2 + (p.z - fz) ** 2 > 260 * 260) continue
        const [lx, ly, lz] = signalLens[lens]
        const v = this.v3.set(lx, ly, lz).applyMatrix4(p.m)
        const c = signalGlowColour[lens]
        glows.push(v.x, v.y, v.z, p.walk ? size * 0.6 : size, c[0] * halo, c[1] * halo, c[2] * halo)
      }
      attr.needsUpdate = true
    }
    glows.end()
  }

  dispose() {
    for (const t of this.tiles.values()) t.mesh?.geometry.dispose()
    this.material.dispose()
    const materials = new Set<T.Material>()
    for (const { mesh } of this.props.values()) {
      mesh.geometry.dispose()
      materials.add(mesh.material as T.Material)
    }
    for (const m of materials) m.dispose()
    this.field.dispose()
    this.lampGlow.dispose()
    this.signalGlow.dispose()
    if (this.u.lifeField?.value === this.field.target.texture) this.u.lifeField.value = null
    if (this.u.lifeFieldBox) this.u.lifeFieldBox.value.w = 0
  }
}

/** Lit lens positions in signal-head space (red, amber, green; walk head: hand, walking figure), see props.ts. */
const signalLens: [number, number, number][] = [
  [0, -0.31, 0.17],
  [0, -0.66, 0.17],
  [0, -1.01, 0.17],
  [-0.05, 0.08, 0.25],
  [0.09, 0.08, 0.25],
]
const signalGlowColour: [number, number, number][] = [
  [1, 0.08, 0.03],
  [1, 0.42, 0.04],
  [0.06, 1, 0.5],
  [1, 0.4, 0.06],
  [0.8, 0.92, 1],
]

/** Local [x, z] of world-pack POIs. */
export function poiPoints(center: XY, pois: { p: XY }[]): XY[] {
  return pois.map((p) => local(center, p.p))
}
