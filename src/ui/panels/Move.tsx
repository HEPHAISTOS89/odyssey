import { useEffect, useMemo, useState } from 'react'
import type { Metro } from '../../model/metro'
import { allMeans, meansNames, type Means } from '../../model/route'
import { Check, How, Range } from '../Common'
import { opportunityById } from '../catalog'
import { lifeOf, listingOf, workOf, type LifeSpec } from '../engine'
import { sceneExtras } from '../scene-input'
import { actions } from '../state'
import { clock, duration, homeTitle, km, usd } from '../format'

/** Every means for this home and this job: one clear-weather trip at the chosen departure, and the whole season. */
export function MovePanel({ spec, metro }: { spec: LifeSpec; metro: Metro }) {
  const home = listingOf(metro, spec)
  const work = workOf(metro, spec)
  const [picked, setPicked] = useState<Means>(spec.mobility.means)
  const rows = useMemo(
    () =>
      allMeans.map((means) => {
        const trip = metro.router.journey(home.node, work.node, spec.mobility.depart, means, {
          parking: means === 'car' ? metro.offer.parking * 100 : 0,
        })
        const life = lifeOf({ ...spec, mobility: { ...spec.mobility, means } }, metro)
        const c = life.metrics.commute
        const s = life.metrics.spending
        const season = (s.transport ?? 0) + (s.car ?? 0) + (s.bike ?? 0)
        return { means, trip, life, c, season }
      }),
    [metro, spec, home.node, work.node],
  )
  const best = {
    time: Math.min(...rows.map((r) => r.c.mean)),
    cost: Math.min(...rows.map((r) => r.season)),
    late: Math.min(...rows.map((r) => r.c.late)),
  }
  const sel = rows.find((r) => r.means === picked) ?? rows[0]
  useEffect(() => {
    sceneExtras.set(spec.id, {
      ...sceneExtras.get(spec.id),
      preview: sel.trip.legs.filter((l) => l.path.points.length > 1).map((l) => ({ path: l.path, via: l.via, active: true })),
    })
  }, [sel, spec.id])
  useEffect(() => () => sceneExtras.set(spec.id, null), [spec.id])
  const mine = rows.find((r) => r.means === spec.mobility.means) ?? rows[0]
  return (
    <div className="panel-body">
      <p className="hero">
        <span className="figure">{mine.trip.minutes} min</span>
        <span>by {meansNames[mine.means].toLowerCase()}</span>
      </p>
      <p className="panel-lede">
        {homeTitle(home.name)} to {work.name}
      </p>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Travel means compared">
        <table className="data means">
          <thead>
            <tr>
              <th>Way</th>
              <th className="num" title="One trip in clear weather, leaving when you do">
                Today
              </th>
              <th className="num" title="Mean one-way trip over the season">
                Usual
              </th>
              <th className="num" title="Nine trips in ten take this long or less (90th percentile)">
                Bad day
              </th>
              <th className="num" title="Fares, fuel, parking, bike and car costs over the season">
                Cost
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.means} className={(r.means === picked ? 'picked ' : '') + (r.means === spec.mobility.means ? 'current' : '')}>
                <th scope="row">
                  <button className="row-pick" onClick={() => setPicked(r.means)} aria-pressed={r.means === picked}>
                    {meansNames[r.means]}
                  </button>
                </th>
                <td className="num">{r.trip.minutes}′</td>
                <td className={'num' + (r.c.mean === best.time ? ' best' : '')}>{r.c.mean.toFixed(0)}′</td>
                <td className="num">{r.c.p90}′</td>
                <td className={'num' + (r.season === best.cost ? ' best' : '')}>{usd(r.season)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel.means !== spec.mobility.means ? (
        <button className="primary" onClick={() => actions.update(spec.id, (l) => ({ ...l, mobility: { ...l.mobility, means: sel.means } }))}>
          Travel by {meansNames[sel.means].toLowerCase()}
        </button>
      ) : (
        <p className="tag on">How you travel now</p>
      )}
      <How title={meansNames[sel.means] + ', door to door'}>
        <ul className="line-legend" aria-label="How each way of travelling is drawn on the map">
          <li className="walk">Walk</li>
          <li className="bike">Bike</li>
          <li className="bus">Bus</li>
          <li className="car">Car</li>
          <li className="train">Train</li>
        </ul>
        <ol className="trip">
          {sel.trip.legs.map((l, i) => (
            <li key={i} className={'leg via-' + l.via}>
              <span className="when">{clock(l.start)}</span>
              <span>
                {l.label}
                <small>
                  {duration(l.end - l.start)} · {km(l.path.meters)}
                  {l.cost ? ' · ' + usd(l.cost, { exact: true }) : ''}
                </small>
              </span>
            </li>
          ))}
          <li className="leg arrive">
            <span className="when">{clock(sel.trip.end)}</span>
            <span>Arrive at work{sel.trip.end > (opportunityById(spec.opportunity)?.shift ?? 540) ? ', after the shift starts' : ''}</span>
          </li>
        </ol>
        <p className="hint">
          Over the season: {sel.c.trips} trips, {sel.c.mean.toFixed(1)} min on average, {sel.c.p90} min on a bad day, {sel.c.late} late
          {sel.c.rideHail ? `, ${sel.c.rideHail} rides hailed when the plan failed` : ''}. You would end with {usd(sel.life.ledger.closing)}.
        </p>
      </How>
      <How title="Change the trip">
        <Range
          label="Leave home at"
          value={spec.mobility.depart}
          min={6 * 60}
          max={10 * 60 + 30}
          step={5}
          format={clock}
          onChange={(v) => actions.update(spec.id, (l) => ({ ...l, mobility: { ...l.mobility, depart: v } }))}
        />
        <Check
          label="Ride-hail when the plan fails"
          hint="When the usual way is unavailable, or the walk would take more than 40 minutes"
          checked={spec.mobility.rideHail}
          onChange={(v) => actions.update(spec.id, (l) => ({ ...l, mobility: { ...l.mobility, rideHail: v } }))}
        />
        <p className="hint">
          Each trip follows the street graph with terrain, road classes and the transit timetable; over the season the engine adds weather,
          congestion and delays. The best value in each column is in bold; minutes are marked ′.
        </p>
      </How>
    </div>
  )
}
