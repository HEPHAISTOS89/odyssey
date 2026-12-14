# Odyssey — powered by REACH · build contract

**Product.** An AI-powered Life & Opportunity Simulation Engine. *Explore the life behind every opportunity.*
A person (student, F-1 international, new graduate, professional, family — examples, the persona system must be
open) takes one or more opportunities (internship, job, relocation) and explores several possible versions of
their future inside interactive 3D geography: from space, down to the streets of a city, through one day, then
through 90 days, with money, housing, mobility, trade-offs and unexpected events.

**Bar.** This is the flagship visual and engineering showpiece. It must demonstrate, with code that is real and
tested, six kinds of expertise: Applied AI, Geospatial Computing, Simulation Engineering, Agent Engineering,
Optimization Algorithms, Real-Time 3D Visualization. Nothing may be faked: a number shown on screen comes from
the engine; an "AI" answer comes from a model or is labelled as the local deterministic planner.

## The ten capabilities (all must exist, work and be verifiable)

| # | Capability | Done means |
|---|---|---|
| 1 | Immersive 3D Earth | Physically plausible globe: real sun position, atmosphere scattering, clouds, ocean specular, relief, night lights, stars. |
| 2 | Detailed, animated cities | Real OSM geometry on real terrain, believable materials and light, traffic, pedestrians, transit, weather. |
| 3 | Daily-life simulation | An activity schedule for every day (sleep, meals, commute, work, errands, gym, social, weekends), routed to real POIs. |
| 4 | Intelligent housing search | Hundreds of candidate listings per city, filters, commute isochrones, ranking, explanation. |
| 5 | Financial simulation | Integer-cent ledger with modelled taxes (federal, state, local, FICA and persona exemptions), deposit, utilities, cash-flow risk, Monte Carlo band. |
| 6 | Multimodal mobility | Walk, bike, drive, transit, and combinations, time-dependent, slope and weather aware. |
| 7 | Multi-criteria optimisation | A true Pareto front over ≥4 objectives with constraints, plus learned preferences. |
| 8 | Parallel Lives | Several futures rendered and simulated side by side on one synchronised clock. |
| 9 | Simulate 90 Days | The full season, scrubbable, with uncertainty. |
| 10 | Recovery Mode | Any disruption on any day; a planner searches interventions and proposes recovery plans. |

**Cinematic experience:** space → city → street in one continuous move, animated trajectories, day/night cycle,
several synchronised futures.

## Stack and ground rules

React 19, Three.js 0.187 (WebGL 2), TypeScript 7 strict, Vite 8, Node 24. Tests: `node:test` through `tsx`
(`npm test`), Playwright (`npm run e2e`). No new runtime dependency without the orchestrator's approval; three's
own `three/addons/*` are allowed. The app must still run with **no key and no network** (local deterministic
planner, procedural world). Keys are optional upgrades supplied by the user at runtime, kept in memory or
sessionStorage, never written to disk or logged.

Coordinates: `local(center, [lon,lat])` → `[x, z]` metres, x east, z **south**. World y is up, metres.
Money: integer cents. Time of day: minutes from midnight. Randomness: seeded `rng(seed)` only, matched draws
across counterfactuals. Keep the existing dense, comment-light style; comments state constraints, not narration.

## Shared data contract (written by the geodata agent, read by engine and world)

`public/geo/{city}.json` (existing, **unchanged**): `{ roads: XY[][], buildings: {p: XY[], h}[], water, parks }`, lon/lat.

`public/geo/{city}.world.json` (new) — typed in `src/model/world.ts`, which is the source of truth:

```
{ version: 1, center: [lon,lat],
  dem:    { n, span, min, max, file },            // local terrain, span 5700 m, n≈257
  region: { n, span, min, max, file, mask, color },// context terrain, span 80000 m; mask = water 0/255 (Uint8, n*n); color = PNG land-cover picture
  roadClass: number[],                             // aligned with {city}.json roads: 0 minor, 1 collector, 2 arterial, 3 motorway, 4 path, 5 rail
  pois: { k, n, p:[lon,lat] }[] }                  // k ∈ grocery gym cafe restaurant bar park school clinic pharmacy library transit
```
Grids are `Uint16` little-endian, `n*n`, row 0 = north, column 0 = west, value → `min + v/65535*(max-min)` metres.
Rendered ground height is `elevation − dem.min`. Every consumer must work when the pack is missing (flat ground, no POIs).

