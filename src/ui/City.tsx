import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Columns2, Earth, PenLine, UserRound } from 'lucide-react'
import type { Life } from '../model/life'
import { opportunityById } from './catalog'
import { useClock, usePlayback } from './clock'
import { Brand, Sheet } from './Common'
import { cityOfLife, defaultHome, lifeLabel, lifeOf, useMetro, type LifeSpec } from './engine'
import { useFlight } from './flight'
import { clock, dateLabel, usd } from './format'
import { PanelHost, Rail } from './Inspector'
import { ProfileBuilder } from './Persona'
import { OpportunityEditor } from './Opportunity'
import { cities, isCustom, opportunities, pay } from './catalog'
import { newLifeSpec } from './life-spec'
import { Tape } from './Playback'
import { actions, useSession } from './state'
import { Stage } from './World'
import { locate } from '../model/life'

/** One life in its city: the world as the hero, instruments docked around it. */
export function CityScreen({ onEarth, onParallel }: { onEarth: () => void; onParallel: () => void }) {
  const spec = useSession((s) => s.lives.find((l) => l.id === s.active) ?? null)
  const panel = useSession((s) => s.panel)
  const city = spec ? cityOfLife(spec) : null
  const { metro, error } = useMetro(city)
  const [persona, setPersona] = useState(false)
  const [offer, setOffer] = useState(false)
  const [places, setPlaces] = useState(false)
  const base = useSession((s) => s.personaBase)
  // a life restored from a link gets its home once the city is loaded
  useEffect(() => {
    if (metro && spec && (!spec.home || !metro.byId.has(spec.home)))
      actions.update(spec.id, (l) => ({ ...l, home: defaultHome(metro, l.persona, l.mobility, opportunityById(l.opportunity)) }))
  }, [metro, spec])
  const life: Life | null = metro && spec && spec.home && metro.byId.has(spec.home) ? lifeOf(spec, metro) : null
  const playing = useMemo(() => (life ? [life] : []), [life])
  usePlayback(playing, life?.days.length ?? 90)
  const leaving = useFlight((f) => f.direction === 'up')
  if (!spec) return null
  const label = lifeLabel(spec, metro)
  const opp = opportunityById(spec.opportunity)
  return (
    <main className={'deck' + (panel ? ' with-panel panel-' + panel : '') + (leaving ? ' leaving' : '')}>
      <header className="strip">
        <Brand onClick={onEarth} label="Back to Earth" />
        <div className="identity">
          <button className="place" onClick={() => setPlaces(true)} aria-label={'Change opportunity. Now: ' + label.city} title="Change opportunity">
            <span className="identity-city">{label.city}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {/* the role and its mark, shown on hover or focus of the place; always in the accessible tree */}
          <span className="identity-role">
            {label.role}, {label.employer}
            <small> · {isCustom(spec.opportunity) ? 'your own offer' : 'fictional'}</small>
          </span>
        </div>
        {life && <Readout life={life} />}
        <div className="strip-actions">
          {isCustom(spec.opportunity) && opp && (
            <button className="icon" onClick={() => setOffer(true)} aria-label="Edit your opportunity" title="Edit your opportunity">
              <PenLine size={20} aria-hidden="true" />
            </button>
          )}
          <button className="icon" onClick={() => setPersona(true)} aria-label={'Who you are: ' + spec.persona.label} title={'Who you are: ' + spec.persona.label}>
            <UserRound size={20} aria-hidden="true" />
          </button>
          <button className="icon" onClick={onParallel} aria-label="Parallel lives" title="Parallel lives">
            <Columns2 size={20} aria-hidden="true" />
          </button>
          <button className="icon" onClick={onEarth} aria-label="Back to Earth" title="Back to Earth">
            <Earth size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <Rail panel={panel} />
      <section className="stage" aria-label="City">
        {metro && life ? (
          <>
            <Stage items={[{ id: spec.id, metro, life }]} />
            <Hud life={life} city={label.city} />
          </>
        ) : (
          <div className="world">
            <div className="building" role="status">
              {error ? (
                <>
                  {error}.{' '}
                  <button className="link" onClick={() => location.reload()}>
                    Retry
                  </button>
                </>
              ) : (
                'Loading ' + (label.city || 'the city') + ': streets, terrain and homes…'
              )}
            </div>
          </div>
        )}
      </section>
      <footer className="tape-dock">{life && <Tape lives={[life]} />}</footer>
      {panel && metro && life && <PanelHost panel={panel} spec={spec} metro={metro} life={life} />}
      {persona && (
        <Sheet title="Who you are" close={() => setPersona(false)} wide>
          <ProfileBuilder
            persona={spec.persona}
            base={base}
            onChange={(p, b) => updatePersona(spec, p, b)}
            spec={spec}
            metro={metro}
            previewTitle={'This life, simulated with the profile as it was when you opened this, and as it is now.'}
          />
        </Sheet>
      )}
      {places && <ChooseOpportunity close={() => setPlaces(false)} current={spec} />}
      {offer && opp && (
        <Sheet title="Edit your opportunity" close={() => setOffer(false)} wide>
          <OpportunityEditor
            value={opp}
            persona={spec.persona}
            onCancel={() => setOffer(false)}
            onSave={(o) => {
              actions.saveCustom(o)
              setOffer(false)
              if (o.city !== cityOfLife(spec)) actions.update(spec.id, (l) => ({ ...l, home: null }))
            }}
          />
        </Sheet>
      )}
    </main>
  )
}
function updatePersona(spec: LifeSpec, p: LifeSpec['persona'], base?: string) {
  actions.persona(p, base)
  actions.update(spec.id, (l) => ({ ...l, persona: p }))
}

