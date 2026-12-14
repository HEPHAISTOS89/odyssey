import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createMockToolbox,
  createToolbox,
  FINAL_TOOL,
  ROLES,
  runAgent,
  streamAgent,
  TOOL_SPECS,
  type AgentEvent,
  type ToolResults,
  type Toolbox,
} from '../../src/agents/index.ts'
import { call, finish, lastResults, resultOf, scripted } from './fakes.ts'

const scout = ROLES['housing-scout']

function counting(toolbox: Toolbox) {
  const calls: { name: string; args: unknown }[] = []
  const wrapped: Toolbox = {
    ...toolbox,
    list: () => toolbox.list(),
    get: (name) => {
      const tool = toolbox.get(name)
      return tool && { ...tool, run: (args, ctx) => (calls.push({ name, args }), tool.run(args, ctx)) }
    },
  }
  return { toolbox: wrapped, calls }
}

test('the loop reaches a final answer through tool calls, with a complete trace and live events', async () => {
  const provider = scripted([
    () => ({ calls: [call('search_listings', { city: 'seattle', limit: 3, sort: 'rent' })] }),
    (req) => {
      const found = resultOf<ToolResults['search_listings']>(req, 'search_listings')
      const l = found.listings[0]
      return {
        calls: [
          finish({
            summary: `Cheapest: ${l.title} at $${(l.rentCents / 100).toLocaleString('en-US')} a month.`,
            shortlist: [{ listingId: l.id, rentCents: l.rentCents, commuteMin: l.commuteMin, reason: 'cheapest' }],
          }),
        ],
      }
    },
  ])
  const events: AgentEvent[] = []
  const r = await runAgent({ role: scout, request: 'Cheapest home in Seattle?', provider, toolbox: createMockToolbox(), onEvent: (e) => events.push(e) })
  assert.equal(r.status, 'done')
  assert.equal(r.records.length, 1)
  assert.ok(r.answer?.output)
  assert.equal(r.grounding?.ok, true, JSON.stringify(r.grounding?.ungrounded))
  assert.ok((r.grounding?.checked ?? 0) >= 2)
  const kinds = r.trace.steps.map((s) => `${s.kind}:${s.tool ?? ''}`)
  assert.deepEqual(kinds, ['model:', 'tool:search_listings', 'model:', `tool:${FINAL_TOOL}`])
  for (const s of r.trace.steps) {
    assert.equal(s.agent, 'housing-scout')
    assert.equal(typeof s.durationMs, 'number')
    assert.equal(typeof s.at, 'number')
  }
  const toolStep = r.trace.steps[1]
  assert.deepEqual(toolStep.args, { city: 'seattle', limit: 3, sort: 'rent' })
  assert.match(toolStep.digest!.hash, /^[0-9a-f]{8}$/)
  assert.match(toolStep.digest!.preview, /returned:3/)
  assert.deepEqual(r.trace.steps[0].usage, { inputTokens: 10, outputTokens: 5 })
  assert.deepEqual(r.usage, { inputTokens: 20, outputTokens: 10 })
  assert.deepEqual(
    events.map((e) => e.type),
    ['run-start', 'model-start', 'model-end', 'tool-start', 'tool-end', 'model-start', 'model-end', 'tool-end', 'final', 'run-end'],
  )
  assert.equal(r.trace.toolbox.synthetic, true)
})

test('schema-invalid arguments are rejected, never executed, and the model is asked again', async () => {
  const { toolbox, calls } = counting(createMockToolbox())
  const provider = scripted([
    () => ({ calls: [call('search_listings', { city: 'Seattle!!', limit: 99, color: 'red' })] }),
    (req) => {
      const [bad] = lastResults(req)
      assert.equal(bad.ok, false)
      assert.match(bad.content, /invalid arguments/)
      assert.match(bad.content, /\$\.city must match/)
      assert.match(bad.content, /\$\.limit must be <= 25/)
      assert.match(bad.content, /\$\.color is not allowed/)
      return { calls: [call('search_listings', { city: 'seattle', limit: 2 })] }
    },
    (req) => {
      const l = resultOf<ToolResults['search_listings']>(req, 'search_listings').listings[0]
      return { calls: [finish({ summary: 'ok', shortlist: [{ listingId: l.id, rentCents: l.rentCents, commuteMin: l.commuteMin, reason: 'fits' }] })] }
    },
  ])
  const r = await runAgent({ role: scout, request: 'homes', provider, toolbox })
  assert.equal(r.status, 'done')
  assert.deepEqual(calls.map((c) => c.args), [{ city: 'seattle', limit: 2 }])
  const repair = r.trace.steps.find((s) => s.kind === 'repair')
  assert.ok(repair && repair.tool === 'search_listings' && /invalid arguments/.test(repair.error!))
})

