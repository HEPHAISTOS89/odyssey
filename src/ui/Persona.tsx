import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { Metro } from '../model/metro'
import type { Obligation, Persona } from '../model/people'
import { Check, Money, Range, Segmented, Select } from './Common'
import { lifeOf, type LifeSpec } from './engine'
import { presets } from './state'
import { PresetPicker, obligationKinds, obligationNames, presetOf, visaNames, visas } from './persona-line'

export { PresetPicker, personaLine, visaName } from './persona-line'
import { creditTerms } from '../model/rules'
import { clock, duration, pct, usd, weekday } from './format'

/** Friendly names for the fields a change touched. */
function changes(a: Persona, b: Persona) {
  const out: string[] = []
  const check = (name: string, x: unknown, y: unknown) => JSON.stringify(x) !== JSON.stringify(y) && out.push(name)
  check('adults', a.household.adults, b.household.adults)
  check('children', a.household.children, b.household.children)
  check('partner’s wages', a.household.partnerIncome, b.household.partnerIncome)
  check('visa status', a.status.visa, b.status.visa)
  check('tax residency', a.status.resident, b.status.resident)
  check('filing status', a.status.filing, b.status.filing)
  check('FICA exemption', a.status.ficaExempt, b.status.ficaExempt)
  check('tax treaty', a.status.treaty, b.status.treaty)
  check('work authorisation', a.status.authorisation, b.status.authorisation)
  check('credit history', a.credit.history, b.credit.history)
  check('credit score', a.credit.score, b.credit.score)
  check('savings', a.savings, b.savings)
  check('earlier wages', a.priorIncome, b.priorIncome)
  check('obligations', a.obligations, b.obligations)
  check('car', a.owns.car, b.owns.car)
  check('bike', a.owns.bike, b.owns.bike)
  check('health coverage', a.health, b.health)
  check('habits', a.habits, b.habits)
  return out
}