/** Film-subtitle caption over the world: where, when, what the person is doing. */
function Hud({ life, city }: { life: Life; city: string }) {
  const day = useClock((c) => Math.min(c.day, life.days.length - 1))
  const minute = useClock((c) => c.minute)
  const span = useClock((c) => c.span)
  const d = life.days[day]
  const at = locate(d, minute)
  return (
    <div className="hud" aria-live="off">
      <p className="sr-only">
        {city}, day {day + 1}, {dateLabel(d.date, d.weekday)}
      </p>
      <p className="hud-time">{span === 'season' ? 'Day ' + (day + 1) : clock(minute)}</p>
      <p className="hud-what">{span === 'season' ? (d.events.length ? d.events.join(' · ') : usd(d.balance) + ' at midnight') : at.action}</p>
    </div>
  )
}
/** The season's bottom line as a live status: announced when an action re-simulates the season. On screen it
 * lives where it belongs, as the hero of Money. */
function Readout({ life }: { life: Life }) {
  const R = life.risk
  return (
    <p className="readout-chip sr-only" role="status" aria-live="polite">
      Season: {usd(life.ledger.closing)} on day {life.days.length}, lowest {usd(R.lowest)}, bad-day commute {life.metrics.commute.p90} min.
    </p>
  )
}

/** Change the opportunity this city screen is about: your lives first, then every offer by city. */
function ChooseOpportunity({ close, current }: { close: () => void; current: LifeSpec }) {
  const lives = useSession((s) => s.lives)
  const customs = useSession((s) => s.customs)
  const persona = useSession((s) => s.persona)
  const pick = (oppId: string) => {
    const existing = lives.find((l) => l.opportunity === oppId)
    if (existing) actions.activate(existing.id)
    else {
      const o = opportunityById(oppId)
      if (o) {
        const { id: _id, ...rest } = newLifeSpec('', persona, o)
        actions.add(rest)
      }
    }
    close()
  }
  return (
    <Sheet title="Choose an opportunity" close={close}>
      <ul className="choices">
        {cities.map((c) => (
          <li key={c.id}>
            <h3>{c.name}</h3>
            <ul>
              {[...customs, ...opportunities]
                .filter((o) => o.city === c.id)
                .map((o) => (
                  <li key={o.id}>
                    <button className={'choice' + (o.id === current.opportunity ? ' on' : '')} aria-pressed={o.id === current.opportunity} onClick={() => pick(o.id)}>
                      <span>
                        {o.title}
                        <small>
                          {o.employer} · {isCustom(o.id) ? 'yours' : 'fictional'}
                        </small>
                      </span>
                      <span className="num">{pay(o)}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
