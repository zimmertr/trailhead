# Limits

Every cap, timeout and size bound, and why. The numbers live in the code named in each row; this page gives the reasons and doesn't restate them.

| Bound | Where | Why |
|---|---|---|
| Requests per client per minute on `/api` | `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS` in [`api/src/limits.ts`](../api/src/limits.ts) | A visitor's page asks for the projects once; the budget leaves room for a reload storm and still stops a scraper. The buckets live in each replica's memory, so across three replicas a client can get up to three times the budget. Probes are exempt |
| Projects cache age | `PROJECTS_MAX_AGE_S` in the same file | The fetcher writes new numbers about once an hour; a few minutes of caching spares the database and costs nothing |
| How long a browser keeps a file | the `Cache-Control` lines in [`web/nginx.conf`](../web/nginx.conf) | A year, the longest browsers honour, for a file named by its content, which never changes under that name. Everything else is asked after on every visit, so a release is seen at once |
| Request body | `MAX_BODY_BYTES` in [`common/src/http.ts`](../common/src/http.ts), `client_max_body_size` in [`web/nginx.conf`](../web/nginx.conf) | No route takes a body yet, so anything larger is refused with a `413` before it's read |
| Database pool, connect timeout, statement timeout | `POOL_MAX`, `CONNECT_TIMEOUT_MS`, `STATEMENT_TIMEOUT_MS` in [`common/src/db.ts`](../common/src/db.ts) | A handful of short queries per service; a probe or a visitor is better served by a fast `503` than a hung request. Three api pods, an admin, a fetcher and a canary stay well under Postgres's 100 connections |
| GitHub read timeout | `REQUEST_TIMEOUT_MS` in [`fetcher/src/github.ts`](../fetcher/src/github.ts) | GitHub answers in well under a second; this covers a slow day without letting one stuck read hold the job |
| The fetcher's run | `fetcher.activeDeadlineSeconds` and `backoffLimit` in the chart's `values.yaml` | A run is twelve reads; one still going after the deadline has hung |
| First-screen weight and timings | [`.github/lighthouserc.json`](../.github/lighthouserc.json) | Measured on the image the PR builds, so a change that makes the pages heavier or slower fails its PR. See below |

## The Lighthouse budgets

Measured 2026-11-21 on the web image round 6 builds (the pixel world, item A2), Lighthouse 12 through `@lhci/cli` 0.15.1, its mobile preset, three runs, every run identical in bytes:

| Page | Total | Script | Font | Stylesheet | Document | First paint | Largest paint | Layout shift |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | 2,091,412 B | 449,618 B | 50,190 B | 10,585 B | 2,266 B | 1,652 ms | 2,702 to 2,703 ms | 0.046 |

It scores 1.0 in accessibility, best practices and SEO. Performance (0.64) is not held: its blocking time (5.6 s) is the world drawing every frame on a throttled runner, and the world is measured by frame time and load time instead (`tools/pixel/check.sh`). Most of the total is `ground.png`, the baked map (1.2 MB since round 9's F7, which stores each band of its rows in whichever of PNG's filters packs it smallest; 1.6 MB before). Each byte budget is today's number plus about 15% for a change that pays for itself; the timings are looser, since the runner's CPU is part of them. The 3D page's budgets of 2026-11-13 were replaced because the page they measured is gone, not to turn a red run green. Re-measure and move a number when a change earns it; never widen one to turn a red run green.

The stylesheet's budget went from 12,500 to 12,850 B on 2026-12-04, for round 8's L23 to L26 (a card's button that stays in view on a phone, the posts on the route bar, the sun that sets on the clock's button, photo mode). TJ allowed up to 13,000 B that day if freeing bytes was not enough. The rules nothing used were taken out and the repeated ones written once first, which gave back about 160 B; the four items still needed about 500 B, and the file went from 12,474 to 12,817 B by Lighthouse's count. The new number is that, rounded up to the next 50.

Since round 10 (item A1, 2026-12-23) the image's build takes the comments out of the stylesheets (`web/build.mjs`), and the file went from 12,779 to 10,077 B by Lighthouse's count. The budget did not move.

Since round 10 (item B5, 2026-12-23) nginx compresses at level 6, and the first view's scripts went from 500,634 to 431,047 B by Chromium's count on the built image. The forest's and the lake's code (item B7, `AHEAD` in `web/www/pixel.js`, about 60,700 B) is fetched after the visitor's first input, so it does not count toward the first view. The budget did not move.

Since round 10 (item B4, 2026-12-23) each file's name carries a hash of its content. At `/` the document went from 3,827 to 3,889 B gzipped and its headers from 747 to 772 B, all the modules together from 639,016 to 640,267 B, and the stylesheet from 7,215 to 7,284 B. The budgets did not move, and they count a first visit: a second one fetches the document alone.

Since round 10 (item B9, 2026-12-24) the map is made a step at a time as the page opens (`rest()` in `web/www/core.js`), and the bake carries everything `habitat()` finds. By Lighthouse's count the scripts went from 458,680 to 460,872 B, and `ground.png` is 3,130 B larger. On a phone's window with the processor slowed four times, ten loads of each build in turn, the longest piece of work at the start went from 5.7 to 0.5 s and the map and the junction's sign came up in 5.2 s where they took 6.6 s (medians). The bake's places alone bring the map up as soon, and leave one piece of 4.5 s. Lighthouse's blocking time does not show this: it counts up to the moment the page first goes quiet, near 6 s, and `ground.png` is still on its way then. The largest paint is still the "Drawing the world" line. The budgets did not move.

The document's budget went from 3,000 to 5,500 B on 2026-12-07, TJ's call. The web image now writes the page of text into `index.html` when it is built, so a visitor without script, a search engine and a link preview's crawler read the resume, and the document went from 2,333 to 4,924 B by Lighthouse's count. The new number is that plus about 12% for new cards.

Since 2026-12-07 the page is loaded on a connection and a processor that are really slowed down (`throttlingMethod: devtools`), not loaded at full speed with the slow load worked out afterwards, which is Lighthouse's default. The default gave the first and the largest paint (the "Drawing the world" line) two answers, near 1.5 s or near 3.5 s, from one run to the next on the same image. Unslowed, the paint lands on the second or the third screen refresh after the page opens, 33 or 50 ms. By the third, 29 of the page's 39 requests have finished, against 8 by the second, and the default counts everything that finished before a paint as needed for it, the game's script modules among them, though a module script holds up no paint. Eight runs each way on the same image: 1,501 to 3,602 ms by the default, four of them over 3,000, and 1,518 to 1,530 ms really slowed. The budgets did not move.

Since 2026-11-21 the PR runs the budgets through yggdrasil's `lighthouse` module, which runs Lighthouse CI on the runner's own Chrome ([record 0012](architectural-decision-records/0012-the-pr-builds-the-images-through-yggdrasils-docker-build-module.md)). `make lighthouse` still runs `@lhci/cli` 0.15.1 in a container, against the same config.
