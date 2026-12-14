import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  annualTax,
  assumptions,
  Book,
  federalTax,
  progressive,
  RATES,
  reconcile,
  withhold,
  type Filing,
  type State,
  type TaxProfile,
} from '../../src/model/finance'

const profiles: TaxProfile[] = []
for (const state of ['WA', 'TX', 'NY'] as State[])
  for (const filing of ['single', 'joint', 'head'] as Filing[])
    for (const resident of [true, false])
      for (const nyc of state === 'NY' ? [false, true] : [false])
        profiles.push({ resident, filing, ficaExempt: !resident, treaty: null, state, nyc })

test('marginal schedules are continuous, non-decreasing and match a hand calculation', () => {
  const single = RATES.federalBrackets.value.single
  assert.equal(progressive(0, single), 0)
  assert.equal(progressive(-5000, single), 0)
  // $50,000 of taxable income: 10 % of 12,400 + 12 % of the rest.
  assert.equal(progressive(5000000, single), Math.round(1240000 * 0.1 + (5000000 - 1240000) * 0.12))
  for (const [floor] of single)
    assert.ok(Math.abs(progressive(floor + 1, single) - progressive(floor, single)) <= 1)
  // Wages of $60,000 for a single resident: taxable = wages − standard deduction.
  const p: TaxProfile = {
    resident: true,
    filing: 'single',
    ficaExempt: false,
    treaty: null,
    state: 'WA',
    nyc: false,
  }
  assert.equal(federalTax(6000000, p), progressive(6000000 - RATES.standardDeduction.value.single, single))
})

test('every tax component is monotone in income and the total never takes a whole marginal dollar', () => {
  for (const p of profiles) {
    let last = annualTax(0, p)
    for (let wages = 50000; wages <= 60000000; wages += 50000 + (wages >> 4)) {
      const now = annualTax(wages, p)
      for (const k of [
        'federal',
        'socialSecurity',
        'medicare',
        'state',
        'local',
        'payroll',
        'total',
      ] as const)
        assert.ok(now[k] >= last[k], `${k} falls at ${wages} for ${JSON.stringify(p)}`)
      assert.ok(now.total < wages, 'tax is below income')
      last = now
    }
  }
})

test('the F-1 student exemption removes exactly Social Security and Medicare, nothing else', () => {
  for (const state of ['WA', 'TX', 'NY'] as State[])
    for (const wages of [0, 1500000, 2184000, 4800000, 9000000]) {
      const student: TaxProfile = {
        resident: false,
        filing: 'single',
        ficaExempt: true,
        treaty: null,
        state,
        nyc: state === 'NY',
      }
      const owed = annualTax(wages, { ...student, ficaExempt: false }),
        exempt = annualTax(wages, student)
      assert.equal(exempt.socialSecurity + exempt.medicare, 0)
      assert.equal(owed.total - exempt.total, owed.socialSecurity + owed.medicare)
      assert.equal(owed.socialSecurity, Math.round(wages * 0.062))
      assert.equal(owed.medicare, Math.round(wages * 0.0145))
      for (const k of ['federal', 'state', 'local', 'payroll'] as const) assert.equal(owed[k], exempt[k])
      const w1 = withhold(wages / 26, 26, { gross: 0, fica: 0 }, student),
        w0 = withhold(wages / 26, 26, { gross: 0, fica: 0 }, { ...student, ficaExempt: false })
      assert.equal(w0.total - w1.total, w0.socialSecurity + w0.medicare)
    }
  // The exemption does not apply to resident aliens.
  const resident: TaxProfile = {
    resident: true,
    filing: 'single',
    ficaExempt: true,
    treaty: null,
    state: 'WA',
    nyc: false,
  }
  assert.ok(annualTax(3000000, resident).socialSecurity > 0)
})

