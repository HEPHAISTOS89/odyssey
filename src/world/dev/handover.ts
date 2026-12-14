import * as T from 'three'
import { cityOffers } from '../../model/cities'
import { CityView, sceneInstant, type Flight } from '../city'
import { Orbit, type Arrival } from '../orbit'
import { devScenario } from './scenario'

/** Development harness for the space-to-street hand-over: the globe on its own canvas above the city on another,
 * as the interface stacks them. `go()` runs the whole move: descent, hand-over pose, cross-fade, arrival.
 * URL: city, day, m (minute), fade (seconds), hold (seconds). */
const q = new URLSearchParams(location.search)
const city = q.get('city') ?? 'seattle'
const day = +(q.get('day') ?? 2)
const minute = +(q.get('m') ?? 840)
const fade = +(q.get('fade') ?? 0.6)
const scenario = await devScenario(city)
const input = () => scenario.input(day, minute)

const make = (id: string) => {
  const canvas = document.getElementById(id) as HTMLCanvasElement
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })!
  return new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
}
const globeHost = document.getElementById('globeHost')!
const cityHost = document.getElementById('cityHost')!
const globeCanvas = document.getElementById('globe') as HTMLCanvasElement
const orbit = new Orbit(make('globe'), globeHost, [], cityOffers)
orbit.setDate(sceneInstant(input()))
const cityRenderer = make('city')
cityRenderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
const view = new CityView(input(), { places: [] }, false)

let stamp = 0,
  last = performance.now(),
  running = true
function loop(t: number) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.085, (t - last) / 1000)
  last = t
  if (!running) return
  stamp += dt
  const w = cityHost.clientWidth,
    h = cityHost.clientHeight
  cityRenderer.setSize(w, h, false)
  cityRenderer.setViewport(0, 0, w, h)
  view.render(cityRenderer, input(), w, h, stamp, dt)
}
requestAnimationFrame(loop)

let arrival: Arrival | null = null
let flight: Flight | null = null
const index = cityOffers.findIndex((o) => o.id === city)
Object.assign(window, {
  __handover: {
    orbit,
    view,
    index,
    get arrival() {
      return arrival
    },
    /** Descend; resolves with the Arrival at the end of the globe's dive. */
    async descend(duration = 7600) {
      arrival = await orbit.fly(index, { duration, heading: view.approach() })
      return arrival
    },
    /** Hand over to the city at the arrival pose, holding it for `hold` seconds. */
    async handover(hold = 1e6) {
      flight = view.arrive(arrival, { hold })
      await flight.shown
      return true
    },
    /** Cross-fade the globe out over `seconds`. */
    async crossfade(seconds = fade) {
      const t0 = performance.now()
      await new Promise<void>((r) => {
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / (seconds * 1000))
          globeCanvas.style.opacity = String(1 - k)
          if (k < 1) requestAnimationFrame(step)
          else r()
        }
        step()
      })
      globeHost.style.visibility = 'hidden'
    },
    release() {
      const f = (view as unknown as { flight: { hold: number } | null }).flight
      if (f) f.hold = 0
    },
    showGlobe(on: boolean) {
      globeHost.style.visibility = on ? 'visible' : 'hidden'
      globeCanvas.style.opacity = '1'
    },
    pause(on: boolean) {
      running = !on
    },
    ready: () => (orbit as unknown as { planet: { ready: { value: number } } }).planet.ready.value >= 1,
  },
})
