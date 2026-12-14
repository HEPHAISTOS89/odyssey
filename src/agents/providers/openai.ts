import type { AgentMessage, Provider, ProviderRequest, ProviderResponse, StopReason, ToolCall, Usage } from '../types'
import { ProviderError, abortError, readSSE, scrubSecrets } from '../util'
import { defaultFetch, isRecord, postJson, type FetchLike } from './http'

/**
 * Any vendor that speaks the OpenAI Chat Completions shape (base URL + key + model), with
 * native function calling. Verified only against a local stub that checks the request shape.
 */

export interface OpenAICompatibleOptions {
  apiKey: string
  /** e.g. https://api.openai.com/v1 or a compatible gateway; "/chat/completions" is appended. */
  baseUrl: string
  model: string
  maxTokens?: number
  /** Newer OpenAI models take max_completion_tokens; most compatible servers take max_tokens. */
  maxTokensField?: 'max_tokens' | 'max_completion_tokens'
  stream?: boolean
  retries?: number
  /** Extra non-secret headers some gateways need. */
  headers?: Record<string, string>
  label?: string
  fetch?: FetchLike
}

const STOP: Record<string, StopReason> = {
  stop: 'end',
  tool_calls: 'tool',
  function_call: 'tool',
  length: 'length',
  content_filter: 'refusal',
}

function toWire(system: string, messages: readonly AgentMessage[]): unknown[] {
  const out: unknown[] = [{ role: 'system', content: system }]
  for (const m of messages) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text })
    else if (m.role === 'assistant')
      out.push({
        role: 'assistant',
        content: m.text || null,
        ...(m.calls.length
          ? {
              tool_calls: m.calls.map((c) => ({
                id: c.id,
                type: 'function',
                function: { name: c.name, arguments: c.problem ? '{}' : JSON.stringify(c.args ?? {}) },
              })),
            }
          : {}),
      })
    else {
      for (const r of m.results) out.push({ role: 'tool', tool_call_id: r.callId, content: r.content })
      if (m.note) out.push({ role: 'user', content: m.note })
    }
  }
  return out
}

function parseArgs(raw: string): { args: unknown; problem?: string } {
  const text = raw.trim()
  if (!text) return { args: {} }
  try {
    const args = JSON.parse(text)
    return isRecord(args) ? { args } : { args: {}, problem: 'arguments are not a JSON object' }
  } catch {
    return { args: {}, problem: `invalid JSON arguments: ${JSON.stringify({ INVALID_JSON: text.slice(0, 500) })}` }
  }
}

function usageOf(u: unknown): Usage {
  if (!isRecord(u)) return { inputTokens: 0, outputTokens: 0 }
  const details = isRecord(u.prompt_tokens_details) ? u.prompt_tokens_details : {}
  const cached = typeof details.cached_tokens === 'number' ? details.cached_tokens : 0
  return {
    inputTokens: typeof u.prompt_tokens === 'number' ? u.prompt_tokens : 0,
    outputTokens: typeof u.completion_tokens === 'number' ? u.completion_tokens : 0,
    ...(cached ? { cacheReadTokens: cached } : {}),
  }
}

