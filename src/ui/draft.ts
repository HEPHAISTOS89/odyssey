import type { Opportunity } from '../model/people'
import { opportunities } from './catalog'

/** A new opportunity starts from the city's catalogue internship, renamed so it is plainly the person's own. */
export function draftOpportunity(city: string): Opportunity {
  const base = opportunities.find((o) => o.city === city) ?? opportunities[0]
  return {
    ...structuredClone(base),
    id: 'custom-' + Date.now().toString(36),
    city: base.city,
    title: 'My role',
    employer: 'My employer',
  }
}
