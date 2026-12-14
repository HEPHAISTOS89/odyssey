import { memo, useId, useMemo, useState, type ReactNode } from 'react'
import type { Activity, Life, LifeDay } from '../model/life'
import { clock, dateLabel, duration, usd, usdShort } from './format'

/** Hand-built SVG charts. Every chart has a text equivalent: titles on marks, a caption, or a table. */

export type Tone = 'sleep' | 'home' | 'work' | 'travel' | 'out'
export function toneOf(a: Activity): Tone {
  if (a.kind === 'sleep') return 'sleep'
  if (a.kind === 'travel') return 'travel'
  if (a.kind === 'work' || a.kind === 'side-work') return 'work'
  return a.place.kind === 'home' ? 'home' : 'out'
}
export const toneNames: Record<Tone, string> = { sleep: 'Sleep', home: 'At home', work: 'Work', travel: 'Travel', out: 'Out' }

/** The day as a ribbon of activities over 24 hours. Memoised: the clock moves every frame, the day does not. */
export const DayRibbon = memo(function DayRibbon({ day, height = 14, label }: { day: LifeDay; height?: number; label?: string }) {
  return (
    <svg className="ribbon" viewBox={`0 0 1440 ${height}`} preserveAspectRatio="none" role="img" aria-label={label ?? 'Activities of the day'}>
      {day.activities.map((a, i) => (
        <rect key={i} className={'tone-' + toneOf(a)} x={a.start} y={0} width={Math.max(0.5, a.end - a.start - 3)} height={height}>
          <title>{`${clock(a.start)}–${clock(a.end)} · ${a.label}`}</title>
        </rect>
      ))}
    </svg>
  )
})

/** The season as daily closing balances, above and below zero. */
export const SeasonStrip = memo(function SeasonStrip({ life, height = 30 }: { life: Life; height?: number }) {
  const vals = life.days.map((d) => d.balance)
  const max = Math.max(1, ...vals.map(Math.abs))
  const mid = height * (Math.max(...vals) <= 0 ? 0.15 : Math.min(...vals) >= 0 ? 0.92 : 0.62)
  const w = 1000 / vals.length
  return (
    <svg className="season-strip" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" role="img" aria-label="Closing balance for each day of the season">
      {vals.map((v, i) => {
        const h = Math.max(1, (Math.abs(v) / max) * (v >= 0 ? mid - 1 : height - mid - 1))
        const d = life.days[i]
        return (
          <rect key={i} className={v < 0 ? 'neg' : d.events.length ? 'evt' : 'pos'} x={i * w + 0.6} width={w - 1.2} y={v >= 0 ? mid - h : mid} height={h}>
            <title>{`Day ${i + 1} · ${dateLabel(d.date, d.weekday)} · ${usd(v)}${d.events.length ? ' · ' + d.events.join(', ') : ''}`}</title>
          </rect>
        )
      })}
      <line x1="0" x2="1000" y1={mid} y2={mid} className="zero" />
    </svg>
  )
})

export interface Band {
  p10: number[]
  p50: number[]
  p90: number[]
}
/** Daily balance over the season, the ensemble's 10th–90th percentile band named on the chart, zero drawn and
 * named, the lowest point labelled, today in the accent; hover reads a day, a table gives every value. */
