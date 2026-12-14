import * as T from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import type { Transport } from '../model/graph'
import type { XY } from '../model/offers'
import type { Ground } from './env/ground'
import type { SceneOverlay, SceneRoute } from './scene'
import { disposeTree } from './orbit'

/** Trajectory colour per mode (sRGB hex), exported so the interface can key its legends to the same hues. */
export const modeColors: Record<Transport, number> = {
  walk: 0xf2f6f7,
  bike: 0x7cf0a8,
  car: 0xffb54d,
  bus: 0xff86c2,
  // the interface's accent (#10b1ca): the transit leg of a life without its own tint is drawn in it
  rail: 0x10b1ca,
}

/** Polyline lifted onto the terrain, densified so it follows the ground between street nodes. */
export function drape(points: XY[], ground: Ground, lift: number, step = 22) {
  const out: number[] = []
  points.forEach(([x, z], i) => {
    if (i) {
      const [px, pz] = points[i - 1]
      const steps = Math.ceil(Math.hypot(x - px, z - pz) / step)
      for (let k = 1; k < steps; k++) {
        const t = k / steps,
          a = px + (x - px) * t,
          b = pz + (z - pz) * t
        out.push(a, ground.height(a, b) + lift, b)
      }
    }
    out.push(x, ground.height(x, z) + lift, z)
  })
  return out
}

/** Numeric signature of the day's legs (runs every frame on a list the interface rebuilds every frame). */
const mixHash = (h: number, n: number) => Math.imul(h ^ n, 0x01000193) >>> 0
const signatureOf = (routes: SceneRoute[]) => {
  let h = 0x811c9dc5
  for (const r of routes) {
    for (let i = 0; i < r.via.length; i++) h = mixHash(h, r.via.charCodeAt(i))
    h = mixHash(mixHash(mixHash(h, r.active ? 1 : 2), Math.round(r.path.meters)), r.path.points.length)
  }
  return h
}

/** How each means of travel draws, so the mode reads from the line itself when every leg shares a life's tint:
 * walking dotted, cycling in short dashes, the bus in long dashes, the car solid, rail as a double track. Dashes are
 * in metres at the reference distance and rescaled every frame to keep their size on screen. */
const PATTERN: Record<Transport, { dash: number; gap: number; width: number; track?: boolean }> = {
  walk: { dash: 2.6, gap: 5.4, width: 0.85 },
  bike: { dash: 9, gap: 5, width: 0.9 },
  bus: { dash: 26, gap: 6, width: 1 },
  car: { dash: 0, gap: 0, width: 1.05 },
  rail: { dash: 0, gap: 0, width: 1.3, track: true },
}
/** Camera distance (m) at which PATTERN's dash lengths are given. */
const PATTERN_AT = 900

/** The day's journeys: every leg faint, the active ones strong with a dash running in the direction of travel. A
 * life's tint (SceneInput.tint) colours every leg; without one each mode has its own colour. */
