import { useEffect, useRef } from 'react'
import type { Life, LifeDay } from '../../model/life'
import type { Metro } from '../../model/metro'
import type { LifeSpec } from '../engine'
import { LifestyleEditor } from './Lifestyle'
import { clockStore, useClock } from '../clock'
import { Facts, toneNames, toneOf } from '../charts'
import { How } from '../Common'
import { clock, duration, usd } from '../format'

const jumps: { label: string; test: (d: LifeDay) => boolean }[] = [
  { label: 'Rain', test: (d) => d.weather.sky === 'rain' || d.weather.sky === 'storm' },
  { label: 'Heat', test: (d) => d.weather.sky === 'heat' },
  { label: 'Weekend', test: (d) => d.weekday >= 5 },
  { label: 'Remote day', test: (d) => d.type === 'remote' },
  { label: 'Something happens', test: (d) => d.events.length > 0 },
]

export function DayPanel({ life, spec, metro }: { life: Life; spec: LifeSpec; metro: Metro }) {
  const dayIndex = useClock((c) => Math.min(c.day, life.days.length - 1))
  const day = life.days[dayIndex]
  const list = useRef<HTMLOListElement>(null)
  // subscribe to the current activity, not the minute: the list re-renders once per activity, not per frame
  const current = useClock((c) => day.activities.findIndex((a) => c.minute >= a.start && c.minute < a.end))
  useEffect(() => {
    const el = list.current?.children[current] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [current])
  const spent = -day.cash.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0)
  const earned = day.cash.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const travel = day.journeys.reduce((s, j) => s + j.minutes, 0)
  const fares = day.journeys.reduce((s, j) => s + j.cost, 0)
  const free = day.activities
    .filter((a) => a.kind === 'leisure' || a.kind === 'social' || a.kind === 'exercise')
    .reduce((s, a) => s + a.end - a.start, 0)
  const outdoors = day.activities.reduce((s, a) => s + a.outdoors, 0)
  const jump = (test: (d: LifeDay) => boolean) => {
    for (let k = 1; k <= life.days.length; k++) {
      const d = life.days[(dayIndex + k) % life.days.length]
      if (test(d)) {
        clockStore.set({ day: d.index, playing: false, span: 'day' })
        return
      }
    }
  }
  return (
    <div className="panel-body">
      <p className="hero-line">
        {day.type === 'office' ? 'Office day' : day.type === 'remote' ? 'Working from home' : 'Day off'}
        {day.holiday ? ', ' + day.holiday : ''}
      </p>
      <ol className="agenda" ref={list}>
        {day.activities.map((a, i) => (
          <li key={i} className={(i === current ? 'now ' : '') + 'tone-' + toneOf(a)}>
            <button onClick={() => clockStore.set({ minute: a.start + 0.5, playing: false })} aria-current={i === current ? 'time' : undefined}>
              <span className="when">{clock(a.start)}</span>
              <span className="what">
                {a.label}
                {/* the details of the activity in progress only: duration, place, legs */}
                {i === current && (
                  <small>
                    {duration(a.end - a.start)}
                    {a.kind !== 'travel' && a.place.kind !== 'home' ? ', ' + a.place.name : ''}
                    {a.place.source === 'fallback' && a.kind !== 'travel' ? ' (modelled)' : ''}
                  </small>
                )}
                {i === current && a.journey && (
                  <span className="legs">
                    {a.journey.legs.map((l, k) => (
                      <span key={k} className={'leg via-' + l.via}>
                        {l.label} {l.end - l.start} min
                      </span>
                    ))}
                    {a.journey.cost ? <span className="leg-meta">{usd(a.journey.cost, { exact: true })}</span> : null}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <How title="Change this day">
        <div className="jumps" role="group" aria-label="Jump to the next day with">
          <span className="field-label">Next day with</span>
          {jumps.map((j) => {
            const exists = life.days.some(j.test)
            return (
              <button key={j.label} className="chip" disabled={!exists} onClick={() => jump(j.test)}>
                {j.label}
              </button>
            )
          })}
        </div>
        <LifestyleEditor spec={spec} metro={metro} />
        <Facts
          rows={[
            ['Travel', duration(travel) + (fares ? ', ' + usd(fares, { exact: true }) : '')],
            ['Free time', duration(free)],
            ['Outdoors', duration(outdoors)],
            ['Spent', usd(spent)],
            ...(earned ? ([['Paid in', usd(earned)]] as [string, string][]) : []),
            ['Cash at midnight', usd(day.balance), day.balance < 0 ? 'bad' : undefined],
          ]}
        />
        {day.events.length > 0 && <p className="events">{day.events.join(' · ')}</p>}
        <ul className="tone-legend" aria-label="Colours of the day">
          {(['sleep', 'home', 'work', 'travel', 'out'] as const).map((t) => (
            <li key={t} className={'tone-' + t}>
              {toneNames[t]}
            </li>
          ))}
        </ul>
        <p className="hint">
          The engine schedules every activity from the profile and the job, and routes each trip on the street graph to a real place;
          a modelled place stands in where the map has none nearby.
        </p>
      </How>
    </div>
  )
}