test('an invalid final answer is rejected against the role output schema', async () => {
  const provider = scripted([
    () => ({ calls: [finish({ summary: 'no shortlist' })] }),
    (req) => {
      assert.match(lastResults(req)[0].content, /\$\.shortlist is required/)
      return { calls: [call('search_listings', { city: 'seattle', limit: 1 })] }
    },
    (req) => {
      const l = resultOf<ToolResults['search_listings']>(req, 'search_listings').listings[0]
      return { calls: [finish({ summary: 'fixed', shortlist: [{ listingId: l.id, rentCents: l.rentCents, commuteMin: l.commuteMin, reason: 'r' }] })] }
    },
  ])
  const r = await runAgent({ role: scout, request: 'homes', provider, toolbox: createMockToolbox() })
  assert.equal(r.status, 'done')
})

test('the step limit stops a runaway agent; the last step only offers final_answer', async () => {
  const provider = scripted([() => ({ calls: [call('get_context')] })], { loop: true })
  const r = await runAgent({ role: scout, request: 'loop forever', provider, toolbox: createMockToolbox(), limits: { maxSteps: 4 } })
  assert.equal(r.status, 'step-limit')
  assert.equal(provider.requests.length, 4)
  assert.deepEqual(provider.requests[3].tools.map((t) => t.name), [FINAL_TOOL])
  assert.equal(provider.requests[3].final, true)
  assert.ok(provider.requests[0].tools.length > 1)
  assert.equal(r.records.length, 3)
  assert.equal(r.answer, null)
})

test('abort stops a run waiting on the model, and one waiting on a tool', async () => {
  const hang = scripted([
    (req) =>
      new Promise((_resolve, reject) => req.signal!.addEventListener('abort', () => reject(new Error('aborted by test')))),
  ])
  const ctrl = new AbortController()
  setTimeout(() => ctrl.abort(), 20)
  const t0 = Date.now()
  const r = await runAgent({ role: scout, request: 'x', provider: hang, toolbox: createMockToolbox(), signal: ctrl.signal })
  assert.equal(r.status, 'aborted')
  assert.ok(Date.now() - t0 < 1000)

  let sawSignal = false
  const slow = createToolbox({ id: 'slow', label: 'slow', synthetic: true }, [
    {
      ...TOOL_SPECS.get_context,
      run: (_args, ctx) =>
        new Promise(() => {
          ctx.signal.addEventListener('abort', () => (sawSignal = true))
        }),
    },
  ])
  const ctrl2 = new AbortController()
  setTimeout(() => ctrl2.abort(), 20)
  const r2 = await runAgent({ role: scout, request: 'x', provider: scripted([() => ({ calls: [call('get_context')] })]), toolbox: slow, signal: ctrl2.signal })
  assert.equal(r2.status, 'aborted')
  assert.ok(sawSignal)

  const pre = new AbortController()
  pre.abort()
  const r3 = await runAgent({ role: scout, request: 'x', provider: scripted([]), toolbox: createMockToolbox(), signal: pre.signal })
  assert.equal(r3.status, 'aborted')
  assert.equal(r3.trace.steps.length, 0)
})

test('time and token budgets end the run', async () => {
  const slow = scripted([(req) => new Promise((_r, reject) => req.signal!.addEventListener('abort', () => reject(new Error('x'))))])
  const r = await runAgent({ role: scout, request: 'x', provider: slow, toolbox: createMockToolbox(), limits: { timeoutMs: 40 } })
  assert.equal(r.status, 'time-budget')

  const greedy = scripted([() => ({ calls: [call('get_context')] })], { loop: true, usage: { inputTokens: 200_000, outputTokens: 100_000 } })
  const r2 = await runAgent({ role: scout, request: 'x', provider: greedy, toolbox: createMockToolbox(), limits: { maxTokens: 500_000 } })
  assert.equal(r2.status, 'token-budget')
  assert.equal(greedy.requests.length, 2)
})

test('malformed output is repaired without crashing, and too many repairs end the run', async () => {
  const provider = scripted([
    () => ({ stop: 'malformed', text: 'I think I will call search', problem: 'no JSON object found' }),
    (req) => {
      const note = req.messages.at(-1)
      assert.equal(note?.role, 'user')
      assert.match(note?.role === 'user' ? note.text : '', /could not be used: no JSON object found/)
      return { calls: [call('get_context')] }
    },
    () => ({ calls: [{ id: 'bad', name: 'search_listings', args: {}, problem: 'invalid JSON arguments' }] }),
    (req) => {
      assert.match(lastResults(req)[0].content, /could not read this call/)
      return { calls: [call('search_listings', { city: 'dallas', limit: 1 })] }
    },
    (req) => {
      const l = resultOf<ToolResults['search_listings']>(req, 'search_listings').listings[0]
      return { calls: [finish({ summary: 's', shortlist: [{ listingId: l.id, rentCents: l.rentCents, commuteMin: l.commuteMin, reason: 'r' }] })] }
    },
  ])
  const r = await runAgent({ role: scout, request: 'x', provider, toolbox: createMockToolbox() })
  assert.equal(r.status, 'done')
  assert.equal(r.trace.steps.filter((s) => s.kind === 'repair').length, 2)

  const hopeless = scripted([() => ({ stop: 'malformed', text: '???', problem: 'no JSON object found' })], { loop: true })
  const r2 = await runAgent({ role: scout, request: 'x', provider: hopeless, toolbox: createMockToolbox(), limits: { maxRepairs: 2 } })
  assert.equal(r2.status, 'error')
  assert.equal(hopeless.requests.length, 3)
})