## Module map and ownership (one owner per file; never edit a file you do not own)

| Area | Paths | Owner |
|---|---|---|
| Geodata pipeline | `scripts/geo/**`, new files in `public/geo/**`, `public/geo/SOURCES.md` | geodata |
| Engine | `src/model/**` except `world.ts`, `tests/engine*.test.ts`, `tests/model/**`, `scripts/bench.ts` | engine |
| Agent runtime | `src/agents/**`, `server/**`, `tests/agents/**` | agents |
| Globe | `src/world/orbit.ts`, `src/world/globe/**`, `public/globe/**` | globe |
| City environment | `src/world/city.ts`, `terrain.ts`, `solar.ts`, `src/world/env/**` except `ground.ts` | city-env |
| Street life | `src/world/street.ts`, `transit.ts`, `src/world/life/**` | street-life |
| Orchestrator only | `package.json`, lockfile, configs, `src/model/world.ts`, `src/world/env/ground.ts`, `src/ui/**`, `src/main.tsx`, CSS, `tests/journey.spec.ts`, `tests/baselines/**`, docs | orchestrator |

## Working in a shared tree

Several agents edit this working tree at the same time, each in its own files.
- No git command that changes state (no commit, add, stash, checkout, reset, restore, clean). Read-only git is fine.
- Never `npm install`, never `npm run build` or `npm run e2e` (they share `dist/` and ports). Ask in your report instead.
- Type errors in files you do not own are someone else's work in progress: filter `npx tsc --noEmit` to your paths.
- Dev server for your own visual checks: `npx vite --host 127.0.0.1 --port <your port> --strictPort`; stop it when done.
- Look at your result: drive installed Google Chrome through Playwright (`channel: 'chrome'`, see `scripts/profile.mjs`),
  save screenshots to the scratchpad directory you were given, and read them. A render you have not looked at is not done.
- Never weaken a check (test expectations, baselines, lint or TS config) to make it pass.
- Three rounds at most on one failing check, then stop and report what you tried.

## Report format (required from every agent)

Result first. Then: **Ran** (each command and its outcome), **Looked at** (screenshots, with paths), **Not run**,
**Failures** (yours vs pre-existing), **API** (the exports other agents should call, with signatures), **Open issues**.

## Wave 1 addenda

- Tests live beside their owner: `tests/geo/**` (geodata), `tests/model/**` (engine), `tests/agents/**` (agents),
  `tests/life/**` (street-life). Run yours with `npx tsx --test "tests/<dir>/*.test.ts"`. `tests/engine.test.ts`
  (20 tests) is the regression baseline: it must keep passing **unmodified**.
- Existing exports used by the current UI stay source-compatible until the UI is rebuilt: `Network`, `Plan`,
  `Offer`, `connect`, `simulate`, `journey`, `position`, `now`, `optimize`, `band`, `violations`, `CityView`
  (constructor, `render`, `command`, `rotate`, `pan`, `zoom`, `operation`, `destroy`), `attachControls`, `Orbit`
  (constructor, `fly`, `reset`, `destroy`, `launch`). New capability is additive.
- `src/main.tsx` already loads the world pack and passes it on each city input as `world: World | null`
  (`loadWorld` in `src/model/world.ts`). `Input` in `src/world/city.ts` gains `world?: World | null`.
- Heights: `Ground` in `src/world/env/ground.ts` is the single height authority; road widths by class are there too.
- Street life is behind `createStreetLife(ctx): StreetLife` in `src/world/life/index.ts` (contract types are in
  that file and are frozen; the body is a placeholder for street-life to replace). City-env calls it and owns
  light, sky, terrain, buildings, camera and post-processing. Street-life objects use three's built-in lit
  materials so they inherit sun, sky light, fog, shadows and tone mapping; emissive lights are HDR (> 1) so bloom
  picks them up, scaled by `frame.daylight`.
- Dev ports: globe 4321, city-env 4322, street-life 4323, agents 4324. Scratchpad:
  `/private/tmp/claude-501/s/272905863447/scratchpad/<your-name>/` for screenshots, scripts and temporary files.
- Performance floor on the reference machine (Apple M2 Pro, Chrome, 1440×900, DPR 1): one city ≥ 55 fps,
  three synchronised cities ≥ 30 fps, globe ≥ 55 fps. Measure it; do not assume it.

## Wave 2

