/**
 * Wire contract of the local Claude Code bridge, shared by the browser provider and the Node
 * server. Leaf module with erasable TypeScript only: Node runs it directly (type stripping).
 */

export const BRIDGE_BASE = '/api/agents'
/**
 * Required on every bridge request. A custom header forces a CORS preflight for cross-origin
 * callers; the bridge itself also refuses any foreign Origin, which matters under Vite, whose own
 * CORS layer approves preflights from localhost origins before plugin middleware runs.
 */
export const BRIDGE_HEADER = 'x-reach-bridge'
export const BRIDGE_LIMITS = { maxBodyBytes: 262_144, maxPromptChars: 200_000, maxSystemChars: 40_000 } as const
export const BRIDGE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type BridgeEffort = (typeof BRIDGE_EFFORTS)[number]
/** Model names or aliases only: lowercase words joined by '-' or '.', never starting with '-'. */
export const BRIDGE_MODEL_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){0,8}(?:\[1m\])?$/

export interface BridgeCompleteRequest {
  prompt: string
  system?: string
  model?: string
  effort?: BridgeEffort
}

export interface BridgeUsage {
  inputTokens: number
  outputTokens: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
}

export interface BridgeCompleteResponse {
  ok: true
  text: string
  model: string
  usage: BridgeUsage | null
  costUsd: number | null
  durationMs: number
}

export type BridgeErrorCode =
  | 'forbidden'
  | 'bad_request'
  | 'too_large'
  | 'unsupported_media_type'
  | 'method_not_allowed'
  | 'not_found'
  | 'busy'
  | 'timeout'
  | 'cli_missing'
  | 'cli_error'
  | 'internal'

export interface BridgeErrorResponse {
  ok: false
  error: { code: BridgeErrorCode; message: string }
}

export interface BridgeHealth {
  ok: boolean
  bridge: 'claude-code'
  cli: { present: boolean; version: string | null }
  limits: { maxBodyBytes: number; maxPromptChars: number; maxSystemChars: number; timeoutMs: number }
  queue: { running: number; queued: number; maxConcurrent: number }
}
