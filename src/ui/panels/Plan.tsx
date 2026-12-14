import { useMemo, useState } from 'react'
import { Maximize2, Sparkles } from 'lucide-react'
import type { Metro } from '../../model/metro'
import { OBJECTIVES, defaultObjectives, type Candidate, type Exploration, type ObjectiveKey } from '../../model/optimize'
import { answer, prior, question, recommend, weights, type Belief } from '../../model/prefer'
import { allMeans, meansNames, type Means } from '../../model/route'
import { Check, How, Notice, Progress, Range, Select, Sheet } from '../Common'
import { cityOfLife, scenarioOf, type LifeSpec } from '../engine'
import { useJob } from '../jobs'
import { actions } from '../state'
import { clock, homeTitle, pct, usd, usdShort } from '../format'
import { niceStep } from '../charts'

const keys = Object.keys(OBJECTIVES) as ObjectiveKey[]
/** Objective value as text in its own unit. */
export function objText(k: ObjectiveKey, v: number | undefined) {
  if (v === undefined || !Number.isFinite(v)) return '—'
  switch (k) {
    case 'money':
    case 'risk':
      return usd(v)
    case 'travel':
      return Math.round(v) + ' min/day'
    case 'wellbeing':
      return v.toFixed(2)
    case 'space':
      return Math.round(v) + ' m²'
    case 'social':
      return v.toFixed(1) + '/wk'
  }
}
const short: Record<ObjectiveKey, string> = { money: 'Money', travel: 'Travel', wellbeing: 'Wellbeing', space: 'Space', risk: 'Cushion', social: 'Social' }

interface Prefs {
  belief: Belief | null
  asked: [number, number][]
}
const memory = new Map<string, Prefs>()

