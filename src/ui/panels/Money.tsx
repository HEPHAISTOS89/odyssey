import { useMemo, useState } from 'react'
import type { Metro } from '../../model/metro'
import { disruptionKinds, type Ensemble, type Life } from '../../model/life'
import { ENGINE_ASSUMPTIONS } from '../../model/rules'
import { HAZARDS } from '../../model/hazards'
import { assumptions, inflows, reconcile, type Category } from '../../model/finance'
import { BalanceChart, Facts } from '../charts'
import { clockStore, useClock } from '../clock'
import { CircleCheck, CircleAlert } from 'lucide-react'
import { Check, How, Notice, Progress, Section, Stat } from '../Common'
import { cityOfLife, scenarioOf, type LifeSpec } from '../engine'
import { useJob } from '../jobs'
import { dateLabel, pct, usd } from '../format'

const catNames: Partial<Record<Category, string>> = {
  wages: 'Wages',
  stipend: 'Relocation stipend',
  side: 'Side income',
  loan: 'Loan received',
  'deposit-return': 'Deposit returned',
  federal: 'Federal income tax',
  fica: 'Social Security and Medicare',
  'state-tax': 'State income tax',
  'local-tax': 'City income tax',
  payroll: 'State payroll programmes',
  benefits: 'Pre-tax benefits',
  rent: 'Rent',
  deposit: 'Security deposit',
  move: 'Household setup',
  fees: 'Fees',
  utilities: 'Utilities',
  internet: 'Internet',
  phone: 'Phone',
  insurance: 'Renter’s insurance',
  health: 'Health insurance',
  groceries: 'Groceries',
  dining: 'Meals out',
  fun: 'Evenings out',
  fitness: 'Fitness',
  transport: 'Transport',
  car: 'Car',
  bike: 'Bike',
  childcare: 'Childcare',
  obligations: 'Obligations',
  incidentals: 'Incidentals',
  repairs: 'Repairs',
  medical: 'Medical',
}
const taxCats: Category[] = ['federal', 'fica', 'state-tax', 'local-tax', 'payroll', 'benefits']
export const catName = (c: Category) => catNames[c] ?? c

export function useEnsemble(spec: LifeSpec, metro: Metro, hazards: boolean) {
  const scenario = scenarioOf(spec, metro)
  const key = JSON.stringify([cityOfLife(spec), scenario.home, spec.persona, spec.mobility, spec.lifestyle, spec.disruptions, spec.interventions, spec.opportunity, hazards])
  return useJob<Ensemble>(key, () => ({ kind: 'ensemble', city: cityOfLife(spec), scenario, count: 64, hazards }))
}

/** Why cash goes below zero and when it recovers, read from the ledger and the daily balances. */
function Dip({ life }: { life: Life }) {
  const L = life.ledger,
    R = life.risk,
    days = life.days
  if (R.lowest >= 0)
    return (
      <p className="dip ok">
        Cash never goes below zero. It is lowest on day {R.lowestDay + 1} ({dateLabel(days[R.lowestDay].date, days[R.lowestDay].weekday)}), at{' '}
        {usd(R.lowest)}.
      </p>
    )
  const first = days.findIndex((d) => d.balance < 0)
  const back = days.findIndex((d, i) => i > first && d.balance >= 0 && days.slice(i).every((x) => x.balance >= 0))
  const arrival = L.entries.filter((e) => e.day === 0 && e.amount < 0)
  const byCat = new Map<Category, number>()
  for (const e of arrival) byCat.set(e.cat, (byCat.get(e.cat) ?? 0) - e.amount)
  const moveIn = [...byCat.values()].reduce((a, b) => a + b, 0)
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const pay = L.entries.find((e) => e.cat === 'wages')
  return (
    <div className="dip">
      <p>
        <strong>Why cash dips.</strong> You arrive with {usd(L.opening)} and moving in costs {usd(moveIn)} on day 1
        {first > 0 ? '' : ', so cash is below zero from the first night'}
        {pay ? `, and the first paycheck only lands on day ${pay.day + 1} (${dateLabel(days[pay.day].date, days[pay.day].weekday)})` : ', and no paycheck arrives this season'}.
        {back > 0
          ? ` Cash climbs back above zero for good on day ${back + 1} (${dateLabel(days[back].date, days[back].weekday)}).`
          : ' It does not climb back above zero for good before day ' + days.length + '.'}{' '}
        A buffer of {usd(R.shortfall)} on arrival would keep it above zero all season.
      </p>
      <ul className="dip-list">
        {top.map(([c, v]) => (
          <li key={c}>
            <span>{catName(c)}</span>
            <b>{usd(v)}</b>
          </li>
        ))}
      </ul>
      {R.deposits > 0 && <p className="hint">{usd(R.deposits)} of it is a deposit the landlord holds. It comes back after the lease, not this season.</p>}
    </div>
  )
}