test('state and city rules: no income tax in WA and TX, NYC only for city residents, nonresidents lose the deduction', () => {
  const base = { resident: true, filing: 'single' as Filing, ficaExempt: false, treaty: null }
  for (const state of ['WA', 'TX'] as State[]) {
    const t = annualTax(9000000, { ...base, state, nyc: false })
    assert.equal(t.state + t.local, 0)
  }
  assert.ok(
    annualTax(9000000, { ...base, state: 'WA', nyc: false }).payroll >=
      Math.round(9000000 * RATES.waCares.value),
  )
  assert.equal(annualTax(9000000, { ...base, state: 'TX', nyc: false }).payroll, 0)
  const ny = annualTax(9000000, { ...base, state: 'NY', nyc: false }),
    nyc = annualTax(9000000, { ...base, state: 'NY', nyc: true })
  assert.equal(ny.local, 0)
  assert.ok(nyc.local > 0 && nyc.state === ny.state)
  const nra = { ...base, resident: false, state: 'TX' as State, nyc: false }
  assert.equal(federalTax(2000000, nra), progressive(2000000, RATES.federalBrackets.value.single))
  assert.equal(
    federalTax(2000000, { ...nra, treaty: 'india' }),
    federalTax(2000000, { ...base, state: 'TX', nyc: false }),
  )
})

test('withholding annualises each paycheck and stops Social Security at the wage base', () => {
  const p: TaxProfile = {
    resident: true,
    filing: 'single',
    ficaExempt: false,
    treaty: null,
    state: 'NY',
    nyc: true,
  }
  const gross = 1250000
  const w = withhold(gross, 26, { gross: 0, fica: 0 }, p)
  assert.equal(w.federal, Math.round(federalTax(gross * 26, p) / 26))
  let ytd = { gross: 0, fica: 0 },
    ss = 0
  for (let k = 0; k < 26; k++) {
    const x = withhold(gross, 26, ytd, p)
    ss += x.socialSecurity
    ytd = { gross: ytd.gross + gross, fica: ytd.fica + gross }
  }
  assert.ok(
    Math.abs(ss - Math.round(RATES.socialSecurityWageBase.value * RATES.socialSecurityRate.value)) <= 26,
  )
  // Pre-tax health premiums reduce income tax and FICA; 401(k) deferrals reduce income tax only.
  const plain = withhold(gross, 26, { gross: 0, fica: 0 }, p),
    health = withhold(gross, 26, { gross: 0, fica: 0 }, p, { health: 10000, retirement: 0 }),
    saving = withhold(gross, 26, { gross: 0, fica: 0 }, p, { health: 0, retirement: 10000 })
  assert.ok(health.federal < plain.federal && health.socialSecurity < plain.socialSecurity)
  assert.ok(saving.federal < plain.federal && saving.socialSecurity === plain.socialSecurity)
})

test('the cash book is integer-only and reconcile catches any tampering', () => {
  const book = new Book(10000)
  book.post(0, 'wages', 5000, 'pay')
  book.post(0, 'rent', -3000, 'rent')
  book.post(1, 'groceries', -1234, 'food')
  assert.throws(() => book.post(1, 'dining', -12.5, 'half a cent'))
  const ledger = book.close()
  assert.equal(ledger.closing, 10766)
  const days = [{ balance: 12000 }, { balance: 10766 }]
  assert.deepEqual(reconcile(ledger, days), [])
  assert.notDeepEqual(reconcile(ledger, [{ balance: 12000 }, { balance: 10767 }]), [])
  assert.notDeepEqual(reconcile({ ...ledger, closing: 1 }, days), [])
})

// Hand-computed cases, pinned to the cent. Sources checked 2026-12-12:
// Rev. Proc. 2025-32 https://www.irs.gov/pub/irs-drop/rp-25-32.pdf (§4.01 tables, §4.14 standard deduction);
// IRS Pub. 15 (2026) https://www.irs.gov/publications/p15 (wage base $184,500, 6.2 %, 1.45 %);
// IRS Additional Medicare Tax Q&A (thresholds $200,000 / $250,000 / $125,000);
// IT-2105-I (2026) https://www.tax.ny.gov/pdf/2026/inc/it2105i_2026.pdf (NY and NYC schedules, standard
// deduction, recapture worksheets); paidfamilyleave.ny.gov/2026 (0.432 %, $411.91); WCB (0.5 %, 60¢ a week);
// ESD 2025-10-29 release (WA PFML 1.13 % × 71.43 %); RCW 50B.04.080 (WA Cares 0.58 %).
const resident = (o: Partial<TaxProfile> = {}): TaxProfile => ({
  resident: true,
  filing: 'single',
  ficaExempt: false,
  treaty: null,
  state: 'WA',
  nyc: false,
  ...o,
})

