/**
 * Agent layer contract. The model proposes, the engine computes: an agent learns facts and
 * produces numbers only through tool calls, and every number in a final answer is checked
 * against the tool results of its run. Nothing here touches the DOM.
 */

export type SchemaType = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null'
export interface JSONSchema {
  type?: SchemaType | SchemaType[]
  title?: string
  description?: string
  properties?: Record<string, JSONSchema>
  required?: string[]
  additionalProperties?: boolean | JSONSchema
  items?: JSONSchema
  enum?: readonly (string | number | boolean | null)[]
  const?: string | number | boolean | null
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  exclusiveMaximum?: number
  minLength?: number
  maxLength?: number
  pattern?: string
  minItems?: number
  maxItems?: number
  uniqueItems?: boolean
  anyOf?: JSONSchema[]
  oneOf?: JSONSchema[]
  default?: unknown
}

export interface Usage {
  /** Every input token the model read, cached or not. */
  inputTokens: number
  outputTokens: number
  /** Breakdown of inputTokens served from / written to the prompt cache. */
  cacheReadTokens?: number
  cacheWriteTokens?: number
  /** Only reported by the Claude Code bridge (CLI's own estimate). */
  costUsd?: number
}

export interface ToolSpec {
  name: string
  description: string
  schema: JSONSchema
}

export interface ToolContext {
  signal: AbortSignal
  agent: string
  runId: string
  callId: string
}

export interface Tool extends ToolSpec {
  run(args: unknown, ctx: ToolContext): unknown
}

/** Tools are injected; the agent layer never imports the engine. */
export interface Toolbox {
  readonly id: string
  readonly label: string
  /** True when results are synthetic (mock): the interface must say so. */
  readonly synthetic: boolean
  list(): ToolSpec[]
  get(name: string): Tool | undefined
}

export interface ToolCall {
  id: string
  name: string
  args: unknown
  /** Set when the call could not be read (bad JSON, truncated): it is never executed. */
  problem?: string
}

export interface ToolResult {
  callId: string
  name: string
  ok: boolean
  /** Text sent back to the model (JSON). */
  content: string
}

/** Provider-specific content kept only to replay an assistant turn to the same provider unchanged. */
export interface NativeTurn {
  provider: string
  content: unknown
}

export type AgentMessage =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; calls: ToolCall[]; native?: NativeTurn }
  | { role: 'tool'; results: ToolResult[]; note?: string }

export type ProviderDelta =
  | { type: 'text'; text: string }
  | { type: 'call'; id: string; name: string }
  | { type: 'thinking' }

export interface ProviderRequest {
  agent: string
  system: string
  messages: readonly AgentMessage[]
  tools: readonly ToolSpec[]
  /** Last allowed step: the provider should answer without new tool calls. */
  final?: boolean
  maxTokens?: number
  signal?: AbortSignal
  onDelta?: (delta: ProviderDelta) => void
}

export type StopReason = 'end' | 'tool' | 'length' | 'refusal' | 'malformed'

export interface ProviderResponse {
  text: string
  calls: ToolCall[]
  stop: StopReason
  usage: Usage
  model: string
  native?: NativeTurn
  /** For stop 'malformed': what was wrong, shown to the model when it is asked again. */
  problem?: string
}

export type ProviderId = 'anthropic' | 'openai-compatible' | 'claude-bridge' | 'local-planner' | (string & {})

export interface ProviderInfo {
  id: ProviderId
  /** 'planner' is the local deterministic planner: no model, must be labelled as such. */
  kind: 'model' | 'planner'
  label: string
  model: string
  toolMode: 'native' | 'json-protocol' | 'planner'
}

export interface Provider {
  readonly info: ProviderInfo
  complete(request: ProviderRequest): Promise<ProviderResponse>
  /** Removes this provider's own secret from text. */
  redact(text: string): string
}

export type RoleId = 'housing-scout' | 'life-planner' | 'recovery' | 'narrator'

