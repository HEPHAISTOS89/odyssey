import type { City } from './offers'

/** Modelled assumptions, not tax or legal advice. Every money rate, tax threshold and statutory rule the engine
 * uses lives in RATES below with its year, its basis and how sure we are of it:
 * - statute: a published statutory or administrative figure stated with confidence;
 * - verify: a published figure recalled from memory; check it against the primary source before relying on it;
 * - estimate: an authored modelling assumption, not a published figure.
 * All money is integer cents; rates are fractions. */
export type Confidence = 'statute' | 'verify' | 'estimate'
export interface Rate<T = number> {
  value: T
  unit: string
  year: number
  basis: string
  confidence: Confidence
}
const r = <T>(value: T, unit: string, year: number, basis: string, confidence: Confidence): Rate<T> => ({
  value,
  unit,
  year,
  basis,
  confidence,
})
export type State = 'WA' | 'TX' | 'NY' | 'CA' | 'IL'
export type Filing = 'single' | 'joint' | 'head'
/** [lower bound of the bracket in cents of taxable income, marginal rate]. */
export type Bracket = readonly [number, number]
type ByFiling<T> = Record<Filing, T>
/** Federal schedules: a married nonresident alien must use married filing separately (Pub. 519, ch. 5). */
type Federal = Filing | 'separate'
type ByFederal<T> = Record<Federal, T>
type ByCity<T> = Record<City, T>
const $ = (dollars: number) => Math.round(dollars * 100)
const brackets = (bounds: number[], rates: number[]): Bracket[] =>
  rates.map((rate, i) => [$(bounds[i]), rate])

export const TAX_YEAR = 2026
export const stateOf: ByCity<State> = { seattle: 'WA', dallas: 'TX', nyc: 'NY', sf: 'CA', chicago: 'IL' }

