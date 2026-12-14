import type { Answer, Claim, ClaimMatch, GroundingReport, ToolRecord } from './types'

/**
 * Every number in a final answer must be traceable to a tool result of the run (or to the
 * user's own request). Unit conversions the engine's conventions imply are accepted (cents to
 * dollars, ratio to percent, minutes to hours, metres to km or miles), each only against fields
 * of that kind, so a dollar figure cannot be "grounded" by a distance. Anything else is reported.
 */

export interface GroundingOptions {
  /** Bare integers up to this size (counts, list positions) are not checked. */
  trivialMax: number
  /** Relative tolerance for rounded figures. */
  relTol: number
}

const DEFAULTS: GroundingOptions = { trivialMax: 10, relTol: 0.005 }

interface GroundValue {
  value: number
  path: string
  source: 'tool' | 'input'
  tool?: string
  callId?: string
  agent?: string
  /** Set for numbers read out of text: the unit written next to them. */
  unit?: Claim['unit']
}

interface Token {
  text: string
  value: number
  unit: Claim['unit']
  tol: number
  ignored?: boolean
}

const UNIT_AFTER: [RegExp, Claim['unit']][] = [
  [/^\s?(?:%|percent\b|per\s?cent\b)/i, 'percent'],
  [/^-?\s?(?:minutes?|mins?)\b/i, 'minutes'],
  [/^-?\s?(?:hours?|hrs?|h)\b/i, 'hours'],
  [/^-?\s?days?\b/i, 'days'],
  [/^\s?(?:km|kilomet(?:er|re)s?)\b/i, 'km'],
  [/^\s?(?:mi|miles?)\b/i, 'miles'],
  [/^\s?(?:dollars?|usd)\b/i, 'usd'],
]

function decimals(s: string) {
  const dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}

