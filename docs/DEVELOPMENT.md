# Development

CI is the test runner: branch, open a draft PR, push small commits, and read the checks. Everything also runs locally, in Docker, through `make`, so nothing is installed on the host and a red check reruns the same way it ran in CI.

## Run it

```sh
docker compose up --build
```

The site is on http://localhost:8080 (the page of text at `/page`), the API on http://localhost:8081, the admin panel on http://localhost:8082, and the API's metrics on http://localhost:9464/metrics. `migrate` applies the database's migrations and exits, then `fetcher` reads the six projects' numbers from GitHub once and exits; set `GITHUB_TOKEN` in your shell to send a token. `make down` removes the containers and the database.

## Checks

Each target is what one CI job runs ([CICD.md](CICD.md)).

| Target | Runs |
|---|---|
| `make lint` | ESLint over the repo with `--max-warnings 0`, then `tools/eslint/selftest.js`, which fails unless each custom rule trips on its fixture. ESLint has its own package on TypeScript 6 (record [0010](architectural-decision-records/0010-eslint-runs-on-typescript-6-in-its-own-package.md)) |
| `make typecheck` | `tsc` (TypeScript 7) over the Node side, then over the game's `pixel.js` and `app.js` through their JSDoc (`web/tsconfig.json`). The game's other modules are linted, not type-checked |
| `make test` | The unit suite with line and branch coverage, HTML in `coverage/unit/` |
| `make test-db` | The database suite against a throwaway Postgres it starts and removes |
| `make check-openapi` | Fails when `api/openapi.json` differs from the routes. `make openapi` rewrites it |
| `make image SERVICE=api` | One image, as the PR builds it. `make images` builds all four |
| `make smoke SERVICE=api` | `scripts/smoke/<service>.sh` against the built image |
| `make scan SERVICE=api` | Trivy over the built image, failing on a fixable Critical or High |
| `make hadolint` | hadolint over the four Dockerfiles |
| `make browser` | Builds the web image, then the Playwright suite and axe against it in Chromium, Firefox and WebKit. `PROJECT=firefox` (or `chromium`, `webkit`) runs one, and `PROJECT=lab` the soak and the sound lab (`tools/pixel/lib`). A PR's CI runs Chromium only, in two halves (`SHARD=1/2`); the other two engines and the lab run on demand ([CICD.md](CICD.md), Browsers on demand). A message an engine prints about itself goes in `ENGINE_NOTES` in `e2e/tests/support.ts`, with a comment saying how it was shown not to be the page's |
| `make lighthouse` | Builds the web image, then Lighthouse's budgets against it |
| `make compose-smoke` | `docker-compose.yml` up, checked from outside, then down |
| `make check-unused` | Knip over the workspaces. Not in CI: run it before a refactor lands |
| `make lock` | Rewrites both lockfiles from the manifests. A pin change ships with its lock |

## The pixel world

The game is in `web/www/` and runs in the browser as it is ([`web/CLAUDE.md`](../web/CLAUDE.md)). The image serves the same code with each file named by its content (`core.1a2b3c4d.js`, `web/hashed.mjs`). Its tools are shell scripts in `tools/pixel/` that run headless Chromium in their own image (built from `tools/pixel/lab/` on first use) and write pictures to `tools/pixel/out/`:

| Script | Does |
|---|---|
| `shot.sh` | One screenshot of any address, with steps (keys, clicks, waits, and `hit=` to click whatever the scene draws for an act, such as `hit=egg`) |
| `frames.sh` | Films anything that moves, frame by frame, on a page clock that only the script moves. With `seed=<n>` in the query, two runs of the same code give the same file |
| `sheet.sh` | Lays pictures side by side |
| `walk.sh` | Walks routes through every stop at 8x and reports what went wrong |
| `sweep.sh` | A still at every step along each route, on a fixed page clock, for comparing two builds; notes a side scene that ends in a band of one flat colour |
| `refs.sh` | The standard set of views, for comparing two builds |
| `bake.sh` | Writes `web/www/ground.png`, the baked map, in two passes: the ground, then every sign's place and every animal's home (what `habitat()` finds), found by a page that has read that ground. Run it after any change to `land.js` or the palette |
| `preview.sh` | Writes `web/www/preview.png`, the picture a shared link shows: the opening view by Day, zoomed out with the panels hidden, cut round the Trailhead, the lake, the Spires and Mount Monolith. Run it after the land changes |
| `previews.sh` | Writes `web/previews/<slug>.png`, the picture a shared link to each address shows. It films with `frames.sh` and a seed, so the same code writes the same files. Run it after a place's look changes, for all of them (about a minute and a half) or for the slugs named. A new card needs its picture: the build and `make test` fail without it |
| `slow.sh` | How long a frame takes on a slow phone: every scene, by Day and at Dusk, in a phone's window with the processor slowed four times, and where any slow frame fell. `PROFILE=1` names the functions the time went to |
| `soak.sh` | Leaves the map and every scene running at eight times speed for an hour of game time each, and fails on animals stuck, stopped by a step five times running on one spot, on top of each other or where they may not stand, a young animal left behind by its mother, console errors, a scene that broke, or a growing heap. `crowd` puts every animal on every home first. Each case prints how many animals it saw at most and how many checks asked the map's rules, and the browser suite's soak fails when the map or the crowded map saw none |
| `sound.sh` | The audio lab: how loud every tune through every set, every effect and every bed is, and whether anything clips. It runs `audio.js` itself into a buffer, about a minute for all of it |
| `check.sh` | One item's check: every module parses, `make browser` in Chromium (the other two engines run on demand), frame time, what moved on the map, every stream walked for a break in its water, and the sound's balance |

### How the code is laid out

Plain ES modules with no dependencies:

- `core.js`: the indexed-colour renderer. `ramp(name, [day...], [dusk...])` adds palette entries (`R.<name>[i]`), beside `BM` bitmaps, `pick()` with dither, `Screen` (`put`, `blit`, `iris`, `night`, `present`), the `DEBUG` flags, `breeze()`, `windAt()`, `litBack(b)`, and `mixTable(to, amount, only)` with `veilTable`, which is `mixTable` toward the fog's colour. New ramps go just before `const INK`.
- `land.js`: the map. Heights and materials, rivers and lakes, the trails (routed by least cost from the Trailhead), footbridges, the coast, the dry edge, the glacier, every planted thing, the fire lookout, the flower drifts, the animals' homes (`habitat()`) and `buildTerrain()`. `bake.sh` keeps its slow work in `ground.png`.
- `world.js`: the map scene: drawing order, taps (`pick`), name tags, the camera and the opening, the night sky and Dusk. `monolith.js` paints Mount Monolith.
- `critters.js`: everything on the map that moves. `mapfauna.js` and `scenery.js` hold map drawings, `events.js` the timed map events, `collide.js` the ground each mover may cross ([`web/ENGINE.md`](../web/ENGINE.md)), `dice.js` the dice a visit throws once, `flicker.js` the frames an aspen's leaves shimmer through in a gust.
- The side scenes: `forest.js` and `lakeside.js` (on `side.js`), `larches.js`, `ridge.js` (the West Ridge), `approach.js`, `camp.js`, `climb.js` (the six Spires climbs), `register.js` (with the box seen from a step back in `kiosk.js`) and `offroute.js`. The drawings of people and animals are in `tj.js`, `people.js`, `cats.js`, `fauna.js` and `sprites.js`.
- `pixel.js`: the scene manager: `ROUTES` (lists of legs), stops, the cut between scenes, zoom, pace, input and the world clock.
- `app.js`, `index.html` and `style.css`: the page round the canvas (signs, cards, timeline, trail map, debug panel). `page.js` builds the page of text, which `web/build.mjs` also writes into `index.html`, so it is one function for both. `addresses.js` is the table of every address, for `app.js` and `web/build.mjs` alike, and `web/previews.mjs` says what a shared link to each shows. `content.js` fills the numbers into the words, and `audio.js` synthesises the music and the effects.

### Looking at it

