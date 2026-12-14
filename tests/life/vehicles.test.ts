import { test } from 'node:test'
import assert from 'node:assert/strict'
import type * as T from 'three'
import { bodySpecs, busModel, carModels, farModel, wheelGeometry, wheelGeometryMid, type VehicleModel } from '../../src/world/life/vehicles'
import { buildBody, greenhouse, profile, rowsOf, shell, skinTriangles, Group, type BodySpec, type Mode } from '../../src/world/life/body'
import { Lamp } from '../../src/world/life/rig'

const models: VehicleModel[] = [...carModels(), busModel()]
const specs = bodySpecs()
const tris = (g: T.BufferGeometry) => g.attributes.position.count / 3

test('every body is as long, wide and tall as its spec, with mirrors the only parts proud of the sides', () => {
  for (const m of models) {
    const s = specs.find((x) => x.name === m.name)!
    m.geometry.computeBoundingBox()
    const b = m.geometry.boundingBox!
    const len = b.max.z - b.min.z
    assert.ok(Math.abs(len - s.length) < 0.12, `${m.name} length ${len.toFixed(2)} vs ${s.length}`)
    const p = m.geometry.attributes.position,
      paint = m.geometry.attributes.paint
    let side = 0
    for (let i = 0; i < p.count; i++) if (paint.getX(i) > 0.5 && paint.getX(i) < 1.5 && Math.abs(p.getZ(i) - s.cowl + 0.2) > 0.25) side = Math.max(side, Math.abs(p.getX(i)))
    assert.ok(side <= s.width / 2 + 0.01, `${m.name} body half-width ${side.toFixed(3)} beyond ${s.width / 2}`)
    assert.ok(b.max.y > s.roof && b.max.y < s.roof + s.crown + 0.45, `${m.name} height ${b.max.y.toFixed(2)}`)
  }
})

/** Weld by position and count directed edges: a closed, consistently wound surface uses every edge exactly once in
 * each direction. */
function topology(p: number[]) {
  const ids = new Map<string, number>()
  const id = (k: number) => {
    const key = `${Math.round(p[k] * 1e4)},${Math.round(p[k + 1] * 1e4)},${Math.round(p[k + 2] * 1e4)}`
    let v = ids.get(key)
    if (v === undefined) ids.set(key, (v = ids.size))
    return v
  }
  const directed = new Map<string, number>()
  for (let t = 0; t < p.length; t += 9) {
    const v = [id(t), id(t + 3), id(t + 6)]
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue
    for (let e = 0; e < 3; e++) {
      const key = v[e] + '>' + v[(e + 1) % 3]
      directed.set(key, (directed.get(key) ?? 0) + 1)
    }
  }
  let open = 0,
    twisted = 0
  for (const [key, n] of directed) {
    const [a, b] = key.split('>')
    const back = directed.get(b + '>' + a) ?? 0
    if (n > 1) twisted++
    if (back !== n) open++
  }
  return { open, twisted, edges: directed.size }
}

test('every body skin is closed and consistently wound, on every level of detail, the bus and the tram sections', async () => {
  const { tramSection } = await import('../../src/world/transit')
  const all: BodySpec[] = [...specs, tramSection(6.6, true, false), tramSection(4.2, false, false), tramSection(6.6, false, true)]
  for (const s of all)
    for (const mode of ['near', 'mid', 'far'] as Mode[]) {
      const p: number[] = []
      for (const [, b] of skinTriangles(shell(s, mode), mode, true)) p.push(...b.p)
      const t = topology(p)
      assert.ok(t.edges > 100, `${s.name} ${mode}: ${t.edges} edges`)
      assert.equal(t.open, 0, `${s.name} ${mode}: ${t.open} edges without a matching opposite edge`)
      assert.equal(t.twisted, 0, `${s.name} ${mode}: ${t.twisted} edges used twice in one direction`)
    }
})