Wave 1 is delivered and verified together: `tsc` clean, 169 tests pass, production build passes. Read the code,
not this summary, for exact signatures.

- **Engine** (`src/model`): `openMetro` (`metro.ts`), `Router` (`route.ts`), `search` and listings (`housing.ts`),
  `personas`, `opportunities` (`people.ts`), `RATES`, taxes, `Book` (`finance.ts`), `live`, `ensemble`, `locate`,
  disruption and intervention kinds (`life.ts`). The old `sim.ts`/`offers.ts`/`graph.ts` remain for the old UI.
- **Agents** (`src/agents`, `server`): providers, `runAgent`, `orchestrate`, roles, grounding, `Toolbox`,
  `bindToolbox`, mock toolbox, the Claude Code bridge mounted in `vite.config.ts`.
- **World** (`src/world`): `Orbit` with `fly`/`ascend`/`arrival`/`setDate`; `CityView` with `arrive`/`depart`;
  `createStreetLife`; terrain through `Ground`.
- **Geodata**: packs for seattle, dallas, nyc, sf, chicago; `npm run geo`.

### Wave 2 ownership

| Area | Paths | Owner |
|---|---|---|
| Decision engine | `src/model/optimize.ts`, `src/model/recovery.ts`, `src/model/cities.ts`, `src/agents/engine.ts`, `tests/model/optimize*.test.ts`, `tests/model/recovery*.test.ts`, `tests/agents/engine*.test.ts`, `scripts/bench.ts` | decision |
| Tax table | `src/model/finance.ts` (`RATES` and code that reads it), `tests/model/finance.test.ts` | tax |
| World | `src/world/**` except `scene.ts`, `tests/life/**` | world |
| Interface | `src/ui/**`, `src/main.tsx`, `src/*.css`, `index.html`, `tests/journey.spec.ts` | interface |
| Orchestrator | everything else, `src/world/scene.ts`, `tests/baselines/**` | orchestrator |

### Wave 2 contracts

- `src/world/scene.ts` (frozen, orchestrator-owned) is the only thing the interface hands to a city view:
  `SceneInput` and `SceneLabels`. `CityView` becomes `new CityView(input: SceneInput, labels: SceneLabels, compact)`
  and `render(renderer, input: SceneInput, w, h, stamp, delta)`. The 3D layer must not import the simulation
  (`sim.ts`, `life.ts`); the interface builds `presence`, `routes` and `places` from the engine.
- Decision engine exports (exact shapes are the owner's, these names and files are fixed so the interface can
  import them): `src/model/optimize.ts` → `explore(metro, base, options)` returning evaluated candidates, the
  Pareto front, a recommended point and why; `src/model/recovery.ts` → `recover(metro, scenario, options)`
  returning ranked recovery plans, each a list of interventions with its simulated outcome;
  `src/model/cities.ts` → the catalogue of cities (the three originals plus sf and chicago) with an `Offer`-like
  scenario each; `src/agents/engine.ts` → `createEngineToolbox(...)`, the real `Toolbox` over the engine.
- Vite 8 refuses a second dev server for one project: start yours with `--bypass-lock`.
- Dev ports: world 4322, interface 4325, decision 4326.

## Wave 3 — city realism

Waves 1 and 2 are committed (`3bcb324`): ten capabilities, `tsc` clean, 216 tests, 13 browser journeys. The globe
meets the bar. **The city does not**: read `…/scratchpad/orch/final/07-city-day.png` and `08-street-play.png`
before anything else. Seen honestly: the overview at 8:00 on a clear June morning is dark and grey; the ground is a
flat tint; facades are flat walls with black rectangles; vans are white boxes; trees are blobs; asphalt and
pavement have no texture. The brief says "incroyable et ultra réaliste" and "notre projet phare en matière de
spectacle visuel". Wave 3 closes that gap. It changes how the city looks, not what the product does: the
`SceneInput`/`SceneLabels` contract, the interface and the engine stay as they are.

**Bar.** A frame from the overview and a frame from the street camera should be mistaken, at a glance, for an
aerial photograph and for a current open-world game. Judge by the screenshot, not by the technique list.

### Wave 3 ownership (one owner per file)

