import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BALL_Z, BONES, Bone, boneParent, HEEL_Z, joints, physique, Skeleton, walkStride, type Hold, type MotionKind } from '../../src/world/life/rig'
import { dress, lodOf, lodRange, outfit, type Weather } from '../../src/world/life/people'
import { pedestrianGeometry, pedestrianTriangles, Style } from '../../src/world/life/humans'
import { buildStreets } from '../../src/world/life/roads'
import { Crowd } from '../../src/world/life/crowd'
import { city, world } from './fixtures'

const looks = Array.from({ length: 3000 }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0)

test('a planted foot does not slide: heel, then sole, then ball stay put in the world through the stance', () => {
  const sk = new Skeleton()
  for (const stride of [walkStride, walkStride * 0.88, walkStride * 1.1]) {
    let anchor: [number, number] | null = null,
      contact = 'heel',
      worst = 0
    for (let i = 0; i <= 600; i++) {
      const u = i / 1000 // stance of the left foot is u ∈ [0, 0.6)
      sk.pose({ kind: 'walk', phase: u * Math.PI * 2, speed: 1.35, time: 0, stride })
      const which = u < 0.3 ? 'heel' : 'ball'
      if (which !== contact) {
        contact = which
        anchor = null
      }
      const p = sk.point(Bone.footL, joints[Bone.footL][0], 0, which === 'heel' ? HEEL_Z : BALL_Z)
      // figure space moves forward with the body: world z = figure z + distance travelled
      const world: [number, number] = [p[1], p[2] + stride * u]
      anchor ??= world
      worst = Math.max(worst, Math.abs(world[0] - anchor[0]), Math.abs(world[1] - anchor[1]))
      assert.ok(Math.abs(p[1]) < 0.003, `contact point off the ground: ${p[1].toFixed(4)} m at u=${u}`)
    }
    assert.ok(worst < 0.003, `foot slid ${(worst * 1000).toFixed(1)} mm (stride ${stride.toFixed(2)})`)
  }
})

test('the pelvis rises and falls a few centimetres per step and no sole goes below the ground', () => {
  const sk = new Skeleton()
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < 200; i++) {
    sk.pose({ kind: 'walk', phase: (i / 200) * Math.PI * 2, speed: 1.35, time: 0 })
    lo = Math.min(lo, sk.p[1])
    hi = Math.max(hi, sk.p[1])
    for (const f of [Bone.footL, Bone.footR])
      for (const z of [HEEL_Z, BALL_Z]) assert.ok(sk.point(f, joints[f][0], 0, z)[1] > -0.004, 'sole under the ground')
  }
  assert.ok(hi - lo > 0.02 && hi - lo < 0.06, `pelvis travel ${(hi - lo).toFixed(3)} m`)
})

test('every pose keeps bone lengths (rigid limbs) and orthonormal rotations', () => {
  const sk = new Skeleton()
  const kinds: [MotionKind, Hold][] = [
    ['walk', 'none'],
    ['walk', 'umbrella'],
    ['walk', 'phone'],
    ['walk', 'coffee'],
    ['stand', 'none'],
    ['wait', 'none'],
    ['sit', 'none'],
    ['ride', 'none'],
    ['board', 'none'],
  ]
  for (const [kind, hold] of kinds)
    for (let i = 0; i < 12; i++) {
      sk.pose({ kind, hold, phase: i * 0.53, speed: 1.3, time: i * 0.9 })
      for (let b = 1; b < BONES; b++) {
        const a = boneParent[b]
        const bind = Math.hypot(joints[b][0] - joints[a][0], joints[b][1] - joints[a][1], joints[b][2] - joints[a][2])
        const now = Math.hypot(sk.p[b * 3] - sk.p[a * 3], sk.p[b * 3 + 1] - sk.p[a * 3 + 1], sk.p[b * 3 + 2] - sk.p[a * 3 + 2])
        assert.ok(Math.abs(now - bind) < 1e-6, `${kind}/${hold}: bone ${b} ${now} vs ${bind}`)
        const R = sk.rot(b)
        for (let r = 0; r < 3; r++) {
          const len = Math.hypot(R[r * 3], R[r * 3 + 1], R[r * 3 + 2])
          assert.ok(Math.abs(len - 1) < 1e-6, `${kind}: rotation of bone ${b} not orthonormal`)
        }
      }
    }
})

test('walkers take their own body’s stride, so the gait phase advances without sliding at any height', () => {
  const { net, geo } = city('seattle')
  const streets = buildStreets(net, geo, world('seattle'))
  const crowd = new Crowd(streets, { capacity: 300, seed: 5 })
  crowd.minute = 12 * 60
  crowd.setFocus(net.hubs[0][0], net.hubs[0][1], 260)
  crowd.fill()
  let n = 0
  for (let i = 0; i < crowd.cap; i++) {
    if (!crowd.alive[i]) continue
    n++
    const want = walkStride * physique(crowd.look[i]).scale
    assert.ok(Math.abs(crowd.stride[i] - want) < 1e-5, `stride ${crowd.stride[i]} vs ${want}`)
  }
  assert.ok(n > 20, `only ${n} walkers`)
})

