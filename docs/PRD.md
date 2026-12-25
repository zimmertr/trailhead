# Product requirements

What tjzimmerman.com is and the rules it is built to, as of round 6 (2026-11-21). TJ decides every requirement here. A decision that changes one gets a record under [`architectural-decision-records/`](architectural-decision-records/README.md), and this page is corrected in the same PR. Ideas not yet built are in [`IDEAS.md`](IDEAS.md).

## 1. What it is

Trailhead is TJ's personal site as one pixel-art mountain world that a visitor runs and climbs through to learn about him. It is for anyone who looks TJ up: recruiters, engineers, friends. It has to be fast, good-looking and full of things to find, and nobody has to finish it to get what they came for.

The visitor starts at the Trailhead, a meadow at a trail junction with three destinations in view, and picks one:

| Place | What it holds | How he gets there |
| --- | --- | --- |
| Reflection Lake | Who TJ is, what he does in the mountains, a personal note | A trail run through mossy rainforest, round an alpine lake under Mount Monolith, and home |
| Proficiency Peak | Platform Engineering, Site Reliability Engineering, Software Engineering, then the resume | Iron rungs into a larch basin, then the West Ridge, roped, with two friends |
| Sideproject Spires | Six personal projects, one summit each | A walk up the glacier to base camp, then a short climb of the visitor's choosing |

A page of text carries every card's words for anyone who wants to skip the world.

## 2. Requirements

1. **One world, on rails.** Every place sits on one flat top-down map, and each stretch of a route is a side-on scene. Every camera follows a route or stands at a fixed view. [Record 0001](architectural-decision-records/0001-the-world-is-pixel-art-on-rails-served-as-plain-javascript.md).
2. **Pixel art throughout**, drawn on a 2D canvas in code, in one palette of at most 254 colours. Places differ by colour and environment, never by style. Generated pictures may be used where `design/TRAILHEAD-ART.md` allows.
3. **A believable world.** Every feature is a real Washington feature with believable neighbours, wet in the west and dry in the east. Water runs downhill and joins what it flows into, solid things are solid, animals live where their real counterparts would, and what a scene shows matches the map.
4. **Nothing plays by itself.** The site opens at the Trailhead and waits. Animals, weather and water move; he does not move until the visitor acts. After two minutes untouched an idle tour shows the world, and stops at the first touch.
5. **One progress number.** Each route has one number for how far along it he is; his position, pose and the camera are computed from it, so the timeline scrubs both ways. [Record 0002](architectural-decision-records/0002-one-progress-number-drives-everything.md).
6. **He touches the ground.** Feet, hands and tools meet the surface under them, and climbing looks like real climbing: protection, ropes that run through it, anchors at belays.
7. **A way home is always on screen.** Every route ends back at the Trailhead or base camp, and the trail map reaches any place from anywhere.
8. **Third person.** The site talks about TJ, never as him.
9. **Fast.** Every view draws in under 16.7 ms a frame, and the page is ready in under a second on a desktop.
10. **One clock.** Day and Dusk follow one world clock, the same on the map and in every scene. AUTO runs the cycle; Day and Dusk hold it. A visitor who asks for reduced motion gets AUTO held at Day.
11. **Nothing from elsewhere.** The page loads only from its own site: its fonts are its own files, and the site's policy allows no inline script, inline style or `data:` image.

## 3. The places

### The land

These come from TJ and hold for every round. Requirement 3 is the short form.