| Agent | Paths | Mission |
|---|---|---|
| light | `src/world/city.ts`, `src/world/solar.ts`, `src/world/env/{lighting,sky,post,patch,profile,quality,astro}.ts`, `src/world/dev/**` | Exposure and grading for every hour (8:00 must read as a bright morning), sky and clouds, image-based light that contains the city (reflection capture so glass and paint reflect real surroundings), shadows, ambient occlusion, anti-aliasing, depth of field on the street camera, screen-space reflections on wet ground and water, aerial perspective, the arrival camera. Owns the frame budget. |
| buildings | `src/world/env/{buildings,landmarks}.ts`, new `src/world/env/facade*.ts` | Facades that hold up at street level: interior mapping behind real glass, floors, mullions, spandrels, storefronts and entrances at ground level, material classes by building type and city (brick, stone, concrete, curtain wall) with procedural normal and roughness detail, lit windows at night with believable occupancy, roofs. Low-rise roofs take the aerial photograph through `orthoColor`. |
| ground | `src/world/terrain.ts`, `src/world/env/{land,trees,noise,imagery}.ts`, `src/model/world.ts` (additive optional fields only), `scripts/geo/**`, new files in `public/geo/**`, `public/geo/SOURCES.md`, `tests/geo/**` | Real aerial imagery as the ground: a three-level clipmap per city from USGS NAIP (public domain), about 5.7 km, 23 km and 80 km, built by the reproducible pipeline; ground shading that moves from photograph (from above) to procedural detail (up close); water with waves, reflections and shorelines; trees with real foliage and species variety; the city edge and the regional ring during the arrival. |
| street | `src/world/life/**`, `src/world/transit.ts`, `tests/life/**` | Everything at eye level: vehicles with real body shapes, clear-coated paint, glass, wheels and lamps (cars, vans, buses, trains, bikes); road surfaces with asphalt detail, wear, markings, crossings, kerbs with height, paved sidewalks; street furniture; people; signals; rain and wet surfaces. |
| orchestrator | everything else: `package.json`, configs, `src/world/scene.ts`, `src/world/env/ground.ts`, `src/ui/**`, `src/model/**` except `world.ts`, `tests/journey.spec.ts`, docs | Integration, verification, the ten-capability audit. |

### Wave 3 contracts

- **Imagery** (`src/world/env/imagery.ts`, owned by ground, signatures frozen). `orthoGLSL` declares
  `vec4 orthoColor(vec2 worldXZ)`: linear RGB of the aerial photograph at a world position and a coverage alpha
  (0 where there is no imagery, including while textures are still loading and in a city without a pack).
  `imagery(world, env, compact)` loads the textures and adds its uniforms, all prefixed `ortho`, to the shared
  `env` record; `scenery()` calls it before any material is built. Every consumer blends by the alpha and must look
  right at alpha 0. The file exists today as a stub that returns alpha 0.
- **Environment light.** `light` keeps `scene.environment` current. Everyone else uses three's lit materials
  (`MeshStandardMaterial`, `MeshPhysicalMaterial`) through `patch()` or plain, and gets reflections from it; no
  private sky-gradient stand-ins once it is there.
- **`patch()`** (`env/patch.ts`, light) stays source-compatible; additions are optional fields.
- **Exports used across owners stay source-compatible.** New parameters are optional and last. If you need a
  change in a file you do not own, say so in your report with the exact edit; do not make it.
- **Data.** NAIP is fetched from `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage`
  (`bbox` in lon/lat, `bboxSR=4326`, `imageSR=4326`, `format=jpg`, `f=image`, and `adjustAspectRatio=false`, without which the service widens the box to square degrees and the image is misregistered; probed from this machine, returns a
  1024² JPEG of downtown Seattle). The local frame is linear in lon/lat (`local()` in `src/model/offers.ts`), so an
  image requested on the patch's lon/lat box aligns with world metres. Requests carry nothing but a bounding box.
  Record source, date and licence in `SOURCES.md`. The existing 15 binary files of the three original cities must
  stay byte-identical; the app must still run with every imagery file missing.
- **Known traps.** Aerial photographs have baked shadows and leaning towers: do not project them onto tall roofs,
  and tone them so they do not fight the dynamic sun. Imagery over open water may be missing or noisy: use the
  water mask. Three synchronised cities share GPU memory: `compact` views take a lower level.

### Wave 3 rules

- Shared tree, same rules as before: no state-changing git, no `npm install`, no `npm run build`, no `npm run e2e`.
  Vite needs `--bypass-lock`. Ports: light 4331, buildings 4332, ground 4333, street 4334. Scratchpad:
  `/private/tmp/claude-501/s/272905863447/scratchpad/<agent>/`.
