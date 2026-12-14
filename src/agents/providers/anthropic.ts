import type { AgentMessage, Provider, ProviderRequest, ProviderResponse, StopReason, ToolCall, Usage } from '../types'
import { ProviderError, abortError, readSSE, scrubSecrets } from '../util'
import { defaultFetch, isRecord, postJson, type FetchLike } from './http'

/**
 * Claude Messages API called straight from the browser (or Node) with a key the user supplied.
 * Raw fetch, no SDK (no new dependencies). Request shape follows the claude-api reference:
 * API version 2026-10-21, adaptive thinking left at the model default (it cannot be disabled
 * on Claude Opus 5.5), explicit effort, tool_choice auto (forced tool use is rejected),
 * eager input streaming on client tools, server-side refusal fallback.
 */

export const ANTHROPIC_MODEL = 'claude-opus-5-5'
export const ANTHROPIC_VERSION = '2026-10-21'
export const ANTHROPIC_FALLBACK_BETA = 'server-side-fallback-2026-07-01'
const FALLBACK_MODELS = /^claude-(?:fable-5-[12]|opus-5(?:-5)?|sonnet-5-5)$/

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export interface AnthropicOptions {
  apiKey: string
  model?: string
  baseUrl?: string
  effort?: Effort
  maxTokens?: number
  stream?: boolean
  /** Server-side refusal fallback ("default" routing). On by default for models that accept it. */
  fallbacks?: boolean
  /** Adds the header the API requires for direct browser access. Defaults to true when a DOM is present. */
  browser?: boolean
  retries?: number
  fetch?: FetchLike
}

type Block = Record<string, unknown> & { type: string }

const STOP: Record<string, StopReason> = {
  end_turn: 'end',
  stop_sequence: 'end',
  pause_turn: 'end',
  tool_use: 'tool',
  max_tokens: 'length',
  model_context_window_exceeded: 'length',
  refusal: 'refusal',
}

/** After a mid-output fallback only text and the fallback marker are echoed before the last boundary. */
export function echoContent(content: readonly Block[]): Block[] {
  const boundary = content.map((b) => b.type).lastIndexOf('fallback')
  if (boundary < 0) return [...content]
  return content.filter((b, i) => i >= boundary || b.type === 'text')
}

function toWire(messages: readonly AgentMessage[]): unknown[] {
  return messages.map((m) => {
    if (m.role === 'user') return { role: 'user', content: m.text }
    if (m.role === 'assistant') {
      if (m.native?.provider === 'anthropic' && Array.isArray(m.native.content))
        return { role: 'assistant', content: echoContent(m.native.content as Block[]) }
      const content: unknown[] = []
      if (m.text) content.push({ type: 'text', text: m.text })
      for (const c of m.calls)
        content.push({ type: 'tool_use', id: c.id, name: c.name, input: !c.problem && isRecord(c.args) ? c.args : {} })
      return { role: 'assistant', content: content.length ? content : [{ type: 'text', text: '(empty)' }] }
    }
    const content: unknown[] = m.results.map((r) => ({
      type: 'tool_result',
      tool_use_id: r.callId,
      content: r.content,
      ...(r.ok ? {} : { is_error: true }),
    }))
    if (m.note) content.push({ type: 'text', text: m.note })
    return { role: 'user', content }
  })
}

function usageOf(u: unknown): Usage {
  if (!isRecord(u)) return { inputTokens: 0, outputTokens: 0 }
  const n = (k: string) => (typeof u[k] === 'number' ? (u[k] as number) : 0)
  const read = n('cache_read_input_tokens'),
    write = n('cache_creation_input_tokens')
  return {
    inputTokens: n('input_tokens') + read + write,
    outputTokens: n('output_tokens'),
    ...(read ? { cacheReadTokens: read } : {}),
    ...(write ? { cacheWriteTokens: write } : {}),
  }
}

