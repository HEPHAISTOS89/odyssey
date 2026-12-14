import { useSyncExternalStore } from 'react'
import { personas, type Opportunity, type Persona } from '../model/people'
import { cityById, isCustom, opportunities, opportunityById, setCustoms } from './catalog'
import { cityOfLife, newLifeSpec, type LifeSpec } from './life-spec'

/** Session state: who the person is, the lives they are exploring and where they are in the interface.
 * Simulation results are derived from it (memoised), never stored. Survives reloads in sessionStorage. */
export type Screen = 'arrive' | 'city' | 'parallel'
export type Panel = 'day' | 'home' | 'move' | 'money' | 'plan' | 'season' | 'recover' | 'ask'
export const panels: Panel[] = ['day', 'home', 'move', 'money', 'plan', 'season', 'recover', 'ask']
export interface Session {
  screen: Screen
  panel: Panel | null
  persona: Persona
  lives: LifeSpec[]
  active: string
  /** Ids shown side by side in Parallel Lives, 2–4. */
  parallel: string[]
  /** The person's own opportunities (engine Opportunity model), alongside the catalogue. */
  customs: Opportunity[]
  /** Preset the profile started from, for reset. */
  personaBase: string
  next: number
}

type Listener = () => void
const listeners = new Set<Listener>()
const KEY = 'odyssey.session.v2'

export const presets = Object.values(personas)
function fresh(): Session {
  return {
    screen: 'arrive',
    panel: 'day',
    persona: structuredClone(personas.student),
    lives: [],
    active: '',
    parallel: [],
    customs: [],
    personaBase: 'student',
    next: 1,
  }
}
const b64 = {
  encode(value: unknown) {
    const bytes = new TextEncoder().encode(JSON.stringify(value))
    let s = ''
    for (const b of bytes) s += String.fromCharCode(b)
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  },
  decode<T>(text: string): T | null {
    try {
      const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)))) as T
    } catch {
      return null
    }
  },
}
const valid = (l: Partial<LifeSpec> | null): l is LifeSpec =>
  !!l && typeof l.opportunity === 'string' && !!opportunityById(l.opportunity) && !!l.persona && !!l.mobility
/** A life as a link: the spec without its local id, carrying its own opportunity when that is the person's. */
const strip = ({ id: _id, ...rest }: LifeSpec) => (isCustom(rest.opportunity) ? { ...rest, custom: opportunityById(rest.opportunity) } : rest)

function fromUrl(base: Session): Session {
  const q = new URLSearchParams(location.search)
  const s = { ...base }
  const city = q.get('city')
  const view = q.get('view')
  const adopt = (codes: string[]) => {
    const lives: LifeSpec[] = []
    for (const code of codes) {
      const decoded = b64.decode<Omit<LifeSpec, 'id'> & { custom?: Opportunity }>(code)
      if (!decoded) continue
      const { custom, ...l } = decoded
      if (custom && isCustom(custom.id) && !s.customs.some((c) => c.id === custom.id)) {
        s.customs = [...s.customs, custom]
        setCustoms(s.customs)
      }
      if (!valid(l as LifeSpec)) continue
      lives.push({ ...(l as LifeSpec), id: 'l' + s.next++ })
    }
    return lives
  }
  if (view === 'parallel') {
    const lives = adopt((q.get('lives') ?? '').split(',').filter(Boolean))
    if (lives.length >= 2) {
      s.lives = lives
      s.parallel = lives.slice(0, 4).map((l) => l.id)
      s.active = lives[0].id
      s.persona = lives[0].persona
    } else if (s.parallel.length < 2) {
      const set = ['seattle', 'dallas', 'nyc']
        .map((c) => opportunities.find((o) => o.city === c))
        .filter((o) => !!o)
        .map((o) => newLifeSpec('l' + s.next++, s.persona, o))
      s.lives = [...s.lives, ...set]
      s.parallel = set.map((l) => l.id)
      s.active = s.active || set[0].id
    }
    s.screen = 'parallel'
    return s
  }
  if (city && cityById(city)) {
    const code = q.get('life')
    const adopted = code ? adopt([code]) : []
    const current = s.lives.find((l) => l.id === s.active)
    if (adopted.length && cityOfLife(adopted[0]) === city) {
      s.lives = [...s.lives, adopted[0]]
      s.active = adopted[0].id
      s.persona = adopted[0].persona
    } else if (!current || cityOfLife(current) !== city) {
      const o = opportunities.find((x) => x.city === city)!
      const l = newLifeSpec('l' + s.next++, s.persona, o)
      s.lives = [...s.lives, l]
      s.active = l.id
    }
    const panel = q.get('panel') as Panel | null
    if (panel && panels.includes(panel)) s.panel = panel
    s.screen = 'city'
    return s
  }
  s.screen = 'arrive'
  return s
}
function restore(): Session {
  let base = fresh()
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as Session
      if (parsed && Array.isArray(parsed.lives)) {
        setCustoms(Array.isArray(parsed.customs) ? parsed.customs : [])
        base = { ...base, ...parsed, customs: parsed.customs ?? [], lives: parsed.lives.filter(valid) }
      }
    }
  } catch {
    // storage unavailable: start fresh
  }
  return fromUrl(base)
}