export function createOpenAICompatibleProvider(options: OpenAICompatibleOptions): Provider {
  const apiKey = options.apiKey
  if (!apiKey || typeof apiKey !== 'string') throw new ProviderError('OpenAI-compatible provider needs an API key', 0, 'no_key')
  if (!options.baseUrl || !/^https?:\/\//.test(options.baseUrl))
    throw new ProviderError('OpenAI-compatible provider needs an http(s) base URL', 0, 'bad_base_url')
  if (!options.model) throw new ProviderError('OpenAI-compatible provider needs a model name', 0, 'no_model')
  const baseUrl = options.baseUrl.replace(/\/+$/, '')
  const model = options.model
  const stream = options.stream ?? true
  const maxTokens = options.maxTokens ?? 8_192
  const maxField = options.maxTokensField ?? (/\/\/api\.openai\.com\b/.test(baseUrl) ? 'max_completion_tokens' : 'max_tokens')
  const retries = options.retries ?? 2
  const fetcher = options.fetch ?? defaultFetch()
  const redact = (text: string) => scrubSecrets(text, [apiKey])
  const extra = Object.fromEntries(
    Object.entries(options.headers ?? {}).filter(([k]) => !/^(authorization|x-api-key|api-key)$/i.test(k)),
  )

  const parseError = (status: number, text: string) => {
    try {
      const body = JSON.parse(text)
      if (isRecord(body) && isRecord(body.error))
        return { code: String(body.error.code ?? body.error.type ?? 'error'), message: String(body.error.message ?? '') }
    } catch {
      // not JSON
    }
    return { code: status >= 500 ? 'server_error' : 'error', message: text.slice(0, 300) }
  }

  async function complete(request: ProviderRequest): Promise<ProviderResponse> {
    const body: Record<string, unknown> = {
      model,
      messages: toWire(request.system, request.messages),
      tools: request.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.schema },
      })),
      tool_choice: 'auto',
      [maxField]: request.maxTokens ?? maxTokens,
      ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
    }
    const res = await postJson(
      fetcher,
      `${baseUrl}/chat/completions`,
      {
        ...extra,
        'content-type': 'application/json',
        accept: stream ? 'text/event-stream' : 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body,
      { signal: request.signal, retries, redact, label: options.label ?? 'OpenAI-compatible API', parseError },
    )
    if (!stream) {
      const data = (await res.json()) as Record<string, unknown>
      const choice = Array.isArray(data.choices) && isRecord(data.choices[0]) ? data.choices[0] : {}
      const message = isRecord(choice.message) ? choice.message : {}
      const text = typeof message.content === 'string' ? message.content : ''
      if (text) request.onDelta?.({ type: 'text', text })
      const calls: ToolCall[] = (Array.isArray(message.tool_calls) ? message.tool_calls : [])
        .filter(isRecord)
        .map((c, i) => {
          const fn = isRecord(c.function) ? c.function : {}
          const parsed = parseArgs(String(fn.arguments ?? ''))
          return {
            id: String(c.id ?? `call_${i}`),
            name: String(fn.name ?? ''),
            args: parsed.args,
            ...(parsed.problem ? { problem: parsed.problem } : {}),
          }
        })
      return finish(text, calls, String(choice.finish_reason ?? 'stop'), String(data.model ?? model), usageOf(data.usage))
    }
    if (!res.body) throw new ProviderError('OpenAI-compatible API returned an empty stream', res.status, 'empty_stream')
    const st = {
      text: '',
      finish: 'stop',
      served: model,
      usage: { inputTokens: 0, outputTokens: 0 } as Usage,
      // Keyed by the wire's index, which is untrusted: as an array subscript a huge one stalls and -1 is lost.
      calls: new Map<number, { id: string; name: string; args: string }>(),
      top: -1,
      error: null as ProviderError | null,
      done: false,
    }
    await readSSE(
      res.body,
      (_event, data) => {
        if (st.error || st.done) return
        if (data.trim() === '[DONE]') {
          st.done = true
          return
        }
        let e: Record<string, unknown>
        try {
          e = JSON.parse(data)
        } catch {
          return
        }
        if (isRecord(e.error)) {
          st.error = new ProviderError(redact(`OpenAI-compatible API stream error: ${String(e.error.message ?? '')}`), 0, 'stream_error')
          return
        }
        if (typeof e.model === 'string') st.served = e.model
        if (isRecord(e.usage)) st.usage = usageOf(e.usage)
        const choice = Array.isArray(e.choices) && isRecord(e.choices[0]) ? e.choices[0] : null
        if (!choice) return
        if (typeof choice.finish_reason === 'string') st.finish = choice.finish_reason
        const delta = isRecord(choice.delta) ? choice.delta : {}
        if (typeof delta.content === 'string' && delta.content) {
          st.text += delta.content
          request.onDelta?.({ type: 'text', text: delta.content })
        }
        if (Array.isArray(delta.tool_calls))
          for (const tc of delta.tool_calls) {
            if (!isRecord(tc)) continue
            const index = typeof tc.index === 'number' ? tc.index : st.top + 1
            const fn = isRecord(tc.function) ? tc.function : {}
            let slot = st.calls.get(index)
            if (!slot) st.calls.set(index, (slot = { id: '', name: '', args: '' }))
            st.top = Math.max(st.top, index)
            if (typeof tc.id === 'string' && tc.id) slot.id = tc.id
            if (typeof fn.name === 'string' && fn.name) {
              const fresh = !slot.name
              slot.name += fn.name
              if (fresh) request.onDelta?.({ type: 'call', id: slot.id, name: fn.name })
            }
            if (typeof fn.arguments === 'string') slot.args += fn.arguments
          }
      },
      request.signal,
    )
    if (request.signal?.aborted) throw abortError(request.signal)
    if (st.error) throw st.error
    const calls: ToolCall[] = [...st.calls.entries()].sort((a, b) => a[0] - b[0]).map(([, c], i) => {
      const parsed = parseArgs(c.args)
      return { id: c.id || `call_${i}`, name: c.name, args: parsed.args, ...(parsed.problem ? { problem: parsed.problem } : {}) }
    })
    return finish(st.text, calls, st.finish, st.served, st.usage)
  }

  function finish(text: string, calls: ToolCall[], reason: string, served: string, usage: Usage): ProviderResponse {
    let stop = STOP[reason] ?? 'end'
    if (stop === 'refusal') calls = []
    if (stop === 'length') for (const c of calls) c.problem = 'the reply hit the token limit and the arguments may be truncated'
    if (calls.length && stop === 'end') stop = 'tool'
    if (stop === 'tool' && !calls.length) stop = 'end'
    return { text, calls, stop, usage, model: served }
  }

  return {
    info: {
      id: 'openai-compatible',
      kind: 'model',
      label: options.label ?? `${model} via your OpenAI-compatible key`,
      model,
      toolMode: 'native',
    },
    complete,
    redact,
  }
}