export const RATES = {
  federalBrackets: r<ByFederal<Bracket[]>>(
    {
      single: brackets(
        [0, 12400, 50400, 105700, 201775, 256225, 640600],
        [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37],
      ),
      joint: brackets(
        [0, 24800, 100800, 211400, 403550, 512450, 768700],
        [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37],
      ),
      head: brackets(
        [0, 17700, 67450, 105700, 201750, 256200, 640600],
        [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37],
      ),
      separate: brackets(
        [0, 12400, 50400, 105700, 201775, 256225, 384350],
        [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37],
      ),
    },
    'bracket floor (cents of taxable income) → marginal rate',
    2026,
    'Rev. Proc. 2025-32 §4.01 Tables 1–4 (joint, head of household, single, married filing separately), https://www.irs.gov/pub/irs-drop/rp-25-32.pdf, checked 2026-12-12; rates made permanent by P.L. 119-21. "separate" applies to married nonresident aliens (Pub. 519 ch. 5). The model applies the rate formula; the IRS Tax Table used below $100,000 taxes the midpoint of a $50 row, so a filed return can differ by a few dollars.',
    'statute',
  ),
  standardDeduction: r<ByFederal<number>>(
    { single: $(16100), joint: $(32200), head: $(24150), separate: $(16100) },
    'cents per year',
    2026,
    'Rev. Proc. 2025-32 §4.14(1), https://www.irs.gov/pub/irs-drop/rp-25-32.pdf, checked 2026-12-12. Not modelled: the dependant limit (greater of $1,350 or earned income + $450), the $1,650/$2,050 aged-or-blind addition; other P.L. 119-21 deductions were neither reviewed nor modelled.',
    'statute',
  ),
  nonresidentDeduction: r(
    0,
    'cents per year',
    2026,
    'IRS Pub. 519 (2025) ch. 5, https://www.irs.gov/publications/p519, checked 2026-12-12: "Nonresident aliens cannot claim the standard deduction", except students and business apprentices eligible for Art. 21(2) of the US–India treaty, who may if they do not itemise. A nonresident cannot file as head of household (single schedule) and a married nonresident must use the married-filing-separately schedule.',
    'statute',
  ),
  socialSecurityRate: r(
    0.062,
    'employee share of FICA wages',
    2026,
    'IRC §3101(a); IRS Pub. 15 (2026), https://www.irs.gov/publications/p15, and Topic 751, https://www.irs.gov/taxtopics/tc751, checked 2026-12-12.',
    'statute',
  ),
  socialSecurityWageBase: r(
    $(184500),
    'cents per year',
    2026,
    'IRS Pub. 15 (2026): "The social security wage base limit is $184,500", https://www.irs.gov/publications/p15, checked 2026-12-12. The SSA page (ssa.gov/oact/cola/cbb.html) refused automated access, so the IRS restatement was read. For 2027 IRS Topic 751 gives $192,000.',
    'statute',
  ),
  medicareRate: r(
    0.0145,
    'employee share of FICA wages',
    2026,
    'IRC §3101(b)(1); IRS Pub. 15 (2026) and Topic 751, checked 2026-12-12.',
    'statute',
  ),
  additionalMedicareRate: r(
    0.009,
    'of wages above the threshold',
    2026,
    'IRC §3101(b)(2); IRS Topic 751, https://www.irs.gov/taxtopics/tc751, checked 2026-12-12.',
    'statute',
  ),
  additionalMedicareThreshold: r(
    $(200000),
    'cents of wages in the calendar year (employer withholding threshold, any filing status)',
    2026,
    'IRC §3102(f); IRS Topic 751, checked 2026-12-12: withheld on wages over $200,000 "without regard to filing status". Used for withholding; the liability on the return uses additionalMedicareLiability.',
    'statute',
  ),
  additionalMedicareLiability: r<ByFederal<number>>(
    { single: $(200000), joint: $(250000), head: $(200000), separate: $(125000) },
    'cents of Medicare wages (combined for joint filers) above which the 0.9 % is owed on the return',
    2026,
    'IRC §3101(b)(2); IRS "Questions and answers for the Additional Medicare Tax", https://www.irs.gov/businesses/small-businesses-self-employed/questions-and-answers-for-the-additional-medicare-tax, checked 2026-12-12.',
    'statute',
  ),
  studentFicaExemption: r(
    true,
    'flag',
    2026,
    'IRC §3121(b)(19): service by a nonresident alien temporarily present in F, J, M or Q status, performed to carry out the purpose of that status. IRS "Foreign student liability for Social Security and Medicare taxes" (updated 2026-08-18), https://www.irs.gov/individuals/international-taxpayers/foreign-student-liability-for-social-security-and-medicare-taxes, and Pub. 519 ch. 8, checked 2026-12-12: covers on-campus work, practical training and other USCIS-authorised work; ends once the student is a resident alien (usually after five calendar years); F-2/J-2/M-2/Q-3 dependants are not exempt; Q only with the petitioning employer.',
    'statute',
  ),
  withholdingMethod: r(
    'annualise',
    'method',
    2026,
    'Per-period income-tax withholding annualises the period wage, applies the annual schedule and divides back (the shape of the IRS Pub. 15-T percentage method; the W-4 adjustments are omitted). Nonresidents are withheld with no standard deduction, approximating the Pub. 15-T nonresident add-on.',
    'estimate',
  ),
  stateIncomeTax: r<Record<State, boolean>>(
    { WA: false, TX: false, NY: true, CA: true, IL: true },
    'has a wage income tax',
    2026,
    'Washington and Texas levy no personal income tax on wages; Seattle and Dallas levy no city income tax (not re-checked 2026-12-12). News reports seen in search results (e.g. OPB, 2026-03-12) say Washington’s 9.9 % tax on income above $1 million (SB 6346) starts 1 January 2028, so it does not touch 2026; the enacted text was not read. California and Illinois tax wages (caBrackets, ilIncomeTax). No San Francisco or Chicago tax on employees’ wages was found: San Francisco’s payroll-based taxes (e.g. the Administrative Office Tax, https://sftreasurer.org) fall on businesses, and the Illinois Tax Handbook for Legislators 2025 (seen in search results; ilga.gov failed TLS verification) says home-rule units may not tax income unless a statute allows it. Absence of a city wage tax was not confirmed on an official page.',
    'statute',
  ),
  nyBrackets: r<ByFiling<Bracket[]>>(
    {
      single: brackets(
        [0, 8500, 11700, 13900, 80650, 215400, 1077550, 5000000, 25000000],
        [0.039, 0.044, 0.0515, 0.054, 0.059, 0.0685, 0.0965, 0.103, 0.109],
      ),
      joint: brackets(
        [0, 17150, 23600, 27900, 161550, 323200, 2155350, 5000000, 25000000],
        [0.039, 0.044, 0.0515, 0.054, 0.059, 0.0685, 0.0965, 0.103, 0.109],
      ),
      head: brackets(
        [0, 12800, 17650, 20900, 107650, 269300, 1616450, 5000000, 25000000],
        [0.039, 0.044, 0.0515, 0.054, 0.059, 0.0685, 0.0965, 0.103, 0.109],
      ),
    },
    'bracket floor (cents of NY taxable income) → marginal rate',
    2026,
    'NY Tax Law §601(a)–(c), paragraph (vii) for taxable years beginning in 2026, https://www.nysenate.gov/legislation/laws/TAX/601 (latest revision shown 2025-07-11), and the 2026 New York State tax rate schedules in Form IT-2105-I (2026) p. 10, https://www.tax.ny.gov/pdf/2026/inc/it2105i_2026.pdf, both checked 2026-12-12. The model taxes each bracket exactly; the published schedule carries whole-dollar cumulative amounts (e.g. $4,191 at $80,650 single), so it can differ by under $1. §601(c) also covers married people filing separately, which is where a married nonresident alien lands (Tax Law §651(b)). The §601(d) benefit recapture is nyRecapture; NY credits are not modelled.',
    'statute',
  ),
  nyRecapture: r(
    { from: $(107650), span: $(50000), flat: $(25000000) },
    'cents of NY AGI: recapture starts above `from` and phases in over `span` per bracket; above `flat` all taxable income is taxed at the top rate',
    2026,
    'Tax Law §601(d) "tax table benefit recapture" as computed by the IT-2105-I (2026) tax computation worksheets, https://www.tax.ny.gov/pdf/2026/inc/it2105i_2026.pdf, checked 2026-12-12. Above $107,650 of NY AGI the benefit of the brackets below the one holding taxable income is taken back: in the bracket holding $107,650 (and below), by (its rate × taxable income − schedule tax) × (AGI − $107,650)/$50,000; in each higher bracket, by the previous bracket’s full benefit plus the increment × (AGI − bracket floor)/$50,000, the fraction capped at 1 and rounded to four places; above $25,000,000 of AGI, 10.9 % of all taxable income. The model derives each benefit exactly from the schedule (e.g. 568.25 for single filers’ 5.9 % bracket), where the worksheets print whole-dollar constants built from the schedule’s rounded cumulative amounts ($567); the resulting tax stays within $1 of the worksheet procedure at every income tested.',
    'statute',
  ),
  nyStandardDeduction: r<ByFiling<number>>(
    { single: $(8000), joint: $(16050), head: $(11200) },
    'cents per year',
    2026,
    'IT-2105-I (2026) New York State standard deduction table, https://www.tax.ny.gov/pdf/2026/inc/it2105i_2026.pdf, checked 2026-12-12: single $8,000, married filing jointly $16,050, married filing separately $8,000, head of household $11,200 (dependants $3,100, not modelled). Applied to every NY resident including federal nonresident aliens (an assumption, not checked).',
    'statute',
  ),
  nycBrackets: r<ByFiling<Bracket[]>>(
    {
      single: brackets([0, 12000, 25000, 50000], [0.03078, 0.03762, 0.03819, 0.03876]),
      joint: brackets([0, 21600, 45000, 90000], [0.03078, 0.03762, 0.03819, 0.03876]),
      head: brackets([0, 14400, 30000, 60000], [0.03078, 0.03762, 0.03819, 0.03876]),
    },
    'bracket floor (cents of NY taxable income) → marginal rate',
    2026,
    'New York City resident tax rate schedules in Form IT-2105-I (2026) p. 10, https://www.tax.ny.gov/pdf/2026/inc/it2105i_2026.pdf, checked 2026-12-12. Applies only to NYC residents, on NY taxable income, with no recapture. Married nonresident aliens are mapped to the single schedule as for the State; that NYC groups separate filers with single filers is inferred from the three published schedules, not read.',
    'statute',
  ),
  waCares: r(
    0.0058,
    'employee premium on all wages',
    2026,
    'RCW 50B.04.080, https://app.leg.wa.gov/RCW/default.aspx?cite=50B.04.080: .58 % of wages with no wage cap; from 2026 set by the Pension Funding Council at no more than .58 %, which on 2025-10-08 kept 0.58 %, https://leg.wa.gov/media/ohzkuk30/2025-adoption-of-long-term-services-and-supports-rate.pdf; both checked 2026-12-12. Approved individual exemptions are not modelled.',
    'statute',
  ),
  waPfml: r(
    0.0113 * 0.7143,
    'employee premium on wages up to the Social Security base',
    2026,
    'Washington ESD, "Paid Family & Medical Leave premium rate increases to 1.13% in 2026" (2025-10-29), https://esd.wa.gov/about-us/news-release/2025/paid-family-medical-leave-premium-rate-increases-113-2026: total 1.13 %, employees pay 71.43 %, i.e. 0.807 % of wages; RCW 50A.10.030(4) caps premium wages at the Social Security wage base, https://app.leg.wa.gov/RCW/default.aspx?cite=50A.10.030; both checked 2026-12-12. Was 0.808 % from a recalled 71.5 % share.',
    'statute',
  ),
  nyPfl: r(
    { rate: 0.00432, cap: $(411.91) },
    'employee contribution on wages, annual cap in cents',
    2026,
    'NY Paid Family Leave 2026, https://paidfamilyleave.ny.gov/2026, checked 2026-12-12: 0.432 % of gross wages, at most $411.91 a year (NYSAWW $1,833.63 × 52 × 0.432 %).',
    'statute',
  ),
  nySdi: r(
    { rate: 0.005, weekly: 60 },
    'employee contribution on wages, capped in cents per week',
    2026,
    'Workers’ Compensation Law §209; WCB "Introduction to the Disability Benefits Law", https://www.wcb.ny.gov/content/main/DisabilityBenefits/employee-disability-benefits.jsp, checked 2026-12-12: one half of one percent of wages, no more than 60 cents a week. The model assumes the employer collects it.',
    'statute',
  ),
  caBrackets: r<ByFiling<Bracket[]>>(
    {
      single: brackets(
        [0, 11456, 27157, 42861, 59498, 75197, 384109, 460927, 768213],
        [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123],
      ),
      joint: brackets(
        [0, 22912, 54314, 85722, 118996, 150394, 768218, 921854, 1536426],
        [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123],
      ),
      head: brackets(
        [0, 22927, 54316, 70018, 86654, 102356, 522385, 626864, 1044771],
        [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123],
      ),
    },
    'bracket floor (cents of California taxable income) → marginal rate',
    2026,
    'FTB, 2026 California Tax Rate Schedules (Schedules X, Y and Z of the 2026 Personal Income Tax Booklet), https://www.ftb.ca.gov/forms/2026/2026-540-tax-rate-schedules.pdf, read in a browser on 2026-12-13 (FTB refuses automated access): all 27 floors and the nine rates match. Married people filing separately use Schedule X, as single filers. The schedules print a whole-cent cumulative tax at each floor, rounded step by step; the model taxes each bracket exactly, so it can differ by a cent (head of household at $626,864: $53,563.48 against the printed $53,563.49). The 1 % above $1 million is caBehavioralHealth, not part of these schedules. Before 2026-12-13 these floors were derived from the 2025 floors in EDD’s 2026 Method B tables × 1.034; the derivation gave the same numbers.',
    'statute',
  ),
  caStandardDeduction: r<ByFiling<number>>(
    { single: $(5900), joint: $(11800), head: $(11800) },
    'cents per year',
    2026,
    'Derived, not read: EDD Method B Table 3 (https://edd.ca.gov/siteassets/files/pdf_pub_ctr/26methb.pdf) gives $5,706 single and $11,412 married or head of household (the 2025 amounts); × 1.034 (FTB’s announced 2026 inflation factor, seen in search results; DIR’s California CPI June 2025 → June 2026 is +3.38 %) = $5,900 and $11,800. On 2026-12-13 FTB’s deductions page still showed the 2025 amounts and the 2026 Form 540 was not found.',
    'verify',
  ),
  caExemptionCredit: r<ByFiling<number>>(
    { single: $(158), joint: $(316), head: $(158) },
    'cents of tax credit per year (personal exemption credit; dependants not modelled)',
    2026,
    'FTB’s 2026 personal exemption credit of $158 ($316 joint), up from $153/$306, seen in search results only (FTB refused automated access); consistent with $153 × 1.034. The phase-out above high federal AGI is not modelled, so the credit is overstated by at most $158 ($316 joint) for very high incomes.',
    'verify',
  ),
  caBehavioralHealth: r(
    { threshold: $(1000000), rate: 0.01 },
    'additional tax on California taxable income above the threshold, any filing status',
    2026,
    'The 1 % tax on taxable income above $1 million (named the behavioral health services tax, formerly the mental health services tax, in search results): EDD’s 2026 Method B tax rate tables add a step at $1,000,000 of taxable income for every filing status (withholding rate 13.53 % → 14.63 %, i.e. 1 % × 110 %), https://edd.ca.gov/siteassets/files/pdf_pub_ctr/26methb.pdf, checked 2026-12-12. The statute itself was not read (leginfo refused automated access).',
    'statute',
  ),
  caSdi: r(
    0.013,
    'employee contribution on all wages (State Disability Insurance including Paid Family Leave)',
    2026,
    'EDD Contribution Rates, Withholding Schedules, and Meals and Lodging Values, https://edd.ca.gov/en/payroll_taxes/rates_and_withholding/, checked 2026-12-12: "The SDI withholding rate for 2026 is 1.3 percent", and SB 951 removed the taxable wage limit and maximum withholding from 1 January 2024.',
    'statute',
  ),
  ilIncomeTax: r(
    { rate: 0.0495, exemption: $(2925), limit: { single: $(250000), joint: $(500000), head: $(250000) } },
    'flat rate on Illinois base income less $exemption per person (two on a joint return), none above the federal AGI limit',
    2026,
    'Illinois Department of Revenue, 2026 IL-700-T withholding tables, https://tax.illinois.gov/forms/withholding/currentyear/il-700-t-withholding-guide-tables.html: "Effective January 1, 2026, Tax Rate 4.95%", exemption allowance $2,925; IDOR Q&A, https://tax.illinois.gov/questionsandanswers/answer.851.html: $2,925 per exemption for 2026, none if federal AGI exceeds $500,000 (joint) or $250,000 (all other returns); 2025 IL-1040 instructions Step 4: a joint return claims the exemption for both spouses ($5,700 at the 2025 amount). All checked 2026-12-12. Dependants and the $1,000 age-65/blind additions are not modelled; no Illinois employee payroll programme is modelled (none was looked for).',
    'statute',
  ),
  selfEmployment: r(
    0.153,
    'self-employment tax on 92.35% of net side earnings above $400 a year',
    2026,
    'IRC §1401 (12.4% Social Security + 2.9% Medicare) and §1402(a)(12); the wage-base interaction and the half-SE deduction are not modelled.',
    'statute',
  ),
  payFrequency: r(
    { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 },
    'pay periods per year',
    2026,
    'Calendar definition.',
    'statute',
  ),
  payLag: r(
    5,
    'days from the end of a pay period to payday',
    2026,
    'Typical arrears payroll (Friday after a Sunday close).',
    'estimate',
  ),
  salaryDays: r(
    260,
    'paid workdays per year for salaried daily rate (five-day week)',
    2026,
    '52 weeks × 5 days; a schedule of d days a week spreads the same salary over 52 × d days.',
    'estimate',
  ),
  holidays: r(
    ['new-year', 'memorial', 'independence', 'labor', 'thanksgiving', 'christmas'],
    'observed employer holidays',
    2026,
    'The six most commonly observed private-employer holidays; paid for salaried staff, unpaid for hourly staff (assumption).',
    'estimate',
  ),
  depositCapMonths: r<Record<State, number | null>>(
    { WA: null, TX: null, NY: 1, CA: 1, IL: null },
    'months of rent; none where the state sets no cap',
    2026,
    'NY: GOL §7-108(1-a)(a), "No deposit or advance shall exceed the amount of one month’s rent", https://www.nysenate.gov/legislation/laws/GOB/7-108. WA statewide: RCW 59.18.260 sets no maximum, https://app.leg.wa.gov/RCW/default.aspx?cite=59.18.260; EHB 1217 (2025) capped deposit plus move-in fees at one month only for manufactured/mobile-home tenancies (House bill report as passed). Seattle, the only WA city modelled, caps security deposit plus move-in fees at one month’s rent and move-in fees at 10 % (SMC 7.24; seattle.gov SDCI "Move-In Charges" and Renting in Seattle pages); not applied because this table is keyed by state, so Seattle deposits above one month and the no-credit extra deposit in the life model are not legal there. All checked 2026-12-12. TX: no cap found, but Property Code ch. 92 was not read on the official site. CA: since 1 July 2024 no more than one month’s rent, furnished or not, every other deposit or charge counting toward it; small landlords (individuals or LLCs of individuals renting at most two properties with at most four units) may take two months, not modelled — California Tenants guide, 2026 edition (Department of Real Estate), https://www.dre.ca.gov/Publications/ResourceGuidebook/2026_Landlord_Tenant_Guide.pdf, checked 2026-12-12. IL: "there is no legal limit on the amount your landlord can require" — Illinois Attorney General, Landlord and Tenant Rights and Laws (rev. 12/26), https://illinoisattorneygeneral.gov/Page-Attachments/LandlordAndTenantRightsLaws.pdf, checked 2026-12-12; Chicago’s RLTO (MCC 5-12-080) was not read (chicago.gov and the code library refused automated access).',
    'verify',
  ),
  depositReturnDays: r<Record<State, number>>(
    { WA: 30, TX: 30, NY: 14, CA: 21, IL: 45 },
    'days after move-out',
    2026,
    'WA: RCW 59.18.280(1), "Within 30 days after the termination of the rental agreement and vacation of the premises", https://app.leg.wa.gov/RCW/default.aspx?cite=59.18.280. NY: GOL §7-108(1-a)(e), within 14 days or the landlord forfeits the right to keep any of it, https://www.nysenate.gov/legislation/laws/GOB/7-108. Both checked 2026-12-12. TX: Property Code §92.103(a), on or before the 30th day after surrender, read only on a secondary reproduction (https://texas.public.law/statutes/tex._prop._code_section_92.103); the official statutes site did not load. CA: "your landlord has 21 days from the date that you moved out", California Tenants guide 2026 (DRE), checked 2026-12-12. IL: the Security Deposit Return Act requires return within 45 days of moving out for buildings of five or more units (Illinois Attorney General guide, rev. 12/26, checked 2026-12-12); Chicago’s RLTO 5-12-080(d) also says 45 days, seen in search results only.',
    'verify',
  ),
  depositWear: r(
    0.08,
    'maximum share of a deposit withheld for wear and cleaning (seeded uniform 0..max)',
    2026,
    'Authored.',
    'estimate',
  ),
  applicationFee: r<Record<State, number>>(
    { WA: $(50), TX: $(55), NY: $(20), CA: $(55), IL: $(50) },
    'cents per application',
    2026,
    'NY: Real Property Law §238-a(1), no application fee except background and credit checks, capped at the actual cost or $20, whichever is less, https://www.nysenate.gov/legislation/laws/RPP/238-A, checked 2026-12-12. WA: RCW 59.18.257 limits screening charges to actual or customary cost with no dollar cap, https://app.leg.wa.gov/RCW/default.aspx?cite=59.18.257 (checked 2026-12-12); in Seattle move-in fees, screening included, may not exceed 10 % of the first month’s rent unless actual screening costs more. CA: a screening fee may not exceed the landlord’s actual costs, is adjusted yearly with the CPI and "As of December 2023 ... could not exceed $62.02" (California Tenants guide 2026, DRE, checked 2026-12-12). IL: application or background-check fees above $50 are prohibited "junk fees" unless the third-party check costs more (Landlord and Tenant Act §35(c), per the Illinois Attorney General guide rev. 12/26, checked 2026-12-12). The WA $50, TX $55, CA $55 and IL $50 are authored typical fees within those limits; Texas law not checked.',
    'estimate',
  ),
  noCreditDeposit: r(
    0.5,
    'extra months of deposit where uncapped, for renters with no US credit history',
    2026,
    'Authored; landlords commonly ask for more security from applicants without a US credit file.',
    'estimate',
  ),
  guarantorFee: r(
    0.8,
    'months of rent paid once to an institutional guarantor where deposits are capped (NY) and the renter has no US credit history',
    2026,
    'Authored from typical guarantor-company pricing (70–110% of a month).',
    'estimate',
  ),
  leaseBreakMonths: r(
    1,
    'months of rent charged to break a lease early',
    2026,
    'Authored; varies by lease.',
    'estimate',
  ),
  utilities: r<ByCity<number>>(
    { seattle: $(130), dallas: $(155), nyc: $(140), sf: $(125), chicago: $(160) },
    'cents per month for a 55 m² unit (electricity, gas, water, sewer, trash); scales with floor area^0.6',
    2026,
    'Authored estimate (San Francisco: mild climate, high power prices; Chicago: gas heating in long winters).',
    'estimate',
  ),
  utilitySeason: r<ByCity<number[]>>(
    {
      seattle: [1.3, 1.25, 1.1, 1, 0.9, 0.85, 0.85, 0.85, 0.9, 1, 1.15, 1.3],
      dallas: [1.1, 1.05, 0.95, 0.9, 1.05, 1.35, 1.55, 1.55, 1.3, 1, 0.95, 1.1],
      nyc: [1.3, 1.3, 1.15, 1, 0.9, 1.05, 1.25, 1.25, 1.05, 0.95, 1.1, 1.3],
      sf: [1.2, 1.15, 1.1, 1, 0.95, 0.9, 0.85, 0.85, 0.85, 0.95, 1.05, 1.2],
      chicago: [1.5, 1.4, 1.2, 1, 0.9, 1.05, 1.25, 1.2, 1, 0.95, 1.15, 1.4],
    },
    'multiplier by month of use, January first',
    2026,
    'Authored heating and cooling profile.',
    'estimate',
  ),
  utilityHookup: r($(50), 'cents once at move-in', 2026, 'Authored.', 'estimate'),
  internet: r($(65), 'cents per month per household', 2026, 'Authored.', 'estimate'),
  phone: r($(45), 'cents per month per adult', 2026, 'Authored.', 'estimate'),
  rentersInsurance: r($(15), 'cents per month', 2026, 'Authored.', 'estimate'),
  healthPlan: r(
    { employer: 0, student: $(260), parent: 0, marketplace: $(460) },
    'cents per month paid outside payroll',
    2026,
    'Authored: a university student plan, an unsubsidised marketplace silver plan for one adult; employer plans are a pre-tax payroll deduction set by the opportunity.',
    'estimate',
  ),
  groceries: r(
    { adult: $(360), child: $(260) },
    'cents per person per month of food at home',
    2025,
    'Approximately the USDA moderate-cost food plan (Cost of Food at Home, 2025).',
    'estimate',
  ),
  foodIndex: r<ByCity<number>>(
    { seattle: 1.12, dallas: 0.97, nyc: 1.2, sf: 1.25, chicago: 1.02 },
    'regional price multiplier',
    2026,
    'Authored.',
    'estimate',
  ),
  lunchOut: r<ByCity<number>>(
    { seattle: $(16), dallas: $(14), nyc: $(18), sf: $(19), chicago: $(15) },
    'cents per bought lunch',
    2026,
    'Authored.',
    'estimate',
  ),
  mealOut: r<ByCity<number>>(
    { seattle: $(32), dallas: $(28), nyc: $(38), sf: $(42), chicago: $(32) },
    'cents per person per restaurant meal incl. tip',
    2026,
    'Authored.',
    'estimate',
  ),
  gym: r<ByCity<number>>(
    { seattle: $(50), dallas: $(35), nyc: $(70), sf: $(80), chicago: $(55) },
    'cents per month',
    2026,
    'Authored.',
    'estimate',
  ),
  daycare: r<ByCity<number>>(
    { seattle: $(2300), dallas: $(1250), nyc: $(2600), sf: $(2900), chicago: $(2100) },
    'cents per month per child under 5 (full-time centre care)',
    2026,
    'Authored from the range of published state cost-of-care surveys.',
    'estimate',
  ),
  dayCamp: r<ByCity<number>>(
    { seattle: $(400), dallas: $(280), nyc: $(450), sf: $(500), chicago: $(350) },
    'cents per week per school-age child in June–August',
    2026,
    'Authored.',
    'estimate',
  ),
  afterSchool: r<ByCity<number>>(
    { seattle: $(650), dallas: $(450), nyc: $(700), sf: $(750), chicago: $(550) },
    'cents per month per school-age child outside June–August',
    2026,
    'Authored.',
    'estimate',
  ),
  carInsurance: r<ByCity<number>>(
    { seattle: $(160), dallas: $(190), nyc: $(280), sf: $(210), chicago: $(220) },
    'cents per month',
    2026,
    'Authored.',
    'estimate',
  ),
  homeParking: r<ByCity<number>>(
    { seattle: $(200), dallas: $(75), nyc: $(500), sf: $(350), chicago: $(200) },
    'cents per month where the home has no parking',
    2026,
    'Authored.',
    'estimate',
  ),
  carRental: r(
    $(1200),
    'cents per month to rent a car when the persona owns none',
    2026,
    'Authored.',
    'estimate',
  ),
  carPerMeter: r(
    22 / 1609.344,
    'cents per metre driven (fuel, tyres, maintenance)',
    2026,
    'Authored at about $0.22 per mile of variable cost.',
    'estimate',
  ),
  rideHail: r<ByCity<{ base: number; km: number; minute: number; minimum: number; surcharge: number }>>(
    {
      seattle: { base: $(3), km: $(1.3), minute: $(0.45), minimum: $(10), surcharge: 0 },
      dallas: { base: $(2.5), km: $(1), minute: $(0.3), minimum: $(8), surcharge: 0 },
      nyc: { base: $(3.5), km: $(1.75), minute: $(0.6), minimum: $(12), surcharge: $(2.75) + $(1.5) },
      sf: {
        base: $(3.5 * 1.0325),
        km: $(1.6 * 1.0325),
        minute: $(0.55 * 1.0325),
        minimum: $(11 * 1.0325),
        surcharge: 0,
      },
      chicago: { base: $(2.5), km: $(1.15), minute: $(0.4), minimum: $(9), surcharge: $(1.13) + $(1.5) },
    },
    'cents: base, per km, per minute, minimum fare, fixed surcharge per trip',
    2026,
    'Authored tariff. San Francisco’s rates include its Traffic Congestion Mitigation Tax of 3.25 % of the fare for non-shared rides originating in the city (effective 2020-01-01, https://sftreasurer.org/business/taxes-fees/traffic-congestion-mitigation-tax-tcm, checked 2026-12-12; search results say a 2024 trial-court ruling against it is under appeal, not confirmed). Chicago’s surcharge is the Ground Transportation Tax of $1.13 per single ride plus $1.50 in the Congestion Zone from 6 a.m. to 10 p.m. (rates from 2026-01-06, seen only in search results; chicago.gov refused automated access); the $5 airport and venue surcharge is not modelled. The NYC surcharge is the state congestion surcharge of $2.75 per non-pool for-hire trip that begins, ends or passes through Manhattan south of 96th St, https://www.tax.ny.gov/bus/cs/csidx.htm (updated 2025-12-30), plus the $1.50 Congestion Relief Zone charge per app-based for-hire trip to, from, within or through Manhattan south of and including 60th St, https://portal.311.nyc.gov/article/?kanumber=KA-03612; both checked 2026-12-12. The model adds both to every NYC trip, which overstates trips outside those zones.',
    'estimate',
  ),
  rideWait: r(
    { min: 3, max: 9, storm: 1.6 },
    'minutes of pickup wait, storm multiplier',
    2026,
    'Authored.',
    'estimate',
  ),
  rideSurge: r(
    { rain: 1.15, storm: 1.5, snow: 1.4 },
    'price multiplier in bad weather',
    2026,
    'Authored.',
    'estimate',
  ),
  transferWindow: r(
    120,
    'minutes after the first boarding in which further boardings are free',
    2026,
    'One rule for five systems, checked 2026-12-12. San Francisco: a Muni single fare "is good for 120 minutes of travel", transfers included, https://www.sfmta.com/fares/single-ride-adult-ages-19-64 (BART’s distance fares are not modelled). Chicago: CTA transfers are free for "up to 2 additional rides within 2 hrs", https://www.transitchicago.com/fares/ (fares effective 2023-02-20). Seattle: ORCA and Tap to Pay give a two-hour transfer window, https://kingcounty.gov/en/dept/metro/fares-and-payment/ways-to-pay/tap-to-pay. NYC: OMNY transfers are valid within two hours of the first tap, https://omny.info/faq/fare-cap; MTA pages seen only in search results (mta.info refused automated access) describe one free transfer per fare, not unlimited boardings. Dallas: the local fare is a $3 3-Hour Pass since 2025-03-01, https://dartdaily.dart.org/home/agency-implements-new-fares-in-2025, so 120 minutes is too short for Dallas.',
    'estimate',
  ),
  fareCap: r<ByCity<{ rides: number; days: number } | null>>(
    { seattle: null, dallas: { rides: 2, days: 1 }, nyc: { rides: 12, days: 7 }, sf: null, chicago: null },
    'paid rides after which further rides are free within the window',
    2026,
    'Checked 2026-12-12. San Francisco: SFMTA’s proposed changes for FY 2026-27/2027-28 list daily fare capping ("unlimited daily rides after paying for the first two rides") as "targeted for Summer 2027", so none in 2026, https://www.sfmta.com/project-updates/proposed-changes-fares-fees-and-fines-fy-2026-27-and-fy-2027-28. Chicago: CTA’s fare page lists a $5 1-Day pass to buy but no fare cap, https://www.transitchicago.com/fares/; absence not confirmed. NYC: OMNY caps fares at $35 in a 7-day period, https://omny.info/faq/fare-cap; at the $3.00 fare that is 11⅔ rides, modelled as 12 paid rides (a capped week costs $1 too much), and the model’s window slides, whereas "your first tap starts a new seven-day cap" (https://omny.info/fares). Dallas: DART caps registered contactless fares at one Local Day Pass a day (release of 2021-09-21, https://www.dart.org/about/news-and-events/newsreleases/newsrelease-detail/contactless-payment-makes-riding-dart-even-easier-1605); the Day Pass is $6 and the 3-Hour Pass $3 since 2025-03-01, so 2 paid rides; capping was not reconfirmed on a 2026 page. Seattle: King County Metro’s fare pages mention no cap (the $6 Regional Day Pass must be bought); absence not confirmed.',
    'verify',
  ),
  bike: r(
    { purchase: $(400), theft: $(450) },
    'cents for a used bike and lock; replacement after theft',
    2026,
    'Authored.',
    'estimate',
  ),
  incidentals: r(
    { chance: 0.055, min: $(14), max: $(69) },
    'daily probability and uniform amount range of small unplanned costs',
    2026,
    'Authored; matches the original engine.',
    'estimate',
  ),
  disruption: r(
    { repair: $(650), medical: $(1200), carRepair: $(900), move: $(600) },
    'default cents when a disruption or move gives no amount',
    2026,
    'Authored.',
    'estimate',
  ),
} as const

