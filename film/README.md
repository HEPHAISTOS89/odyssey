# Which job would you take?

The current [64-second launch film](https://hephaistos89.github.io/odyssey/film/) uses original Odyssey captures, a new instrumental score and animated type. At 0:32 the chart uses the 90 daily balances from Seattle’s **Money → Table** view. It rewinds from $5,787 on day 90 to −$2,877 on day 18. At 0:40 the optimizer compares 833 plans across 1,210 simulated seasons in the recorded example. The reduced-hours example at 0:48 is a separate scenario. The film is an edited walkthrough, not a real-time performance test.

The web copy is in `docs/media/odyssey-launch.mp4`. Run `npm run pages` to package it with the app. [Download the 1080p60 cut](https://github.com/HEPHAISTOS89/odyssey/releases/tag/v1.0.1).

## Original 108-second film and capture pipeline

The following steps reproduce the **first film**, not the new edit. [Original release](https://github.com/HEPHAISTOS89/odyssey/releases/tag/v1.0.0).

A 1 min 48 s product film of Odyssey, 1920×1080 at 60 fps, cut to its original score. Every picture is the real
product, built for production and driven in Chrome on the GPU; every number on screen is read from the product or
from `facts.json`. The storyboard, the contract between picture and music, is `STORYBOARD.md`; the score and its
cue sheet are built by `score/`.

```sh
node film/make.mjs              # build, shoot every take, edit, encode, check
```

| Step | File | What it does |
|---|---|---|
| Shoot | `shoot.mjs`, `shots.mjs`, `clock.js` | Builds the product with `VITE_FILM=1` into a scratch folder, serves it with `vite preview`, and takes each shot in `shots.mjs` frame by frame into `capture/<shot>/` (git-ignored). |
| Edit | `edit/timeline.mjs`, `edit/index.html`, `edit/edit.js` | The edit as data (takes on the bar grid, words, push-ins), and a compositor page that draws frame *n* from it alone, with the product's own fonts. |
| Encode | `render.mjs` | Renders every frame of the compositor in Chrome and pipes it straight into x264 in 10 s segments on the internal disk (`FILM_WORK`), joins them, muxes `score/out/score.wav`, and copies `odyssey.mp4`, `odyssey-720p.mp4` and the poster to `out/` once. A segment is re-rendered only when something it shows changed, so an interrupted render resumes. |
| Check | `check.mjs` | Every take complete and undamaged (`--captures` checks only that), frame count and rate, colour tags, black and frozen frames against the edit, repeated frames in the film and in every take, loudness, picture/sound sync at the landing, and a labelled contact sheet per section in `out/sheets/`. |

## Frame-exact capture

`clock.js` is injected before any of the page's scripts. It replaces `requestAnimationFrame`, timers,
`performance.now()` and `Date.now()` with a virtual clock that stands still until the shoot asks for a frame; CSS
transitions and animations are set to the same clock. Frame *i* of a take therefore shows the product exactly
*i*/60 s after the take began, whatever the frame costs to render and capture, and the product's adaptive quality
never steps down because no frame is ever late. Network, decoding and the engine's worker keep real time: before a
take the shoot waits for fonts, the city, all three levels of aerial imagery at full fade-in, the globe's textures
and the engine's results, then lets exposure and shadows settle.

## Hooks in the product

`src/world/dev/film.ts` lets the film set a camera pose the product does not offer (the limb of the Earth, a slow
push-in) and read the simulation clock. Its two call sites are one line in `src/world/city.ts`, one in
`src/world/orbit.ts`, plus the clock's registration in `src/ui/clock.ts` and the 60 Hz rendering of parallel views
in `src/ui/World.tsx` while filming.

The hooks are compiled in only when the bundle is built with `VITE_FILM=1`, and even then stay off unless the page
starts with `?film`. The product's own build contains none of this code:

```sh
npx vite build --outDir /tmp/plain && grep -l -e __film -e cityPose -e lastGlobePose /tmp/plain/assets/*.js   # nothing
VITE_FILM=1 npx vite build --outDir /tmp/film && grep -l __film /tmp/film/assets/*.js                          # one file
```
