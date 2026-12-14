# Odyssey · the interface as a system

The 3D world is the hero. The interface is an instrument for reading one simulated life on it, and for comparing
lives. Three things must be true on every screen: the world is unobstructed and legible; the one number or action
that matters is found without reading; nothing on screen needs an explanation of itself. Every value below exists in
`src/base.css` as a token, and `tests/design/tokens.test.ts` fails on any size, radius, gap or colour that is not one.
`tests/design/audit.ts` measures the rest in a real browser.

The identity is one contrast: **Bodoni Moda italic for moments** (the clock, the title of a screen or panel, the
city's name) against **Inter for the instrument** (everything you read to decide). The editorial serif is rare, so
when it appears it says "this is the moment"; the sans is quiet and exact.

## Type

| Token | Size / line | One use |
|---|---|---|
| `--type-caption` | 12 / 16 | labels of fields and axes, table heads, the one-word marks, world labels |
| `--type-body` | 15 / 24 | everything you read: text, controls, rows, figures in tables |
| `--type-lead` | 19 / 28 | the one sentence that opens a panel; offer rows; the activity under the clock |
| `--type-title` | 23 / 28 | Bodoni italic: panel, sheet and screen titles, the city in the top band |
| `--type-figure` | 29 / 32 | the hero figure of a panel (cash on day 90, homes that pass, the trip) |
| `--type-clock` | 46 / 48 | Bodoni italic: the clock over the world; the headline on narrow screens |
| `--type-display` | 72 / 72 | Bodoni: the first screen's headline, the city name in the descent |

- **Ratio 1.25 (major third) from a 15 px body** (wave 4c); the sizes are 15 × 1.25ⁿ for n = −1, 0, 1, 2, 3, 5, 7,
  rounded to the pixel. Wave 4b used a minor third from 14; reduction asked for larger body text and a hero figure
  of 28 px or more, and a major third gives both from one rule: the hero figure is two steps above the lead, so a
  panel has one thing that is clearly the largest. Line heights are looser (24 on 15) because there is less on screen
  and air now separates.
- **Line heights on the 4 px grid**, one per size, so baselines in a panel land on the spacing grid.
- **Two weights**, 400 and 600. Hierarchy comes from size and ink first; 600 marks a heading or a figure that must be
  found.
- **Tabular figures** wherever numbers align or change (tables, the readout, the clock tape, charts).
- **Plex Mono only for codes** (the agent trace's tool arguments, assumption values). Times are not codes.

## Space

A 4 px base and eight steps: 4, 8, 12, 16, 24, 32, 48, 64. Within a label and its value 4; between peers in a
group 8 to 12; around a group 16 to 24; between sections 24 with a hairline; page edges 64 (16 on a phone). Every
`margin`, `padding` and `gap` is one of them or a sum of them.

## Shape: three radii, three meanings

| Token | Meaning |
|---|---|
| `--r-control` 8 px | something you press or type into: buttons, fields, toggles, tabs, the play button. 8, so a control inset 4 px in a 12 px surface is concentric with it |
| `--r-surface` 12 px | a thing lifted over everything else: a dialog, a card you can take (a plan, a home, a life) |
| `--r-point` 50 % | a point: the person, a place, a city on the globe, a slider's thumb, a chart's marker |

**Annotation has no radius**: world labels, the life keys, legend swatches, chart bars. Square corners say "this is
information", so a label on the map can never be mistaken for a button and a city pin never for a tab. The pill is
gone: it used to mean selection, navigation, action and annotation at once.

## Surface

Two levels: the world, and one surface over it (`--ink-1`, and `--veil` where it sits on the world). No border
inside a surface: groups are made with space and 1 px hairlines. A raised fill (`--ink-2`) exists only for a card,
and a card exists only for a thing the person can take: a recovery plan, a plan from the optimiser, a choice in the
duel. Disclaimers, notices and "why" paragraphs are sentences, not boxes.

## Colour

- **Neutral ramp**, cool, from the ground of space: `--ink-0` #000 to `--ink-5`, then three text inks. Measured
  contrast on the surface: primary 17.1:1, secondary 9.9:1, tertiary 6.2:1 (≥ 4.5:1 on every raised step).
- **One accent, one meaning: the traveller.** `--accent` #10b1ca marks where the person is, the route on the map,
  travel in the day ribbon, and *now* (the playhead, the activity in progress, today on a chart). Nothing else is
  cyan: not a link, not a selection, not a chart series.
- **Loudness ranks primary action > selection > everything else.** The inverse fill (white, `--text-1`, with
  `--ink-1` text) belongs only to the single primary action of the surface in view: Play on the tape, "Search
  again", "Find recovery plans", "Live here" in the preview bar, "Apply this plan", the send button. Selection is one
  quieter grammar everywhere: a raised neutral fill (`--ink-4` with a 1 px `--ink-5` edge) and full-strength text,
  while unselected options sit at secondary text strength. It is the same on the instrument rail, the camera modes,
  Day / 90 days, the city tabs, quick starts, objective and filter chips, the travel provider, a picked row, plan
  or home. Measured: selected text 12.6:1 on its fill, unselected 9.9:1. Focus is a 2 px white outline offset 2 px:
  a different shape from selection and visible on either fill. Never the accent.
- **Judgement only where a figure carries it**: `--neg` #f2806f for money below zero, a later arrival, a broken
  limit; `--pos` #6bd8a2 for a check that passed or a gain. Never decoration, never a series.
- **Lives A to D** (route, timeline row, table column, view title): A `--accent` #10b1ca, B #d18e35, C #9c76f3,
  D #e45d84. **Life A is the accent itself**: in parallel view A is the life you came from, so your traveller keeps
  its colour and two different blues with two meanings never sit side by side. The set was searched, not picked: B, C
  and D were enumerated in OKLCH and checked with the dataviz validator (Machado 2009 simulation) on the dark surface.
  Every pair, not only neighbours, passes: lightness band 0.48–0.70, chroma ≥ 0.10, worst colour-blind ΔE 10.4
  (target 8), worst normal-vision ΔE 16.9 (floor 15), all ≥ 3:1 on the surface. C and D sit at L 0.66, as light as the
  all-pairs margin allows, because the walking leg is dotted and must read at night over a dark city; one value per
  life for every hour. Hues avoid green (trees, and `--pos`), red (`--neg`) and beige (the Dallas ground). A letter
  always travels with the colour.
- **The map's own colours** (`--map-water`, `--map-park`, `--map-road`) are muted so the route and the person are
  the only saturated things on the 2D plan.

## State

Every control family (action, toggle, field, row) has the same six states: default; hover one ramp step lighter;
pressed one step further; selected a raised neutral fill with full-strength text; focus-visible white outline; disabled at 40 % and not
interactive. Every target is at least 40 px on a desktop and 44 px on a phone (`--target`). A world label is drawn
as a small plate but its target is a full 40 px tall.

## Motion

Two durations and one easing: `--quick` 120 ms for a change of state, `--calm` 320 ms for anything that moves in
space (a panel, a sheet); `cubic-bezier(0.2, 0, 0, 1)`, which decelerates and never overshoots. The flight from
space is choreographed by its own script, timed in multiples of `--calm`. Reduced motion sets both to 0. Opening a
panel moves no control: the panel docks on the right, every control of the view is anchored to the left edge of
the stage, the season readout lives in the top strip, and the clock tape spans the full width under both.

## The world's own controls

Two jobs, two places. Which camera (Overview, Follow, Street, Orbit, Landmark) is a choice among peers: one
segmented control at the bottom left of the world. Handling the map (north up, zoom in, zoom out, 2D) is a small
vertical cluster on the world's right edge, where map users look for it; it follows that edge when a panel opens,
and is the only control that moves with it. The map credits are the quietest thing on screen: caption size, the
bottom-right corner, one line ending in "About the data", which opens the full statements of what is real and what
is synthetic, and the sources and licences, from every screen.

## Top bar

A place, not a band of text (wave 4c): the brand, the city in Bodoni with a chevron (it opens every other
opportunity, your own first), and three icon actions on the right (who you are, parallel lives, back to Earth),
plus Edit when the offer is your own. The role and its "fictional" mark appear on hover or focus of the place and
are always in the accessible tree. The season's figures left the band: cash on day 90 is the hero of Money, and the
same summary stays a polite live status, so an action that re-simulates the season is still announced. Nothing in
the band needs to yield as the window narrows, so the yield order of wave 4b is gone.

## Annotation on the world

Each place has a marker (a point, centred on it) and a label. `src/ui/labels.ts` places labels every frame after
the 3D projection: the first of eight positions around the marker (east first, the cartographic convention) that
covers no marker, no other label and no control of the view; then the same eight one and two rings further out, with
a hairline leader back to the marker. A label keeps its place while it stays free, so it does not flicker. Plates are
`--veil` (88 % of the surface) so text holds ≥ 12:1 over the brightest roof and the darkest water. The same placer
runs on the globe, the flat globe without WebGL, and the 2D map.

## Charts

One axis per chart; zero drawn and named; units on the axis or in the column head; the uncertainty band named on
the chart ("10th–90th percentile") and in a plain caption ("where 8 in 10 of 64 simulated seasons fall"); direct
labels for the lowest point, the recommended plan and "yours now" instead of a legend where they fit, placed in clear
space with a leader (the plans an optimiser tried are a faint texture; the front and the named plans carry the
chart); the life's line in ink, today in the accent, below zero in a 8 % wash of `--neg`. Every chart has a table view or a list with the
same values.

## Words

Plain sentences about the life, in sentence case, with units ("23 min", "$1,490 a month"). Panel titles are verbs
about the life: *Live a day, Find a home, Get to work, Balance the books, Find a better plan, Live the 90 days,
Recover from a setback*. How a figure is computed sits in a closed disclosure ("How homes are ranked", "How the
ledger reconciles") next to the figure. A disclaimer sits where its claim is made: synthetic listings above the
ranked homes, modelled taxes in the taxes section, fictional employers beside the offers. Statistics get words a
person uses: "bad-day commute" for the 90th percentile, with the precise term in the tooltip.

## First screen and phone

One idea (the headline and one sentence) and one action (the offers of the chosen city). The globe is the control:
a city is chosen on it, and the city tabs are its keyboard path. Who you are is one line with the builder behind it.
The arcs between cities are gone: they meant nothing.

On a phone the landing is a document that scrolls by touch; the globe shows through a window at its top, and a tap
in that window picks the nearest city. The city keeps the world on top, the tape under it, the open instrument as the
lower half, and the eight instruments as a bottom bar sized by their labels.

## Reduction (wave 4c)

The bar is the calm of Apple Maps, Weather and Stocks and of Airbnb's search: air around few things, almost nothing to
read, and still obvious what to do. The rules, each measured:

- **Show, then tell, then explain.** A figure or a picture first; a label of one to three words; a sentence only where
  a decision needs it. What explains (how it is computed, why cash dips, the model's weights) is one tap away, in a
  disclosure next to what it explains.
- **One hero per surface.** Each panel opens on one thing at a size that says so (a 29 px figure, or one sentence of
  at most twelve words), then at most three rows or one chart, then "More". Day opens on its kind of day and the
  schedule; Home on the homes that pass; Move on today's trip; Money on cash on day 90 with the lowest point under it;
  Optimise and Recovery on their action, then their outcome; Ask on the question.
- **Nothing twice.** The date and the weather are said once, on the tape. The season's figures leave the top band
  for Money, where they are the hero; the same summary stays a live status for assistive technology, announced
  when an action re-simulates the season. On the globe only the chosen city is named; the dots say where the others
  are.
- **Icons carry navigation, words carry meaning.** The rail, the top band's actions, the camera modes and the hours
  on the tape are icons with their name on hover, on focus and when selected, and always as the accessible name. A
  word stays where an icon would be a guess ("2D", "More", "Edit profile").
- **Air.** Panels have 32 px sides and no rules between sections: space separates; a hairline stays only inside
  tables and lists where rows must be told apart.
- **Words budget, measured by the audit** (words visible at rest, numbers and units excluded, world labels counted):
  city with no panel ≤ 25, with a panel ≤ 70, landing ≤ 45, parallel lives ≤ 80, every phone screen ≤ 40. One
  measured exception: the landing on a desktop reads 46, because its five city names are the choice itself; hiding
  them behind the globe would leave the other cities to people who hover, and nobody using a keyboard.
- **The first minute.** Arriving in a city, the world is clear and Play is the only white thing on screen. The Day
  instrument opens beside the world, not over it, with one line and the schedule, because the day is the first
  thing to read about a life. The other capabilities stay one action away and are found without reading: one
  gesture (the pointer anywhere on the rail, or Tab) names all eight instruments at once; the top band's icons
  (who you are, parallel lives, Earth) and the map's own controls name themselves on hover; the place itself opens
  every other opportunity. On a phone the tab bar always shows its names.
- **Honesty in fewer words.** A one-word mark where a claim is made ("fictional" with the role, "synthetic" with
  the homes, "modelled" with cash on day 90 and the taxes, "illustrative" on the first screen), and every full
  statement in "About the data" (from the landing's foot and from the credit line under every map) or in the
  disclosure beside the claim.
- **On a phone** the same screens drop what a narrow screen cannot afford before it drops anything else: a place on
  the map shows its kind (Home, Work) and its name on tap; the lives in the tape are their colour keys; Ask shows two
  suggestions and the selector without its one-line description. Every one of them is still in the accessible tree
  or one tap away.

## Checks that keep it true

- `npx tsx --test tests/design/tokens.test.ts` parses every stylesheet: no font size, line height, radius, gap,
  colour, weight or duration outside the tokens; the tokens obey the rules above (seven sizes on the 1.2 scale, 4 px
  grid, three radii, two weights, two durations, one non-overshooting easing); the interface code writes no colour
  literal and no icon size other than 16 and 20.
- `npx tsx tests/design/audit.ts --origin <url>` drives Chrome through every screen at 1440 × 900, 1920 × 1080 and
  390 × 844: text contrast against what is actually behind it (for text over the world, the 95th-percentile
  luminance of the pixels behind it), target sizes, label and marker overlap along a camera sweep at three hours of
  the day, and any control that moves when a panel opens or closes.
- `tests/journey.spec.ts` keeps three of these as acceptance journeys: labels never overlap, a panel moves no
  control, and the phone landing scrolls by touch to an offer.