test('skin normals face out of the body and agree with the winding', () => {
  for (const s of specs)
    for (const mode of ['near', 'mid'] as Mode[]) {
      let bad = 0,
        n = 0
      for (const [key, b] of skinTriangles(shell(s, mode), mode, true)) {
        if (key === 'liner') continue // wheel well slopes face into the well
        for (let t = 0; t < b.p.length; t += 9) {
          const e1 = [b.p[t + 3] - b.p[t], b.p[t + 4] - b.p[t + 1], b.p[t + 5] - b.p[t + 2]],
            e2 = [b.p[t + 6] - b.p[t], b.p[t + 7] - b.p[t + 1], b.p[t + 8] - b.p[t + 2]]
          const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
          if (Math.hypot(c[0], c[1], c[2]) < 1e-8) continue
          const vn = [b.n[t] + b.n[t + 3] + b.n[t + 6], b.n[t + 1] + b.n[t + 4] + b.n[t + 7], b.n[t + 2] + b.n[t + 5] + b.n[t + 8]]
          n++
          if (c[0] * vn[0] + c[1] * vn[1] + c[2] * vn[2] <= 0) bad++
        }
      }
      assert.ok(bad / n < 0.002, `${s.name} ${mode}: ${bad} of ${n} triangles wound against their normals`)
    }
})

test('wheels touch the ground, axles lie inside the body, and every wheel sits in its arch clear of the paint', () => {
  const t = wheelGeometry()
  t.computeBoundingBox()
  const tb = t.boundingBox!
  assert.ok(Math.abs(tb.min.y + 1) < 0.01 && Math.abs(tb.max.y - 1) < 0.01, 'unit tyre radius: a wheel at height r touches the ground')
  assert.ok(tb.max.x <= 0.5 + 1e-6 && tb.min.x >= -0.5 - 1e-6, 'unit tyre width')
  for (const m of models) {
    const s = specs.find((x) => x.name === m.name)!
    assert.equal(m.wheels.length, 4)
    m.geometry.computeBoundingBox()
    const body = m.geometry.boundingBox!
    for (const w of m.wheels) {
      assert.equal(w.r, s.r, `${m.name} wheel radius`)
      assert.ok(Math.abs(w.x) + w.w / 2 <= s.width / 2 + 1e-6, `${m.name} tyre within the body's width`)
      assert.ok(Math.abs(w.z) + w.r < s.length / 2, `${m.name} wheel within the body's length`)
      assert.ok(w.z === s.front || w.z === s.rear, `${m.name} wheel on an axle`)
      assert.ok(profile(s).belt.at(w.z) > 2 * w.r * 0.95 || s.face === 'bus', `${m.name} axle below the belt`)
    }
    assert.ok(body.min.y > 0.08, `${m.name} body clear of the ground (${body.min.y.toFixed(2)})`)
    for (const geom of [m.geometry, m.mid!]) {
      const p = geom.attributes.position,
        paint = geom.attributes.paint
      for (const w of m.wheels) {
        let inside = 0
        for (let i = 0; i < p.count; i++) {
          if (paint.getX(i) < 0.5 || paint.getX(i) > 1.5) continue
          const dx = Math.abs(p.getX(i) - w.x),
            r = Math.hypot(p.getY(i) - w.r, p.getZ(i) - w.z)
          if (dx < w.w * 0.45 && r < w.r * 0.97) inside++
        }
        assert.equal(inside, 0, `${m.name}: ${inside} body vertices inside the wheel at z ${w.z}`)
      }
    }
  }
})

