# Odyssey

**Which job leaves you better off after 90 days?** Compare the commute, rent, cash flow and risks behind an offer in five US cities.

[**Explore the globe**](https://hephaistos89.github.io/odyssey/) · [Compare three lives](https://hephaistos89.github.io/odyssey/?view=parallel) · [Watch the film · 1:48](https://hephaistos89.github.io/odyssey/film/) · [Engineering case study](CASE_STUDY.md)

[![Seattle, Dallas and New York on one clock](docs/media/parallel.png)](https://hephaistos89.github.io/odyssey/?view=parallel)

## Try it in 90 seconds

1. [Open Seattle](https://hephaistos89.github.io/odyssey/?city=seattle&panel=money). Compare the balance on day 90 with the lowest balance. Can you cover moving costs before the first paycheck?
2. Open **Move**, switch to a bike, then check what changed in **Money**.
3. In **Recovery**, inject a job loss and search for plans. Compare a plan with doing nothing, including the days spent below zero.

**No account or API key required.** REACH runs the simulation and a rule-based planner in your browser. The public demo does not connect to a hosted AI model. Use fictional inputs on the shared demo origin. Run locally for optional model integrations.

The streets, terrain and aerial imagery use [geographic data](public/geo/SOURCES.md). Employers, offers and rental prices are simulated. The financial model illustrates trade-offs, not a forecast or tax advice.

## Run

Node 24 and npm.

```sh
npm ci
npm run dev        # http://127.0.0.1:4312/
```

For the compiled product, stop the dev server, then:

```sh
npm run build
npm run serve      # serves dist/ and the local Claude bridge on http://127.0.0.1:4312/
```

`npm start` serves the same build through `vite preview`. Do not open the HTML from a file URL. WebGL 2 is needed
for the 3D views; without it the globe and the city fall back to 2D maps and every instrument still works.

Deep links: `/?city=seattle` (also `dallas`, `nyc`, `sf`, `chicago`) and `/?view=parallel`.

Build the static demo with `npm run pages` (POSIX shell). Serve the resulting `dist/` at `/odyssey/`.

## What you can do

| | |
|---|---|
| **Arrive** | A physically based Earth: real sun for the date, atmosphere, clouds, ocean glint, night lights, stars. |
| **Who you are** | An open profile: household, visa and tax status, credit, savings, obligations. Five presets are quick starts, not limits. |
| **Opportunity** | A catalogue across five cities, or your own: employer, pay, hours, dates, stipend, remote days, and where the office is. |
| **Descend** | One continuous move from orbit to the city, skippable at any moment, and back. The ground under you is real aerial photography. |
| **Live a day** | A 24-hour schedule routed to real places, played or scrubbed, by day and night, in sun and rain, from the skyline down to the kerb. |
| **Find a home** | Search about 300 synthetic listings per city with a commute limit drawn as an isochrone; results say why they rank. |
| **Move** | Walk, bike, drive, transit, bike plus transit, ride-hail: time, cost, reliability, and the trip itself. |
| **Money** | Paychecks, modelled taxes, a ledger reconciled to the cent, cash flow with an uncertainty band, and why cash dips. |
| **Optimise** | A Pareto front over money, travel, wellbeing, space and risk; teach it your trade-offs; use a plan. |
| **90 days** | The season, played and scrubbed, with what happened and when. |
| **Parallel Lives** | Two to four futures on one clock, in different cities or the same one, with what differs and what it costs. |
| **Recovery Mode** | Break something on any day; a planner searches interventions and proposes ways back. |
| **Ask REACH** | Agents that only know what the engine tells them; every number in an answer is checked against tool results. |

![Seattle at rest: the world, the clock, the day's route and Play](docs/media/city-day.png)
![Money: cash on day 90, the lowest point, and the season annotated at its three events](docs/media/money.png)
![Three futures on one clock](docs/media/parallel.png)
![The same city at 9:30 pm](docs/media/city-night.png)
![Street level at night in the rain](docs/media/street-rain.jpg)
![Golden hour over Seattle](docs/media/golden.jpg)

## AI providers (local installation)

Ask REACH runs on whichever of these is available, and says which one answered:

- **Local planner.** Always available. Rules and templates over the same tools; labelled as no AI model.
- **Claude through the local bridge.** `npm run dev` and `npm run serve` expose a loopback endpoint that runs the
  installed Claude Code CLI with no tools and no file access. It uses the Claude Code sign-in of whoever runs the
  server. Any program on the same machine can call a loopback port, so run it only on a machine you trust.
- **Your own key.** Anthropic, or any OpenAI-compatible service, called directly from the browser. The key stays in
  memory or sessionStorage, is never written to disk, logged or shown again.

## Verification

```sh
npm test                 # 275 engine, routing, finance, optimiser, recovery, agent, traffic, street, geodata and design-token tests
npm run build            # strict TypeScript and the production bundles
npm run e2e              # 17 browser journeys on the production build, in Chrome (port 44312)
npx playwright test -c playwright.cross.config.ts   # the same journeys in Chrome, Firefox and WebKit, on the build already in dist/
npm run qa:crawl         # presses every control on every screen and checks the invariants after each (needs dist/)
npm run qa:stress        # 25 hostile scenarios: corrupt storage, absurd addresses, hammering, resizing, keyboard only
npm run bench            # CPU timings for the engine and the decision layer
npm run bench:graphics   # frame submissions in headless Chrome (port 44313)
npm run geo -- --all --offline   # rebuild the Seattle, Dallas and New York packs from cached tiles, byte for byte
npm run geo -- --ortho-only --all # fetch USGS aerial imagery (about 316 MB once, then cached) and rebuild the imagery packs
```

The browser commands use installed Google Chrome when present; otherwise run `npx playwright install chromium`
once (`firefox webkit` for the cross-browser run). Do not run `e2e`, `build` and `bench:graphics` at the same time:
they share `dist/`. Every browser journey fails on a page error, a console error, or a request to any host other
than the local server.

[![The film: 1 min 48 s, made from the product itself](docs/media/film-poster.jpg)](https://hephaistos89.github.io/odyssey/film/)

The product film ([720p, 23 MB](https://hephaistos89.github.io/odyssey/film/)) is made from the product itself: `npm run film` shoots the real interface frame by frame on a
virtual clock, cuts it to an original score synthesised in code, and checks the result ([film/README.md](film/README.md)).

See [the engineering case study](CASE_STUDY.md) for architecture, algorithms, measurements and limits,
[the interface's design system](docs/DESIGN.md) for every value on screen and its reason, and
[the build contract](docs/REACH_SPEC.md) for the module map.

## What is real, what is modelled

- **Geography is real.** Streets, building footprints and heights, water, parks, road classes and named places come
  from OpenStreetMap through OpenFreeMap vector tiles; terrain comes from AWS Terrain Tiles. Each city pack is built
  by `scripts/geo` and is reproducible. The ground and low roofs carry public-domain USGS NAIP aerial photography
  (0.6 to 1 m source, three levels out to 80 km), registered to the street data within a few metres. Sources and
  licences: [public/geo/SOURCES.md](public/geo/SOURCES.md). Earth imagery is NASA's:
  [public/globe/SOURCES.md](public/globe/SOURCES.md).
- **Employers, offers, venues and the two transit lines per city are fictional.** Listings are synthetic: real
  footprints with rents from a documented, authored price model.
- **Taxes and fees are a model of the 2026 rules**, checked against official sources on 12 December 2026 where they
  could be read. Each rate carries its source and a confidence in one table (`RATES` in `src/model/finance.ts`); the
  interface shows it. California's 2026 brackets were read on the Franchise Tax Board's published schedules on
  13 December 2026 and are tested against the tax it prints at every bracket floor; its 2026 standard deduction and
  exemption credit are still derived from the 2025 amounts and the published inflation factor, and are marked as
  such. This is not tax advice.
- **Uncertainty is simulated, not forecast.** Weather, delays, incidentals and sampled unexpected events use seeded,
  matched draws; the rates of unexpected events are authored assumptions.
- **The 3D city is real geometry and real aerial photography, with generated detail.** Facades, interiors, tall
  roofs, tree crowns, vehicles, pedestrians and street furniture are procedural; trees stand where the photograph
  shows canopy. The traffic follows a car-following model but is scenery, not a forecast. Seen from the air it reads
  as a photograph; at street level it is a stylised real-time scene, not photogrammetry. No model, texture or asset
  pack was downloaded for it: every vehicle, person, lamp and facade is generated in code.
