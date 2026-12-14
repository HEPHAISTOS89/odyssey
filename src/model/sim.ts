import { preference } from './reach'
import { modes, rng, type Goals, type Mode, type Plan } from './offers'
import { sample, type Network, type Track, type Transport } from './graph'

export interface Leg {
  via: Transport
  label: string
  start: number
  end: number
  path: Track
  cost: number
}
export interface Journey {
  start: number
  end: number
  minutes: number
  legs: Leg[]
  meters: number
  cost: number
}
export interface Conditions {
  /** One shared timetable slip per itinerary keeps arrival FIFO. */
  slip: number
  wet: boolean
  outage: boolean
  congestion: number
}
export const clear: Conditions = { slip: 0, wet: false, outage: false, congestion: 1 }
export function departure(t: number, offset: number, interval: number) {
  return offset + interval * Math.ceil((t - offset) / interval)
}
export function journey(
  net: Network,
  from: number,
  to: number,
  time: number,
  mode: Mode,
  c: Conditions,
): Journey {
  const legs: Leg[] = []
  if (mode !== 'transit') {
    const path = net.paths[from][to]
    const speed = mode === 'walk' ? 79 : mode === 'bike' ? 248 : 382 / c.congestion
    const duration = Math.ceil((path.meters / speed) * (c.wet ? (mode === 'bike' ? 1.55 : 1.24) : 1))
    const buffer = mode === 'car' ? 6 : mode === 'bike' ? 2 : 0
    const cost =
      mode === 'car' ? Math.round(path.meters * 0.038) + (to === 0 ? net.offer.parking * 100 : 0) : 0
    legs.push({
      path,
      via: mode,
      label: mode === 'car' ? 'Drive' : mode === 'bike' ? 'Cycle' : 'Walk',
      start: time + buffer,
      end: time + buffer + duration,
      cost,
    })
  } else {
    // Time-dependent earliest arrival; the next departure never gets earlier
    // for later arrivals to a stop. Walk transfers use measured street paths.
    const n = net.hubs.length
    const arrivals = new Array<number>(n).fill(Infinity)
    const visited = new Uint8Array(n)
    const prev = new Array<{ source: number; leg: Leg }>(n)
    arrivals[from] = time
    for (let j = 0; j < n; j++) {
      let i = -1
      for (let k = 0; k < n; k++) if (!visited[k] && (i < 0 || arrivals[k] < arrivals[i])) i = k
      if (i < 0 || i === to) break
      visited[i] = 1
      for (const arc of net.out[i]) {
        if (visited[arc.to]) continue
        const walk = arc.via === 'walk'
        if (!walk && c.outage) continue
        const start = walk ? arrivals[i] : departure(arrivals[i], arc.offset + c.slip, arc.every)
        const end = start + (walk && c.wet ? Math.ceil(arc.duration * 1.24) : arc.duration)
        if (end >= arrivals[arc.to]) continue
        arrivals[arc.to] = end
        prev[arc.to] = {
          source: i,
          leg: {
            via: arc.via,
            label: arc.label,
            start,
            end,
            path: arc.path,
            cost: walk ? 0 : net.offer.fare,
          },
        }
      }
    }
    for (let j = to; j !== from; j = prev[j].source)
      if (prev[j].leg.end > prev[j].leg.start) legs.unshift(prev[j].leg)
  }
  const end = legs.at(-1)?.end ?? time
  return {
    start: time,
    end,
    minutes: end - time,
    legs,
    cost: legs.reduce((a, b) => a + b.cost, 0),
    meters: legs.reduce((a, b) => a + b.path.meters, 0),
  }
}

export function position(j: Journey, t: number) {
  const index = Math.max(
    0,
    j.legs.findIndex((l) => l.end > t),
  )
  const leg = t >= j.end ? j.legs.at(-1) : j.legs[index]
  if (!leg) return null
  const progress = Math.max(0, Math.min(1, (t - leg.start) / (leg.end - leg.start || 1)))
  const wait = leg.start > t
  const action = wait
    ? leg.via === 'bike'
      ? 'Unlocking bike'
      : leg.via === 'car'
        ? 'Getting the car'
        : 'Waiting for ' + leg.label
    : leg.label
  return {
    point: sample(leg.path, progress),
    ahead: sample(leg.path, progress + 0.006),
    via: leg.via,
    action,
    wait,
  }
}

