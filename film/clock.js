// A virtual clock for the page being filmed, injected before any of its scripts (Playwright addInitScript).
// Time stands still until the shoot script asks for a frame; then timers due by the frame's instant fire in order,
// every animation-frame callback runs once with that instant, and CSS transitions and animations are set to it.
// performance.now() and Date.now() read the same instant. Network, decoding and workers keep real time: the shoot
// waits for them between frames, so a slow load costs wall-clock time, never a frame.
;(() => {
  if (window.__clock) return
  const real = { setTimeout: window.setTimeout.bind(window) }
  const EPOCH = Date.UTC(2026, 5, 1, 12) // what Date.now() reads at virtual time 0
  let now = 0
  let seq = 0
  const timers = new Map() // id -> { at, fn, args, every }
  let callbacks = new Map() // requestAnimationFrame id -> callback, for the next frame
  const yieldTask = () => new Promise((resolve) => real.setTimeout(resolve, 0))
  const fail = (e) => (window.reportError ? reportError(e) : console.error(e))
  const add = (fn, ms, args, every) => {
    const id = ++seq
    timers.set(id, { at: now + Math.max(0, Number(ms) || 0), fn, args, every })
    return id
  }
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, 0)
  window.setInterval = (fn, ms, ...args) => add(fn, Math.max(1, Number(ms) || 0), args, Math.max(1, Number(ms) || 0))
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id)
  window.requestAnimationFrame = (cb) => {
    callbacks.set(++seq, cb)
    return seq
  }
  window.cancelAnimationFrame = (id) => void callbacks.delete(id)
  performance.now = () => now
  Date.now = () => EPOCH + now

  // Timers due by `target`, earliest first (ties by creation), each followed by a real task so the promises and
  // renders it starts can settle before the next one, as they would between tasks in a browser.
  async function runTimers(target) {
    for (let guard = 0; guard < 5000; guard++) {
      let id = 0
      let next = null
      for (const [k, t] of timers) if (t.at <= target && (!next || t.at < next.at)) (id = k), (next = t)
      if (!next) return
      now = Math.max(now, next.at)
      if (next.every) next.at += next.every
      else timers.delete(id)
      try {
        typeof next.fn === 'function' ? next.fn(...next.args) : (0, eval)(String(next.fn))
      } catch (e) {
        fail(e)
      }
      await yieldTask()
    }
  }

  // CSS transitions and animations follow the virtual clock: each is held and set to the time since it first
  // appeared, so a 200 ms fade lasts 12 frames however long a frame takes to capture.
  const born = new WeakMap()
  function syncAnimations() {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) born.set(a, now)
      if (a.playState === 'finished') continue
      const t = now - born.get(a)
      const end = a.effect?.getComputedTiming().endTime
      try {
        if (a.playState !== 'paused') a.pause()
        if (Number.isFinite(end) && t >= end) a.finish()
        else a.currentTime = t
      } catch (e) {
        fail(e)
      }
    }
  }

  window.__clock = {
    get now() {
      return now
    },
    /** Called by the shoot before each frame's callbacks, with the frame's instant (for per-frame film state). */
    before: null,
    /** Advance to `target` ms and draw one frame there. Resolves once its callbacks and the work they start ran. */
    async frame(target) {
      await runTimers(target)
      now = target
      if (window.__clock.before) window.__clock.before(now)
      const due = callbacks
      callbacks = new Map()
      for (const cb of due.values())
        try {
          cb(now)
        } catch (e) {
          fail(e)
        }
      await yieldTask()
      await yieldTask()
      syncAnimations()
      await yieldTask()
      return now
    },
    pending: () => timers.size,
  }
})()
