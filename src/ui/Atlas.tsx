import { ArrowRight, ArrowUpRight, CirclePlay, Columns2, Plus, RotateCcw } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { WebGLRenderer } from 'three'
import { Orbit } from '../world/orbit'
import type { Opportunity } from '../model/people'
import { cities, isCustom, opportunities, pay, term, type CityEntry } from './catalog'
import { Brand, Sheet } from './Common'
import { useFlight } from './flight'
import { personaLine } from './persona-line'
import { draftOpportunity } from './draft'
import { actions, useSession } from './state'
import { cityOfLife, lifeLabel } from './life-spec'
import { peekMetro } from './metro-cache'
import { placeLabels } from './labels'

// the builders run the engine for their previews, so they load when opened
const LandingBuilder = lazy(() => import('./Builders').then((m) => ({ default: m.LandingBuilder })))
const OpportunityEditor = lazy(() => import('./Opportunity').then((m) => ({ default: m.OpportunityEditor })))

/** The Orbit instance, shared with the descent and ascent choreography. */
export const globe: { orbit: Orbit | null; pins: number } = { orbit: null, pins: 0 }

/** Pin markup shared by the globe and its flat fallback: a marker on the city, a name the placer moves clear of
 * other markers and names, and a leader when the name had to move away. */
function PinBody({ city, yours }: { city: CityEntry; yours: boolean }) {
  return (
    <>
      <i data-mark aria-hidden="true" />
      <b className="leader" data-leader hidden aria-hidden="true" />
      <span className="pin-name" data-tag>
        {city.name}
        {yours && <small> · yours</small>}
      </span>
    </>
  )
}

/** Persistent Earth layer. It is only drawn while visible: hidden, its root has no size and Orbit skips frames. */
export function Globe({
  mounted,
  visible,
  hover,
  selected,
  onPin,
  onSkip,
}: {
  mounted: boolean
  visible: boolean
  hover: string | null
  selected: string
  onPin: (city: string) => void
  onSkip: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const [fallback, setFallback] = useState(false)
  const over = useFlight((f) => f.globeOver)
  const flying = useFlight((f) => f.direction)
  const flyingTo = useFlight((f) => f.city)
  const progress = useFlight((f) => f.progress)
  const cityReady = useFlight((f) => f.cityReady)
  const customs = useSession((s) => s.customs)
  useEffect(() => {
    if (!mounted) return
    const host = root.current!
    let r: WebGLRenderer
    try {
      const canvas = host.querySelector('canvas')!
      const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })
      if (!context) throw Error('WebGL 2 unavailable')
      r = new WebGLRenderer({ canvas, context, antialias: true, alpha: true })
    } catch {
      setFallback(true)
      return
    }
    const orbit = new Orbit(
      r,
      host,
      Array.from(host.querySelectorAll<HTMLElement>(':scope > .pin')),
      cities.map((c) => ({ id: c.id, center: c.center })),
    )
    globe.orbit = orbit
    globe.pins = orbit.coords.length
    // registered after the orbit's own frame loop, so names are placed after the pins are projected
    const placer = placeLabels(host, {
      anchors: () => Array.from(host.querySelectorAll<HTMLElement>(':scope > .pin')),
      keepOut: () => Array.from(document.querySelectorAll<HTMLElement>('.landing .intro, .landing-top, .landing-foot')),
    })
    return () => {
      placer.stop()
      orbit.destroy()
      r.dispose()
      globe.orbit = null
    }
  }, [mounted])
  const state = !visible && !flying ? 'hidden' : flying && !over ? 'under' : 'over'
  const target = cities.find((c) => c.id === flyingTo)
  return (
    <div
      className={'globe-layer' + (fallback ? ' flat' : '')}
      data-state={state}
      ref={root}
      aria-hidden={state === 'hidden'}
      onPointerDown={() => flying && onSkip()}
    >
      {mounted && <canvas aria-label="Earth. Drag to turn, scroll to zoom, double-click to recentre." />}
      {cities.map((c, i) => (
        <button
          key={c.id}
          className={'pin' + (selected === c.id ? ' on' : '') + (hover === c.id ? ' hot' : '')}
          data-priority={selected === c.id ? 3 : hover === c.id ? 2 : 1}
          tabIndex={-1}
          aria-label={'Show opportunities in ' + c.name}
          onClick={() => onPin(c.id)}
          style={fallback ? { display: 'none' } : undefined}
          data-index={i}
        >
          <PinBody city={c} yours={customs.some((o) => o.city === c.id)} />
        </button>
      ))}
      {fallback && <FlatGlobe hover={hover} selected={selected} onPin={onPin} />}
      {flying === 'down' && target && (
        <div className={'arrival' + (progress >= 1 && !cityReady ? ' waiting' : '')} role="status">
          <small>{progress < 1 ? 'Descending to' : cityReady ? 'Arriving in' : 'Building the streets and buildings of'}</small>
          <em>{target.name}</em>
          {/* while the city builds, the bar sweeps on the compositor, so it keeps moving even when the page is busy */}
          <span className="arrival-bar">
            <i style={progress >= 1 && !cityReady ? undefined : { width: Math.round(progress * 100) + '%' }} />
          </span>
          <button className="skip" onClick={onSkip} aria-label="Skip the descent">
            Skip<span className="key-hint"> (Esc)</span>
          </button>
        </div>
      )}
    </div>
  )
}

