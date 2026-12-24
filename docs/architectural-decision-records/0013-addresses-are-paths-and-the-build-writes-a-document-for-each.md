# 0013. Addresses are paths, and the build writes a document for each

- Status: Accepted
- Date: 2026-12-22, when TJ picked the idea for round 10. The form it took is from 2026-12-23, when it was built.
- Decider: TJ picked Real Addresses, with one nginx rule for every known path, every old `#name` kept, and the artifact still able to open every place. How the list reaches nginx and how the page finds its files were settled while building it.
- Issues and PRs: round 10, items B1 to B3
- Cited in code as: record 0013
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Rules, An address is a path

## Context

Until round 10 a place's address was a `#name` (`/#reflection-lake/who`). A server never sees what follows the `#`, so a shared link to any place showed the whole site's title and picture, and a search engine saw one page. The game also runs from the review artifact and the render tools, which serve `web/www/` as it is written, from a folder whose address the game cannot know, and there only a `#name` reaches the page.

## Decision

- Every place, milestone and summit, and the panels that open by name (`register`, `kiosk`, `map`, `keys`, `page`), has a path: its slug under `/`. `web/www/addresses.js` is the one table, made from the slugs in `content/game/`. The game opens addresses with it, and `web/build.mjs` reads the same table.
- The build writes a document for each address into `dist/pages/`, and nginx serves the one an address names: `try_files $uri $uri/ /pages$uri.html =404`. The files are nginx's list of the addresses there are. They are `internal`, so each document answers at one address.
- Each document has the address's own title, sentence and picture in its head (`web/previews.mjs`), for a link preview and a search engine, over the same page as every other. The game keeps the tab's title in step as he moves.
- Any other path is a 404 whose body is the game, which reads the address and shows the off-route page. The address stays as it was asked for.
- The build names the page's own files from the root, and by their content since item B4 (`/style.1a2b3c4d.css`). In `web/www/` they stay beside the page. Modules, the bake and `version.json` are found from the module that asks for them.
- The build says that the server knows the paths with `<meta name="trailhead:paths" content="/">`. With it the game writes paths. Without it the game writes `#name`, as before.
- A `#name` opens its place everywhere, for good, the names of rounds 3 and 4 included. On the site the path then takes its place in the history.

## Evidence

- 2026-12-23. `scripts/smoke/web.sh` on the built image: a place, a milestone and a summit answer 200 with the game, `/pages/page.html` and `/nowhere` answer 404, and the policy and `nosniff` are on all of them.
- 2026-12-23. `e2e/tests/addresses.spec.ts` in Chromium: a path two folders deep loads every file, Back and Forward go between places, a `#name` becomes its path with one step in the history, and `web/www/` served from `/some/folder/` opens and writes `#name`s.

## Alternatives rejected

- `<base href="/">` in the served page. The policy says `base-uri 'none'`, and it would have to be loosened to `'self'` for something the build can write into five links.
- One document for every address, with a generated `map` of the known paths included by nginx. A link preview needs a document of its own for each address, and once those exist the map says the same thing twice.
- Every unknown path answered 200 with the game. A search engine would index each misspelt link.
- The game guessing whether it may write paths, from its own address. In a folder it would guess wrong, and a reload would find nothing.

## Consequences

The documents hold the same page and differ only in their heads, so the image is larger by about 13 KB for each address, and by its picture. A new card gets its address, its document and its place in nginx's list from its slug alone. Its picture is made with `tools/pixel/previews.sh` and committed, and the build stops until it is there. A slug that changes breaks the links that carry the old one: add the old name to `OLD_SLUGS` in `app.js`, which covers `#name`s, and give the path a redirect in `nginx.conf`. The browser suite and the smoke test hold the rest.
