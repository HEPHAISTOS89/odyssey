import { useEffect, useState } from 'react'
import { workplace, type Metro } from '../model/metro'
import { baseSeed, live, type Life, type Scenario } from '../model/life'
import { search, type Listing, type Query } from '../model/housing'
import type { Mobility, Opportunity, Persona } from '../model/people'
import type { Means } from '../model/route'
import { opportunityById } from './catalog'
import { loadMetro, peekMetro } from './metros'
import { cityOfLife, defaultMeans, defaultMobility, lifeLabel, newLifeSpec, occupants, type LifeSpec } from './life-spec'

export { loadMetro, peekMetro }

export type { LifeSpec }
export { cityOfLife, defaultMeans, defaultMobility, lifeLabel, occupants }

export function useMetro(city: string | null) {
  const [state, set] = useState<{ city: string | null; metro: Metro | null; error: string | null }>(() => ({
    city,
    metro: city ? peekMetro(city) : null,
    error: null,
  }))
  useEffect(() => {
    if (!city) return
    const now = peekMetro(city)
    if (now) {
      set({ city, metro: now, error: null })
      return
    }
    let live = true
    set({ city, metro: null, error: null })
    loadMetro(city).then(
      (metro) => live && set({ city, metro, error: null }),
      (e: Error) => live && set({ city, metro: null, error: e.message || 'City data did not load' }),
    )
    return () => {
      live = false
    }
  }, [city])
  return state.city === city ? state : { city, metro: city ? peekMetro(city) : null, error: null }
}
/** Every city the given lives need, loaded; null entries while loading. */
export function useMetros(ids: string[]) {
  const key = ids.join('|')
  const [, bump] = useState(0)
  useEffect(() => {
    let live = true
    for (const id of ids) if (!peekMetro(id)) loadMetro(id).then(() => live && bump((n) => n + 1), () => {})
    return () => {
      live = false
    }
    // ids is fully described by key
  }, [key])
  return ids.map((id) => peekMetro(id))
}

/** Starting home. An intern living alone starts in the scenario's own home (authored, fictional); anyone else
 * starts in the home the housing search ranks first for their household and commute (synthetic listings). */
export function defaultHome(metro: Metro, p: Persona, mobility: Mobility, opportunity?: Opportunity): string {
  const n = occupants(p)
  if (n === 1 && opportunity?.pay.kind === 'hourly') {
    const authored = metro.listings.find((l) => l.origin === 'authored' && l.home === 0)
    if (authored) return authored.id
  }
  const result = search(metro.listings, metro.router, {
    occupants: n,
    private: n > 1 || opportunity?.pay.kind === 'salary' ? true : undefined,
    commute: { to: (opportunity ? workplace(metro, opportunity) : metro.work).node, means: mobility.means, at: mobility.depart },
    limit: 1,
  })
  return (result.matches[0]?.listing ?? metro.listings[0]).id
}
export function newLife(id: string, persona: Persona, opportunity: Opportunity, metro: Metro | null): LifeSpec {
  const spec = { ...newLifeSpec(id, persona, opportunity), seed: baseSeed }
  return { ...spec, home: metro ? defaultHome(metro, persona, spec.mobility, opportunity) : null }
}

export function scenarioOf(spec: LifeSpec, metro: Metro, extra: Partial<Scenario> = {}): Scenario {
  const opportunity = opportunityById(spec.opportunity)!
  return {
    persona: spec.persona,
    opportunity,
    home: spec.home && metro.byId.has(spec.home) ? spec.home : defaultHome(metro, spec.persona, spec.mobility, opportunity),
    mobility: spec.mobility,
    lifestyle: spec.lifestyle,
    disruptions: spec.disruptions,
    interventions: spec.interventions,
    seed: spec.seed,
    ...extra,
  }
}

const memo = new Map<string, Life>()
const keyOf = (city: string, s: Scenario) =>
  city +
  '|' +
  JSON.stringify([s.persona, s.opportunity, s.home, s.mobility, s.lifestyle, s.disruptions, s.interventions, s.seed, s.days, s.start])
/** Memoised `live`: pure in (metro, scenario), so equal inputs share one result. */
export function simulate(metro: Metro, s: Scenario): Life {
  const k = keyOf(metro.offer.id, s)
  let life = memo.get(k)
  if (life) {
    memo.delete(k)
    memo.set(k, life)
    return life
  }
  life = live(metro, s)
  memo.set(k, life)
  if (memo.size > 80) memo.delete(memo.keys().next().value!)
  return life
}
export function lifeOf(spec: LifeSpec, metro: Metro, extra: Partial<Scenario> = {}) {
  return simulate(metro, scenarioOf(spec, metro, extra))
}
export function listingOf(metro: Metro, spec: LifeSpec): Listing {
  return metro.byId.get(scenarioOf(spec, metro).home as string)!
}

/** The workplace the engine routes this life to: the scenario office, or the person's own office snapped to the streets. */
export function workOf(metro: Metro, spec: LifeSpec) {
  const opp = opportunityById(spec.opportunity)
  return opp ? workplace(metro, opp) : { ...metro.work, snapped: 0 }
}
/** Housing query from the panel's filters; the commute target is always the opportunity's office. */
export interface HomeFilters {
  maxRent: number | null
  kinds: Listing['kind'][]
  minBedrooms: number
  privateOnly: boolean
  furnished: boolean
  parking: boolean
  maxLease: number | null
  limit: number | null
  means: Means
}
export function homeQuery(metro: Metro, spec: LifeSpec, f: HomeFilters): Query {
  return {
    maxRent: f.maxRent ?? undefined,
    kinds: f.kinds.length ? f.kinds : undefined,
    minBedrooms: f.minBedrooms || undefined,
    private: f.privateOnly || undefined,
    furnished: f.furnished || undefined,
    parking: f.parking || undefined,
    maxLease: f.maxLease ?? undefined,
    occupants: occupants(spec.persona),
    commute: { to: workOf(metro, spec).node, means: f.means, at: spec.mobility.depart, maxMinutes: f.limit ?? undefined },
    limit: 24,
  }
}