- Look at your work on the GPU: Chrome through Playwright, `channel: 'chrome'`,
  `args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']`, 1440×900, DPR 1. Take the same shots
  before and after and read both: Seattle overview at 8:00, 13:00, 19:45 and 22:00; street camera at 8:32, clear
  and rain; the arrival mid-flight; New York and Chicago overview; `?view=parallel`. Another agent's half-finished
  shader may break the page for a minute: wait and retry before concluding it is yours.
- Performance floor, measured, on the reference machine: one city ≥ 55 fps, three synchronised cities ≥ 30 fps,
  no hitch above 100 ms after the first second. First city view ready in under 4 s on a warm cache; imagery
  streams in afterwards without a pop (fade).
- `npx tsc --noEmit` clean on your paths, your tests green, `tests/engine.test.ts` untouched. No runtime
  dependency added. No check weakened. Three rounds at most on one failing check, then report.
- Report format as above, with before/after screenshot paths and the measured frame rates.

## Wave 4 — people, vehicles, night street, hidden bugs, the film

Waves 1 to 3 are committed (`b8b91c2`): ten capabilities, `tsc` clean, 236 tests, 13 browser journeys, 60/60/30 Hz.
From the air the city now reads as an aerial photograph. **At eye level it does not hold yet**: read
`docs/media/street-rain.png`, `docs/media/city-night.png` and
`/private/tmp/claude-501/s/272905863447/scratchpad/orch/wave3/08-street-play.png`, `15-*.png` first. Seen honestly:
car bodies are faceted, people are simple figures, the street at night in rain is dim, rainy overviews of New York
and Chicago are grey with small dark specks. The reader of this repository is a recruiter or a senior engineer:
the picture must hold at a glance and the code must hold under review.

**Bar.** A street-camera frame, paused anywhere, should stand next to a frame from a current city game without
the people or the vehicles giving it away. Everything stays generated in code (no downloaded model, texture or
asset pack, no new runtime dependency): that is part of what the project demonstrates.

### Wave 4 ownership (one owner per file)

| Agent | Paths | Mission |
|---|---|---|
| people | `src/world/life/{humans,figure,rig,people,crowd,traveler}.ts`, `src/world/life/dev/people.ts`, `tests/life/crowd.test.ts`, new `tests/life/people*.test.ts` | Pedestrians and the traveller that read as people: believable proportions and silhouettes, clothing with folds and layers, hair, hands and feet, bags, phones, umbrellas in rain, walking with planted feet and weight, standing, waiting, sitting, boarding; variety of build, age, skin tone and dress by city, hour and weather; levels of detail and instancing inside the frame budget. |
| vehicles | `src/world/life/{body,kit,vehicles,fleet,traffic,demand}.ts`, `src/world/transit.ts`, `src/world/life/dev/models.ts`, `tests/life/{vehicles,traffic}.test.ts`, new `tests/life/transit*.test.ts` | Vehicles without facets: smooth shaded bodies with deliberate creases, panel gaps, wheel arches, tyres and rims, glazing with a cabin and occupants, lamps, plates, mirrors; cars, vans, pickups, buses, trams, trains, bikes and scooters; brake, indicator and head lamps that follow the microsimulation; tests for tram and bus geometry and for per-frame attributes (review nit 13). |
| street | `src/world/life/{index,streetscape,surface,layout,props,weather,materials,uniforms,roads}.ts`, `src/world/life/dev/{stage,harness}.ts`, `tests/life/{street,roads}.test.ts`, `tests/life/fixtures.ts` | The street itself, above all at night and in rain: lamp light that actually lights the road and the people, storefront and window spill, signs, signals, wet asphalt with stretched reflections, puddles, rain that reads at every distance; props; the cause of the dark specks on rainy overviews; review nits 10 (clear coat default on props) and 11 (per-frame allocations in `life/index.ts` and `nearestLamps`), the PMREM leak in `dev/stage.ts`. |
| world | `src/world/city.ts`, `solar.ts`, `terrain.ts`, `orbit.ts`, `overlays.ts`, `src/world/env/**` except `ground.ts`, `src/world/dev/**`, `src/world/globe/**` | The world around the street: the overview in rain and at night (no grey veil, no crushed blacks), water, sky and clouds, roofs and rooftop detail, distant skyline, animated trajectories, the descent from orbit; review nits 8 (screen-space derivatives inside non-uniform control flow in `facadeShader.ts` and `land.ts`), 9 (dead reference counting in `trees.ts`, unused `ready`/`mean` in `imagery.ts`) and 11 (per-frame allocations in `city.ts`). Owns the frame budget. |
| hunt-engine | `src/model/**` except `world.ts`, `src/agents/**`, `server/**`, `tests/model/**`, `tests/agents/**`, `scripts/bench.ts` | Find the bugs nobody has seen in the engine, the optimiser, recovery, finance, routing, the agent runtime and the bridge. Property tests with seeded generators, differential tests against brute force, invariants (ledgers reconcile, fronts are non-dominated, recovery never makes things worse), hostile inputs. Every bug gets a failing test first, then the fix. |
| hunt-ui | `src/ui/**`, `src/main.tsx`, `src/*.css`, `index.html`, `tests/journey.spec.ts` (additions only), new `playwright.cross.config.ts` | Use the product like a hostile user in Chrome, Firefox and WebKit: every panel, the profile and opportunity builders with extreme values, persistence and corrupt storage, resize, phone layout, keyboard only, reduced motion, no WebGL, slow worker, rapid switching between cities and views. Fix what breaks, add a journey for it. |
| score | new `film/score/**` | The film's original music, synthesised in code, cut to `film/STORYBOARD.md`. |
| orchestrator | everything else: `package.json`, configs, `src/world/scene.ts`, `src/world/env/ground.ts`, `src/model/world.ts`, `film/STORYBOARD.md`, docs | Direction, integration, verification, the film, the release. |

