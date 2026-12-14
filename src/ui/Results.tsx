import { useEffect, useState } from 'react'
import { ArrowLeft, Earth, Plus, X } from 'lucide-react'
import type { Life } from '../model/life'
import { locate } from '../model/life'
import type { Metro } from '../model/metro'
import { allMeans, meansNames, type Means } from '../model/route'
import { allOpportunities, isCustom, opportunityById, cityById } from './catalog'
import { useClock, usePlayback } from './clock'
import { Brand, Select } from './Common'
import { cityOfLife, defaultHome, lifeLabel, lifeOf, newLife, peekMetro, useMetros, type LifeSpec } from './engine'
import { clock, duration, usd } from './format'
import { Tape } from './Playback'
import { actions, useSession } from './state'
import { Stage, type StageItem } from './World'
import { lifeClass } from './tokens'

const letters = ['A', 'B', 'C', 'D']

/** Two to four futures on one clock: each a live 3D view, then what differs and what it costs. */
export function ParallelScreen({ onEarth, onOpen }: { onEarth: () => void; onOpen: (id: string) => void }) {
  const ids = useSession((s) => s.parallel)
  const all = useSession((s) => s.lives)
  const specs = ids.map((id) => all.find((l) => l.id === id)).filter((l): l is LifeSpec => !!l)
  const metros = useMetros(specs.map(cityOfLife))
  useEffect(() => {
    specs.forEach((s, i) => {
      const m = metros[i]
      if (m && (!s.home || !m.byId.has(s.home))) actions.update(s.id, (l) => ({ ...l, home: defaultHome(m, l.persona, l.mobility, opportunityById(l.opportunity)) }))
    })
  }, [specs, metros])
  const ready = specs.every((s, i) => metros[i] && s.home && metros[i]!.byId.has(s.home))
  const lives: Life[] = ready ? specs.map((s, i) => lifeOf(s, metros[i]!)) : []
  usePlayback(lives, lives[0]?.days.length ?? 90)
  const items: StageItem[] = ready
    ? specs.map((s, i) => ({ id: s.id, metro: metros[i]!, life: lives[i], title: <ViewTitle letter={letters[i]} spec={s} metro={metros[i]!} life={lives[i]} /> }))
    : []
  const names = specs.map((s, i) => letters[i] + ' · ' + lifeLabel(s, metros[i]).city)
  return (
    <main className="deck parallel">
      <header className="strip">
        <Brand onClick={onEarth} label="Back to Earth" />
        <div className="identity">
          <span className="identity-city">Parallel lives</span>
          <span className="identity-role">on one clock, each city at its own local time</span>
        </div>
        <div className="strip-actions">
          {specs[0] && (
            <button className="icon" onClick={() => onOpen(specs[0].id)} aria-label="Back to the city" title="Back to the city">
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          )}
          <button className="icon" onClick={onEarth} aria-label="Back to Earth" title="Back to Earth">
            <Earth size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <section className="stage" aria-label="Parallel views">
        {ready && items.length >= 2 ? (
          <Stage items={items} onSelect={onOpen} />
        ) : (
          <div className="world">
            <div className={'building' + (specs.length < 2 ? ' empty' : '')} role="status">
              {specs.length === 0 ? 'Add two lives to compare.' : specs.length < 2 ? 'Add a second life to compare.' : 'Loading ' + specs.length + ' cities…'}
            </div>
          </div>
        )}
      </section>
      <footer className="tape-dock">{ready && lives.length > 0 && <Tape lives={lives} names={names} />}</footer>
      <section className="comparison" aria-labelledby="cmp-title">
        <div className="comparison-head">
          <h2 id="cmp-title">What differs, and what it costs</h2>
        </div>
        {ready && <Table specs={specs} lives={lives} metros={metros as Metro[]} onOpen={onOpen} />}
        <div className="comparison-add">
          <h3>Add another future</h3>
          <AddLife specs={specs} />
        </div>
      </section>
    </main>
  )
}

function ViewTitle({ letter, spec, metro, life }: { letter: string; spec: LifeSpec; metro: Metro; life: Life }) {
  const day = useClock((c) => Math.min(c.day, life.days.length - 1))
  const minute = useClock((c) => c.minute)
  const label = lifeLabel(spec, metro)
  const at = locate(life.days[day], minute)
  return (
    <span className="vt">
      <span className="life-key">{letter}</span>
      <span>
        <strong>{label.city}</strong>
        <small>{at.action}</small>
      </span>
    </span>
  )
}

/** What a life gains or loses against A, in one line of figures: the two long sentences, as differences. */
function Delta({ a, b }: { a: Life; b: Life }) {
  const dm = b.ledger.closing - a.ledger.closing
  const dp = b.metrics.commute.p90 - a.metrics.commute.p90
  return (
    <span className="delta">
      <span className={dm < 0 ? 'bad' : 'good'}>{usd(dm, { sign: true })}</span> by day {b.days.length}, {dp >= 0 ? '+' : '−'}
      {Math.abs(dp)} min on a bad day
    </span>
  )
}