test('unknown tools, tools outside the role and failing handlers become error results', async () => {
  const broken = createToolbox({ id: 'b', label: 'b', synthetic: true }, [
    { ...TOOL_SPECS.get_context, run: () => Promise.reject(new Error('engine exploded')) },
    { ...TOOL_SPECS.optimize_plan, run: () => ({}) },
  ])
  const provider = scripted([
    () => ({ calls: [call('teleport', {}), call('optimize_plan', { city: 'seattle', objectives: ['savings', 'commute'] }), call('get_context')] }),
    (req) => {
      const [unknown, outside, failing] = lastResults(req)
      assert.match(unknown.content, /unknown tool .{0,2}teleport/)
      assert.match(outside.content, /not available to this agent/)
      assert.equal(failing.ok, false)
      assert.match(failing.content, /engine exploded/)
      return { text: 'Nothing found.' }
    },
    () => ({ text: 'Nothing found.' }),
  ])
  const r = await runAgent({ role: ROLES.narrator, request: 'x', provider, toolbox: broken })
  assert.equal(r.status, 'done')
  assert.equal(r.answer?.output, null)
  assert.equal(r.answer?.text, 'Nothing found.')
  assert.equal(r.records.filter((x) => !x.ok).length, 1)
})

test('final_answer mixed with other calls is deferred until results arrive', async () => {
  const provider = scripted([
    () => ({ calls: [call('get_context'), finish({ summary: 'too early', chapters: [{ title: 't', text: 'x' }] })] }),
    (req) => {
      const [ctx, fin] = lastResults(req)
      assert.equal(ctx.ok, true)
      assert.match(fin.content, /call final_answer alone/)
      return { calls: [finish({ summary: 'now', chapters: [{ title: 't', text: 'x' }] })] }
    },
  ])
  const r = await runAgent({ role: ROLES.narrator, request: 'x', provider, toolbox: createMockToolbox() })
  assert.equal(r.status, 'done')
  assert.equal(r.answer?.text, 'now')
})

test('an invented number triggers one grounding revision, then is reported if it stays', async () => {
  const invent = (req: Parameters<Parameters<typeof scripted>[0][number]>[0]) => {
    const l = resultOf<ToolResults['search_listings']>(req, 'search_listings').listings[0]
    return { listingId: l.id, rentCents: l.rentCents, commuteMin: l.commuteMin, reason: 'r' }
  }
  const provider = scripted([
    () => ({ calls: [call('search_listings', { city: 'seattle', limit: 1 })] }),
    (req) => ({ calls: [finish({ summary: 'You will save $48,213 this summer.', shortlist: [invent(req)] })] }),
    (req) => {
      assert.match(lastResults(req)[0].content, /do not appear in any tool result: \$48,213/)
      return { calls: [finish({ summary: 'Rent is listed below.', shortlist: [invent(req)] })] }
    },
  ])
  const r = await runAgent({ role: scout, request: 'x', provider, toolbox: createMockToolbox() })
  assert.equal(r.status, 'done')
  assert.equal(r.grounding?.ok, true)

  const stubborn = scripted([
    () => ({ calls: [call('search_listings', { city: 'seattle', limit: 1 })] }),
    (req) => ({ calls: [finish({ summary: 'You will save $48,213 this summer.', shortlist: [invent(req)] })] }),
  ])
  const r2 = await runAgent({ role: scout, request: 'x', provider: stubborn, toolbox: createMockToolbox(), groundingRepairs: 0 })
  assert.equal(r2.status, 'done')
  assert.equal(r2.grounding?.ok, false)
  assert.deepEqual(r2.grounding?.ungrounded.map((c) => c.text), ['$48,213'])
})

test('a provider error ends the run with status error, and streamAgent yields the same events', async () => {
  const provider = scripted([() => Promise.reject(new Error('upstream 500'))])
  const { events, result } = streamAgent({ role: scout, request: 'x', provider, toolbox: createMockToolbox() })
  const seen: string[] = []
  for await (const e of events) seen.push(e.type)
  const r = await result
  assert.equal(r.status, 'error')
  assert.equal(r.error, 'upstream 500')
  assert.deepEqual(seen, ['run-start', 'model-start', 'model-end', 'run-end'])
})