export interface AssumptionRow {
  key: string
  value: string
  unit: string
  year: number
  basis: string
  confidence: Confidence
}
/** Flat view of RATES for the interface's "modelled assumptions, not tax advice" table. */
export function assumptions(): AssumptionRow[] {
  // values as a person reads them: "none" for no value, "WA none · NY 1" for a record, lists in brackets
  const show = (v: unknown): string =>
    v === null || v === undefined
      ? 'none'
      : typeof v !== 'object'
        ? String(v)
        : Array.isArray(v)
          ? '[' + v.map(show).join(', ') + ']'
          : Object.entries(v)
              .map(([k, x]) => k + ' ' + show(x))
              .join(' · ')
  return Object.entries(RATES).map(([key, rate]) => ({
    key,
    value: show(rate.value),
    unit: rate.unit,
    year: rate.year,
    basis: rate.basis,
    confidence: rate.confidence,
  }))
}

/** Tax on `taxable` cents under a marginal schedule, rounded to the cent; non-decreasing in `taxable`. */
export function progressive(taxable: number, schedule: readonly Bracket[]) {
  let tax = 0
  for (let i = 0; i < schedule.length && taxable > schedule[i][0]; i++) {
    const top = i + 1 < schedule.length ? schedule[i + 1][0] : Infinity
    tax += (Math.min(taxable, top) - schedule[i][0]) * schedule[i][1]
  }
  return Math.round(tax)
}