test('close models carry see-through glass and a cabin; the middle model keeps opaque glass', () => {
  for (const m of models) {
    assert.ok(m.glass && tris(m.glass) > 40, `${m.name} has panes`)
    const midPaint = m.mid!.attributes.paint
    let glassy = 0
    for (let i = 0; i < midPaint.count; i++) if (midPaint.getX(i) < -0.5 && midPaint.getX(i) > -1.5) glassy++
    assert.ok(glassy > 30, `${m.name} mid has opaque glass`)
    // cabin: matte or cloth parts inside the greenhouse, above the floor, within the body width
    const s = specs.find((x) => x.name === m.name)!
    const p = m.geometry.attributes.position,
      paint = m.geometry.attributes.paint
    let seats = 0
    for (let i = 0; i < p.count; i++)
      if (paint.getX(i) < -2.5 && p.getY(i) > s.sill + 0.25 && p.getY(i) < s.roof && Math.abs(p.getX(i)) < s.width / 2 - 0.25 && p.getZ(i) < s.cowl - 0.3 && p.getZ(i) > s.back) seats++
    assert.ok(seats > 50, `${m.name} has seats (${seats})`)
    // the driver's cushion is inside the cabin, low enough for a seated person's head to clear the roof
    const [dx, dy, dz] = m.driver
    assert.ok(Math.abs(dx) < s.width / 2 - 0.2 && dy > s.sill && dy + 0.85 < s.roof + s.crown && dz < s.cowl && dz > s.back, `${m.name} driver seat ${m.driver}`)
  }
})

test('lamps are where drivers expect them: heads and indicators at the front, tails and brakes at the rear', () => {
  for (const m of models) {
    const p = m.geometry.attributes.position,
      lamp = m.geometry.attributes.lamp
    const at = (ch: number, pred: (x: number, z: number) => boolean) => {
      let n = 0
      for (let i = 0; i < p.count; i++) if (Math.round(lamp.getX(i)) === ch && pred(p.getX(i), p.getZ(i))) n++
      return n
    }
    const front = (_x: number, z: number) => z > m.length / 2 - 0.9,
      rear = (_x: number, z: number) => z < -m.length / 2 + 0.9
    assert.ok(at(Lamp.head, front) > 0, `${m.name} headlamps`)
    assert.equal(at(Lamp.head, rear), 0, `${m.name} no headlamps at the rear`)
    assert.ok(at(Lamp.tail, rear) > 0 && at(Lamp.brake, rear) > 0, `${m.name} tail and brake lamps`)
    assert.ok(at(Lamp.left, (x) => x > 0) > 0 && at(Lamp.right, (x) => x < 0) > 0, `${m.name} indicators on both sides`)
    assert.equal(at(Lamp.left, (x) => x < -0.3), 0, `${m.name} left indicators only on the left (+x)`)
    assert.equal(at(Lamp.right, (x) => x > 0.3), 0, `${m.name} right indicators only on the right (−x)`)
  }
})

test('normals are finite and unit length on every level of detail', () => {
  for (const g of [...models.flatMap((m) => [m.geometry, m.mid!, m.glass!]), farModel().geometry, wheelGeometry(), wheelGeometryMid()]) {
    const n = g.attributes.normal
    for (let i = 0; i < n.count; i++) {
      const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i))
      assert.ok(Number.isFinite(l) && (l > 0.98 || l < 1e-6) && l < 1.02, `normal ${i} length ${l}`)
    }
  }
})

test('triangle budgets per level of detail keep the far fleet cheap', () => {
  for (const m of models) {
    const close = tris(m.geometry) + tris(m.glass!)
    assert.ok(close < (m.name === 'bus' ? 7000 : 5600), `${m.name} close ${close}`)
    assert.ok(tris(m.mid!) < (m.name === 'bus' ? 2600 : 1700), `${m.name} mid ${tris(m.mid!)}`)
    assert.ok(tris(m.mid!) < close / 2.5, `${m.name} mid is much cheaper than close`)
  }
  assert.ok(tris(farModel().geometry) <= 200)
  assert.ok(tris(wheelGeometry()) <= 1000)
  assert.ok(tris(wheelGeometryMid()) <= 150)
})

