import { offers, type City, type Offer, type XY } from './offers'
import type { Filing } from './finance'
import type { Means } from './route'

/** An open persona model: the presets are examples, any combination of fields is valid. */
export interface Persona {
  id: string
  label: string
  summary: string
  household: {
    adults: number
    /** Ages of dependent children living with the persona. */
    children: number[]
    /** Annual wages of a co-filing partner, cents (joint filing only). */
    partnerIncome: number
  }
  status: {
    visa: 'citizen' | 'permanent' | 'F-1' | 'J-1' | 'H-1B' | 'other'
    /** Resident for US federal tax purposes. */
    resident: boolean
    filing: Filing
    /** IRC §3121(b)(19) student FICA exemption (nonresident F-1/J-1/M-1/Q students). */
    ficaExempt: boolean
    treaty: 'india' | null
    /** Work authorisation the job relies on, if any (F-1: CPT or OPT). */
    authorisation: 'CPT' | 'OPT' | null
  }
  credit: { history: 'none' | 'thin' | 'fair' | 'good'; score: number | null }
  /** Cash at arrival, cents. */
  savings: number
  obligations: Obligation[]
  owns: { car: boolean; bike: boolean }
  health: 'employer' | 'student' | 'parent' | 'marketplace'
  /** Wages earned earlier in the same tax year, cents (for the year-end liability estimate). */
  priorIncome: number
  habits: Habits
}
export interface Obligation {
  kind: 'remittance' | 'loan' | 'support' | 'tuition' | 'subscription' | 'other'
  label: string
  /** Cents per occurrence. */
  amount: number
  every: 'week' | 'month'
  /** Day of month (monthly) or weekday 0 = Monday (weekly). */
  on: number
}
export interface Habits {
  /** Sleep need in minutes. */
  sleep: number
  /** Wake time on free days, minutes from midnight. */
  wake: number
  /** Exercise sessions and social evenings per week; groceries every N days. */
  exercise: number
  social: number
  groceryEvery: number
  /** Share of workday lunches bought rather than brought. */
  lunchOut: number
}

export interface Opportunity {
  id: string
  city: City
  title: string
  employer: string
  /** Office location, lon/lat. */
  office: XY
  /** Hourly rate or annual salary, cents. */
  pay: { kind: 'hourly'; rate: number } | { kind: 'salary'; annual: number }
  hoursPerWeek: number
  daysPerWeek: number
  /** Shift start, minutes from midnight. */
  shift: number
  /** First workday, ISO date. */
  start: string
  /** Length in days, null when open-ended. */
  duration: number | null
  /** One-off relocation stipend paid with the first paycheck, cents. */
  stipend: number
  remoteDays: number
  frequency: 'weekly' | 'biweekly' | 'semimonthly' | 'monthly'
  benefits: {
    /** Employee share of the health premium, cents per month, pre-tax (Section 125). */
    health: number
    /** Employee 401(k) deferral as a share of gross, pre-tax. */
    retirement: number
    /** Employer transit subsidy, cents per month, applied to fares. */
    transit: number
  }
  /** Household setup on arrival (furniture, kitchen, bedding), cents; depends on the move, not the home. */
  setup: number
}

export interface Mobility {
  means: Means
  /** Departure for work, minutes from midnight. */
  depart: number
  /** Use ride-hail when the chosen means is unavailable or a walk exceeds 40 minutes. */
  rideHail: boolean
}
export interface Lifestyle {
  /** Overrides of the persona's habits. */
  exercise?: number
  social?: number
  groceryEvery?: number
  exerciseAt: 'gym' | 'park' | 'home'
  /** Index of the offer's evening venue for social evenings. */
  venue: number
  /** Multipliers on spending categories (1 = as modelled). */
  budget: Partial<Record<'groceries' | 'dining' | 'fun' | 'fitness', number>>
}
export const defaultLifestyle: Lifestyle = { exerciseAt: 'gym', venue: 0, budget: {} }