/** Without WebGL: the cities on a plain longitude/latitude plate, with the same pins and the same placement. */
function FlatGlobe({ hover, selected, onPin }: { hover: string | null; selected: string; onPin: (city: string) => void }) {
  const plate = useRef<HTMLDivElement>(null)
  const customs = useSession((s) => s.customs)
  const [box, setBox] = useState<[number, number]>([0, 0])
  useEffect(() => {
    const el = plate.current!
    const ro = new ResizeObserver(() => setBox([el.clientWidth, el.clientHeight]))
    ro.observe(el)
    const placer = placeLabels(el, { anchors: () => Array.from(el.querySelectorAll<HTMLElement>('.pin')) })
    return () => {
      ro.disconnect()
      placer.stop()
    }
  }, [])
  const x = (lon: number) => ((lon + 128) / 62) * box[0],
    y = (lat: number) => ((50 - lat) / 26) * box[1]
  return (
    <div className="flat-globe" ref={plate} role="group" aria-label="Map of the cities">
      {cities.map((c) => (
        <button
          key={c.id}
          className={'pin flat-city' + (selected === c.id ? ' on' : '') + (hover === c.id ? ' hot' : '')}
          data-priority={selected === c.id ? 3 : 1}
          style={{ transform: `translate3d(${x(c.center[0]).toFixed(1)}px, ${y(c.center[1]).toFixed(1)}px, 0)` }}
          onClick={() => onPin(c.id)}
          aria-label={'Show opportunities in ' + c.name}
          tabIndex={-1}
        >
          <PinBody city={c} yours={customs.some((o) => o.city === c.id)} />
        </button>
      ))}
    </div>
  )
}