export interface TaxProfile {
  /** Resident for US federal tax purposes (citizen, green card or substantial presence). */
  resident: boolean
  filing: Filing
  /** IRC §3121(b)(19) student exemption; only meaningful for nonresidents. */
  ficaExempt: boolean
  treaty: 'india' | null
  state: State
  /** Resident of New York City (city income tax). */
  nyc: boolean
}
export interface Taxes {
  federal: number
  socialSecurity: number
  medicare: number
  state: number
  local: number
  /** State payroll programmes: WA Cares, WA PFML, NY PFL, NY SDI, CA SDI. */
  payroll: number
  total: number
}
export interface Pretax {
  /** Section 125 health premium: excluded from income-tax and FICA wages. */
  health: number
  /** Elective 401(k) deferral: excluded from income-tax wages only. */
  retirement: number
}
const none: Pretax = { health: 0, retirement: 0 }

/** Nonresident aliens cannot file as head of household or jointly; a married one files separately. */
function federalFiling(p: TaxProfile): Federal {
  return p.resident ? p.filing : p.filing === 'joint' ? 'separate' : 'single'
}
/** New York follows the federal return: separate federal returns mean separate NY returns (Tax Law §651(b)),
 * taxed on the schedule and deduction of unmarried filers (§601(c)). */
