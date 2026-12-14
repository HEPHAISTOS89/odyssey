import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answer, choiceProbability, prior, question, recommend, scale, weights, type Belief } from '../../src/model/prefer'
import { explore } from '../../src/model/optimize'
import { internship, personas } from '../../src/model/people'
import { metros } from './fixtures'

const sum = (b: Belief) => b.p.reduce((s, x) => s + x, 0)
const dot = (w: number[], u: number[]) => w.reduce((s, x, i) => s + x * u[i], 0)

test('prefer: the prior is flat over the simplex and every particle is a weight vector', () => {
  const b = prior(5)
  assert.equal(b.particles.length, 512)
  assert.ok(Math.abs(sum(b) - 1) < 1e-12)
  for (const w of b.particles) {
    assert.ok(w.every((x) => x >= 0))
    assert.ok(Math.abs(w.reduce((s, x) => s + x, 0) - 1) < 1e-12)
  }
  const { mean } = weights(b)
  for (const m of mean) assert.ok(Math.abs(m - 0.2) < 0.03, `prior mean ${m}`)
  // The response model is a probability, symmetric in the pair, with lapses.
  const w = [0.6, 0.1, 0.1, 0.1, 0.1]
  const a = [1, 0, 0, 0, 0],
    c = [0, 1, 1, 1, 1]
  assert.ok(Math.abs(choiceProbability(w, a, c) + choiceProbability(w, c, a) - 1) < 1e-12)
  assert.ok(choiceProbability(w, a, c) < 0.95 && choiceProbability(w, a, c) > 0.5)
})

test('prefer: answers from a money-minded person move the weights and the recommendation toward money', () => {
  const x = explore(metros[1], { persona: personas.student, opportunity: internship(metros[1].offer), seed: 128 }, { rngSeed: 5 })
  const ids = new Map(x.candidates.map((c) => [c.id, c]))
  const front = x.front.map((id) => ids.get(id)!)
  const options = front.map((c) => c.vector)
  const truth = [0.7, 0.075, 0.075, 0.075, 0.075] // the person cares mostly about money kept
  const u = scale(options)
  let belief = prior(5)
  const start = recommend(belief, options)!
  const asked: [number, number][] = []
  for (let k = 0; k < 8; k++) {
    const q = question(belief, options, asked)!
    assert.ok(q && q.gain > 0 && q.a !== q.b)
    assert.ok(!asked.some(([a, b]) => (a === q.a && b === q.b) || (a === q.b && b === q.a)), 'no pair is asked twice')
    asked.push([q.a, q.b])
    belief = answer(belief, options[q.a], options[q.b], dot(truth, u[q.a]) >= dot(truth, u[q.b]), options)
    assert.ok(Math.abs(sum(belief) - 1) < 1e-9, 'posterior stays normalised')
    assert.ok(belief.p.every((p) => p >= 0 && Number.isFinite(p)))
  }
  assert.equal(belief.answers, 8)
  const { mean, sd } = weights(belief)
  assert.ok(mean[0] > 0.3, `money weight ${mean[0].toFixed(3)} after 8 answers (prior 0.2)`)
  // On this front money kept and the cash cushion move together, so answers raise both; travel, wellbeing and
  // space lose weight.
  assert.ok(mean[0] + mean[4] > 0.6 && mean[1] < 0.2 && mean[2] < 0.2 && mean[3] < 0.2, mean.map((m) => m.toFixed(2)).join(' '))
  assert.ok(sd.every((s) => s >= 0))
  const end = recommend(belief, options)!
  assert.ok(front[end.index].objectives.money >= front[start.index].objectives.money, 'the recommendation moved toward money')
  const best = u.map((v, i) => ({ i, v: dot(truth, v) })).sort((a, b) => b.v - a.v)[0].i
  assert.ok(dot(truth, u[end.index]) >= dot(truth, u[best]) - 0.05, 'close to what the person would choose')
  assert.ok(end.confidence > start.confidence)
})

test('prefer: the opposite answers move the recommendation the other way, and answers without a scale still count', () => {
  const options = [
    [10, 1, 1],
    [1, 10, 1],
    [1, 1, 10],
    [5, 5, 5],
  ]
  let a = prior(3),
    b = prior(3)
  for (let k = 0; k < 6; k++) {
    a = answer(a, options[0], options[1], true, options)
    b = answer(b, options[0], options[1], false, options)
  }
  assert.ok(weights(a).mean[0] > weights(b).mean[0])
  assert.equal(recommend(a, options)!.index, 0)
  assert.notEqual(recommend(b, options)!.index, 0)
  const c = answer(prior(3), options[0], options[1], true)
  assert.ok(Math.abs(sum(c) - 1) < 1e-9 && weights(c).mean[0] > 1 / 3)
  assert.equal(question(prior(3), [[1, 2, 3]]), null)
})
