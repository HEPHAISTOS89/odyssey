import { ChevronLeft, ChevronRight, CloudLightning, CloudRain, Coffee, Moon, Pause, Play, Snowflake, Sun, Sunrise, Sunset, Thermometer } from 'lucide-react'
import type { Life } from '../model/life'
import { clockStore, useClock } from './clock'
import { DayRibbon, SeasonStrip } from './charts'
import { clock, dateLabel, sky } from './format'
import { lifeClass } from './tokens'

export const skyIcon = { clear: Sun, rain: CloudRain, storm: CloudLightning, snow: Snowflake, heat: Thermometer } as const
const marks = [
  ['Dawn', 6 * 60, Sunrise],
  ['Morning', 8 * 60 + 10, Coffee],
  ['Noon', 12 * 60 + 30, Sun],
  ['Evening', 18 * 60, Sunset],
  ['Night', 21 * 60 + 30, Moon],
] as const

/** The shared clock: play, scrub the day (or the season), pick a day. One ribbon per life. */
export function Tape({ lives, names }: { lives: Life[]; names?: string[] }) {
  const c = useClock((k) => k)
  const life = lives[0]
  if (!life) return null
  const horizon = life.days.length
  const d = life.days[Math.min(c.day, horizon - 1)]
  const Icon = skyIcon[d.weather.sky]
  const season = c.span === 'season'
  const multi = lives.length > 1
  const toggle = () => {
    const k = clockStore.get()
    if (!k.playing && k.span === 'day' && k.minute >= 1439) clockStore.set({ minute: 300 })
    if (!k.playing && k.span === 'season' && k.day >= horizon - 1) clockStore.set({ day: 0 })
    clockStore.set({ playing: !k.playing })
  }
  const at = season ? c.day / (horizon - 1) : c.minute / 1439
  return (
    <div className={'tape' + (season ? ' season' : '') + (multi ? ' multi' : '')}>
      <div className="tape-controls">
        <button className="play" onClick={toggle} aria-label={c.playing ? 'Pause' : 'Play'} title={c.playing ? 'Pause (Space)' : 'Play (Space)'}>
          {c.playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          className="speed"
          onClick={() => clockStore.set({ speed: c.speed >= 4 ? 1 : c.speed * 2 })}
          aria-label={'Playback speed ' + c.speed + '×'}
          title="Playback speed"
        >
          {c.speed}×
        </button>
        <div className="span-switch segmented-row" role="group" aria-label="Clock span">
          <button aria-pressed={!season} onClick={() => clockStore.set({ span: 'day', playing: false })}>
            Day
          </button>
          <button aria-pressed={season} onClick={() => clockStore.set({ span: 'season', playing: false })}>
            {horizon} days
          </button>
        </div>
      </div>
      <div className="tape-track">
        {/* the playhead lives in this lane only: it can never cross the names of the hours below */}
        <div className="tape-lane" style={{ '--at': at } as React.CSSProperties}>
          <div className="tracks">
            {lives.map((l, i) => (
              <div className={'track ' + lifeClass(i)} key={i}>
                {names && (
                  <span className="track-name" title={names[i]}>
                    <i aria-hidden="true" />
                    <span className="track-label">{names[i]}</span>
                  </span>
                )}
                <div className="track-body">
                  {season ? (
                    <SeasonStrip life={l} height={multi ? 12 : 20} />
                  ) : (
                    <>
                      <DayRibbon day={l.days[Math.min(c.day, l.days.length - 1)]} height={multi ? 12 : 20} label={(names?.[i] ?? 'Activities') + ' on day ' + (c.day + 1)} />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          {season ? (
            <input
              type="range"
              className="scrub"
              min={0}
              max={horizon - 1}
              value={c.day}
              aria-label="Day of the season"
              aria-valuetext={'Day ' + (c.day + 1) + ', ' + dateLabel(d.date, d.weekday)}
              onChange={(e) => clockStore.set({ day: Number(e.target.value), playing: false })}
            />
          ) : (
            <input
              type="range"
              className="scrub"
              min={0}
              max={1439}
              step={1}
              value={Math.round(c.minute)}
              aria-label="Time of day"
              aria-valuetext={clock(c.minute)}
              onChange={(e) => clockStore.set({ minute: Number(e.target.value), playing: false })}
            />
          )}
          {/* now: a line with a point above the ribbon, so it never reads as a travel segment */}
          <i className="playhead" aria-hidden="true" />
        </div>
        <div className={'tape-ticks' + (season ? '' : ' marks')}>
          {season
            ? life.days
                .filter((x) => x.date.endsWith('-01'))
                .map((x) => (
                  <span key={x.index} style={{ left: (x.index / (horizon - 1)) * 100 + '%' }} aria-hidden="true">
                    {dateLabel(x.date)}
                  </span>
                ))
            : marks.map(([name, m, Mark]) => (
                <button key={name} data-mark={name} aria-label={name} title={name + ', ' + clock(m)} style={{ left: (m / 1439) * 100 + '%' }} onClick={() => clockStore.set({ minute: m, playing: false })}>
                  <Mark size={16} aria-hidden="true" />
                </button>
              ))}
        </div>
      </div>
      <div className="tape-day">
        <div className="day-step">
          <button className="icon" aria-label="Previous day" disabled={c.day <= 0} onClick={() => clockStore.set({ day: c.day - 1, playing: false })}>
            <ChevronLeft size={16} />
          </button>
          <span className="day-name">
            <strong>Day {c.day + 1}</strong>
            <span>{dateLabel(d.date, d.weekday)}</span>
          </span>
          <button className="icon" aria-label="Next day" disabled={c.day >= horizon - 1} onClick={() => clockStore.set({ day: c.day + 1, playing: false })}>
            <ChevronRight size={16} />
          </button>
        </div>
        <span className="weather" title={sky[d.weather.sky] + ', high ' + Math.round(d.weather.high) + ' °C' + (d.holiday ? ', ' + d.holiday : '')}>
          <Icon size={16} aria-hidden="true" />
          <span className="sr-only">{sky[d.weather.sky]}, </span>
          {Math.round(d.weather.high)}°
        </span>
      </div>
    </div>
  )
}
