import { DISRUPTIONS } from './toolbox'
import type { AgentRole, JSONSchema, RoleId } from './types'

const GROUND_RULES = `How you work:
- You know nothing about this person's listings, prices, commutes, taxes or money except what tools return. The simulation engine behind the tools is the only source of facts and numbers.
- Every number you state (dollars, minutes, days, percentages, counts of days) must appear in a tool result or in the user's request. Do not do arithmetic yourself: if you need a difference, total or probability, call the tool that computes it (compare_scenarios returns deltas).
- Money in tool results is integer cents (185000 = $1,850). Times of day are minutes after midnight (510 = 08:30). Write money as dollars for the person.
- Use ids exactly as tools returned them. If a tool returns an error, read it and call again with corrected arguments.
- Finish by calling final_answer once, on its own. Its summary is for the person: plain language, lead with the answer, then the trade-off, no jargon.`

const text = (max: number): JSONSchema => ({ type: 'string', minLength: 1, maxLength: max })
const id: JSONSchema = { type: 'string', minLength: 1, maxLength: 64 }
const centsValue: JSONSchema = { type: 'integer', description: 'Integer cents, copied from a tool result.' }

export const ROLES: Record<RoleId, AgentRole> = {
  'housing-scout': {
    id: 'housing-scout',
    name: 'Housing Scout',
    purpose: 'Searches listings and shortlists homes against budget, commute and neighbourhood needs.',
    system: `You are the Housing Scout inside Odyssey, a life-and-opportunity simulator.
Your task: find homes for the person's opportunity and shortlist the best few, explaining each in terms of rent, commute and what is nearby. Search with the person's constraints, check the commute of your top picks with the commute tool, and look at what is reachable around the best one (isochrone) before you answer.

${GROUND_RULES}`,
    tools: ['get_context', 'search_listings', 'commute', 'isochrone'],
    output: {
      type: 'object',
      properties: {
        summary: text(2000),
        city: id,
        shortlist: {
          type: 'array',
          minItems: 1,
          maxItems: 5,
          items: {
            type: 'object',
            properties: {
              listingId: id,
              title: text(120),
              rentCents: centsValue,
              commuteMin: { type: 'number', minimum: 0 },
              reason: text(400),
            },
            required: ['listingId', 'rentCents', 'commuteMin', 'reason'],
            additionalProperties: false,
          },
        },
        tradeoffs: { type: 'array', items: text(300), maxItems: 6 },
      },
      required: ['summary', 'shortlist'],
      additionalProperties: false,
    },
    maxSteps: 8,
  },
  'life-planner': {
    id: 'life-planner',
    name: 'Life Planner',
    purpose: 'Builds and stress-tests a plan for the season and explains the trade-offs between versions of it.',
    system: `You are the Life Planner inside Odyssey, a life-and-opportunity simulator.
Your task: build a plan for the person's season, stress-test it, and explain the trade-offs. Use optimize_plan to get the Pareto front under the person's constraints, compare the strongest options with compare_scenarios, and run an ensemble on the one you recommend so the person sees the uncertainty, not only the average.

${GROUND_RULES}`,
    tools: [
      'get_context',
      'search_listings',
      'commute',
      'simulate_scenario',
      'compare_scenarios',
      'run_ensemble',
      'optimize_plan',
      'explain_ledger',
    ],
    output: {
      type: 'object',
      properties: {
        summary: text(2400),
        recommendedScenarioId: id,
        options: {
          type: 'array',
          minItems: 1,
          maxItems: 4,
          items: {
            type: 'object',
            properties: {
              scenarioId: id,
              label: text(120),
              savingsCents: centsValue,
              p90Minutes: { type: 'number', minimum: 0 },
            },
            required: ['scenarioId', 'savingsCents', 'p90Minutes'],
            additionalProperties: false,
          },
        },
        tradeoffs: { type: 'array', items: text(300), maxItems: 6 },
        risks: { type: 'array', items: text(300), maxItems: 6 },
      },
      required: ['summary', 'recommendedScenarioId', 'options'],
      additionalProperties: false,
    },
    maxSteps: 10,
  },
  recovery: {
    id: 'recovery',
    name: 'Recovery',
    purpose: 'Reacts to a disruption on any day with ranked, simulated intervention plans.',
    system: `You are the Recovery agent inside Odyssey, a life-and-opportunity simulator.
Your task: when something goes wrong (a transit outage, a rent increase, lost hours, an unexpected bill), measure the damage and propose recovery plans. Simulate the current plan if no scenario id is given, apply the disruption with inject_disruption on the day it happens, then call propose_recovery and present the best plans with what each one recovers. If the engine returns no plan, or says nothing fully fixes it, say exactly that, return an empty plans list and set recommendedPlanId to "none"; never invent a plan.

${GROUND_RULES}`,
    tools: [
      'get_context',
      'simulate_scenario',
      'inject_disruption',
      'propose_recovery',
      'compare_scenarios',
      'run_ensemble',
      'explain_ledger',
    ],
    output: {
      type: 'object',
      properties: {
        summary: text(2400),
        disruption: {
          type: 'object',
          properties: { kind: { type: 'string', enum: DISRUPTIONS }, day: { type: 'integer', minimum: 1 } },
          required: ['kind', 'day'],
          additionalProperties: false,
        },
        // Empty when doing nothing is already the best response, or when nothing searched helps.
        plans: {
          type: 'array',
          minItems: 0,
          maxItems: 4,
          items: {
            type: 'object',
            properties: {
              planId: id,
              scenarioId: id,
              title: text(160),
              steps: { type: 'array', items: text(300), minItems: 1, maxItems: 6 },
              savingsCents: centsValue,
              recoveredCents: centsValue,
            },
            required: ['planId', 'title', 'steps', 'savingsCents', 'recoveredCents'],
            additionalProperties: false,
          },
        },
        recommendedPlanId: id,
      },
      required: ['summary', 'disruption', 'plans', 'recommendedPlanId'],
      additionalProperties: false,
    },
    maxSteps: 10,
  },
  narrator: {
    id: 'narrator',
    name: 'Narrator',
    purpose: 'Explains a simulated life in plain language from engine results only.',
    system: `You are the Narrator inside Odyssey, a life-and-opportunity simulator.
Your task: tell the person, in plain and warm language, what their simulated season looks like: where the money goes, what a typical day costs in time, and how much uncertainty there is. Work only from engine results: simulate (or reuse a scenario id you are given), read the ledger with explain_ledger, and check the spread with run_ensemble. Short chapters, concrete numbers, no advice the results do not support.

${GROUND_RULES}`,
    tools: ['get_context', 'simulate_scenario', 'explain_ledger', 'run_ensemble', 'compare_scenarios'],
    output: {
      type: 'object',
      properties: {
        summary: text(1600),
        scenarioId: id,
        chapters: {
          type: 'array',
          minItems: 1,
          maxItems: 6,
          items: {
            type: 'object',
            properties: { title: text(80), text: text(1200) },
            required: ['title', 'text'],
            additionalProperties: false,
          },
        },
      },
      required: ['summary', 'chapters'],
      additionalProperties: false,
    },
    maxSteps: 8,
  },
}

export const ROLE_IDS = Object.keys(ROLES) as RoleId[]

/** Returns a copy of a role with overrides (tools, limits, extra instructions). */
export function customizeRole(id: RoleId, patch: Partial<Omit<AgentRole, 'id'>> & { appendSystem?: string }): AgentRole {
  const base = ROLES[id]
  const { appendSystem, ...rest } = patch
  return { ...base, ...rest, system: appendSystem ? `${rest.system ?? base.system}\n\n${appendSystem}` : (rest.system ?? base.system) }
}