function stateFiling(p: TaxProfile): Filing {
  return federalFiling(p) === 'separate' ? 'single' : p.filing
}
function federalDeduction(p: TaxProfile) {
  return p.resident || p.treaty === 'india'
    ? RATES.standardDeduction.value[federalFiling(p)]
    : RATES.nonresidentDeduction.value
}
/** Federal income tax on annual wages. */
export function federalTax(wages: number, p: TaxProfile, pre: Pretax = none) {
  const taxable = wages - pre.health - pre.retirement - federalDeduction(p)
  return progressive(taxable, RATES.federalBrackets.value[federalFiling(p)])
}
/** New York State tax with the §601(d) benefit recapture (see RATES.nyRecapture); `agi` is NY AGI in cents. */
function nyStateTax(taxable: number, agi: number, schedule: readonly Bracket[]) {
  if (taxable <= 0) return 0
  const { from, span, flat } = RATES.nyRecapture.value
  if (agi > flat) return Math.round(taxable * schedule[schedule.length - 1][1])
  const tax = progressive(taxable, schedule)
  if (agi <= from) return tax
  const phase = (excess: number) => Math.round((Math.min(excess, span) / span) * 10000) / 10000
  let first = 0,
    k = 0
  while (first + 1 < schedule.length && schedule[first + 1][0] <= from) first++
  while (k + 1 < schedule.length && schedule[k + 1][0] < taxable) k++
  if (k <= first) return Math.round(tax + (taxable * schedule[first][1] - tax) * phase(agi - from))
  const benefit = (j: number) => schedule[j][0] * schedule[j][1] - progressive(schedule[j][0], schedule)
  return Math.round(tax + benefit(k - 1) + (benefit(k) - benefit(k - 1)) * phase(agi - schedule[k][0]))
}
/** California tax on `taxable` cents: schedule plus the 1 % above $1M, less the personal exemption credit. */
function caTax(taxable: number, filing: Filing) {
  if (taxable <= 0) return 0
  const extra = RATES.caBehavioralHealth.value
  const tax =
    progressive(taxable, RATES.caBrackets.value[filing]) + Math.max(0, taxable - extra.threshold) * extra.rate
  return Math.max(0, Math.round(tax - RATES.caExemptionCredit.value[filing]))
}
/** Illinois flat tax on base income `agi`, with one exemption per person unless federal AGI is above the limit. */
function ilTax(agi: number, filing: Filing) {
  const il = RATES.ilIncomeTax.value
  const exemptions = agi > il.limit[filing] ? 0 : (filing === 'joint' ? 2 : 1) * il.exemption
  return Math.round(Math.max(0, agi - exemptions) * il.rate)
}
function stateTaxes(wages: number, p: TaxProfile, pre: Pretax) {
  if (!RATES.stateIncomeTax.value[p.state]) return { state: 0, local: 0 }
  const filing = stateFiling(p),
    agi = wages - pre.health - pre.retirement
  if (p.state === 'CA')
    return { state: caTax(agi - RATES.caStandardDeduction.value[filing], filing), local: 0 }
  if (p.state === 'IL') return { state: ilTax(agi, filing), local: 0 }
  const taxable = agi - RATES.nyStandardDeduction.value[filing]
  return {
    state: nyStateTax(taxable, agi, RATES.nyBrackets.value[filing]),
    local: p.nyc ? progressive(taxable, RATES.nycBrackets.value[filing]) : 0,
  }
}
function ficaWages(wages: number, p: TaxProfile, pre: Pretax) {
  return p.ficaExempt && !p.resident ? 0 : Math.max(0, wages - pre.health)
}
/** Annual liability on `wages` cents earned in the tax year. Every component is non-decreasing in `wages`. */
export function annualTax(wages: number, p: TaxProfile, pre: Pretax = none): Taxes {
  const fica = ficaWages(wages, p, pre)
  const socialSecurity = Math.round(
    Math.min(fica, RATES.socialSecurityWageBase.value) * RATES.socialSecurityRate.value,
  )
  const medicare = Math.round(
    fica * RATES.medicareRate.value +
      Math.max(0, fica - RATES.additionalMedicareLiability.value[federalFiling(p)]) *
        RATES.additionalMedicareRate.value,
  )
  const { state, local } = stateTaxes(wages, p, pre)
  const payroll = statePayroll(wages, 52, p, 0)
  const federal = federalTax(wages, p, pre)
  return {
    federal,
    socialSecurity,
    medicare,
    state,
    local,
    payroll,
    total: federal + socialSecurity + medicare + state + local + payroll,
  }
}
function statePayroll(gross: number, weeks: number, p: TaxProfile, ytd: number) {
  if (!(gross > 0)) return 0
  if (p.state === 'WA') {
    const base = RATES.socialSecurityWageBase.value
    const capped = Math.max(0, Math.min(gross, base - ytd))
    return Math.round(gross * RATES.waCares.value) + Math.round(capped * RATES.waPfml.value)
  }
  if (p.state === 'NY') {
    const pfl = RATES.nyPfl.value,
      sdi = RATES.nySdi.value
    const paid = Math.min(ytd * pfl.rate, pfl.cap)
    return (
      Math.round(Math.min(gross * pfl.rate, Math.max(0, pfl.cap - paid))) +
      Math.round(Math.min(gross * sdi.rate, sdi.weekly * weeks))
    )
  }
  if (p.state === 'CA') return Math.round(gross * RATES.caSdi.value)
  return 0
}

