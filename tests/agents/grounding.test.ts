import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkGrounding, scanNumbers, type ToolRecord } from '../../src/agents/index.ts'

const record = (tool: string, result: unknown, callId = 'c1'): ToolRecord => ({
  callId,
  agent: 'life-planner',
  tool,
  args: {},
  ok: true,
  result,
  step: 1,
  durationMs: 1,
})

const records = [
  record('search_listings', {
    listings: [{ id: 'sea-014', title: 'Studio in Fremont', rentCents: 185000, commuteMin: 27.6, departMin: 510 }],
  }),
  record('run_ensemble', { runs: 64, probabilityNegative: 0.125, savingsCents: { p10: 1205000, p50: 1310000 } }, 'c2'),
  record('commute', { minutes: 90, meters: 12400, label: 'Leave 20 minutes earlier', worstBalanceCents: -32000 }, 'c3'),
]

test('the grounding check catches an invented number', () => {
  const report = checkGrounding(
    'Rent is $1,850 a month and the commute is 28 minutes. You will save $9,999 by August.',
    records,
  )
  assert.equal(report.ok, false)
  assert.deepEqual(report.ungrounded.map((c) => c.text), ['$9,999'])
  assert.deepEqual(report.grounded.map((c) => c.text), ['$1,850', '28'])
  assert.equal(report.grounded[0].match?.transform, 'cents→dollars')
  assert.equal(report.grounded[0].match?.tool, 'search_listings')
})

test('engine unit conventions are accepted: cents, ratios, minutes, metres, clock times, k-suffixes, signs', () => {
  const text =
    'A 13% chance of going negative (64 runs). Savings run from $12k to $13,100. The trip is 1.5 hours or 12.4 km, ' +
    'leaving at 8:30 am. The lowest balance is -$320, a shortfall of $320. Leave 20 minutes earlier.'
  const report = checkGrounding(text, records)
  assert.equal(report.ok, true, JSON.stringify(report.ungrounded))
  const by = Object.fromEntries(report.grounded.map((c) => [c.text, c.match!.transform]))
  assert.equal(by['13%'], 'ratio→percent')
  assert.equal(by['1.5'], 'minutes→hours')
  assert.equal(by['12.4'], 'metres→km')
  assert.equal(by['$12k'], 'cents→dollars')
  assert.equal(report.grounded.find((c) => c.unit === 'time')?.value, 510)
})

test('ids, list markers, ordinals and small counts are not treated as claims', () => {
  const report = checkGrounding(
    '1. Listing sea-014 (scenario S3) suits an F-1 student.\n2. It is the 3rd option of 5 and has 2 parks; Q3 is quiet.',
    records,
  )
  assert.equal(report.ok, true, JSON.stringify(report.ungrounded))
  assert.equal(report.checked, 0)
  assert.ok(report.ignored >= 4)
})

test("numbers from the user's own request are grounded as input", () => {
  const report = checkGrounding('Every option stays under your $2,000 budget.', records, ['Find a studio under $2,000'])
  assert.equal(report.ok, true)
  assert.equal(report.grounded[0].match?.source, 'input')
})

test('structured answers are checked field by field without unit guessing, skipping id fields', () => {
  const good = checkGrounding(
    { text: 's', output: { summary: 'Rent $1,850.', listingId: 'sea-014', rentCents: 185000, commuteMin: 27.6, rank: 1 } },
    records,
  )
  assert.equal(good.ok, true, JSON.stringify(good.ungrounded))
  const unitError = checkGrounding({ text: 's', output: { summary: 'x', rentCents: 1850 } }, records)
  assert.equal(unitError.ok, false)
  assert.equal(unitError.ungrounded[0].at, '$.rentCents')
})

test('failed tool calls are not evidence', () => {
  const failed: ToolRecord = { ...record('commute', { minutes: 44 }), ok: false }
  assert.equal(checkGrounding('It takes 44 minutes.', [failed]).ok, false)
})

test('scanNumbers reads times, currencies and units', () => {
  const tokens = scanNumbers('Leave at 7:45pm, pay $1,234.50 or 3.5k, walk 1,200 m for 15-minute trips over a 90-day season.')
  const pick = (t: string) => tokens.find((x) => x.text === t)
  assert.equal(pick('7:45pm')?.value, 1185)
  assert.equal(pick('$1,234.50')?.value, 1234.5)
  assert.equal(pick('3.5k')?.value, 3500)
  assert.equal(pick('15')?.unit, 'minutes')
  assert.equal(pick('90')?.unit, 'days')
})
