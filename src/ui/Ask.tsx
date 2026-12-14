import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, CircleCheck, CircleAlert, KeyRound, Square } from 'lucide-react'
import type { Metro } from '../model/metro'
import { createKeyStore, checkBridge, PLANNER_LABEL, type AgentEvent, type BridgeHealth, type OrchestratorResult } from '../agents'
import type { DisruptionKind as AgentDisruption } from '../agents'
import type { DisruptionKind } from '../model/life'
import { meansNames } from '../model/route'
import { interventionKinds, type Scenario } from '../model/life'
import type { Applicable, CurrentLife } from '../agents/engine'
import { How, Notice, Section } from './Common'
import { cityOfLife, scenarioOf, type LifeSpec } from './engine'
import type { ProviderChoice } from './engine.worker'
import { abortJob, startJob } from './jobs'
import { actions, useSession } from './state'
import { clockStore } from './clock'
import { clock, homeTitle, usd } from './format'

/** Keys typed here live in memory (or this tab's sessionStorage when asked) and are never shown again. */
const keys = createKeyStore({ persist: 'memory' })
const sessionKeys = createKeyStore({ persist: 'session' })
const keyOf = (id: 'anthropic' | 'openai-compatible') => keys.get(id) ?? sessionKeys.get(id)

type ProviderId = ProviderChoice['id']
/** What a suggestion shows (seven words at most) and the full request it sends, worded as the planner reads it. */
const suggestions = [
  { label: 'A room under $1,800, near work', ask: 'Find me a room under $1,800 a month within 30 minutes of work by transit' },
  { label: 'My best plan for the season', ask: 'What is my best plan for the season? Compare the trade-offs' },
  { label: 'If transit stops on day 20', ask: 'What if transit goes down for two weeks on day 20? How do I recover?' },
]
const roleNames: Record<string, string> = {
  'housing-scout': 'Housing Scout',
  'life-planner': 'Life Planner',
  recovery: 'Recovery',
  narrator: 'Narrator',
  orchestrator: 'Orchestrator',
}
const disruptionMap: Partial<Record<AgentDisruption, DisruptionKind>> = {
  transit_outage: 'transit-outage',
  rent_increase: 'rent-increase',
  hours_cut: 'reduced-hours',
  medical_bill: 'medical-bill',
  car_repair: 'car-breakdown',
  storm: 'storm',
  roommate_leaves: 'roommate-leaves',
  job_delay: 'delayed-start',
  bike_theft: 'bike-theft',
  heat_wave: 'heat-wave',
  job_loss: 'job-loss',
  paperwork_delay: 'paperwork-delay',
  repair_bill: 'repair-bill',
} as Partial<Record<string, DisruptionKind>>
interface TraceRow {
  key: string
  agent: string
  kind: 'route' | 'model' | 'tool' | 'repair' | 'final'
  title: string
  detail?: string
  ok: boolean
  ms?: number
  running?: boolean
}
type Answered = OrchestratorResult & { applicable: Applicable[] }
const meansName = (m: keyof typeof meansNames) => meansNames[m].toLowerCase()
const compact = (v: unknown) => {
  const s = JSON.stringify(v)
  return s && s.length > 160 ? s.slice(0, 158) + '…' : (s ?? '')
}

const demo = import.meta.env.VITE_PUBLIC_DEMO === '1'

