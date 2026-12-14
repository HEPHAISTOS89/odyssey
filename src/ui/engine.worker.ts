import { ensemble, type Scenario } from '../model/life'
import { exploring, type ExploreBase, type ExploreOptions } from '../model/optimize'
import { recover, type RecoverOptions } from '../model/recovery'
import type { Opportunity, Persona } from '../model/people'
import { createEngineToolbox, type Applicable, type CurrentLife } from '../agents/engine'
import {
  createAnthropicProvider,
  createBridgeProvider,
  createOpenAICompatibleProvider,
  createPlannerProvider,
  orchestrate,
  type AgentEvent,
  type Provider,
} from '../agents'
import { loadMetro } from './metros'

/** Heavy engine work off the main thread: matched-seed ensembles, the optimiser, the recovery planner and the
 * agent pipeline (whose tools call the engine). The worker builds its own city models from the same files and
 * the engine is deterministic, so results equal what the main thread would compute. */
export type ProviderChoice =
  | { id: 'local-planner' }
  | { id: 'claude-bridge'; model?: string }
  | { id: 'anthropic'; key: string; model?: string }
  | { id: 'openai-compatible'; key: string; baseUrl: string; model: string }
export type JobRequest = { id: number; city: string } & (
  | { kind: 'ensemble'; scenario: Scenario; count: number; hazards: boolean }
  | { kind: 'explore'; base: ExploreBase; options: ExploreOptions }
  | { kind: 'recover'; scenario: Scenario; options: RecoverOptions }
  | {
      kind: 'ask'
      request: string
      persona: Persona
      provider: ProviderChoice
      context: string
      current: CurrentLife | null
      opportunities: Opportunity[]
    }
)
export type JobMessage =
  | { id: number; type: 'progress'; done: number; total: number; note?: string }
  | { id: number; type: 'event'; event: AgentEvent }
  | { id: number; type: 'result'; value: unknown }
  | { id: number; type: 'error'; message: string }
export type AbortMessage = { abort: number }

const post = (m: JobMessage) => (self as unknown as { postMessage(m: JobMessage): void }).postMessage(m)
const aborts = new Map<number, AbortController>()
const phases = {
  prune: 'Pruning the plan space',
  seed: 'Seeding plans',
  evolve: 'Evolving plans',
  refine: 'Simulating every seed of the front',
  done: 'Done',
}

function provider(p: ProviderChoice): Provider {
  switch (p.id) {
    case 'claude-bridge':
      return createBridgeProvider(p.model ? { model: p.model } : {})
    case 'anthropic':
      return createAnthropicProvider({ apiKey: p.key, browser: true, ...(p.model ? { model: p.model } : {}) })
    case 'openai-compatible':
      return createOpenAICompatibleProvider({ apiKey: p.key, baseUrl: p.baseUrl, model: p.model })
    default:
      return createPlannerProvider()
  }
}

async function run(req: JobRequest) {
  switch (req.kind) {
    case 'ensemble': {
      const metro = await loadMetro(req.city)
      post({ id: req.id, type: 'progress', done: 0, total: req.count, note: 'Running matched seeds' })
      return ensemble(metro, req.scenario, req.count, undefined, { hazards: req.hazards })
    }
    case 'explore': {
      const metro = await loadMetro(req.city)
      const it = exploring(metro, req.base, req.options)
      let last = 0
      for (;;) {
        const r = it.next()
        if (r.done) return r.value
        const now = Date.now()
        if (now - last > 60) {
          last = now
          const p = r.value
          post({
            id: req.id,
            type: 'progress',
            done: p.done,
            total: p.total,
            note: `${phases[p.phase]} · ${p.evaluated} plans evaluated, ${p.front} on the front`,
          })
        }
      }
    }
    case 'recover': {
      const metro = await loadMetro(req.city)
      post({ id: req.id, type: 'progress', done: 0, total: 0, note: 'Searching interventions and simulating each plan' })
      return recover(metro, req.scenario, req.options)
    }
    case 'ask': {
      const ctrl = new AbortController()
      aborts.set(req.id, ctrl)
      try {
        const toolbox = createEngineToolbox({
          metros: (city: string) => loadMetro(city),
          persona: req.persona,
          ...(req.current ? { current: req.current } : {}),
          opportunities: req.opportunities,
        })
        const result = await orchestrate({
          request: req.context ? `${req.request}\n\n(Context from the interface: ${req.context})` : req.request,
          provider: provider(req.provider),
          toolbox,
          signal: ctrl.signal,
          onEvent: (event) => post({ id: req.id, type: 'event', event }),
        })
        // every id the answer names (scenarios S…, recovery plans R…, listings) resolved to engine objects to apply
        const ids = new Set<string>()
        const walk = (v: unknown) => {
          if (typeof v === 'string') ids.add(v)
          else if (Array.isArray(v)) v.forEach(walk)
          else if (v && typeof v === 'object') Object.values(v).forEach(walk)
        }
        walk(result.answer?.output ?? null)
        const applicable: Applicable[] = []
        for (const id of ids) {
          const a = toolbox.resolve(id)
          if (a && !applicable.some((x) => x.kind === a.kind && x.id === a.id)) applicable.push(a)
        }
        return { ...result, applicable }
      } finally {
        aborts.delete(req.id)
      }
    }
  }
}
self.onmessage = async (e: MessageEvent<JobRequest | AbortMessage>) => {
  if ('abort' in e.data) {
    aborts.get(e.data.abort)?.abort()
    return
  }
  const req = e.data
  try {
    const value = await run(req)
    post({ id: req.id, type: 'result', value })
  } catch (err) {
    post({ id: req.id, type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
