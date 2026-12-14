import type { Metro } from '../model/metro'
import type { Disruption, Intervention } from '../model/life'
import { defaultLifestyle, type Lifestyle, type Mobility, type Opportunity, type Persona } from '../model/people'
import type { Means } from '../model/route'
import { cityById, opportunityById } from './catalog'
import { homeTitle } from './format'

/** The life model the session stores. Kept free of the engine so the landing loads without it. */
export interface LifeSpec {
  id: string
  persona: Persona
  opportunity: string
  /** Listing id; null until the city is loaded and a default home is picked. */
  home: string | null
  mobility: Mobility
  lifestyle: Lifestyle
  disruptions: Disruption[]
  interventions: Intervention[]
  seed: number
}
/** model/life's baseSeed: every life starts on the engine's base seed. */
export const BASE_SEED = 128
export const occupants = (p: Persona) => p.household.adults + p.household.children.length
export function defaultMeans(p: Persona): Means {
  return p.owns.car ? 'car' : 'transit'
}
export function defaultMobility(p: Persona, o: Opportunity): Mobility {
  return { means: defaultMeans(p), depart: o.shift - 40, rideHail: false }
}
/** A new life without a home yet; the city screen picks the starting home once the city is loaded. */
export function newLifeSpec(id: string, persona: Persona, opportunity: Opportunity): LifeSpec {
  return {
    id,
    persona,
    opportunity: opportunity.id,
    home: null,
    mobility: defaultMobility(persona, opportunity),
    lifestyle: { ...defaultLifestyle },
    disruptions: [],
    interventions: [],
    seed: BASE_SEED,
  }
}
export const cityOfLife = (spec: LifeSpec) => opportunityById(spec.opportunity)?.city ?? 'seattle'
/** Short identity of a life for headers and comparisons. */
export function lifeLabel(spec: LifeSpec, metro: Metro | null) {
  const opp = opportunityById(spec.opportunity)
  const city = cityById(cityOfLife(spec))
  const home = metro && spec.home ? metro.byId.get(spec.home) : null
  return {
    city: city?.name ?? '',
    role: opp ? opp.title : '',
    employer: opp?.employer ?? '',
    home: home ? homeTitle(home.name) : '',
    homeFull: home?.name ?? '',
  }
}
