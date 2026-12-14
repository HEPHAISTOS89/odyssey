import { checkGrounding, type GroundingOptions } from './grounding'
import { describeIssues, validate } from './schema'
import {
  FINAL_TOOL,
  type AgentEvent,
  type AgentMessage,
  type AgentRole,
  type AgentRunResult,
  type AgentTrace,
  type Answer,
  type GroundingReport,
  type Limits,
  type Provider,
  type ProviderResponse,
  type RunStatus,
  type ToolRecord,
  type ToolResult,
  type ToolSpec,
  type Toolbox,
  type TraceStep,
} from './types'
import { abortError, addUsage, compactJson, digest, newId, redactDeep, scrubSecrets, zeroUsage } from './util'

export const DEFAULT_LIMITS: Limits = {
  maxSteps: 10,
  maxTokens: 400_000,
  timeoutMs: 180_000,
  maxRepairs: 4,
  toolTimeoutMs: 30_000,
  maxResultChars: 12_000,
}

export interface RunOptions {
  role: AgentRole
  request: string
  provider: Provider
  toolbox: Toolbox
  /** Findings handed over by an earlier agent; never treated as ground truth. */
  context?: string
  /** Tool records of earlier runs in the same pipeline: they count as ground truth. */
  priorRecords?: readonly ToolRecord[]
  limits?: Partial<Limits>
  signal?: AbortSignal
  onEvent?: (event: AgentEvent) => void
  runId?: string
  now?: () => number
  /** Revision rounds offered when a final answer carries numbers no tool returned. */
  groundingRepairs?: number
  grounding?: Partial<GroundingOptions>
}

export function finalTool(role: AgentRole): ToolSpec {
  return {
    name: FINAL_TOOL,
    description:
      'Finish the task. Call it alone, once you have the tool results you need. Every number in the answer must come from a tool result or from the user.',
    schema: role.output,
  }
}

function errorMessage(err: unknown) {
  if (err instanceof Error) return err.message || err.name
  return typeof err === 'string' ? err : 'unknown error'
}

function withTimeout<T>(work: Promise<T>, ms: number, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(abortError(signal))
    const timer = setTimeout(() => finish(() => reject(new Error(`tool timed out after ${ms} ms`))), ms)
    const onAbort = () => finish(() => reject(abortError(signal)))
    const finish = (fn: () => void) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      fn()
    }
    signal.addEventListener('abort', onAbort, { once: true })
    work.then(
      (v) => finish(() => resolve(v)),
      (e) => finish(() => reject(e)),
    )
  })
}

/** Streams text deltas through redaction without letting a secret split across chunks slip out. */
function deltaRelay(emit: (text: string) => void, redact: (s: string) => string) {
  let pending = ''
  return {
    push(text: string) {
      pending += text
      if (pending.length < 384) return
      for (let i = pending.length - 256; i > 0; i--)
        if (/\s/.test(pending[i])) {
          emit(redact(pending.slice(0, i + 1)))
          pending = pending.slice(i + 1)
          return
        }
    },
    flush() {
      if (pending) emit(redact(pending))
      pending = ''
    },
  }
}

function summaryOf(output: unknown) {
  if (output && typeof output === 'object' && typeof (output as { summary?: unknown }).summary === 'string')
    return (output as { summary: string }).summary
  return JSON.stringify(output)
}

