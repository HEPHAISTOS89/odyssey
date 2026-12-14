/** Fictional scenario design. Coordinates provide anchors, NOT actual listings or stops. */
export type XY = [number, number]
/** The original three cities are in `offers`; sf and chicago are catalogued in ./cities. */
export type City = 'seattle' | 'dallas' | 'nyc' | 'sf' | 'chicago'
export type Mode = 'transit' | 'walk' | 'bike' | 'car'
export type Scenario = 'normal' | 'outage' | 'repair' | 'rain'
export interface Geo {
  roads: XY[][]
  buildings: { p: XY[]; h: number }[]
  water: XY[][]
  parks: XY[][]
}
export interface Offer {
  id: City
  name: string
  state: string
  code: string
  center: XY
  company: string
  role: string
  office: XY
  rate: number
  setup: number
  food: number
  venues: { name: string; point: XY; price: number; stay: number }[]
  fare: number
  parking: number
  homes: { name: string; rent: number; kind: string; point: XY }[]
  landmarks: { name: string; point: XY; kind: 'needle' | 'tower' | 'empire' }[]
  lines: { name: string; type: 'rail' | 'bus'; every: number; offset: number; speed: number; points: XY[] }[]
}
export const offers: Offer[] = [
  {
    id: 'seattle',
    code: 'SEA',
    name: 'Seattle',
    state: 'Washington',
    center: [-122.337, 47.614],
    company: 'Cirrus Labs',
    role: 'Cloud engineering',
    office: [-122.3376, 47.6217],
    rate: 42,
    setup: 780,
    food: 460,
    venues: [
      { name: 'Hill jazz club', point: [-122.3199, 47.615], price: 32, stay: 95 },
      { name: 'Lakefront walk', point: [-122.335, 47.6269], price: 0, stay: 45 },
      { name: 'Pine Street pottery', point: [-122.333, 47.6118], price: 16, stay: 70 },
    ],
    fare: 275,
    parking: 16,
    homes: [
      { name: 'Capitol Hill', kind: 'Shared loft', rent: 1490, point: [-122.3168, 47.6201] },
      { name: 'South Lake Union', kind: 'Studio', rent: 2260, point: [-122.3405, 47.6275] },
      { name: 'First Hill', kind: 'Shared flat', rent: 1210, point: [-122.322, 47.6025] },
    ],
    landmarks: [{ name: 'Space Needle', kind: 'needle', point: [-122.3493, 47.6205] }],
    lines: [
      {
        name: 'Lake line',
        type: 'rail',
        every: 8,
        offset: 3,
        speed: 480,
        points: [
          [-122.322, 47.6025],
          [-122.3233, 47.6103],
          [-122.3226, 47.6196],
          [-122.3357, 47.62],
          [-122.3472, 47.6202],
        ],
      },
      {
        name: 'Hill express',
        type: 'bus',
        every: 12,
        offset: 1,
        speed: 285,
        points: [
          [-122.3171, 47.62],
          [-122.3273, 47.6197],
          [-122.3362, 47.6205],
          [-122.3405, 47.6275],
        ],
      },
    ],
  },
  {
    id: 'dallas',
    code: 'DAL',
    name: 'Dallas',
    state: 'Texas',
    center: [-96.799, 32.783],
    company: 'Sundial Systems',
    role: 'Robotics software',
    office: [-96.8062, 32.7876],
    rate: 35,
    setup: 440,
    food: 370,
    venues: [
      { name: 'Deep Ellum music hall', point: [-96.785, 32.782], price: 32, stay: 95 },
      { name: 'Arts District stroll', point: [-96.8, 32.7896], price: 0, stay: 45 },
      { name: 'Commerce dance class', point: [-96.7997, 32.7789], price: 16, stay: 70 },
    ],
    fare: 250,
    parking: 8,
    homes: [
      { name: 'Deep Ellum', kind: 'Shared loft', rent: 1090, point: [-96.7791, 32.7844] },
      { name: 'Victory Park', kind: 'Studio', rent: 1720, point: [-96.8103, 32.7904] },
      { name: 'The Cedars', kind: 'Shared flat', rent: 910, point: [-96.792, 32.7667] },
    ],
    landmarks: [{ name: 'Reunion Tower', kind: 'tower', point: [-96.8089, 32.7756] }],
    lines: [
      {
        name: 'Arts line',
        type: 'rail',
        every: 12,
        offset: 5,
        speed: 555,
        points: [
          [-96.792, 32.7667],
          [-96.7946, 32.7775],
          [-96.797, 32.7814],
          [-96.8049, 32.7863],
          [-96.8103, 32.7904],
        ],
      },
      {
        name: 'Canton express',
        type: 'bus',
        every: 10,
        offset: 3,
        speed: 315,
        points: [
          [-96.779, 32.7844],
          [-96.788, 32.7838],
          [-96.797, 32.7814],
          [-96.8049, 32.7863],
        ],
      },
    ],
  },
  {
    id: 'nyc',
    code: 'NYC',
    name: 'New York',
    state: 'New York',
    center: [-73.987, 40.752],
    company: 'Kite & Co.',
    role: 'Applied AI',
    office: [-73.9835, 40.7531],
    rate: 49,
    setup: 990,
    food: 590,
    venues: [
      { name: 'Off-Broadway play', point: [-73.9885, 40.7592], price: 32, stay: 95 },
      { name: 'Bryant Park walk', point: [-73.9837, 40.7541], price: 0, stay: 45 },
      { name: 'Chelsea ceramics', point: [-74.0015, 40.7478], price: 16, stay: 70 },
    ],
    fare: 300,
    parking: 30,
    homes: [
      { name: 'Chelsea', kind: 'Shared loft', rent: 2080, point: [-74.0014, 40.7445] },
      { name: 'Murray Hill', kind: 'Studio', rent: 3070, point: [-73.9761, 40.7498] },
      { name: 'East Village', kind: 'Shared flat', rent: 1760, point: [-73.9894, 40.7321] },
    ],
    landmarks: [{ name: 'Empire State', kind: 'empire', point: [-73.9857, 40.7484] }],
    lines: [
      {
        name: 'Midtown line',
        type: 'rail',
        every: 6,
        offset: 2,
        speed: 540,
        points: [
          [-73.9894, 40.7321],
          [-73.9884, 40.7415],
          [-73.985, 40.749],
          [-73.9838, 40.7528],
          [-73.979, 40.7597],
        ],
      },
      {
        name: 'West express',
        type: 'bus',
        every: 9,
        offset: 1,
        speed: 260,
        points: [
          [-74.001, 40.7445],
          [-73.9935, 40.747],
          [-73.985, 40.749],
          [-73.9838, 40.7528],
          [-73.9761, 40.7498],
        ],
      },
    ],
  },
]
export const modes: Mode[] = ['transit', 'walk', 'bike', 'car']
export const modeNames = { transit: 'Transit', walk: 'Walk', bike: 'Bike', car: 'Drive' }
export interface Plan {
  home: number
  rents: number[]
  mode: Mode
  depart: number
  rate: number
  withheld: number
  food: number
  setup: number
  outings: number
  venue: number
  bills: number
  scenario: Scenario
  recovery: boolean
}
export function defaults(o: Offer): Plan {
  return {
    home: 0,
    mode: 'transit',
    rents: o.homes.map((h) => h.rent),
    depart: 500,
    rate: o.rate,
    withheld: 20,
    food: o.food,
    setup: o.setup,
    outings: 2,
    venue: 0,
    bills: 115,
    scenario: 'normal',
    recovery: false,
  }
}
export interface Goals {
  min: number
  max: number
  priority: 'money' | 'time' | 'balance'
  belief?: number[]
  comparisons?: number
  privateOnly?: boolean
}
export const defaultGoals: Goals = { min: 8000, max: 35, priority: 'balance' }
export function local(center: XY, point: XY): XY {
  return [
    (point[0] - center[0]) * 111320 * Math.cos((center[1] * Math.PI) / 180),
    (center[1] - point[1]) * 111320,
  ]
}
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const bound = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export function rng(seed: number) {
  let state = seed | 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
}
