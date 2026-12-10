# The Art Pass

How to redraw a piece of the game in code after a generated picture, and what the art pass of v0.5.0 (every model, texture, sprite and painted piece redrawn that way) learned about it. [`design/TRAILHEAD-ART.md`](../design/TRAILHEAD-ART.md) decides when a picture is used and how it is made; this page is the second of its two ways, a picture as a reference for code, worked through in practice. The bar every change meets is in [`docs/DEVELOPMENT.md`](DEVELOPMENT.md) (The bar), and the rules every animal, plant and solid thing keeps are in [`web/ENGINE.md`](../web/ENGINE.md).

<hr>

## Redrawing One Thing

1. **Read the code and render the before.** Render it from the last release (DEVELOPMENT.md, Looking at it, says how to export one), by Day, at Dusk and on a phone, up close. Write down in one sentence what is wrong with it before drawing anything. The before was often worse than expected (Mount Monolith's glaciers hung like pleats), and sometimes already good enough to leave (the humpback's breach, the lookout, the map's small birds).
2. **Generate pictures on the R9700** with both `z-image-turbo-trailhead` and `qwen-image-2.1`: several seeds, at the angle and framing the game shows the thing. Review every picture at full size and pick one, or one per feature (Picking a Picture, below). The pick's line of the job's log goes in `design/art/<ID>/log.jsonl` (one line per feature where there are several picks, and the picture an edit started from), and the whole log goes with the pictures; the PNGs stay out of Git (TRAILHEAD-ART.md, Keep the source).
3. **Draw it in code after the picture, never from its pixels.** Block out the shapes and proportions first, then add detail in as many passes as it takes, in the game's palette and pixel size, with light from the upper left. Keep the drawing's size, foot, seeds and outline unless the item is about them (Changing Art Without Moving the World, below).
4. **Compare and check.** Side by side with the before, up close, Day, Dusk and phone, then `tools/pixel/check.sh`. Ship it only if it is better. If it still is not after fixing, keep the old drawing and write down why: the bushes stayed as they were because two leaf clumps at 14 by 10 came out squat and flat-topped.
5. **Write down each call** in the commit or the round's log: what the picture showed, what was drawn, and every first try that failed and why. The failed tries are where the lessons below came from.

<hr>

## Ranking a Pass

When there is more to redraw than time, rank each piece by what it gives for what it costs:

- **Seen** - how much of the screen it fills and how often a visitor sees it. The map is on screen most of every visit, so its pieces lead; a scene is seen for a few seconds on one route.
- **Gap** - how far below the bar it is now. A piece that is already painted gains less than a flat white fan.
- **Cost and Risk** - anything in `land.js` changes the baked ground and can move trails, signs and animals, so it needs `bake.sh`, `check.sh` and a walk of every route. A sprite in one scene is cheap and safe.

<hr>

## Picking a Picture

- **Run both models on every piece.** Neither won throughout. `qwen-image-2.1` won most landforms and compositions (the Spires, Monolith, the walls, the falls, the moraines, the sea stacks) and most animals and objects (the marmots, the cats, the bear and the ram, the ferry, the tents, the kiosk). `z-image-turbo-trailhead` won most surfaces seen close: the burned snags, the tide pools, the driftwood, the Palouse's swells, the meadow's turf, the firs' tufts, the trunks' moss, the clouds and the off-route page's snow.
- **What the style model gets wrong.** It draws rows of matching shapes (pyramids for the Spires, five bullet-shaped towers, towers as buildings), faces animals toward the viewer, and swaps a subject for a stock one: agave fans for sage, wagon wheels for tumbleweeds, ice caves for a glacier, a stone ring round a tarn, big-headed cartoon runners, broadleaf trees for larches.
- **What Qwen gets wrong.** Small things that come in numbers (tide pools, driftwood, snags, granite slabs) come back as a field of them seen from high up. It washes rock blue, and any ice word in a wall's description turns the whole wall to ice. It drew sand dunes for rolling hills, neon meadows, an almost black rainforest, a black band for a far shore, and sprite sheets with the pine trunks broken in two.
- **Ask for what you need outright.** A count ("exactly four, only backs and fins above the water") and a proportion ("low domes twice as wide as tall") both worked where a description alone did not. Every word is drawn literally (TRAILHEAD-ART.md, Making a landmark): "a granite bench" came back twice as a stone bench to sit on, and ribs spreading "like fingers" as an even fan.
- **Edit the game's own picture for a scene.** For a scene that is already laid out, an edit of a screenshot told to keep its layout gave detail on the composition the game has. From a prompt alone Qwen put the horizon low and left the glacier blank. Ask for the detail in clusters with smooth ground between, or the edit keeps too little.
- **For air and sky, the layout does not matter.** A Qwen edit of the game's own phone view, told to keep everything above a line, still moved the whole layout. What the picture was for is how the air grades and how a step's edge breaks up, and that carries over whatever the layout. Both models agreed that air under a crest is deepest right under it and pales downward into haze; neither put a deeper band in the middle.
- **For mist, read the shape and never the strength.** Qwen's edits of a Dusk view darkened it to near night, even when told to keep the brightness, and painted the mist opaque and near white, which the game's veils cannot reach. The style model paints mist the way the game's veils already look, in translucent bands with a speckled top edge. However, from a prompt it laid boardwalks across the bog, and image to image it repainted the trees.
- **For a small thing that moves, read the silhouette from the style model's scene.** From a prompt it gave the dust devil its offset puffs, its seams and its skirt. However, its sprite sheets turned the thing into an object (a spinning top, an ice-cream cone), and Qwen's sheet, near the game's size, repeated one frame. So a sheet only checks the size.
- **For a thin far line of small things, edit the game's own view.** From a prompt both models drew the far shore's firs one by one at even spacing, which is the comb the game already had. The edit gave the rhythm of the line: clumps, gaps and many heights. Judge such a line at the game's scale first, and take only its rhythm, since the edit's trees were soft, too tall and dropped the sand.
- **For light (a bow, a glow, a sheen), Qwen from a prompt draws the effect truer.** It got the scene wrong (a lone pool in the dark) and the spray bow right: a thin part of an arc, faint, brightest low in the spray. The style model fell back on a cartoon rainbow on half its seeds. The edit of the game's own view gave the size and the place.
- **For small gear, the style model's sprite sheet gives the clearest silhouettes.** Its gear in a scene comes out far too big, so take the shapes from the sheet and the scale from the game.
- **Ask both models for a sprite sheet every time.** Qwen's sheet of the shorebirds came out at the game's own size, the first picture to manage that, and the style model's did for the gear. The style model's sheet of a bird in flight drew gulls with a second bird stuck to each.
- **The style model draws a young animal as a toy.** Asked for a mallard duckling, brown and yellow, it drew yellow bath-toy chicks every time. Qwen drew a wild one, and the dabbling pose.
- **The style model draws a named wildflower as a garden one.** Asked for a glacier lily it drew tulips and bells. Qwen drew the swept-back petals.
- **For something inside a scene the game already has, edit the game's own crop.** For the sea's glow and the rivers' flecks only Qwen's edits of the game's crops answered: from a prompt Qwen drew flat neon fields and the style model drew daylit surf or side views. An edit also adds things it was not asked for (stones, white water), so take from it only the feature asked about, and pass over a dotted lane line where it was asked for flecks along the current.
- **Light in breaking water is a line first.** Plankton glow at Dusk lights the edge where the wash meets the sand in one unbroken line, and the scattered dashes crowd behind it and thin out to sea. Glints scattered over the wash alone read as noise.
- **For a mark laid over the picture, ask with the game's own crop** what a hand-drawn 16-bit game uses there. The edits agreed with each other: arcs spreading from the mouth for a call, a thin white ring edged dark for "this one", a route edged in white on a map. Asked to change only a line, an edit may change its colour too, so name what must stay.
- **A route on a small map needs a light edge either side** to show on every ground it crosses. Colour alone sinks into dark forest at the size of a map on a wall.
- **A mark that sinks under a line loses its spread-out parts before its body,** or it reads as something else: a setting sun is a dome without rays, and every picture drew it so, even an edit that started from a frame with the rays still on.
- **For art in CSS, measure the bytes the server sends,** not the file: the served body and its headers came within 13 B of Lighthouse's count, where gzip on the workstation was about 2,400 B short. A comment costs bytes too. Squares of `box-shadow` with a spread draw a pixel disc in three or four entries.
- **A sprite sheet near the game's size** checks a silhouette quickly: the bear's hump, the ram's curl and the squirrel's tail all came from one.
- **Take each feature from the picture that has it best.** The trees' leaves came from three pictures (maples, ponderosas and aspens each from their own), and a runner-up often had the one thing the pick lacked. When a repaint comes out washed out, use the composition itself as the reference.

<hr>

## Drawing It in Code

### Light and Outline

- **Each form is lit on its own west edge** and darkens toward its east seam: basalt columns, moraine gullies, granite buttresses, slabs, trunks, puffs of cloud. Light the form, not only the whole object, or it reads flat.
- **The dark edge goes only on the shaded side and underneath, never along the top.** Outlined all round, a fir's layers stood apart as pills, close snags ran together like barbed wire, and a leaf clump wore a dark ring. Drawn on the shaded side only, each trunk reads on its own and a lit side stays soft against the grass. Clouds take no outline at all, since the sky behind them has none.
- **An outline fills a narrow gap in a silhouette as a black block.** A squirrel's tail curled over with a gap above its head turned into one; close the gap and tell the parts apart by colour.
- **A hole the ground should show through is cut after the outline.** The coiled rope's hole, cut before it, was filled with ink and the coil read as a sleeping bag.
- **One mountain lit as one dome.** Lit glacier by glacier, or with a shadow cast down every cleaver, each glacier read as a pleat.

### Anything Even Reads as Built

The art rules warn against evenly spaced patterns. At this pixel size, any regular repeat reads as something made by hand:

- Ledges across rock read as brickwork, and so did columns broken too often, serac columns in straight rows, and blocks laid in courses.
- Narrow planes of one width read as organ pipes, narrow corners as paper slats, ledges at a steady rate as stitching, and a warm edge on every column as a wooden fence.
- Domes of one width in a row read as a row of thumbs. Ledges and snow runnels at every turn crossed like window bars.
- Steps across a stream at a steady interval read as a ladder, and so did joints in a band of pale rock. Flower heads side by side at one height joined into dashes.
- Crack fields everywhere read as rain; small cells cracked all round read as cobblestones or gravel.
- Puffs of a column that jump sideways at each boundary read as stacked plates, so the offset is blended from one puff to the next and the column bends. A lit edge drawn on every row reads as a post's edge, so it is broken into grains.
- A row of small things placed by one rule at a fixed period reads as a comb or a fence (the far shore's firs, one spike every 4 pixels). Place each by its own dice in a cell, weight the dice with a slow noise so they clump, tie the height to the same noise so the clumped ones stand taller, and keep a low unbroken base under them.
- Four of a kind in a row read as one stamp (the brood behind the hen). Each gets a small mark of its own and its own beat, made once as bitmaps for each animal.
- A ring of one flower all round a patch reads as a stamped border (the lilies round the snow). A slow noise cuts gaps so they clump, and each is drawn one of several ways picked by a hash of its spot.

The fix each time: vary every form's width and height from its own dice, keep a feature to fields and places instead of everywhere, break long lines into segments, step most towers down to a shoulder on one side, and alternate short and tall.

### Size, Colour and Dither

- **Fewer, larger forms.** Forms only a few pixels across read as noise. Granite slabs read at 26 wide and not at 11, the maples' leaves as a few large flat sprays, the icefall as big light blocks, and a wall's shaded corners at up to half a buttress wide.
- **Cyan or blue lines read as water.** Crevasses in glacier blue read as cyan lines and the crater as a pool; drawn in the snow's own shade they read as snow.
- **Pale on pale floats.** Driftwood in a ramp whose middle step is the sand's own colour floated off the beach; a warm darker underside and a three-pixel shadow sat it down.
- **A solid dark core reads as a hole.** The tumbleweed's dark centre read as a doughnut, and black lichen blotches read as holes in the rock. Speckle and small patches read as lichen.
- **Dithered middle tones turn to dots.** The Palouse lost its swells, a peak turned to grey speckle, and a mirror dithered with the water read as grain. Broad flat planes a shade apart, and half the dithering, read as the pictures do.
- **Air reads as broad steps when each step stays flat for its first half** and breaks into horizontal runs of the next step only after that, runs of a few pixels to about 15 (`vnoise(x / 15, y)` on whole rows). Breaking up from a third of the way in hatched the whole air like scanlines. A layer meant to read as a shape (a far ridge) needs its first step clearly deeper than the step above it, about one and a half steps of `skyband`.
- **An object keeps its ramp everywhere.** The Spires are drawn on the grey `rock` ramp on the map, at camp, on the walk in and on every climb; the brown `granite` ramp read as mud beside them. Matching a picture to its material's ramps is in TRAILHEAD-ART.md (Colours).
- **Dust thrown afresh every frame reads as static.** The dust devil's grains changed twelve times a second and it flickered. As a few lit forms whose grains change five times a second it reads as dust. Dust in the ground's own tan disappears, so the lit side stays white and the shade tan.
- **Light drawn over the game loses most of its strength over the brightest things under it.** The bow at full strength across the fall's white water read as a striped plank laid in front of it; at 15 percent there it reads as light. A thin band of even width reads as drawn even in pale colours, so a slow noise breaks it into solid, dithered and missing stretches, and drifts if what it stands for moves.
- **Light thrown on the ground starts at its source and falls off.** The headlamp's pool set ten pixels ahead of his feet read as a painted disc however it was dithered. Worked out on the ground (a map row is two columns deep), starting at his feet and stretched along the beam, it reads as light.

### The Map's Angle

- **Crevasses run across the flow, bowed downstream.** Run along it they read as a waterfall at the map's angle; run back into a glacier only 20 rows deep they read as commas.
- **A lake on the map mirrors what a walker on its shore would see.** From the map's height a true mirror shows only the meadow behind the lake, or the sky if the sight line is raised. Reflection Lake turns Monolith upside down along its far shore and squeezes it to about three quarters of the lake.
- **Shrinking a dithered picture loses something.** Taking the nearest pixel loses thin lines; taking the rarest colour keeps them but makes the dither speckle all over. The lake scene keeps the nearest pixel.

### What Fits at What Size

Measured on the sprites the pass drew, so the next drawing starts from what is known to read:

| Drawing | Size (pixels) | What fits, and what did not |
|---|---|---|
| Bird (`speck`) | 7 by 4 | Dark wing strokes only; they read as distant birds |
| Glacier lily (`LILY` in `approach.js`) | 5 by 5 | A bare arched stalk, a hanging bloom with two petals rising either side of it (a small Y), anthers below, two leaves at the foot. A bloom of scattered dots read as nothing |
| Duckling (`CHICK` in `life.js`) | 8 by 4 | A brown cap, a darker eye line, a yellow face and breast, a brown back. The cap must be a step lighter than the eye line, or the two run together |
| Orca calf (`calfBack`) | 11 wide | Its mother's own marks made smaller: a hooked fin two pixels wide at the root, lit on its west edge, and a pale saddle behind it. A one-pixel stick of a fin read as a simpler animal, not her young |
| Sandpiper (`WADERS.sand`) | 6 by 4 | A grey-brown back over a white belly, a dark two-pixel bill angled down, legs. A white face made it a speck |
| Oystercatcher (`WADERS.oyster`) | 10 by 5 | Black above, a white belly, a long orange bill and two-pixel pink legs. All black it read as a blob |
| Shorebird in the air (`waderFlying`) | 7 by 4 | Spread wings, a white belly, and the bill pointing the way it flies. Side-on with one wing over the back it read as a dart |
| Far climber (`climber` in `camp.js`) | 5 by 6 | A helmet, a jacket and limbs in a lopsided pose (one arm up, one knee up, swapped between frames). Without limbs, at 3 by 4, it read as a dot; four limbs spread evenly read as an x |
| Coiled rope (`ropeCoil`) | 13 by 5 | A ring of loops with a groove and a tie. Flat lobes either side of a tie, the textbook coil, read as a duffel bag |
| Sage (`sageBush`) | 11 by 7 | Four lobes and a broken rim; trimming more of each lobe shrank it to a lump |
| Bush, shrub | 14 by 10 | Not two leaf clumps: they came out squat and flat-topped |
| Tumbleweed (`weed`) | 15 by 15 | Six great circles and nine twigs past the rim; eleven filled the ball solid |
| Tent (`makeTent`) | 16 by 11 | A low dome with poles, a tied-back door and guy lines; as tall as a triangle it read as a beehive |
| Squirrel (`squirrel`) | 12 by 10 | An S-curled tail, a tufted ear and a pale chest. The chipmunk, at 0.82 of it, holds one dark and one pale stripe, not three |
| Marmot | 18 by 14 | A grizzled cape stopping at the hips, and a face in three steps: white muzzle, black band, cape |
| Kiosk (`makeKiosk`) | 26 by 26 | Seven roof courses and four notes with a small map; a map filling half the board shrank the notes to pins |
| Elk (`elk` in `fauna.js`) | 46 by 40 | Antlers one pixel wide with a brow tine and three tines, drawn after the outline |
| Cloud (`makeCloud`) | 56 by 20 | Five to seven puffs on a flat base, white and pale blue only; a warm white body read as dirty stripes |
| Mist on the map (`bogMist`) | 186 by 46 | One soft lens of veils with streaks. Banks with gaps and pointed ends, as a picture has them, read as stripes or planks: they need far more rows than a mist on the map has |

- **Thin lines on a slant need two rows.** The ferry's window bands, one row deep on its slant, broke into dashes.
- **A one-pixel pole cannot lean.** The off-route page's wand broke in two at a lean of one pixel, so it stands upright.
- **A veil that clears over trees takes the mist away.** The map looks down on the canopy, so a mist that reaches past a clearing lies mostly over crowns. Letting tree pixels show through it left the bog's mist faint.

<hr>

## Changing Art Without Moving the World

- **Keep the size, the foot, the seeds and the outline**, and change the fill and the light. Other code reads the shapes: the land, the moraine lakes, the river and the avalanches are all worked out from Monolith's outline and its cleavers' feet, and a route's summit is read from one column of Proficiency Peak.
- **A wider shape moves placed things.** Broader shapes reach under the spots the placement dice try, so a sign, an elk, a bear's home, the whale and serac falls all moved when the Spires' glacier widened. `check.sh` lists what moved; check that each still stands where its rule wants it ([`web/ENGINE.md`](../web/ENGINE.md), Things That Stand Still).
- **New detail draws from dice of its own, or from `hash`**, never from the drawing's shared `rand`. The trees' leaf clusters are placed by hash, so no tree's `rand` runs differently and every trunk stays where it was; the larch basin's slabs (`HUMPS` in `larches.js`) have their own dice, so nothing else in the scene moved.
- **Bake after every change to `land.js` or what it imports**, even when no pixel changes ([`docs/DEVELOPMENT.md`](DEVELOPMENT.md), The bar). `land.js` imports `core.js`, `monolith.js`, `scenery.js`, `mapfauna.js` and `sprites.js`, so a sprite change or a lint fix in any of them makes the bake stale.
- **Every drawing costs script bytes on the start page.** The budgets are in [`docs/LIMITS.md`](LIMITS.md) and are never widened to make room; moving one is TJ's call. Make room by deleting drawings that are exported but that nothing draws, by writing the drawing more compactly, and by keeping a scene's code in the scene, which loads only when a route reaches it.
- **Frame times drift about a millisecond between sittings.** The pass measured 11.2 to 13.6 ms for the zoomed-out map at Dusk, and one rise of almost a millisecond was the machine and not the change. Measure the before and the after in the same sitting.
- **A redraw invents nothing.** No farms or fences on the Palouse, no floating ice, no pool at a fall's foot (that changes the land), no new animals. Anything new goes into [`docs/IDEAS.md`](IDEAS.md) for TJ to pick, as finds and words always are.

<hr>

## Shared Drawing Helpers

- **`litBack(b)`** in `core.js` lights the top pixel of each column a step up its own ramp. Run it before the outline, and an animal is lit along its back from the upper left like every other.
- **`mixTable(to, amount, only)`** in `core.js` mixes the palette toward any colour, optionally only within some ramps. `veilTable(amount)` is `mixTable(R.fog[2], amount)`.
- **`clump(r, name, rand, hang, shape)`** in `sprites.js` fills a leaf clump with small lit clusters placed by hash. `shape` is `'pad'` (flat sprays, for maples), `'tuft'` (needle clusters, for pines), `'tall'` (upright clusters, for aspens) or left out (round, for junipers).
- **`makeConifer(seed, H, W, name, tiers, o)`** in `sprites.js` takes `o.tufts` for ragged tufted layers (`tuftTier`); `makeSpruce`, `makeFir` and `makeLodgepole` take it as their second argument. The scenes pass it; the map's small trees keep the plain layers, which read right at their size.
- **`boards(fb, VW, x0, x1, y0, y1)`** in `kiosk.js` draws the register box's back wall, so the kiosk view and the page view share one wall.
- **For renders**, `debug=-mist,-clouds` takes the weather out of the way and `start=tide` starts the low tide, so the tide pools can be seen.

<hr>

## Where the Detail Is

- **The full log** of the pass, every item's before, pictures and calls: `git show f493860:docs/ART-PASS.md`.
- **The prompts** of the pictures each item was drawn after: `design/art/<ID>/log.jsonl`. A is the map's landmarks and textures (A01 the Spires and their glacier, A02 the background mountains, A03 Monolith, A04 Proficiency Peak, A05 the larch basin, A06 cliffs, A07 the Palouse, A08 the coulee, A09 rivers and falls, A10 Reflection Lake, A11 moraines, A12 moraine tarns, A13 the burned trees, A14 the orcas, A15 tide pools, A16 driftwood, A17 marmots, A18 the cats). B01 is the register kiosk (`register/` holds its first picture). C is the same landmarks in their scenes (C01 camp's Spires, C02 the glacier walk, C03 the West Ridge, C04 the larch basin scene, C05 the lake's peak, C06 the Spires' climbs). D is the rest of the map (D01 conifers, D02 the sea and stacks, D03 broadleaf trees, D04 meadows, D05 the Trailhead's signs and kiosk, D06 big animals, D07 the whale and ferry, D08 boulders, logs and shrubs, D09 the lookout, tent and journal, D10 clouds, D11 sage and tumbleweeds, D12 small animals). E is the rest of the scenes (E01 the rainforest, E02 the walk to camp's slope, E03 the scenes' animals, E04 the off-route page, E05 the people). Later rounds' items are `R8-<item>/` and so on.
- **The pictures** themselves: `~/Documents/trailhead-art/generated/<ID>/` on TJ's workstation, never in Git, each job with its whole log, runners-up and all.
- **The before and after** of every item, with the chosen picture and the runners-up: https://claude.ai/artifact/F2Gj2fFw5W1qg1btAjHwYw
