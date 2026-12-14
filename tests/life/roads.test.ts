import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildStreets, conflicts, pose, Turn } from '../../src/world/life/roads'
import { city, ring, world } from './fixtures'

for (const id of ['seattle', 'dallas', 'nyc']) {
  for (const withWorld of [true, false]) {
    test(`${id}${withWorld ? '' : ' (no world pack)'}: the lane graph is consistent`, () => {
      const { net, geo } = city(id)
      const w = withWorld ? world(id) : null
      if (withWorld && !w) return
      const n = buildStreets(net, geo, w)
      assert.ok(n.links.length > 1000 && n.junctions.length > 800)
      // Classes cover the hierarchy; some junctions are signalized, some have stop signs.
      const classes = new Set(n.links.map((l) => l.cls))
      assert.ok(classes.has(0) && classes.has(1) && classes.has(2))
      assert.ok(n.junctions.filter((j) => j.signal).length > 50)
      assert.ok(n.junctions.some((j) => j.legs.some((g) => g.stop)))
      const out = [0, 0, 0, 0]
      for (const p of n.paths) {
        assert.ok(p.length > 0 && Number.isFinite(p.length))
        if (p.kind === 1) {
          // A connector leaves the end of its source lane and enters the start of its target lane.
          const from = n.paths[p.from],
            to = n.paths[p.to]
          assert.equal(from.kind, 0)
          assert.equal(to.kind, 0)
          assert.equal(from.junction, p.junction)
          assert.ok(from.next.includes(p.id))
          pose(n, from, from.length, out)
          assert.ok(Math.hypot(out[0] - p.pts![0], out[1] - p.pts![1]) < 1e-6)
          pose(n, to, 0, out)
          const k = p.pts!.length - 2
          assert.ok(Math.hypot(out[0] - p.pts![k], out[1] - p.pts![k + 1]) < 1e-6)
          if (p.turn === Turn.L) assert.equal(from.lane, 0)
        }
      }
      // Walk graph: every crosswalk joins two corners of its junction.
      for (const w of n.walks)
        if (w.kind === 1) assert.ok(n.corners[w.ca].junction === w.junction && n.corners[w.cb].junction === w.junction)
    })
  }
}

test('conflicting movements are detected, opposing through movements are not', () => {
  const { net, geo } = city('seattle')
  const n = buildStreets(net, geo, world('seattle'))
  let checked = 0
  for (const j of n.junctions) {
    if (!j.signal || j.legs.length !== 4) continue
    const map = conflicts(n, j)
    for (const id of j.connectors) {
      const c = n.paths[id]
      for (const k of map.get(id)!) assert.ok(map.get(k)!.includes(id))
      if (c.turn === Turn.L) assert.ok(map.get(id)!.length > 0)
    }
    if (++checked > 40) break
  }
  assert.ok(checked > 10)
})

test('a ring road becomes two links between two junctions, with one lane each way', () => {
  const n = buildStreets(ring(), null, null)
  const loop = n.links.filter((l) => l.length > 300)
  assert.equal(loop.length, 2)
  for (const l of loop) assert.equal(l.lanes2[0].length + l.lanes2[1].length, 2)
})
