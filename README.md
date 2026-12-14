# Odyssey

**Can you afford to move for a new job before your first paycheck arrives?**

Odyssey lets you compare the first 90 days of a job or internship in five US cities. Pick an offer, choose a home and see how much time and money you have left each day.

**Who it’s for:** Students, job seekers and families comparing offers or planning a move.

[**Compare three cities**](https://hephaistos89.github.io/odyssey/?view=parallel) · [Explore the globe](https://hephaistos89.github.io/odyssey/) · [Watch the 64-second film](https://hephaistos89.github.io/odyssey/film/)

No account, installation or API key needed.

[![Seattle, Dallas and New York side by side, with routes, rent and daily balances](docs/media/parallel.png)](https://hephaistos89.github.io/odyssey/?view=parallel)

## Try it yourself

1. [Open the Seattle budget](https://hephaistos89.github.io/odyssey/?city=seattle&panel=money). Compare **cash on day 90** with the **lowest balance**. You can run short in the first month even if you finish the summer with money left over.
2. Open **Move**, choose **Bike**, then **Travel by bike**. Go back to **Money**. How did the change affect your lowest balance?
3. In **Recovery**, choose **Job loss** and pick a day. Add the event, then select **Find recovery plans**. Compare each plan with doing nothing. How many days would you spend below zero?

## Where this can be used

The demo lets you compare jobs, homes and commutes. The examples below show how teams could use the same approach. They are not reports of real deployments.

| Field | Question a team could explore |
| --- | --- |
| Education | Can a student cover rent and moving costs before the first internship paycheck? |
| Recruitment | Would a relocation stipend make an offer affordable? |
| Real estate | Which homes fit both a rent limit and a 30-minute commute? |
| Financial services | How long would someone’s savings last after a job loss? |
| Global mobility | How much cash would an international student need when moving to a new city? |
| Transportation | How much time and money would a commuter save by switching from driving to transit? |
| Urban planning | Which neighborhoods put more jobs within a short commute? |

## Engineering skills and technologies

| Area | Skills and technologies |
| --- | --- |
| Simulation | Monte Carlo simulation, cash flow modeling, reproducible scenarios |
| Algorithms | Route planning, Pareto optimization, constraint handling |
| 3D visualization | Three.js, WebGL, GLSL shaders, geospatial mapping |
| Web engineering | TypeScript, React, Web Workers, Vite, Playwright |

### How it works

- [REACH, the simulation engine](src/model/life.ts) builds a daily schedule and tracks paychecks, rent and other costs. It runs each scenario on the same clock so you can compare them side by side.
- [The route planner](src/model/route.ts) compares six ways to get to work. The 3D map shows where you travel and how long it takes.
- [The optimizer](src/model/optimize.ts) looks for trade-offs. For example, a longer commute might buy you more space. [The recovery planner](src/model/recovery.ts) tests changes when something goes wrong.

**What’s real?** The maps use [real streets, terrain and aerial photos](public/geo/SOURCES.md). The sample jobs, rent prices and disruptions are simulated. The public demo uses rules, not a hosted AI model. Use fictional inputs here. The results are examples, not financial advice.

[Engineering case study](CASE_STUDY.md) · [Browser tests](tests/journey.spec.ts) · [Download the HD film](https://github.com/HEPHAISTOS89/odyssey/releases/tag/v1.0.1)

<details>
<summary>Run locally</summary>

Use Node.js 24 and npm.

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

</details>

<details>
<summary>Local AI options and verification commands</summary>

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

</details>

<details>
<summary>Data sources and simulation assumptions</summary>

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

</details>

[Design notes](docs/DESIGN.md) · [Engine guide](docs/REACH_SPEC.md) · [How the film was made](film/README.md)