export function AskPanel({ spec, metro }: { spec: LifeSpec; metro: Metro }) {
  const [provider, setProvider] = useState<ProviderId>('local-planner')
  const [bridge, setBridge] = useState<BridgeHealth | null | undefined>(undefined)
  const [, bump] = useState(0)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<TraceRow[]>([])
  const [result, setResult] = useState<Answered | null>(null)
  const customs = useSession((x) => x.customs)
  const [error, setError] = useState<string | null>(null)
  const [running, setRunning] = useState<number | null>(null)
  const draft = useRef<HTMLInputElement>(null)
  const [persist, setPersist] = useState(false)
  useEffect(() => {
    if (demo) return
    const ctrl = new AbortController()
    checkBridge({ signal: ctrl.signal, timeoutMs: 3000 }).then(setBridge)
    return () => ctrl.abort()
  }, [])
  const bridgeOk = !!bridge?.ok && !!bridge.cli.present
  const available: Record<ProviderId, boolean> = {
    'local-planner': true,
    'claude-bridge': bridgeOk,
    anthropic: !!keyOf('anthropic'),
    'openai-compatible': !!keyOf('openai-compatible') && !!baseUrl && !!model,
  }
  const choice = (): ProviderChoice => {
    if (provider === 'claude-bridge' && bridgeOk) return { id: 'claude-bridge' }
    if (provider === 'anthropic' && keyOf('anthropic')) return { id: 'anthropic', key: keyOf('anthropic')!, ...(model ? { model } : {}) }
    if (provider === 'openai-compatible' && available['openai-compatible'])
      return { id: 'openai-compatible', key: keyOf('openai-compatible')!, baseUrl, model }
    return { id: 'local-planner' }
  }
  const ask = (request: string) => {
    if (!request.trim() || running) return
    setRows([])
    setResult(null)
    setError(null)
    // ids only: the toolbox holds the whole current life as S0; words like "home" here would skew the router
    const context = `Current life: S0 (city=${cityOfLife(spec)}, opportunityId=${spec.opportunity}).`
    const s = scenarioOf(spec, metro)
    const current: CurrentLife = {
      persona: s.persona,
      opportunity: s.opportunity,
      home: typeof s.home === 'string' ? s.home : s.home.id,
      mobility: s.mobility,
      lifestyle: s.lifestyle,
      disruptions: s.disruptions,
      interventions: s.interventions,
      seed: s.seed,
    }
    const job = startJob<Answered>(
      { kind: 'ask', city: cityOfLife(spec), request, persona: spec.persona, provider: choice(), context, current, opportunities: customs },
      { event: (e) => setRows((r) => onEvent(r, e)) },
    )
    setRunning(job.id)
    job.done.then(
      (r) => {
        setResult(r)
        setRunning(null)
      },
      (e: Error) => {
        setError(e.message)
        setRunning(null)
      },
    )
  }
  const answerer = result?.trace.provider
  const out = result?.answer?.output as Record<string, unknown> | null | undefined
  return (
    <div className="panel-body ask">
      <form
        className="ask-box"
        onSubmit={(e) => {
          e.preventDefault()
          ask(text)
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          Request to REACH
        </label>
        <textarea
          id="ask-input"
          value={text}
          rows={2}
          maxLength={600}
          placeholder="Ask about this life"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              ask(text)
            }
          }}
        />
        {running ? (
          <button type="button" className="icon send" aria-label="Stop" onClick={() => abortJob(running)}>
            <Square size={16} />
          </button>
        ) : (
          <button type="submit" className="icon send" aria-label="Ask" disabled={!text.trim()}>
            <ArrowUp size={16} />
          </button>
        )}
      </form>
      <div className="chip-row suggestions">
        {suggestions.map((s) => (
          <button key={s.label} className="chip" title={s.ask} onClick={() => (setText(s.ask), ask(s.ask))} disabled={!!running}>
            {s.label}
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="answerer">
        <label className="field">
          <span className="sr-only">Who answers</span>
          {demo ? <span>Local planner</span> : <select value={provider} onChange={(e) => setProvider(e.target.value as ProviderId)} title="Who answers">
            <option value="local-planner">Local planner</option>
            <option value="claude-bridge" disabled={!bridgeOk}>
              Claude via Claude Code{bridgeOk ? '' : ' (not found)'}
            </option>
            <option value="anthropic">Anthropic API, your key</option>
            <option value="openai-compatible">OpenAI-compatible, your key</option>
          </select>}
        </label>
        <p className="hint">
          {provider === 'local-planner'
            ? 'Rules and templates, no AI model.'
            : provider === 'claude-bridge'
              ? bridge === undefined
                ? 'Checking the local bridge…'
                : 'Uses your own Claude Code sign-in on this machine.'
              : keyOf(provider)
                ? 'Key held ' + (keys.has(provider) ? 'in memory' : 'for this tab') + '.'
                : provider === 'anthropic'
                  ? 'Add a key below.'
                  : 'Needs a key, base URL and model.'}
        </p>
      </div>
      {(provider === 'anthropic' || provider === 'openai-compatible') && (
        <form
          className="key-form"
          onSubmit={(e) => {
            e.preventDefault()
            const v = draft.current?.value ?? ''
            if (!v.trim()) return
            ;(persist ? sessionKeys : keys).set(provider, v)
            if (draft.current) draft.current.value = ''
            bump((n) => n + 1)
          }}
        >
          {provider === 'openai-compatible' && (
            <>
              <label>
                Base URL
                <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" inputMode="url" />
              </label>
              <label>
                Model
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="model name" />
              </label>
            </>
          )}
          <label>
            API key
            <input ref={draft} type="password" autoComplete="off" spellCheck={false} placeholder={keyOf(provider) ? 'A key is held; enter one to replace it' : 'Paste your key'} />
          </label>
          <label className="check">
            <input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} />
            <span>Keep for this tab (sessionStorage); otherwise memory only</span>
          </label>
          <div className="row">
            <button className="ghost" type="submit">
              <KeyRound size={16} aria-hidden="true" /> Use this key
            </button>
            {keyOf(provider) && (
              <button
                className="link"
                type="button"
                onClick={() => {
                  keys.clear(provider)
                  sessionKeys.clear(provider)
                  bump((n) => n + 1)
                }}
              >
                Forget the key
              </button>
            )}
          </div>
          <p className="hint">The key goes only to that provider, from this browser. It is never displayed, logged or written to disk.</p>
        </form>
      )}
      {!available[provider] && <Notice>Until this provider is ready, requests go to the local planner.</Notice>}
      <How title="How it answers">
        <p>
          Four agents answer: Housing Scout, Life Planner, Recovery and Narrator. They call the engine’s tools, and each number in an answer
          is matched against the tool results of that run. The trace shows every step.
        </p>
      </How>
      {(rows.length > 0 || running) && (
        <Section title="Trace" aside={running ? <span className="live-dot">Working</span> : <span className="muted">{result ? (result.trace.durationMs / 1000).toFixed(1) + ' s' : ''}</span>}>
          <ol className="trace" aria-live="polite">
            {rows.map((r) => (
              <li key={r.key} className={r.kind + (r.ok ? ' ok' : ' fail') + (r.running ? ' running' : '')}>
                <span className="who">{roleNames[r.agent] ?? r.agent}</span>
                <span className="what">
                  {r.title}
                  {r.detail && <code>{r.detail}</code>}
                </span>
                {r.ms !== undefined && <span className="ms">{r.ms} ms</span>}
              </li>
            ))}
          </ol>
        </Section>
      )}
      {error && <Notice tone="warn">The request failed: {error}</Notice>}
      {result && (
        <Section title="Answer">
          <div className="answer">
            <p className="answered-by">
              Answered by <strong>{answerer?.kind === 'planner' ? PLANNER_LABEL : answerer?.label}</strong>
              {answerer?.kind === 'model' ? ' · model ' + answerer.model : ''} · tools: {result.trace.toolbox.label}
              {result.trace.toolbox.synthetic ? ' (synthetic)' : ''}
            </p>
            {result.answer ? (
              <p className={'grounding ' + (result.grounding.ok ? 'ok' : 'bad')}>
                {result.grounding.ok ? <CircleCheck size={16} /> : <CircleAlert size={16} />}
                {groundingText(result)}
              </p>
            ) : (
              <p className="grounding bad">
                <CircleAlert size={16} /> No answer to check.
              </p>
            )}
            {result.status !== 'done' && (
              <Notice tone="warn">
                The run ended early ({result.status}){result.runs.at(-1)?.error ? ': ' + result.runs.at(-1)!.error : ''}.
              </Notice>
            )}
            {result.answer ? <p className="answer-text">{result.answer.text || String(out?.summary ?? '')}</p> : <p className="empty">No answer.</p>}
            {!result.grounding.ok && (
              <ul className="bullets">
                {result.grounding.byAgent.flatMap((g) => g.report.ungrounded.map((c, i) => <li key={g.agent + i}>Not found in tool results: “{c.text}”</li>))}
              </ul>
            )}
            <Actions out={out ?? null} applicable={result.applicable} spec={spec} metro={metro} />
            <Details out={out ?? null} />
          </div>
        </Section>
      )}
    </div>
  )
}

function groundingText(r: OrchestratorResult) {
  const checked = r.grounding.byAgent.reduce((s, g) => s + g.report.checked, 0)
  const bad = r.grounding.byAgent.reduce((s, g) => s + g.report.ungrounded.length, 0)
  if (!checked) return 'Grounded: the answer states no numbers to check.'
  return r.grounding.ok
    ? `Grounded: all ${checked} numbers match engine tool results.`
    : `Not grounded: ${bad} of ${checked} numbers do not match any tool result.`
}

function onEvent(rows: TraceRow[], e: AgentEvent): TraceRow[] {
  switch (e.type) {
    case 'route':
      return [...rows, { key: 'route', agent: 'orchestrator', kind: 'route', title: 'Route to ' + e.route.roles.map((r) => roleNames[r]).join(' → '), detail: e.route.reason, ok: true }]
    case 'run-start':
      return rows
    case 'model-start': {
      // a model step that follows a repair of the same kind folds into it
      return [...rows, { key: e.runId + 'm' + e.step, agent: e.agent, kind: 'model', title: 'Thinking (step ' + e.step + ')', ok: true, running: true }]
    }
    case 'model-end': {
      const s = e.step
      return rows.map((r) =>
        r.key === e.runId + 'm' + s.step
          ? {
              ...r,
              running: false,
              ok: s.ok,
              ms: Math.round(s.durationMs),
              title: (s.calls?.length ? 'Decided to call ' + s.calls.join(', ') : 'Wrote the answer') + (s.usage ? ` · ${s.usage.inputTokens + s.usage.outputTokens} tokens` : ''),
            }
          : r,
      )
    }
    case 'tool-start':
      return [...rows, { key: e.callId, agent: e.agent, kind: 'tool', title: e.tool, detail: compact(e.args), ok: true, running: true }]
    case 'tool-end':
      return rows.map((r) =>
        r.key === e.step.callId
          ? { ...r, running: false, ok: e.step.ok, ms: Math.round(e.step.durationMs), detail: (r.detail ?? '') + (e.step.ok ? ' → ' + (e.step.digest?.preview ?? 'ok') : ' → ' + (e.step.error ?? 'error')) }
          : r,
      )
    case 'repair': {
      const last = rows.at(-1)
      if (last && last.kind === 'repair' && last.detail === e.step.error) {
        const n = Number(last.title.match(/×(\d+)/)?.[1] ?? 1) + 1
        return [...rows.slice(0, -1), { ...last, title: 'Asked to repair a malformed step ×' + n }]
      }
      return [...rows, { key: e.runId + 'r' + e.step.seq, agent: e.agent, kind: 'repair', title: 'Asked to repair a malformed step', detail: e.step.error, ok: false }]
    }
    case 'final':
      return [
        ...rows,
        { key: e.runId + 'f', agent: e.agent, kind: 'final', title: e.grounding.ok ? 'Final answer, grounded' : 'Final answer, not grounded', ok: e.grounding.ok },
      ]
    default:
      return rows
  }
}

/** Puts a scenario the agents simulated into the person's lives: this life when it is the same job, a new life otherwise. */
function adopt(spec: LifeSpec, sc: Scenario) {
  const home = typeof sc.home === 'string' ? sc.home : sc.home.id
  const fields = {
    home,
    mobility: sc.mobility,
    lifestyle: sc.lifestyle ?? spec.lifestyle,
    disruptions: sc.disruptions ?? [],
    interventions: sc.interventions ?? [],
    seed: sc.seed,
  }
  if (sc.opportunity.id === spec.opportunity) actions.update(spec.id, (l) => ({ ...l, ...fields }))
  else actions.add({ persona: spec.persona, opportunity: sc.opportunity.id, ...fields })
}

/** The answer's options, one row each: what it is, its figures, and its own action (resolved by the engine toolbox,
 * not parsed from text). Anything the agents named that is not in a list gets a row of its own. */
function Actions({ out, applicable, spec, metro }: { out: Record<string, unknown> | null; applicable: Applicable[]; spec: LifeSpec; metro: Metro }) {
  const [done, setDone] = useState<string | null>(null)
  type Act = { key: string; ref: string; label: string; verb: string; run: () => void }
  const acts: Act[] = []
  for (const a of applicable) {
    if (a.kind === 'listing') {
      if (a.home === spec.home && a.opportunity === spec.opportunity) continue
      const l = metro.byId.get(a.home)
      acts.push({
        key: a.kind + a.id,
        ref: a.home,
        label: (l ? homeTitle(l.name) + ', ' + usd(l.rent) + ' a month' : a.id) + (a.opportunity !== spec.opportunity ? ' (new life)' : ''),
        verb: 'Live here',
        run: () =>
          a.opportunity === spec.opportunity
            ? actions.update(spec.id, (x) => ({ ...x, home: a.home, mobility: a.mobility }))
            : void actions.add({ ...spec, opportunity: a.opportunity, home: a.home, mobility: a.mobility, disruptions: [], interventions: [] }),
      })
    } else if (a.kind === 'scenario') {
      if (a.id === 'S0') continue
      const home = typeof a.scenario.home === 'string' ? a.scenario.home : a.scenario.home.id
      const l = metro.byId.get(home)
      const how = a.choice ? meansName(a.choice.means) + ' at ' + clock(a.choice.depart) : meansName(a.scenario.mobility.means)
      acts.push({
        key: a.kind + a.id,
        ref: a.id,
        label: (a.choice && l ? homeTitle(l.name) + ', ' + how : a.label) + (a.scenario.opportunity.id !== spec.opportunity ? ' (new life)' : ''),
        verb: 'Use this plan',
        run: () => adopt(spec, a.scenario),
      })
    } else {
      acts.push({
        key: a.kind + a.id,
        ref: a.id,
        label: a.interventions.map((iv) => interventionKinds[iv.kind].label).join(' + '),
        verb: 'Apply recovery plan',
        run: () => adopt(spec, a.scenario),
      })
    }
    if (acts.length >= 6) break
  }
  const d = out?.disruption as { kind: AgentDisruption; day: number } | undefined
  if (d && disruptionMap[d.kind] && !applicable.some((a) => a.kind === 'recovery')) {
    acts.push({
      key: 'open-recovery',
      ref: '',
      label: 'This disruption, on day ' + d.day,
      verb: 'Open in Recovery',
      run: () => {
        const day = Math.max(0, Math.min(89, d.day - 1))
        actions.update(spec.id, (x) => ({ ...x, disruptions: [...x.disruptions, { kind: disruptionMap[d.kind]!, day }] }))
        clockStore.set({ day })
        actions.panel('recover')
      },
    })
  }
  const list = (k: string) => (Array.isArray(out?.[k]) ? (out![k] as unknown[]) : [])
  const shortlist = list('shortlist') as { listingId: string; title?: string; rentCents: number; commuteMin: number; reason: string }[]
  const options = list('options') as { scenarioId: string; label?: string; savingsCents: number; p90Minutes: number }[]
  const plans = list('plans') as { planId: string; title: string; steps: string[]; savingsCents: number; recoveredCents: number }[]
  const used = new Set<string>()
  const take = (ref: string) => {
    const a = acts.find((x) => x.ref === ref && !used.has(x.key))
    if (a) used.add(a.key)
    return a
  }
  const rows: { key: string; title: string; figures: string; note?: string; act?: Act }[] = [
    ...shortlist.map((x) => ({ key: 's' + x.listingId, title: x.title ?? x.listingId, figures: usd(x.rentCents) + ' a month · ' + Math.round(x.commuteMin) + ' min to work', note: x.reason, act: take(x.listingId) })),
    ...options.map((x) => ({ key: 'o' + x.scenarioId, title: x.label ?? x.scenarioId, figures: 'saves ' + usd(x.savingsCents) + ' · ' + Math.round(x.p90Minutes) + ' min on a bad day', act: take(x.scenarioId) })),
    ...plans.map((x) => ({ key: 'p' + x.planId, title: x.title, figures: 'recovers ' + usd(x.recoveredCents), note: x.steps.join(' · '), act: take(x.planId) })),
  ]
  for (const a of acts) if (!used.has(a.key)) rows.push({ key: a.key, title: a.label, figures: '', act: a })
  if (!rows.length) return null
  return (
    <div className="answer-actions" role="group" aria-label="Apply to your life">
      <ol className="options">
        {rows.map((r) => (
          <li key={r.key}>
            <span className="option-what">
              <strong>{r.title}</strong>
              {r.figures && <span className="option-figures">{r.figures}</span>}
              {r.note && <small>{r.note}</small>}
            </span>
            {r.act && (
              <button
                className="ghost"
                aria-label={r.act.verb + ': ' + r.act.label}
                onClick={() => {
                  r.act!.run()
                  setDone(r.act!.label)
                }}
              >
                {r.act.verb}
              </button>
            )}
          </li>
        ))}
      </ol>
      {done && (
        <p className="hint applied" role="status">
          Applied: {done.replace(/ \(new life\)$/, '')}. The season re-simulated.
        </p>
      )}
    </div>
  )
}

function Details({ out }: { out: Record<string, unknown> | null }) {
  if (!out) return null
  const list = (k: string) => (Array.isArray(out[k]) ? (out[k] as unknown[]) : [])
  const chapters = list('chapters') as { title: string; text: string }[]
  const tradeoffs = [...list('tradeoffs'), ...list('risks')] as string[]
  if (!chapters.length && !tradeoffs.length) return null
  return (
    <div className="answer-details">
      {chapters.map((c) => (
        <div key={c.title} className="chapter">
          <h4>{c.title}</h4>
          <p>{c.text}</p>
        </div>
      ))}
      {tradeoffs.length > 0 && (
        <ul className="bullets">
          {tradeoffs.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