/** One agent on one request: the tool loop with budgets, repair, trace and grounding check. */
export async function runAgent(o: RunOptions): Promise<AgentRunResult> {
  const limits: Limits = { ...DEFAULT_LIMITS, ...(o.role.maxSteps ? { maxSteps: o.role.maxSteps } : {}), ...o.limits }
  const now = o.now ?? (() => Date.now())
  const startedAt = now()
  const runId = o.runId ?? newId('run')
  const agent = o.role.id
  const info = o.provider.info
  const redact = (s: string) => o.provider.redact(scrubSecrets(s))
  const emit = (event: AgentEvent) => {
    try {
      o.onEvent?.(event)
    } catch {
      // A failing listener must not break the run.
    }
  }

  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort(new Error('time budget exhausted'))
  }, limits.timeoutMs)
  const relay = () => ctrl.abort(o.signal?.reason ?? new Error('aborted'))
  if (o.signal?.aborted) relay()
  else o.signal?.addEventListener('abort', relay, { once: true })
  const signal = ctrl.signal

  const available = new Map(o.toolbox.list().map((t) => [t.name, t]))
  const allowed = o.role.tools.filter((n) => available.has(n) && n !== FINAL_TOOL).map((n) => available.get(n)!)
  const allowedNames = new Set(allowed.map((t) => t.name))
  const fin = finalTool(o.role)
  const prior = o.priorRecords ?? []

  const steps: TraceStep[] = []
  const records: ToolRecord[] = []
  const messages: AgentMessage[] = [
    { role: 'user', text: o.context ? `${o.request}\n\n<context>\n${o.context}\n</context>` : o.request },
  ]
  let usage = zeroUsage()
  let seq = 0
  let status: RunStatus = 'step-limit'
  let answer: Answer | null = null
  let grounding: GroundingReport | null = null
  let error: string | undefined
  let repairs = 0
  let nudged = false
  let groundingRounds = 0
  const at = () => now() - startedAt
  const stopped = (): RunStatus => (timedOut ? 'time-budget' : 'aborted')
  const record = (s: Omit<TraceStep, 'seq' | 'agent'>) => {
    const step: TraceStep = { seq: seq++, agent, ...s }
    steps.push(step)
    return step
  }

  emit({ type: 'run-start', runId, agent, provider: info, request: redact(o.request), at: startedAt })

  try {
    outer: for (let step = 1; step <= limits.maxSteps; step++) {
      if (signal.aborted) {
        status = stopped()
        break
      }
      const last = step === limits.maxSteps
      emit({ type: 'model-start', runId, agent, step })
      const t0 = now()
      const relay = deltaRelay((text) => emit({ type: 'delta', runId, agent, step, text }), redact)
      let res: ProviderResponse
      try {
        res = await o.provider.complete({
          agent,
          system: o.role.system,
          messages,
          tools: last ? [fin] : [...allowed, fin],
          final: last,
          signal,
          onDelta: (d) => d.type === 'text' && relay.push(d.text),
        })
        relay.flush()
      } catch (err) {
        relay.flush()
        if (signal.aborted) {
          status = stopped()
          break
        }
        error = redact(errorMessage(err))
        const s = record({ step, kind: 'model', ok: false, error, at: t0 - startedAt, durationMs: now() - t0 })
        emit({ type: 'model-end', runId, agent, step: s })
        status = 'error'
        break
      }
      usage = addUsage(usage, res.usage)
      const modelStep = record({
        step,
        kind: 'model',
        ok: res.stop !== 'malformed' && res.stop !== 'refusal',
        at: t0 - startedAt,
        durationMs: now() - t0,
        usage: res.usage,
        stop: res.stop,
        calls: res.calls.map((c) => c.name),
        digest: digest(redactDeep({ text: res.text, calls: res.calls.map((c) => c.name) }, redact)),
        ...(res.problem ? { error: redact(res.problem) } : {}),
      })
      emit({ type: 'model-end', runId, agent, step: modelStep })

      if (res.stop === 'refusal') {
        status = 'refused'
        error = 'the model declined this request'
        break
      }
      if (res.stop === 'malformed') {
        messages.push({ role: 'assistant', text: res.text, calls: [] })
        const problem = res.problem ?? 'unreadable reply'
        messages.push({ role: 'user', text: `Your last reply could not be used: ${problem}. Reply with exactly one JSON object as specified.` })
        const s = record({ step, kind: 'repair', ok: false, error: redact(problem), at: at(), durationMs: 0 })
        emit({ type: 'repair', runId, agent, step: s })
        if (++repairs > limits.maxRepairs) {
          status = 'error'
          error = 'too many unusable replies'
          break
        }
        continue
      }

      messages.push({ role: 'assistant', text: res.text, calls: res.calls, ...(res.native ? { native: res.native } : {}) })

      if (res.calls.length === 0) {
        if (!nudged && !last) {
          nudged = true
          messages.push({
            role: 'user',
            text: `If you are done, call ${FINAL_TOOL} with the answer object. Otherwise call the tools you need.`,
          })
          const s = record({ step, kind: 'repair', ok: false, error: `no ${FINAL_TOOL} call`, at: at(), durationMs: 0 })
          emit({ type: 'repair', runId, agent, step: s })
          continue
        }
        answer = { text: res.text.trim(), output: null }
        grounding = checkGrounding(answer, [...prior, ...records], [o.request], o.grounding)
        status = 'done'
        break
      }

      const results: ToolResult[] = []
      const others = res.calls.filter((c) => c.name !== FINAL_TOOL)
      for (const call of res.calls) {
        const t1 = now()
        const reject = (message: string, kind: 'repair' | 'tool' = 'repair') => {
          const clean = redact(message)
          results.push({ callId: call.id, name: call.name, ok: false, content: JSON.stringify({ error: clean }) })
          const s = record({
            step,
            kind,
            tool: call.name,
            callId: call.id,
            args: redactDeep(call.args, redact),
            ok: false,
            error: clean,
            at: t1 - startedAt,
            durationMs: now() - t1,
          })
          emit({ type: kind === 'repair' ? 'repair' : 'tool-end', runId, agent, step: s })
          if (kind === 'repair') repairs++
        }
        if (call.problem) {
          reject(`could not read this call (${call.problem}); send it again with valid JSON arguments`)
          continue
        }
        if (call.name === FINAL_TOOL) {
          if (others.length) {
            reject(`call ${FINAL_TOOL} alone, after the results of your other calls have arrived`)
            continue
          }
          const issues = validate(o.role.output, call.args)
          if (issues.length) {
            reject(`invalid answer: ${describeIssues(issues)}. Call ${FINAL_TOOL} again with a corrected object.`)
            continue
          }
          const candidate: Answer = { text: summaryOf(call.args), output: call.args as Record<string, unknown> }
          const report = checkGrounding(candidate, [...prior, ...records], [o.request], o.grounding)
          if (!report.ok && groundingRounds < (o.groundingRepairs ?? 1) && !last) {
            groundingRounds++
            reject(
              `these numbers do not appear in any tool result: ${report.ungrounded.map((c) => c.text).join(', ')}. ` +
                `Use only numbers returned by tools (call a tool to compute anything else) and call ${FINAL_TOOL} again.`,
            )
            repairs-- // a grounding revision is bounded by groundingRepairs, not maxRepairs
            continue
          }
          answer = candidate
          grounding = report
          results.push({ callId: call.id, name: call.name, ok: true, content: '{"accepted":true}' })
          const s = record({
            step,
            kind: 'tool',
            tool: FINAL_TOOL,
            callId: call.id,
            args: redactDeep(call.args, redact),
            ok: true,
            digest: digest(redactDeep(call.args, redact)),
            at: t1 - startedAt,
            durationMs: now() - t1,
          })
          emit({ type: 'tool-end', runId, agent, step: s })
          continue
        }
        if (last) {
          reject(`no tool calls are left; call ${FINAL_TOOL} now`)
          continue
        }
        if (!allowedNames.has(call.name)) {
          reject(
            available.has(call.name)
              ? `tool "${call.name}" is not available to this agent`
              : `unknown tool "${call.name}"; available: ${[...allowedNames, FINAL_TOOL].join(', ')}`,
          )
          continue
        }
        const tool = o.toolbox.get(call.name)!
        const issues = validate(tool.schema, call.args)
        if (issues.length) {
          reject(`invalid arguments: ${describeIssues(issues)}. Fix them and call ${call.name} again.`)
          continue
        }
        // Engine tools compute synchronously; awaiting them only queues microtasks. Yield one macrotask so the time
        // budget timer and an abort posted by the interface can land between the calls of one step.
        await new Promise((resolve) => setTimeout(resolve, 0))
        if (signal.aborted) {
          status = stopped()
          break outer
        }
        emit({ type: 'tool-start', runId, agent, step, callId: call.id, tool: call.name, args: redactDeep(call.args, redact) })
        try {
          const result = await withTimeout(
            Promise.resolve().then(() => tool.run(call.args, { signal, agent, runId, callId: call.id })),
            limits.toolTimeoutMs,
            signal,
          )
          const durationMs = now() - t1
          records.push({ callId: call.id, agent, tool: call.name, args: call.args, ok: true, result, step, durationMs })
          results.push({ callId: call.id, name: call.name, ok: true, content: compactJson(result, limits.maxResultChars) })
          const s = record({
            step,
            kind: 'tool',
            tool: call.name,
            callId: call.id,
            args: redactDeep(call.args, redact),
            ok: true,
            digest: digest(redactDeep(result, redact)),
            at: t1 - startedAt,
            durationMs,
          })
          emit({ type: 'tool-end', runId, agent, step: s })
        } catch (err) {
          if (signal.aborted) {
            status = stopped()
            break outer
          }
          const message = redact(errorMessage(err))
          records.push({
            callId: call.id,
            agent,
            tool: call.name,
            args: call.args,
            ok: false,
            result: null,
            error: message,
            step,
            durationMs: now() - t1,
          })
          reject(message, 'tool')
        }
      }

      if (answer) {
        status = 'done'
        break
      }
      if (repairs > limits.maxRepairs) {
        status = 'error'
        error = 'too many invalid tool calls'
        break
      }
      messages.push({ role: 'tool', results })
      if (usage.inputTokens + usage.outputTokens > limits.maxTokens) {
        status = 'token-budget'
        break
      }
    }
  } finally {
    clearTimeout(timer)
    o.signal?.removeEventListener('abort', relay)
  }

  if (answer && grounding) emit({ type: 'final', runId, agent, answer: redactDeep(answer, redact), grounding })
  const trace: AgentTrace = {
    runId,
    agent,
    provider: info,
    toolbox: { id: o.toolbox.id, label: o.toolbox.label, synthetic: o.toolbox.synthetic },
    request: redact(o.request),
    status,
    startedAt,
    durationMs: now() - startedAt,
    steps,
    usage,
    answer: answer ? redactDeep(answer, redact) : null,
    grounding,
    ...(error ? { error } : {}),
  }
  emit({ type: 'run-end', runId, agent, status, trace })
  return {
    runId,
    agent,
    provider: info,
    status,
    answer: trace.answer,
    grounding,
    trace,
    records,
    messages,
    usage,
    ...(error ? { error } : {}),
  }
}

/** Async-iterable view of a run's events, for interfaces that render the trace live. */
export function streamAgent(o: Omit<RunOptions, 'onEvent'>): {
  events: AsyncIterable<AgentEvent>
  result: Promise<AgentRunResult>
} {
  const channel = createChannel<AgentEvent>()
  const result = runAgent({ ...o, onEvent: channel.push }).finally(channel.close)
  return { events: channel.iterable, result }
}

export function createChannel<T>() {
  const queue: T[] = []
  const waiters: ((r: IteratorResult<T>) => void)[] = []
  let closed = false
  return {
    push: (value: T) => {
      if (closed) return
      const waiter = waiters.shift()
      if (waiter) waiter({ value, done: false })
      else queue.push(value)
    },
    close: () => {
      closed = true
      for (const w of waiters.splice(0)) w({ value: undefined as T, done: true })
    },
    iterable: {
      [Symbol.asyncIterator]: (): AsyncIterator<T> => ({
        next: () =>
          queue.length
            ? Promise.resolve({ value: queue.shift()!, done: false })
            : closed
              ? Promise.resolve({ value: undefined as T, done: true })
              : new Promise((resolve) => waiters.push(resolve)),
      }),
    } as AsyncIterable<T>,
  }
}