- Queries: `route=lake|stack|spires|spire:<id>`, `p=0..1`, `dusk=1`, `time=<s>`, `debug=roam,-trees,-mist`, `done=lake,stack,spires`, `speed=0|0.5|1|2|4|8`, `seed=<n>`, `start=<event,...>` and `break=<scene>|load:<scene>|renderer|mount`.
- The forest's trails (record 0014): `p=` on the lake's route is by the arm that names the lake at each sign, so it never shows the other trails. `trail=in|creek|happy|rim|falls|branches|logs|loop` with `q=0..1` puts him that far along one trail (`trail=creek&q=1` is sign 2, `trail=happy&q=1` sign 3 and `trail=falls&q=1` sign 4). `happy-`, `creek-`, `falls-` and `branches-` are those trails run from their far end. In a test or a tool that is `__api.toTrail(name, q)`; `__api.sign()` gives the sign he stands at and its two arms, `__api.choose('left'|'right')` takes one, and `__info.trail` and `__info.face` say which trail he is on and which way he heads. `__api.scrub()` stops at a sign as the bar does; `__api.jump(f)` is `p=`.
- A place is opened with its `#name` after the query (`'arrive=0#reflection-lake/who'`): the tools serve `web/www/` as a plain folder, where the paths of the built site do not answer.
- `window.__api` drives the page from a test or a tool (`trigger`, `hitAt`, `trailAt`, `walkTo`, `scrub`, `jumpTo`, `running`, `clock` and more), and `window.__info` says where it is (`{p, route, running, scene, VW, VH, S, o}`). For round 8's part L: `__lit()` (what is outlined and how far, and where the signs, the lookout and the tide pool are on screen), `__sent()` (the board's ring), `__towers()` (the tower names on the walk to camp), `__api.walked()` (the trails walked this visit), `__api.resting()` (the place the look round rests on), `__light` and `__sea` (how many pixels the headlamp, the bog's mist, the rivers' flecks, the squall's shadow and the sea's sparkle drew in the last frame). `__api.pickAt(x, y)` says what answers a click at a point of the window in CSS pixels, `__api.view()` gives the view's size in the canvas's pixels, `__lit().lifted` how far each destination is raised, and `__events` how far into the tumbleweed, the dust devil and the shooting star the last frame was (-1 when none). `window.__sfx` holds the last 50 effects asked for, with the sound on or off, and `audio.sfx()` warns of a name `FX` does not have, so every browser test fails on an effect gone silent. `window.__sfxLoud` says how loud each of them plays, and `window.__sfxAt` where in the view it happened (across and down from the middle, -1 to 1, or null). His footsteps have a list of their own, `window.__steps`. `window.__beds()` gives how loud each of the weather's own sounds is, 0 to 1. `window.__weather` counts what the weather helpers drew in the last frame (rain, fog, snow, banner, shade), `__crit.weights(i)` gives an animal's chance of each act and its range by the hour, and `__set().lowAt` is the music's gain when the tune last changed.
- `debug=-mist,-clouds` hides the weather, for a render that must not change with the sky.
- `speed=0` stops the scenes' clock, so two builds draw the same frame of a scene for a pixel diff. Leave out `time=` for Day (`time=300` is already night). The fair-weather clouds, the spindrift and the aurora still move with the real clock, so a diff shows them.
- A film repeats exactly when its query has `seed=<n>`: `frames.sh` run twice on the same code writes the same file, byte for byte, so "this change moved nothing" is a `cmp` of a film from each build. Three things make it so. The script stops the page's clock before the page opens and keeps it stopped through the load, which the page does not need its clock for. It lines the clock up half way between two of the page's animation frames once the page is ready, and from there moves it only by whole frames (16 ms), about a tenth of a second at a time, and only once every file the page asked for has come: a step that ended at the moment a frame is drawn showed that frame on some runs and not on others. And `seed=` fixes the dice a visit throws once, which are `Math.random` without it (`dice.js`: the animals' homes, the bears at the forest's edge, the shorebirds' shores, the party on a tower, what the cats do). A sign or a card is filmed where it comes to rest, since its drop is a CSS animation on the browser's own clock. A new choice made once a visit takes its dice from `dice()` with a number of its own, never from `Math.random`.
- An event that picks one of several spots by the clock (the dust devil) lands at a different spot from one render to the next. Pair a before and an after only at the same spot.
- Photo mode stops a side scene's clock, so a film of anything that moves in a scene is made without `key=KeyF`.
- The map keeps its clock in photo mode. For the shorebirds, `tide=55` brings the take-off before the squall that comes about 22 s into `tide=40`.
- The orca pod comes in from the map's west edge, off a desktop view, for its first 45 s. Film it 50 to 60 s after `trigger('orcas')`, with `rain=` set so no squall covers it; `__crit.calf(t)` says where the calf and its mother are. The view after `showEvent` lands in a different place from run to run, so cut sheets by map position.
- Steps for `shot.sh` and `frames.sh` are separated by semicolons (`wait=600;key=Space;wheel=x,y,dy;click=<css>;eval=<js>`), so an `eval` step can't contain one.
- `WWW=<folder>` points any tool at another build. To compare with what is merged, export it into its own folder (`git archive origin/main web/www | tar -x -C <folder>`) and render the same views from both.

### The bar

- Every change is compared with the last merged build, side by side (`sheet.sh`), by Day and at Dusk, at 1440 wide and on a phone (390). Anything that moves is filmed (`frames.sh`). Nothing ships worse than what it replaces.
- Every view draws in under 16.7 ms a frame. A new loop over pixels goes in its own small function outside the map's `draw()`, which is too big for the browser to optimise.
- Frame times drift by up to a millisecond between sittings, so a before and an after are measured back to back in one sitting, twice over, and a difference smaller than the gap between the two rounds is not one.
- The palette holds 254 colours at most. New art reuses the existing ramps; a new ramp needs its Dusk colours.
- After a change to `land.js`, `core.js` or anything `land.js` imports, run `bake.sh` and commit `ground.png`. On localhost the page warns when the bake is stale, and the browser suite fails on that warning.
- The map is made a step at a time as the page opens, so the page goes on drawing and answering meanwhile: `buildLand()`, `buildTerrain()` and `makeWorld()` are `async`, and `await rest()` (`core.js`) between two steps stops for the browser once 30 ms have gone by. A new step that takes long gets one before it, and a long loop one inside it, written `if (restDue()) await rest()`: Lighthouse keeps a call stack at every await, and a loop that awaits at every turn doubles the start it measures. Nothing may stop inside `makeCritters()`, which asks for idle work part of the way through. `rest()` waits on no timer, because the render tools hold the page's clock still while it loads. The browser paints between the steps, behind the "Drawing the world" line, so nothing on the page is shown before `mount()` has ended: a sign shown earlier drops in where nobody sees it, and its words become the page's largest paint at the end of the start. At a stop the browser also hands over what the visitor has done, to a page that does not listen until the map is up: `core.js` keeps the keys and clicks and `playEarly()` plays them back as `app.js`'s last line, and `mount()` reads the window's size again. Anything else that must not be missed is read after `mount()`, not listened for. `e2e/tests/start.spec.ts` fails when one task is half of the start, when the junction's sign has dropped in before the map is up, and when an early key, click or change of window is lost.
- Every module `land.js` imports, directly or through another, counts toward the bake's signature. A drawing that scenes share and `land.js` does not need lives outside those imports (`calls.js`), or a change to it makes `ground.png` stale.
- A browser test that imports one of the page's own modules inside `page.evaluate` passes the path in as an argument: the type check cannot resolve a literal `/land.js`. In the image `/land.js` hands on the module the page itself runs, so what a test sets there the page sees.
- A module names a file as one whole string, `'./name.js'`, never put together from parts: the image's build renames every file by its content and stops on a name it cannot rewrite. A browser test that looks at what was requested compares with `plainName(path)`, and reads a file's text with `textOf(request, 'style.css')`, both from `support.ts`.
- `make typecheck` and the browser suite both run `npm ci` in the clone, so they are run one after the other, never at once.
- Lighthouse measures the stylesheet as nginx serves it: gzipped at level 6, plus about 744 B of headers. Comments cost nothing: `web/build.mjs` takes them out of the stylesheets it writes for the image, so a reason can be written where the rule is.
- New things are placed by rule (forest, height, water, trails), never at written positions, so they move with the land. A placement that throws dice has its own, from `diceOf(name)` in `habitat()`, thrown at the spot itself, so a change to one part of the land cannot move what is placed in another.
- Every new timed event gets a start button in the debug menu, and every placed animal appears in its spawn menu.
- Finds are TJ's to choose, and an existing feature stays unless TJ asks for it to go.
- A budget (the script sent, the stylesheet, the document, the frame time) is never widened to fit a change: the change is made to fit it.
- Nothing in the code, the docs or a log names a mechanism or a bug with a coined name. Things are called by the world's names (the West Ridge, the moraine lakes), never by real places'.
- Generated pictures follow [`design/TRAILHEAD-ART.md`](../design/TRAILHEAD-ART.md).

## The workspaces

npm workspaces, one lockfile at the root, Node's major in `.node-version` alone. Every dependency is an exact pin, and every install passes `--ignore-scripts` (`tests/locks.test.ts`). A new runtime dependency also needs its row in [`NOTICES.md`](../NOTICES.md); `tests/notices.test.ts` fails until it has one.

TypeScript runs as written: Node strips the types of `.ts` files, so scripts run with `node file.ts`, and imports spell the `.ts` extension. Only erasable syntax is allowed (no enums or namespaces).

## Writing tests

- Tests sit in each workspace's `test/`, beside the code they cover, and in `tests/` for the repo-wide checks. A database test is named `*.db.test.ts` and runs only in `make test-db`.
- Each suite builds its fakes in its own `test/fixtures.ts`: content files in `content/test/fixtures.ts`, store rows in `api/test/fixtures.ts`, every GitHub answer (and failure) in `fetcher/test/fixtures.ts`. Tests compose them and never spell a fake inline.
- No test touches the network. GitHub is always the fake fetch from the fixtures; the database suite gets a fresh database per file from `common/test/database.ts`.
- Time is fixed: every suite runs in UTC, and dates come from `START` and `daysAfterStart` in `common/test/fixtures.ts`.
- The browser tests are a file for each part of the game in `e2e/tests/`, on two workers that share them out one test at a time. So a browser test opens its own page (`open()` or `fresh()`) and leans on no other test. A new one goes in the file for its part of the game, or a new `e2e/tests/<part>.spec.ts`, and anything two files share goes in `support.ts`.
- A browser test clicks what a scene draws where a visitor would: `spotOf(page, act)` in `support.ts` answers a point that picks `act` and where the canvas itself takes the click (not a panel, a tag or the sign over it). Something that moves or hides (a cat, the marmot) is clicked again until it answers, with `expect(...).toPass()`. A cat that stalks, dashes or jumps takes no click, and two at play can keep that up for longer than a test waits, so sit both down first with `window.__cats.force()`.
- A browser test that reads the canvas reads only the view (`__api.view()`): the canvas stays as large as the largest view so far. It reads a copy made with `willReadFrequently`, since Chromium warns when the game's own canvas is read many times, and that warning fails the test.
- The page puts each place's path in the address, two folders deep at a card. So a browser test imports the page's modules from `location.origin`, never beside `location.href`, and goes to another place without a reload with `jump()` from `support.ts`: `page.goto('/#name')` from a card loads the page afresh, and the light the test set is gone.
- A drag in a browser test is pressed and let go inside the window: Firefox sends nothing for a pointer outside it.
- A browser test that opens straight into a route may pass over Firefox's note that the junction sign's preloaded fonts went unused, with `unfonted(problems)` from `support.ts`, and over nothing else.
- At `speed=8` the clock reaches Dusk within seconds, and the Dusk sky's find takes the toast. A test that waits on a toast holds the clock at Day first.
- A browser test that waits on something timed sets the clocks it depends on itself (the tide with the `tide` event, the hour, the page's own clock) and does not inherit them from how long its earlier steps took. One that sets the page's clock near a boundary holds it still (`page.clock.setFixedTime`): a slow runner takes seconds to open the page, and a running clock has crossed the boundary by then.
- A test that passes by luck shows when every test is run five times over: `make browser PROJECT="chromium --repeat-each 5"`, about an hour. A failure there is read to its cause before anything is changed, and no wait is made longer as a fix.
- A new browser test is shown to fail before it is kept: break what it holds for one run and see it go red. One that still passes holds nothing.
- A browser test is given a minute. One whose own waits add up to more sets `test.setTimeout` to cover them.
- Coverage has no floor. A file left out of it carries its reason beside the exclusion in `vitest.config.ts`.

## Fonts

The four pixel fonts in `web/www/fonts/` (Jersey 10, Jersey 15, Tiny5 and Silkscreen) are cut down to the letters the site can show by `tools/fonts/subset.sh`, which runs fontTools in Docker on the whole Latin sets kept in `tools/fonts/full/`. Each keeps all of basic Latin, since three of them draw text the site does not write (release tags, star counts, the date it was deployed), and every letter of the words; Jersey 15 also keeps the rest of Latin-1, for the date on the trail conditions board in the visitor's language. `tools/fonts/subset.py` says which, and `tests/fonts.test.ts` fails when a word uses a letter a font has lost: run the script again. The register's handwriting fonts stay whole, since they draw what visitors write.

## Content

The words live in `content/game/` ([`content/CLAUDE.md`](../content/CLAUDE.md)). After an edit, `make words` checks them and rewrites the game's copy, `web/www/words.js`; `make test` fails until you do. Every target also runs `npm run content`, which writes `content/dist/content.json` for the services. New user-facing words need TJ's approval before they ship.
