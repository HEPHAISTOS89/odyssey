import { lazy, Suspense, useEffect, useState } from 'react'
import { Globe, Landing, globe } from './Atlas'
import { cityIndex, opportunities, opportunityById } from './catalog'
import { clockStore } from './clock'
import { Sheet } from './Common'
import { cityOfLife, newLifeSpec } from './life-spec'
import { peekMetro } from './metro-cache'
import { flightStore, reducedMotion, useFlight } from './flight'
import { actions, store, useSession } from './state'
import { stageViews } from './stage-views'

// The landing loads first; the city renderer, the engine, the instruments and the agent layer load on demand.
const CityScreen = lazy(() => import('./City').then((m) => ({ default: m.CityScreen })))
const ParallelScreen = lazy(() => import('./Results').then((m) => ({ default: m.ParallelScreen })))
const preload = () => Promise.all([import('./City'), import('./engine'), import('../world/city')])

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
function until(test: () => boolean, timeout: number) {
  return new Promise<boolean>((resolve) => {
    if (test()) return resolve(true)
    const stop = flightStore.subscribe(() => {
      if (test()) {
        stop()
        clearTimeout(timer)
        resolve(true)
      }
    })
    const timer = setTimeout(() => {
      stop()
      resolve(false)
    }, timeout)
  })
}

/** Each flight has a number; a later flight, a skip or a cancel makes an earlier one stop at its next step. */
let flightId = 0
/** Arrivals so far this session: the first one is the full descent, later ones are quicker. */
let arrivals = 0
/** Ends the flight in progress at once: down lands on the city's overview, up shows Earth. */
export function skipFlight() {
  const f = flightStore.get()
  if (!f.direction) return
  flightId++
  arrivals++
  if (f.direction === 'down') {
    flightStore.set({ direction: null, globeOver: false, handoff: false })
    stageViews.views[0]?.command('overview')
  } else {
    flightStore.set({ direction: null, globeOver: false })
    actions.go('arrive')
  }
}

/** Space → city: the globe descends, the city view starts at the globe's last pose, the two canvases cross-fade
 * during the haze. Reduced motion, a missing globe or a city the globe does not know: a plain switch. */
async function descend(opportunity: string) {
  const opp = opportunityById(opportunity)
  // a descent may interrupt the end of an ascent (the landing is already showing); never another descent
  if (!opp || flightStore.get().direction === 'down') return
  const id = ++flightId
  flightStore.set({ direction: null, globeOver: false })
  const s = store.get()
  const spec = newLifeSpec('', s.persona, opp)
  const { id: _id, ...rest } = spec
  actions.add(rest)
  const modules = preload()
  clockStore.set({ day: 0, minute: spec.mobility.depart - 20, span: 'day', playing: false })
  const index = cityIndex(opp.city)
  const orbit = globe.orbit
  const load = import('./metros').then((m) => m.loadMetro(opp.city))
  if (!orbit || reducedMotion() || index < 0 || index >= globe.pins) {
    actions.go('city')
    return
  }
  // the globe's sun becomes the city's sun at the simulated moment
  Promise.all([load, modules])
    .then(([m, [, , city]]) => orbit.setDate(city.sceneInstant({ net: m.net, day: 1, minute: clockStore.get().minute, start: opp.start }), 3))
    .catch(() => {})
  flightStore.set({ direction: 'down', city: opp.city, progress: 0, handoff: false, globeOver: true })
  actions.go('city')
  const quick = arrivals > 0
  const arrival = await orbit.fly(index, { duration: quick ? 3400 : 5200, onProgress: (p) => id === flightId && flightStore.set({ progress: p }) })
  if (id !== flightId) return
  if (!arrival) {
    flightStore.set({ direction: null, globeOver: false, handoff: false })
    return
  }
  await until(() => flightStore.get().cityReady, 30000)
  if (id !== flightId) return
  const view = stageViews.views[0]
  flightStore.set({ handoff: true })
  if (view) {
    const f = view.arrive(arrival, { hold: quick ? 0.4 : 0.6, duration: quick ? 2.4 : 3.6 })
    await Promise.race([f.shown, sleep(1500)])
  }
  if (id !== flightId) return
  flightStore.set({ globeOver: false })
  await sleep(1000)
  if (id !== flightId) return
  arrivals++
  flightStore.set({ direction: null, handoff: false })
}

