import { useEffect, useMemo, useState } from 'react'
import { Check as CheckIcon } from 'lucide-react'
import type { Metro } from '../../model/metro'
import { search, unitKinds, unitNames, type Listing, type Match } from '../../model/housing'
import { allMeans, meansNames, type Means } from '../../model/route'
import { Check, How, Notice, Range, Segmented, Select } from '../Common'
import { Facts } from '../charts'
import { homeQuery, lifeOf, workOf, type HomeFilters, type LifeSpec } from '../engine'
import { sceneExtras } from '../scene-input'
import { actions } from '../state'
import { cap, duration, homeDetail, homeTitle, usd } from '../format'

const partNames = { rent: 'Rent', commute: 'Commute', space: 'Space', green: 'Green', transit: 'Transit' } as const
const kindShort: Record<Listing['kind'], string> = { room: 'Room', studio: 'Studio', one: '1 bed', two: '2 bed', three: '3 bed', house: 'House' }

export function HomePanel({ spec, metro }: { spec: LifeSpec; metro: Metro }) {
  const rents = metro.listings.map((l) => l.rent)
  const ceiling = Math.ceil(Math.max(...rents) / 10000) * 10000
  const [f, setF] = useState<HomeFilters>(() => ({
    maxRent: null,
    kinds: [],
    minBedrooms: 0,
    privateOnly: false,
    furnished: false,
    parking: false,
    maxLease: null,
    limit: 35,
    means: spec.mobility.means === 'ride' ? 'car' : spec.mobility.means,
  }))
  const [focus, setFocus] = useState<string | null>(null)
  const active = [f.maxRent !== null, f.kinds.length > 0, f.minBedrooms > 0, f.privateOnly, f.furnished, f.parking].filter(Boolean).length
  const result = useMemo(() => search(metro.listings, metro.router, homeQuery(metro, spec, f)), [metro, spec, f])
  const mine = useMemo(() => {
    const all = search(metro.listings, metro.router, { ...homeQuery(metro, spec, f), limit: metro.listings.length })
    return all.matches.find((m) => m.listing.id === spec.home) ?? null
  }, [metro, spec, f])
  const own = metro.byId.get(spec.home ?? '')
  const field = useMemo(
    () => metro.router.field(workOf(metro, spec).node, f.means, { toward: true, at: spec.mobility.depart }),
    [metro, spec, f.means],
  )
  const current = spec.home
  const focused = result.matches.find((m) => m.listing.id === focus) ?? null
  // overlays: the commute-time field to work and the ranked candidates
  useEffect(() => {
    const matches = result.matches
    const sel = matches.findIndex((m) => m.listing.id === (focus ?? current))
    sceneExtras.set(spec.id, {
      overlays: [
        ...(f.limit ? [{ kind: 'reach' as const, id: 'commute-' + f.means, points: metro.router.nodes, minutes: Array.from(field), limit: f.limit }] : []),
        { kind: 'pins' as const, id: 'homes', points: matches.map((m) => m.listing.point), selected: sel >= 0 ? sel : undefined, scores: matches.map((m) => m.score) },
      ],
    })
  }, [result, field, focus, current, f.limit, f.means, metro, spec.id])
  useEffect(() => () => sceneExtras.set(spec.id, null), [spec.id])
  const set = (change: Partial<HomeFilters>) => setF((x) => ({ ...x, ...change }))
  const base = lifeOf(spec, metro)
  const rejected = Object.entries(result.rejected).sort((a, b) => b[1] - a[1])
  return (
    <div className="panel-body">
      <p className="hero">
        <span className="figure home-count">{result.passed}</span>
        <span>
          homes {f.limit ? 'within ' + f.limit + ' min of work' : 'at any distance'} <span className="mark">synthetic</span>
        </span>
      </p>
      <div className="home-commute">
        <Range
          label="Commute to work"
          value={f.limit ?? 95}
          min={10}
          max={95}
          step={5}
          format={(v) => (v >= 95 ? 'No limit' : 'Within ' + v + ' min')}
          onChange={(v) => set({ limit: v >= 95 ? null : v })}
        />
      </div>
      {own && (
        <p className="your-home">
          <span>
            You live at <strong>{homeTitle(own.name)}</strong>
          </span>
          <span className="muted num">{mine ? '#' + mine.rank : 'filtered out'}</span>
        </p>
      )}
      {result.matches.length === 0 && <p className="empty">No home passes. Allow a longer commute or a higher rent.</p>}
      <ol className="homes">
        {result.matches.map((m) => (
          <HomeRow
            key={m.listing.id}
            m={m}
            current={m.listing.id === current}
            open={m.listing.id === focus}
            onFocus={() => setFocus(m.listing.id === focus ? null : m.listing.id)}
            after={focused && focused.listing.id === m.listing.id && focused.listing.id !== current ? <ChoosePreview m={focused} spec={spec} metro={metro} base={base.ledger.closing} /> : null}
          />
        ))}
      </ol>
      <How title="Filters">
        <Select
          label="Travel by"
          value={f.means}
          options={allMeans.filter((m) => m !== 'ride').map((m) => ({ value: m, label: meansNames[m] }))}
          onChange={(v: Means) => set({ means: v })}
        />
        <Range
          label="Rent up to"
          value={f.maxRent ?? ceiling}
          min={50000}
          max={ceiling}
          step={5000}
          format={(v) => (v >= ceiling ? 'Any rent' : usd(v) + ' a month')}
          onChange={(v) => set({ maxRent: v >= ceiling ? null : v })}
        />
        <div className="kinds" role="group" aria-label="Kinds of home">
          <span className="field-label">Kind</span>
          <div className="chip-row">
            {unitKinds.map((k) => (
              <button
                key={k}
                className="chip"
                aria-pressed={f.kinds.includes(k)}
                onClick={() => set({ kinds: f.kinds.includes(k) ? f.kinds.filter((x) => x !== k) : [...f.kinds, k] })}
                title={unitNames[k]}
              >
                {kindShort[k]}
              </button>
            ))}
          </div>
        </div>
        <Segmented
          label="Bedrooms"
          value={f.minBedrooms}
          options={[
            { value: 0, label: 'Any' },
            { value: 1, label: '1+' },
            { value: 2, label: '2+' },
            { value: 3, label: '3+' },
          ]}
          onChange={(v) => set({ minBedrooms: v })}
        />
        <div className="check-row">
          <Check label="No housemates" checked={f.privateOnly} onChange={(v) => set({ privateOnly: v })} />
          <Check label="Furnished" checked={f.furnished} onChange={(v) => set({ furnished: v })} />
          <Check label="Parking" checked={f.parking} onChange={(v) => set({ parking: v })} />
        </div>
        {active > 0 && <p className="hint">{active} filters on.</p>}
      </How>
      <How title="About these homes">
        <Notice>
          <strong>Synthetic listings.</strong> {metro.listings.length} homes generated on real OpenStreetMap building footprints by an
          authored rent model. None is an actual vacancy, price or address.
        </Notice>
        <p>
          {result.passed} of {result.considered} pass. Each scores 40% on rent, 30% on the commute, 15% on space per person, 7.5% on a park
          nearby and 7.5% on a stop nearby.
        </p>
        {rejected.length > 0 && <p>Filtered out: {rejected.map(([k, n]) => `${n} by ${k}`).join(', ')}.</p>}
        {f.limit && <p>Shaded on the map: everywhere within {f.limit} minutes of work by {meansNames[f.means].toLowerCase()}, leaving when you do.</p>}
      </How>
    </div>
  )
}

