import { useEffect } from 'react'
import { Play } from 'lucide-react'
import type { Life } from '../../model/life'
import { activityKinds } from '../../model/life'
import { clockStore, useClock } from '../clock'
import { Facts } from '../charts'
import { How, Notice } from '../Common'
import { dateLabel, duration, pct, usd } from '../format'

interface Moment {
  day: number
  text: string
  kind: 'event' | 'money down' | 'money up' | 'sky' | 'holiday'
}
const kindNames: Record<string, string> = {
  sleep: 'Sleep',
  personal: 'Personal care',
  meal: 'Meals',
  travel: 'Travel',
  work: 'Work',
  errand: 'Errands',
  exercise: 'Exercise',
  social: 'Friends',
  care: 'Care',
  leisure: 'Leisure',
  'side-work': 'Side work',
}

export function SeasonPanel({ life }: { life: Life }) {
  const day = useClock((c) => c.day)
  useEffect(() => {
    // the season reads best in daylight: a night-time clock moves to early afternoon
    const m = clockStore.get().minute
    clockStore.set({ span: 'season', playing: false, ...(m < 360 || m > 1200 ? { minute: 780 } : {}) })
    return () => clockStore.set({ span: 'day', playing: false })
  }, [])
  const moments: Moment[] = []
  let below = false
  for (const d of life.days) {
    for (const e of d.events) moments.push({ day: d.index, text: e, kind: 'event' })
    if (d.holiday) moments.push({ day: d.index, text: d.holiday, kind: 'holiday' })
    if (d.weather.sky === 'storm') moments.push({ day: d.index, text: 'Storm', kind: 'sky' })
    if (!below && d.balance < 0) {
      below = true
      moments.push({ day: d.index, text: 'Cash goes below zero (' + usd(d.balance) + ')', kind: 'money down' })
    }
    if (below && d.balance >= 0) {
      below = false
      moments.push({ day: d.index, text: 'Back above zero', kind: 'money up' })
    }
    if (d.index === life.risk.lowestDay) moments.push({ day: d.index, text: 'Lowest point: ' + usd(d.balance), kind: 'money down' })
  }
  // collapse runs of the same event on consecutive days
  const runs: (Moment & { to: number })[] = []
  for (const m of moments) {
    let last: (Moment & { to: number }) | undefined
    for (let i = runs.length - 1; i >= 0 && !last; i--) if (runs[i].text === m.text && runs[i].kind === m.kind) last = runs[i]
    if (last && last.to === m.day - 1) last.to = m.day
    else runs.push({ ...m, to: m.day })
  }
  runs.sort((a, b) => a.day - b.day)
  const M = life.metrics
  const W = M.wellbeing
  const n = life.days.length
  const moment = (m: Moment & { to: number }, i: number) => (
    <li key={i} className={m.kind + (day >= m.day && day <= m.to ? ' now' : '')}>
      <button onClick={() => clockStore.set({ day: m.day, playing: false })}>
        <span className="when">
          Day {m.day + 1}
          {m.to > m.day ? '–' + (m.to + 1) : ''}
        </span>
        <span>{m.text}</span>
      </button>
    </li>
  )
  return (
    <div className="panel-body">
      <button
        className="primary wide"
        onClick={() => {
          if (clockStore.get().day >= n - 1) clockStore.set({ day: 0 })
          clockStore.set({ span: 'season', playing: true })
        }}
      >
        <Play size={16} aria-hidden="true" /> Play the season
      </button>
      {runs.length === 0 ? <p className="empty">A quiet season.</p> : <ol className="moments">{runs.slice(0, 3).map(moment)}</ol>}
      <How title="More">
        {runs.length > 3 && <ol className="moments">{runs.slice(3).map((m, i) => moment(m, i + 3))}</ol>}
        {life.warnings.map((w) => (
          <Notice key={w} tone="warn">
            {w}
          </Notice>
        ))}
        <h4 className="sub">Commute</h4>
        <Facts
          rows={[
            ['Trips', M.commute.trips],
            ['Usual trip, one way', M.commute.mean.toFixed(1) + ' min'],
            ['Bad day (90th percentile)', M.commute.p90 + ' min'],
            ['Late arrivals', M.commute.late, M.commute.late ? 'bad' : undefined],
            ['Office days', M.commute.officeDays],
            ['Rides hailed when the plan failed', M.commute.rideHail],
            ['Distance', Math.round(M.commute.meters / 1000) + ' km'],
          ]}
        />
        <h4 className="sub">Wellbeing</h4>
        <Facts
          rows={[
            ['Index, 0 to 1', W.index.toFixed(2)],
            ['Sleep', W.sleepHours.toFixed(1) + ' h a night, ' + pct(W.restedNights) + ' of nights ≥ 7 h'],
            ['Free time', duration(W.freeMinutes) + ' a day'],
            ['Outdoors', duration(W.outdoorMinutes) + ' a day'],
            ['Weeks with 2 h in nature', pct(W.natureWeeks)],
            ['Evenings with friends', W.socialPerWeek.toFixed(1) + ' a week'],
          ]}
        />
        <p className="hint">The index averages rested nights, free time (up to 3 h a day), weeks with 2 h in nature, and evenings with friends (up to 2 a week).</p>
        <h4 className="sub">Where the time went</h4>
        <div className="timeuse" role="list">
          {activityKinds
            .filter((k) => M.timeUse[k] > 0)
            .map((k) => (
              <div role="listitem" key={k}>
                <span>{kindNames[k]}</span>
                <i style={{ '--v': M.timeUse[k] / Math.max(...activityKinds.map((x) => M.timeUse[x])) } as React.CSSProperties} />
                <b>{(M.timeUse[k] / 60 / n).toFixed(1)} h a day</b>
              </div>
            ))}
        </div>
        <p className="hint">
          {n} days from {dateLabel(life.days[0].date, life.days[0].weekday)}. Every day is simulated with the same seed, so a change you make
          elsewhere meets the same weather and delays, and the difference you see is the change itself.
        </p>
      </How>
    </div>
  )
}
