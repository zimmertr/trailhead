# web

The pixel world, served by nginx as it is: plain browser JavaScript with no build step (record 0001). `pixel.js` and `app.js` are type-checked in place (`// @ts-check` and JSDoc, by `make typecheck`); the other modules have no types. `build.mjs` writes `dist/` for the image.

| Path | Owns |
|---|---|
| `www/` | The game: `index.html`, `style.css`, every module, `ground.png`, `preview.png` (the link preview, made by `tools/pixel/preview.sh`) and `fonts/` (the pixel fonts cut down by `tools/fonts/subset.sh`). `words.js` holds every word it shows, copied from `content/game/` by `make words` (never edit it by hand); `content.js` fills in the numbers. `page.js` builds the page of text, and `addresses.js` is the table of every address, each for the browser and for `build.mjs` alike |
| `ENGINE.md` | The engine rules every animal, plant and solid thing keeps. `www/rules.js` checks the map against them, and the browser suite fails on a breach |
| `types.ts`, `tsconfig.json` | The shapes `pixel.js` and `app.js` share (`Api`, which `mount()` answers and `window.__api` is, its events, a scene, `window.__info`), and which files are checked. No visitor downloads either. A new `api` method gets its line in `Api` |
| `build.mjs` | Copies `www/` to `dist/`, gives the page its document head (charset, viewport, description, icon, the API for live stars, the mark that lets the game write paths, the title and the link preview of its address at `SITE_URL`), names the page's files from the root, writes the page of text into `#plain` and a document for every address into `pages/`, takes the comments out of the stylesheets and writes `third-party-licenses.txt` from the fonts' licences. The render tools' own pages stay out |
| `previews.mjs`, `previews/` | What a shared link to each address shows: its title, a sentence and the picture's description, all from the words in `content/game/`, and its picture, made by `tools/pixel/previews.sh`. The build fails when an address has no picture |
| `nginx.conf`, `security-headers.conf` | How the image serves it, and the headers on every response |

The game reads live stars and releases from `/api/v1/projects` only when the page names it in its `trailhead:stars` meta tag, which `build.mjs` adds. The artifact and the tools don't, so they keep the numbers in `content/game/sideproject-spires.yaml`.

It writes paths in the address (`/reflection-lake/who`) only when the page has the `trailhead:paths` meta tag, which `build.mjs` adds too. Without it, it writes `#name`, and a `#name` opens its place everywhere. Record: [0013](../docs/architectural-decision-records/0013-addresses-are-paths-and-the-build-writes-a-document-for-each.md)

The policy allows no inline style or script: styles live in `style.css` or are set through `element.style`. Any host the game names must be classified in `tests/csp.test.ts`, and any it reaches added to `security-headers.conf`. The render tools are in `tools/pixel/`.

Before a change to the game, read [`docs/DEVELOPMENT.md`](../docs/DEVELOPMENT.md) (The pixel world: how the code is laid out, how to look at it, and the bar every change meets) and the world's law in [`docs/PRD.md`](../docs/PRD.md) (The land).
