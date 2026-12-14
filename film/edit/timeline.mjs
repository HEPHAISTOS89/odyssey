// The edit: which take is on screen at every frame, how it moves, and the words over it. Pure data, built from the
// score's bar grid (film/score/out/cues.json), the measured facts (film/facts.json) and what each take read from the
// product while it was shot (film/capture/<shot>/meta.json). The compositor (edit.js) renders frame n from this alone.
//
// Grammar: words sit over the world, never over the interface; the interface gets a card of its own on black.
// Hard cuts on bars and beats in the groove; dissolves only in the cold open, the title and the end card.
import { readFileSync, existsSync } from 'node:fs'
import { at, BEAT, TOTAL, root } from '../lib.mjs'

const facts = JSON.parse(readFileSync(root + 'film/facts.json', 'utf8'))
const meta = (id) => {
  const p = root + `film/capture/${id}/meta.json`
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : { facts: {} }
}
const num = (n) => Number(n).toLocaleString('en-US')

// a take on screen from `from` to `to` (film frames), starting at take frame `src`
const clip = (shot, from, to, o = {}) => ({ shot, from, to, src: o.src ?? 0, ...o })
// words: style 'moment' (Bodoni italic), 'fact' (Inter, tabular figures), 'card' (a moment set large on black)
const words = (text, from, to, o = {}) => ({ text, from, to, style: 'moment', place: 'lower-left', ...o })
// an interface take starts on the whole product and ends on its hero figure (measured by the shoot)
const push = (id) => ({ zoom: [1, meta(id).facts.zoom ?? 1.3], focus: meta(id).facts.focus ?? null })

export function timeline() {
  const pareto = meta('pareto').facts
  const plans = pareto.plans ? num(pareto.plans) + ' plans.' : '833 plans.'
  const seasons = pareto.seasons ? num(pareto.seasons) + ' simulated seasons.' : '1,210 simulated seasons.'
  const seconds = pareto.seconds ? (pareto.seconds < 1.05 ? 'One second.' : pareto.seconds.toFixed(1) + ' seconds.') : 'One second.'

  const clips = [
    // 1. Cold open: black, then the limb of the Earth catches the sun
    clip('limb', 0, at(5, 1) + 60, { fade: [at(1, 3), at(3, 1)] }),
    // 2–3. One take from the turning globe, through the product's own descent, to the city
    clip('globe', at(5, 1), at(16, 4.5), { fade: [at(5, 1), at(5, 1) + 60] }),
    // the silence before the landing is black (1905–1920); the impact cuts to the street
    // 4. The city lives
    clip('street', at(17), at(19)),
    clip('golden', at(19), at(21)),
    clip('skyline', at(21), at(23)),
    clip('rain', at(23), at(25)),
    // 5. The life: card on beats 1–2, the instrument for beats 3–8 of each two bars
    clip('home', at(25, 3), at(27), push('home')),
    clip('move', at(27, 3), at(29)),
    clip('money', at(29, 3), at(31), push('money')),
    clip('season', at(31, 3), at(33), push('season')),
    // 6. The decision
    clip('pareto', at(33), at(35), push('pareto')),
    clip('ask', at(36), at(38), push('ask')),
    // 7. Recovery: the picture loses its colour with the drums, the way back comes in full colour
    // colour drains with the drums on bar 39 and returns with them on bar 41; then the plans that bring it back
    clip('break', at(39), at(42), { grade: [[at(39), 1, 1], [at(39, 4), 0.12, 0.7], [at(41), 0.12, 0.7], [at(41, 2.5), 1, 1]] }),
    clip('recover', at(42), at(44), push('recover')),
    // 8. Parallel lives: three, then four, on one clock
    clip('parallel3', at(44), at(48)),
    clip('parallel4', at(48), at(50)),
  ]

  const type = [
    words('Every offer hides a life.', at(3, 1), at(5, 1), { place: 'sky' }),
    { kind: 'brand', from: at(5, 3), to: at(10, 3), by: at(7, 1) },
    words('From orbit to the street.', at(12, 1), at(14, 3)),
    words('One continuous world.', at(13, 1), at(14, 3), { line: 1 }),
    words('Real streets.', at(17, 2), at(18, 4)),
    words('Real light.', at(19, 2), at(22, 4)),
    words('Real weather.', at(23, 2), at(24, 4)),
    words('Where you live.', at(25), at(25, 3), { style: 'card' }),
    words('How you move.', at(27), at(27, 3), { style: 'card' }),
    words('What you keep.', at(29), at(29, 3), { style: 'card' }),
    words('Ninety days, played.', at(31), at(31, 3), { style: 'card' }),
    // the figures arrive one per beat
    words(plans, at(35, 1), at(36), { style: 'fact', place: 'stack', line: 0 }),
    words(seasons, at(35, 2), at(36), { style: 'fact', place: 'stack', line: 1 }),
    words(seconds, at(35, 3), at(36), { style: 'fact', place: 'stack', line: 2 }),
    words('Every figure traced to the engine.', at(38), at(39), { style: 'card' }),
    words('When the plan breaks,', at(39, 2), at(41)),
    words('REACH finds the way back.', at(41, 2), at(42)),
    words('Several futures. One clock.', at(45), at(47, 3), { place: 'lower-center' }),
    // 9. Proof, then the mark, which holds to the last frame
    words(facts.cities + ' cities', at(50, 1), at(52) - 12, { style: 'fact', place: 'row', line: 0 }),
    words(facts.fps + ' fps', at(50, 3), at(52) - 12, { style: 'fact', place: 'row', line: 1 }),
    words(facts.tests + ' tests', at(51, 1), at(52) - 12, { style: 'fact', place: 'row', line: 2 }),
    words(facts.engine, at(51, 3), at(52) - 12, { style: 'fact', place: 'row', line: 3 }),
    { kind: 'end', from: at(52), to: TOTAL, by: at(52, 3) },
  ]
  return { width: 1920, height: 1080, frames: TOTAL, beat: BEAT, clips, type, sizes: Object.fromEntries(clips.map((c) => [c.shot, meta(c.shot).size ?? [2880, 1620]])), focus: Object.fromEntries(clips.map((c) => [c.shot, meta(c.shot).facts?.focus ?? null])) }
}