export function BalanceChart({
  life,
  band,
  day,
  onPick,
  height = 200,
  compare,
  notes,
}: {
  life: Life
  band: Band | null
  day?: number
  onPick?: (day: number) => void
  height?: number
  /** A second series drawn dashed for reference (e.g. the undisrupted season). */
  compare?: { values: number[]; label: string }
  /** Moments named on the line itself (arrival costs, first pay, back above zero), instead of a paragraph. */
  notes?: { day: number; text: string }[]
}) {
  const id = useId()
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const W = 368,
    H = height,
    L = 48,
    R = 8,
    T = 12,
    B = 24
  const days = life.days
  const n = days.length
  const series = days.map((d) => d.balance)
  const all = [...series, ...(band ? [...band.p10, ...band.p90] : []), ...(compare?.values ?? []), 0]
  const lo = Math.min(...all),
    hi = Math.max(...all)
  const pad = (hi - lo) * 0.08 || 1
  const y0 = lo - pad,
    y1 = hi + pad
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B)
  const path = (vals: number[]) => vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('')
  const area = band
    ? band.p90.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('') +
      band.p10
        .map((v, i) => [i, v] as const)
        .reverse()
        .map(([i, v]) => 'L' + x(i).toFixed(1) + ' ' + y(v).toFixed(1))
        .join('') +
      'Z'
    : ''
  const ticks = useMemo(() => {
    const step = niceStep((y1 - y0) / 4)
    const out: number[] = []
    for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) out.push(v)
    return out
  }, [y0, y1])
  const low = life.risk.lowestDay
  const months = days.map((d, i) => [i, d.date] as const).filter(([, d]) => d.endsWith('-01'))
  // the band's name sits where the band is widest in the last third, above it
  const bandAt = band ? Math.round(n * 0.78) : 0
  const lowRight = x(low) < W - 130
  return (
    <figure className="chart balance">
      <div className="chart-tools">
        <figcaption id={id}>
          {band ? 'Shaded: 8 in 10 of 64 simulated seasons' : 'Cash on hand each day'}
          {compare ? '; dashed: ' + compare.label.toLowerCase() : ''}
        </figcaption>
        <button className="link" onClick={() => setTable(!table)} aria-pressed={table}>
          {table ? 'Chart' : 'Table'}
        </button>
      </div>
      {table ? (
        <div className="table-scroll tall" tabIndex={0} aria-labelledby={id}>
          <table className="data">
            <thead>
              <tr>
                <th>Day</th>
                <th>Date</th>
                <th className="num">Balance</th>
                {band && <th className="num">10th–90th percentile</th>}
              </tr>
            </thead>
            <tbody>
              {days.map((d, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{dateLabel(d.date, d.weekday)}</td>
                  <td className={'num' + (d.balance < 0 ? ' bad' : '')}>{usd(d.balance)}</td>
                  {band && <td className="num">{usdShort(band.p10[i]) + ' to ' + usdShort(band.p90[i])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={id}
          onPointerMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
            const px = ((e.clientX - r.left) / r.width) * W
            setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))))
          }}
          onPointerLeave={() => setHover(null)}
          onClick={() => hover !== null && onPick?.(hover)}
        >
          {lo < 0 && <rect className="below" x={L} y={y(0)} width={W - L - R} height={Math.max(0, y(y0) - y(0))} />}
          {ticks.map((v) => (
            <g key={v} className="tick">
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'grid'} />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" className={v === 0 ? 'zero-label' : undefined}>
                {usdShort(v)}
              </text>
            </g>
          ))}
          {months.map(([i, d]) => (
            <text key={i} className="tick" x={x(i)} y={H - 6} textAnchor="middle">
              {dateLabel(d)}
            </text>
          ))}
          {band && <path className="band" d={area} />}
          {band && !notes && (
            <text className="direct" x={x(bandAt)} y={Math.max(T + 10, y(band.p90[bandAt]) - 6)} textAnchor="middle">
              10th–90th percentile
            </text>
          )}
          {compare && <path className="compare" d={path(compare.values)} />}
          {compare && (
            <text className="direct" x={W - R} y={y(compare.values[n - 1]) - 6} textAnchor="end">
              {compare.label}
            </text>
          )}
          <path className="line" d={path(series)} />
          {day !== undefined && day >= 0 && day < n && <line className="today" x1={x(day)} x2={x(day)} y1={T} y2={H - B} />}
          <circle className="low" cx={x(low)} cy={y(series[low])} r={4}>
            <title>{`Lowest: ${usd(series[low])} on day ${low + 1}`}</title>
          </circle>
          {!notes && (
            <text className="direct low-label" x={x(low) + (lowRight ? 8 : -8)} y={Math.min(H - B - 4, y(series[low]) + 16)} textAnchor={lowRight ? 'start' : 'end'}>
              Lowest {usdShort(series[low])}, day {low + 1}
            </text>
          )}
          {(notes ?? []).map((n, i) => {
            // a guide from the point to a label in one of two rows at the top of the plot, so labels never meet
            const cx = x(n.day),
              cy = y(series[n.day])
            const ty = T + 10 + (i % 2) * 16
            const anchor = cx > W - R - 70 ? 'end' : 'start'
            return (
              <g key={n.text} className="note">
                <line x1={cx} x2={cx} y1={cy} y2={ty + 4} />
                <circle cx={cx} cy={cy} r={3.5} />
                <text className="direct" x={anchor === 'start' ? cx + 4 : cx - 4} y={ty} textAnchor={anchor}>
                  {n.text}
                </text>
              </g>
            )
          })}
          {hover !== null && (
            <g className="cross">
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} />
              <circle cx={x(hover)} cy={y(series[hover])} r={4} />
            </g>
          )}
        </svg>
      )}
      {!table && (
        <div className="readout" aria-live="polite">
          {hover !== null ? (
            <>
              <span>
                Day {hover + 1}, {dateLabel(days[hover].date, days[hover].weekday)}
              </span>
              <strong className={series[hover] < 0 ? 'bad' : ''}>{usd(series[hover])}</strong>
              {band && (
                <span className="muted">
                  range {usdShort(band.p10[hover])} to {usdShort(band.p90[hover])}
                </span>
              )}
              {compare && (
                <span className="muted">
                  {compare.label} {usd(compare.values[hover])}
                </span>
              )}
              {days[hover].events.length > 0 && <span>{days[hover].events.join(', ')}</span>}
            </>
          ) : (
            <span className="muted">Point to read a day</span>
          )}
        </div>
      )}
    </figure>
  )
}
export function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))))
  const f = raw / p
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p
}

/** Horizontal share bar: one segment per part with its value; used for score breakdowns. */
export function Parts({ parts, total = 1, label }: { parts: { key: string; value: number; title: string }[]; total?: number; label: string }) {
  return (
    <div className="parts" role="img" aria-label={label}>
      {parts.map((p, i) => (
        <i key={p.key} className={'part-' + i} style={{ width: Math.max(0, (p.value / total) * 100) + '%' }} title={p.title} />
      ))}
    </div>
  )
}

/** A small two-column definition list for numbers. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode, string?][] }) {
  return (
    <dl className="facts">
      {rows.map(([k, v, tone], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd className={tone}>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
export const minutesText = (m: number) => duration(m)