/** The engine's answer to "what does this change?": the same life simulated with the profile before and after. */
export function Effect({ before, after, spec, metro, title }: { before: Persona; after: Persona; spec: LifeSpec | null; metro: Metro | null; title?: string }) {
  const changed = changes(before, after)
  const rows = useMemo(() => {
    if (!spec || !metro || !spec.home) return null
    const a = lifeOf({ ...spec, persona: before }, metro),
      b = lifeOf({ ...spec, persona: after }, metro)
    const line = (label: string, x: number, y: number, fmt: (v: number) => string, good: 'up' | 'down') => {
      const d = y - x
      const tone = d === 0 ? '' : (d > 0) === (good === 'up') ? 'good' : 'bad'
      return { label, now: fmt(y), delta: d === 0 ? '—' : (d > 0 ? '+' : '−') + fmt(Math.abs(d)).replace('−', ''), tone }
    }
    return [
      line('Cash on day 90', a.ledger.closing, b.ledger.closing, (v) => usd(v), 'up'),
      line('Lowest point', a.risk.lowest, b.risk.lowest, (v) => usd(v), 'up'),
      line('Days below zero', a.risk.daysBelowZero, b.risk.daysBelowZero, String, 'down'),
      line('Taxes withheld', a.metrics.taxes.withheld, b.metrics.taxes.withheld, (v) => usd(v), 'down'),
      line('Free time a day', Math.round(a.metrics.wellbeing.freeMinutes), Math.round(b.metrics.wellbeing.freeMinutes), duration, 'up'),
    ]
  }, [before, after, spec, metro])
  return (
    <aside className="effect" aria-live="polite">
      <h3>What this changes</h3>
      <p className="hint">{title ?? 'Simulated by the engine for the same opportunity, home and plan.'}</p>
      {changed.length === 0 ? <p className="muted">Nothing changed yet. Every field below is read by the engine.</p> : <p className="small">Changed: {changed.join(', ')}.</p>}
      {rows ? (
        <table className="data compare">
          <thead>
            <tr>
              <th />
              <th className="num">Now</th>
              <th className="num">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td className="num">{r.now}</td>
                <td className={'num ' + r.tone}>{r.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Loading the city to simulate…</p>
      )}
    </aside>
  )
}

/** What the engine's credit rules (rules.ts CREDIT) do at move-in for this profile. */
function CreditLine({ persona }: { persona: Persona }) {
  const t = creditTerms(persona)
  const bits = [
    t.extraDepositMonths ? '+' + t.extraDepositMonths + ' month of rent as deposit where deposits are not capped' : 'no extra deposit',
    t.guarantor ? 'a guarantor fee where deposits are capped' : null,
    t.applications === 1 ? 'approved on the first application' : t.applications + ' paid applications before approval',
  ].filter(Boolean)
  return (
    <p className="credit-line" aria-live="polite">
      <span className={'tag ' + (t.tier === 'none' || t.tier === 'poor' ? 'warn' : 'on')}>{t.tier === 'none' ? 'No US credit' : 'Credit: ' + t.tier}</span> At move-in:{' '}
      {bits.join(', ')}. Authored assumption.
    </p>
  )
}

/** Every field of the open persona model; the presets are only quick starts that fill it. */
export function PersonaEditor({
  persona,
  onChange,
  base,
  onReset,
}: {
  persona: Persona
  onChange: (p: Persona) => void
  base?: string
  onReset?: () => void
}) {
  const set = (change: (p: Persona) => void) => {
    const next = structuredClone(persona)
    change(next)
    if (!presetOf(next) && next.id !== 'custom') {
      next.id = 'custom'
      if (!next.label.endsWith('(edited)')) next.label = next.label + ' (edited)'
    }
    onChange(next)
  }
  const h = persona.household,
    st = persona.status,
    hb = persona.habits
  const basePreset = presets.find((p) => p.id === base)
  return (
    <div className="persona-editor">
      <fieldset>
        <legend>Profile</legend>
        <div className="two">
          <div className="field">
            <label htmlFor="pf-label">Name</label>
            <input id="pf-label" value={persona.label} maxLength={60} onChange={(e) => set((p) => void (p.label = e.target.value))} />
          </div>
          {basePreset && onReset && (
            <button type="button" className="ghost reset" onClick={onReset}>
              <RotateCcw size={16} /> Reset to “{basePreset.label}”
            </button>
          )}
        </div>
      </fieldset>
      <fieldset>
        <legend>Household</legend>
        <Segmented
          label="Adults"
          value={h.adults}
          options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))}
          onChange={(v) => set((p) => void (p.household.adults = v))}
        />
        <div className="field">
          <span className="field-label">Children living with you (ages)</span>
          <div className="chips-edit">
            {h.children.map((age, i) => (
              <span className="chip-edit" key={i}>
                <input
                  type="number"
                  min={0}
                  max={17}
                  value={age}
                  aria-label={'Age of child ' + (i + 1)}
                  onChange={(e) => set((p) => void (p.household.children[i] = Math.max(0, Math.min(17, Number(e.target.value)))))}
                />
                <button type="button" className="icon" aria-label={'Remove child ' + (i + 1)} onClick={() => set((p) => void p.household.children.splice(i, 1))}>
                  <Trash2 size={16} />
                </button>
              </span>
            ))}
            <button type="button" className="ghost" onClick={() => set((p) => void p.household.children.push(5))}>
              <Plus size={16} /> Add a child
            </button>
          </div>
          <p className="hint">Children add childcare and school trips to the schedule and the budget.</p>
        </div>
        <Money
          label="Partner’s annual wages (joint filing)"
          cents={h.partnerIncome}
          step={1000}
          onChange={(c) => set((p) => void (p.household.partnerIncome = c))}
        />
      </fieldset>
      <fieldset>
        <legend>Visa and tax status</legend>
        <div className="two">
          <Select label="Status" value={st.visa} options={visas.map((v) => ({ value: v, label: visaNames[v] }))} onChange={(v) => set((p) => void (p.status.visa = v))} />
          <Select
            label="Filing status"
            value={st.filing}
            options={[
              { value: 'single', label: 'Single' },
              { value: 'joint', label: 'Married filing jointly' },
              { value: 'head', label: 'Head of household' },
            ]}
            onChange={(v) => set((p) => void (p.status.filing = v))}
          />
          <Select
            label="Work authorisation"
            value={st.authorisation ?? 'none'}
            options={[
              { value: 'none', label: 'Not needed' },
              { value: 'CPT', label: 'CPT' },
              { value: 'OPT', label: 'OPT' },
            ]}
            onChange={(v) => set((p) => void (p.status.authorisation = v === 'none' ? null : (v as 'CPT' | 'OPT')))}
          />
          <Select
            label="US credit history"
            value={persona.credit.history}
            options={[
              { value: 'none', label: 'None' },
              { value: 'thin', label: 'Thin' },
              { value: 'fair', label: 'Fair' },
              { value: 'good', label: 'Good' },
            ]}
            onChange={(v) => set((p) => void (p.credit.history = v))}
          />
        </div>
        <div className="field">
          <label htmlFor="pf-score">Credit score</label>
          <input
            id="pf-score"
            type="number"
            min={300}
            max={850}
            placeholder="No score"
            disabled={persona.credit.history === 'none'}
            value={persona.credit.score ?? ''}
            onChange={(e) =>
              set((p) => void (p.credit.score = e.target.value === '' ? null : Math.max(300, Math.min(850, Math.round(Number(e.target.value))))))
            }
          />
        </div>
        <CreditLine persona={persona} />
        <Check label="Resident for US tax purposes" checked={st.resident} onChange={(v) => set((p) => void (p.status.resident = v))} />
        <Check
          label="Student FICA exemption"
          hint="Nonresident F-1/J-1 students (IRC §3121(b)(19))"
          checked={st.ficaExempt}
          onChange={(v) => set((p) => void (p.status.ficaExempt = v))}
        />
        <Check label="India tax treaty (students)" checked={st.treaty === 'india'} onChange={(v) => set((p) => void (p.status.treaty = v ? 'india' : null))} />
      </fieldset>
      <fieldset>
        <legend>Money</legend>
        <div className="two">
          <Money label="Savings on arrival" cents={persona.savings} step={100} onChange={(c) => set((p) => void (p.savings = c))} />
          <Money label="Wages earlier this year" cents={persona.priorIncome} step={500} onChange={(c) => set((p) => void (p.priorIncome = c))} />
        </div>
        <div className="field">
          <span className="field-label">Recurring obligations</span>
          {persona.obligations.length === 0 && <p className="muted">None.</p>}
          <ul className="obligations">
            {persona.obligations.map((o, i) => (
              <li key={i}>
                <select aria-label={'Obligation ' + (i + 1) + ' kind'} value={o.kind} onChange={(e) => set((p) => void (p.obligations[i].kind = e.target.value as Obligation['kind']))}>
                  {obligationKinds.map((k) => (
                    <option key={k} value={k}>
                      {obligationNames[k]}
                    </option>
                  ))}
                </select>
                <input aria-label={'Obligation ' + (i + 1) + ' label'} value={o.label} onChange={(e) => set((p) => void (p.obligations[i].label = e.target.value))} />
                <div className="money-input">
                  <span aria-hidden="true">$</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={'Obligation ' + (i + 1) + ' amount in dollars'}
                    value={Math.round(o.amount / 100)}
                    onChange={(e) => set((p) => void (p.obligations[i].amount = Math.max(0, Math.round(Number(e.target.value) * 100))))}
                  />
                </div>
                <select
                  aria-label={'Obligation ' + (i + 1) + ' frequency'}
                  value={o.every}
                  onChange={(e) =>
                    set((p) => {
                      p.obligations[i].every = e.target.value as Obligation['every']
                      p.obligations[i].on = p.obligations[i].every === 'week' ? Math.min(6, p.obligations[i].on) : Math.max(1, p.obligations[i].on)
                    })
                  }
                >
                  <option value="month">monthly</option>
                  <option value="week">weekly</option>
                </select>
                <select
                  aria-label={'Obligation ' + (i + 1) + ' due'}
                  value={o.on}
                  onChange={(e) => set((p) => void (p.obligations[i].on = Number(e.target.value)))}
                >
                  {o.every === 'week'
                    ? [0, 1, 2, 3, 4, 5, 6].map((d) => (
                        <option key={d} value={d}>
                          {weekday(d)}
                        </option>
                      ))
                    : Array.from({ length: 28 }, (_, d) => d + 1).map((d) => (
                        <option key={d} value={d}>
                          day {d}
                        </option>
                      ))}
                </select>
                <button type="button" className="icon" aria-label={'Remove ' + o.label} onClick={() => set((p) => void p.obligations.splice(i, 1))}>
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="ghost"
            onClick={() => set((p) => void p.obligations.push({ kind: 'remittance', label: 'Support to family', amount: 15000, every: 'month', on: 15 }))}
          >
            <Plus size={16} /> Add an obligation
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Owns and coverage</legend>
        <div className="check-row">
          <Check label="Owns a car" checked={persona.owns.car} onChange={(v) => set((p) => void (p.owns.car = v))} />
          <Check label="Owns a bike" checked={persona.owns.bike} onChange={(v) => set((p) => void (p.owns.bike = v))} />
        </div>
        <Select
          label="Health coverage"
          value={persona.health}
          options={[
            { value: 'employer', label: 'Employer plan' },
            { value: 'student', label: 'Student plan' },
            { value: 'parent', label: 'Parent’s plan' },
            { value: 'marketplace', label: 'Marketplace plan' },
          ]}
          onChange={(v) => set((p) => void (p.health = v))}
        />
      </fieldset>
      <fieldset>
        <legend>Habits</legend>
        <div className="two">
          <Range label="Sleep need" value={hb.sleep} min={360} max={600} step={15} format={(v) => duration(v)} onChange={(v) => set((p) => void (p.habits.sleep = v))} />
          <Range label="Wake on free days" value={hb.wake} min={300} max={660} step={15} format={clock} onChange={(v) => set((p) => void (p.habits.wake = v))} />
          <Range label="Exercise" value={hb.exercise} min={0} max={7} format={(v) => v + ' a week'} onChange={(v) => set((p) => void (p.habits.exercise = v))} />
          <Range label="Evenings with friends" value={hb.social} min={0} max={6} format={(v) => v + ' a week'} onChange={(v) => set((p) => void (p.habits.social = v))} />
          <Range label="Groceries" value={hb.groceryEvery} min={2} max={14} format={(v) => 'every ' + v + ' days'} onChange={(v) => set((p) => void (p.habits.groceryEvery = v))} />
          <Range label="Lunches bought" value={hb.lunchOut} min={0} max={1} step={0.05} format={(v) => pct(v)} onChange={(v) => set((p) => void (p.habits.lunchOut = v))} />
        </div>
      </fieldset>
    </div>
  )
}

/** The whole builder: quick starts, the form, and the engine's readout of what changed since it opened. */
export function ProfileBuilder({
  persona,
  base,
  onChange,
  spec,
  metro,
  previewTitle,
}: {
  persona: Persona
  base: string
  onChange: (p: Persona, base?: string) => void
  spec: LifeSpec | null
  metro: Metro | null
  previewTitle?: string
}) {
  const [before] = useState(persona)
  return (
    <div className="builder">
      <div className="builder-form">
        <div className="quick">
          <span className="field-label">Quick starts fill the form; change anything after.</span>
          <PresetPicker persona={persona} onPick={(p, id) => onChange(p, id)} />
        </div>
        <PersonaEditor
          persona={persona}
          base={base}
          onChange={(p) => onChange(p)}
          onReset={() => {
            const p = presets.find((x) => x.id === base)
            if (p) onChange(structuredClone(p), base)
          }}
        />
      </div>
      <Effect before={before} after={persona} spec={spec} metro={metro} title={previewTitle} />
    </div>
  )
}
