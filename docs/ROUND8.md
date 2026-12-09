# Round 8: The Last Two Parts

The checklist and log for the two parts TJ added to round 8 on 2026-12-07, worked through by an unattended loop on branch `round8-remake`, in a PR of their own. Round 8 itself merged that day as https://github.com/zimmertr/trailhead/pull/66 (v0.6.0). This file is deleted when both parts are done, as the round's first checklist was (`git show 42d1b4d:docs/ROUND8.md` has that one, with everything TJ picked before; the tag `archive/round8-final` keeps that commit reachable).

<hr>

## 1. What TJ Asked For

On 2026-12-07 TJ was asked what a loop should spend the rest of the week's usage on, and answered: "Prioritize remaking the drawings from pictures. Once that finishes, then perform the fault hunt." Later that day he had round 8 and the site speed PR merged first: "lets merge 66, then 88, and then do the oustanding loop work in a new PR".

- **Part M** - the drawings of parts K and L were made in code without pictures while the R9700 was out of reach ("We can always remake them later using local image models"). Each is redrawn pictures first. The list is https://github.com/zimmertr/trailhead/issues/37#issuecomment-7413730408.
- **Part N** - a fault hunt: the hour-long animal traces, the soaks and the suite in Chromium, run again and again, and whatever turns up fixed with a test. On 2026-12-08 TJ took Firefox and WebKit out of it ("Drop them"): the other engines stay on demand.

<hr>

## 2. Ground Rules

**How one drawing goes (part M)**

1. Read the item and the code it names. Render the before from `v0.6.0`: Day, Dusk and a phone, up close; film anything that moves (`frames.sh`). Write down in one sentence what is wrong with it.
2. Follow [`ART-PASS.md`](ART-PASS.md), Redrawing One Thing: pictures on the R9700 through the `generate-image` skill, with both `z-image-turbo-trailhead` and `qwen-image-2.1`, at the angle and size the game shows the thing. Review every picture up close. PNGs go to `~/Documents/trailhead-art/generated/R8-<item>/`, never into Git; the prompts go in `design/art/R8-<item>/log.jsonl`.
3. Draw it in code after the picture, never from its pixels. Keep its size, foot, seeds and outline. Colours come from the palette in `core.js`.
4. Compare with the before, side by side, up close, Day, Dusk and phone. Ship it only if it is better. If it is not after fixing, keep the old drawing, tick the item as kept, and write down why. Never describe a regression as "rough".
5. `tools/pixel/bake.sh` after any change to `land.js`, `core.js` or what `land.js` imports, and commit `ground.png` when the bake rewrites it. `tools/pixel/check.sh`, lint in Docker.
6. Tick the item, log every call in section 4 in one line, commit, push, read CI and fix it before the next item, republish the game artifact with a short label.
7. Add the before, the picked picture and the after to the review page for TJ (section 5), since every one of these is a change of look he has not seen.

**How one hunt goes (part N)**

1. Run what the item names, as many times as it says. A failure is read to its cause, with the line, before anything is changed.
2. A fault in the game is fixed by the engine's rules with a test that fails on the old code. A fault in a test is fixed without loosening what the test holds: no longer timeouts as a fix, no retries, no skipped engine.
3. A run that finds nothing is logged as that, with how many runs.

**Rules that must not be broken**

- Everything builds, runs and tests in Docker. Nothing is attributed to an AI. No em dash or en dash in anything committed or published.
- Never push to main and never merge. Never widen a budget (script 520,000 B, stylesheet 12,850 B).
- Never switch off or remove a feature. Never invent a find. New words are drafts for TJ in `content/game/*.yaml`.
- One stream of work, in order, by one agent at a time, reviewed before it reaches `round8-remake`.
- No questions while TJ is away from the loop: make the call, log it and carry on.

<hr>

## 3. The Checklist

Ranked as ART-PASS.md ranks a pass: what is seen most and falls furthest short comes first.

### M. Remake From Pictures