export class Trajectories {
  readonly group = new T.Group()
  private signature = -1
  private flows: LineMaterial[] = []
  private dashed: LineMaterial[] = []
  /** The faint legs' colour lines and their casings, whose opacity follows the light (frame). */
  private faint: LineMaterial[] = []
  private casings: LineMaterial[] = []
  /** Walking legs: their dots and the soft light halo under them, both lifted after dark (frame). */
  private walks: { m: LineMaterial; base: T.Color }[] = []
  private halos: LineMaterial[] = []
  private white = new T.Color(1, 1, 1)
  /** Points of the active legs, for camera framing. */
  active: XY[] = []
  constructor(
    private ground: Ground,
    private compact: boolean,
  ) {
    this.group.name = 'trajectories'
  }
  /** Rebuilds when the legs or the tint change; returns whether it did. */
  update(routes: SceneRoute[], delta: number, tint?: number) {
    const sig = mixHash(signatureOf(routes), tint === undefined ? 0x7fffffff : tint)
    for (const f of this.flows) f.dashOffset -= delta * 34
    if (sig === this.signature) return false
    this.signature = sig
    disposeTree(this.group)
    this.group.clear()
    this.flows = []
    this.dashed = []
    this.faint = []
    this.casings = []
    this.walks = []
    this.halos = []
    this.active = []
    const scale = this.compact ? 0.72 : 1
    const add = (positions: number[], color: number, width: number, opacity: number, order: number, dash = 0, gap = 0, flow = false) => {
      const geometry = new LineGeometry().setPositions(positions)
      const material = new LineMaterial({
        color,
        linewidth: width * scale,
        transparent: true,
        opacity,
        depthWrite: false,
        depthTest: false,
        dashed: dash > 0,
        dashSize: dash || 1,
        gapSize: gap || 1,
      })
      const line = new Line2(geometry, material)
      if (dash > 0) {
        line.computeLineDistances()
        this.dashed.push(material)
        if (flow) this.flows.push(material)
      }
      line.renderOrder = order
      line.frustumCulled = false
      this.group.add(line)
      return material
    }
    // faint legs first so the active journey always sits on top
    for (const r of routes) {
      if (r.active || r.path.points.length < 2) continue
      const k = PATTERN[r.via] ?? PATTERN.car
      const p = drape(r.path.points, this.ground, 0.6)
      const color = tint ?? modeColors[r.via] ?? 0xffffff
      // a thin dark casing holds a faint leg on pale imagery; at night the city is the casing
      this.casings.push(add(p, 0x03141f, 4.4 * k.width, 0.3, 59))
      if (r.via === 'walk') this.halos.push(add(p, new T.Color(color).lerp(this.white, 0.55).getHex(), 2.4 * k.width + 4, 0, 59))
      const m = add(p, color, 2.4 * k.width, 0.55, 60, k.dash, k.gap)
      this.faint.push(m)
      if (r.via === 'walk') this.walks.push({ m, base: m.color.clone() })
    }
    for (const r of routes) {
      if (!r.active || r.path.points.length < 2) continue
      const p = drape(r.path.points, this.ground, 0.6)
      const k = PATTERN[r.via] ?? PATTERN.car
      this.active.push(...r.path.points)
      const color = tint ?? modeColors[r.via] ?? 0xffffff
      add(p, 0x03141f, 8.4 * k.width, 0.62, 70)
      if (r.via === 'walk') this.halos.push(add(p, new T.Color(color).lerp(this.white, 0.55).getHex(), 5 * k.width + 5, 0, 70))
      const m = add(p, color, 5 * k.width, 1, 71, k.dash, k.gap)
      if (r.via === 'walk') this.walks.push({ m, base: m.color.clone() })
      // rail: the dark casing shows down the middle, two rails
      if (k.track) add(p, 0x03141f, 1.6, 0.85, 71)
      add(p, 0xffffff, 2.2, 0.85, 72, 9, 31, true)
    }
    return true
  }
  /** Keeps dashes, dots and the running dash the same size on screen at any camera distance (m); `night` (0…1)
   * lifts the faint legs, which a dark city otherwise swallows, and gives walking dots a lighter colour and a soft
   * halo, so a dotted leg in any life's colour still reads against lit streets. */
  frame(distance: number, night = 0) {
    const s = PATTERN_AT / Math.max(40, distance)
    for (const m of this.dashed) m.dashScale = s
    for (const m of this.faint) m.opacity = 0.55 + 0.25 * night
    for (const m of this.casings) m.opacity = 0.3 * (1 - 0.6 * night)
    for (const w of this.walks) w.m.color.copy(w.base).lerp(this.white, 0.4 * night)
    for (const m of this.halos) m.opacity = 0.22 * night
  }
  dispose() {
    disposeTree(this.group)
  }
}

/** Commute-time field rasterised for the screen-space drape: R = minutes / (2·limit), G = coverage. */
export interface ReachField {
  texture: T.DataTexture
  /** minX, minZ, sizeX, sizeZ in local metres. */
  box: T.Vector4
  /** limit / (2·limit) = 0.5 in the normalised channel; kept for clarity of the shader. */
  limit: number
  minutes: number
}