/** Withholding on one paycheck of `gross` cents. `perYear` pay periods; `ytd` FICA-wage and gross totals
 * before this paycheck; `pre` are this paycheck's pre-tax deductions. Income taxes are annualised. */
export function withhold(
  gross: number,
  perYear: number,
  ytd: { gross: number; fica: number },
  p: TaxProfile,
  pre: Pretax = none,
): Taxes {
  const yearly = (x: number) => x * perYear
  const annual = { health: yearly(pre.health), retirement: yearly(pre.retirement) }
  const federal = Math.round(federalTax(yearly(gross), p, annual) / perYear)
  const st = stateTaxes(yearly(gross), p, annual)
  const state = Math.round(st.state / perYear),
    local = Math.round(st.local / perYear)
  const fica = ficaWages(gross, p, pre)
  const base = RATES.socialSecurityWageBase.value,
    threshold = RATES.additionalMedicareThreshold.value
  const socialSecurity = Math.round(
    Math.max(0, Math.min(fica, base - ytd.fica)) * RATES.socialSecurityRate.value,
  )
  const medicare = Math.round(
    fica * RATES.medicareRate.value +
      (Math.max(0, ytd.fica + fica - threshold) - Math.max(0, ytd.fica - threshold)) *
        RATES.additionalMedicareRate.value,
  )
  const payroll = statePayroll(gross, 52 / perYear, p, ytd.gross)
  return {
    federal,
    socialSecurity,
    medicare,
    state,
    local,
    payroll,
    total: federal + socialSecurity + medicare + state + local + payroll,
  }
}