- [x] **M1** The air under the knife-edge of the trailhead summit's climb (`climb.js`, `hazeAt`), about 440 by 120.
- [x] **M2** The mist over the bog (`world.js`, `bogMist`, `bogTex`), about 186 by 46. Kept as it was.
- [x] **M3** The dust devil's column and its debris (`events.js`, `devil`, `debris`), up to 21 by 42.
- [x] **M4** The firs along the far shore under Mount Monolith (`forest.js`, `shoreFir`), 1 to 8 tall.
- [x] **M5** The bow in the fall's spray (`forest.js`, `sprayBow`), radius 22.
- [x] **M6** Base camp's climbers: a climber on a far wall and the rope between the pair (`camp.js`, `climber`, `party`), the ice axe (`iceAxe`) and the coiled rope (`ropeCoil`).
- [x] **M7** The shorebirds: the sandpiper, the oystercatcher and one in the air (`critters.js`, `WADERS`, `waderFlying`).
- [ ] **M8** A duckling, swimming and dabbling (`life.js`, `CHICK`), 8 by 4.
- [ ] **M9** The orca calf's back and fin (`critters.js`, `calfBack`), 11 wide.
- [ ] **M10** A glacier lily (`approach.js`, `LILY`, `paintLilies`), 5 by 5.
- [ ] **M11** The headlamp's pool of light and the dot on his cap (`world.js`, `lampPool`, `capLamp`).
- [ ] **M12** The sea's sparkle in the wash and the ferry's wake (`critters.js`, `sparkle`), and the flecks on the rivers and the beach channel (`world.js`, `riverFlecks`; `critters.js`, `chanFleck`).
- [ ] **M13** The marks of a call (`calls.js`, `callMarks`), the ring round the tide pool and round an animal the board sent the view to (`world.js`, `ring`), and the walked trails and the diamond on the register's map (`kiosk.js`, `walkedOn`).
- [ ] **M14** The horizon under the clock button's sun and the post at each stop of the route bar (`style.css`). These are a line and a box in CSS: a picture is made of the button and the bar as a whole, and they change only if it shows something better within the stylesheet's budget.

### N. The Fault Hunt

- [ ] **N1** Twelve hour-long traces of the crowded map by the soak's own rules (the tracer the walker fixes were shown with), and four crowded-map soaks.
- [x] **N2** Dropped by TJ on 2026-12-08: the whole suite five times in Firefox and five in WebKit.
- [ ] **N3** A quarter of an hour's soak of each side scene, three times over.
- [ ] **N4** The whole suite in Chromium with every test repeated five times (`--repeat-each 5`), to find the tests that pass by luck.
- [ ] **N5** Closing: `check.sh`, the numbers against the last measurement, the PR's description, this file deleted.

<hr>

## 4. Log

One line for each call, newest last.

