import type { JSONSchema, SchemaType } from './types'

export interface SchemaIssue {
  path: string
  message: string
}

const MAX_ISSUES = 24

function typeOf(value: unknown): SchemaType {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  return typeof value as SchemaType
}

function typeMatches(want: SchemaType, value: unknown) {
  const got = typeOf(value)
  if (want === 'number') return got === 'number' || got === 'integer'
  if (got === 'number' && typeof value === 'number' && !Number.isFinite(value)) return false
  return want === got
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Validates the JSON Schema subset used by tool and output schemas. */
export function validate(schema: JSONSchema, value: unknown, path = '$', issues: SchemaIssue[] = []): SchemaIssue[] {
  if (issues.length >= MAX_ISSUES) return issues
  const push = (message: string) => issues.length < MAX_ISSUES && issues.push({ path, message })
  if (schema.anyOf || schema.oneOf) {
    const branches = (schema.anyOf ?? schema.oneOf)!
    const passing = branches.filter((b) => validate(b, value, path).length === 0).length
    if (schema.oneOf ? passing !== 1 : passing === 0) {
      const sub = branches.map((b) => validate(b, value, path)).sort((a, b) => a.length - b.length)[0]
      push(`does not match any allowed shape${sub?.length ? ` (closest: ${sub[0].path} ${sub[0].message})` : ''}`)
      return issues
    }
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    if (!types.some((t) => typeMatches(t, value))) {
      push(`expected ${types.join(' or ')}, got ${typeOf(value)}`)
      return issues
    }
  }
  if (schema.const !== undefined && !same(schema.const, value)) push(`must equal ${JSON.stringify(schema.const)}`)
  if (schema.enum && !schema.enum.some((e) => same(e, value)))
    push(`must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) push('must be a finite number')
    if (schema.minimum !== undefined && value < schema.minimum) push(`must be >= ${schema.minimum}`)
    if (schema.maximum !== undefined && value > schema.maximum) push(`must be <= ${schema.maximum}`)
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum)
      push(`must be > ${schema.exclusiveMinimum}`)
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum)
      push(`must be < ${schema.exclusiveMaximum}`)
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength)
      push(`must have at least ${schema.minLength} characters`)
    if (schema.maxLength !== undefined && value.length > schema.maxLength)
      push(`must have at most ${schema.maxLength} characters`)
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) push(`must match ${schema.pattern}`)
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) push(`must have at least ${schema.minItems} items`)
    if (schema.maxItems !== undefined && value.length > schema.maxItems) push(`must have at most ${schema.maxItems} items`)
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length)
      push('items must be unique')
    if (schema.items) value.forEach((item, i) => validate(schema.items!, item, `${path}[${i}]`, issues))
  }
  if (typeOf(value) === 'object') {
    const object = value as Record<string, unknown>
    for (const key of schema.required ?? [])
      if (!(key in object) || object[key] === undefined) issues.push({ path: `${path}.${key}`, message: 'is required' })
    for (const [key, item] of Object.entries(object)) {
      const sub = schema.properties?.[key]
      if (sub) validate(sub, item, `${path}.${key}`, issues)
      else if (schema.additionalProperties === false) issues.push({ path: `${path}.${key}`, message: 'is not allowed' })
      else if (typeof schema.additionalProperties === 'object')
        validate(schema.additionalProperties, item, `${path}.${key}`, issues)
    }
  }
  return issues.slice(0, MAX_ISSUES)
}

export function describeIssues(issues: SchemaIssue[]) {
  return issues.map((i) => `${i.path} ${i.message}`).join('; ')
}
