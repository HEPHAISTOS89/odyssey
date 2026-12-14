# Engineering Odyssey, powered by REACH

Odyssey answers one question: *what would my life actually be if I took this opportunity?* It does that by
simulating the life, not by scoring the offer. This document says how each part works, what was measured, and where
the model stops. Numbers are from one Apple M2 Pro on Node 24.14.1 and Chrome 158 at 1,440 × 900, device pixel
ratio 1, on 12 December 2026; they are measurements of this build, not guarantees.

About 34,000 lines of TypeScript, 216 unit and property tests, 13 browser journeys. No runtime dependency beyond
React, Three.js and an icon set.

## The shape of the system

```
scripts/geo      OpenStreetMap + terrain tiles  →  reproducible city packs (public/geo)
src/model        the engine: routing, housing, people, finance, daily life, hazards, optimiser, recovery
src/agents       providers, tool loop, roles, grounding check, the engine toolbox
server           loopback static server and the Claude Code bridge
src/world        globe, city renderer, street life, the hand-over between them
src/ui           the interface: one state model for "a life" and for parallel lives, a worker for heavy work
```

The rule that holds it together: **the engine computes, everything else asks.** The interface never derives a
number; the 3D layer never imports the simulation (it receives one `SceneInput` per frame); an agent can only learn
facts by calling tools that run the engine.

## Geospatial computing

`scripts/geo` turns a longitude and latitude into a city pack: noded street graph, building footprints with
heights, water, parks, a 5.7 km terrain grid, an 80 km regional grid with a water mask and a land-cover picture, a
road class for every street, and up to 600 named places. Tiles are cached, fetching is rate-limited, and an offline
rebuild of all five cities is byte-identical. Regenerating Seattle from scratch gives 390.8 km of road against
388.9 km in the original hand-made file, identical building counts and height quantiles, and 8.075 km² of water in
both. Road classes match the pipeline's own geometry for 99.7 % of streets or more.

Tests feed the pipeline flipped and shifted grids and require them to fail: Capitol Hill must be higher than Lake
Union's shore, Puget Sound and the Hudson must be flat at sea level, the Cascades must be east of Seattle.

**Routing.** Any node can be an origin or destination: shortest-path trees are grown lazily and cached, so 300
candidate homes cost almost nothing (a warm journey is about 3 µs; the commute time from every listing to the
office takes 0.4 ms for street modes and 7.6 ms for transit). Six means, with time-dependent transit. Walking speed
follows Tobler's hiking function on the real terrain and cycling a power balance, so Capitol Hill to South Lake
Union is 24 minutes on foot downhill and 30 back up. Isochrones are nested as the time budget grows (tested).

*Limits:* the street graph is undirected, with no turn restrictions or grade separation. Transit is two authored
lines per city, not a GTFS feed.

## Simulation engineering

`live(metro, scenario)` simulates N days for a persona, an opportunity, a home, a way of moving, a lifestyle, and
any list of disruptions and interventions. A 90-day run takes **0.82 ms** (median), which is what makes the
optimiser and the planner possible.

- **Daily life** is an activity schedule: every day is an ordered list of activities covering exactly 1,440
  minutes, each at a real place, each movement a routed journey.
- **Money** is an integer-cent ledger with pay periods, withholding, deposits, fees and utilities. It reconciles to
  the cent for every persona under every disruption (tested, and fuzzed over 21,000 random scenarios).
- **Randomness is counter-based.** A draw is a function of (seed, channel, day), so changing the plan never changes
  the weather, and run *i* of two plans is a matched pair.
- **Unexpected events** can be sampled per seed from stated annual rates, which gives an honest uncertainty band
  instead of one that only reflects the weather.

**Taxes.** One table holds every rate with its year, source and confidence. On 12 December 2026 the federal
brackets, deductions and wage base, New York State and City schedules, Illinois income tax, California SDI and the
payroll programmes were read on official pages. That check found one wrong rate and three structural errors, now
fixed and pinned by hand-computed tests: New York's benefit recapture was missing, married nonresidents used the
wrong schedules, and the Additional Medicare threshold ignored filing status. The model agrees with New York's
official worksheet to within $0.98 from $1,000 to $30 million.

