import type { Obligation, Persona } from '../model/people'
import { presets } from './state'
import { usd } from './format'

export const visas: Persona['status']['visa'][] = ['citizen', 'permanent', 'F-1', 'J-1', 'H-1B', 'other']
export const visaNames: Record<Persona['status']['visa'], string> = {
  citizen: 'US citizen',
  permanent: 'Permanent resident',
  'F-1': 'F-1 student',
  'J-1': 'J-1 exchange visitor',
  'H-1B': 'H-1B worker',
  other: 'Other status',
}
export const obligationKinds: Obligation['kind'][] = ['remittance', 'loan', 'support', 'tuition', 'subscription', 'other']
export const obligationNames: Record<Obligation['kind'], string> = {
  remittance: 'Remittance',
  loan: 'Loan',
  support: 'Support',
  tuition: 'Tuition',
  subscription: 'Subscription',
  other: 'Other',
}
export const visaName = (v: Persona['status']['visa']) => visaNames[v]
export const monthly = (p: Persona) => p.obligations.reduce((s, o) => s + (o.every === 'month' ? o.amount : Math.round((o.amount * 52) / 12)), 0)

/** One line that says who this is, built only from the persona's fields. */
export function personaLine(p: Persona) {
  const h = p.household
  const bits = [
    h.adults + ' adult' + (h.adults > 1 ? 's' : '') + (h.children.length ? ', ' + h.children.length + ' child' + (h.children.length > 1 ? 'ren' : '') : ''),
    visaNames[p.status.visa] + (p.status.authorisation ? ' (' + p.status.authorisation + ')' : ''),
    p.status.resident ? 'tax resident' : 'nonresident for tax',
    usd(p.savings) + ' saved',
  ]
  if (monthly(p)) bits.push(usd(monthly(p)) + '/mo committed')
  return bits.join(' · ')
}
export const presetOf = (p: Persona) => presets.find((q) => JSON.stringify(q) === JSON.stringify(p))

export function PresetPicker({ persona, onPick }: { persona: Persona; onPick: (p: Persona, base: string) => void }) {
  const exact = presetOf(persona)
  return (
    <div className="presets" role="group" aria-label="Quick starts">
      {presets.map((p) => (
        <button key={p.id} type="button" aria-pressed={exact?.id === p.id} onClick={() => onPick(structuredClone(p), p.id)} title={p.summary}>
          {p.label}
        </button>
      ))}
    </div>
  )
}