- 2026-12-07: before part M, one fault left from round 8's last CI run. "A far bull answers the bugle and the orca behind follows a spyhop" found no elk looking up, once. The game was wrong: the herd's look of four seconds could end before an answer that comes up to 4.6 seconds after the bugle. The herd and the bull now look until the answer has come (`begun()`, `endAct()`), and the test also holds that those who looked up are still looking then: 18 and 19 failures in 40 runs on the old code, none on the new. The walker fixes of 7 December did not bring it (the same pattern shows before them).
- 2026-12-08, M1: remade. Before, a deep step of the sky lay across the middle of a tall phone (purple at Dusk) and its edges dithered in ordered rows. The pick is a Qwen edit of the game's own phone view (`e2day-s13`, `e2dusk-s13`): it grades the air down to a pale band of haze lying low and breaks each step's edge into long thin streaks. Drawn that way in `hazeAt()`, in the sky's paler steps only, with no clouds or ridges added (TJ's pick stands). Rows above the far ridge are unchanged. `check.sh` passed (202 browser tests in Chromium, 11.1 ms a frame), and `phones.spec.ts` passed in all three engines with the knife-edge at three phone sizes. Three tries: the first hatched the whole air and lost the far ridge, the second paled so far that the haze did not read as a band.
- 2026-12-08: the style model cannot run. `z-image-turbo-trailhead` and `z-image-turbo-pixel-art` answer HTTP 500, "file model read denied" for their LoRA files, so sd-server on llama-swap cannot read them. It is TJ's server, so it is his to fix. Until then each item runs `qwen-image-2.1` and plain `z-image-turbo`, and the log says so.
- 2026-12-08: the style model runs again. TJ asked for it to be fixed before M2. sd-server in llama-swap's image 280 only reads a LoRA whose real path is inside a folder it was started with, and each `/models/hf/` file is a link into the cache beside it. Both LoRA models now start with `--model-dir /models` (https://github.com/zimmertr/Kubernetes-Manifests/pull/2688, merged on his word), and `z-image-turbo-trailhead` answered with a picture. From M2 on each item runs both models again; M1 stays as it is, since its pick was an edit of the game's own view, which only Qwen makes.
- 2026-12-08, M2: kept. Up close the bog's mist is one soft lens with streaks, without the banks, gaps and pointed ends the pictures give low mist. Both models ran, ten pictures in three rounds; the pick is a Qwen edit of the game's own Dusk view (`e2dusk-s34`), with the style model's `zt1-s4` a runner-up. Seven tries at banks in `bogMist()` all read worse at the map's size: thin stripes or planks, fainter and covering less of the clearing than the lens. So the drawing stays and only the prompts are committed. The try most like the picture is on the review page beside what ships, in case TJ wants the banked look anyway.
- 2026-12-08: the engines on demand, run on M1's commit (https://github.com/zimmertr/trailhead/actions/runs/48135302623): Firefox and the lab passed; WebKit failed one test of 201, "the register is signed once all three are done, and the entry stays". The book was clicked and its pages never came (`#book .page.right` not found in 5 s). M1 did not touch the register. Not yet read to its cause: `openPage()` in `app.js` keeps its own `pageOpen` and fills the book from one timer, apart from the scene's own `view`, so a scene entered again or a book shown again between the click and the timer would leave the box or an empty page. Not chased further (see below).
- 2026-12-08: Chromium failed twice on a commit that changed only docs (https://github.com/zimmertr/trailhead/actions/runs/48142965866), so both pass by luck. First, "every line of the board can become Observed" never saw the star, the aurora, the foxfire or the hoot. A fault in the test: the clock runs by itself from mid afternoon (`pixel.js`: `FIRST` 200, `SUNSET` 285), a slow run reaches its own sunset among the Day names, and with the view on the Spires then it has the alpenglow and the headlamps already. The alpenglow's way is what turned the light for the Dusk names, and a name already seen has its way passed over, so the four that need the dark never had it. The test now turns the light after the alpenglow whether or not it needed showing; it holds what it held. Second, "a click steps a walker through its five things in order" had the elk cow pass over her trot. `flee()` draws its twelve tries from the map's one `rand`, which other animals also draw from, so how many tries fail is not the same every run. Not yet read to its cause (whether she has too little room to trot there, which would be the game's fault, or the test's cow is a poor pick): to be repeated in Docker, in Chromium, before M4.
- 2026-12-08: TJ saw the remake agent running each drawing's spec files in Firefox and WebKit and asked why, since he had decided on Chrome only with the rest on demand. That step was mine, in the agent's brief, and is gone: an item is checked in Chromium only. Asked about the rest, he chose "Drop them": N2 is off the list, and the WebKit failure on the register above is not chased. It stays logged here and goes on the PR's description as known and not looked into.
- 2026-12-08, M3: remade. Before, the dust devil's column was white and ochre grains thrown afresh twelve times a second: flickering static with no funnel, no body and no light and shade. Both models ran, eleven pictures in two rounds; the pick is the style model's `zt1-s1`, a thin dense stem swelling up through offset puffs, lit on the left, with a skirt of dust. Drawn that way in `devil()` in `events.js`: a stack of puffs 4 to 8 rows deep that bends from one to the next, white on the west side broken into grains, tan in the shade, a top that thins and streams off downwind, a ragged skirt for the ring of thirty dots, and grains that change five times a second. Size, foot, path, lean, life and debris are unchanged. A frame costs what it did (2.6 ms against 2.4 at full height, within noise). `check.sh` passed in Chromium (202 browser tests, 11.3 ms a frame), lint and typecheck too. Firefox and WebKit not run, by TJ's decision. My own reservation, put to TJ on the review page: it is more solid than before, nearer smoke than blown dust in a still.
- 2026-12-08: the walker test's passed-over trot, read to its cause. At her spot with `homes=0` the elk cow's meadow is tight, and the dice that pick where she trots to (`flee()`, then `stroll()`, 22 tries) all missed about one click in fifty: 2 trots of 100 passed over, the same on every run of 500 clicks. The game's fault, since she had room. A clicked walker whose dice find no way now tries the spots on three rings round it in turn (`ringWay()` in `critters.js`), so a trot is passed over only where there is nowhere to go. The test now also clicks her through a hundred more rounds and holds that no trot is passed over: 2 on the old game, none on the new, 20 runs of 20 green in Chromium.
- 2026-12-08: TJ said "CI must be fast and not get in the way of development!". Measured: a push waited about 15 minutes, 13 of them on the slower of the two Chromium halves, and a docs-only push ran it all. He chose the same tests in four jobs and no browser suite for a docs-only push (the builds still run, since the ruleset requires each by name). Merged on his word as https://github.com/zimmertr/trailhead/pull/102; its own run took 7 minutes 50 seconds. main is merged into this branch.
- 2026-12-08, M4: remade. Before, the far shore under Mount Monolith had one spike every 4 pixels, all by one rule: a comb, not a forest's edge. Both models ran, eight pictures in one round; the pick is a Qwen edit of the game's own view (`qe1-s51`), narrow spires of many heights in clumps on an unbroken base. `shoreFir()` in `forest.js` now places a fir by dice in cells 3 pixels apart, a slow noise clumps them and makes the clumped ones taller, each spire is about a quarter as wide as tall, and 2 pixels of the shore's trees stay as a base between them. Each fir has its own lit west side. The 8 pixel limit, the place and the colours are unchanged. Two tries: the first had broader spires and read as a row of triangles. `check.sh` passed in Chromium (202 browser tests, 10.4 ms a frame), lint and typecheck too.
- 2026-12-08, M5: remade. Before, the bow in the fall's spray was the map's rainbow made small: six saturated bands of two pixels, a whole even arch 12 pixels thick, a painted arch and not light in spray. Both models ran, eight pictures in one round; the pick is a Qwen edit of the game's own view (`qe1-s62`), a thin see-through arc rising out of the spray, brightest on its west leg, nearly gone across the white water and thinning out on the east. `sprayBow()` in `forest.js` now draws five bands of one pixel in the palest step of ramps the palette has (no colour added), strongest on the west and by the pool, gone on the east, broken by a slow drifting noise that stands for the spray, and at 15 percent of its strength over the fall's own colours. Its place, size, light and weather are unchanged, and it stays scenery as TJ decided. The bow's test counted the old colours, so its list is now three of the new ones (those scarce elsewhere in the forest); what it holds is unchanged: more than 40 above the marine layer's count in sun, under a quarter at Dusk. Five tries. `check.sh` passed in Chromium (202 browser tests, 12.0 ms a frame), lint and typecheck too.
- 2026-12-08: two things from M5's checks. The agent's command to repeat one test dropped `--project chromium` by a quoting slip and ran all 614 tests in every engine for 25 minutes before I saw it and had it stopped; its result was not read. And one of its Chromium runs failed "a whole visit by keyboard with reduced motion on" once (Space did not pause the run within 10 s), then passed: another test that passes by luck, for N4.
- 2026-12-08: a third test that passes by luck, from M6's checks. The text page's test in `site.spec.ts` failed once with "25 days ago" where the HTML built into the image said "24 days ago": the run crossed midnight UTC, so a count of days made at build time and one made in the browser disagreed. It passed on the rerun. Not looked into yet; for N4, with the keyboard test above.
- 2026-12-08, M6: remade, all four. Both models ran, fourteen pictures in two rounds; the picks are Qwen's `q1-s75` for the gear and `q2-s77` for the pair, with the style model's sprite sheet for the gear's silhouettes. The rope between the pair was eleven dots that came apart as the gap grew; it is one pixel a row, whole, bowing out 2 pixels when taut and up to 5 when slack, so it does not read as a crack. The ice axe has a narrower head, a short adze and a pick that curves down to a point, where it read as a T. The coiled rope is a ring of loops with a groove and a tie, its hole cut after the outline so the ground shows, where it read as a sleeping bag. The climber took two passes. The first, 3 by 4 with no limbs after the picture (and after a note of mine that a figure so small holds no limbs), read as a dot at the game's size, worse than before, and I sent it back. What ships keeps the old 5 by 6 and its colours with a lopsided climbing pose, one arm up and one knee up, mirrored between frames, so the leader is no longer a red x. When the pair appear, the board and every test are unchanged. `check.sh` passed in Chromium (202 browser tests, 10.9 ms a frame), lint and typecheck too.
- 2026-12-08, M7: remade, all three. Both models ran, twelve pictures in two rounds; the pick is Qwen's `q1-s84`, with Qwen's sprite sheet at the game's own size and the style model's sheet for a running frame. The sandpiper (still 6 by 4) had a white face and a one-pixel bill and read as a white speck; it is a grey-brown back over a white belly with a dark bill angled down, and its head drops when it pecks. The oystercatcher (still 10 by 5) was all black; it has a white belly, a red eye, a long orange bill and pink legs, and its bill goes into the sand when it probes. Both now step when they run (a second frame with the legs apart) where they slid. The one in the air keeps its spread wings, with a white belly and its bill pointing the way it flies; a side-on flier was tried and read as a dart. When they come, the dice, that they answer no click and every test are unchanged. `check.sh` passed in Chromium (202 browser tests, 10.8 ms a frame), lint and typecheck too. One thing for TJ's eye, on the review page: at the game's size the sandpipers stand out a little less on the wet sand than the white specks did.

<hr>

## 5. For TJ

- The review page of every remade drawing, with its before, the picked picture and its after: https://claude.ai/artifact/RrQ7qpwnovqM4U6hgffzi1 (its source is the scratchpad folder `r8-review`; the sheets are kept in `~/Documents/trailhead-art/reviews/R8-remake/`).