test('pinned: a single filer’s 2026 federal tax at $60,000 and $250,000 of wages', () => {
  // $60,000 − $16,100 = $43,900 taxable: $1,240 + 12 % × ($43,900 − $12,400) = $1,240 + $3,780 = $5,020.00.
  // (The IRS Tax Table below $100,000 taxes the $43,900–43,950 row midpoint: $5,023; the model uses the formula.)
  assert.equal(federalTax(6000000, resident()), 502000)
  // $250,000 − $16,100 = $233,900: $41,024 + 32 % × ($233,900 − $201,775) = $41,024 + $10,280 = $51,304.00.
  assert.equal(federalTax(25000000, resident()), 5130400)
})

test('pinned: Social Security and Medicare at and above the 2026 wage base', () => {
  // At the base: 6.2 % × $184,500 = $11,439.00; 1.45 % × $184,500 = $2,675.25.
  const at = annualTax(18450000, resident())
  assert.equal(at.socialSecurity, 1143900)
  assert.equal(at.medicare, 267525)
  // $250,000 single: Social Security stops at $11,439.00; Medicare 1.45 % × $250,000 = $3,625 plus
  // 0.9 % × ($250,000 − $200,000) = $450, so $4,075.00.
  const above = annualTax(25000000, resident())
  assert.equal(above.socialSecurity, 1143900)
  assert.equal(above.medicare, 407500)
  // Married filing jointly owes the 0.9 % only above $250,000 of combined wages: $3,625.00.
  assert.equal(annualTax(25000000, resident({ filing: 'joint' })).medicare, 362500)
  // Paychecks: $10,000 with $180,000 already paid hits the base after $4,500: 6.2 % × $4,500 = $279.00.
  assert.equal(withhold(1000000, 26, { gross: 18000000, fica: 18000000 }, resident()).socialSecurity, 27900)
  // $10,000 with $195,000 paid: 1.45 % × $10,000 = $145 plus 0.9 % × $5,000 over the $200,000 withholding
  // threshold = $45, so $190.00 whatever the filing status.
  assert.equal(withhold(1000000, 26, { gross: 19500000, fica: 19500000 }, resident()).medicare, 19000)
})

test('pinned: a single New York City resident earning $120,000', () => {
  const t = annualTax(12000000, resident({ state: 'NY', nyc: true }))
  // Federal: $120,000 − $16,100 = $103,900: $5,800 + 22 % × ($103,900 − $50,400) = $5,800 + $11,770 = $17,570.00.
  assert.equal(t.federal, 1757000)
  // FICA: 6.2 % → $7,440.00; 1.45 % → $1,740.00.
  assert.equal(t.socialSecurity, 744000)
  assert.equal(t.medicare, 174000)
  // NY taxable = $120,000 − $8,000 = $112,000. Schedule: 3.9 % × 8,500 = 331.50; 4.4 % × 3,200 = 140.80;
  // 5.15 % × 2,200 = 113.30; 5.4 % × 66,750 = 3,604.50; 5.9 % × 31,350 = 1,849.65 → $6,039.75.
  // NY AGI $120,000 > $107,650, so the first recapture worksheet applies: 5.9 % × 112,000 = 6,608.00;
  // 6,608.00 − 6,039.75 = 568.25; (120,000 − 107,650) / 50,000 = 0.2470; 568.25 × 0.247 = 140.36 → $6,180.11.
  assert.equal(t.state, 618011)
  // NYC: 3.078 % × 12,000 = 369.36; 3.762 % × 13,000 = 489.06; 3.819 % × 25,000 = 954.75;
  // 3.876 % × 62,000 = 2,403.12 → $4,216.29.
  assert.equal(t.local, 421629)
  // PFL: 0.432 % × $120,000 = $518.40, capped at $411.91; SDI: 0.5 % capped at 60¢ × 52 = $31.20 → $443.11.
  assert.equal(t.payroll, 44311)
  assert.equal(t.total, 3758951)
})