export interface AgentRole {
  id: RoleId
  name: string
  purpose: string
  system: string
  tools: readonly string[]
  /** Schema of the final_answer call; always an object with a `summary` string. */
  output: JSONSchema
  maxSteps?: number
}

export interface Limits {
  /** Model turns. */
  maxSteps: number
  /** Input + output tokens across the run. */
  maxTokens: number
  /** Wall clock for the whole run. */
  timeoutMs: number
  /** Malformed outputs and rejected calls tolerated before the run fails. */
  maxRepairs: number
  toolTimeoutMs: number
  /** Characters of one tool result sent back to the model. */
  maxResultChars: number
}

export interface ResultDigest {
  hash: string
  bytes: number
  preview: string
}

export interface TraceStep {
  seq: number
  step: number
  agent: string
  kind: 'model' | 'tool' | 'repair'
  tool?: string
  callId?: string
  args?: unknown
  digest?: ResultDigest
  ok: boolean
  error?: string
  /** ms from run start */
  at: number
  durationMs: number
  usage?: Usage
  stop?: StopReason
  calls?: string[]
}

export type RunStatus = 'done' | 'step-limit' | 'token-budget' | 'time-budget' | 'aborted' | 'refused' | 'error'

export interface Answer {
  text: string
  output: Record<string, unknown> | null
}

export interface ClaimMatch {
  source: 'tool' | 'input'
  tool?: string
  callId?: string
  agent?: string
  path: string
  value: number
  transform: string
}

export interface Claim {
  text: string
  value: number
  /** 'value' is a bare number in a structured answer: compared without unit conversion. */
  unit: 'usd' | 'percent' | 'minutes' | 'hours' | 'days' | 'km' | 'miles' | 'time' | 'count' | 'number' | 'value'
  at: string
  match?: ClaimMatch
}

export interface GroundingReport {
  ok: boolean
  checked: number
  grounded: Claim[]
  ungrounded: Claim[]
  ignored: number
}

export interface AgentTrace {
  runId: string
  agent: string
  provider: ProviderInfo
  toolbox: { id: string; label: string; synthetic: boolean }
  request: string
  status: RunStatus
  startedAt: number
  durationMs: number
  steps: TraceStep[]
  usage: Usage
  answer: Answer | null
  grounding: GroundingReport | null
  error?: string
}

export interface ToolRecord {
  callId: string
  agent: string
  tool: string
  args: unknown
  ok: boolean
  result: unknown
  error?: string
  step: number
  durationMs: number
}

export interface AgentRunResult {
  runId: string
  agent: RoleId
  provider: ProviderInfo
  status: RunStatus
  answer: Answer | null
  grounding: GroundingReport | null
  trace: AgentTrace
  records: ToolRecord[]
  messages: AgentMessage[]
  usage: Usage
  error?: string
}

export type AgentEvent =
  | { type: 'run-start'; runId: string; agent: string; provider: ProviderInfo; request: string; at: number }
  | { type: 'model-start'; runId: string; agent: string; step: number }
  | { type: 'delta'; runId: string; agent: string; step: number; text: string }
  | { type: 'model-end'; runId: string; agent: string; step: TraceStep }
  | { type: 'tool-start'; runId: string; agent: string; step: number; callId: string; tool: string; args: unknown }
  | { type: 'tool-end'; runId: string; agent: string; step: TraceStep }
  | { type: 'repair'; runId: string; agent: string; step: TraceStep }
  | { type: 'final'; runId: string; agent: string; answer: Answer; grounding: GroundingReport }
  | { type: 'run-end'; runId: string; agent: string; status: RunStatus; trace: AgentTrace }
  | { type: 'route'; agent: 'orchestrator'; route: RouteDecision }

export type PipelineId = 'relocate' | 'disruption' | 'plan'

export interface RouteDecision {
  kind: 'single' | 'pipeline'
  roles: RoleId[]
  pipeline?: PipelineId
  reason: string
  scores: Record<RoleId, number>
}

export const FINAL_TOOL = 'final_answer'