export function Landing({
  onExplore,
  onParallel,
  setHover,
  picked,
  setPicked,
  onAbout,
  rising,
}: {
  onExplore: (opportunity: string) => void
  onParallel: () => void
  setHover: (c: string | null) => void
  picked: string
  setPicked: (c: string) => void
  onAbout: () => void
  rising?: boolean
}) {
  const persona = useSession((s) => s.persona)
  const base = useSession((s) => s.personaBase)
  const customs = useSession((s) => s.customs)
  const lives = useSession((s) => s.lives)
  const active = useSession((s) => s.lives.find((l) => l.id === s.active) ?? null)
  const leaving = useFlight((f) => f.direction === 'down')
  const [editing, setEditing] = useState(false)
  const [offer, setOffer] = useState<Opportunity | null>(null)
  const [confirm, setConfirm] = useState(false)
  const city = cities.find((c) => c.id === picked) ?? cities[0]
  const resume = active ? lifeLabel(active, peekMetro(cityOfLife(active))) : null
  return (
    <main className={'landing' + (leaving ? ' leaving' : '') + (rising ? ' rising' : '')}>
      <header className="landing-top">
        <Brand />
        <nav className="landing-nav" aria-label="Session">
          {import.meta.env.VITE_PUBLIC_DEMO === '1' && (
            <a className="ghost launch-film" href="./film/" aria-label="Watch film" title="Watch film">
              <CirclePlay size={16} aria-hidden="true" /> <span>Watch film</span>
            </a>
          )}
          {lives.length >= 2 && (
            <button className="ghost" onClick={onParallel}>
              <Columns2 size={16} aria-hidden="true" /> Parallel lives
            </button>
          )}
        </nav>
      </header>
      {/* phone: the landing scrolls by touch over the globe; a tap in this window picks the nearest city */}
      <div className="globe-window" aria-hidden="true" onClick={(e) => pickAt(e.clientX, e.clientY, setPicked)} />
      <section className="intro" aria-labelledby="promise">
        <h1 id="promise">
          Explore the life <em>behind</em> every opportunity.
        </h1>
        <p className="lede">Choose a city; live its first ninety days.</p>
        <div className="choose">
          <div
            className="city-tabs"
            role="tablist"
            aria-label="Cities"
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
              e.preventDefault()
              const i = cities.findIndex((c) => c.id === city.id)
              const n = cities.length
              const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n
              setPicked(cities[next].id)
              ;(e.currentTarget.children[next] as HTMLElement).focus()
            }}
          >
            {cities.map((c) => (
              <button
                key={c.id}
                role="tab"
                id={'tab-' + c.id}
                aria-selected={c.id === city.id}
                aria-controls="city-panel"
                tabIndex={c.id === city.id ? 0 : -1}
                onClick={() => setPicked(c.id)}
                onMouseEnter={() => setHover(c.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(c.id)}
                onBlur={() => setHover(null)}
              >
                {c.name}
                {customs.some((o) => o.city === c.id) && <i className="yours-dot" aria-label="has your opportunity" />}
              </button>
            ))}
          </div>
          <CityOffers city={city} customs={customs} onExplore={onExplore} onEdit={setOffer} />
          <button className="link define" onClick={() => setOffer(draftOpportunity(city.id))} aria-label={'Define your own opportunity in ' + city.name}>
            <Plus size={16} aria-hidden="true" /> Your own offer
          </button>
        </div>
        <div className="who">
          <p className="who-line" title={personaLine(persona)}>
            <span className="sr-only">You are simulated as </span>
            <strong>{persona.label}</strong>
            <span className="sr-only">. {personaLine(persona)}</span>
          </p>
          <button className="link" onClick={() => setEditing(true)} aria-label="Edit: build your profile">
            Edit
          </button>
        </div>
        {resume && active && (
          <button className="resume" onClick={() => actions.go('city')}>
            <span>
              <small>Continue</small>
              {resume.city} · {resume.role}
              {resume.home ? ' · ' + resume.home : ''}
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </section>
      <footer className="landing-foot">
        <p className="foot-line">
          <span className="mark" title="Offers, employers and homes are illustrative; streets, buildings and terrain are real">
            Illustrative
          </span>{' '}
          <button className="link" onClick={onAbout}>
            About the data
          </button>{' '}
          {confirm ? (
            <span className="confirm" role="group" aria-label="Start over">
              Clear your profile, opportunities and lives?{' '}
              <button
                className="link"
                onClick={() => {
                  actions.startOver()
                  setConfirm(false)
                }}
              >
                Clear
              </button>{' '}
              <button className="link" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button className="link" onClick={() => setConfirm(true)}>
              Start over
            </button>
          )}
        </p>
        <button className="icon recentre" onClick={() => globe.orbit?.reset()} aria-label="Recentre the globe" title="Recentre the globe">
          <RotateCcw size={20} aria-hidden="true" />
        </button>
      </footer>
      {editing && (
        <Sheet title="Who you are" close={() => setEditing(false)} wide>
          <Suspense fallback={<p className="muted">Loading the profile builder…</p>}>
            <LandingBuilder city={city.id} customs={customs} persona={persona} base={base} />
          </Suspense>
        </Sheet>
      )}
      {offer && (
        <Sheet title={customs.some((c) => c.id === offer.id) ? 'Edit your opportunity' : 'Your own opportunity'} close={() => setOffer(null)} wide>
          <Suspense fallback={<p className="muted">Loading the editor…</p>}>
            <OpportunityEditor
              value={offer}
              persona={persona}
              onCancel={() => setOffer(null)}
              onDelete={customs.some((c) => c.id === offer.id) ? () => (actions.removeCustom(offer.id), setOffer(null)) : undefined}
              onSave={(o, explore) => {
                actions.saveCustom(o)
                setOffer(null)
                setPicked(o.city)
                if (explore) onExplore(o.id)
              }}
            />
          </Suspense>
        </Sheet>
      )}
    </main>
  )
}

/** The city whose pin (marker or name) is under or nearest a point, within one target. */
function pickAt(x: number, y: number, pick: (c: string) => void) {
  let best: [number, string] | null = null
  document.querySelectorAll<HTMLElement>('.globe-layer > .pin').forEach((pin, i) => {
    if (pin.style.visibility === 'hidden') return
    const boxes = [pin.querySelector('[data-mark]'), pin.querySelector('[data-tag]')].map((e) => e?.getBoundingClientRect())
    for (const b of boxes) {
      if (!b) continue
      const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom))
      if (d < 24 && (!best || d < best[0])) best = [d, cities[i].id]
    }
  })
  if (best) pick((best as [number, string])[1])
}

function CityOffers({ city, customs, onExplore, onEdit }: { city: CityEntry; customs: Opportunity[]; onExplore: (o: string) => void; onEdit: (o: Opportunity) => void }) {
  const mine = customs.filter((o) => o.city === city.id)
  const list = [...mine, ...opportunities.filter((o) => o.city === city.id)]
  return (
    <div className="city-offers" data-city={city.id} role="tabpanel" id="city-panel" aria-labelledby={'tab-' + city.id}>
      <ul>
        {list.map((o) => (
          <li key={o.id} className={isCustom(o.id) ? 'mine' : undefined}>
            <button className="opp" onClick={() => onExplore(o.id)} aria-label={`Explore ${o.title} at ${o.employer}, ${city.name}`}>
              <span className="opp-title">
                {o.title}
                <small>
                  {o.employer}
                  {isCustom(o.id) ? ' · yours' : ''}
                </small>
              </span>
              <span className="opp-pay" title={term(o)}>
                {pay(o)}
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
            {isCustom(o.id) && (
              <button className="link edit-opp" onClick={() => onEdit(o)} aria-label={'Edit ' + o.title}>
                Edit
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
