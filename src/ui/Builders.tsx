import { useState } from 'react'
import type { Opportunity, Persona } from '../model/people'
import { opportunities } from './catalog'
import { defaultHome, newLife, useMetro } from './engine'
import { ProfileBuilder } from './Persona'
import { actions } from './state'

/** The builder on the landing previews its effect on the selected city's first opportunity. */
export function LandingBuilder({ city, customs, persona, base }: { city: string; customs: Opportunity[]; persona: Persona; base: string }) {
  const { metro } = useMetro(city)
  const opp = customs.find((o) => o.city === city) ?? opportunities.find((o) => o.city === city)!
  const [spec] = useState(() => newLife('preview', persona, opp, null))
  const ready = metro ? { ...spec, home: spec.home ?? defaultHome(metro, persona, spec.mobility, opp) } : null
  return (
    <ProfileBuilder
      persona={persona}
      base={base}
      onChange={(p, b) => actions.persona(p, b)}
      spec={ready}
      metro={metro}
      previewTitle={'Simulated for ' + opp.title + ' at ' + opp.employer + ', with the same home and plan.'}
    />
  )
}