test('pinned: an F-1 student’s biweekly CPT paycheck in Seattle', () => {
  const student = resident({ resident: false, ficaExempt: true })
  // $42 × 80 h = $3,360 gross. Federal: annualised $87,360, no standard deduction for a nonresident:
  // $5,800 + 22 % × ($87,360 − $50,400) = $5,800 + $8,131.20 = $13,931.20; ÷ 26 = $535.82.
  // FICA: none (IRC §3121(b)(19)). WA Cares 0.58 % × 3,360 = $19.49; PFML 0.807159 % × 3,360 = $27.12.
  const w = withhold(336000, 26, { gross: 0, fica: 0 }, student)
  assert.equal(w.federal, 53582)
  assert.equal(w.socialSecurity + w.medicare, 0)
  assert.equal(w.state + w.local, 0)
  assert.equal(w.payroll, 1949 + 2712)
  assert.equal(w.total, 58243)
})

test('NY benefit recapture follows the IT-2105-I (2026) worksheets to within $1', () => {
  const ny = (wages: number, filing: Filing) => annualTax(wages, resident({ state: 'NY', filing })).state
  // Single, NY AGI $230,000, taxable $222,000 (6.85 % bracket, worksheet over $215,400). Model: schedule
  // 12,140.35 + 6.85 % × 6,600 = 12,592.45; plus the 5.9 % bracket's benefit 5.9 % × 80,650 − 4,190.10 = 568.25;
  // plus the increment (6.85 % − 5.9 %) × 215,400 = 2,046.30 × (230,000 − 215,400) / 50,000 = 0.292 → 597.52.
  // Total $13,758.22. The worksheet, with its whole-dollar amounts: 12,593.10 + 567 + 2,047 × 0.292 = $13,757.82.
  assert.equal(ny(23000000, 'single'), 1375822)
  assert.ok(Math.abs(ny(23000000, 'single') - 1375782) < 100)
  // Joint, NY AGI $180,000, taxable $163,950 (5.9 % bracket, worksheet over $161,550): schedule 8,532.80;
  // benefit of the 5.4 % bracket 332.50; increment 0.5 % × 161,550 = 807.75 × 0.369 = 298.06 → $9,163.36.
  // Worksheet: 8,532.60 + 333 + 807 × 0.369 = $9,163.38.
  assert.equal(ny(18000000, 'joint'), 916336)
  assert.ok(Math.abs(ny(18000000, 'joint') - 916338) < 100)
  // Fully phased in, the tax is the bracket rate on all taxable income: 6.85 % × $292,000 = $20,002.00.
  assert.equal(ny(30000000, 'single'), 2000200)
  // Above $25,000,000 of NY AGI: 10.9 % × ($30,000,000 − $8,000) = $3,269,128.00.
  assert.equal(ny(3000000000, 'single'), 326912800)
  // At or below $107,650 of NY AGI the plain schedule applies.
  assert.equal(ny(10765000, 'single'), progressive(10765000 - 800000, RATES.nyBrackets.value.single))
})

test('NY State tax stays within $1 of the IT-2105-I (2026) worksheet procedure at every income', () => {
  // The published schedule and worksheets work in whole dollars: each cumulative amount is the previous one plus
  // the bracket's tax, rounded ($332, $473, $586, $4,191 … single), and each recapture base is the rounded
  // rate × floor − cumulative. Those bases are printed in the worksheets: single 567, 2,614, 32,786; joint 333,
  // 1,140, 4,211, 64,561; head 787, 3,346, 48,606 (each increment is the next base minus this one, 32,500 last).
  const printed = { single: [567, 2614, 32786], joint: [333, 1140, 4211, 64561], head: [787, 3346, 48606] }
  const deduction = { single: 8000, joint: 16050, head: 11200 }
  for (const f of ['single', 'joint', 'head'] as Filing[]) {
    const b = RATES.nyBrackets.value[f].map(([floor, rate]) => [floor / 100, rate] as const)
    const cum = [0]
    for (let i = 1; i < b.length; i++) cum[i] = Math.round(cum[i - 1] + (b[i][0] - b[i - 1][0]) * b[i - 1][1])
    let first = 0
    while (b[first + 1][0] <= 107650) first++
    const base = (j: number) => Math.round(b[j][0] * b[j][1] - cum[j])
    assert.deepEqual(
      printed[f],
      [0, 1, 2, 3].slice(0, printed[f].length).map((i) => base(first + i)),
    )
    assert.equal(base(7) - base(6), 32500)
    const worksheet = (agi: number) => {
      const ti = agi - deduction[f]
      if (ti <= 0) return 0
      if (agi > 25000000) return ti * 0.109
      let k = 0
      while (k + 1 < b.length && b[k + 1][0] < ti) k++
      const schedule = cum[k] + (ti - b[k][0]) * b[k][1]
      if (agi <= 107650) return schedule
      const four = (x: number) => Math.round(Math.min(x, 1) * 10000) / 10000
      if (k <= first) return schedule + (ti * b[first][1] - schedule) * four((agi - 107650) / 50000)
      return schedule + base(k - 1) + (base(k) - base(k - 1)) * four((agi - b[k][0]) / 50000)
    }
    for (let agi = 1000; agi <= 30000000; agi += agi < 400000 ? 137 : agi < 3000000 ? 1931 : 77777) {
      const model = annualTax(agi * 100, resident({ state: 'NY', filing: f })).state
      assert.ok(Math.abs(model - worksheet(agi) * 100) < 100, `${f} at $${agi}`)
    }
  }
})

