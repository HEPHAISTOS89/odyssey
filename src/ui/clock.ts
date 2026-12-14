import { useEffect, useSyncExternalStore } from 'react'
import type { Life } from '../model/life'
import { film } from '../world/dev/film'

/** The one simulation clock every view reads. It changes every frame while playing, so it lives outside
 * the session store: the 3D views read it directly each frame; React subscribers re-render on change. */
export interface Clock {
  /** 0-based day of the season. */
  day: number
  /** Minutes from midnight. */
  minute: number
  playing: boolean
  speed: number
  /** 'day' plays one day minute by minute; 'season' plays the 90 days a day at a time. */
  span: 'day' | 'season'
}
type Listener = () => void
const listeners = new Set<Listener>()
let state: Clock = { day: 0, minute: 7 * 60 + 40, playing: false, speed: 1, span: 'day' }
export const clockStore = {
  get: () => state,
  set(change: Partial<Clock>) {
    const next = { ...state, ...change }
    next.day = Math.max(0, Math.min(89, Math.round(next.day)))
    next.minute = Math.max(0, Math.min(1439, next.minute))
    if (
      next.day === state.day &&
      next.minute === state.minute &&
      next.playing === state.playing &&
      next.speed === state.speed &&
      next.span === state.span
    )
      return
    state = next
    listeners.forEach((l) => l())
  },
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}
// The product film drives the clock in fractional minutes (inert without `?film`).
if (film) film.clock = clockStore
export function useClock<T>(select: (c: Clock) => T): T {
  return useSyncExternalStore(clockStore.subscribe, () => select(clockStore.get()))
}

/** Advances the clock while playing. Day span: real minutes slow to a walk while anyone travels and run fast
 * through work and sleep. Season span: about four days a second. Reduced motion steps without easing. */
export function usePlayback(lives: (Life | null)[], horizon: number) {
  const playing = useClock((c) => c.playing)
  useEffect(() => {
    if (!playing) return
    let last = performance.now(),
      frame = 0,
      carry = 0
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden) {
        last = t
        return
      }
      const dt = Math.min(0.1, (t - last) / 1000)
      last = t
      const c = clockStore.get()
      if (c.span === 'season') {
        carry += dt * 4 * c.speed
        if (carry < 1) return
        const step = Math.floor(carry)
        carry -= step
        const day = Math.min(horizon - 1, c.day + step)
        clockStore.set({ day, playing: day < horizon - 1 })
        return
      }
      const days = lives.filter((l): l is Life => !!l).map((l) => l.days[c.day]).filter((d) => !!d)
      const moving = days.some((d) => d.journeys.some((j) => c.minute >= j.start - 2 && c.minute <= j.end + 1))
      const next = days
        .flatMap((d) => d.journeys.map((j) => j.start - 2))
        .filter((s) => s > c.minute)
        .reduce((a, b) => Math.min(a, b), 1440)
      // minutes of simulated time per real second
      const rate = moving ? 2.4 : 75
      let minute = Math.min(c.minute + dt * rate * c.speed, moving ? 1440 : next)
      if (minute >= 1439) {
        minute = 1439
        clockStore.set({ minute, playing: false })
        return
      }
      clockStore.set({ minute })
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, lives, horizon])
}