export type Category =
  | 'wages'
  | 'stipend'
  | 'side'
  | 'loan'
  | 'deposit-return'
  | 'federal'
  | 'fica'
  | 'state-tax'
  | 'local-tax'
  | 'payroll'
  | 'benefits'
  | 'rent'
  | 'deposit'
  | 'move'
  | 'fees'
  | 'utilities'
  | 'internet'
  | 'phone'
  | 'insurance'
  | 'health'
  | 'groceries'
  | 'dining'
  | 'fun'
  | 'fitness'
  | 'transport'
  | 'car'
  | 'bike'
  | 'childcare'
  | 'obligations'
  | 'incidentals'
  | 'repairs'
  | 'medical'
export const inflows: Category[] = ['wages', 'stipend', 'side', 'loan', 'deposit-return']
export interface Entry {
  day: number
  cat: Category
  /** Signed integer cents: positive in, negative out. */
  amount: number
  memo: string
}
export interface Ledger {
  opening: number
  closing: number
  entries: Entry[]
  totals: Partial<Record<Category, number>>
  inflow: number
  outflow: number
  /** Security deposits held by landlords at the end of the horizon (an asset, not cash). */
  deposits: number
}
/** Append-only integer-cent cash book. */
export class Book {
  entries: Entry[] = []
  balance: number
  deposits = 0
  constructor(readonly opening: number) {
    if (!Number.isSafeInteger(opening)) throw Error('Ledger amounts must be integer cents: opening balance')
    this.balance = opening
  }
  post(day: number, cat: Category, amount: number, memo: string) {
    if (amount === 0) return
    if (!Number.isSafeInteger(amount)) throw Error('Ledger amounts must be integer cents: ' + memo)
    this.entries.push({ day, cat, amount, memo })
    this.balance += amount
  }
  close(): Ledger {
    const totals: Partial<Record<Category, number>> = {}
    let inflow = 0,
      outflow = 0
    for (const e of this.entries) {
      totals[e.cat] = (totals[e.cat] ?? 0) + e.amount
      if (e.amount > 0) inflow += e.amount
      else outflow -= e.amount
    }
    return {
      opening: this.opening,
      closing: this.balance,
      entries: this.entries,
      totals,
      inflow,
      outflow,
      deposits: this.deposits,
    }
  }
}
/** Problems found when replaying a ledger against per-day closing balances; empty when it reconciles. */
export function reconcile(ledger: Ledger, days: { balance: number }[]) {
  const problems: string[] = []
  let balance = ledger.opening,
    k = 0
  for (let d = 0; d < days.length; d++) {
    for (; k < ledger.entries.length && ledger.entries[k].day === d; k++) {
      if (!Number.isSafeInteger(ledger.entries[k].amount)) problems.push('non-integer entry ' + k)
      balance += ledger.entries[k].amount
    }
    if (balance !== days[d].balance) problems.push(`day ${d}: ledger ${balance} ≠ day ${days[d].balance}`)
  }
  if (k !== ledger.entries.length) problems.push('entries outside the horizon or out of order')
  if (balance !== ledger.closing) problems.push('closing balance mismatch')
  const sum = Object.values(ledger.totals).reduce((a, b) => a + (b ?? 0), 0)
  if (ledger.opening + sum !== ledger.closing)
    problems.push('category totals do not sum to the closing balance')
  if (ledger.inflow - ledger.outflow !== ledger.closing - ledger.opening)
    problems.push('inflow − outflow mismatch')
  return problems
}