/** City → space: the city climbs into haze, the globe fades in over it and climbs back to orbit. */
async function ascend() {
  const current = flightStore.get().direction
  if (current === 'down') {
    // leaving while still descending: stop the descent and go straight back to Earth
    flightId++
    flightStore.set({ direction: null, globeOver: false, handoff: false })
    globe.orbit?.reset()
    actions.go('arrive')
    return
  }
  if (current) return
  const id = ++flightId
  const s = store.get()
  const spec = s.lives.find((l) => l.id === s.active)
  const city = spec ? cityOfLife(spec) : null
  const index = city ? cityIndex(city) : -1
  const orbit = globe.orbit
  const view = stageViews.views[0]
  if (!spec || !city || !orbit || reducedMotion() || index < 0 || index >= globe.pins || !view) {
    actions.go('arrive')
    return
  }
  const metro = peekMetro(city)
  if (metro) {
    const k = clockStore.get()
    const [{ lifeOf }, { sceneInput }, { sceneInstant }] = await Promise.all([import('./engine'), import('./scene-input'), import('../world/city')])
    orbit.setDate(sceneInstant(sceneInput(metro, lifeOf(spec, metro), k.day, k.minute, spec.id)))
  }
  clockStore.set({ playing: false })
  flightStore.set({ direction: 'up', city, globeOver: false, handoff: false, progress: 1 })
  view.depart(3.6)
  await sleep(1200)
  if (id !== flightId) return
  const rise = orbit.ascend(index, { duration: 4200, onProgress: (p) => id === flightId && flightStore.set({ progress: p }) })
  flightStore.set({ globeOver: true })
  await sleep(900)
  if (id !== flightId) return
  actions.go('arrive')
  await rise
  if (id !== flightId) return
  flightStore.set({ direction: null, globeOver: false })
}

/** Opens the comparison from wherever the person is. It starts from the life they are in (or their first one), takes
 * the other lives they already made, and only then adds two comparable offers elsewhere, so the screen never opens
 * on fewer than two lives while there is anything to compare. */
function openParallel() {
  store.set((s) => {
    let lives = s.lives
    let next = s.next
    const active = lives.find((l) => l.id === s.active) ?? lives[0]
    if (!active) return s
    let parallel = s.parallel.filter((id) => lives.some((l) => l.id === id))
    if (!parallel.includes(active.id)) parallel = [active.id, ...parallel].slice(0, 4)
    for (const l of lives) if (parallel.length < 3 && !parallel.includes(l.id)) parallel = [...parallel, l.id]
    if (parallel.length < 2) {
      const opp = opportunityById(active.opportunity)!
      const kind = opp.pay.kind
      const others = opportunities.filter((o) => o.city !== opp.city && o.pay.kind === kind).slice(0, 2)
      const added = others.map((o) => newLifeSpec('l' + next++, active.persona, o))
      lives = [...lives, ...added]
      parallel = [...parallel, ...added.map((l) => l.id)]
    }
    return { ...s, lives, next, parallel, active: active.id, screen: 'parallel' }
  })
}