/** Gaussian splat of scattered (point, minutes) samples onto a grid; empty cells keep zero coverage. */
export function rasterReach(points: XY[], minutes: number[], limit: number, n = 224): ReachField | null {
  const count = Math.min(points.length, minutes.length)
  if (!count || !(limit > 0)) return null
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity
  for (let i = 0; i < count; i++) {
    const [x, z] = points[i]
    x0 = Math.min(x0, x)
    z0 = Math.min(z0, z)
    x1 = Math.max(x1, x)
    z1 = Math.max(z1, z)
  }
  // typical spacing between samples sets the kernel; the margin lets the edge fade out
  const area = Math.max(1, (x1 - x0) * (z1 - z0))
  const spacing = Math.max(25, Math.sqrt(area / count))
  // isochrones over a street graph are noisy block to block; a kernel of ~1/90 of the extent keeps them legible
  const sigma = Math.max(spacing * 1.1, Math.max(x1 - x0, z1 - z0) / 90)
  const margin = sigma * 3
  x0 -= margin
  z0 -= margin
  x1 += margin
  z1 += margin
  const size = Math.max(x1 - x0, z1 - z0)
  const cell = size / n
  const sum = new Float32Array(n * n),
    weight = new Float32Array(n * n)
  const reach = Math.ceil((sigma * 2.5) / cell)
  const k = 1 / (2 * (sigma / cell) ** 2)
  for (let i = 0; i < count; i++) {
    const m = minutes[i]
    if (!Number.isFinite(m)) continue
    const u = (points[i][0] - x0) / cell,
      v = (points[i][1] - z0) / cell
    const iu = Math.floor(u),
      iv = Math.floor(v)
    for (let b = Math.max(0, iv - reach); b <= Math.min(n - 1, iv + reach); b++)
      for (let a = Math.max(0, iu - reach); a <= Math.min(n - 1, iu + reach); a++) {
        const w = Math.exp(-((a + 0.5 - u) ** 2 + (b + 0.5 - v) ** 2) * k)
        sum[b * n + a] += w * m
        weight[b * n + a] += w
      }
  }
  // coverage saturates where a sample's own kernel peaks
  const full = 0.35
  const data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const w = weight[i]
    const m = w > 1e-6 ? sum[i] / w : 2 * limit
    data[i * 4] = Math.round(Math.min(1, Math.max(0, m / (2 * limit))) * 255)
    data[i * 4 + 1] = Math.round(Math.min(1, w / full) * 255)
    data[i * 4 + 3] = 255
  }
  const texture = new T.DataTexture(data, n, n, T.RGBAFormat, T.UnsignedByteType)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.wrapS = texture.wrapT = T.ClampToEdgeWrapping
  texture.needsUpdate = true
  return { texture, box: new T.Vector4(x0, z0, size, size), limit, minutes: limit }
}

const pinVertex = /* glsl */ `
attribute float score;
attribute float chosen;
uniform float scale;
uniform sampler2D depthTex;
varying float vScore;
varying float vChosen;
varying float vHidden;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;
  vec3 ndc=gl_Position.xyz/gl_Position.w;
  float scene=texture2D(depthTex,ndc.xy*.5+.5).r;
  // behind a building: still drawn, but recessive
  vHidden=step(scene+.00002,ndc.z*.5+.5)*step(scene,.99999);
  vScore=score;
  vChosen=chosen;
  float near=clamp(900./max(-p.z,1.),.75,1.6);
  gl_PointSize=scale*(chosen>.5?34.:mix(17.,23.,score))*near;
}`
const pinFragment = /* glsl */ `
uniform float night;
varying float vScore;
varying float vChosen;
varying float vHidden;
void main(){
  vec2 q=gl_PointCoord-.5;
  float r=length(q)*2.;
  if(r>1.)discard;
  float aa=fwidth(r)*1.2;
  vec3 low=vec3(.62,.66,.7),high=vec3(.31,.93,.78);
  vec3 fill=vChosen>.5?vec3(1.):mix(low,high,smoothstep(0.,1.,vScore));
  float core=1.-smoothstep(.58-aa,.58+aa,r);
  float ring=smoothstep(.62-aa,.62+aa,r)*(1.-smoothstep(.86-aa,.86+aa,r));
  float halo=(1.-smoothstep(.86,1.,r))*(1.-ring)*(1.-core);
  // the selected home is ringed in the interface's accent (#10b1ca, display-referred like the rest of the overlay)
  vec3 ringC=vChosen>.5?vec3(.063,.694,.792):vec3(.04,.08,.11);
  vec3 c=fill*core+ringC*ring+vec3(.02,.05,.07)*halo;
  float a=max(core,ring)+halo*.45;
  a*=mix(1.,.42,vHidden);
  gl_FragColor=vec4(c,a);
}`