test('builds vary like a street: about half women, statures that differ by sex, a spread of ages and masses', () => {
  let women = 0,
    hw = 0,
    hm = 0,
    old = 0
  const heights: number[] = []
  for (const look of looks) {
    const b = physique(look)
    assert.equal(JSON.stringify(b), JSON.stringify(physique(look)))
    const h = b.scale * 1.73
    heights.push(h)
    if (b.fem > 0.5) {
      women++
      hw += h
    } else hm += h
    if (b.age > 0.6) old++
    assert.ok(b.mass >= -1 && b.mass <= 1 && b.age >= 0 && b.age <= 1)
  }
  const men = looks.length - women
  assert.ok(women / looks.length > 0.44 && women / looks.length < 0.56, `women ${women}`)
  assert.ok(hm / men - hw / women > 0.09, `men ${(hm / men).toFixed(3)} vs women ${(hw / women).toFixed(3)}`)
  const mean = heights.reduce((a, b) => a + b, 0) / heights.length
  const sd = Math.sqrt(heights.reduce((a, b) => a + (b - mean) ** 2, 0) / heights.length)
  assert.ok(sd > 0.06 && sd < 0.12, `stature sd ${sd.toFixed(3)}`)
  assert.ok(old / looks.length > 0.08 && old / looks.length < 0.3, `older people ${old}`)
})

test('clothes follow the weather and the city while the person stays the same person', () => {
  const count = (w: Weather, f: (l: ReturnType<typeof dress>) => boolean) => looks.filter((l) => f(dress(l, w))).length
  const noon: Weather = { locale: 'seattle', minute: 12 * 60, wet: false }
  const rain: Weather = { ...noon, wet: true }
  const coat = (l: ReturnType<typeof dress>) => (l.style & Style.coat) !== 0
  assert.ok(count(rain, coat) > count(noon, coat) * 1.8, 'rain brings out coats')
  assert.equal(count(noon, (l) => l.umbrella), 0, 'no umbrellas in the dry')
  const umbrellas = (locale: Weather['locale']) => count({ locale, minute: 12 * 60, wet: true }, (l) => l.umbrella)
  assert.ok(umbrellas('nyc') > umbrellas('seattle') * 1.5, 'Seattle walks the rain without umbrellas more often')
  const shorts = (l: ReturnType<typeof dress>) => (l.style & Style.shorts) !== 0
  assert.ok(count({ locale: 'dallas', minute: 15 * 60, wet: false }, shorts) > count({ locale: 'seattle', minute: 8 * 60, wet: false }, shorts) * 2, 'heat brings out shorts')
  for (const look of looks.slice(0, 200)) {
    const a = dress(look, noon),
      b = dress(look, { locale: 'seattle', minute: 22 * 60, wet: true })
    assert.deepEqual([a.skin, a.hair, a.body], [b.skin, b.hair, b.body], 'identity does not change with the weather')
    assert.deepEqual(a, dress(look, noon), 'deterministic')
    assert.ok(!((a.style & Style.shorts) && (a.style & Style.skirt)), 'never shorts and a skirt')
  }
  const skins = new Set(looks.slice(0, 500).map((l) => Math.floor(dress(l, { ...noon, locale: 'nyc' }).skin * 8)))
  assert.ok(skins.size >= 7, `skin tones used ${skins.size}`)
  assert.equal(outfit(looks[0], false), dress(looks[0], { locale: 'generic', minute: 720, wet: false }).style)
})

test('levels of detail: nearer is finer, every vertex is bound to real bones, and morphs and occlusion are finite', () => {
  assert.equal(lodOf(0), 0)
  assert.equal(lodOf(lodRange[0] + 0.01), 1)
  assert.equal(lodOf(lodRange[1] + 0.01), 2)
  for (let d = 0; d < 200; d += 0.5) assert.ok(lodOf(d) <= lodOf(d + 0.5))
  const tris = [0, 1, 2].map(pedestrianTriangles)
  assert.ok(tris[0] > tris[1] * 1.8 && tris[1] > tris[2] * 1.8, `triangles ${tris}`)
  assert.ok(tris[2] < 6000, `far person ${tris[2]} triangles`)
  for (const lod of [0, 1, 2]) {
    const g = pedestrianGeometry(lod)
    const skin = g.getAttribute('skin').array as Float32Array
    const morph = g.getAttribute('morph').array as Float32Array
    const pos = g.getAttribute('position').array as Float32Array
    for (let i = 0; i < skin.length; i += 4) {
      const b1 = Math.floor(skin[i] / 32),
        b0 = skin[i] - b1 * 32
      assert.ok(b0 >= 0 && b0 < BONES && b1 >= 0 && b1 < BONES, 'bone index')
      assert.ok(skin[i + 1] >= 0 && skin[i + 1] <= 0.5, 'second weight in [0, ½]')
      assert.ok(Number.isFinite(morph[i]) && Number.isFinite(morph[i + 3]) && Math.abs(morph[i]) < 0.08)
    }
    for (let i = 1; i < pos.length; i += 3) assert.ok(pos[i] > -0.02 && pos[i] < 2.2, 'vertex inside the figure box')
  }
})
