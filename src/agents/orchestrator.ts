import { ROLES } from './roles'
import { runAgent, type RunOptions } from './runtime'
import type {
  AgentEvent,
  AgentRole,
  AgentRunResult,
  AgentTrace,
  Answer,
  GroundingReport,
  Limits,
  PipelineId,
  Provider,
  ProviderInfo,
  RoleId,
  RouteDecision,
  RunStatus,
  ToolRecord,
  Toolbox,
  TraceStep,
  Usage,
} from './types'
import { addUsage, newId, zeroUsage } from './util'

export const PIPELINES: Record<PipelineId, RoleId[]> = {
  relocate: ['housing-scout', 'life-planner', 'narrator'],
  disruption: ['recovery', 'narrator'],
  plan: ['life-planner', 'narrator'],
}

const SIGNALS: Record<RoleId, RegExp> = {
  recovery:
    /\b(disruption|outage|strike|laid off|lose my job|lost my job|emergency|recover|recovery|broke down|storm|flood|medical|hospital|repair|increase|hike|goes up|what if|delayed|hours (?:are )?cut|cut my hours|roommate (?:leaves|left|moves out))\b/g,
  'housing-scout':
    /\b(apartments?|homes?|housing|listings?|studio|flat|rooms?|rent|neighbou?rhoods?|lease|place to (?:live|stay)|where (?:should|could|can) i live|sublet)\b/g,
  'life-planner':
    /\b(plan|planning|compare|comparison|best|optimi[sz]e|trade-?offs?|save|saving|savings|budget|should i|which (?:offer|option|city)|future|scenarios?|afford|pareto)\b/g,
  narrator: /\b(explain|story|narrate|tell me|walk me through|what happened|describe|summari[sz]e|in plain)\b/g,
}
const PRIORITY: RoleId[] = ['recovery', 'housing-scout', 'life-planner', 'narrator']

/** Deterministic, inspectable routing: keyword evidence per role, ties broken by priority. */
export function route(request: string, mode: 'auto' | RoleId | PipelineId = 'auto'): RouteDecision {
  const text = request.toLowerCase()
  const scores = Object.fromEntries(PRIORITY.map((r) => [r, text.match(SIGNALS[r])?.length ?? 0])) as Record<RoleId, number>
  if (mode !== 'auto') {
    if (mode in PIPELINES)
      return { kind: 'pipeline', pipeline: mode as PipelineId, roles: PIPELINES[mode as PipelineId], reason: `requested pipeline "${mode}"`, scores }
    return { kind: 'single', roles: [mode as RoleId], reason: `requested role "${mode}"`, scores }
  }
  const top = Math.max(...Object.values(scores))
  if (top === 0) return { kind: 'single', roles: ['life-planner'], reason: 'no specific signal; planning is the default', scores }
  const lead = PRIORITY.find((r) => scores[r] === top)!
  const pipeline = (id: PipelineId, why: string): RouteDecision => ({ kind: 'pipeline', pipeline: id, roles: PIPELINES[id], reason: why, scores })
  if (lead === 'recovery')
    return scores.narrator > 0
      ? pipeline('disruption', 'disruption with a request to explain the outcome')
      : { kind: 'single', roles: ['recovery'], reason: 'the request describes a disruption', scores }
  if (scores['housing-scout'] > 0 && scores['life-planner'] > 0)
    return pipeline('relocate', 'housing search followed by planning the season')
  if (lead === 'housing-scout') return { kind: 'single', roles: ['housing-scout'], reason: 'the request is about finding a home', scores }
  if (lead === 'life-planner')
    return scores.narrator > 0
      ? pipeline('plan', 'plan the season, then explain it in plain language')
      : { kind: 'single', roles: ['life-planner'], reason: 'the request is about planning and trade-offs', scores }
  return { kind: 'single', roles: ['narrator'], reason: 'the request asks for an explanation', scores }
}