export function MoneyPanel({ spec, metro, life }: { spec: LifeSpec; metro: Metro; life: Life }) {
  const today = useClock((c) => c.day)
  const [hazards, setHazards] = useState(true)
  const ens = useEnsemble(spec, metro, hazards)
  const [showAll, setShowAll] = useState(false)
  const L = life.ledger
  const problems = useMemo(() => reconcile(L, life.days), [L, life.days])
  const paydays = useMemo(() => {
    const days = [...new Set(L.entries.filter((e) => e.cat === 'wages' || e.cat === 'stipend').map((e) => e.day))]
    return days.map((day) => {
      const on = L.entries.filter((e) => e.day === day)
      const sum = (cats: Category[]) => on.filter((e) => cats.includes(e.cat)).reduce((s, e) => s + e.amount, 0)
      const gross = sum(['wages', 'stipend'])
      const taxes = sum(['federal', 'fica', 'state-tax', 'local-tax', 'payroll'])
      const benefits = sum(['benefits'])
      return { day, gross, taxes, benefits, net: gross + taxes + benefits }
    })
  }, [L])
  const totals = Object.entries(L.totals) as [Category, number][]
  const ins = totals.filter(([c]) => inflows.includes(c)).sort((a, b) => b[1] - a[1])
  const taxes = totals.filter(([c]) => taxCats.includes(c)).sort((a, b) => a[1] - b[1])
  const outs = totals.filter(([c]) => !inflows.includes(c) && !taxCats.includes(c)).sort((a, b) => a[1] - b[1])
  const T = life.metrics.taxes
  const st = spec.persona.status
  const exemptions = [
    st.ficaExempt && !st.resident ? 'Social Security and Medicare: exempt (nonresident student, IRC §3121(b)(19))' : null,
    !st.resident ? 'Federal: nonresident, single schedule' + (st.treaty === 'india' ? ', India treaty standard deduction' : ', no standard deduction') : null,
    T.state === 0 ? 'No state income tax in this state' : null,
    T.local > 0 ? 'City income tax applies (resident of the city)' : null,
  ].filter(Boolean) as string[]
  const R = life.risk
  const firstPay = L.entries.find((e) => e.cat === 'wages')
  const firstNeg = life.days.findIndex((d) => d.balance < 0)
  const backUp = life.days.findIndex((d, i) => i > firstNeg && firstNeg >= 0 && d.balance >= 0 && life.days.slice(i).every((x) => x.balance >= 0))
  const notes = [
    { day: 0, text: 'Moving in' },
    ...(firstPay ? [{ day: firstPay.day, text: 'First pay' }] : []),
    ...(backUp > 0 ? [{ day: backUp, text: 'Above zero' }] : []),
  ]
  return (
    <div className="panel-body">
      <div className="hero-block">
        <p className={'figure' + (L.closing < 0 ? ' bad' : '')}>{usd(L.closing)}</p>
        <p className="hero-sub">
          on day {life.days.length} · lowest <span className={R.lowest < 0 ? 'bad' : ''}>{usd(R.lowest)}</span>, day {R.lowestDay + 1}{' '}
          <span className="mark">modelled</span>
        </p>
      </div>
      <BalanceChart life={life} band={ens.fresh && ens.value ? ens.value.bands : null} day={today} notes={notes} onPick={(d) => clockStore.set({ day: d, playing: false })} />
      {ens.status === 'running' && <Progress note="Simulating 64 seasons" />}
      {ens.status === 'error' && <Notice tone="warn">The range of outcomes did not compute: {ens.error}</Notice>}
      <How title="More">
        <div className="stats">
          <Stat label="Days below zero" value={R.daysBelowZero} sub={R.daysBelowZero ? 'a buffer would cover them' : 'none'} tone={R.daysBelowZero ? 'bad' : undefined} />
          <Stat label="Runway" value={Math.round(R.runway) + ' days'} sub="at the season’s average spending" />
        </div>
        <Dip life={life} />
        <Check
          label="Include unexpected events"
          hint="Bills, outages, cut hours and more, at authored yearly rates (listed in the assumptions)"
          checked={hazards}
          onChange={setHazards}
        />
        {ens.fresh && ens.value && (
          <p className="hint">
            Across 64 seasons with the same plan and different weather, delays{hazards ? ', incidentals and unexpected events' : ' and incidentals'},
            cash on day {life.days.length} ranges from {usd(Math.min(...ens.value.finals))} to {usd(Math.max(...ens.value.finals))}, and{' '}
            {pct(ens.value.belowZero)} of them go below zero at least once.
          </p>
        )}
        <Facts
          rows={[
            ['Shortfall to cover', usd(R.shortfall), R.shortfall ? 'bad' : undefined],
            ['Deposits held by landlords', usd(R.deposits)],
            ['Season savings', usd(life.metrics.savings)],
          ]}
        />
      <Section title="Paychecks">
        {paydays.length === 0 ? (
          <p className="empty">No pay in this season.</p>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Paychecks">
            <table className="data">
              <thead>
                <tr>
                  <th>Paid</th>
                  <th className="num">Gross</th>
                  <th className="num">Taxes</th>
                  <th className="num">Benefits</th>
                  <th className="num">You get</th>
                </tr>
              </thead>
              <tbody>
                {paydays.map((p) => (
                  <tr key={p.day}>
                    <td>{dateLabel(life.days[p.day].date, life.days[p.day].weekday)}</td>
                    <td className="num">{usd(p.gross)}</td>
                    <td className="num">{usd(p.taxes)}</td>
                    <td className="num">{p.benefits ? usd(p.benefits) : '—'}</td>
                    <td className="num strong">{usd(p.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section title="Taxes">
        <Notice tone="warn">
          <span className="mark">modelled</span> <strong>Modelled assumptions, not tax advice.</strong> Withholding follows the {2026} tables in the assumptions, where every rate
          carries its confidence.
        </Notice>
        <Facts
          rows={[
            ['Federal income tax', usd(T.federal)],
            ['Social Security and Medicare', usd(T.fica)],
            ['State income tax', usd(T.state)],
            ['City income tax', usd(T.local)],
            ['State payroll programmes', usd(T.payroll)],
            ['Withheld this season', usd(T.withheld)],
            ['Year-end liability for this job', usd(T.liability)],
            [T.refund >= 0 ? 'Expected refund' : 'Expected balance due', usd(Math.abs(T.refund)), T.refund < 0 ? 'bad' : 'good'],
          ]}
        />
        {exemptions.length > 0 && (
          <ul className="bullets">
            {exemptions.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <Assumptions />
      </Section>
      <Section
        title="Ledger"
        aside={
          <span className={'tag ' + (problems.length ? 'bad' : 'ok')} title={problems.join('; ')}>
            {problems.length ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
            {problems.length ? problems.length + ' reconciliation problems' : 'Reconciled to the cent'}
          </span>
        }
      >
        <How title="How the ledger reconciles">
          <p>
            {L.entries.length} entries in whole cents. Opening {usd(L.opening)} plus {usd(L.inflow)} in, minus {usd(L.outflow)} out, gives
            the closing {usd(L.closing)}, and every day’s closing balance replays exactly.
          </p>
        </How>
        <LedgerGroup title="Money in" rows={ins} />
        <LedgerGroup title="Taxes and benefits" rows={taxes} />
        <LedgerGroup title="Money out" rows={showAll ? outs : outs.slice(0, 8)} />
        {outs.length > 8 && (
          <button className="link" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show fewer' : `Show all ${outs.length} categories`}
          </button>
        )}
      </Section>
      </How>
    </div>
  )
}

function LedgerGroup({ title, rows }: { title: string; rows: [Category, number][] }) {
  if (!rows.length) return null
  return (
    <table className="data ledger">
      <caption>{title}</caption>
      <tbody>
        {rows.map(([c, v]) => (
          <tr key={c}>
            <th scope="row">{catName(c)}</th>
            <td className={'num' + (v < 0 ? '' : ' good')}>{usd(v, { sign: v > 0 })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const confidenceNames = { statute: 'Statute', verify: 'Verify', estimate: 'Estimate' } as const
function Assumptions() {
  const rows = useMemo(assumptions, [])
  const engine = ENGINE_ASSUMPTIONS
  const [open, setOpen] = useState(false)
  return (
    <div className="assumptions">
      <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide' : 'Show'} the assumptions table ({rows.length} rates, {engine.length} rules, {HAZARDS.rates.length} event rates)
      </button>
      {open && (
        <>
          <p className="hint">
            Statute: a published figure. Verify: a published figure recalled from memory; check it before relying on it. Estimate: an
            authored modelling assumption.
          </p>
          {/* a record per rate: four columns of code and citations do not fit a panel, a list does */}
          <div className="table-scroll tall" tabIndex={0} role="region" aria-label="Assumptions">
            <ul className="records">
              {rows.map((r) => (
                <li key={r.key}>
                  <span className="record-head">
                    <strong>{r.key}</strong>
                    <span className={'conf ' + r.confidence}>{confidenceNames[r.confidence]}</span>
                  </span>
                  <small>
                    {r.unit}, {r.year}
                  </small>
                  <code>{r.value.length > 140 ? r.value.slice(0, 138) + '…' : r.value}</code>
                  <span className="record-basis">{r.basis}</span>
                </li>
              ))}
            </ul>
          </div>
          <h4 className="sub">Modelling rules</h4>
          <ul className="rules">
            {engine.map((a) => (
              <li key={a.key}>
                <strong>{a.title}</strong> <span className={'conf ' + a.confidence}>{confidenceNames[a.confidence]}</span>
                <p>{a.text}</p>
              </li>
            ))}
          </ul>
          <h4 className="sub">Unexpected events</h4>
          <p className="hint">{HAZARDS.note}</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Unexpected event rates">
            <table className="data">
              <thead>
                <tr>
                  <th>Event</th>
                  <th className="num">Rate</th>
                  <th>Basis</th>
                </tr>
              </thead>
              <tbody>
                {HAZARDS.rates.map((h) => (
                  <tr key={h.kind}>
                    <th scope="row">{disruptionKinds[h.kind].label}</th>
                    <td className="num">{h.once ? pct(h.perYear) + ' of placements' : h.perYear + ' a year'}</td>
                    <td>{h.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