let state: Session = restore()
let urlTimer = 0
function persist() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
  clearTimeout(urlTimer)
  urlTimer = window.setTimeout(() => {
    const active = state.lives.find((l) => l.id === state.active)
    const q = new URLSearchParams()
    if (state.screen === 'city' && active) {
      q.set('city', cityOfLife(active))
      q.set('life', b64.encode(strip(active)))
      if (state.panel) q.set('panel', state.panel)
    } else if (state.screen === 'parallel') {
      q.set('view', 'parallel')
      q.set(
        'lives',
        state.parallel
          .map((id) => state.lives.find((l) => l.id === id))
          .filter((l) => !!l)
          .map((l) => b64.encode(strip(l)))
          .join(','),
      )
    }
    const keep = new URLSearchParams(location.search)
    for (const k of ['profile', 'quality', 'globe']) if (keep.has(k)) q.set(k, keep.get(k)!)
    const next = q.toString() ? '?' + q.toString() : location.pathname
    if (next !== location.search) history.replaceState(null, '', next)
  }, 120)
}

export const store = {
  get: () => state,
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  set(update: (s: Session) => Session) {
    const next = update(state)
    if (next === state) return
    state = next
    persist()
    listeners.forEach((l) => l())
  },
}
export function useSession<T>(select: (s: Session) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(store.get()))
}
export const useActive = () => useSession((s) => s.lives.find((l) => l.id === s.active) ?? null)

export const actions = {
  go(screen: Screen) {
    store.set((s) => ({ ...s, screen }))
  },
  panel(panel: Panel | null) {
    store.set((s) => ({ ...s, panel }))
  },
  persona(persona: Persona, base?: string) {
    store.set((s) => ({ ...s, persona, personaBase: base ?? s.personaBase }))
  },
  /** Adds or replaces one of the person's own opportunities. */
  saveCustom(o: Opportunity) {
    store.set((s) => {
      const customs = s.customs.some((c) => c.id === o.id) ? s.customs.map((c) => (c.id === o.id ? o : c)) : [...s.customs, o]
      setCustoms(customs)
      return { ...s, customs }
    })
  },
  /** Removes an opportunity of the person's and every life built on it. */
  removeCustom(id: string) {
    store.set((s) => {
      const customs = s.customs.filter((c) => c.id !== id)
      setCustoms(customs)
      const lives = s.lives.filter((l) => l.opportunity !== id)
      return {
        ...s,
        customs,
        lives,
        parallel: s.parallel.filter((p) => lives.some((l) => l.id === p)),
        active: lives.some((l) => l.id === s.active) ? s.active : (lives[0]?.id ?? ''),
        screen: lives.length || s.screen === 'arrive' ? s.screen : 'arrive',
      }
    })
  },
  /** Clears the profile, the person's opportunities and every life in this tab. */
  startOver() {
    setCustoms([])
    store.set(() => fresh())
  },
  /** Adds a life (or reuses an identical one) and makes it active. */
  add(spec: Omit<LifeSpec, 'id'>, activate = true) {
    let id = ''
    store.set((s) => {
      id = 'l' + s.next
      return { ...s, lives: [...s.lives, { ...spec, id }], active: activate ? id : s.active, next: s.next + 1 }
    })
    return id
  },
  update(id: string, change: (l: LifeSpec) => LifeSpec) {
    store.set((s) => ({ ...s, lives: s.lives.map((l) => (l.id === id ? change(l) : l)) }))
  },
  activate(id: string) {
    store.set((s) => ({ ...s, active: id }))
  },
  setParallel(ids: string[]) {
    store.set((s) => ({ ...s, parallel: ids.slice(0, 4) }))
  },
  remove(id: string) {
    store.set((s) => {
      const lives = s.lives.filter((l) => l.id !== id)
      return {
        ...s,
        lives,
        parallel: s.parallel.filter((p) => p !== id),
        active: s.active === id ? (lives[0]?.id ?? '') : s.active,
      }
    })
  },
}