### Wave 4 contracts and rules

- Shared tree, same rules as waves 1 to 3 (no state-changing git, no `npm install`, no `npm run build`, no
  `npm run e2e`; Vite needs `--bypass-lock`). Ports: people 4341, vehicles 4342, street 4343, world 4344,
  hunt-ui 4345 and 4346. Scratchpad: `/private/tmp/claude-501/s/272905863447/scratchpad/<agent>/`
  (`street4` and `world4` for street and world).
- Exports used across owners stay source-compatible; new parameters are optional and last. `materials.ts`,
  `uniforms.ts` and `LifeContext` belong to street: people and vehicles keep their own materials in their own
  files and call the shared helpers as they are. If you need a change in a file you do not own, send the exact
  edit to the orchestrator (`SendMessage` to `main`) and carry on with what does not depend on it.
- The lamp contract stays: street-life shaders read the six nearest lamps from the `lifeLamp` uniforms; additive
  decals use `glow` from `materials.ts` so they never write the mirror mask in the HDR target's alpha.
- Look at your work on the GPU, before and after, same shots: Chrome through Playwright (`channel: 'chrome'`,
  `args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']`, 1440×900, DPR 1). Street camera at 8:32
  clear, 13:00, 19:45, 22:00 clear and 22:00 rain, in Seattle and New York; the follow camera; the overview at
  22:00 in rain; `?view=parallel`. Another agent's half-finished shader may break the page for a minute: wait and
  retry before concluding it is yours.
- Performance floor, measured on this machine with `scripts/profile.mjs` logic on your own port: one city
  ≥ 55 Hz in overview and street, three synchronised cities ≥ 30 Hz, no hitch above 100 ms after the first second.
- `npx tsc --noEmit` clean on your paths, your tests green, `tests/engine.test.ts` untouched, no check weakened,
  three rounds at most on one failing check. Report format as above, with screenshot paths and measured rates.

## Wave 4b — the interface, as a design problem

The owner's instruction: work on the design with the rigour of a mathematical problem and remove the slop
everywhere. Slop here means a decision nobody made: a size, a radius, a colour, a border or a sentence that is
there because it was the default. The method is the one used for the engine: state what must be true, measure
what is, derive the system from a few rules, then enforce the rules with checks so they stay true.

**What the interface is for.** The 3D world is the hero. The interface is an instrument for reading one simulated
life on top of it, and for comparing lives. The reader decides in ten seconds whether this is serious work.
Three things must therefore be true on every screen: the world is unobstructed and legible; the one number or
action that matters at that moment is found without reading; nothing on screen needs an explanation of itself.