export function PlanPanel({ spec, metro }: { spec: LifeSpec; metro: Metro }) {
  const [objectives, setObjectives] = useState<ObjectiveKey[]>(defaultObjectives)
  const [minMoney, setMinMoney] = useState<number | null>(null)
  const [maxCommute, setMaxCommute] = useState<number | null>(45)
  const [maxRent, setMaxRent] = useState<number | null>(null)
  const [safe, setSafe] = useState(false)
  const [means, setMeans] = useState<Means[]>([...allMeans])
  const [x, setX] = useState<ObjectiveKey>('travel')
  const [y, setY] = useState<ObjectiveKey>('money')
  const [picked, setPicked] = useState<number | null>(null)
  const [big, setBig] = useState(false)
  const [prefs, setPrefsState] = useState<Prefs>(() => memory.get(spec.id) ?? { belief: null, asked: [] })
  const setPrefs = (p: Prefs) => {
    memory.set(spec.id, p)
    setPrefsState(p)
  }
  const scenario = scenarioOf(spec, metro)
  const options = {
    objectives,
    constraints: {
      ...(minMoney !== null ? { minMoney } : {}),
      ...(maxCommute !== null ? { maxCommute } : {}),
      ...(maxRent !== null ? { maxRent } : {}),
      ...(safe ? { minCushion: 0 } : {}),
      means,
    },
    weights: prefs.belief ? weights(prefs.belief).mean : undefined,
  }
  const key = JSON.stringify([cityOfLife(spec), spec.persona, spec.opportunity, spec.lifestyle, spec.disruptions, options])
  const job = useJob<Exploration>(
    key,
    () => {
      const { interventions: _i, ...base } = scenario
      return { kind: 'explore', city: cityOfLife(spec), base, options }
    },
    false,
  )
  const ex = job.value
  const byId = useMemo(() => new Map(ex?.candidates.map((c) => [c.id, c]) ?? []), [ex])
  const front = (ex?.front ?? []).map((id) => byId.get(id)!).filter(Boolean)
  const current = ex?.candidates.find((c) => c.origin === 'current') ?? null
  const learned = useMemo(() => {
    if (!prefs.belief || !front.length || prefs.belief.k !== ex!.objectives.length) return null
    const r = recommend(prefs.belief, front.map((c) => c.vector))
    return r ? front[r.index] : null
  }, [prefs.belief, front, ex])
  const choice = picked !== null ? byId.get(picked) : (learned ?? (ex?.recommended ? byId.get(ex.recommended.id) : null))
  const objs = ex?.objectives.map((o) => o.key) ?? objectives
  const toggleObjective = (k: ObjectiveKey) => {
    const next = objectives.includes(k) ? objectives.filter((o) => o !== k) : [...objectives, k]
    if (next.length >= 2) setObjectives(keys.filter((o) => next.includes(o)))
    setPrefs({ belief: null, asked: [] })
  }
  const q = useMemo(() => {
    if (!ex || front.length < 2) return null
    const b = prefs.belief && prefs.belief.k === ex.objectives.length ? prefs.belief : prior(ex.objectives.length)
    return question(b, front.map((c) => c.vector))
  }, [ex, front, prefs.belief])
  const respond = (preferA: boolean) => {
    if (!q || !ex) return
    const b = prefs.belief && prefs.belief.k === ex.objectives.length ? prefs.belief : prior(ex.objectives.length)
    const options = front.map((c) => c.vector)
    setPrefs({ belief: answer(b, front[q.a].vector, front[q.b].vector, preferA, options), asked: [...prefs.asked, [front[q.a].id, front[q.b].id]] })
    setPicked(null)
  }
  const use = (c: Candidate) =>
    actions.update(spec.id, (l) => ({
      ...l,
      home: c.choice.home,
      mobility: { means: c.choice.means, depart: c.choice.depart, rideHail: c.choice.rideHail },
      lifestyle: { ...l.lifestyle, social: c.choice.social, exerciseAt: c.choice.exerciseAt, budget: { ...l.lifestyle.budget, dining: c.choice.dining } },
    }))
  const w = prefs.belief && ex && prefs.belief.k === ex.objectives.length ? weights(prefs.belief) : null
  return (
    <div className="panel-body">
      {!ex && <p className="hero-line">Search homes, travel and routine for a better season</p>}
      {ex && choice && <ChoiceCard c={choice} objs={objs} current={current} onUse={() => use(choice)} reason={choice.id === ex.recommended?.id ? ex.recommended.reason : null} />}
      <button className={ex ? 'ghost' : 'primary wide'} onClick={() => job.run()} disabled={job.status === 'running'}>
        <Sparkles size={16} aria-hidden="true" /> {ex ? 'Search again' : 'Find the Pareto front'}
      </button>
      {job.status === 'running' && <Progress done={job.progress?.done} total={job.progress?.total} note={job.progress?.note ?? 'Starting the search'} />}
      {job.status === 'error' && <Notice tone="warn">The optimiser did not finish: {job.error}</Notice>}
      {ex && !job.fresh && job.status !== 'running' && <Notice>These results are for earlier settings. Search again to update them.</Notice>}
      {ex && <Pareto ex={ex} front={front} x={x} y={y} picked={choice?.id ?? null} current={current} learned={learned} onPick={setPicked} />}
      {ex && (
        <How title="More">
          <p className="hint">
            {front.length} plans on the front, out of {ex.stats.evaluated} tried in {ex.stats.simulations} simulated seasons.
          </p>
          <div className="axes">
            <Select label="Across" value={x} options={objs.map((k) => ({ value: k, label: OBJECTIVES[k].label }))} onChange={setX} />
            <Select label="Up" value={y} options={objs.map((k) => ({ value: k, label: OBJECTIVES[k].label }))} onChange={setY} />
          </div>
          <button className="link expand" onClick={() => setBig(true)}>
            <Maximize2 size={16} aria-hidden="true" /> Open the chart larger
          </button>
          {big && (
            <Sheet title="Pareto front" close={() => setBig(false)} wide>
              <div className="pareto-big">
                <div>
                  <div className="axes">
                    <Select label="Across" value={x} options={objs.map((k) => ({ value: k, label: OBJECTIVES[k].label }))} onChange={setX} />
                    <Select label="Up" value={y} options={objs.map((k) => ({ value: k, label: OBJECTIVES[k].label }))} onChange={setY} />
                  </div>
                  <Pareto ex={ex} front={front} x={x} y={y} picked={choice?.id ?? null} current={current} learned={learned} onPick={setPicked} large />
                </div>
                {choice && (
                  <ChoiceCard
                    c={choice}
                    objs={objs}
                    current={current}
                    onUse={() => {
                      use(choice)
                      setBig(false)
                    }}
                    reason={choice.id === ex.recommended?.id ? ex.recommended.reason : null}
                  />
                )}
              </div>
            </Sheet>
          )}
          <ol className="front-list">
            {front.map((c) => (
              <li key={c.id} className={c.id === choice?.id ? 'on' : ''}>
                <button onClick={() => setPicked(c.id)} aria-pressed={c.id === choice?.id}>
                  <span className="front-name">
                    {homeTitle(c.detail.listing.name)}
                    <small>
                      {meansNames[c.choice.means]} at {clock(c.choice.depart)}
                      {c.id === ex.recommended?.id ? ' · recommended' : ''}
                      {c.id === learned?.id ? ' · fits your answers' : ''}
                    </small>
                  </span>
                  <span className="front-vals">
                    {objs.slice(0, 3).map((k) => (
                      <span key={k}>{objText(k, c.objectives[k])}</span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <h4 className="sub">Teach it your trade-offs</h4>
          {q ? (
            <div className="duel">
              <p>Which season would you rather live?</p>
              <div className="duel-row">
                {[q.a, q.b].map((i, side) => (
                  <button key={side} className="duel-option" onClick={() => respond(side === 0)}>
                    <b>{side === 0 ? 'A' : 'B'}</b>
                    {objs.map((k) => (
                      <span key={k}>
                        {short[k]} <strong>{objText(k, front[i].objectives[k])}</strong>
                      </span>
                    ))}
                  </button>
                ))}
              </div>
              <p className="hint">Each answer updates a Bayesian model of how much each objective matters to you; the next question teaches it the most.</p>
            </div>
          ) : (
            <p className="empty">Two or more plans are needed to ask.</p>
          )}
          {w && (
            <div className="weights" role="list" aria-label="Learned weights">
              {objs.map((k, i) => (
                <div role="listitem" key={k}>
                  <span>{short[k]}</span>
                  <i style={{ '--v': w.mean[i] } as React.CSSProperties} />
                  <b>
                    {pct(w.mean[i])} ± {pct(w.sd[i])}
                  </b>
                </div>
              ))}
              <p className="hint">
                After {prefs.asked.length} answer{prefs.asked.length === 1 ? '' : 's'}. Search again to recommend with these weights.
              </p>
            </div>
          )}
        </How>
      )}
      <How title="Change what to optimise">
        <div className="chip-row" role="group" aria-label="Objectives">
          {keys.map((k) => (
            <button key={k} className="chip" aria-pressed={objectives.includes(k)} onClick={() => toggleObjective(k)} title={OBJECTIVES[k].description}>
              {OBJECTIVES[k].label}
            </button>
          ))}
        </div>
        <Range
          label="Commute, 90th percentile"
          value={maxCommute ?? 95}
          min={15}
          max={95}
          step={5}
          format={(v) => (v >= 95 ? 'Any' : 'At most ' + v + ' min')}
          onChange={(v) => setMaxCommute(v >= 95 ? null : v)}
        />
        <Range
          label="Money kept at least"
          value={minMoney ?? -500000}
          min={-500000}
          max={2000000}
          step={50000}
          format={(v) => (v <= -500000 ? 'Any' : usd(v))}
          onChange={(v) => setMinMoney(v <= -500000 ? null : v)}
        />
        <Range
          label="Rent at most"
          value={maxRent ?? 800000}
          min={80000}
          max={800000}
          step={10000}
          format={(v) => (v >= 800000 ? 'Any' : usd(v) + ' a month')}
          onChange={(v) => setMaxRent(v >= 800000 ? null : v)}
        />
        <Check label="Never run out of cash" hint="Even in the worst tenth of simulated seasons" checked={safe} onChange={setSafe} />
        <div className="chip-row" role="group" aria-label="Allowed travel means">
          {allMeans.map((m) => (
            <button
              key={m}
              className="chip"
              aria-pressed={means.includes(m)}
              onClick={() => {
                const next = means.includes(m) ? means.filter((x) => x !== m) : [...means, m]
                if (next.length) setMeans(next)
              }}
            >
              {meansNames[m]}
            </button>
          ))}
        </div>
        <p className="hint">
          The optimiser simulates a full season for every combination it tries and keeps only the plans no other plan beats on every
          objective you choose: the Pareto front. Each plan on it is best at something.
        </p>
      </How>
    </div>
  )
}

function ChoiceCard({ c, objs, current, onUse, reason }: { c: Candidate; objs: ObjectiveKey[]; current: Candidate | null; onUse: () => void; reason: string | null }) {
  const isCurrent = c.origin === 'current'
  const row = (k: ObjectiveKey) => (
    <tr key={k}>
      <th scope="row">{OBJECTIVES[k].label}</th>
      <td className="num">{objText(k, c.objectives[k])}</td>
      {current && !isCurrent && <td className="num muted">{objText(k, current.objectives[k])}</td>}
    </tr>
  )
  return (
    <div className="choice-card">
      <h4>
        {homeTitle(c.detail.listing.name)} <small>{usd(c.detail.listing.rent)}</small>
      </h4>
      <table className="data compare">
        <thead>
          <tr>
            <th>{reason ? 'Recommended' : 'This plan'}</th>
            <th className="num">Plan</th>
            {current && !isCurrent && <th className="num">Now</th>}
          </tr>
        </thead>
        <tbody>{objs.slice(0, 3).map(row)}</tbody>
      </table>
      {c.violations.length > 0 && <Notice tone="warn">Breaks: {c.violations.join('; ')}</Notice>}
      {isCurrent ? <p className="tag on">This is your plan now</p> : <button className="primary" onClick={onUse}>Use this plan</button>}
      <How title="Why this plan">
        <p>
          {meansNames[c.choice.means]} at {clock(c.choice.depart)}
          {c.choice.rideHail ? ', a ride when the plan fails' : ''}, {c.choice.social} evenings out a week, exercise at {c.choice.exerciseAt},
          meals out at ×{c.choice.dining.toFixed(2)} the usual budget.
        </p>
        {reason && <p>{reason}</p>}
        <table className="data compare">
          <tbody>{objs.slice(3).map(row)}</tbody>
        </table>
      </How>
    </div>
  )
}

function Pareto({
  ex,
  front,
  x,
  y,
  picked,
  current,
  learned,
  onPick,
  large,
}: {
  ex: Exploration
  front: Candidate[]
  x: ObjectiveKey
  y: ObjectiveKey
  picked: number | null
  current: Candidate | null
  learned: Candidate | null
  onPick: (id: number) => void
  large?: boolean
}) {
  const [hover, setHover] = useState<Candidate | null>(null)
  const W = large ? 760 : 360,
    H = large ? 470 : 250,
    L = large ? 64 : 50,
    R = 12,
    T = 28,
    B = large ? 44 : 40
  const k = large ? 1.15 : 1
  const pts = ex.candidates.filter((c) => c.objectives[x] !== undefined && c.objectives[y] !== undefined)
  const xs = pts.map((c) => c.objectives[x]!),
    ys = pts.map((c) => c.objectives[y]!)
  const range = (v: number[]) => {
    const lo = Math.min(...v),
      hi = Math.max(...v),
      p = (hi - lo) * 0.06 || Math.abs(hi) * 0.1 || 1
    return [lo - p, hi + p] as const
  }
  const [x0, x1] = range(xs),
    [y0, y1] = range(ys)
  const px = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R)
  const py = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B)
  const onFront = new Set(front.map((c) => c.id))
  const ticks = (a: number, b: number) => {
    const s = niceStep((b - a) / 4)
    const out: number[] = []
    for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push(v)
    return out
  }
  const better = (k: ObjectiveKey) => (OBJECTIVES[k].direction === 'max' ? 'higher is better' : 'lower is better')
  const rec = ex.recommended ? (front.find((c) => c.id === ex.recommended!.id) ?? null) : null
  // the named plans: each label goes to clear space, with a leader back to its point. Positions on three rings
  // around the point are scored by what they would cover (a point of the front or another label rules a place
  // out; the faint cloud of tried plans only costs a little) and by distance.
  const notes: { text: string; x: number; y: number; anchor: 'start' | 'end'; lx: number; ly: number; px: number; py: number }[] = []
  {
    const fronts = front.map((c) => [px(c.objectives[x]!), py(c.objectives[y]!)] as const)
    const cloud = pts.map((c) => [px(c.objectives[x]!), py(c.objectives[y]!)] as const)
    const boxes: [number, number, number, number][] = []
    const place = (cx: number, cy: number, text: string) => {
      const w = text.length * 6.6 + 6,
        h = 16
      let best: { cost: number; box: [number, number, number, number]; anchor: 'start' | 'end'; tx: number; ty: number } | null = null
      for (const r of [22, 38, 56].map((v) => v * k))
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2
          const ex = cx + Math.cos(a) * r,
            ey = cy + Math.sin(a) * r
          const anchor: 'start' | 'end' = Math.cos(a) >= 0 ? 'start' : 'end'
          const x0 = anchor === 'start' ? ex : ex - w
          const box: [number, number, number, number] = [x0, ey - h / 2, x0 + w, ey + h / 2]
          if (box[0] < L || box[2] > W - R || box[1] < T || box[3] > H - B) continue
          const inside = ([qx, qy]: readonly [number, number]) => qx > box[0] - 4 && qx < box[2] + 4 && qy > box[1] - 4 && qy < box[3] + 4
          const blocked = fronts.some(inside) || boxes.some((o) => o[0] < box[2] && box[0] < o[2] && o[1] < box[3] && box[1] < o[3])
          const cost = (blocked ? 1e4 : 0) + cloud.filter(inside).length + r * 0.08
          if (!best || cost < best.cost) best = { cost, box, anchor, tx: anchor === 'start' ? box[0] + 3 : box[2] - 3, ty: ey + 4 }
        }
      if (!best) return
      boxes.push(best.box)
      // the leader runs from the point's edge to the nearest point of the label
      const lx = Math.max(best.box[0], Math.min(cx, best.box[2])),
        ly = Math.max(best.box[1], Math.min(cy, best.box[3]))
      const d = Math.hypot(lx - cx, ly - cy) || 1
      notes.push({ text, x: best.tx, y: best.ty, anchor: best.anchor, lx, ly, px: cx + ((lx - cx) / d) * 7 * k, py: cy + ((ly - cy) / d) * 7 * k })
    }
    if (rec && rec.objectives[x] !== undefined) place(px(rec.objectives[x]!), py(rec.objectives[y]!), learned && learned.id === rec.id ? 'Recommended, fits your answers' : 'Recommended')
    if (learned && learned.id !== rec?.id && learned.objectives[x] !== undefined) place(px(learned.objectives[x]!), py(learned.objectives[y]!), 'Fits your answers')
    if (current && current.objectives[x] !== undefined) place(px(current.objectives[x]!), py(current.objectives[y]!), 'Yours now')
  }
  return (
    <figure className={'chart pareto' + (large ? ' large' : '')}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${OBJECTIVES[x].label} against ${OBJECTIVES[y].label} for ${pts.length} evaluated plans; ${front.length} on the front. The list below has the same plans.`}>
        {ticks(x0, x1).map((v) => (
          <g key={'x' + v} className="tick">
            <line x1={px(v)} x2={px(v)} y1={T} y2={H - B} className="grid" />
            <text x={px(v)} y={H - B + 16} textAnchor="middle">
              {axisText(x, v)}
            </text>
          </g>
        ))}
        {ticks(y0, y1).map((v) => (
          <g key={'y' + v} className="tick">
            <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} className="grid" />
            <text x={L - 8} y={py(v) + 4} textAnchor="end">
              {axisText(y, v)}
            </text>
          </g>
        ))}
        <text className="axis-title" x={W - R} y={H - 4} textAnchor="end">
          {OBJECTIVES[x].label} ({better(x)}) →
        </text>
        {pts
          .filter((c) => !onFront.has(c.id))
          .map((c) => (
            <circle key={c.id} className={'dot' + (c.feasible ? '' : ' infeasible')} cx={px(c.objectives[x]!)} cy={py(c.objectives[y]!)} r={1.6 * k} />
          ))}
        {front.map((c) => (
          <g key={c.id} className="hit" onPointerEnter={() => setHover(c)} onPointerLeave={() => setHover(null)} onClick={() => onPick(c.id)}>
            <circle cx={px(c.objectives[x]!)} cy={py(c.objectives[y]!)} r={11 * k} className="target" />
            <title>{homeTitle(c.detail.listing.name) + ' · ' + objText(x, c.objectives[x]) + ' · ' + objText(y, c.objectives[y])}</title>
            <circle
              className={'front' + (c.id === picked ? ' picked' : '')}
              cx={px(c.objectives[x]!)}
              cy={py(c.objectives[y]!)}
              r={(c.id === picked ? 6 : 4.5) * k}
            />
          </g>
        ))}
        {current && current.objectives[x] !== undefined && (
          <rect className="current" x={px(current.objectives[x]!) - 5 * k} y={py(current.objectives[y]!) - 5 * k} width={10 * k} height={10 * k}>
            <title>Your current plan</title>
          </rect>
        )}
        {notes.map((n) => (
          <g key={n.text} className="note">
            <line x1={n.px} y1={n.py} x2={n.lx} y2={n.ly} />
            <text className="direct" x={n.x} y={n.y} textAnchor={n.anchor}>
              {n.text}
            </text>
          </g>
        ))}
        <text className="axis-title" x={L} y={T - 2}>
          ↑ {OBJECTIVES[y].label} ({better(y)})
        </text>
      </svg>
      <figcaption className="legend">
        <span>
          <i className="k-front" /> On the front
        </span>
        <span>
          <i className="k-picked" /> Selected
        </span>
        <span>
          <i className="k-dot" /> Other plans tried
        </span>
        <span>
          <i className="k-current" /> Yours now
        </span>
      </figcaption>
      {hover && (
        <div className="readout">
          <strong>{homeTitle(hover.detail.listing.name)}</strong>
          <span>
            {meansNames[hover.choice.means]} · {objText(x, hover.objectives[x])} · {objText(y, hover.objectives[y])}
          </span>
        </div>
      )}
    </figure>
  )
}
const axisText = (k: ObjectiveKey, v: number) => (k === 'money' || k === 'risk' ? usdShort(v) : k === 'wellbeing' ? v.toFixed(2) : String(Math.round(v * 10) / 10))
