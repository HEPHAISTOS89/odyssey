import type { Opportunity } from '../model/people'
import { cities as catalogue, opportunities as all, type CityEntry } from '../model/cities'

/** The cities and opportunities the interface offers: the catalogue (src/model/cities.ts, fictional employers) plus
 * the person's own opportunities, kept in the session. Catalogue order is also the globe's pin order. */
export type { CityEntry }
export const cities: CityEntry[] = catalogue
const builtIn: Opportunity[] = all.filter((o) => cities.some((c) => c.id === o.city))
let customs: Opportunity[] = []
/** Replaces the person's own opportunities (called by the session store). */
export function setCustoms(list: Opportunity[]) {
  customs = list
}
export const isCustom = (id: string) => id.startsWith('custom-')
export const allOpportunities = () => [...builtIn, ...customs]
/** Kept for modules that read the list once; prefer allOpportunities() where customs matter. */
export const opportunities = builtIn
export const cityById = (id: string) => cities.find((c) => c.id === id)
export const cityIndex = (id: string) => cities.findIndex((c) => c.id === id)
export const opportunityById = (id: string) => customs.find((o) => o.id === id) ?? builtIn.find((o) => o.id === id)
export const pay = (o: Opportunity) =>
  o.pay.kind === 'hourly'
    ? '$' + (o.pay.rate / 100).toFixed(o.pay.rate % 100 ? 2 : 0) + ' / hr'
    : '$' + Math.round(o.pay.annual / 100000) + 'k / yr'
export const term = (o: Opportunity) => (o.duration ? o.duration + '-day ' + (o.pay.kind === 'hourly' ? 'internship' : 'contract') : 'Full-time')
