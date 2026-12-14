import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** How a part is shaded by vehicleMaterial (materials.ts), from the `paint` attribute:
 * 2 rim (instance colour, satin metal), 1 body paint (instance colour, clear coat), 0 fixed matte, −1 fixed glass or
 * lens (glossy), −2 fixed chrome, −3 fixed rubber or cloth (very matte). glow is HDR and switched by lamp. */
export interface Finish {
  color?: number
  paint?: number
  glow?: readonly [number, number, number]
  lamp?: number
}
export type Z2 = [number, number]
const colour = new T.Color()
const euler = new T.Euler()
const quat = new T.Quaternion()

export function place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new T.Matrix4().compose(new T.Vector3(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz)), new T.Vector3(sx, sy, sz))
}

/** Accumulates parts into one non-indexed geometry with the street-life attribute layout. */
export class Kit {
  parts: T.BufferGeometry[] = []
  add(source: T.BufferGeometry, f: Finish, m?: T.Matrix4) {
    const g = source.index ? source.toNonIndexed() : source.clone()
    source.dispose()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    g.morphAttributes = {}
    if (m) g.applyMatrix4(m)
    if (!g.attributes.normal) g.computeVertexNormals()
    const n = g.attributes.position.count
    colour.set(f.color ?? 0xffffff)
    const c = new Float32Array(n * 3),
      p = new Float32Array(n).fill(f.paint ?? 0),
      e = new Float32Array(n * 3),
      l = new Float32Array(n).fill(f.lamp ?? 0)
    const [gr, gg, gb] = f.glow ?? [0, 0, 0]
    for (let i = 0; i < n; i++) {
      c[i * 3] = colour.r
      c[i * 3 + 1] = colour.g
      c[i * 3 + 2] = colour.b
      e[i * 3] = gr
      e[i * 3 + 1] = gg
      e[i * 3 + 2] = gb
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3))
    g.setAttribute('paint', new T.BufferAttribute(p, 1))
    g.setAttribute('glow', new T.BufferAttribute(e, 3))
    g.setAttribute('lamp', new T.BufferAttribute(l, 1))
    g.groups = []
    this.parts.push(g)
    return this
  }
  /** Raw triangles: non-indexed positions with their own (smooth) normals. */
  soup(pos: number[], nrm: number[], f: Finish) {
    if (!pos.length) return this
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3))
    return this.add(g, f)
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, f: Finish, r = 0, rx = 0, ry = 0, rz = 0) {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d)
    return this.add(g, f, place(x, y, z, rx, ry, rz))
  }
  /** Cylinder whose axis is the model x axis. */
  drum(r: number, w: number, x: number, y: number, z: number, f: Finish, segments = 10) {
    return this.add(new T.CylinderGeometry(r, r, w, segments), f, place(x, y, z, 0, 0, Math.PI / 2))
  }
  /** Tube between two points. */
  rod(a: readonly number[], b: readonly number[], r: number, f: Finish, segments = 5) {
    const from = new T.Vector3(a[0], a[1], a[2]),
      to = new T.Vector3(b[0], b[1], b[2])
    const length = from.distanceTo(to)
    const g = new T.CylinderGeometry(r, r, length, segments, 1, true)
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize())
    const m = new T.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1))
    return this.add(g, f, m)
  }
  /** Flat polygon given in (z, y) at constant x, facing +x (side 1) or −x (side −1). */
  panel(poly: Z2[], x: number, side: 1 | -1, f: Finish) {
    const tris = T.ShapeUtils.triangulateShape(
      poly.map(([z, y]) => new T.Vector2(z, y)),
      [],
    )
    const pos: number[] = []
    for (const [a, b, c] of tris) {
      const A = poly[a],
        B = poly[b],
        C = poly[c]
      const nx = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1])
      const order = Math.sign(nx) === side ? [A, B, C] : [A, C, B]
      for (const [z, y] of order) pos.push(x, y, z)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return this.add(g, f)
  }
  /** Flat polygon given in (x, y) at constant z, facing +z (side 1) or −z (side −1). */
  face(poly: Z2[], z: number, side: 1 | -1, f: Finish) {
    const tris = T.ShapeUtils.triangulateShape(
      poly.map(([x, y]) => new T.Vector2(x, y)),
      [],
    )
    const pos: number[] = [],
      nrm: number[] = []
    for (const [a, b, c] of tris) {
      const A = poly[a],
        B = poly[b],
        C = poly[c]
      const nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
      const order = Math.sign(nz) === side ? [A, B, C] : [A, C, B]
      for (const [x, y] of order) pos.push(x, y, z), nrm.push(0, 0, side)
    }
    return this.soup(pos, nrm, f)
  }
  get triangles() {
    return this.parts.reduce((n, g) => n + g.attributes.position.count / 3, 0)
  }
  build() {
    const g = mergeGeometries(this.parts, false)
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
}

/** Side profile (z forward, y up) extruded across the width, centred on x = 0, with rounded edges. */
export function extrude(profile: Z2[], width: number, bevel: number, segments = 2) {
  const shape = new T.Shape(profile.map(([z, y]) => new T.Vector2(z, y)))
  const g = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segments,
    curveSegments: 1,
    steps: 1,
  })
  g.applyMatrix4(place((width - 2 * bevel) / 2, 0, 0, 0, -Math.PI / 2, 0))
  return g
}