function Table({ specs, lives, metros, onOpen }: { specs: LifeSpec[]; lives: Life[]; metros: Metro[]; onOpen: (id: string) => void }) {
  const [all, setAll] = useState(false)
  type Row = [string, (l: Life, i: number) => number | string, ('max' | 'min')?, ((v: number) => string)?]
  // the rows that decide, first; the rest behind one disclosure so the comparison fits above the fold
  const main: Row[] = [
    ['Cash on day 90', (l) => l.ledger.closing, 'max', usd],
    ['Lowest point', (l) => l.risk.lowest, 'max', usd],
    ['Days below zero', (l) => l.risk.daysBelowZero, 'min', String],
    ['Rent', (_l, i) => metros[i].byId.get(specs[i].home!)?.rent ?? 0, 'min', usd],
    ['Bad-day commute', (l) => l.metrics.commute.p90, 'min', (v) => v + ' min'],
    ['Free time a day', (l) => Math.round(l.metrics.wellbeing.freeMinutes), 'max', duration],
  ]
  const more: Row[] = [
    ['Travel', (_l, i) => meansNames[specs[i].mobility.means] + ' at ' + clock(specs[i].mobility.depart)],
    ['Taxes withheld', (l) => l.metrics.taxes.withheld, 'min', usd],
    ['Commute, mean', (l) => Math.round(l.metrics.commute.mean), 'min', (v) => v + ' min'],
    ['Late arrivals', (l) => l.metrics.commute.late, 'min', String],
    ['Wellbeing index (0 to 1)', (l) => Math.round(l.metrics.wellbeing.index * 100) / 100, 'max', (v) => v.toFixed(2)],
  ]
  const rows = all ? [...main, ...more] : main
  return (
    <>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Parallel lives compared">
        <table className="data versus">
          <thead>
            <tr>
              <th>
                <span className="sr-only">Measure</span>
              </th>
              {specs.map((s, i) => {
                const o = opportunityById(s.opportunity)
                return (
                  <th key={s.id} scope="col" className={lifeClass(i)}>
                    <span className="col-head">
                      <span className="life-key" aria-hidden="true">
                        {letters[i]}
                      </span>
                      <span>
                        {cityById(cityOfLife(s))?.name}
                        <small title={(o?.title ?? '') + ', ' + (o?.employer ?? '') + ' (fictional) · ' + (metros[i].byId.get(s.home!)?.name ?? '')}>
                          {i === 0 ? 'the reference' : <Delta a={lives[0]} b={lives[i]} />}
                        </small>
                      </span>
                      <span className="col-actions">
                        <button className="link" onClick={() => onOpen(s.id)}>
                          Open
                        </button>
                        {specs.length > 2 && (
                          <button className="icon" aria-label={'Remove life ' + letters[i]} onClick={() => actions.setParallel(specs.filter((x) => x.id !== s.id).map((x) => x.id))}>
                            <X size={16} />
                          </button>
                        )}
                      </span>
                    </span>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, get, better, fmt]) => {
              const vals = lives.map(get)
              const nums = vals.filter((v): v is number => typeof v === 'number')
              const best = better && nums.length === vals.length && new Set(nums).size > 1 ? (better === 'max' ? Math.max(...nums) : Math.min(...nums)) : null
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {vals.map((v, i) => (
                    <td key={i} className={(typeof v === 'number' ? 'num' : '') + (v === best ? ' best' : '') + (typeof v === 'number' && v < 0 && fmt === usd ? ' bad' : '')}>
                      {typeof v === 'number' && fmt ? fmt(v) : v}
                      {v === best && <span className="sr-only"> (best)</span>}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button className="link versus-more" onClick={() => setAll(!all)} aria-expanded={all}>
        {all ? 'Fewer rows' : 'More rows'}
      </button>
    </>
  )
}

/** Add a future: another opportunity (any city), or the same one with another home or means. */
function AddLife({ specs }: { specs: LifeSpec[] }) {
  const persona = useSession((s) => s.persona)
  const [opp, setOpp] = useState(specs[0]?.opportunity ?? allOpportunities()[0].id)
  const [means, setMeans] = useState<Means | 'same'>('same')
  const [home, setHome] = useState<'best' | 'second'>('best')
  if (specs.length >= 4) return <p className="muted">Four lives is the most one clock shows.</p>
  const add = () => {
    const o = opportunityById(opp)!
    const metro = peekMetro(o.city)
    const base = newLife('', specs[0]?.persona ?? persona, o, metro)
    if (means !== 'same') base.mobility = { ...base.mobility, means }
    if (metro && home === 'second') {
      const taken = new Set(specs.map((s) => s.home))
      const alt = metro.listings
        .filter((l) => !taken.has(l.id) && l.kind === metro.byId.get(base.home ?? '')?.kind)
        .sort((a, b) => a.rent - b.rent)[0]
      if (alt) base.home = alt.id
    } else if (metro && base.home) base.home = defaultHome(metro, base.persona, base.mobility, o)
    const { id: _id, ...rest } = base
    const id = actions.add(rest, false)
    actions.setParallel([...specs.map((s) => s.id), id])
  }
  return (
    <div className="add-life">
      <Select
        label="Opportunity"
        value={opp}
        options={allOpportunities().map((o) => ({ value: o.id, label: (cityById(o.city)?.name ?? o.city) + ' · ' + o.title + (isCustom(o.id) ? ' (yours)' : '') }))}
        onChange={setOpp}
      />
      <Select
        label="Travel"
        value={means}
        options={[{ value: 'same' as const, label: 'Default for the person' }, ...allMeans.map((m) => ({ value: m, label: meansNames[m] }))]}
        onChange={setMeans}
      />
      <Select
        label="Home"
        value={home}
        options={[
          { value: 'best' as const, label: 'Top-ranked home' },
          { value: 'second' as const, label: 'Cheapest home of the same kind' },
        ]}
        onChange={setHome}
      />
      <button className="primary" onClick={add}>
        <Plus size={16} aria-hidden="true" /> Add life {letters[specs.length]}
      </button>
    </div>
  )
}
