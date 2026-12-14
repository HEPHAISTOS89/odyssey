// The shot list. Each shot is a take of the real product: where it starts (url), what is done through the interface
// before the take (setup), how it is framed (css: 'world' hides every control, 'ui' keeps the interface), how many
// frames it lasts, and, frame by frame, anything the film moves (camera poses through src/world/dev/film.ts, the
// simulation clock, the orbit). film/edit/timeline.mjs decides where each take sits on the bar grid.
import { at, ease, lerpCity, mix, offset } from './lib.mjs'

const city = (s) => s.until(() => !!window.__film?.clock && window.__film.views.length > 0, 90000, 'the city')
const globe = (s) => s.until(() => !!window.__film?.globe, 60000, 'the globe')
// interface takes at 5K, so a push-in to three times can end on a figure without enlarging the capture
const UI = { viewport: [1600, 900], dpr: 3.2, css: ['ui'] }
/** The panel's hero as a fraction of the viewport, and the push-in that makes it fill `fill` of the frame's height
 * (2× to 3.2×, never wider than the frame). `find` runs in the page and returns the hero element. */
async function hero(s, find, fill) {
  const r = await s.eval(`(() => { const el = (${find})(); if (!el) return null; const b = el.getBoundingClientRect(); return [b.x / innerWidth, b.y / innerHeight, b.width / innerWidth, b.height / innerHeight] })()`)
  if (!r) throw Error(s.shot.id + ': the hero is not on screen')
  return { focus: r, zoom: Math.max(2, Math.min(3.2, fill / r[3], 0.96 / r[2])) }
}
// the largest figure in the right-hand panel, with the words on its line
const FIGURE = `() => {
  const all = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /\\d/.test(e.textContent) && e.getBoundingClientRect().left > innerWidth * 0.6 && e.getBoundingClientRect().height > 0)
  const big = all.sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0]
  return big && big.parentElement.getBoundingClientRect().width < innerWidth * 0.3 ? big.parentElement : big
}`

// ── the cold open: a camera over the night side, facing the sun just below the limb ──
// The globe's sun is the product's own (SUMMER in src/world/globe/astro.ts: subsolar point 161.49 E, 21.54 N). The
// camera slides along the great circle toward the sun, so the lit rim of the atmosphere brightens as the frame ends.
const SUN = [161.4926, 21.5402]
const rad = Math.PI / 180
function toward(d, az = 45) {
  const [l1, p1] = [SUN[0] * rad, SUN[1] * rad]
  const b = az * rad,
    dd = d * rad
  const p2 = Math.asin(Math.sin(p1) * Math.cos(dd) + Math.cos(p1) * Math.sin(dd) * Math.cos(b))
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(dd) * Math.cos(p1), Math.cos(dd) - Math.sin(p1) * Math.sin(p2))
  const dl = l1 - l2
  const heading = (Math.atan2(Math.sin(dl) * Math.cos(p1), Math.cos(p2) * Math.sin(p1) - Math.sin(p2) * Math.cos(p1) * Math.cos(dl)) / rad + 360) % 360
  return { at: [((l2 / rad + 540) % 360) - 180, p2 / rad], heading }
}

// ── the parallel lives share one clock: evening into night over sections 8, whichever take is on screen ──
// at a steady rate, so dusk (about 20:20 to 21:30 across the cities) falls across the middle of the section
const evening = (filmFrame) => mix(19 * 60 + 40, 21 * 60 + 50, (filmFrame - at(44)) / (at(50) - at(44)))
const PARALLEL = `
  .world.multi .viewport-title { display: block !important; visibility: visible !important; }
  .world.multi .viewport-title * { visibility: visible !important; }
  .world.multi.n4 .view-grid { grid-template-columns: 1fr 1fr !important; grid-template-rows: 1fr 1fr !important; }`

