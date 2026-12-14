import { offers, type City, type Offer, type XY } from './offers'
import { internship, opportunities as baseOpportunities, type Opportunity } from './people'

/** Fictional scenario design for the two Wave 2 cities, in the shape of the originals in ./offers: employers,
 * offices, homes, venues and transit lines are invented; coordinates are anchors on real OSM streets (the
 * geodata packs in public/geo), NOT actual listings, stops, services or businesses. Fares and parking are
 * approximate public figures (verify before relying on them). */
export const sf: Offer = {
  id: 'sf',
  code: 'SFO',
  name: 'San Francisco',
  state: 'California',
  center: [-122.401, 37.79],
  company: 'Fogline Systems',
  role: 'Machine learning platform',
  office: [-122.3975, 37.7905],
  rate: 48,
  setup: 950,
  food: 560,
  venues: [
    { name: 'North Beach jazz bar', point: [-122.4065, 37.7985], price: 34, stay: 95 },
    { name: 'Embarcadero waterfront walk', point: [-122.3935, 37.795], price: 0, stay: 45 },
    { name: 'SoMa ceramics studio', point: [-122.402, 37.779], price: 18, stay: 70 },
  ],
  fare: 285,
  parking: 35,
  homes: [
    { name: 'North Beach', kind: 'Shared flat', rent: 1650, point: [-122.41, 37.8] },
    { name: 'South of Market', kind: 'Studio', rent: 2750, point: [-122.4003, 37.7812] },
    { name: 'Hayes Valley', kind: 'Shared loft', rent: 1890, point: [-122.4245, 37.7765] },
  ],
  landmarks: [],
  lines: [
    {
      name: 'Market line',
      type: 'rail',
      every: 7,
      offset: 2,
      speed: 520,
      points: [
        [-122.4228, 37.7726],
        [-122.4193, 37.7752],
        [-122.4115, 37.7811],
        [-122.4058, 37.7857],
        [-122.401, 37.7895],
        [-122.3963, 37.7932],
      ],
    },
    {
      name: 'Stockton bus',
      type: 'bus',
      every: 10,
      offset: 4,
      speed: 250,
      points: [
        [-122.4089, 37.8005],
        [-122.4075, 37.794],
        [-122.4067, 37.7896],
        [-122.4058, 37.7857],
        [-122.4005, 37.7814],
        [-122.3953, 37.7774],
      ],
    },
  ],
}
export const chicago: Offer = {
  id: 'chicago',
  code: 'CHI',
  name: 'Chicago',
  state: 'Illinois',
  center: [-87.629, 41.882],
  company: 'Prairie Signal',
  role: 'Quantitative software',
  office: [-87.6325, 41.8795],
  rate: 40,
  setup: 650,
  food: 470,
  venues: [
    { name: 'River North blues club', point: [-87.6315, 41.8935], price: 30, stay: 95 },
    { name: 'Lakefront trail walk', point: [-87.617, 41.881], price: 0, stay: 45 },
    { name: 'Printers Row pottery', point: [-87.6292, 41.874], price: 16, stay: 70 },
  ],
  fare: 250,
  parking: 30,
  homes: [
    { name: 'West Loop', kind: 'Shared loft', rent: 1290, point: [-87.648, 41.883] },
    { name: 'South Loop', kind: 'Studio', rent: 1780, point: [-87.626, 41.869] },
    { name: 'Gold Coast', kind: 'Shared flat', rent: 1180, point: [-87.629, 41.903] },
  ],
  landmarks: [],
  lines: [
    {
      name: 'State line',
      type: 'rail',
      every: 7,
      offset: 3,
      speed: 540,
      points: [
        [-87.6277, 41.8675],
        [-87.6276, 41.8765],
        [-87.6278, 41.882],
        [-87.628, 41.8857],
        [-87.6283, 41.8966],
        [-87.6286, 41.9037],
      ],
    },
    {
      name: 'Madison bus',
      type: 'bus',
      every: 10,
      offset: 2,
      speed: 260,
      points: [
        [-87.657, 41.8817],
        [-87.6473, 41.8818],
        [-87.639, 41.8818],
        [-87.6325, 41.8819],
        [-87.6245, 41.882],
      ],
    },
  ],
}

const $ = (d: number) => Math.round(d * 100)
/** Salaried roles in the new cities (fictional), on the same terms as the originals' in ./people. */
const salaried = (o: Offer, id: string, title: string, annual: number, extra: Partial<Opportunity> = {}): Opportunity => ({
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
const added: Opportunity[] = [
  internship(sf),
  internship(chicago),
  salaried(sf, 'sf-engineer', 'Machine learning engineer', 168000, {
    stipend: $(7500),
    benefits: { health: $(200), retirement: 0.06, transit: $(130) },
  }),
  salaried(chicago, 'chicago-developer', 'Quantitative developer', 142000, { remoteDays: 2 }),
]

export interface CityEntry {
  id: City
  name: string
  state: string
  code: string
  center: XY
  /** The scenario: employer, office, authored homes, venues, transit lines, fares and parking (fictional). */
  offer: Offer
  opportunities: Opportunity[]
  /** Street file and world pack under public/geo/. */
  geo: string
  world: string
  /** True for the three cities of the original `offers` list (the old interface iterates only those). */
  original: boolean
  fictional: string
}
const notice =
  'Employer, role, pay, authored homes, venues and transit lines are fictional scenario design; places sit on real OpenStreetMap streets.'
/** The city catalogue: the three originals and San Francisco and Chicago. */
export const cityOffers: Offer[] = [...offers, sf, chicago]
export const opportunities: Opportunity[] = [...baseOpportunities, ...added]
export const cities: CityEntry[] = cityOffers.map((o) => ({
  id: o.id,
  name: o.name,
  state: o.state,
  code: o.code,
  center: o.center,
  offer: o,
  opportunities: opportunities.filter((p) => p.city === o.id),
  geo: o.id + '.json',
  world: o.id + '.world.json',
  original: offers.includes(o),
  fictional: notice,
}))
export const cityById = (id: string) => cities.find((c) => c.id === id)
export const opportunityById = (id: string) => opportunities.find((o) => o.id === id)
