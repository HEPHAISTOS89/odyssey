import * as T from 'three'
import type { Means } from '../../model/route'
import { attachControls, CityView, type Command } from '../city'
import type { SceneInput, SceneLabels, SceneOverlay } from '../scene'
import { devScenario, type DevScenario } from './scenario'

/** Development harness for the 3D layer: one to four city views on one renderer, fed `SceneInput` built from the
 * engine exactly as the interface will. URL parameters drive screenshots:
 * city (comma list, one view each; repeat a city for two futures), means (comma list), persona, day, m (minute),
 * cam (overview|follow|street|orbit|landmark|place:<id>), wet, reach (minutes), pins (count), play, rate, clean. */
const q = new URLSearchParams(location.search)
const list = (k: string, d: string) => (q.get(k) ?? d).split(',')
const cities = list('city', 'seattle').slice(0, 4)
const means = list('means', 'transit') as Means[]
if (q.has('clean')) document.body.classList.add('clean')

const canvas = document.getElementById('c') as HTMLCanvasElement
const host = document.getElementById('host')!
const compact = cities.length > 1
const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })!
const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.18 : 1.6) * (q.has('dpr') ? +q.get('dpr')! / devicePixelRatio : 1))
renderer.setScissorTest(true)

const scenarios: DevScenario[] = await Promise.all(
  cities.map((c, i) => devScenario(c, { means: means[i] ?? means[0], persona: (q.get('persona') ?? 'student') as 'student', home: i % 3 })),
)
let day = +(q.get('day') ?? 2)
let minute = +(q.get('m') ?? 540)
let wet = q.get('wet') === '1'
let reachOn = q.has('reach')
let pinsOn = q.has('pins')
const overlays = scenarios.map((s, i) => ({
  reach: s.reach(+(q.get('reach') || 30), (q.get('reachby') as Means) ?? ((means[i] ?? means[0]) === 'car' ? 'car' : 'bike')),
  pins: s.pins(+(q.get('pins') || 40), means[i] ?? means[0]),
}))
const inputs = (): SceneInput[] =>
  scenarios.map((s, i) => {
    const o: SceneOverlay[] = []
    if (reachOn) o.push(overlays[i].reach)
    if (pinsOn) o.push(overlays[i].pins)
    return s.input(day, minute, { wet: wet || undefined, overlays: o })
  })

// one positioned box per view; labels live inside it
const boxes = cities.map(() => {
  const el = document.createElement('div')
  el.className = 'view'
  host.appendChild(el)
  return el
})
function layout() {
  const W = innerWidth,
    H = innerHeight,
    n = boxes.length
  const cols = n === 4 ? 2 : n,
    rows = n === 4 ? 2 : 1
  boxes.forEach((b, i) => {
    const c = i % cols,
      r = Math.floor(i / cols)
    Object.assign(b.style, { left: (c * W) / cols + 'px', top: (r * H) / rows + 'px', width: W / cols + 'px', height: H / rows + 'px' })
  })
}
layout()
addEventListener('resize', layout)
const first = inputs()
const labels: SceneLabels[] = first.map((input, i) => {
  const tag = (text: string, cls = '') => {
    const el = document.createElement('div')
    el.className = 'tag ' + cls
    el.hidden = true
    el.innerHTML = '<span></span>'
    el.querySelector('span')!.textContent = text
    boxes[i].appendChild(el)
    return el
  }
  return { traveler: tag('', 'traveler'), places: input.places.slice(0, 6).map((p) => tag(p.name)) }
})
const views = first.map((input, i) => new CityView(input, labels[i], compact))
const detach = compact ? () => {} : attachControls(canvas, views[0], () => {})
const cam = q.get('cam')
if (cam) views.forEach((v) => v.command(cam as Command))

// UI
const ui = {
  minute: document.getElementById('minute') as HTMLInputElement,
  day: document.getElementById('day') as HTMLInputElement,
  wet: document.getElementById('wet') as HTMLInputElement,
  reach: document.getElementById('reach') as HTMLInputElement,
  pins: document.getElementById('pins') as HTMLInputElement,
  clock: document.getElementById('clock')!,
  stats: document.getElementById('stats')!,
}
ui.minute.value = String(minute)
ui.day.value = String(day)
ui.wet.checked = wet
ui.reach.checked = reachOn
ui.pins.checked = pinsOn
ui.minute.oninput = () => (minute = +ui.minute.value)
ui.day.oninput = () => (day = +ui.day.value)
ui.wet.onchange = () => (wet = ui.wet.checked)
ui.reach.onchange = () => (reachOn = ui.reach.checked)
ui.pins.onchange = () => (pinsOn = ui.pins.checked)
for (const c of ['overview', 'follow', 'street', 'orbit', 'landmark', 'home', 'work', 'north']) {
  const b = document.createElement('button')
  b.textContent = c
  b.onclick = () => views.forEach((v) => v.command(c as Command))
  document.getElementById('cams')!.appendChild(b)
}
const clock = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0')

// loop: like the interface, one renderer, a scissored viewport per view
let stamp = 0,
  last = performance.now(),
  frames = 0,
  fpsAt = last
const stamps: number[] = []
const play = q.has('play'),
  rate = +(q.get('rate') ?? 0.5)
function loop(t: number) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.085, (t - last) / 1000)
  last = t
  stamp += dt
  if (play) minute = (minute + dt * rate) % 1440
  const W = host.clientWidth,
    H = host.clientHeight
  if (canvas.width !== Math.round(W * renderer.getPixelRatio()) || canvas.height !== Math.round(H * renderer.getPixelRatio()))
    renderer.setSize(W, H, false)
  const now = inputs()
  const bounds = host.getBoundingClientRect()
  views.forEach((view, i) => {
    const box = boxes[i].getBoundingClientRect()
    const rect: [number, number, number, number] = [box.left - bounds.left, bounds.bottom - box.bottom, box.width, box.height]
    renderer.setViewport(...rect)
    renderer.setScissor(...rect)
    view.render(renderer, now[i], box.width, box.height, stamp, dt)
  })
  stamps.push(t)
  frames++
  if (t - fpsAt > 500) {
    const fps = (frames * 1000) / (t - fpsAt)
    frames = 0
    fpsAt = t
    ui.clock.textContent = clock(minute)
    ui.stats.textContent =
      `${fps.toFixed(0)} fps · ${views.map((v) => v.quality).join(' ')}\n` +
      now.map((s, i) => `${cities[i]} d${day} ${s.presence.action} (${s.presence.via})`).join('\n')
  }
}
requestAnimationFrame(loop)

/** Measured frame rate over `ms` of real rendering. */
async function measure(ms = 4000) {
  stamps.length = 0
  await new Promise((r) => setTimeout(r, ms))
  const s = stamps.slice(1)
  const gaps = s.slice(1).map((t, i) => t - s[i]).sort((a, b) => a - b)
  return {
    fps: (gaps.length * 1000) / (s[s.length - 1] - s[0]),
    p95: gaps[Math.floor(gaps.length * 0.95)],
    tiers: views.map((v) => v.quality),
  }
}
Object.assign(window, {
  __harness: {
    views,
    scenarios,
    renderer,
    measure,
    detach,
    set(d: number, m: number, w?: boolean) {
      day = d
      minute = m
      if (w !== undefined) wet = w
    },
    overlays(r: boolean, p: boolean) {
      reachOn = r
      pinsOn = p
    },
  },
})