*Limits:* California's 2026 standard deduction and exemption credit are derived from the 2025 amounts, not read
(its brackets were read on the tax board's published schedules and are tested against them to the cent). Texas
deposit rules and Chicago's ordinance are unverified. No credits (EITC, Child Tax Credit), no part-year residency;
New York City resident tax is applied to anyone living there. Household members other than the persona have no
schedule of their own. Hedonic rents and living costs are authored, not fitted.

## Optimisation algorithms

`explore` searches homes × means × departure × lifestyle, a space of about 1.3 million plans per city, for the
Pareto front over five objectives: money kept, travel time, wellbeing, space, and a cash cushion measured as the
10th percentile of the lowest balance across matched seeds.

1. **Exact pruning without simulating.** Rent, the move-in outflow and a zero-wait commute bound three objectives;
   a test checks the bounds against simulated plans.
2. **NSGA-II** with constrained domination, crowding, and a mutation that moves a home to a spatial neighbour.
3. **Control variates** estimate the risk objective while screening; **refinement** then simulates every front
   member, and anything that could still dominate one, on all seeds. No returned plan is dominated by any evaluated
   feasible plan (tested).

On a 1,704-plan subspace where enumeration is possible, about 310 evaluations reach **97.5–98.6 % of the exhaustive
hypervolume**; random search with the same budget reaches 95–96.7 %. One city takes **0.96 s**.

Preferences are learned from pairwise questions ("which of these two lives?") chosen for information gain, with a
posterior over trade-off weights. The response model is authored, not fitted to people.

`recover` is a beam search with branch-and-bound over sequences of up to three interventions, never acting before
the disruption could be known. It returns minimal, genuinely different plans with their simulated outcome, and says
so when nothing searched fully fixes the problem. **128 ms** per disruption.

![The recommended plan and the Pareto front it comes from](docs/media/optimise.png)
![A setback injected on a chosen day, and the plans that restore every goal](docs/media/recovery.png)

## Agent engineering and applied AI

Four roles (Housing Scout, Life Planner, Recovery, Narrator) share one runtime: schema-validated tool calls, step,
token and time budgets, abort, repair of malformed output, and a trace of every step that the interface renders
live. Eleven tools expose the engine; results carry ids that resolve back to engine objects, so an agent's
suggestion can be applied to the life with one action.

**Grounding.** Every number in a final answer must appear in a tool result of that run (with unit conversions only
where the field's kind allows it) or in the request. An ungrounded answer gets one revision, then is reported.

In a recorded run on Claude Haiku through the local bridge, "find me a home in Seattle under $1,800 within 30
minutes of work and tell me what I would save" took 6 model calls and 45 s. The first answer contained an invented
"10 %"; the runtime rejected it, and the revision had 35 of 35 numbers grounded.

Four providers sit behind one interface: a deterministic local planner, the Claude Code bridge, Anthropic's API and
any OpenAI-compatible API. A security review of the bridge found that `@path` mentions in a prompt made the CLI
attach local files even with tools disabled; it is closed and covered by a test.

*Limits:* the Anthropic and OpenAI-compatible providers are verified against local stub servers, not the live
services. A loopback bridge cannot tell the browser from another local program.

## Real-time 3D

**Globe.** Each pixel ray-traces an exact sphere. The atmosphere is a Bruneton/Hillaire-style model with baked
transmittance and multiple-scattering tables and single scattering marched per pixel; the sun and stars are placed
from the date. NASA Blue Marble, Black Marble and GEBCO relief at 8K. The descent is one camera move from orbit to
2.4 km above the city.

**City.** Each view renders to its own HDR target with cascaded and atlas shadows, ambient occlusion on indirect
light, bloom on real emissive energy, screen-space reflections on wet ground and glass, depth of field on the street
camera, GPU-metered auto-exposure and an AgX tone curve with a look per hour. The sun and moon are computed for the
city's latitude, longitude and date. A cube probe captured above the point of interest, one face per frame, is
prefiltered into the scene's environment, so glass, paint and water reflect the city itself and not a sky gradient.

**Ground.** Public-domain USGS NAIP aerial photography is draped on the real terrain as a three-level clipmap:
5.7 km at 1.4 m per pixel, 23 km, and the 80 km region. The pipeline (`scripts/geo/ortho.ts`) fetches lossless
tiles once into a cache, fills holes, and encodes with a baseline JPEG encoder written for the project (no new
dependency); an offline rebuild is byte-identical. Footprints from OpenStreetMap land on the photograph's edges
within 0 to 3 pixels in all five cities (Seattle is asserted by a test). The photograph is re-toned so its baked
shadows do not fight the computed sun, normalised per city so pale cities are not blown out, replaced by the water
shader under the water mask, and handed over to procedural paving, asphalt and grass at street level, where photo
texels would be metres wide. Tree crowns are leaf cards with wind and light through the leaves, planted where the
near-infrared band shows canopy. The descent from the globe uses the same photograph, so the hand-over keeps its
colours.

**Buildings.** Real footprints and heights. Each wall gets its own storey and bay grid, windows with depth (reveals,
frames, sills, lintels), a lit room behind the glass, and one of seven material classes chosen per city: curtain
wall, brick, precast, stone, siding, stucco, metal panel. Street level has shopfronts, awnings and lobbies; at night
offices light by floor and homes by room. Low roofs take the aerial photograph; towers never do, because tall
buildings lean in aerial photos.

**Street life.** A lane graph with an Intelligent Driver Model: vehicles keep headways, queue at 408 signalised
junctions in Seattle, and never pass a red (tested), with a sane fundamental diagram (flow peaks near 1,200
vehicles per hour per lane). Vehicles are single closed surfaces generated from profile curves, with normals taken
from the surface function rather than the mesh, so a body shades smoothly at any triangle count (about 5,600 close,
1,700 middle) and creases only where one is drawn: shoulder line, belt, bonnet edge. Arches are cut with a rolled
lip; lamps, grilles and plates are projected onto the finished surface; cabins have seats and a driver; brake,
indicator and running lamps follow the microsimulation through one pure function. Pedestrians are skinned figures
on a small skeleton with a gait solved so that a planted foot stays planted (tested to 3 mm), clothing as separate
shapes with ease rather than colour on the body, and a wardrobe that follows city, hour and weather; a close figure
costs 9,700 triangles and at most six are close at once. Roads carry worn paint, cracks, patches, manholes, kerbs
and gutters; pavements have slabs, furniture and tactile pads.

**Night and rain.** Lamp light is computed inside the street shaders instead of as scene lights, which removed 9 to
20 ms that eight lights were costing every material in the city. The eight nearest lamps are evaluated per pixel
with a roadway light distribution and a highlight stretched toward the viewer, which is what draws the long streaks
on wet asphalt; every other lamp, and the light spilling from ground-floor frontages, is accumulated into a 1024²
light field around the camera that all street materials and the rain sample. Rain is lit by the lamps it falls
past.

**Hand-over.** The city's first frame takes the globe's last camera, sun, tone curve and haze, then the two
canvases cross-fade.

| View | Frame submissions per second | 95th-percentile gap |
|---|---:|---:|
| One city, overview | 59 to 60 | 18.5 ms |
| One city, street | 60 | 19.4 ms |
| Three synchronised cities | 30 (capped at 30 by design) | 35.9 ms |

These count submissions in headless Chrome on the production build (capped at 60), not displayed frames, and not a
phone. The city view shows its first frame 1.6 to 2.1 s after a warm load; the photograph has faded in by 3.8 s.

![The descent, a few seconds before the hand-over from the globe to the city](docs/media/arrival.jpg)
![Seattle at golden hour, a frame of the product film](docs/media/golden.jpg)
![Seattle, Dallas, New York and Chicago after dark on one clock, a frame of the product film](docs/media/four-cities.jpg)

*Limits, plainly:* from the air the city reads as a photograph; at street level it is a stylised real-time scene,
and it is all generated in code. Vehicles have simplified styling; people read as people at street distance and as
simple figures within a few metres (plain faces, no cloth simulation); there is no photogrammetry. Aerial
photographs carry their own
shadows and leaning towers, softened but not removed. The middle imagery level (11 m per pixel) is soft from low
cameras just outside the central 5.7 km. The reflection probe is captured from one point. Anti-aliasing is
multisampling only, so thin geometry can shimmer in motion. The cross-fade from the globe to the city matches pose
exactly but still steps from soft to sharp. A mode using
Google's photorealistic 3D tiles was considered and not built: no key was available to verify it.

## The interface as a system

The interface was rebuilt by the method used for the engine: measure, derive a small system, enforce it. Measured
first: 23 font sizes with no scale, 17 corner radii, 62 colour literals, one pill shape meaning button, tab, label
and selection alike, 79 texts under the contrast threshold, 211 overlaps between labels on the world along a camera
sweep, 32 controls that jumped when a panel opened. Derived ([docs/DESIGN.md](docs/DESIGN.md), each value with its
reason): seven type sizes on a 1.2 ratio, eight spacing steps on a 4 px base, three radii with one meaning each,
two surface levels, one accent with one meaning (the traveller: position, route, now), one grammar for selection,
and a loudness order (the primary action, then selection, then everything else). Enforced: a test parses the
stylesheets and fails on any size, radius, gap or colour that is not a token; a browser audit measures contrast
(lowest now 6.16:1), target sizes (40 px, 44 px on a phone), label overlaps (0 in the sweep) and layout shift (0)
on every screen. Labels on the globe and the city are placed every frame by a small collision solver with leader
lines. The colours of parallel lives were searched for separation under colour-vision deficiency across all pairs.

## Verification

Each layer was built behind a written contract with its own tests, then verified together: `tsc` clean, 275 tests,
the production build, 16 browser journeys that fail on any page error, console error or third-party request, run in
Chrome, Firefox and WebKit, a pass in mobile Safari on the iOS Simulator, and a walk through the built product on
the GPU. Mutation checks were used where a test could pass for the wrong reason
(a one-cent ledger error, a flipped terrain grid, a tax rate off by a rounding step).

The realism pass was then read by a reviewer with no view of its authors' reasoning. It found thirteen defects that
no test caught, at the seams between new subsystems: a per-instance paint attribute written every frame but never
flagged for upload, additive light decals that switched wet-road reflections off by adding to the alpha that marks
mirrors, lamp pools hidden for lamps that were not lit, a reflection probe and an exposure meter that froze under
reduced motion because they ran on the animation clock, a tram that built wheel wells 100 m from itself, and a tile
cache that could turn one failed request into a permanent hole. Those were fixed and the whole verification rerun;
the rest (derivatives taken inside branches, per-frame allocations, an unused reference count) were closed in the
following pass.

Then a fresh-context agent was given one instruction: find what nobody thought of. It wrote seeded property tests
(3,000 random lives whose ledgers must reconcile to the cent; fronts that must be non-dominated against brute
force over 5,616 plans; a router checked against an independent Dijkstra on 3,600 pairs; recovery that must never
be worse than doing nothing) and fed every boundary hostile values. It found thirteen bugs, eight of them ones a
user would have acted on: a year-end tax estimate that counted only the first tax year's wages against all
withholding, so a season starting in January showed every withheld dollar as a refund; a salary paid per scheduled
day, so a three-day week paid 60 % of it; a current plan never checked against the optimiser's hard rules; a
recovery plan labelled "improves" while breaking a goal that doing nothing kept; a local planner that read
"$2,000 keeping…" as two million; two parsers that a malformed model reply could freeze for seconds. Each has a
test that failed first. California's 2026 brackets, until then derived, were read on the tax board's published
schedule and are now tested against the tax it prints at every floor.

Two bugs were found by looking rather than by testing. Small black specks on rainy overviews came from the point
sprites of distant car lamps: their falloff `1 − d²` goes negative in a sprite's corners and to about −3 where a
multisample falls outside a 1.6 px point, and an additive blend then subtracts light. One `max(…, 0)` removed
them; the evidence was a speck detector showing 121 of 233 specks within 2.5 px of a projected car, against 3 for
the same specks shifted sideways. And mobile Safari could not enter the product at all: the landing was a scroll
container with `pointer-events: none`, so a swipe on empty space went to the globe canvas underneath, which has
`touch-action: none`. Chromium's phone emulation scrolled it happily. A journey now checks the touch path.

Last, the product was handed to two scripts written to break it. An exploratory crawler (`scripts/qa/crawl.mjs`)
opens every screen, acts on every control it finds and on those that appear after an action, feeds fields hostile
values, and after each action checks that there is no page or console error, no failed or outside request, no
"NaN" or "null" on screen, no blank or over-wide page and nothing left busy: 3,596 actions on 16 screens in Chrome
and 1,961 at phone size. It found a comparison screen that could open empty from the landing and an assumptions
table that printed raw JSON; both are fixed. A second script (`scripts/qa/stress.mjs`) plays 25 scenarios a
crawler cannot think of: six kinds of corrupt saved session, ten addresses nobody should type, reloads in the
middle of the descent, forty panel switches in a row, ninety-five days forward and back, every width from 1920 to
320 px, keyboard only, reduced motion, text at 200 %, and two checks that one figure is the same figure on every
screen that shows it. The crawler never calls a model: requests to the local bridge are blocked.

Not verified: physical phones, a weak GPU, and the two hosted-API providers against their live services.