export function App() {
  const screen = useSession((s) => s.screen)
  const direction = useFlight((f) => f.direction)
  const cityReady = useFlight((f) => f.cityReady)
  const [warm, setWarm] = useState(screen === 'arrive')
  const [hover, setHover] = useState<string | null>(null)
  // the city chosen on the globe or in the list; the globe is the control, the tabs are its keyboard path
  const [picked, setPicked] = useState<string>(() => {
    const s = store.get()
    const active = s.lives.find((l) => l.id === s.active)
    return active ? cityOfLife(active) : 'seattle'
  })
  const [about, setAbout] = useState(false)
  // "About the data" opens from any screen: the landing's foot, and the credit line under every map
  useEffect(() => {
    const open = () => setAbout(true)
    addEventListener('odyssey:about', open)
    return () => removeEventListener('odyssey:about', open)
  }, [])
  // keep the globe loaded once seen; warm it in the background a few seconds after a city is ready
  useEffect(() => {
    if (screen === 'arrive') setWarm(true)
    if (warm || !cityReady) return
    const t = setTimeout(() => setWarm(true), 4000)
    return () => clearTimeout(t)
  }, [screen, cityReady, warm])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (flightStore.get().direction && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        skipFlight()
        return
      }
      if (store.get().screen === 'arrive' || document.querySelector('dialog[open]')) return
      const t = e.target as HTMLElement | null
      if (t?.closest('input, select, textarea, button, [contenteditable]')) return
      const k = clockStore.get()
      if (e.code === 'Space') {
        e.preventDefault()
        clockStore.set({ playing: !k.playing })
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const dir = e.key === 'ArrowLeft' ? -1 : 1
        clockStore.set(k.span === 'season' ? { day: k.day + dir, playing: false } : { minute: k.minute + dir * 15, playing: false })
      } else if (e.key === 'Escape' && store.get().panel) actions.panel(null)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  return (
    <>
      <Suspense fallback={screen === 'arrive' ? null : <div className="deck-loading" role="status">Loading the city instruments…</div>}>
        {screen === 'city' && <CityScreen onEarth={ascend} onParallel={openParallel} />}
        {screen === 'parallel' && (
          <ParallelScreen
            onEarth={() => actions.go('arrive')}
            onOpen={(id) => {
              actions.activate(id)
              actions.go('city')
            }}
          />
        )}
      </Suspense>
      <Globe
        mounted={warm || screen === 'arrive' || !!direction}
        visible={screen === 'arrive'}
        hover={hover}
        selected={picked}
        onPin={setPicked}
        onSkip={skipFlight}
      />
      {screen === 'arrive' && (
        <Landing onExplore={descend} onParallel={openParallel} setHover={setHover} picked={picked} setPicked={setPicked} onAbout={() => setAbout(true)} rising={direction === 'up'} />
      )}
      {about && <About close={() => setAbout(false)} />}
    </>
  )
}

function About({ close }: { close: () => void }) {
  return (
    <Sheet title="About the data" close={close}>
      <p>
        You choose who you are, a city and an offer. Odyssey simulates the ninety days that follow: where you sleep, how you get to work,
        what you spend, what goes wrong and how you recover. Every number on screen comes from the REACH engine running in this
        browser; nothing leaves it unless you choose an AI provider and give it your own key. Your profile stays in this tab.
      </p>
      <h3>What is real, what is synthetic</h3>
      <ul className="bullets">
        <li>Streets, buildings, terrain, water, parks and places come from OpenStreetMap and public elevation data.</li>
        <li>Employers, offers, authored homes, venues and transit lines are fictional scenario design.</li>
        <li>About 300 listings per city are synthetic: an authored rent model places them on real building footprints.</li>
        <li>Taxes are modelled assumptions with a confidence for every rate, not tax advice.</li>
        <li>Weather follows authored climate normals with a fixed seed; it is not a forecast.</li>
      </ul>
      <h3>How a season is simulated</h3>
      <p>
        Every day is scheduled (sleep, meals, work, errands, exercise, friends, weekends) and every trip is routed on the street graph
        with terrain, road classes, a timetable, weather and congestion. Money is an integer-cent ledger that reconciles to the cent.
        Uncertainty comes from 64 runs with matched seeds, so two plans see the same weather and delays.
      </p>
      <h3>Ask REACH</h3>
      <p>
        Four agents (Housing Scout, Life Planner, Recovery and Narrator) answer through the engine’s tools, and every number in an
        answer is checked against the tool results. Without a model, the local deterministic planner answers with rules and templates
        and says so.
      </p>
      <h3>Keys</h3>
      <p>Space plays or pauses. The arrow keys move 15 minutes, or a day in the 90-day view. Escape closes a panel.</p>
      <p>
        <a className="link" href={import.meta.env.BASE_URL + "geo/SOURCES.md"} target="_blank" rel="noreferrer">
          Sources and licences
        </a>
      </p>
    </Sheet>
  )
}
