import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { Opportunity, Persona } from '../model/people'
import { cities, cityById, opportunities } from './catalog'
export { draftOpportunity } from './draft'
import { Check, Money, Notice, Range, Segmented, Select } from './Common'
import { lifeOf, newLife, useMetro } from './engine'
import { clock, pct, usd } from './format'
import { OfficePicker } from './OfficePicker'

/** Every field of the engine's Opportunity model the simulation reads. The office is the city scenario's office:
 * the engine does not route to a custom address yet. */
export function OpportunityEditor({
  value,
  persona,
  onSave,
  onDelete,
  onCancel,
}: {
  value: Opportunity
  persona: Persona
  onSave: (o: Opportunity, explore: boolean) => void
  onDelete?: () => void
  onCancel: () => void
}) {
  const [o, setO] = useState(value)
  const set = (change: (x: Opportunity) => void) =>
    setO((x) => {
      const next = structuredClone(x)
      change(next)
      return next
    })
  const city = cityById(o.city)
  const { metro } = useMetro(o.city)
  const preview = useMemo(() => {
    if (!metro) return null
    // the draft is not saved yet, so it goes to the engine directly rather than through the catalogue
    const spec = newLife('preview', persona, o, metro)
    return lifeOf(spec, metro, { opportunity: o })
  }, [metro, persona, o])
  const valid = o.employer.trim() && o.title.trim() && (o.pay.kind === 'hourly' ? o.pay.rate > 0 : o.pay.annual > 0)
  return (
    <form
      className="opp-editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave(o, true)
      }}
    >
      <div className="builder">
        <div className="builder-form persona-editor">
          <fieldset>
            <legend>The offer</legend>
            <div className="two">
              <div className="field">
                <label htmlFor="op-employer">Employer</label>
                <input id="op-employer" required value={o.employer} maxLength={60} onChange={(e) => set((x) => void (x.employer = e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="op-title">Role</label>
                <input id="op-title" required value={o.title} maxLength={60} onChange={(e) => set((x) => void (x.title = e.target.value))} />
              </div>
              <Select
                label="City"
                value={o.city}
                options={cities.map((c) => ({ value: c.id, label: c.name }))}
                onChange={(v) =>
                  set((x) => {
                    const base = opportunities.find((b) => b.city === v)!
                    x.city = base.city
                    x.office = base.office
                    x.setup = base.setup
                  })
                }
              />
              <div className="field">
                <label htmlFor="op-start">First workday</label>
                <input id="op-start" type="date" required value={o.start} onChange={(e) => e.target.value && set((x) => void (x.start = e.target.value))} />
              </div>
            </div>
          </fieldset>
          <fieldset>
            <legend>Office</legend>
            {metro ? (
              <OfficePicker metro={metro} office={o.office} employer={o.employer} onChange={(p) => set((x) => void (x.office = p))} />
            ) : (
              <p className="muted">Loading {city?.name}…</p>
            )}
          </fieldset>
          <fieldset>
            <legend>Pay</legend>
            <Segmented
              label="Paid"
              value={o.pay.kind}
              options={[
                { value: 'hourly', label: 'By the hour' },
                { value: 'salary', label: 'Salary' },
              ]}
              onChange={(v) =>
                set((x) => {
                  x.pay = v === 'hourly' ? { kind: 'hourly', rate: 4000 } : { kind: 'salary', annual: 12000000 }
                })
              }
            />
            <div className="two">
              {o.pay.kind === 'hourly' ? (
                <Money label="Hourly rate" cents={o.pay.rate} step={1} onChange={(c) => set((x) => void (x.pay = { kind: 'hourly', rate: c }))} />
              ) : (
                <Money label="Annual salary" cents={o.pay.annual} step={1000} onChange={(c) => set((x) => void (x.pay = { kind: 'salary', annual: c }))} />
              )}
              <Select
                label="Paid"
                value={o.frequency}
                options={[
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'biweekly', label: 'Every two weeks' },
                  { value: 'semimonthly', label: 'Twice a month' },
                  { value: 'monthly', label: 'Monthly' },
                ]}
                onChange={(v) => set((x) => void (x.frequency = v))}
              />
              <Money label="Relocation stipend (first paycheck)" cents={o.stipend} step={100} onChange={(c) => set((x) => void (x.stipend = c))} />
              <Money label="Household setup on arrival" cents={o.setup} step={50} onChange={(c) => set((x) => void (x.setup = c))} />
            </div>
          </fieldset>
          <fieldset>
            <legend>Time</legend>
            <div className="two">
              <Range label="Hours a week" value={o.hoursPerWeek} min={8} max={60} format={(v) => v + ' h'} onChange={(v) => set((x) => void (x.hoursPerWeek = v))} />
              <Range label="Days a week" value={o.daysPerWeek} min={1} max={7} format={(v) => v + ' days'} onChange={(v) => set((x) => void (x.daysPerWeek = v))} />
              <Range label="Shift starts" value={o.shift} min={300} max={720} step={15} format={clock} onChange={(v) => set((x) => void (x.shift = v))} />
              <Range
                label="Remote days a week"
                value={o.remoteDays}
                min={0}
                max={Math.min(5, o.daysPerWeek)}
                format={(v) => (v ? v + ' days' : 'None')}
                onChange={(v) => set((x) => void (x.remoteDays = v))}
              />
            </div>
            <Check
              label="Open-ended"
              hint="No end date; the simulation still covers 90 days"
              checked={o.duration === null}
              onChange={(v) => set((x) => void (x.duration = v ? null : 90))}
            />
            {o.duration !== null && (
              <Range label="Length" value={o.duration} min={14} max={365} format={(v) => v + ' days'} onChange={(v) => set((x) => void (x.duration = v))} />
            )}
          </fieldset>
          <fieldset>
            <legend>Benefits</legend>
            <div className="two">
              <Money label="Health premium you pay, a month (pre-tax)" cents={o.benefits.health} step={10} onChange={(c) => set((x) => void (x.benefits.health = c))} />
              <Money label="Transit subsidy, a month" cents={o.benefits.transit} step={10} onChange={(c) => set((x) => void (x.benefits.transit = c))} />
              <Range
                label="401(k) deferral (pre-tax)"
                value={o.benefits.retirement}
                min={0}
                max={0.2}
                step={0.01}
                format={(v) => pct(v)}
                onChange={(v) => set((x) => void (x.benefits.retirement = v))}
              />
            </div>
          </fieldset>
        </div>
        <aside className="effect">
          <h3>This season</h3>
          <p className="hint">Simulated by the engine with your profile and the starting home for this offer.</p>
          {preview ? (
            <table className="data compare">
              <tbody>
                <tr>
                  <th scope="row">Gross pay</th>
                  <td className="num">{usd(preview.metrics.income.gross)}</td>
                </tr>
                <tr>
                  <th scope="row">Taxes withheld</th>
                  <td className="num">{usd(preview.metrics.taxes.withheld)}</td>
                </tr>
                <tr>
                  <th scope="row">Cash on day 90</th>
                  <td className={'num' + (preview.ledger.closing < 0 ? ' bad' : '')}>{usd(preview.ledger.closing)}</td>
                </tr>
                <tr>
                  <th scope="row">Lowest point</th>
                  <td className={'num' + (preview.risk.lowest < 0 ? ' bad' : '')}>{usd(preview.risk.lowest)}</td>
                </tr>
                <tr>
                  <th scope="row">Bad-day commute</th>
                  <td className="num">{preview.metrics.commute.p90} min</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="muted">Loading {city?.name}…</p>
          )}
          <Notice>Your own opportunity stays in this browser tab. Nothing is sent anywhere.</Notice>
        </aside>
      </div>
      <div className="form-actions">
        {onDelete && (
          <button type="button" className="ghost danger" onClick={onDelete}>
            <Trash2 size={16} /> Delete
          </button>
        )}
        <span className="grow" />
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="ghost" disabled={!valid} onClick={() => onSave(o, false)}>
          Save
        </button>
        <button type="submit" className="primary" disabled={!valid}>
          Save and explore
        </button>
      </div>
    </form>
  )
}
