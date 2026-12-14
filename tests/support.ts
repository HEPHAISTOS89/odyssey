import { readFileSync } from 'node:fs'
import { connect } from '../src/model/graph'
import { offers, type Geo } from '../src/model/offers'

export const geo: Geo[] = offers.map((o) =>
  JSON.parse(readFileSync(new URL('../public/geo/' + o.id + '.json', import.meta.url), 'utf8')),
)
export const networks = offers.map((o, i) => connect(o, geo[i]))