**Measured state before this wave** (`src/base.css`, `src/studio.css`, screenshots in
`/private/tmp/claude-501/s/272905863447/scratchpad/orch/wave3/`: `01-landing`, `10-*`, `11-ask`, `12-parallel`,
`20-*`, `21-*`, `22-*`).
1. *No type scale.* Nine text sizes between 9.5 and 14 px in half-pixel steps (13, 12.5, 12, 11.5, 11, 10.5, 9.5,
   13.5, 14 px, about 140 declarations). Hierarchy is carried by nothing; most text is small grey on black.
2. *One shape for every meaning.* 23 fully rounded pills: persona chips, view tabs, buttons, map labels, the stat
   strip, suggestions, the zoom cluster. Selection, navigation, action and annotation look alike, and "selected"
   has three grammars (white fill, cyan outline, cyan radio card). Ten other radii appear once or twice.
3. *Boxes inside boxes.* Bordered cards inside a bordered panel inside a bordered frame (the Money stat grid, "Why
   cash dips", "Synthetic listings", Filters, the provider cards).
4. *Colour without roles.* Cyan is the route, the selection, the chart, a link and the position dot. Orange and
   cyan ticks on the timeline have no legend. Pink exists only for lives B and C. The checkbox is browser blue.
5. *Collisions.* The home marker covers the "C" of "Capitol Hill". The playhead covers the timeline labels
   ("M|rning", "N|ght"). Zoom icons vanish on a bright scene. The view tabs jump sideways when a panel opens. The
   parallel-lives table is cut by the fold. Map labels are heavy black pills that sit on what they name.
6. *Copy about the machinery, not the life.* "AI-powered life and opportunity simulation engine"; "Four agents —
   Housing Scout, Life Planner, Recovery and Narrator — answer through the simulation engine's tools"; "Score: 40%
   rent, 30% commute, 15% space per person…"; a disclaimer box as the first thing in Find a home.
7. *The landing is a form under a headline.* Five chips, a button, a segmented control, a list and another button
   compete under the one strong line; the arcs between cities on the globe mean nothing.
What already has character and stays: the Bodoni italic clock and titles over the world, the restraint of the
dark ground, the honesty of the disclaimers (their place changes, not their content).

**The system to derive and enforce.** The design agent writes it down in `docs/DESIGN.md` (short: each rule with
its reason) and implements it as tokens; these are the constraints it must satisfy, not suggestions.
- *Type.* One scale of at most seven sizes with a stated ratio, each with one line height and one use; two
  weights; Bodoni italic only for the editorial moments (clock, screen and panel titles), Inter for everything
  else, tabular figures wherever numbers align or change, Plex Mono only for codes. Body text ≥ 13 px.
- *Space.* One 4 px base; a closed set of steps; every gap in the product is one of them.
- *Shape.* At most three radii, each with exactly one meaning, written down (for example: control, surface,
  circle). A shape never means two things; "selected" has one grammar across the product.
- *Surface.* Two levels only: the world, and one surface over it. No border inside a surface: group by space and
  hairlines. A card exists only for a thing the user picks up (a home, a plan, a life).
- *Colour.* A neutral ramp; one accent with one meaning (the traveller: position, route, now); selection is
  expressed without the accent; semantic colours only on figures that carry that judgement; a chosen, colour-blind
  safe categorical set for lives A to D, used identically for route, timeline row and table column. Text contrast
  ≥ 4.5:1 (≥ 3:1 for large text and essential graphics), measured.
- *State.* Default, hover, pressed, selected, focus-visible and disabled defined once per control family; keyboard
  focus always visible; targets ≥ 40 px (≥ 44 px on the phone layout).
- *Motion.* Two durations and one easing; nothing bounces; reduced motion respected; opening a panel moves no
  control that the pointer may be travelling to.
- *Annotation on the world.* Labels never overlap a marker or each other at any camera position (collision
  resolution, leader lines when displaced), and stay legible over bright and dark imagery.
- *Charts.* Axes and units legible, direct labels over legends, the uncertainty band named on the chart, zero
  visible, colour by role (the `dataviz` skill has the method).
- *Words.* Plain sentences about the life, sentence case, figures with units, no em-dash chains, no adjective that
  a competitor could also print. How a figure is computed sits behind a disclosure next to the figure; a
  disclaimer sits where the claim is made.
- *First screen.* One idea and one action; the globe is the control (a city is chosen on it).
- *Phone.* Designed, not squeezed.

**Checks that keep it true.** A test parses the stylesheets and fails on any font size, radius, spacing or colour
that is not a token. A browser check measures, on every screen and state: contrast of every text node against
what is behind it in the chrome, target sizes, overlap between world labels and markers along a camera sweep,
and layout shift when panels open and close. Before/after screenshots of every screen and state, read one by one.

| Agent | Paths | Mission |
|---|---|---|
| design | `src/ui/**`, `src/main.tsx`, `src/*.css`, `index.html`, `public/*.svg`, `tests/journey.spec.ts` (selectors that must change and additions; never a weaker assertion), new `tests/design/**`, `docs/DESIGN.md` | Derive the system above, implement it on every screen and state, enforce it with the checks. Ports 4347 and 4348, scratchpad `…/scratchpad/design/`. |

`hunt-ui` starts after this agent delivers, on the final interface.

## Wave 4c — reduction

The owner's judgement of wave 4b, and it is right: the system is coherent but the screen still talks too much.
The bar is the calm of Apple's and Airbnb's products: clean, clear, air around few things, almost nothing to read,
and still obvious what to do. Wave 4b made every value a decision; wave 4c removes what does not need to be there.

**Measured on the city screen with the Day panel open (`design/after/panel-day.png`).** Nine zones carry text at
once: a top band (wordmark, city, role line, three figures with labels, three labelled buttons), a rail of eight
labelled items, three lines over the world (place and date, clock, activity), a panel that opens with four
sections before the schedule, a row of five labelled camera buttons, a tape with words inside its segments and five
words under it, a date block, a weather line and the map credit: about 140 words before the user has asked for
anything, with the date written twice and the day's summary written three times.

**Rules of the reduction** (added to `docs/DESIGN.md`, each with its reason and its measure):
- *Show, then tell, then explain.* A figure or a picture first; a label of one to three words; a sentence only where
  a decision needs it; a paragraph never on the first view of anything. What explains (how it is computed, why it
  dips, what is modelled) lives one tap away, next to the thing it explains.
- *One hero per surface.* Each panel opens on one thing at a size that says so (a key figure at 28 px or more, or
  one sentence of at most twelve words), then at most three rows or one chart. The rest is below a clear "More".
- *Nothing twice.* A fact appears once on a screen (the date, the day's cash, the place).
- *Words budget, measured in the audit.* Words visible at rest: city screen with no panel ≤ 25; with a panel open
  ≤ 70; landing ≤ 45; parallel lives ≤ 80 above the fold; each phone screen ≤ 40. Numbers and units do not count,
  words inside the world's labels do.
- *Icons carry navigation; words carry meaning.* Navigation that is used constantly is icon-first with its name on
  hover, focus and selection (and always as the accessible name); a label stays where an icon alone would be a
  guess.
- *Air.* Fewer rules and no boxes: space separates. Larger body and figures, wider margins, a panel that is not
  filled to its edges. Re-derive the type and space tokens for it rather than patching sizes.
- *The first minute explains itself.* On arrival in a city the world is clear, Play is the one obvious action, and
  nothing asks to be read. The ten capabilities stay one action away and discoverable by a first-time visitor.
- *Honesty stays, in fewer words.* "Fictional", "synthetic" and "modelled" remain as one-word marks where the claim
  is made, with the full statement behind one "About the data" entry. Nothing that tells the user what is not real
  may disappear.

**Direction per screen (the design agent may do better, not less).**
- City, at rest: the world, the clock and what you are doing, a slim icon rail, Play and the day's tape without
  words in it, one quiet credit. The top band becomes a place (city, tap to change opportunity) and two or three
  icon actions; the role line and the three figures leave the frame for the surfaces they belong to.
- Day: one line for the day, then the schedule as time and title only (legs and durations on expand). "How you
  live", "Next day with" and "How this day is made" go behind one "Change this day".
- Home: the count and the commute limit as the hero; rows of one line and a price; the action appears on the
  selected row; the model's weights and the disclaimer behind a disclosure.
- Money: cash on day 90 as the hero with the lowest point under it; the chart annotated at its three events
  (arrival costs, first paycheck, back above zero) instead of the paragraph; breakdown and assumptions on demand.
- Optimise, Recovery, 90 days: the action or the outcome first, the method on demand.
- Ask REACH: the question field and three suggestions; who answers is a small selector, not four explained cards.
- Parallel lives: the three worlds and the table; the two long sentences become differences in the table.
- Landing: headline, one line, the city choice, the offers, who you are in three words with Edit, one short mark
  for what is illustrative.