test('sections run from the underside round to the roof, and the greenhouse closes over the hood and deck', () => {
  for (const s of specs) {
    const sh = shell(s, 'near')
    const P = sh.P
    const lower = rowsOf(sh, Group.lower)
    for (let i = 0; i < sh.ns; i++) {
      const st = sh.st[i]
      if (st.kind !== 0) continue
      // from the rocker up, every row is at or above the one before (arch cuts collapse rows, never fold them)
      for (let r = lower[2]; r < sh.nr; r++) {
        if (sh.flag[i * sh.nr + r] || sh.flag[i * sh.nr + r - 1]) continue
        const y = sh.pos[(i * sh.nr + r) * 3 + 1],
          y0 = sh.pos[(i * sh.nr + r - 1) * 3 + 1]
        assert.ok(y >= y0 - 0.003, `${s.name} z ${st.v.toFixed(2)} row ${r} below row ${r - 1}`)
      }
      // both ends of every section are on the centre line
      assert.equal(sh.pos[i * sh.nr * 3], 0)
      assert.equal(sh.pos[(i * sh.nr + sh.nr - 1) * 3], 0)
      if (s.face !== 'bus' && (st.v > s.cowl + 0.05 || st.v < s.back - 0.05)) assert.equal(greenhouse(P, st.v), 0, `${s.name} no greenhouse over the hood or deck`)
    }
    // the ends close: every row meets the centre line at the first and last station
    for (const i of [0, sh.ns - 1]) for (let r = 0; r < sh.nr; r++) assert.equal(sh.pos[(i * sh.nr + r) * 3], 0, `${s.name} end ${i} row ${r} open`)
  }
})

test('a pickup bed is open at close range and covered at middle distance', () => {
  const s = specs.find((x) => x.name === 'pickup')!
  const top = (g: T.BufferGeometry) => {
    const p = g.attributes.position,
      paint = g.attributes.paint
    let n = 0
    for (let i = 0; i < p.count; i++) if (paint.getX(i) > 0.5 && paint.getX(i) < 1.5 && p.getZ(i) < s.back - 0.3 && p.getZ(i) > -s.length / 2 + 0.3 && Math.abs(p.getX(i)) < 0.5 && p.getY(i) > s.deck) n++
    return n
  }
  assert.equal(top(buildBody(s, 'near').body), 0)
  assert.ok(top(buildBody(s, 'mid').body) > 0)
})

test('a bus has its windscreen and route display in front, doors on the kerb side only, lamps at both ends', () => {
  const m = models.find((x) => x.name === 'bus')!
  const s = specs.find((x) => x.name === 'bus')!
  const g = m.geometry
  const p = g.attributes.position,
    c = g.attributes.color,
    lamp = g.attributes.lamp
  const leafColour = [0.0037, 0.0070, 0.0091]
  let kerb = 0,
    street = 0,
    display = 0
  for (let i = 0; i < p.count; i++) {
    // door leaves: dark glass colour 0x0c1418, standing at the body side
    const leaf = Math.abs(c.getX(i) - leafColour[0]) < 0.0015 && Math.abs(c.getY(i) - leafColour[1]) < 0.0015 && Math.abs(c.getZ(i) - leafColour[2]) < 0.0015
    if (leaf && p.getX(i) < -s.width / 2 + 0.12) kerb++
    if (leaf && p.getX(i) > s.width / 2 - 0.12) street++
    if (Math.round(lamp.getX(i)) === Lamp.marker && p.getZ(i) > s.length / 2 - 0.5 && p.getY(i) > s.roof - 0.6) display++
  }
  assert.ok(kerb > 20, `doors on the kerb side (${kerb})`)
  assert.equal(street, 0, 'no doors on the street side')
  assert.ok(display > 0, 'route display at the top of the windscreen')
  // windscreen: glass across the front face, from low down to near the roof
  const gp = m.glass!.attributes.position
  let y0 = Infinity,
    y1 = -Infinity
  for (let i = 0; i < gp.count; i++)
    if (gp.getZ(i) > s.length / 2 - 0.4 && Math.abs(gp.getX(i)) < 0.5) {
      y0 = Math.min(y0, gp.getY(i))
      y1 = Math.max(y1, gp.getY(i))
    }
  assert.ok(y0 < 1.3 && y1 > 2.5, `windscreen from ${y0.toFixed(2)} to ${y1.toFixed(2)}`)
})

