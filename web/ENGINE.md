# Engine Rules

How every animal, plant and solid thing in the pixel world is built. `web/www/rules.js` checks the map against these rules, and the browser suite fails when the map breaks one.

## Animals

- Every animal on the map lives in `critters.js` and is one of its items: a `walker` (the herds, the moose, the bears), a cub at its mother's side, a squirrel that darts, a marmot that scurries, the whale, the eagle, or one of the sea's movers (the orcas and the jellyfish; the ferry keeps the same rules).
- Every animal moves. It has at least two drawings (`f` on its item) and changes between them as it walks, grazes, sits up or breaches. A map animal also wanders, darts or drifts, unless it is a tide-pool animal, which stays in its pool and changes its shape.
- Every animal keeps to its home, which a rule in `land.js` chooses (`habitat()`, the spots). No animal is placed by a written position.
- Every animal says which kind of mover it is to `collide.js` (`col` on its item: `land`, `whale`, `swimmer`, `floater`, `boat` or `flyer`), and asks `collide.js` before it goes anywhere: `canBe` for where it may stand, and the same rule at every few pixels along the way.
- What a map animal does leans on the part of the day, and the rule is one table: `HOURS` in `critters.js`, a row for a kind and an entry for each part it lives differently in (`morning`, `midday`, `evening`, `dusk`; `hourNow()` in `pixel.js` names the part and `update()` is told it). An entry can make some of its acts come up more often (`more`, `often`), move its home to a kind of place (`at`, with the kinds in `PLACES`), widen or narrow its range (`roam`), or send it to ground (`gone`). A new animal joins by adding its row. Never write the hour into an animal's own code.
- An animal whose home moves walks there by a way that `routeFind()` finds round the trees and the water, over the animals' own grid, and back along it. A herd keeps its shape at the new place.
- An animal walks only a line it has looked along from where it stands. That includes the next point of a way `routeFind()` gave it, since the way starts at the middle of its home's cell and the animal may be standing anywhere about it. When it can see none of the next points, it works back onto the way pixel by pixel (`wayOn()` in `critters.js`), and that search asks the ground at most 8,000 times.
- An animal that lives where the shared rule lets no walker stand (the goat on the wall's ledge) gets its ground made ground: `land.js` finds the place by rule and adds its pixels to `open`, and the animal's country is the list of them (`spots` on its item). Never switch the rule off for one animal.
- An animal in a side scene (the forest, the lake loop, the larches, the ridge, the approach, camp) is drawn by its scene. It still has at least two drawings, and it changes between them.
- Every animal answers a click with a reaction true to how it lives, and a click on one is never a find (the finds that already were, the lake's marmot and the pika, stay finds). On the map, `pick()` and `click()` in `critters.js` find the animal and start its reaction; in a side scene, its own `pick()` and `act()` do. A map animal has at least five things to do after its real behaviour (its `does` list and `ACTS` in `critters.js`, or its own list for the marmots, squirrels, cubs, birds and whales): it starts on one at random, takes up the others by itself, and a click steps to the next in order. Each new animal gets a name in `content/game/names.yaml` and a reaction.
- The debug panel lists every walker's five things (`actors()` in `critters.js`) and starts any of them. A new walker is in the list by having a `does`; a new act needs its name in `debug.act` in `content/game/interface.yaml`. A new kind with homes is ringed by the Animal homes switch on its own, in its colour from `ROAM_C` in `world.js`.
- The shorebirds of the low-tide flats are drawn with the sea in `critters.js` and are not map items, so they take no click and have no line on the board. They are the kind `wader` in `collide.js`: only wet sand the tide has bared, off the stacks. They come while the water is out past four fifths of low water, and leave the pools as the water reaches the rims.
- A call that is drawn, on the map or in a scene, is drawn by `callMarks()` with a length from `CALL` in `calls.js`, and shows only while the call lasts, with the sound on or off.
- A young animal that keeps beside its mother and is not an item of its own (the orca's calf, the hen's ducklings) answers a click as its mother does.
- The herd that looks up at a bugle keeps looking until the far bull's answer comes, and so does the bull once his bugle is over (`begun()` and `endAct()` in `critters.js`). A look of four seconds ended before an answer that could come at 4.6, and by then every one of them could be bedded down or walking off with none to hear it.
- A press on something that answers a click does not count as moving until it turns out not to be a click on it (`lastStir` in `pixel.js`). A held click on the jay, which is only there while he has stood still, used to send it off before the release could land on it.
- The places for the hour are found ahead, in idle time, in the order the change of hour uses (`placeAhead()` in `critters.js`). A mother the hour places at once takes her young along (`youngWith()`), and `rules.js` fails young more than 120 pixels from a mother the hour has moved.

## Weather

- The world has one sky, and `sky` in `world.js` reports it: the marine layer, the volcano's squall, the map's gusts and the shadows of its fair-weather clouds. The map draws it. Every side scene reads it from `env.sky` and shows it in its own way with the helpers in `weather.js` (the forest's rain and fog are its own, in `forest.js`).
- A side scene keeps no weather clock of its own, except as what it falls back to when the Clouds layer is off, and a climb's storm, which belongs to its route. `COUNTRY` in `pixel.js` says which country's sky each scene is under.
- Every kind of weather has a start button under Weather in the debug panel, and the button works in every scene with a sky (`WEATHER` in `pixel.js`, `trigger` in `world.js`).
- A new kind of weather goes into the sky report first, then onto the map, then into each scene, and gets its button.
- Rain shows on what it falls on. Still water in the rain takes rings, loses its glints and holds its fish (`stillWater` in `world.js`, `rings` in `weather.js`). Ground and rock go a step darker while `sky.wet` lasts (the map's wet copy of the ground), and the lakeside's boulders and trail dry from the top down.
- A clock that the sky depends on runs in every scene. `tick()` in `world.js` steps the mountain's (the slides and the squall) while another scene is on screen, with a view that is nowhere, so it sounds nothing and nothing counts as observed. Weather that starts from a clock gets its step there.
- Rain that is heard is one sound whose level follows the sky (`rain()` in `audio.js`, set every frame from `app.js`), never a clip started and stopped.
- The debug panel says what the sky is doing in one line (`skyNow()` in `world.js`, the words in `debug.sky`). New weather that lasts gets a name there.

## Events

- A timed event on the map lives in `events.js` (Mount Monolith's and the dry side's) or `life.js` (the Spires', the Peak's, Reflection Lake's and the rainforest's). Each is a row in an `EV` table (`slot`, `first`, `dur`, `ok`) on the shared clock `makeClock()`, and a function that draws it from how far into it the clock is. The clock asks `ok` once for each happening, when it first meets it, and the answer holds to its end, so an event that reads the hour or the light never pops in or out in the middle of one. Something that must follow the light while it plays (the alpenglow, the rainbow) fades with `env.mix` in its draw.
- Where an event happens is read off the land: `spots.life` in `land.js`, a lake's own water in `STILL`, the canopy from `forestAmt`. Never a written position.
- A start button's event that picks its own spot (the serac, the whale's blow) picks it where the button sends the view: the start and `where()` ask the same rule. An event drawn over the sky of whatever view is up (the shooting star) still has a place in `where()`, a spot with sky round it.
- Every event has a start button in the debug panel: its name in `SCENE_EVENTS` in `app.js` (and in a family in `FAMILIES` when its place has a button), its words under `debug.events` in `content/game/interface.yaml`, and a place in `where()`. A button's start happens where `where()` sends the view.
- An event that changes how the ground is drawn (the alpenglow, the dead calm) gives `world.js` an amount from 0 to 1, and `world.js` draws it in the pass that owns those pixels.
- A sound plays once per happening and only when the event is in the view (`sound()` in `life.js`).
- Light that falls on a mountain is measured by that mountain: the skyline's alpenglow reaches a share of each column's mountain (`tall` in `world.js`, from the sky to where its snow and rock give way to trees), so a tall mountain and a small peak are lit alike. An edge of light fades through a dither and never ends on a straight line.
- An event that belongs to the light follows the light, never a clock of its own. The alpenglow starts when the light crosses to Dusk with the map, or a scene that shows it, on screen (`life.turn()`), and comes again before the clock's sunrise (`env.dawn`); a page that opens at Dusk has not seen the light turn. Such an event has no slots in `EV` (`slot: 1e9`), as the rainbow has none.
- A scene says whether an event could start now with `can(name)`, from the same `ok` its start uses. The debug panel greys out a button that cannot (`syncEvents()` in `app.js`); the button stays in the Tab order with `aria-disabled`. An event that waits for Day or Dusk says so in its words, "(Dusk)".
- An event may belong to animals that live at its place between happenings. The mallards of Reflection Lake are kept in `life.js` (`MAL`): they paddle and feed by their own state, the event's clock only starts a flight, and a click starts the same one (`life.pick()`, `life.click()`).
- The debug panel's spawn makes animals as well as moving them: each kind is made by a function in `critters.js` (`elkHerd`, `goatPair`, `sheepBand`, `moosePair`, `bearAt`, `marmotAt`, `squirrelAt`), and a group remembers which of its kind's homes it is on (`home`), so "everywhere it lives" fills only the homes that are empty.
- Every event calls `saw()` and has its words on the conditions board.
- A visit's clock starts in the afternoon (`FIRST` in `pixel.js`), so what a visitor sees first is the afternoon and the sunset. A test or a picture that needs the morning asks for it with `time=` in the address.
- The scenes that look up at summits (base camp, the walk to camp, the larch basin) light them with the map's own alpenglow, at its strength and in its colours (`env.glow()` and `env.alpen`, through `alpenglow()` in `weather.js`), and never keep a glow of their own. A far range in a side scene takes only the rose, in a shallower, thinner band: its pale steps would otherwise all turn orange and draw a stripe along the skyline.

## The Conditions Board

- The board lists what lives and happens in the world in two lists: Observed is what has been inside the view since the page opened, Reported is the rest. The words are `kiosk.sightings` in `content/game/interface.yaml`, one entry per place, each thing under a short name.
- A thing on the board says so where it is drawn: `saw('name')` from `core.js`, only when it is inside the view (`inView()` in `events.js` on the map, the scene's own camera test in a side scene). The name is the one in `kiosk.sightings`.
- A picture of the map drawn for a sheet or the page of text (`api.mapImage()`) observes nothing: what is drawn there is not in the view.
- A new animal or event that belongs on the board gets both: its words in `kiosk.sightings` and its `saw()`. A thing that is never reported stays under Reported for good, so check it with a render.
- A reported line is a button that takes the view to the thing (`whereIs` in `world.js`, `showPlace` in `pixel.js`), and starts nothing. A new thing on the board gets a place there too: an animal has one by its kind, an event by its `where`, and anything else needs a line in `whereIs`. A thing seen only in a side scene is sent to that scene's place on the map: the pika to the Peak, the roped pair to the head of the Spires trail.
- Only what is clear of the page's own panels counts. `app.js` lists the panels in `PANELS` and hands their rectangles to the game (`__api.cover`), and an open sheet or the plain page covers the whole view. On the map a thing reports itself through `inClear()` in `events.js`, and in a side scene through its camera test and `!covered(x, y)` from `core.js`, both with the thing's spot on the screen. A new panel goes into `PANELS`, and a new `saw()` uses one of the two tests. Weather that fills the view (rain, the marine layer) has no spot and is not tested against the panels.
- A sheet and the plain page tell the game they cover the whole view the moment they open (`api.cover([], true)` in `openSheet()`), not at the page's next report of its panels four times a second, which making a scene can hold up.
- The notice in the register's scene counts the board: one for every name under `kiosk.sightings`, and those the game has reported are the observed ones (`UI.kiosk.count` in `content.js`). A name the game reports that the board does not list counts for nothing.
- What has been seen is kept in memory only (`SAW` in `core.js`, `__api.saw()` on the page), so every visit starts with nothing seen.

- Every plant is a thing that stands and sways with the shared wind: `breeze()` on the map and `windAt()` in the side scenes, both in `core.js`. A plant is made of parts (`tree.parts`), and at least one part has a `sway` above 0. `swaying()` in `sprites.js` turns a still drawing into one.
- A fern is a single drawing with `fern: true`, and the map sways it whole.
- Colour in the ground is not a plant. A pixel or a 2 by 2 speck of flower, sage or grass colour in the baked ground (`ground.png`) is the turf's own colour, and it stays in the ground. Anything with a shape (a stalk, a bloom on a stem, a bush, a crown) is a plant, so it is a swaying thing and never painted into the ground.

## Things That Stand Still

- Only rocks, snags, logs, driftwood, sea stacks, ferns and footbridge rails stand still on the map. `land.js` tags each drawing with `tag()` (`bm.what`), and an untagged still drawing breaks the rules.
- The buildings, signs, tents and the register box are set down by `world.js`, so they are not on this list.
- A sign's place is chosen by a rule in `habitat()` in `land.js`, as an animal's home is. A new sign is placed last (after the homes and the events' spots, before `taken.length = mark`), clear of all of them, so that it moves nothing that was there before it. After adding one, `check.sh` must report nothing moved but the new sign.
- Ice that floats is a thing, not paint: the bergs and floes are placed and drawn by `life.js` (`BERGS`), drift with the shared gust (`gustOver()` in `core.js`) and keep to their own water.
- A streamside plant is planted by one rule (`waterNear` and `bankOk` in `land.js`): on the bank, two to seven from running water and never in it, off the sand, on nearly level ground, clear of the trail. Skunk cabbage, monkeyflower, marsh marigold and devil's club all use it, and a new streamside plant is a drawing and a line in that rule.
- Driftwood gathers. `JAMS` in `land.js` finds the creek mouths and the headlands from the land, and every log and bleached branch on the beach is laid by it: logs in heaps at those spots, beside a creek and never on it, each showing whole, and clean sand between. More driftwood goes onto a heap.
- Everything on the map that answers a click lights with one white outline while the pointer is on it. In `world.js`, `via(what, scr)` hands the draw call of the thing `pick()` names a `recorder()`: a screen made with `Object.create(scr)` whose `set`, `blit` and `blitFlip` also mark each pixel in a 96 by 96 window round the thing, and `outlineMarks()` goes round the marks, a pixel out. The register and the board light as one (each row from the leftmost mark to the rightmost). Anything else lights alone, by the marks touching the one nearest the pointer. Anything under 6 rows tall keeps a pixel of ground inside its outline. The tide pool is ground, so it takes `ring()`. A new thing that answers a click needs its draw call wrapped in `via()` and its key in `aim()`.
- A ring closes on an animal the conditions board sent the view to: `ringOn(key)` from `showPlace`, drawn by `sentRing()` once the view holds still, and never on a first sighting. Its centre is the drawing's solid box (`solidBox()`) moved as `crit.draw` moves it (push, ofx, hop, perch, drop).

## Solid Things

- Nothing that moves passes through anything solid. One shared module, `collide.js`, decides this for every mover.
- A solid thing is registered with `collide.js`. On land, these are the rocks, snags and logs that `land.js` tags as solid, the signs, the journal's post, the tents, and the clearance round the kiosk, the register and the lookout. At sea, they are the sea stacks (a distance field) and the tide's bared flats.
- Two land animals never stand on top of each other. A spot a walker picks for itself, and a place it is given for the hour, keeps clear of the others where they stand and where they are going (`free()` in `critters.js`). A new way of moving an animal asks `free()` too. `tools/pixel/soak.sh` checks it over game hours.
- A walk can end short of where it was going (a bugle, a step it may not take, a meeting, a click). Before a walker does anything in place, and when a walk arrives, it asks `free()` where it stands, passing over its mother, its young and its twin, and steps aside if it must (`crowded()` and `aside()` in `critters.js`). It never steps back to a spot it has stepped aside from since it last stood clear, and after four steps aside it stays where it is. An act or grazing never begins on top of another.
- A land animal also keeps off water and off ground too steep to stand on (`W.open`). Trees are part of its own rule in `critters.js`: a walker goes round their trunks, and a cub may climb one.

## The Land and Its Trails

- A cut in the land ends in a slope. Where `land.js` cuts a stream's valley to an even grade, the ground inside the cut's square is given back toward its edge, so no wall is left for the map to paint as rock. Do it after the streams are routed, so the water does not move.
- A trail leaves the junction level on the screen. `level()` in `land.js` finds, for a step east or west, the depth whose picture row matches the junction's. `join()` drops the last point of each part it is given, so each part starts on the point the one before ended on.
- Every trail in `C.trails` is trodden, bridged and kept clear by the same code. A trail he walks also needs a path in `world.js` (`paths`) and its points in `W.trails`.
- He comes in up the south trail (`arrive` in `pixel.js`): at a run as the page opens at the Trailhead, at a walk on leaving the off-route page. The view, the sign and the page are the opening's all the while. A route asked for meanwhile waits at the junction (the map's `hold`), anything that does not set out from the junction drops the arrival, and reduced motion never plays it. `arrive=0` in the address has him stood there from the first frame, for screenshots.
- The rivers' lines are kept by the bake, in the `rivers` text chunk of `ground.png`: `land.js` reads it, and `bake.html` and `tools/pixel/bake.mjs` write it. With a bake `routes` is empty, so code that needs a river's line reads `LAND.rivers`.

## Side Scenes

- Words drawn in a scene (`letters()` in `climb.js`, and anything drawn with words in it, as his phone's screen) are drawn twice the size when `scr.small` (`core.js`): a phone held upright, or a scene pixel under one and a half of the page's pixels, as on a phone on its side. A new word in a scene follows it.
- Longer words for a visitor to read, as the larch basin's work history signs, go on a name plaque, not into the picture: the scene's `labels()` answers each one in view with `tag: true`, a `name` and, for a second smaller line, `sub` (`app.js` keeps a plaque with `sub` whole on the screen). A scene made by `shell()` in `side.js` answers only the methods its list names, so `labels` must be in it.
- Water is drawn on `env.wt`, not `env.t`: the same time, except that under reduced motion it steps four times a second. Lakes, rivers, falls, the sea's surface and the glint colours `present()` cycles all take it, on the map and in every scene; what lives on the water keeps `env.t`. A new piece of water takes it too.
- TJ stays in the picture. A scene's camera that follows someone else keeps him a few pixels inside the view, and a scene may ask for smaller pixels while what it must show does not fit across the window: `scale(scr)` returns the size it wants, or nothing for the usual one, and `pixel.js` glides there and back. The West Ridge does both, so a phone held upright shows him at his stance while the climber is a pitch away. A scene that asks keeps the size until everything fits at the usual one with room to spare, so it does not flick back and forth.
- His run is eight frames from the side and six from the front and back (`makeRunner()` in `tj.js`), every frame as far from the next. A scene or the map picks his frame with `cycle()` and the distance he has gone over `SIDE_STRIDE` or `FRONT_STRIDE`, never with a frame count of its own, so his feet keep pace with the ground and a new frame needs no change anywhere else.
- A side scene's ground is painted as deep as a tall, narrow window sees. On a narrow window the trail sits at 62% of the height (`baseline()` in `side.js`), so more than a third of the window is below it, and `drawStrip()` fills whatever lies below a strip with one flat colour. `tools/pixel/sweep.sh` on a phone notes a picture that ends in such a band, and a browser test fails on one in every side scene and in every kind of climb (the knife-edge at three phone sizes).
- Air drawn below a crest (the haze under the knife-edge) uses only the paler steps of the sky (`skyband` 7 and up, `sky` 2 and up). The deeper ones are `SKY` in `core.js`, and the night's stars and the aurora land on them.
- Air under a crest pales downward to its haze and deepens again under it, and never puts its deepest step in the middle of a tall window. At Dusk the middle steps of `skyband` (7 and 8) are mauve-purple, so a wide band of them reads as a heavy stripe.
- Rows added under a picture get their plants and stones from an `rng()` of their own, so nothing above them moves.
- The view stays on the painted strip. A scene whose strip does not wrap clamps its camera between 0 and the strip's width less the window's (`climb.js`, `ridge.js`).
- A scene notes each animal as it draws it (`census()` in `side.js`), in the shape the map's animals have. It notes them only after `window.__animals()` has asked once, so anything reading it asks, lets a frame pass and asks again. `window.__animals` answers for whatever scene is drawn, `ground` says whether an animal stands on its ground where the scene knows it, and the soak checks every scene.

## Keyboard

- A sheet (`openSheet()` in `app.js`) is a dialog: while it is open everything else on the page is inert, and it is named by its `h2`. The page of text does the same. Anything new that opens over the page follows them.
- When a sheet closes, the focus goes back to what opened it if the keyboard opened it. After a click it goes nowhere, so Space still starts and stops him.
- A panel that can hold the focus is hidden through `hide()` in `app.js`, never by setting `hidden` on it: `hide()` takes the focus off what is inside first. The browser moves the focus off a hidden button only when it next draws, and a Space typed before then went to the button and did nothing.
- Whatever moves him to a milestone (`goto()`, `scrub()`, `key()` in `pixel.js`) first checks that the milestone's scene has arrived (`leg.scene.later`), fetches it if not (`wake()`), and lands when it has.
- The canvas is the world's landmark, a region named "The world" with the picture described in the text inside it (which the build also takes for the link preview's image description). The page of text is the one `main`, so nothing else becomes one.
- Two browser tests hold this: the checker and the Tab key over every card, sheet and menu by Day and at Dusk, and a whole visit by keyboard with reduced motion on. A new card, sheet or menu is added to the first.
- F is photo mode (`photoKey()` in `app.js`) in every scene, so a scene's `key()` never takes F. Photo mode hides every panel through `.photo body > :not(...)` in `style.css`; anything new that must stay in view in photo mode is named there.
- Nothing the build writes into `index.html` may depend on the day it is built: the page is served until the next build. A release is given there by its date and counted only in the browser, by the visitor's clock (`when` in `page.js`).

## Phones

- The world's pixels (`--px`) are 1 wide on a phone, so a size written in them is half or a third of what it is on a desktop. Anything that can be tapped has a floor: `min-height: max(calc(var(--px) * 9), 24px)`. Nothing to tap is under 24 by 24. The route's slider, the register's Close and links answer a tap in 44 by 44, drawn no bigger: a `::before` laid past the element (`style.css`), as the trail map's dots do. A link's reaches round its middle and is laid out from inside its border, so it is 48 there to be 44 with the border; the slider's and Close's reach upward, since the screen ends just below them. None has a `z-index`, so a card's sticky foot stays over the links that scroll under it. The stylesheet's budget is tight, so the reasons live here, not in its comments.
- What sits under the top bar is placed with `--under`, never with a count of pixels: the page measures the bar (`topHeight()` in `app.js` sets `--top`), which can be two lines tall on a phone.
- A card, a placard or a page that is too tall scrolls. Nothing in it shrinks to make room (`flex-shrink: 0` on what it holds).
- A new card, sheet or menu is added to the browser test "on a phone ... every card, sheet and menu fits", which opens each at five phone sizes.
- A card's button sits in `.foot`. On a phone the foot sticks to the card's foot and takes the card's own background and frame. A new kind of card sets its padding through `--cl`, `--cr` and `--cb`, never `padding`, so the strip reaches its edges.
- On a phone each stop of the route bar is a post, and only the next one he has not passed is named (`nextMark()` in `app.js`). The name stays between the bar's buttons and never shows while a card, the sign or a tab stands above the bar.

## Music

- On Auto the tune and the set of instruments both follow the place: `PLACES` and `PLACE_SETS` in `audio.js`, with the scene's name as the key. A new scene gets a line in `PLACES`, and one in `PLACE_SETS` if it should not play the first set.
- The tune and the set change only at the bottom of a fade (`fadeTo()`), never in the middle of a bar.
- A tune or a set the visitor picked by hand stays until they pick Auto again, and is kept between visits.
- The music menu's two sliders set how loud the music and the effects are (the effects' takes the place's background sound with it), and are kept between visits. They scale gains after the measured balance, so the loudness checks below measure them at full.

## Loudness

- Loudness is measured, never guessed: `tools/pixel/sound.sh` plays `audio.js` into a buffer and reads it in LUFS, where the visitor hears it, after the mixer and the limiter. `check.sh` fails when the balance below is broken.
- Every tune plays at one loudness through every set of instruments, within 1 LU. A set's `level` in `SETS` turns its music up to the first set's, and its `tunes` evens out tunes that the set itself plays unevenly. A new set or tune is measured and given its numbers before it ships.
- An effect is as loud whichever set plays it, within 3 LU. `fxVol` in `SETS` is how loud an effect's square and triangle notes play through that set's voices.
- Every effect can be heard: its peak is above -40 dBFS. Filtered noise is far quieter than its volume number suggests (a low rumble keeps a hundredth of the noise's power), so a noise effect's number may be well over 1.
- A place's bed sits between -44 and -35 LUFS, under the music and never gone.
- Nothing clips. The loudest tune, the loudest bed, heavy rain and the five loudest effects at once, three times over, stay under -1 dBFS.

## Cost

- Every per-pixel loop goes in its own small function, outside the map's `draw()`.
- The zoomed-out map at Dusk stays under 16.7 ms a frame. `tools/pixel/check.sh` measures it.
- Every scene keeps up on a phone four times slower than this machine: 95 frames in 100 under 16.7 ms. `tools/pixel/slow.sh` measures it; run it after a change to how a scene draws.
- Nothing that can be made ahead is made by a frame. A table or a picture that a scene will need is made when the browser is idle (`requestIdleCallback`) or by `warm()`, never by the first frame that wants it. Work put off with `requestIdleCallback` is given a `timeout`, since a page that draws every frame on a busy machine may never be idle.
- What does not change over time is worked out once for a size of window, and smooth noise that does change is worked out on a coarse grid and read between its points, never asked for afresh at every pixel.
- What a rule finds over the whole map goes into the bake. The page's first paint waits for `land.js`, so a rule that throws dice over the map (the animals' homes, the streamside plants) writes what it found into `ground.png` as a text chunk and reads it back when the page opens. Time a new rule in the page before it ships: Lighthouse fails the build past 3,000 ms to the largest paint, with the processor slowed four times.
- What the input gives in CSS pixels stays in CSS pixels (the mouse's spot, the panels' rectangles) and is turned into the view's pixels at the size the frame is drawn at. The view's pixels change size with every zoom, and the canvas is kept as large as the widest view so far, so its own size does not say how large one is.
- A local is never given the name of a `core.js` export. A local `const LIGHT` once hid the imported table and drew black bands where light shafts and the still water's glints belong.
- A table a scene needs for the window's size is made from that size (`windowPx()` in `core.js`) as soon as its module loads, a few rows a frame or in idle time (`whenIdle()`). The frame that first wants it makes only the part it reads that is still missing.