- **Its own world.** It is not a map of Washington, but every feature in it is a real Washington feature with believable neighbours.
- **West to east:** open ocean and fog, a coast with sea stacks, rainforest, the volcano with its lake and flower parkland, the meadow at the Trailhead under the snowy crest, larches and granite just east of the crest, pines and aspen, then sage, scabland and Palouse hills at the far edge.
- **Four kinds of mountain, and nothing else on the skyline.** The snowy crest after the North Cascades (dark rock, snow and glaciers; Sideproject Spires is its most dramatic massif, and the far Legacy Range is the same family seen from a distance). One volcano, Mount Monolith, after Rainier: wide, lopsided and flat-topped, never Fuji. Enchantments granite: Proficiency Peak, after Prusik Peak, and unnamed granite peaks behind it. The dry side's basalt benches and yellow Palouse hills.
- **Each place at its best.** The seasons are mixed on purpose: gold larches, full wildflowers and fireweed at once.
- **Water.** The ground is tiered and water takes the lowest ground. Rivers wander downhill, every lake has an outflow, and every stream visibly joins what it flows into.
- **Where and how big.** Things are where they could really be, at the size they would really be: no tree grows out of a glacier, no label names scree that is not there, and a thing far away is drawn smaller than the same thing near.
- **The map.** 1920 by 1080 world units seen at an angle, with heights: `u` runs west to east, `v` away from the camera, `h` is height, and a spot draws at screen (`u`, `1080 - v - h`). The sea is in the bottom-left corner, fog swallows the rainforest's west edge, and the dry country is one slanted corner at the bottom right with a wandering edge. No country is an even band or a rectangle.
- **Names.** Reflection Lake (about TJ), Proficiency Peak (his skills), Sideproject Spires (his projects), Mount Monolith and the Legacy Range, with the joke names in `content/game/`.
- **The people.** TJ (orange cap, beard and yellow jacket on the map; green cap and jacket in the Spires), Kayti (long brown hair and a purple puffy; she paints at base camp and shares TJ's tent), and the two friends on Proficiency Peak. TJ is never shown on a route he has not climbed.
- **Zoom** is smooth and continuous, never stepped.

### The Trailhead

A meadow at a trail junction, with the kiosk and its trail register and TJ's two cats, Doot Doot and Peevers. On screen, an intro card stands over three wooden planks, one per destination. The intro reads "TJ Zimmerman is a principal platform engineer based out of Seattle, WA. When he's not playing in the mountains, he's usually hacking on computers. Choose a destination to learn more!" Picking a plank sends him off at once. A flag stands on each destination the visitor has finished.

### Reflection Lake

A run through rainforest to the lake and round it. The forest is a network of single track joined at signs: at each he stops, and the visitor picks the left or the right trail. One arm of every sign names the lake, and every trail that reaches it arrives from the west, heading east. [Record 0014](architectural-decision-records/0014-a-leg-may-end-at-a-sign-where-the-visitor-picks-the-next.md).

| Trail | Where it goes |
| --- | --- |
| Trail In | From the Trailhead past the first card to sign 1 |
| Cache Creek | From sign 1 west along the stream to sign 2, at the fall that comes off the lake |
| Happy Path | From sign 1 up east through the giants to sign 3, half way to the lake |
| Edge Case Rim | From sign 3 on east to the lake |
| Fallback Falls | From sign 2 up east beside the fall to sign 4, at its top |
| Long-Lived Branches | Along the high ground between sign 3 and sign 4 |
| Log Rotation | A spur from sign 4 to a viewpoint over the fall, and back |
| Infinite Loop | From sign 2 west through the fog hollow, out onto the sand on the map, where he stops for the view of the sea (no card), and round onto the Trail In |

Happy Path, Cache Creek, Fallback Falls and Long-Lived Branches can be run either way, so a sign met from another side offers other arms.

The route has three stops:

| Stop | The card comes from | Links |
| --- | --- | --- |
| Who TJ is | A trail sign | LinkedIn, GitHub, Resume |
| In the mountains | The map from his pocket | Strava, Peakbagger, Mountain Project |
| A personal note | His trail journal | All five profiles |

### Proficiency Peak

Iron rungs up into the larch basin, the walk to the foot of the West Ridge (5.7) in his trail cap, which he changes for his helmet at the packs, five pitches with the black-haired man leading, the red-haired woman second and TJ last on two ropes, a fall on the last pitch caught and hauled, the summit, and the descent: a rappel to a ledge, a stuck rope, and a traverse down steep snow with two ice axes.

| Stop | The card comes from |
| --- | --- |
| Platform Engineering | The rack on his harness |
| Site Reliability Engineering | His watch |
| Software Engineering | The guidebook |
| The top of Proficiency Peak | The summit (Resume, LinkedIn) |

### Sideproject Spires

A walk up the glacier to base camp, where the visitor picks a summit; held instead of clicked, a summit shows its climb as a dotted line up the wall. On the walk, where the moraine meets the ice, he kneels for a second to put his crampons on, and his steps crunch from there. By the tent a pot boils on the stove, steam rising off it in puffs and its lid rattling now and then. From each top the other five stand in their order, each with its own thing on it. Each climb is about half a minute, each its own kind of mountaineering, and each ends with a glissade back to camp. Each summit has one thing to click; the card shows the project's stars, latest release, language and licence, read live from the API when it can be reached.

| Summit | The climb | On top |
| --- | --- | --- |
| Bluebird Forecast | Waits out the drizzle under a boulder, then crosses talus, scrambles a gully and its rib, and steps across a cleft to a clear summit | A weather station |
| TJs-Kubernetes-Service | The icefall: seracs, a snow bridge, ladders over crevasses and one tall wall of ice | A server rack |
| hevy-garmin-sync | A steep snow couloir between two spires, kicked up with an ice axe | A weight bench |
| trailhead | Over the notch and astride a thin fin of rock | Coin-operated binoculars that look back down on the map, twice as close with plus or a pinch, and name the place they are over |
| yggdrasil | A via ferrata: a steel cable, iron rungs and a fixed ladder | The world tree |
| Kubernetes-Manifests | The crevasse maze in a whiteout, out of the cloud at the top | A cairn that keeps a stone from each visit |

## 4. Across the site

- **Timeline.** Along the bottom: a mark for each stop, a thumb for him, Start and Stop at the left and the way home at the right. Click to jump, drag to scrub. A finger can swipe along any of the bar, its buttons included. In the forest the trail he is on is named in the bar, under its own stretch, a small signboard stands where one trail ends, and a trail he picks adds its stretch to the bar.
- **Stops and cards.** He stops, the card opens, and one press sends him on. The square in its corner closes it, and so does a swipe up once it has no more to scroll.
- **Trail map.** A map of the same world: every stop is a dot that takes him there, beside the profile links and the settings. The forest is drawn as its network of trails, dashed until he has run them this visit and then inked, and they are listed under the map. The forest and the lakeshore are named on it.
- **Click to walk.** A click or tap on a trail walks him there.
- **Addresses.** Every place and stop has its own path, such as `/sideproject-spires/bluebird`, and so do the page of text (`/page`), the trail register (`/register`), the trail conditions (`/kiosk`), the trail map (`/map`) and the keys (`/keys`). The `#name` form of each, the only one until round 10, still opens it. [Record 0013](architectural-decision-records/0013-addresses-are-paths-and-the-build-writes-a-document-for-each.md).
- **The page of text.** Every card's words and links on one page, with a picture of the map. Its way back returns to where he was, or to the Trailhead when the visit started on it. The web image writes it into the HTML as well, so a visitor without script, a search engine and a link preview read it.
- **A link preview.** A shared link shows its own address: a card's title, its first sentences and a picture of its place by Day. The site's own shows the title, the description and the opening view, and the page of text, the trail map and the keys share that picture.
- **Keys.** Space starts and stops him (hold it to go faster), left and right jump between stops and pick a trail at a sign, where Space does nothing (in the register and on the conditions board the arrows go from one thing to press to the next), and every menu has a key: M or Esc the trail map, N the music, T the time of day, C the trail conditions, R the trail register, P the page of text, K the keys, F photo mode, the backtick the debug menu. The Keys button lists them all, and each top-bar button names its key on hover. Photo mode hides the panels so only the view is left, and can save it as a picture; on a phone it is a button on the Keys sheet, which the trail map opens.
- **The trail register.** In the kiosk at the Trailhead. It opens on the box seen from a step back, laid out like its generated picture: the map of the world behind glass on the back wall, the trail conditions pinned beside it, a tin of pencils, and the book open on the shelf with its real words on the pages. A click on the book zooms into the pages to read and sign them, and a click on the map opens the trail map. The box is also where the trail conditions are: a notice pinned on the box's back wall shows the status and the checklist count, and a click opens the whole board. The kiosk in the world opens the close-up with the board up. Anyone can read it; signing is earned by finishing all three destinations, and from then on a small red flag is up on the box, on the map and on its post in the close-up, as a mailbox's is. An entry stays in the visitor's browser, marked as waiting for TJ's approval, until entries are saved for everyone ([#56](https://github.com/zimmertr/trailhead/issues/56)).
- **Finds.** Things to discover, each counted on the kiosk's checklist: the two cats, the kiosk, Sasquatch, the marmot's whistle, the swim to the island, a snack break, the pika, the tide pool, the ferry's horn, the Dusk sky, the off-route page, and the thing on each summit. Finds are TJ's choice, never invented.
- **Off route.** An address that goes nowhere, or a scene that fails, puts him in the fog on the off-route page, with a 404 in the cloud. The server answers such an address with a 404 too.
- **Timed events.** Weather, animals and the sea make the map feel lived in: a ferry, whales, orcas, an eagle and an osprey fishing, avalanches on Mount Monolith, dust devils and more.
- **The DEBUG menu.** Public: layers, the clock, a sound test, a spawn menu for every animal, a start button for every timed event, a way to jump to any scene or break one.
- **Sound.** Synthesised tunes for each place and effects, off until the visitor turns them on.

## 5. How it is built

The game is plain browser JavaScript with no build step and no dependencies, in `web/www/` ([`web/CLAUDE.md`](../web/CLAUDE.md)). The image's build names each file by its content, so a browser keeps it for good. The map is baked ahead of time into `ground.png` by the render tools in `tools/pixel/`, which also film it, walk every route and measure frame time, all in Docker.

The site is four services and a Postgres database, split by trust ([record 0003](architectural-decision-records/0003-four-services-split-by-trust.md); [`ARCHITECTURE.md`](ARCHITECTURE.md)):

| Service | What it does today |
| --- | --- |
| `web` | nginx serving the game, under a strict content security policy |
| `api` | The public API: each project's GitHub numbers under `/api/v1/projects`, which the game reads |
| `fetcher` | An hourly job that reads each project's numbers from GitHub into Postgres, and runs the migrations |
| `admin` | A private panel on the home network: health and version only, until it approves register entries |

The Helm chart is in zimmertr/trailhead-helm. Every check runs in Docker as a `make` target, and CI runs them all ([`CICD.md`](CICD.md), [`DEVELOPMENT.md`](DEVELOPMENT.md)).

## 6. Plan

1. **Rounds 3 to 5 (done).** The world was built round by round as an artifact TJ reviewed: low-poly 3D first, then pixel art from 2026-11-14. Round 5 merged into `main` on 2026-11-21.
2. **Round 6 (done).** TJ's 38 notes on round 5, issues #33, #34, #36 and #38, the first generated picture, and the repo made ready for a public release ([#54](https://github.com/zimmertr/trailhead/pull/54)). Merged into `main` on 2026-11-21.
3. **Round 8 (done).** TJ's notes on the art pass ([#62](https://github.com/zimmertr/trailhead/pull/62)), a hardening pass and the ideas he signed off ([#66](https://github.com/zimmertr/trailhead/pull/66)), then its drawings remade from pictures and a fault hunt ([#98](https://github.com/zimmertr/trailhead/pull/98)). Merged into `main` on 2026-12-10.
4. **Round 9 (planned).** The ideas TJ picked on 2026-12-10 ([#108](https://github.com/zimmertr/trailhead/pull/108)).
5. **The trail register saved for everyone.** Entries through `api`, approved in `admin`, kept in Postgres ([#56](https://github.com/zimmertr/trailhead/issues/56)). Not yet in a round.
6. **MVP.** The site live on TJ's cluster through the chart.

## 7. Open items

- **Analytics and error reporting.** Not built. The first plan measured visits, errors and frame rate before launch; the game sends nothing today.
- **TypeScript.** The game is JavaScript, with `pixel.js` and `app.js` type-checked through `// @ts-check`. A port is deferred by TJ.
- **The card styles.** Each card looks like the thing it comes from; whether to keep that is TJ's call ([#55](https://github.com/zimmertr/trailhead/issues/55)).
- **Hostnames.** Which hosts the site, the API and the panel answer on is deferred.