const $ = (d: number) => Math.round(d * 100)
const habits = (h: Partial<Habits> = {}): Habits => ({
  sleep: 480,
  wake: 480,
  exercise: 2,
  social: 2,
  groceryEvery: 7,
  lunchOut: 0.4,
  ...h,
})
export const personas: Record<'student' | 'international' | 'graduate' | 'professional' | 'family', Persona> =
  {
    student: {
      id: 'student',
      label: 'Student intern',
      summary: 'US undergraduate on a summer internship, little savings, no car.',
      household: { adults: 1, children: [], partnerIncome: 0 },
      status: {
        visa: 'citizen',
        resident: true,
        filing: 'single',
        ficaExempt: false,
        treaty: null,
        authorisation: null,
      },
      credit: { history: 'thin', score: 660 },
      savings: $(1500),
      obligations: [
        { kind: 'subscription', label: 'Phone and streaming', amount: $(25), every: 'month', on: 5 },
      ],
      owns: { car: false, bike: false },
      health: 'parent',
      priorIncome: $(2400),
      habits: habits({ social: 3, wake: 540, lunchOut: 0.6 }),
    },
    international: {
      id: 'international',
      label: 'F-1 international student',
      summary:
        'Graduate student on F-1 status interning under CPT; nonresident for tax, no US credit history.',
      household: { adults: 1, children: [], partnerIncome: 0 },
      status: {
        visa: 'F-1',
        resident: false,
        filing: 'single',
        ficaExempt: true,
        treaty: null,
        authorisation: 'CPT',
      },
      credit: { history: 'none', score: null },
      savings: $(4000),
      obligations: [
        { kind: 'remittance', label: 'Support to family', amount: $(150), every: 'month', on: 15 },
      ],
      owns: { car: false, bike: false },
      health: 'student',
      priorIncome: 0,
      habits: habits({ social: 2, lunchOut: 0.3 }),
    },
    graduate: {
      id: 'graduate',
      label: 'New graduate',
      summary: 'First full-time job after college, student loans in repayment.',
      household: { adults: 1, children: [], partnerIncome: 0 },
      status: {
        visa: 'citizen',
        resident: true,
        filing: 'single',
        ficaExempt: false,
        treaty: null,
        authorisation: null,
      },
      credit: { history: 'thin', score: 690 },
      savings: $(3000),
      obligations: [{ kind: 'loan', label: 'Student loan', amount: $(350), every: 'month', on: 10 }],
      owns: { car: false, bike: true },
      health: 'employer',
      priorIncome: $(6000),
      habits: habits({ exercise: 3, social: 2 }),
    },
    professional: {
      id: 'professional',
      label: 'Mid-career professional',
      summary: 'Relocating for a senior role; supports parents abroad and keeps a car.',
      household: { adults: 1, children: [], partnerIncome: 0 },
      status: {
        visa: 'H-1B',
        resident: true,
        filing: 'single',
        ficaExempt: false,
        treaty: null,
        authorisation: null,
      },
      credit: { history: 'good', score: 760 },
      savings: $(25000),
      obligations: [
        { kind: 'remittance', label: 'Support to parents', amount: $(400), every: 'month', on: 1 },
        { kind: 'loan', label: 'Car loan', amount: $(380), every: 'month', on: 20 },
      ],
      owns: { car: true, bike: false },
      health: 'employer',
      priorIncome: $(52000),
      habits: habits({ exercise: 3, social: 1, lunchOut: 0.5 }),
    },
    family: {
      id: 'family',
      label: 'Family of four',
      summary: 'One earner relocating with a partner and two children, aged 3 and 7.',
      household: { adults: 2, children: [3, 7], partnerIncome: 0 },
      status: {
        visa: 'citizen',
        resident: true,
        filing: 'joint',
        ficaExempt: false,
        treaty: null,
        authorisation: null,
      },
      credit: { history: 'good', score: 740 },
      savings: $(18000),
      obligations: [{ kind: 'loan', label: 'Car loan', amount: $(420), every: 'month', on: 15 }],
      owns: { car: true, bike: true },
      health: 'employer',
      priorIncome: $(38000),
      habits: habits({ sleep: 450, wake: 420, exercise: 1, social: 1, groceryEvery: 7, lunchOut: 0.2 }),
    },
  }

/** The original summer internship of an offer as an Opportunity: 40 h a week, hourly, 90 days from Monday 1 June 2026. */
export function internship(o: Offer): Opportunity {
  return {
    id: o.id + '-intern',
    city: o.id,
    title: o.role + ' intern',
    employer: o.company,
    office: o.office,
    pay: { kind: 'hourly', rate: o.rate * 100 },
    hoursPerWeek: 40,
    daysPerWeek: 5,
    shift: 540,
    start: '2026-06-01',
    duration: 90,
    stipend: 0,
    remoteDays: 0,
    frequency: 'biweekly',
    benefits: { health: 0, retirement: 0, transit: 0 },
    setup: o.setup * 100,
  }
}
const salaried = (
  o: Offer,
  id: string,
  title: string,
  annual: number,
  extra: Partial<Opportunity> = {},
): Opportunity => ({
  ...internship(o),
  id,
  title,
  pay: { kind: 'salary', annual: $(annual) },
  duration: null,
  stipend: $(5000),
  remoteDays: 1,
  benefits: { health: $(160), retirement: 0.05, transit: 0 },
  setup: o.setup * 200,
  ...extra,
})
const [sea, dal, nyc] = offers
export const opportunities: Opportunity[] = [
  ...offers.map(internship),
  salaried(sea, 'seattle-engineer', 'Software engineer', 128000),
  salaried(dal, 'dallas-engineer', 'Senior robotics engineer', 152000, { remoteDays: 2 }),
  salaried(nyc, 'nyc-scientist', 'Applied scientist', 175000, {
    stipend: $(8000),
    benefits: { health: $(240), retirement: 0.06, transit: $(140) },
  }),
]
export const opportunity = (id: string) => opportunities.find((o) => o.id === id)