/** Numeric tokens in free text, times of day included (as minutes after midnight). */
export function scanNumbers(text: string, trivialMax = DEFAULTS.trivialMax): Token[] {
  const out: Token[] = []
  let masked = text
  const mask = (start: number, end: number) =>
    (masked = masked.slice(0, start) + ' '.repeat(end - start) + masked.slice(end))
  const clock = /(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?:\s?([ap])\.?m\.?)?(?![\d:])/gi
  for (const m of text.matchAll(clock)) {
    let h = Number(m[1])
    const ap = m[3]?.toLowerCase()
    if (ap === 'p' && h < 12) h += 12
    if (ap === 'a' && h === 12) h = 0
    out.push({ text: m[0], value: h * 60 + Number(m[2]), unit: 'time', tol: 0.5 })
    mask(m.index!, m.index! + m[0].length)
  }
  const hourOnly = /(?<![\d:.])(1[0-2]|0?[1-9])\s?([ap])\.?m\.?(?![a-z])/gi
  for (const m of masked.matchAll(hourOnly)) {
    let h = Number(m[1])
    if (m[2].toLowerCase() === 'p' && h < 12) h += 12
    if (m[2].toLowerCase() === 'a' && h === 12) h = 0
    out.push({ text: m[0], value: h * 60, unit: 'time', tol: 0.5 })
    mask(m.index!, m.index! + m[0].length)
  }
  const number = /(?<![A-Za-z0-9_#./\\-])([-−]\s?)?([$€£])?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/g
  for (const m of masked.matchAll(number)) {
    const start = m.index!
    const end = start + m[0].length
    const after = masked.slice(end, end + 24)
    const raw = m[3].replace(/,/g, '')
    let value = Number(raw)
    if (!Number.isFinite(value)) continue
    const lineStart = masked.lastIndexOf('\n', start - 1) + 1
    const listMarker = !m[1] && !m[2] && /^\s*$/.test(masked.slice(lineStart, start)) && /^[.)]\s/.test(after)
    if (/^[A-Za-z]/.test(after) && !/^(?:k\b|K\b|st\b|nd\b|rd\b|th\b|million\b|thousand\b)/.test(after)) {
      const unitGlued = UNIT_AFTER.some(([re]) => re.test(after))
      if (!unitGlued) {
        out.push({ text: m[0], value, unit: 'number', tol: 0, ignored: true })
        continue
      }
    }
    let mult = 1
    let tail = after
    const scale = /^\s?(k|K|thousand|million|mn|bn|billion)\b/.exec(after)
    if (scale) {
      mult = /^(k|K|thousand)$/.test(scale[1]) ? 1e3 : /^(bn|billion)$/.test(scale[1]) ? 1e9 : 1e6
      tail = after.slice(scale[0].length)
    }
    let unit: Claim['unit'] = m[2] ? 'usd' : 'number'
    if (!m[2]) unit = UNIT_AFTER.find(([re]) => re.test(tail))?.[1] ?? 'number'
    if (/^(?:st|nd|rd|th)\b/.test(after)) unit = 'number'
    value *= mult * (m[1] ? -1 : 1)
    const tol = 0.5 * 10 ** -decimals(raw) * mult
    const trivial = unit === 'number' && mult === 1 && Number.isInteger(value) && Math.abs(value) <= trivialMax
    const shown = `${m[0]}${scale ? scale[0] : ''}${unit === 'percent' && /^\s?%/.test(tail) ? '%' : ''}`.trim()
    out.push({ text: shown, value, unit, tol, ignored: listMarker || trivial })
  }
  return out
}

type Accept = (g: GroundValue) => boolean
const id = (g: number) => g
/** A conversion only applies to fields of the matching kind: by field path for numbers, by scanned unit for text. */
const kind =
  (path: RegExp, ...units: Claim['unit'][]): Accept =>
  (g) =>
    g.unit ? units.includes(g.unit) : path.test(g.path)
const any: Accept = () => true
const lastKey = (path: string) => path.slice(path.lastIndexOf('.') + 1)

const TRANSFORMS: Record<Claim['unit'], [string, (g: number) => number, Accept][]> = {
  usd: [
    ['identity', id, kind(/usd|dollar/i, 'usd')],
    ['cents→dollars', (g) => g / 100, kind(/cents/i)],
  ],
  percent: [
    ['identity', id, kind(/percent|pct/i, 'percent')],
    ['ratio→percent', (g) => g * 100, kind(/probab|ratio|share|rate|fraction|chance/i)],
  ],
  minutes: [
    ['identity', id, kind(/min/i, 'minutes')],
    ['hours→minutes', (g) => g * 60, kind(/hour/i, 'hours')],
  ],
  hours: [
    ['identity', id, kind(/hour/i, 'hours')],
    ['minutes→hours', (g) => g / 60, kind(/min/i, 'minutes')],
  ],
  days: [['identity', id, kind(/day/i, 'days', 'number')]],
  km: [
    ['identity', id, kind(/km/i, 'km')],
    ['metres→km', (g) => g / 1000, kind(/met(?:er|re)s?\b|distance/i)],
  ],
  miles: [
    ['identity', id, kind(/mile/i, 'miles')],
    ['metres→miles', (g) => g / 1609.344, kind(/met(?:er|re)s?\b|distance/i)],
    ['km→miles', (g) => g / 1.609344, kind(/km/i, 'km')],
  ],
  time: [['identity', id, (g) => (g.unit ? g.unit === 'time' : /min$|time|depart|arriv|clock/i.test(lastKey(g.path)))]],
  count: [['identity', id, any]],
  value: [['identity', id, any]],
  number: [
    ['identity', id, any],
    ['cents→dollars', (g) => g / 100, kind(/cents/i)],
  ],
}

// Generic rows such as {metric: "p90Minutes", delta: 3} carry their kind in a sibling string.
const TAG_KEYS = ['metric', 'field', 'unit', 'quantity']

function collect(value: unknown, path: string, base: Omit<GroundValue, 'value' | 'path'>, out: GroundValue[], depth = 0) {
  if (depth > 24) return
  if (typeof value === 'number' && Number.isFinite(value)) out.push({ ...base, value, path })
  else if (typeof value === 'string') {
    for (const t of scanNumbers(value, -1)) out.push({ ...base, value: t.value, path, unit: t.unit })
  } else if (Array.isArray(value)) value.forEach((v, i) => collect(v, `${path}[${i}]`, base, out, depth + 1))
  else if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>
    const tag = TAG_KEYS.map((k) => object[k]).filter((v) => typeof v === 'string').join(',')
    for (const [k, v] of Object.entries(object)) collect(v, `${path}${tag ? `{${tag}}` : ''}.${k}`, base, out, depth + 1)
  }
}