const beamVertex = /* glsl */ `
varying float vH;
void main(){
  vH=uv.y;
  vec4 base=modelViewMatrix*vec4(0.,position.y,0.,1.);
  // billboard about the vertical axis: width in metres grows with distance so it stays a few pixels wide
  float w=max(2.6,-base.z*.0042);
  base.x+=position.x*w;
  gl_Position=projectionMatrix*base;
}`
const beamFragment = /* glsl */ `
uniform float night;
varying float vH;
void main(){
  float a=pow(1.-vH,1.3)*mix(.9,1.,night);
  gl_FragColor=vec4(vec3(.063,.694,.792)*1.25*a,a);
}`

/** Candidate homes: screen-sized markers coloured by score, the selected one ringed and lit by a beam. */
export class Pins {
  readonly group = new T.Group()
  private signature = ''
  private material: T.ShaderMaterial
  private beamMaterial: T.ShaderMaterial
  private points: T.Points | null = null
  private beam: T.Mesh
  /** Local positions of the pins, for camera framing. */
  xy: XY[] = []
  selected = -1
  constructor(
    private ground: Ground,
    private compact: boolean,
  ) {
    this.group.name = 'pins'
    this.material = new T.ShaderMaterial({
      uniforms: { scale: { value: compact ? 0.8 : 1 }, depthTex: { value: null }, night: { value: 0 } },
      vertexShader: pinVertex,
      fragmentShader: pinFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    this.beamMaterial = new T.ShaderMaterial({
      uniforms: { night: { value: 0 } },
      vertexShader: beamVertex,
      fragmentShader: beamFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const g = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0).scale(1, 160, 1)
    this.beam = new T.Mesh(g, this.beamMaterial)
    this.beam.frustumCulled = false
    this.beam.renderOrder = 64
    this.beam.visible = false
    this.group.add(this.beam)
  }
  update(o: Extract<SceneOverlay, { kind: 'pins' }> | null) {
    const sig = o ? o.id + ':' + o.points.length + ':' + (o.selected ?? -1) + ':' + (o.scores?.join(',') ?? '') + ':' + (o.points[0]?.join(',') ?? '') : ''
    if (sig === this.signature) return
    this.signature = sig
    if (this.points) {
      this.group.remove(this.points)
      this.points.geometry.dispose()
      this.points = null
    }
    this.beam.visible = false
    this.xy = o?.points ?? []
    this.selected = o?.selected ?? -1
    if (!o || !o.points.length) return
    const n = o.points.length
    const pos = new Float32Array(n * 3),
      score = new Float32Array(n),
      chosen = new Float32Array(n)
    const top = Math.max(1e-9, ...(o.scores ?? [1]))
    const norm = top > 1 ? top : 1
    o.points.forEach(([x, z], i) => {
      pos.set([x, this.ground.height(x, z) + 3, z], i * 3)
      score[i] = o.scores ? Math.max(0, (o.scores[i] ?? 0) / norm) : 0.6
      chosen[i] = i === o.selected ? 1 : 0
    })
    // draw the selected pin last so it sits on top of its neighbours
    const g = new T.BufferGeometry()
    const order = [...Array(n).keys()].sort((a, b) => chosen[a] - chosen[b] || score[a] - score[b])
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(order.flatMap((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]])), 3))
    g.setAttribute('score', new T.BufferAttribute(Float32Array.from(order.map((i) => score[i])), 1))
    g.setAttribute('chosen', new T.BufferAttribute(Float32Array.from(order.map((i) => chosen[i])), 1))
    this.points = new T.Points(g, this.material)
    this.points.frustumCulled = false
    this.points.renderOrder = 66
    this.group.add(this.points)
    const s = o.selected
    if (s !== undefined && s >= 0 && s < n) {
      const [x, z] = o.points[s]
      this.beam.position.set(x, this.ground.height(x, z), z)
      this.beam.scale.set(1, this.compact ? 0.7 : 1, 1)
      this.beam.visible = true
    }
  }
  frame(depth: T.Texture | null, night: number) {
    this.material.uniforms.depthTex.value = depth
    this.material.uniforms.night.value = night
    this.beamMaterial.uniforms.night.value = night
  }
  dispose() {
    this.points?.geometry.dispose()
    this.material.dispose()
    this.beamMaterial.dispose()
    this.beam.geometry.dispose()
  }
}
