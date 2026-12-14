import { FINAL_TOOL, type AgentMessage, type ToolSpec } from './types'

/**
 * Strict JSON action protocol for providers without native tool calling (the Claude Code
 * bridge). The model replies with exactly one JSON object per turn; the parser tolerates the
 * noise models add around it (prose, code fences, smart quotes, trailing commas) and fails
 * with a message the model can act on.
 */

export interface ProtocolCall {
  name: string
  arguments: Record<string, unknown>
}
export type ProtocolAction = { action: 'call'; calls: ProtocolCall[] } | { action: 'final'; answer: Record<string, unknown> }
export type ParseResult = { ok: true; action: ProtocolAction } | { ok: false; error: string }

export function protocolInstructions(tools: readonly ToolSpec[]): string {
  const callable = tools.filter((t) => t.name !== FINAL_TOOL)
  const final = tools.find((t) => t.name === FINAL_TOOL)
  const lines = [
    'ACTION PROTOCOL. You act only by replying with exactly one JSON object and nothing else: no prose, no code fence.',
    'To call tools (one or more, run in order):',
    '{"action":"call","calls":[{"name":"<tool name>","arguments":{...}}]}',
    'To finish, after you have the tool results you need:',
    '{"action":"final","answer":{...}}',
    'Tool results arrive in the next message. Never state a number that did not come from a tool result or the user.',
    '',
    'TOOLS (arguments must match the JSON schema):',
  ]
  for (const t of callable) lines.push(`- ${t.name}: ${t.description}`, `  schema: ${JSON.stringify(t.schema)}`)
  if (final) lines.push('', `FINAL ANSWER "answer" schema: ${JSON.stringify(final.schema)}`)
  return lines.join('\n')
}

/** Renders the internal conversation as one prompt for a text-only model. */
export function renderTranscript(messages: readonly AgentMessage[], final = false): string {
  const out: string[] = []
  let turn = 0
  for (const m of messages) {
    if (m.role === 'user') out.push(turn === 0 ? `## Request\n${m.text}` : `## Note\n${m.text}`)
    else if (m.role === 'assistant') {
      turn++
      if (m.calls.length) {
        const calls = m.calls.map((c) =>
          c.name === FINAL_TOOL ? null : { name: c.name, arguments: c.problem ? {} : c.args },
        )
        const fin = m.calls.find((c) => c.name === FINAL_TOOL)
        const action = fin
          ? { action: 'final', answer: fin.args }
          : { action: 'call', calls: calls.filter(Boolean) }
        out.push(`## Your action ${turn}\n${JSON.stringify(action)}`)
      } else out.push(`## Your reply ${turn} (not a valid action)\n${m.text.slice(0, 2000)}`)
    } else {
      const lines = m.results.map((r) => `- ${r.name} [${r.ok ? 'ok' : 'error'}]: ${r.content}`)
      out.push(`## Tool results ${turn}\n${lines.join('\n')}`)
      if (m.note) out.push(`## Note\n${m.note}`)
    }
  }
  out.push(
    final
      ? 'No tool calls are left. Reply now with {"action":"final","answer":{...}} using only the tool results above.'
      : 'Reply now with exactly one JSON object as specified by the ACTION PROTOCOL.',
  )
  return out.join('\n\n')
}

/** Balanced {...} spans, string- and escape-aware. Each unclosed brace scans to the end of the text, so the work is
 * capped: a degenerate reply of thousands of braces would otherwise take seconds, synchronously. */
function objectSpans(text: string): string[] {
  const spans: string[] = []
  let budget = 2 * text.length + 1_000_000
  for (let start = text.indexOf('{'); start >= 0 && spans.length < 32; start = text.indexOf('{', start + 1)) {
    let depth = 0,
      inString = false,
      quote = '',
      escaped = false
    for (let i = start; i < text.length; i++) {
      if (--budget < 0) return spans
      const ch = text[i]
      if (inString) {
        if (escaped) escaped = false
        else if (ch === '\\') escaped = true
        else if (ch === quote) inString = false
        continue
      }
      if (ch === '"' || ch === '“' || ch === '”') {
        inString = true
        quote = ch === '“' ? '”' : ch
      } else if (ch === '{') depth++
      else if (ch === '}' && --depth === 0) {
        spans.push(text.slice(start, i + 1))
        start = i
        break
      }
    }
  }
  return spans
}

function tryParse(candidate: string): unknown {
  const attempts = [
    candidate,
    candidate.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"),
    candidate.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1'),
  ]
  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt)
    } catch {
      // next repair
    }
  }
  return undefined
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function asArgs(v: unknown): Record<string, unknown> | null {
  if (v === undefined || v === null) return {}
  if (typeof v === 'string') {
    const parsed = tryParse(v)
    return isObject(parsed) ? parsed : null
  }
  return isObject(v) ? v : null
}

function normalize(value: unknown): ProtocolAction | string {
  if (!isObject(value)) return 'top level must be a JSON object'
  const kind = typeof value.action === 'string' ? value.action.toLowerCase() : undefined
  if (kind === 'final' || (!kind && 'answer' in value && !('calls' in value))) {
    const answer = value.answer
    if (isObject(answer)) return { action: 'final', answer }
    if (typeof answer === 'string') return { action: 'final', answer: { summary: answer } }
    return '"answer" must be a JSON object'
  }
  if (kind === 'call' || kind === 'tool' || kind === 'tools' || (!kind && ('calls' in value || 'name' in value))) {
    const raw = Array.isArray(value.calls) ? value.calls : 'name' in value ? [value] : null
    if (!raw || raw.length === 0) return '"calls" must be a non-empty array'
    if (raw.length > 8) return 'at most 8 calls per action'
    const calls: ProtocolCall[] = []
    for (const c of raw) {
      if (!isObject(c) || typeof c.name !== 'string' || !c.name) return 'each call needs a string "name"'
      const args = asArgs(c.arguments ?? c.args ?? c.input)
      if (!args) return `arguments of "${c.name}" must be a JSON object`
      calls.push({ name: c.name, arguments: args })
    }
    const final = calls.find((c) => c.name === FINAL_TOOL)
    if (final && calls.length === 1) return { action: 'final', answer: final.arguments }
    return { action: 'call', calls }
  }
  return 'expected {"action":"call","calls":[...]} or {"action":"final","answer":{...}}'
}

export function parseAction(text: string): ParseResult {
  const clean = text.replace(/^﻿/, '').trim()
  if (!clean) return { ok: false, error: 'empty reply' }
  const candidates: string[] = []
  for (const m of clean.matchAll(/```[a-zA-Z]*\s*\n?([\s\S]*?)```/g)) candidates.push(m[1].trim())
  candidates.push(clean, ...objectSpans(clean))
  let firstProblem = ''
  let sawJson = false
  for (const candidate of candidates) {
    if (!candidate.startsWith('{')) continue
    const parsed = tryParse(candidate)
    if (parsed === undefined) continue
    sawJson = true
    const action = normalize(parsed)
    if (typeof action !== 'string') return { ok: true, action }
    firstProblem ||= action
  }
  if (!sawJson) {
    const unterminated = clean.includes('{') && objectSpans(clean).length === 0
    return { ok: false, error: unterminated ? 'the JSON object is incomplete (unbalanced braces)' : 'no JSON object found' }
  }
  return { ok: false, error: `not a valid action: ${firstProblem}` }
}