export const shots = [
  {
    id: 'limb',
    url: '',
    css: ['globe'],
    frames: at(5) + 64,
    pose: false,
    setup: globe,
    frame: (t, base, i) => {
      const u = i / (at(5) + 64)
      const p = toward(115.45 + 5.55 * (1 - u) ** 2.34)
      return { globe: { ...p, altitude: mix(760, 700, u), pitch: mix(-21.5, -19.5, u), roll: mix(-1.5, 0.5, u), fov: 40, cx: 0.5, cy: 0.5 } }
    },
  },
  {
    // the title and the descent are one take: the Earth turns, the cities light up, then the product flies down
    id: 'globe',
    url: '',
    css: ['globe', 'pins', `.stage .world { position: fixed !important; inset: 0 !important; visibility: visible !important; }
      .stage .world > canvas, .view-grid, .viewport { visibility: visible !important; }
      .geo-label, .view-controls, .attribution, .building, .arrival { display: none !important; }
      ${[0, 1, 2, 3, 4].map((k) => `.globe-layer .pin[data-index="${k}"] { opacity: var(--pin${k}, 0); }`).join('\n')}
      .globe-layer .pin .pin-name { display: block !important; }`],
    frames: at(16, 4.5) - at(5) + 4,
    pose: false,
    async setup(s) {
      await globe(s)
      await s.step({ orbit: { lon: -129, targetLon: -129, lat: 37, targetLat: 37, zoom: 0.9 } })
    },
    async frame(t, base, i, s) {
      const film = at(5) + i
      const click = at(11) - at(5)
      const st = {}
      if (i < click) {
        const u = i / click
        st.orbit = { targetLon: mix(-129, -106, ease.inOut(u)), zoom: mix(0.9, 1, ease.inOut(u)) }
      }
      // the five cities light up on the beats of the motif, and go out before the descent
      const vars = {}
      for (let k = 0; k < 5; k++) {
        const on = at(7) + k * 30
        vars['--pin' + k] = Math.min(ease.soft((film - on) / 24), 1 - ease.soft((film - at(10, 3)) / 40))
      }
      st.vars = vars
      // the first offer in Seattle, through the landing's own control (hidden by the framing, so pressed directly)
      if (i === click) await s.press('[aria-label^="Explore"]')
      // after the product's own landing on the overview, keep drifting down toward the streets until the silence
      if (i > click + 300) {
        const v = await s.eval(() => {
          const v = window.__film.views[0]
          return v && !v.flying ? window.__film.read?.(v) ?? { target: [v.target.x, v.target.y, v.target.z], distance: v.distance, yaw: v.yaw, pitch: v.pitch, fov: v.fov } : null
        })
        if (v && !s.landed) s.landed = { i, pose: v }
        if (s.landed) {
          const u = (i - s.landed.i) / Math.max(1, at(16, 4.5) - at(5) - s.landed.i)
          const k = ease.in(u) * 0.6 + u * 0.4
          st.city = lerpCity(s.landed.pose, offset(s.landed.pose, { zoom: 0.55, pitch: -0.12, yaw: 0.06 }), k)
        }
      }
      return st
    },
  },
  {
    id: 'street',
    url: '?city=seattle',
    css: ['world'],
    frames: 250,
    async setup(s) {
      await city(s)
      await s.clock({ minute: 8 * 60 + 23.5, playing: false })
      await s.click('Street')
    },
    // the product's street camera, then a slow dolly to the side and in
    frame: (t, base, i) => ({ city: lerpCity(base.pose, offset(base.pose, { across: 2.2, zoom: 0.9, yaw: -0.04 }), ease.inOut(i / 250)) }),
  },
  {
    id: 'golden',
    url: '?city=seattle',
    css: ['world'],
    frames: 250,
    async setup(s) {
      await city(s)
      await s.clock({ minute: 20 * 60 + 40, playing: false })
      await s.click('Landmark')
    },
  },
  {
    id: 'skyline',
    url: '?city=nyc',
    css: ['world'],
    frames: 250,
    async setup(s) {
      await city(s)
      await s.clock({ minute: 19 * 60 + 45, playing: false })
      await s.click('Landmark')
    },
  },
  {
    id: 'rain',
    url: '?city=seattle&panel=day',
    css: ['world'],
    frames: 250,
    async setup(s) {
      await city(s)
      // the next rainy day of the season, from the day panel ("Change this day" holds the choices)
      const change = s.page.locator('summary').filter({ hasText: /Change this day/ })
      if (await change.count()) await s.click(change.first())
      await s.click('Rain')
      await s.run(30)
      await s.clock({ minute: 22 * 60, playing: false })
      await s.click('Street')
    },
    // low over the wet road itself, the person at the kerb, nothing between: the lamps' streaks run toward the lens
    frame: (t, { pose: b }, i) => {
      const u = ease.inOut(i / 250)
      const p = { target: [b.target[0], b.target[1] - 0.55, b.target[2]], distance: mix(6.5, 5.8, u), yaw: b.yaw + mix(0.3, 0.36, u), pitch: 0.04, fov: mix(42, 40, u) }
      return { city: offset(p, { across: mix(3.5, 3.1, u) }) }
    },
  },
  {
    id: 'home',
    url: '?city=seattle&panel=home',
    ...UI,
    frames: 200,
    async setup(s) {
      await city(s)
      await s.until(() => /homes within/.test(document.body.innerText), 60000, 'the homes within reach')
    },
    // the panel's hero: how many homes are within the commute limit
    facts: (s) => hero(s, FIGURE, 0.11),
  },
  {
    id: 'move',
    url: '?city=seattle',
    css: ['world'],
    frames: 200,
    async setup(s) {
      await city(s)
      await s.clock({ minute: 8 * 60 + 25.2, playing: false })
      await s.click('Follow')
    },
    // the clock runs as the product plays it: slowly while the person travels
    frame: (t, base, i) => (i === 0 ? { clock: { playing: true } } : {}),
  },
  {
    id: 'money',
    url: '?city=seattle&panel=money',
    ...UI,
    frames: 200,
    async setup(s) {
      await city(s)
      await s.until(() => /on day 90/.test(document.body.innerText), 60000, 'the ledger')
    },
    // the panel's hero: cash on day 90
    facts: (s) => hero(s, FIGURE, 0.12),
  },
  {
    id: 'season',
    url: '?city=seattle&panel=season',
    ...UI,
    frames: 200,
    async setup(s) {
      await city(s)
      await s.until(() => /Play the season/.test(document.body.innerText), 60000, 'the season')
    },
    // the day counter and the cash at midnight under it
    facts: (s) => hero(s, `() => document.querySelector('.hud')`, 0.3),
    at: { 6: (s) => s.click('Play the season') },
  },
  {
    id: 'pareto',
    url: '?city=seattle&panel=plan',
    ...UI,
    frames: 250,
    async setup(s) {
      await city(s)
      await s.run(30)
      // the search runs in the engine's worker in real time; measure it without moving the film's clock
      await s.click('Find the Pareto front')
      const t0 = Date.now()
      let seconds = null
      while (Date.now() - t0 < 6000) {
        if (await s.eval(() => /Search again/.test(document.body.innerText))) {
          seconds = (Date.now() - t0) / 1000
          break
        }
        await new Promise((r) => setTimeout(r, 15))
      }
      if (seconds === null) await s.until(() => /Search again/.test(document.body.innerText), 60000, 'the Pareto front')
      s.seconds = seconds
      await s.run(20)
    },
    async facts(s) {
      // the figures the film quotes are the ones the panel prints ("12 plans on the front, out of 833 tried in 1210
      // simulated seasons", under More); textContent reads a closed disclosure too
      const text = await s.eval(() => {
        const t = document.body.textContent
        const m = t.match(/out of ([\d,]+) tried in ([\d,]+) simulated seasons/) ?? t.match(/of ([\d,]+) plans, ([\d,]+) seasons/)
        return m ? [m[1], m[2]] : null
      })
      if (!text) throw Error('pareto: the panel shows no count of plans and seasons; the film will not invent one')
      // the hero: the recommended plan's card
      const card = await hero(s, `() => { let e = [...document.querySelectorAll('button')].find((b) => /Use this plan/.test(b.textContent)); while (e && e.getBoundingClientRect().height < 150) e = e.parentElement; return e }`, 0.5)
      return { plans: +text[0].replace(/,/g, ''), seasons: +text[1].replace(/,/g, ''), seconds: s.seconds, ...card }
    },
  },
  {
    id: 'ask',
    url: '?city=seattle&panel=ask',
    ...UI,
    frames: 250,
    async setup(s) {
      await city(s)
      await s.until(() => /best plan for the season/i.test(document.body.innerText), 60000, 'Ask REACH to load')
      await s.click(s.page.getByText(/best plan for the season/i).first())
      // the local planner works through the engine's tools on the film's clock: run it until the answer settles, then
      // bring its first line into view
      let last = '',
        still = 0
      for (let k = 0; k < 4000 && still < 90; k++) {
        await s.step()
        const now = await s.eval(() => document.body.innerText.length + ':' + !!document.querySelector('[aria-busy="true"]'))
        still = now === last ? still + 1 : 0
        last = now
      }
      await s.eval(() => [...document.querySelectorAll('p, div, li')].find((e) => /^(Best fit|Recommended|Best plan)/.test(e.textContent.trim()) && e.children.length < 6)?.scrollIntoView({ block: 'start' }))
      await s.run(20)
    },
    // the answer's first line, which the panel opens on
    facts: (s) => hero(s, `() => [...document.querySelectorAll('p, div')].filter((e) => /^(Best fit|Recommended|Best plan)/.test(e.textContent.trim()) && e.getBoundingClientRect().left > innerWidth * 0.6).sort((a, b) => a.textContent.length - b.textContent.length)[0]`, 0.55),
  },
  {
    id: 'break',
    url: '?city=seattle',
    css: ['world'],
    frames: 370,
    async setup(s) {
      await city(s)
      await s.clock({ minute: 8 * 60 + 26, playing: false })
    },
    frame: (t, base, i) => ({ city: lerpCity(base.pose, offset(base.pose, { zoom: 0.84, yaw: 0.07 }), ease.inOut(i / 370)) }),
  },
  {
    id: 'recover',
    url: '?city=seattle&panel=recover',
    ...UI,
    frames: 250,
    async setup(s) {
      await city(s)
      await s.page.getByRole('combobox').filter({ hasText: 'Transit outage' }).first().selectOption({ label: 'Reduced hours' })
      await s.step()
      await s.click(/^Inject on day/)
      await s.run(30)
      await s.click(/^Find recovery plans|^Find a way back/)
      await s.until(() => /Search again/.test(document.body.innerText), 60000, 'recovery plans')
      await s.run(30)
      await s.eval(() => [...document.querySelectorAll('h3, h2, p, span')].find((e) => /^Recovery plans$/.test(e.textContent.trim()))?.scrollIntoView({ block: 'start' }))
      await s.run(20)
    },
    facts: (s) => hero(s, `() => [...document.querySelectorAll('p, div')].filter((e) => /plans? restore every goal/.test(e.textContent) && e.getBoundingClientRect().left > innerWidth * 0.6).sort((a, b) => a.textContent.length - b.textContent.length)[0]`, 0.12),
  },
  {
    id: 'parallel3',
    url: '?view=parallel',
    css: ['world', PARALLEL],
    frames: at(48) - at(44) + 4,
    async setup(s) {
      await s.until(() => (window.__film?.views.length ?? 0) >= 3 && !!window.__film.clock, 90000, 'three cities')
      await s.clock({ minute: evening(at(44)), playing: false })
    },
    frame: (t, base, i) => ({ clock: { minute: evening(at(44) + i), playing: false } }),
  },
  {
    id: 'parallel4',
    url: '?view=parallel',
    css: ['world', PARALLEL],
    frames: at(50) - at(48) + 4,
    async setup(s) {
      await s.until(() => (window.__film?.views.length ?? 0) >= 3 && !!window.__film.clock, 90000, 'three cities')
      const pick = s.page.getByRole('combobox').filter({ hasText: /Chicago/ }).first()
      const label = await pick.evaluate((el) => [...el.options].find((o) => /Chicago/.test(o.text))?.text)
      await pick.selectOption({ label })
      await s.step()
      await s.click(/^Add life D/)
      await s.until(() => (window.__film?.views.length ?? 0) >= 4, 90000, 'four cities')
      await s.clock({ minute: evening(at(48)), playing: false })
    },
    frame: (t, base, i) => ({ clock: { minute: evening(at(48) + i), playing: false } }),
  },
]