export interface Day {
  index: number
  work: boolean
  outbound: Journey | null
  inbound: Journey | null
  visit: Journey | null
  balance: number
  goingOut: boolean
  wet: boolean
  shocked: boolean
  recovered: boolean
  wage: number
  spend: number
}
export interface Summer {
  days: Day[]
  wages: number
  withheld: number
  travel: number
  rent: number
  food: number
  bills: number
  fun: number
  setup: number
  shock: number
  savings: number
  commute: number
  p90: number
  late: number
  free: number
  social: number
  disruptions: number
  worst: number
  privateHome: boolean
}
export const summerDays = 90
export const baseSeed = 128
export const keyDays = { outage: 15, repair: 31, rain: 8, normal: 1 }
// All ledger amounts are integer cents. Outings alternate through each week.
const outingDays = [2, 4, 0, 1, 3]
export function simulate(net: Network, p: Plan, seed = baseSeed): Summer {
  const random = rng(seed)
  let balance = 0,
    wages = 0,
    withheld = 0,
    travel = 0,
    rent = 0,
    food = 0,
    bills = 0,
    fun = 0,
    shock = 0,
    commute = 0,
    late = 0,
    free = 0,
    social = 0,
    disruptions = 0,
    worst = 0
  const setup = p.setup * 100,
    days: Day[] = [],
    durations: number[] = []
  const home = p.home + 1,
    venue = net.offer.venues[p.venue]
  for (let i = 0; i < summerDays; i++) {
    const index = i + 1,
      work = i % 7 < 5
    const shockDay = p.scenario !== 'normal' && index === keyDays[p.scenario]
    const weather = random(),
      slipA = random(),
      slipB = random(),
      surprise = random()
    const wet = (p.scenario === 'rain' && index >= 8 && index <= 28) || weather < 0.11
    const outage = p.scenario === 'outage' && index >= 15 && index <= 28
    const shocked = outage || shockDay || (p.scenario === 'rain' && index >= 8 && index <= 28)
    const recovered = p.recovery && shocked
    if (shocked) disruptions++
    let spend = i === 0 ? setup : 0
    if (i % 30 === 0) {
      const lease = p.rents[p.home] * 100
      const pantry = p.food * 100
      const fixed = p.bills * 100 + (p.mode === 'car' ? 17500 : p.mode === 'bike' ? 2500 : 0)
      rent += lease
      food += pantry
      bills += fixed
      spend += lease + pantry + fixed
    }
    if (p.scenario === 'repair' && shockDay) {
      shock += 65000
      spend += 65000
    }
    // Seeded incidentals, identical draws under every counterfactual plan.
    if (surprise < 0.055) {
      const extra = Math.round(1400 + surprise * 100000)
      spend += extra
      shock += extra
    }
    const goingOut =
      outingDays.slice(0, p.outings).includes(i % 7) &&
      !(p.scenario === 'repair' && p.recovery && index >= 31)
    if (goingOut) {
      spend += venue.price * 100
      fun += venue.price * 100
      social++
    }
    let outbound: Journey | null = null,
      inbound: Journey | null = null,
      visit: Journey | null = null,
      wage = 0
    if (work) {
      const gross = p.rate * 800
      const hold = Math.round((gross * p.withheld) / 100)
      wage = gross - hold
      wages += gross
      withheld += hold
      const mode = outage && recovered ? 'bike' : p.mode
      if (mode === 'bike' && p.mode !== 'bike') {
        travel += 500
        spend += 500
      }
      const cond = (f: number): Conditions => ({
        slip: Math.floor(f * (wet ? 6 : 3)),
        wet,
        outage,
        congestion: 1 + f * 0.55,
      })
      outbound = journey(
        net,
        home,
        0,
        p.depart - (recovered && p.scenario === 'rain' ? 20 : 0),
        mode,
        cond(slipA),
      )
      const off = Math.max(540, outbound.end) + 480
      if (goingOut) visit = journey(net, 0, net.venueStart + p.venue, off, mode, cond(slipB))
      inbound = journey(
        net,
        visit ? net.venueStart + p.venue : 0,
        home,
        visit ? visit.end + venue.stay : off,
        mode,
        cond(slipB),
      )
      if (outbound.end > 540) late++
      const fare = outbound.cost + inbound.cost + (visit?.cost ?? 0)
      const returning = inbound.minutes + (visit?.minutes ?? 0)
      travel += fare
      spend += fare
      commute += outbound.minutes + returning
      durations.push(outbound.minutes, returning)
      free += Math.max(0, 1320 - inbound.end)
    }
    balance += wage - spend
    worst = Math.min(worst, balance)
    days.push({
      index,
      work,
      outbound,
      inbound,
      visit,
      balance,
      goingOut,
      wet,
      shocked,
      recovered,
      wage,
      spend,
    })
  }
  durations.sort((a, b) => a - b)
  const p90 = durations[Math.ceil(durations.length * 0.9) - 1]
  return {
    days,
    wages,
    withheld,
    travel,
    rent,
    food,
    bills,
    fun,
    setup,
    shock,
    savings: balance,
    commute,
    p90,
    late,
    free,
    social,
    disruptions,
    worst,
    privateHome: net.offer.homes[p.home].kind === 'Studio',
  }
}
export function band(net: Network, p: Plan, count = 64) {
  const amounts = Array.from({ length: count }, (_, i) => simulate(net, p, baseSeed + i * 977).savings).sort(
    (a, b) => a - b,
  )
  return [amounts[Math.ceil(count * 0.1) - 1], amounts[Math.ceil(count * 0.9) - 1]]
}
export function violations(result: Summer, goals: Goals) {
  const issues: string[] = []
  if (result.savings < goals.min * 100) issues.push('below savings floor')
  if (result.p90 > goals.max) issues.push('over travel limit')
  if (goals.privateOnly && !result.privateHome) issues.push('not a studio')
  return issues
}
export function optimize(net: Network, p: Plan, goals: Goals) {
  const candidates: { plan: Plan; result: Summer; score: number }[] = []
  const centPerMinute = (preference(goals.belief) * 100) / 60
  // Search all homes, travel choices and 8:00–8:40 departures in 10m steps.
  for (let home = 0; home < net.offer.homes.length; home++) {
    for (const mode of modes)
      for (let depart = 480; depart <= 520; depart += 10) {
        const plan = { ...p, mode, home, depart }
        const result = simulate(net, plan)
        if (violations(result, goals).length) continue
        const time = result.commute + result.late * 30
        const score =
          goals.priority === 'time'
            ? -time
            : goals.priority === 'money'
              ? result.savings
              : result.savings - centPerMinute * time
        candidates.push({ plan, result, score })
      }
  }
  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      a.result.late - b.result.late ||
      a.result.commute - b.result.commute ||
      b.result.savings - a.result.savings ||
      b.plan.depart - a.plan.depart,
  )
  const homes = candidates.filter((c, i) => candidates.findIndex((t) => t.plan.home === c.plan.home) === i)
  return {
    choice: candidates[0],
    homes,
    feasible: candidates.length,
    total: net.offer.homes.length * modes.length * 5,
  }
}

export function now(net: Network, p: Plan, d: Day, t: number) {
  const home = net.hubs[p.home + 1],
    work = net.hubs[0]
  const out = d.outbound,
    back = d.inbound
  const stationary = (point: typeof home, action: string) => ({
    point,
    ahead: point,
    action,
    via: 'walk' as const,
    wait: true,
  })
  if (!out || !back) return stationary(home, d.goingOut ? 'Day off · evening plans' : 'Day off')
  if (t < out.start) return stationary(home, 'At home')
  if (t < out.end) return position(out, t) ?? stationary(home, 'Leaving home')
  if (t < (d.visit?.start ?? back.start)) return stationary(work, t < 540 ? 'At the office' : 'At work')
  if (d.visit && t < d.visit.end) return position(d.visit, t) ?? stationary(work, 'Going out')
  if (d.visit && t < back.start)
    return stationary(net.hubs[net.venueStart + p.venue], net.offer.venues[p.venue].name)
  if (t < back.end) return position(back, t) ?? stationary(work, 'Heading home')
  return stationary(home, d.goingOut ? 'Back from a night out' : 'Home for the evening')
}
