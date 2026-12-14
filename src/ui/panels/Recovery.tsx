import { useState } from 'react'
import { LifeBuoy, Plus, X } from 'lucide-react'
import type { Metro } from '../../model/metro'
import { disruptionKinds, interventionKinds, type Disruption, type DisruptionKind, type Life } from '../../model/life'
import type { Recovery, RecoveryPlan } from '../../model/recovery'
import { clockStore, useClock } from '../clock'
import { BalanceChart } from '../charts'
import { How, Money, Notice, Progress, Range, Section, Select } from '../Common'
import { cityOfLife, lifeOf, scenarioOf, type LifeSpec } from '../engine'
import { useJob } from '../jobs'
import { actions } from '../state'
import { pct, usd } from '../format'

const kinds = Object.keys(disruptionKinds) as DisruptionKind[]
const windowed: Partial<Record<DisruptionKind, number>> = {
  'transit-outage': 14,
  storm: 3,
  'heat-wave': 5,
  'delayed-start': 14,
  'roommate-leaves': 30,
  'bike-theft': 3,
  'car-breakdown': 5,
  'paperwork-delay': 21,
  'reduced-hours': 0,
}
const priced: Partial<Record<DisruptionKind, number>> = {
  'repair-bill': 65000,
  'medical-bill': 120000,
  'bike-theft': 45000,
  'car-breakdown': 90000,
}
export function describe(d: Disruption) {
  const k = disruptionKinds[d.kind]
  const bits = [k.label, 'day ' + (d.day + 1)]
  if (d.days) bits.push(d.days + ' days')
  if (d.amount) bits.push(usd(d.amount))
  if (d.share) bits.push('+' + Math.round(d.share * 100) + '%')
  if (d.hours) bits.push(d.hours + ' h/week')
  return bits.join(' · ')
}