export interface OrchestrateOptions {
  request: string
  provider: Provider
  toolbox: Toolbox
  mode?: 'auto' | RoleId | PipelineId
  /** Role overrides (custom prompts, tools, limits). */
  roles?: Partial<Record<RoleId, AgentRole>>
  limits?: Partial<Limits>
  signal?: AbortSignal
  onEvent?: (event: AgentEvent) => void
  groundingRepairs?: number
  now?: () => number
}

export interface PipelineTrace {
  id: string
  route: RouteDecision
  provider: ProviderInfo
  toolbox: { id: string; label: string; synthetic: boolean }
  status: RunStatus
  startedAt: number
  durationMs: number
  runs: AgentTrace[]
  /** Every step of every run, in order, sequence renumbered, `at` relative to the pipeline start. */
  steps: TraceStep[]
  usage: Usage
}

export interface OrchestratorResult {
  id: string
  route: RouteDecision
  status: RunStatus
  runs: AgentRunResult[]
  /** Answer of the last agent that finished. */
  answer: Answer | null
  /** Grounding of every finished run; ok only if all are. */
  grounding: { ok: boolean; byAgent: { agent: RoleId; report: GroundingReport }[] }
  trace: PipelineTrace
  usage: Usage
}

function handoff(role: AgentRole, run: AgentRunResult) {
  const findings = run.answer?.output ?? { summary: run.answer?.text ?? '' }
  return `Findings from the ${role.name} earlier in this session (scenario and listing ids are valid; numbers came from engine tools):\n${JSON.stringify(findings)}`
}

/** Routes a request to one role or a short pipeline and merges the traces. */
export async function orchestrate(o: OrchestrateOptions): Promise<OrchestratorResult> {
  const now = o.now ?? (() => Date.now())
  const startedAt = now()
  const id = newId('orc')
  const decision = route(o.request, o.mode ?? 'auto')
  try {
    o.onEvent?.({ type: 'route', agent: 'orchestrator', route: decision })
  } catch {
    // listener errors never break a run
  }
  const runs: AgentRunResult[] = []
  const prior: ToolRecord[] = []
  let context: string | undefined
  let status: RunStatus = 'done'
  for (const roleId of decision.roles) {
    const role = o.roles?.[roleId] ?? ROLES[roleId]
    const options: RunOptions = {
      role,
      request: o.request,
      provider: o.provider,
      toolbox: o.toolbox,
      priorRecords: [...prior],
      ...(context ? { context } : {}),
      ...(o.limits ? { limits: o.limits } : {}),
      ...(o.signal ? { signal: o.signal } : {}),
      ...(o.onEvent ? { onEvent: o.onEvent } : {}),
      ...(o.groundingRepairs !== undefined ? { groundingRepairs: o.groundingRepairs } : {}),
      now,
    }
    const run = await runAgent(options)
    runs.push(run)
    prior.push(...run.records)
    status = run.status
    if (run.status !== 'done') break
    context = handoff(role, run)
  }
  let seq = 0
  const steps = runs.flatMap((r) =>
    r.trace.steps.map((s) => ({ ...s, seq: seq++, at: s.at + (r.trace.startedAt - startedAt) })),
  )
  const usage = runs.reduce((u, r) => addUsage(u, r.usage), zeroUsage())
  const finished = runs.filter((r) => r.status === 'done' && r.answer)
  const byAgent = finished.filter((r) => r.grounding).map((r) => ({ agent: r.agent, report: r.grounding! }))
  return {
    id,
    route: decision,
    status,
    runs,
    answer: finished.at(-1)?.answer ?? null,
    grounding: { ok: byAgent.every((g) => g.report.ok), byAgent },
    trace: {
      id,
      route: decision,
      provider: o.provider.info,
      toolbox: { id: o.toolbox.id, label: o.toolbox.label, synthetic: o.toolbox.synthetic },
      status,
      startedAt,
      durationMs: now() - startedAt,
      runs: runs.map((r) => r.trace),
      steps,
      usage,
    },
    usage,
  }
}