test('a married nonresident alien is taxed as married filing separately, federally and in New York', () => {
  const married = resident({ resident: false, filing: 'joint' })
  // $500,000, no standard deduction, separate schedule: $58,448 + 35 % × ($384,350 − $256,225) = $103,291.75,
  // + 37 % × ($500,000 − $384,350) = $42,790.50 → $146,082.25 (the single schedule would give $143,769.25).
  const t = annualTax(50000000, married)
  assert.equal(t.federal, 14608225)
  // Additional Medicare above $125,000 when filing separately: 1.45 % × 500,000 + 0.9 % × 375,000 = $10,625.00.
  assert.equal(t.medicare, 1062500)
  // New York: a separate federal return means a separate NY return on the single schedule and deduction.
  const ny = { ...married, state: 'NY' as State }
  assert.equal(annualTax(15000000, ny).state, annualTax(15000000, { ...ny, filing: 'single' }).state)
})

// California and Illinois. CA schedule: FTB's 2026 Tax Rate Schedules, read 2026-12-13 (test below); standard
// deduction and exemption credit derived from EDD's 2026 Method B tables × 1.034 and still `verify`; SDI 1.3 % with
// no wage cap (EDD rates page, 2026-12-12). IL: 4.95 % and $2,925 per exemption (IDOR 2026 IL-700-T and Q&A).
test('California schedules X, Y and Z reproduce the tax FTB prints at every floor and its worked example', () => {
  // https://www.ftb.ca.gov/forms/2026/2026-540-tax-rate-schedules.pdf, read 2026-12-13: the tax on taxable income
  // equal to each bracket floor, as printed. FTB rounds each cumulative step to the cent; the model taxes each
  // bracket exactly, so one cent of difference is allowed (head at $626,864: exact 53,563.484, printed 53,563.49).
  const printed: Record<Filing, number[]> = {
    single: [114.56, 428.58, 1056.74, 2054.96, 3310.88, 32039.7, 39951.95, 74675.27],
    joint: [229.12, 857.16, 2113.48, 4109.92, 6621.76, 64079.39, 79903.9, 149350.54],
    head: [229.27, 857.05, 1485.13, 2483.29, 3739.45, 42802.15, 53563.49, 100786.98],
  }
  const floors: Record<Filing, number[]> = {
    single: [0, 11456, 27157, 42861, 59498, 75197, 384109, 460927, 768213],
    joint: [0, 22912, 54314, 85722, 118996, 150394, 768218, 921854, 1536426],
    head: [0, 22927, 54316, 70018, 86654, 102356, 522385, 626864, 1044771],
  }
  for (const f of ['single', 'joint', 'head'] as Filing[]) {
    const schedule = RATES.caBrackets.value[f]
    assert.deepEqual(
      schedule.map(([floor, rate]) => [floor / 100, rate]),
      floors[f].map((floor, i) => [floor, [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123][i]]),
    )
    printed[f].forEach((tax, i) => {
      const model = progressive(floors[f][i + 1] * 100, schedule)
      assert.ok(Math.abs(model - Math.round(tax * 100)) <= 1, `${f} at $${floors[f][i + 1]}: ${model} vs ${tax}`)
    })
  }
  // FTB's example: married filing jointly, taxable income $125,000 → $4,109.92 + 8 % × $6,004 = $4,590.24.
  assert.equal(progressive(12500000, RATES.caBrackets.value.joint), 459024)
  // The same figure through annualTax: wages = taxable + the standard deduction, less the exemption credit.
  const wages = 12500000 + RATES.caStandardDeduction.value.joint
  assert.equal(
    annualTax(wages, resident({ state: 'CA', filing: 'joint' })).state,
    459024 - RATES.caExemptionCredit.value.joint,
  )
  assert.equal(RATES.caBrackets.confidence, 'statute')
  assert.equal(RATES.caStandardDeduction.confidence, 'verify')
  assert.equal(RATES.caExemptionCredit.confidence, 'verify')
})
test('pinned: a single San Francisco resident earning $120,000', () => {
  const t = annualTax(12000000, resident({ state: 'CA' }))
  // Federal and FICA as for the NYC case: $17,570.00, $7,440.00, $1,740.00.
  assert.equal(t.federal + t.socialSecurity + t.medicare, 1757000 + 744000 + 174000)
  // CA taxable = $120,000 − $5,900 = $114,100. 1 % × 11,456 = 114.56; 2 % × 15,701 = 314.02;
  // 4 % × 15,704 = 628.16; 6 % × 16,637 = 998.22; 8 % × 15,699 = 1,255.92; 9.3 % × (114,100 − 75,197 = 38,903)
  // = 3,617.979 → 6,928.859; less the $158 exemption credit → $6,770.86.
  assert.equal(t.state, 677086)
  assert.equal(t.local, 0)
  // SDI: 1.3 % × $120,000 = $1,560.00, no wage cap.
  assert.equal(t.payroll, 156000)
  assert.equal(t.total, 3508086)
  // Above $1M of taxable income each extra dollar bears 12.3 % + 1 %: $1.5M − $1.4M of wages → $13,300.00.
  const ca = (wages: number, filing: Filing = 'single') =>
    annualTax(wages, resident({ state: 'CA', filing })).state
  assert.equal(ca(150000000) - ca(140000000), 1330000)
  // Joint brackets, deduction and credit are twice the single ones, so a couple pays twice a single filer on half.
  for (const w of [3000000, 9000000, 25000000]) assert.equal(ca(2 * w, 'joint'), 2 * ca(w))
})