function HomeRow({ m, current, open, onFocus, after }: { m: Match; current: boolean; open: boolean; onFocus: () => void; after?: React.ReactNode }) {
  const l = m.listing
  return (
    <li className={'home' + (current ? ' current' : '') + (open ? ' open' : '')}>
      <button className="home-main" onClick={onFocus} aria-expanded={open}>
        <span className="rank">{m.rank}</span>
        <span className="home-name">
          {homeTitle(l.name)}
          {current && <CheckIcon size={16} aria-label="your home" />}
        </span>
        <span className="home-rent num">{usd(l.rent)}</span>
      </button>
      {open && (
        <div className="home-detail">
          {/* one hero: what it costs and how far it is; then three facts; the ranking's reasons on demand */}
          <p className="home-hero">
            <span className="num">{usd(l.rent)}</span> a month
            {m.commute !== null && (
              <>
                {' · '}
                <span className="num">{duration(m.commute)}</span> to work
              </>
            )}
          </p>
          <Facts
            rows={[
              ['Space', l.sqm + ' m², ' + (l.bedrooms ? l.bedrooms + ' bedroom' + (l.bedrooms > 1 ? 's' : '') : 'studio')],
              ['Housemates', l.shared ? String(l.shared) : 'None'],
              ['Lease', l.lease + ' months, ' + usd(l.deposit) + ' deposit'],
            ]}
          />
          {after}
          <How title="Why this rank">
            <div className="score-parts" role="list" aria-label={'Score ' + m.score.toFixed(3) + ' by part'}>
              {m.parts.map((p) => (
                <div key={p.key} role="listitem" className="score-part">
                  <span>{partNames[p.key]}</span>
                  <i style={{ '--v': p.utility } as React.CSSProperties} />
                  <b>+{p.contribution.toFixed(3)}</b>
                </div>
              ))}
              <div className="score-total">
                <span>Score</span>
                <b>{m.score.toFixed(3)}</b>
              </div>
            </div>
            {homeDetail(l.name) && <p className="why">{cap(homeDetail(l.name))}.</p>}
            <p className="why">{m.why}</p>
            <p className="versus">{m.versus}</p>
            <p className="provenance">
              {l.provenance}
              {l.furnished ? ' Furnished.' : ''}
              {l.utilities ? ' Utilities included.' : ''}
              {l.parking ? ' Parking.' : ''}
            </p>
          </How>
        </div>
      )}
    </li>
  )
}

function ChoosePreview({ m, spec, metro, base }: { m: Match; spec: LifeSpec; metro: Metro; base: number }) {
  const life = lifeOf({ ...spec, home: m.listing.id }, metro)
  const delta = life.ledger.closing - base
  return (
    <div className="preview-bar" role="status">
      <span>
        Day 90: {usd(life.ledger.closing)} <b className={delta < 0 ? 'bad' : 'good'}>{usd(delta, { sign: true })}</b>
      </span>
      <button className="primary" onClick={() => actions.update(spec.id, (l) => ({ ...l, home: m.listing.id }))}>
        Live here
      </button>
    </div>
  )
}