export function RecoveryPanel({ spec, metro, life }: { spec: LifeSpec; metro: Metro; life: Life }) {
  const today = useClock((c) => c.day)
  const [kind, setKind] = useState<DisruptionKind>('transit-outage')
  const [day, setDay] = useState(today)
  const [days, setDays] = useState(14)
  const [amount, setAmount] = useState(65000)
  const [share, setShare] = useState(0.1)
  const [hours, setHours] = useState(24)
  const [picked, setPicked] = useState<string | null>(null)
  const baseline = lifeOf({ ...spec, disruptions: [], interventions: [] }, metro)
  const nothing = lifeOf({ ...spec, interventions: [] }, metro)
  const scenario = scenarioOf(spec, metro, { interventions: [] })
  const key = spec.disruptions.length ? JSON.stringify([cityOfLife(spec), scenario.home, spec.persona, spec.mobility, spec.lifestyle, spec.disruptions]) : null
  const job = useJob<Recovery>(key, () => ({ kind: 'recover', city: cityOfLife(spec), scenario, options: { maxPlans: 3 } }), false)
  const pick = (k: DisruptionKind) => {
    setKind(k)
    if (windowed[k] !== undefined) setDays(windowed[k] || 30)
    if (priced[k]) setAmount(priced[k]!)
  }
  const inject = () => {
    const d: Disruption = { kind, day }
    if (windowed[kind]) d.days = days
    if (priced[kind]) d.amount = amount
    if (kind === 'rent-increase') d.share = share
    if (kind === 'reduced-hours') d.hours = hours
    actions.update(spec.id, (l) => ({ ...l, disruptions: [...l.disruptions, d].sort((a, b) => a.day - b.day) }))
    clockStore.set({ day, playing: false })
  }
  const apply = (p: RecoveryPlan) => actions.update(spec.id, (l) => ({ ...l, interventions: [...p.interventions] }))
  const rec = job.value
  const plan = rec?.plans.find((p) => p.id === picked) ?? rec?.plans[0] ?? null
  const impact = [
    ['Cash on day 90', usd(baseline.ledger.closing), usd(nothing.ledger.closing), usd(life.ledger.closing)],
    ['Lowest point', usd(baseline.risk.lowest), usd(nothing.risk.lowest), usd(life.risk.lowest)],
    ['Days below zero', baseline.risk.daysBelowZero, nothing.risk.daysBelowZero, life.risk.daysBelowZero],
    ['Bad-day commute', baseline.metrics.commute.p90 + ' min', nothing.metrics.commute.p90 + ' min', life.metrics.commute.p90 + ' min'],
    ['Late arrivals', baseline.metrics.commute.late, nothing.metrics.commute.late, life.metrics.commute.late],
  ] as const
  const recovered = spec.interventions.length > 0
  return (
    <div className="panel-body">
      <Section title="Break something">
        <div title={disruptionKinds[kind].effect}>
          <Select label="What happens" value={kind} options={kinds.map((k) => ({ value: k, label: disruptionKinds[k].label }))} onChange={pick} />
        </div>

        <Range label="On day" value={day} min={0} max={life.days.length - 1} format={(v) => 'Day ' + (v + 1)} onChange={setDay} />
        {windowed[kind] !== undefined && kind !== 'reduced-hours' && (
          <Range label="Lasting" value={days} min={1} max={60} format={(v) => v + ' days'} onChange={setDays} />
        )}
        {priced[kind] && <Money label="Cost" cents={amount} onChange={setAmount} />}
        {kind === 'rent-increase' && <Range label="Increase" value={share} min={0.02} max={0.4} step={0.01} format={(v) => '+' + Math.round(v * 100) + '%'} onChange={setShare} />}
        {kind === 'reduced-hours' && <Range label="Hours per week" value={hours} min={8} max={36} format={(v) => v + ' h'} onChange={setHours} />}
        <button className="primary" onClick={inject}>
          <Plus size={16} aria-hidden="true" /> Inject on day {day + 1}
        </button>
      </Section>
      {spec.disruptions.length > 0 && (
        <>
          <Section title="Active disruptions">
            <ul className="tags">
              {spec.disruptions.map((d, i) => (
                <li key={i} className="tag warn">
                  <button className="link" onClick={() => clockStore.set({ day: d.day, playing: false })}>
                    {describe(d)}
                  </button>
                  <button
                    className="icon"
                    aria-label={'Remove ' + describe(d)}
                    onClick={() => actions.update(spec.id, (l) => ({ ...l, disruptions: l.disruptions.filter((_, k) => k !== i), interventions: [] }))}
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <div className="hero-block">
            <p className={'figure' + (nothing.ledger.closing < 0 ? ' bad' : '')}>{usd(nothing.ledger.closing)}</p>
            <p className="hero-sub">
              on day {life.days.length}, instead of {usd(baseline.ledger.closing)}
            </p>
          </div>
          <Section title="Recovery plans">
            <button className="primary wide" onClick={() => job.run()} disabled={job.status === 'running'}>
              <LifeBuoy size={16} aria-hidden="true" /> {rec ? 'Search again' : 'Find recovery plans'}
            </button>
            {job.status === 'running' && <Progress note={job.progress?.note ?? 'Searching'} />}
            {job.status === 'error' && <Notice tone="warn">The recovery planner did not finish: {job.error}</Notice>}
            {rec && !job.fresh && job.status !== 'running' && <Notice>These plans are for an earlier disruption. Search again.</Notice>}
            {rec && (
              <>
                {rec.plans.length === 0 ? (
                  <Notice>
                    <strong>No recovery needed.</strong> {rec.message}
                  </Notice>
                ) : rec.fullRecovery ? (
                  <p className="hint">
                    {rec.message}
                    {rec.broken.length > 0 && ' Doing nothing breaks: ' + rec.broken.join('; ') + '.'}
                  </p>
                ) : (
                  <Notice tone="warn">
                    <strong>No plan the planner tried fully fixes this.</strong> {rec.message} These are the closest of the {rec.searched} it
                    searched.
                  </Notice>
                )}
                <How title="How the plans are found">
                  <p>
                    The planner simulated {rec.searched} plans of up to three changes, each over the whole season, in{' '}
                    {(rec.ms / 1000).toFixed(1)} s. Plans that restore every limit come first, then those that cost your life the least. Each is
                    run again on other simulated seasons; “holds” says in how many it still works.
                  </p>
                </How>
                <ol className="plans">
                  {rec.plans.map((p) => (
                    <li key={p.id} className={p.id === plan?.id ? 'on' : ''}>
                      <button className="plan-head" onClick={() => setPicked(p.id)} aria-pressed={p.id === plan?.id}>
                        <span className="rank">{p.rank}</span>
                        <span>
                          {p.steps.map((s) => s.label).join(' + ')}
                          <small>
                            {p.restores ? 'Restores your limits' : 'Partly recovers'}, keeps {usd(p.outcome.money)}, holds in{' '}
                            {pct(p.robustness.restored)} of {p.robustness.seeds} seasons
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                {plan && (
                  <div className="choice-card">
                    <p className="why">{plan.reason}</p>
                    <ol className="steps">
                      {plan.steps.map((s, i) => (
                        <li key={i}>
                          <span className="when">Day {s.day + 1}</span>
                          <span>
                            {s.label}
                            <small>
                              {s.detail}
                              {s.cost ? ', ' + usd(s.cost) : ''}. {interventionKinds[s.kind].effect}
                            </small>
                          </span>
                        </li>
                      ))}
                    </ol>
                    <table className="data compare">
                      <thead>
                        <tr>
                          <th />
                          <th className="num">Do nothing</th>
                          <th className="num">This plan</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row">Money kept</th>
                          <td className="num muted">{usd(rec.nothing.money)}</td>
                          <td className="num">{usd(plan.outcome.money)}</td>
                        </tr>
                        <tr>
                          <th scope="row">Lowest balance</th>
                          <td className="num muted">{usd(rec.nothing.lowest)}</td>
                          <td className="num">{usd(plan.outcome.lowest)}</td>
                        </tr>
                        <tr>
                          <th scope="row">Days below zero</th>
                          <td className="num muted">{rec.nothing.daysBelowZero}</td>
                          <td className="num">{plan.outcome.daysBelowZero}</td>
                        </tr>
                        <tr>
                          <th scope="row">Bad-day commute</th>
                          <td className="num muted">{rec.nothing.commuteP90} min</td>
                          <td className="num">{plan.outcome.commuteP90} min</td>
                        </tr>
                      </tbody>
                    </table>
                    {plan.violations.length > 0 && <Notice tone="warn">Still breaks: {plan.violations.join('; ')}</Notice>}
                    <button className="primary" onClick={() => apply(plan)}>
                      Apply this plan
                    </button>
                  </div>
                )}
              </>
            )}
          </Section>
          <How title="What it does">
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Impact of the disruption">
              <table className="data compare">
                <thead>
                  <tr>
                    <th />
                    <th className="num">Undisrupted</th>
                    <th className="num">Disrupted</th>
                    {recovered && <th className="num">With recovery</th>}
                  </tr>
                </thead>
                <tbody>
                  {impact.map(([label, a, b, c]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td className="num muted">{a}</td>
                      <td className="num">{b}</td>
                      {recovered && <td className="num strong">{c}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <BalanceChart
              life={life}
              band={null}
              compare={{ values: baseline.days.map((d) => d.balance), label: 'Undisrupted' }}
              onPick={(d) => clockStore.set({ day: d, playing: false })}
              height={160}
            />
          </How>
        </>
      )}
      {recovered && (
        <Section title="Applied interventions">
          <ul className="tags">
            {spec.interventions.map((iv, i) => (
              <li key={i} className="tag on">
                {interventionKinds[iv.kind].label} · day {iv.day + 1}
              </li>
            ))}
          </ul>
          <button className="link" onClick={() => actions.update(spec.id, (l) => ({ ...l, interventions: [] }))}>
            Remove the recovery plan
          </button>
        </Section>
      )}
    </div>
  )
}