test('pinned: a single Chicago resident earning $80,000, and the Illinois exemption limits', () => {
  const t = annualTax(8000000, resident({ state: 'IL' }))
  // Federal: $80,000 − $16,100 = $63,900: $5,800 + 22 % × $13,500 = $8,770.00; FICA $4,960.00 + $1,160.00.
  assert.equal(t.federal, 877000)
  // Illinois: 4.95 % × ($80,000 − $2,925) = 4.95 % × $77,075 = $3,815.2125 → $3,815.21; no city tax, no payroll.
  assert.equal(t.state, 381521)
  assert.equal(t.local + t.payroll, 0)
  assert.equal(t.total, 1870521)
  const il = (wages: number, filing: Filing = 'single') =>
    annualTax(wages, resident({ state: 'IL', filing })).state
  // A joint return has two exemptions: 4.95 % × ($300,000 − $5,850) = $14,560.425 → $14,560.43 (float rounding).
  assert.ok(Math.abs(il(30000000, 'joint') - 1456043) <= 1)
  // No exemption once federal AGI exceeds $250,000 (single): $250,000 keeps it, $260,000 does not.
  assert.equal(il(25000000), Math.round((25000000 - 292500) * 0.0495))
  assert.equal(il(26000000), 1287000)
})

test('every rate is in the assumptions table with a year, a basis and a confidence', () => {
  const rows = assumptions()
  assert.equal(rows.length, Object.keys(RATES).length)
  for (const r of rows) {
    assert.ok(r.year >= 2025 && r.basis.length > 5 && r.unit.length > 2)
    assert.ok(['statute', 'verify', 'estimate'].includes(r.confidence))
  }
  assert.ok(
    rows.some((r) => r.confidence === 'verify'),
    'uncertain statutory figures are flagged',
  )
})