export function groundValues(records: readonly ToolRecord[], inputs: readonly string[] = []): GroundValue[] {
  const out: GroundValue[] = []
  for (const r of records)
    if (r.ok) collect(r.result, '$', { source: 'tool', tool: r.tool, callId: r.callId, agent: r.agent }, out)
  inputs.forEach((text, i) => collect(text, `input[${i}]`, { source: 'input' }, out))
  return out
}

function matchClaim(token: Token, ground: GroundValue[], relTol: number): ClaimMatch | undefined {
  const target = Math.abs(token.value)
  const tol = Math.max(token.tol, relTol * target, 1e-9)
  for (const [name, fn, accepts] of TRANSFORMS[token.unit])
    for (const g of ground) {
      if (!accepts(g)) continue
      const v = Math.abs(fn(g.value))
      if (Math.abs(v - target) <= tol)
        return { source: g.source, tool: g.tool, callId: g.callId, agent: g.agent, path: g.path, value: g.value, transform: name }
    }
  return undefined
}

const SKIP_KEY = /(^id$|Id$|Ids$|^seed$|^rank$)/

function claimsOf(value: unknown, path: string, trivialMax: number, out: { token: Token; at: string }[], depth = 0) {
  if (depth > 24) return
  if (typeof value === 'number' && Number.isFinite(value)) {
    const trivial = Number.isInteger(value) && Math.abs(value) <= trivialMax
    out.push({ token: { text: String(value), value, unit: 'value', tol: Number.isInteger(value) ? 0.5 : 0, ignored: trivial }, at: path })
  } else if (typeof value === 'string') {
    for (const token of scanNumbers(value, trivialMax)) out.push({ token, at: path })
  } else if (Array.isArray(value)) value.forEach((v, i) => claimsOf(v, `${path}[${i}]`, trivialMax, out, depth + 1))
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) if (!SKIP_KEY.test(k)) claimsOf(v, `${path}.${k}`, trivialMax, out, depth + 1)
}

export function checkGrounding(
  answer: Answer | string,
  records: readonly ToolRecord[],
  inputs: readonly string[] = [],
  options: Partial<GroundingOptions> = {},
): GroundingReport {
  const { trivialMax, relTol } = { ...DEFAULTS, ...options }
  const ground = groundValues(records, inputs)
  const found: { token: Token; at: string }[] = []
  if (typeof answer === 'string') claimsOf(answer, '$', trivialMax, found)
  else if (answer.output) claimsOf(answer.output, '$', trivialMax, found)
  else claimsOf(answer.text, '$', trivialMax, found)
  const grounded: Claim[] = [],
    ungrounded: Claim[] = []
  let ignored = 0
  for (const { token, at } of found) {
    if (token.ignored) {
      ignored++
      continue
    }
    const claim: Claim = { text: token.text, value: token.value, unit: token.unit, at }
    const match = matchClaim(token, ground, relTol)
    if (match) grounded.push({ ...claim, match })
    else ungrounded.push(claim)
  }
  return { ok: ungrounded.length === 0, checked: grounded.length + ungrounded.length, grounded, ungrounded, ignored }
}