function interpret(content: Block[], stopReason: string, model: string, usage: Usage): ProviderResponse {
  const boundary = content.map((b) => b.type).lastIndexOf('fallback')
  const live = content.slice(boundary + 1)
  let stop = STOP[stopReason] ?? 'end'
  const text = live
    .filter((b) => b.type === 'text')
    .map((b) => String(b.text ?? ''))
    .join('')
  const calls: ToolCall[] =
    stop === 'refusal'
      ? []
      : live
          .filter((b) => b.type === 'tool_use')
          .map((b) => ({
            id: String(b.id),
            name: String(b.name),
            args: b.input,
            ...(typeof b._problem === 'string' ? { problem: b._problem } : {}),
          }))
  if (stop === 'length') for (const c of calls) c.problem = 'the reply hit max_tokens and the arguments may be truncated'
  if (stop === 'tool' && calls.length === 0) stop = 'end'
  const clean = content.map((b) => {
    const { _json: _a, _problem: _b, ...rest } = b
    return rest as Block
  })
  return { text, calls, stop, usage, model, native: { provider: 'anthropic', content: clean } }
}

export function createAnthropicProvider(options: AnthropicOptions): Provider {
  const apiKey = options.apiKey
  if (!apiKey || typeof apiKey !== 'string') throw new ProviderError('Anthropic provider needs an API key', 0, 'no_key')
  const model = options.model ?? ANTHROPIC_MODEL
  const baseUrl = (options.baseUrl ?? 'https://api.anthropic.com').replace(/\/+$/, '')
  const effort = options.effort ?? 'medium'
  const stream = options.stream ?? true
  const maxTokens = options.maxTokens ?? (stream ? 64_000 : 16_000)
  const fallbacks = (options.fallbacks ?? true) && FALLBACK_MODELS.test(model)
  const browser = options.browser ?? typeof (globalThis as { document?: unknown }).document !== 'undefined'
  const retries = options.retries ?? 2
  const fetcher = options.fetch ?? defaultFetch()
  const redact = (text: string) => scrubSecrets(text, [apiKey])

  const headers = (): Record<string, string> => ({
    'content-type': 'application/json',
    accept: stream ? 'text/event-stream' : 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': ANTHROPIC_VERSION,
    ...(fallbacks ? { 'anthropic-beta': ANTHROPIC_FALLBACK_BETA } : {}),
    ...(browser ? { 'anthropic-dangerous-direct-browser-access': 'true' } : {}),
  })

  const parseError = (status: number, text: string) => {
    try {
      const body = JSON.parse(text)
      if (isRecord(body) && isRecord(body.error))
        return { code: String(body.error.type ?? 'error'), message: String(body.error.message ?? '') }
    } catch {
      // not JSON
    }
    return { code: status >= 500 ? 'api_error' : 'error', message: text.slice(0, 300) }
  }

  async function complete(request: ProviderRequest): Promise<ProviderResponse> {
    const body: Record<string, unknown> = {
      model,
      max_tokens: request.maxTokens ?? maxTokens,
      system: request.system,
      messages: toWire(request.messages),
      tools: request.tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.schema,
        ...(stream ? { eager_input_streaming: true } : {}),
      })),
      tool_choice: { type: 'auto' },
      output_config: { effort },
      cache_control: { type: 'ephemeral' },
      ...(stream ? { stream: true } : {}),
      ...(fallbacks ? { fallbacks: 'default' } : {}),
    }
    const res = await postJson(fetcher, `${baseUrl}/v1/messages`, headers(), body, {
      signal: request.signal,
      retries,
      redact,
      label: 'Anthropic API',
      parseError,
    })
    if (!stream) {
      const msg = (await res.json()) as Record<string, unknown>
      const content = (Array.isArray(msg.content) ? msg.content : []) as Block[]
      for (const b of content) if (b.type === 'text' && request.onDelta) request.onDelta({ type: 'text', text: String(b.text) })
      return interpret(content, String(msg.stop_reason ?? 'end_turn'), String(msg.model ?? model), usageOf(msg.usage))
    }
    if (!res.body) throw new ProviderError('Anthropic API returned an empty stream', res.status, 'empty_stream')
    // Keyed by the wire's index, which is untrusted: as an array subscript a huge one stalls and -1 is lost.
    const blocks = new Map<number, Block>()
    const st = {
      stopReason: 'end_turn',
      served: model,
      usage: { inputTokens: 0, outputTokens: 0 } as Usage,
      error: null as ProviderError | null,
      stopped: false,
    }
    await readSSE(
      res.body,
      (_event, data) => {
        if (st.error || st.stopped) return
        let e: Record<string, unknown>
        try {
          e = JSON.parse(data)
        } catch {
          return
        }
        const index = typeof e.index === 'number' ? e.index : -1
        switch (e.type) {
          case 'message_start': {
            const m = isRecord(e.message) ? e.message : {}
            st.served = String(m.model ?? model)
            st.usage = usageOf(m.usage)
            break
          }
          case 'content_block_start': {
            const block = { ...(e.content_block as Block) }
            if (block.type === 'tool_use') {
              block._json = ''
              request.onDelta?.({ type: 'call', id: String(block.id), name: String(block.name) })
            } else if (block.type === 'thinking') request.onDelta?.({ type: 'thinking' })
            blocks.set(index, block)
            break
          }
          case 'content_block_delta': {
            const block = blocks.get(index)
            const d = isRecord(e.delta) ? e.delta : {}
            if (!block) break
            if (d.type === 'text_delta') {
              block.text = String(block.text ?? '') + String(d.text ?? '')
              request.onDelta?.({ type: 'text', text: String(d.text ?? '') })
            } else if (d.type === 'input_json_delta') block._json = String(block._json ?? '') + String(d.partial_json ?? '')
            else if (d.type === 'thinking_delta') block.thinking = String(block.thinking ?? '') + String(d.thinking ?? '')
            else if (d.type === 'signature_delta') block.signature = d.signature
            else if (d.type === 'citations_delta')
              block.citations = [...((block.citations as unknown[]) ?? []), d.citation]
            break
          }
          case 'content_block_stop': {
            const block = blocks.get(index)
            if (block?.type === 'tool_use') {
              const json = String(block._json ?? '').trim()
              if (json) {
                try {
                  const parsed = JSON.parse(json)
                  if (isRecord(parsed)) block.input = parsed
                  else throw new Error('not an object')
                } catch {
                  block.input = {}
                  block._problem = `invalid JSON arguments: ${JSON.stringify({ INVALID_JSON: json.slice(0, 500) })}`
                }
              }
            }
            break
          }
          case 'message_delta': {
            const d = isRecord(e.delta) ? e.delta : {}
            if (typeof d.stop_reason === 'string') st.stopReason = d.stop_reason
            if (isRecord(e.usage)) {
              const later = usageOf(e.usage)
              st.usage = {
                ...st.usage,
                outputTokens: later.outputTokens,
                ...(later.inputTokens > 0 ? { inputTokens: later.inputTokens } : {}),
              }
            }
            break
          }
          case 'message_stop':
            st.stopped = true
            break
          case 'error': {
            const err = isRecord(e.error) ? e.error : {}
            st.error = new ProviderError(
              redact(`Anthropic API stream ${String(err.type ?? 'error')}: ${String(err.message ?? '')}`),
              0,
              String(err.type ?? 'stream_error'),
              err.type === 'overloaded_error',
            )
            break
          }
        }
      },
      request.signal,
    )
    if (request.signal?.aborted) throw abortError(request.signal)
    if (st.error) throw st.error
    if (!st.stopped) throw new ProviderError('Anthropic API stream ended before message_stop', 0, 'incomplete_stream', true)
    return interpret(
      [...blocks.entries()].sort((a, b) => a[0] - b[0]).map(([, b]) => b),
      st.stopReason,
      st.served,
      st.usage,
    )
  }

  return {
    info: {
      id: 'anthropic',
      kind: 'model',
      label: `Claude (${model}) via your Anthropic API key`,
      model,
      toolMode: 'native',
    },
    complete,
    redact,
  }
}