test('a tram has a cab at both ends: windscreens front and rear, headlamps lit in front, tail lamps at the back', async () => {
  const { tramGeometry, tramLayout } = await import('../../src/world/transit')
  const t = tramGeometry()
  const expected = tramLayout.sections.reduce((a, b) => a + b, 0) + tramLayout.joint * (tramLayout.sections.length - 1)
  assert.ok(Math.abs(t.total - expected) < 1e-9 && t.total > 29 && t.total < 32, `length ${t.total}`)
  t.body.computeBoundingBox()
  const b = t.body.boundingBox!
  assert.ok(Math.abs(b.max.z - t.total / 2) < 0.1 && Math.abs(b.min.z + t.total / 2) < 0.1, 'body spans the length')
  assert.ok(b.max.x <= tramLayout.width / 2 + 0.02, `width ${b.max.x.toFixed(2)}`)
  const p = t.body.attributes.position,
    lamp = t.body.attributes.lamp
  const near = (z: number, front: boolean) => (front ? z > t.total / 2 - 1.2 : z < -t.total / 2 + 1.2)
  const count = (ch: number, front: boolean) => {
    let n = 0
    for (let i = 0; i < p.count; i++) if (Math.round(lamp.getX(i)) === ch && near(p.getZ(i), front)) n++
    return n
  }
  assert.ok(count(Lamp.head, true) > 0, 'lit headlamps at the leading cab')
  assert.equal(count(Lamp.head, false), 0, 'no lit headlamps at the trailing cab')
  assert.ok(count(Lamp.tail, false) > 0 && count(Lamp.brake, false) > 0, 'tail and brake lamps at the trailing cab')
  assert.equal(count(Lamp.tail, true), 0, 'no tail lamps at the leading cab')
  assert.ok(count(Lamp.marker, true) > 0 && count(Lamp.marker, false) > 0, 'route displays at both cabs')
  // a windscreen at each end: glass on the end face, across the middle, from below the driver's eyes to the roof
  const g = t.glass!.attributes.position
  for (const front of [true, false]) {
    let y0 = Infinity,
      y1 = -Infinity
    for (let i = 0; i < g.count; i += 3) {
      const cx = (g.getX(i) + g.getX(i + 1) + g.getX(i + 2)) / 3,
        cz = (g.getZ(i) + g.getZ(i + 1) + g.getZ(i + 2)) / 3
      if (!near(cz, front) || Math.abs(cx) > 0.6) continue
      for (let k = 0; k < 3; k++) {
        y0 = Math.min(y0, g.getY(i + k))
        y1 = Math.max(y1, g.getY(i + k))
      }
    }
    assert.ok(y0 < 1.3 && y1 > 2.5, `${front ? 'leading' : 'trailing'} windscreen from ${y0.toFixed(2)} to ${y1.toFixed(2)}`)
  }
  // every section's ends: cabs are raked and rounded, joints flat
  for (const [k, sec] of t.sections.entries()) {
    const cabF = k === t.sections.length - 1,
      cabR = k === 0
    assert.equal(!!sec.spec.joints?.[0], !cabF)
    assert.equal(!!sec.spec.joints?.[1], !cabR)
    assert.ok((cabF ? sec.spec.cornerF : sec.spec.cornerR) > 0.5 || (!cabF && !cabR), 'a cab end rounds off in plan')
  }
})

test('distant lamp sprites never subtract light: the falloff is ≥ 0 over the sprite and beyond it (MSAA samples)', async () => {
  const { lampFalloff } = await import('../../src/world/life/fleet')
  // the same expression string the shader uses, evaluated with GLSL's max
  const f = new Function('d', 'max', 'return ' + lampFalloff) as (d: number, max: (a: number, b: number) => number) => number
  let peak = 0
  for (let y = -1.5; y <= 1.5; y += 0.01)
    for (let x = -1.5; x <= 1.5; x += 0.01) {
      const v = f(Math.hypot(x, y), Math.max)
      assert.ok(Number.isFinite(v) && v >= 0, `falloff ${v} at (${x.toFixed(2)}, ${y.toFixed(2)})`)
      peak = Math.max(peak, v)
    }
  assert.ok(peak > 0.99, 'full brightness at the centre')
})
