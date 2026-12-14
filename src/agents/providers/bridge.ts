import {
  BRIDGE_BASE,
  BRIDGE_HEADER,
  BRIDGE_LIMITS,
  type BridgeCompleteResponse,
  type BridgeEffort,
  type BridgeErrorResponse,
  type BridgeHealth,
} from '../bridge-contract'
import { parseAction, protocolInstructions, renderTranscript } from '../protocol'
import { FINAL_TOOL, type Provider, type ProviderRequest, type ProviderResponse, type ToolCall } from '../types'
import { ProviderError, abortError, scrubSecrets } from '../util'
import { defaultFetch, isRecord, type FetchLike } from './http'

/**
 * Claude through the locally installed Claude Code CLI, reached via the loopback bridge
 * (server/bridge.ts). The CLI runs with no tools, so tool use goes through the JSON action
 * protocol and the runtime executes the calls.
 */

export interface BridgeProviderOptions {
  /** Base path or URL of the bridge; default same-origin /api/agents. */
  endpoint?: string
  /** Model name or alias passed to `claude --model`. */
  model?: string
  effort?: BridgeEffort
  fetch?: FetchLike
}

export const BRIDGE_DEFAULT_MODEL = 'claude-opus-5-5'

export async function checkBridge(
  o: { endpoint?: string; fetch?: FetchLike; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<BridgeHealth | null> {
  const fetcher = o.fetch ?? defaultFetch()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 4_000)
  const relay = () => ctrl.abort()
  o.signal?.addEventListener('abort', relay, { once: true })
  try {
    const res = await fetcher(`${(o.endpoint ?? BRIDGE_BASE).replace(/\/+$/, '')}/health`, {
      method: 'GET',
      headers: { accept: 'application/json', [BRIDGE_HEADER]: '1' },
      signal: ctrl.signal,
    })
    if (!res.ok) return null
    const body = (await res.json()) as BridgeHealth
    return isRecord(body) && body.bridge === 'claude-code' ? body : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    o.signal?.removeEventListener('abort', relay)
  }
}

export function createBridgeProvider(options: BridgeProviderOptions = {}): Provider {
  const endpoint = (options.endpoint ?? BRIDGE_BASE).replace(/\/+$/, '')
  const model = options.model ?? BRIDGE_DEFAULT_MODEL
  const fetcher = options.fetch ?? defaultFetch()
  const redact = (text: string) => scrubSecrets(text)

  async function complete(request: ProviderRequest): Promise<ProviderResponse> {
    const system = `${request.system}\n\n${protocolInstructions(request.tools)}`
    const prompt = renderTranscript(request.messages, request.final)
    if (prompt.length > BRIDGE_LIMITS.maxPromptChars)
      throw new ProviderError(`conversation is too long for the bridge (${prompt.length} characters)`, 413, 'too_large')
    if (system.length > BRIDGE_LIMITS.maxSystemChars)
      throw new ProviderError(`system prompt is too long for the bridge (${system.length} characters)`, 413, 'too_large')
    let res: Response
    try {
      res = await fetcher(`${endpoint}/complete`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', [BRIDGE_HEADER]: '1' },
        body: JSON.stringify({ prompt, system, model, ...(options.effort ? { effort: options.effort } : {}) }),
        signal: request.signal,
      })
    } catch (err) {
      if (request.signal?.aborted) throw abortError(request.signal)
      throw new ProviderError(`Claude Code bridge unreachable: ${err instanceof Error ? err.message : String(err)}`, 0, 'network')
    }
    const body = (await res.json().catch(() => null)) as BridgeCompleteResponse | BridgeErrorResponse | null
    if (!res.ok || !body || body.ok !== true) {
      const err = body && body.ok === false ? body.error : { code: 'internal', message: `HTTP ${res.status}` }
      throw new ProviderError(redact(`Claude Code bridge ${err.code}: ${err.message}`), res.status, err.code, res.status === 429)
    }
    const usage = {
      inputTokens: body.usage?.inputTokens ?? 0,
      outputTokens: body.usage?.outputTokens ?? 0,
      ...(body.usage?.cacheReadTokens ? { cacheReadTokens: body.usage.cacheReadTokens } : {}),
      ...(body.usage?.cacheWriteTokens ? { cacheWriteTokens: body.usage.cacheWriteTokens } : {}),
      ...(typeof body.costUsd === 'number' ? { costUsd: body.costUsd } : {}),
    }
    const turn = request.messages.filter((m) => m.role === 'assistant').length + 1
    const parsed = parseAction(body.text)
    if (!parsed.ok) return { text: body.text, calls: [], stop: 'malformed', problem: parsed.error, usage, model: body.model || model }
    const calls: ToolCall[] =
      parsed.action.action === 'final'
        ? [{ id: `b${turn}_0`, name: FINAL_TOOL, args: parsed.action.answer }]
        : parsed.action.calls.map((c, i) => ({ id: `b${turn}_${i}`, name: c.name, args: c.arguments }))
    return { text: '', calls, stop: 'tool', usage, model: body.model || model }
  }

  return {
    info: {
      id: 'claude-bridge',
      kind: 'model',
      label: `Claude (${model}) via local Claude Code`,
      model,
      toolMode: 'json-protocol',
    },
    complete,
    redact,
  }
}
