# Round 10 of the Pixel World

The 81 ideas TJ picked on 2026-12-22, the forest's trail network (https://github.com/zimmertr/trailhead/issues/40) and the old tags (https://github.com/zimmertr/trailhead/issues/41), as the checklist a loop works through. This file stands alone: an agent with no memory of the conversation reads it on every firing. It lives until round 10 merges; its lasting rules then move to the permanent docs and it is deleted.

## 1. Why This Round Exists

Round 9 is released (`v0.9.0`; main is at `v0.9.19`). TJ then asked for an audit of `docs/IDEAS.md`: the 100 ideas most worth building, ranked (https://claude.ai/artifact/G9cHmw79MW65qYmaM6SqYy). He ticked 81, dropped one of them when it was explained (A Drawn Night), and added one that round 9 had held (Footprints That Stay). He also put two open issues into the round: the forest becomes a network of trails (issue 40), and the old round tags leave the repo (issue 41).

His server is down for this round. Nothing here needs his cluster, and no picture can be generated. The site is still not ready to go live, so nothing in this round deploys anything.

## 2. Ground Rules

**Where Things Are**

- Repo: https://github.com/zimmertr/trailhead. Work only in a clone under `~/claude-scratch` (the round's clone is `~/claude-scratch/r10-5062507d/trailhead`; clone it again there if it is gone). Never in `~/git`, never in `/tmp`, never under `~/.claude`.
- Branch `round10`, cut from `main` at `854bf2f` (`v0.9.19`). One draft PR for the whole round, linked in section 6. Never merge it and never push to `main`: TJ reviews and merges.
- Renovate merges its own PRs into `main`. Merge `main` into `round10` when it has moved, before starting an item.
- Read CI after every push (`gh pr checks <n>`) and fix a failure before the next item.
- The floor to compare with is release `v0.9.19`. Render it from `git archive v0.9.19 web/www` in its own folder (`WWW=<folder>` for the tools).
- One game artifact for the round, created at the first item that changes the look and linked in section 6. Publish it from a folder under `~/claude-scratch`. Never publish over an earlier round's.
- The repo's rules are in `CLAUDE.md`; the tools and the bar in `docs/DEVELOPMENT.md`; the engine rules in `web/ENGINE.md`; how drawings are made in `design/TRAILHEAD-ART.md`.
- The ranked ideas page (https://claude.ai/artifact/6Pd19D6BQVGtWrFeKFguhw) is generated from a folder named `ideas-rank` (`scores.json`, `rank.py`, `gen.py`, run in Docker). Its last copy is under `~/.claude/tmp/claude-501/-Users-tj-git-personal-trailhead/8d20dfc8-98bd-4ded-b290-e61cac2c390c/scratchpad/`. Copy it to `~/claude-scratch/r10-5062507d/ideas-rank` once and work there. If it is gone, read the artifact and rebuild from it.

**How One Item Goes**

1. Read the item, the idea's note in `docs/IDEAS.md` and the code it names. If the idea is already built, tick it, say so in the log and delete the idea. Otherwise render the "before" from `v0.9.19`: Day, Dusk and phone; film anything that moves (`frames.sh`).
2. **A new or changed drawing is made in code, without a picture.** The R9700 cannot be reached this round. An item marked (drawing) below needs one. Draw it after the drawings round it in the game, review it up close at Day, at Dusk and on a phone, and add a comment to https://github.com/zimmertr/trailhead/issues/37 naming the drawing and its item, so it can be remade from a picture later. Never try to reach the cluster or the R9700.
3. Build it. Place things by rule (`habitat()` in `land.js`), never by written positions. Behaviour every animal should share goes into the shared system in `critters.js`, as data.
4. Give it a browser test where it has behaviour a test can read. Chromium only: Firefox, WebKit and the lab run only when TJ asks.
5. Compare with the before, side by side, up close, Day, Dusk and phone. Anything worse than `v0.9.19` is fixed before the item is ticked, and is never described as "rough". Round 3's look is still the bar.
6. `tools/pixel/bake.sh` after any change to `land.js`, `core.js` or what `land.js` imports, and commit `ground.png` when the bake rewrites it. Then the check: frame time under 16.7 ms, nothing moved that should not have, sound in balance (the steps of `tools/pixel/check.sh` after its browser step), and the specs the item touches, run alone against the built image (`~/claude-scratch/r10-5062507d/spec.sh`). Since 2026-12-23 the whole browser suite is read from CI after the push, not run here: beside the subagents' builds it failed on the machine's load (the log has the run). `soak.sh` after any change to how an animal moves or where it lives. Lint in Docker.
7. Tick the item, log every call in section 7 in one line, delete the built idea from `docs/IDEAS.md`, move it to the Built list of the ranked page, add new ideas to `docs/IDEAS.md` under Newest, commit, push, read CI, republish the game artifact with a short label.

**Rules That Must Not Be Broken**

- Everything builds, runs and tests in Docker. Nothing is attributed to an AI. No em dash or en dash in anything committed or published.
- Never widen a budget. Script sent: 520,000 B. Stylesheet: 12,850 B. Document: 5,500 B. Largest paint: 3,000 ms. Frame time: under 16.7 ms. Before item A1, read the current numbers from the last Lighthouse run on `main` and write them in section 7.
- Colours come from the palette in `core.js` (254 at most).
- New user-facing words are drafts for TJ. They live in `content/game/*.yaml` and are listed in section 5 when their item is built. Never put a word in a `.js` file.
- Finds are TJ's choice: never invent one. Clicking an animal is not a find. The one find in this round is E16.
- Never switch off or remove a feature, except the forest's switchback climb, which TJ asked to be replaced (part I). Never build an idea that is not on this checklist: ideas that come up go into `docs/IDEAS.md`.
- Never build a dropped idea under another name. Dropped on 2026-12-22: A Drawn Night ("Dusk is fine"). The ideas dropped on 2026-12-10 are listed folded on the ranked page.
- Every new timed event gets a start button in the debug panel.
- Every animal lives in `critters.js`, moves and asks `collide.js`; every plant sways; every solid thing is known to `collide.js`.
- One stream of work lands on `round10`, in checklist order. Since 2026-12-23 subagents may build items ahead (TJ: "You may use as many subagents as you like for this work until I say otherwise"). Each works in a clone of its own under `~/claude-scratch/r10-5062507d/agents/`, commits there and pushes nothing. The loop reads every diff, sends back what is wrong, brings the commits onto `round10` in order, and runs the check and reads CI for each item as before.
- Never run the whole suite several times over to hunt a flaky test. CI's runs on the branch are the repeats.
- One plain step per shell command, and file edits through the edit tools.
- Never name a mechanism or a bug with a coined name. Use the world's names, never real place names.
- Never force-push, and never delete anything on GitHub but the tags item J1 names.
- For anything that cannot wait, make the call, log it and carry on. An item that turns out to need TJ is marked held with one line saying why, and the loop goes on to the next. When he gives feedback, report findings and ask before changing anything.

## 3. Decisions TJ Has Made

- **2026-12-22, the picks.** 81 ideas ticked on the audit page. "We will defer/skip the unchecked items": the 19 he did not tick stay in `docs/IDEAS.md` and are not built.
- **2026-12-22, the server.** "The server is down at the moment so you will not be able to use it. So plan for that."
- **2026-12-22, how it runs.** The loop builds every item itself. TJ starts the loop; nobody else does.
- **2026-12-23, subagents.** While the loop was on A2: "You may use as many subagents as you like for this work until I say otherwise." This replaces "the loop itself" above and the "never use a subagent" in the loop's prompt.
- **2026-12-22, A Drawn Night.** "Oh, we don't need that. Drop that idea. Dusk is fine." It leaves `docs/IDEAS.md` in item K2.
- **2026-12-22, the goats.** Ledges join the land: the way-finder reads a ledge as ground a goat may walk, so a goat can step between a ledge and the land beside it (item E2).
- **2026-12-22, The Ferry's Horn.** It is a find, with one line drafted for him (item E16).
- **2026-12-22, the mountain's names.** The loop drafts three joke names for Mount Monolith's features, and he approves or changes them at review (item D6).
- **2026-12-22, issue 41.** "Delete the old tags": every `archive/*` and `pixel-r4-*` tag is saved in one git bundle in `~/Documents` first, then deleted on GitHub. Main and the `v0.x` tags are untouched and nothing is force-pushed (item J1). The same day, of the one old tag outside those two patterns: "We can delete pixel-r3-final too."
- **2026-12-22, the forest.** "Ultimately I want this to replace the switchbacks at the end though. Which were introduced to solve the problem where we enter the forest from the right and leave from the left, and then approach the lake from the left an leave from the right which feels a bit disjointed. The 'lost woods' approach should fix that. Think trail running though, like on Tiger Mountain. Lots of single track that you can follow for miles takin differnet turns here and there to get to differnet places". And at a sign: "He stops at a sign and must click a left or right arrow. There is no auto or space".
- **2026-12-22, the forest's layout** (his answers on https://claude.ai/artifact/2uyuJ1qPrCFMhCbxe12QNx): layout A first, grown into layout B in the same round. One arm of every sign names Reflection Lake and its distance. The left and right arrow keys choose as the buttons do. The idle tour waits at sign 1.
- **2026-12-22, the beach.** "I like the idea of one of the forks ending at the beach, since nothingtakes us there now. With a view of the ferry, whales, orca pod, tide pools, etc". It is seen on the map, not in a new side scene. Where it sits was left to the plan: it is the far point of Infinite Loop. Footprints That Stay joins the round.
- **Still in force from earlier rounds.** Chromium only on a PR. The stylesheet's limit stays 12,850 B. A visit starts in the afternoon. https://github.com/zimmertr/trailhead/issues/87 and the `issue-assets` branch stay as they are.

## 4. The Checklist

The name in bold is the idea's name in `docs/IDEAS.md`, where its note says more. Each item is done as section 2 says. Parts run in order; inside a part, items run in order unless one says what it needs.

### A. Ground Work

Done first, because later items lean on them.

- [x] **A1. Comments Stripped in the Image.** `web/build.mjs` strips the comments from `style.css` as it writes `dist/`, so they stay in the repo and cost a visitor nothing. Write down how many bytes the stylesheet has left under 12,850 B before and after: items B1, C6, C7 and I2 spend them.
- [x] **A2. A Film That Repeats Exactly.** `frames.sh` holds the page's clock still while the page loads and seeds the few real-time choices (a `seed=` value in the address), so two runs of the same code give the same pixels. The seed must change nothing in the game when it is not given.
- [x] **A3. Their Own Dice.** Each placement in `habitat()` draws from dice of its own, seeded by its name, so growing a lake no longer moves the whale. Everything placed moves once: bake, run the soak, and fix every test that knew an old place.
- [x] **A4. Types Without a Port.** `// @ts-check` and a few JSDoc types on the modules the page talks to (`pixel.js` first, then `app.js`), and fix what it finds. No build step is added.
- [x] **A5. The Whale's Blow Gets Its Test Back.** Not in `docs/IDEAS.md`: round 9 built its item B4 (a blow keeps clear of the junction sign and the cards) without its test, which failed about one run in four. With the board's view at the map's west edge the only open water is narrower than a blow's spray. Give the blow a rule for that case (the widest open water, or no blow in that view) and put the test back. Read its result from CI's runs, never from repeats by hand.
- [x] **A6. The Water Audit as a Check.** `check.sh` walks every stream's line and fails when a point of it is not water in the baked picture.
- [x] **A7. An Audit Test.** The audit's measures become rules in `rules.js`: a plant on snow, ice or sheer rock, and a sign on ground its name does not match.
- [x] **A8. Every Cut Ends in a Slope, Checked.** A rule in `rules.js` finds any column where the ground drops more than a few units between two meadow pixels, and says where.

### B. The Site and Its Speed

- [ ] **B1. Real Addresses.** Addresses become paths (`/reflection-lake/who`) written by `setAddress()`. One nginx rule sends every known path to the page, built from the slugs in the content files, and a bad path still gets the off-route page. Every old `#name` address keeps working, and the game artifact (which can only pass a plain `#name`) still opens every place. Write a decision record.
- [ ] **B2. A Link Preview per Card.** The build writes a small page per address with its own title, sentence and picture, so a shared link to a project shows that project. The pictures come from `shot.sh`. Needs B1. The sentences are the cards' own words; anything new is a draft.
- [ ] **B3. One Address for the Page.** `#/page` behaves as `#page` does: Back from the page of text returns to where he was. Fold it into B1's addresses.
- [ ] **B4. Cache the Game for Good.** `build.mjs` puts a short content hash in each module's name and rewrites the imports, and nginx marks those files immutable. A return visit loads only the page. The files in `web/www/` stay as written. Add a line to the decision record that says the game is served as plain JavaScript.
- [x] **B5. Harder Compression in nginx.** `gzip_comp_level 6;` in `web/nginx.conf`. Correct the line in `docs/DEVELOPMENT.md` that says level 1.
- [x] **B6. Preload Only What the First View Uses.** Preload only the junction sign's fonts. Read Lighthouse after, and check no font flashes on the first card.
- [x] **B7. The Late Scenes Arrive Early.** Fetch the forest's and the lake's code when the browser is idle, once the junction is up.
- [x] **B8. The Sea Row by Row.** `seaRow` in `critters.js` draws only the rows in view.
- [ ] **B9. Build the World Off the Main Thread.** The largest item. Profile what is left at the start after the bake's picture is read, then build the land in a worker or in slices between frames, whichever the profile supports. Done when Lighthouse's largest paint has clear room under 3,000 ms across CI's runs and nothing looks different.
- [x] **B10. When the Numbers Were Read.** A project card says when its numbers were read: from the API's `fetchedAt`, or from the date in the YAML when the API cannot be reached. The words are drafts.

### C. Phones, Keys and Access

- [x] **C1. The Trail Map Passes Axe.** Fix the trail map sheet's low contrast in its intro band and its project buttons under 24 pixels, then run axe with the sheet open in the tests.
- [x] **C2. Reduced Motion.** With reduced motion set, the glissade's burst of snow and the whiteout on the Kubernetes-Manifests climb fade instead of filling the screen.
- [ ] **C3. Touch Gestures.** A swipe along the bottom scrubs the route and a swipe up on a card closes it. The page's own scrolling must still work.
- [ ] **C4. The Book's Outline Follows the Book.** The register scene draws the keyboard's outline round the book's slanted shape itself.
- [ ] **C5. Keys for Every Scene.** The register and the conditions board take the arrow keys, as the scenes do.
- [ ] **C6. Summit Marks on a Phone.** On a narrow screen with no marks on the timeline, the summit's name shows above the bar.
- [ ] **C7. A Card Says It Scrolls.** A card that holds more than the screen shows it in its own material: a fade at the scroller's foot while there is more to see.

### D. The Projects and the Mountain

- [ ] **D1. The Workout Synced.** On hevy-garmin-sync's summit a tap on the watch shows the climb as a workout card (sets, rests, total time), laid out after what the project really writes. Read https://github.com/zimmertr/hevy-garmin-sync for that. A sample, never live data. The words are drafts.
- [ ] **D2. Read the Forecast.** On Bluebird Forecast's summit a tap on the weather station shows the forecast card the app would give for that window, laid out after the real app (https://github.com/zimmertr/bluebird). A sample, never live weather. The words are drafts.
- [ ] **D3. The Massif Seen From Each Summit.** Each climb's background towers come from camp's `SPIRES`: the other five in their real order, with the one he is on left out.
- [ ] **D4. The Other Summits by Name.** From a summit, each of the other five has its own shape and the thing on its top (drawing). Needs D3.
- [ ] **D5. Trace the Route.** At camp, holding on a summit draws its climb's line up the wall as a faint dotted line before he sets off. The line must match the climb's real route.
- [ ] **D6. Name the Features on the Mountain.** A tap on Mount Monolith from the lake puts three small labels on it: the summit's cap, the crater and the tooth on its shoulder. Draft three joke names in the style of Off By One Peak, each with one line, and list them in section 5. Never a real place's name.
- [ ] **D7. Bluebirds on the Map in Fair Weather.** When the map's weather is clear, a bluebird sits on the Spires' signpost, with the drawing the climb already has. It is gone when the weather turns.

### E. Animals

- [ ] **E1. The Way-Finder for Everyone.** A fleeing animal and the sow going to her trunk use `routeFind()` in place of a straight line that gives up when blocked.
- [ ] **E2. Young That Find Their Way.** Round 9 held this. `routeFind()`, `seen()` and `wayOn()` read the wall's ledges as goat ground, so a kid that falls behind finds a way back to its nanny. The way-finder stays capped. The soak gains a check on a young animal's distance from its mother. Ends with a soak of the map and the crowded map.
- [ ] **E3. More Ledges, More Goats.** The wall's other long ledges become homes the dice can draw, and the debug panel lists them. Needs E2.
- [ ] **E4. Animals Step Aside for TJ.** An animal whose way crosses the trail waits at the edge while he is coming.
- [ ] **E5. Elk on the Move.** Now and then the herd crosses the bottom trail in single file ahead of him, and he stops to let them pass. Needs E4. His stop must not break the route's one progress number.
- [ ] **E6. The Sow Stands Up When He Passes.** As he passes the bears' clearing the sow stands up to look and the cubs bolt up the nearest trunk until he has gone. Not on every pass.
- [ ] **E7. A Marmot That Ducks.** After its whistle at him, the marmot drops flat for a moment and sits up again.
- [ ] **E8. The Whistle Sends the Squirrels Running.** A marmot's whistle at him makes any squirrel within 80 pixels bolt.
- [ ] **E9. Rows for the Rest.** Rows in `HOURS` for the squirrels, the eagle, the osprey and the whales.
- [ ] **E10. More Kinds of Place.** New kinds in `PLACES`: shade at midday, the ridge for the goats in the morning sun, a bed ground the herd returns to at night.
- [ ] **E11. The Hours in the Side Scenes.** The lakeside's marmot, the larches' pika and the approach's goats read the part of the day as the map's animals do.
- [ ] **E12. Sheep on the Skyline.** At Dusk one sheep stands at the very lip of the bench, by a row in `HOURS`.
- [ ] **E13. The Bull Answers Back.** The herd's bull bugles again at the far bull's answer, and the two trade two or three calls as the light goes.
- [ ] **E14. A Herd That Spreads Out to Drink.** At the water the herd faces it and lowers heads in turn, one always looking up.
- [ ] **E15. A Cub Falls Off.** One climb in ten the cub slips the last two pixels, lands on its rump and shakes itself (drawing).
- [ ] **E16. The Ferry's Horn.** A tap on the ferry sounds its horn and counts as a find. Draft its one line, for the Seattle commute, and list it in section 5.

### F. Light and Weather

- [ ] **F1. Events That Answer the Weather.** More events follow the sky: the calm in the hour after sunrise, rockfall after rain, the sunbreak as the marine layer burns off, calving on a warm afternoon.
- [ ] **F2. The Lenticular Cloud Becomes the Squall.** When the cloud stands as a squall is due, it thickens, sinks onto the summit and becomes the squall's cloud.
- [ ] **F3. The Squall Darkens the Meadow.** While the squall sits on the summit, its shadow dims the flower parkland below.
- [ ] **F4. Wet Rock in Every Scene.** The granite on the wall, in the larches and on the approach darkens in the drizzle and dries from the top down, from one helper shared with the lakeside. It takes **Wet Rock That Dries** (the Bluebird Forecast climb's slabs) with it: delete both ideas.
- [ ] **F5. Rain on the Sea.** The drizzle leaves rings on the sea between the swells, as it does on the lake.
- [ ] **F6. Alpenglow on the Fin.** Proficiency Peak's granite is the last thing lit at Dusk, a step pinker than the grey crest behind.
- [ ] **F7. Couloir Light at Sunset.** The crests' snow couloirs catch the sunset a step pinker than the rock round them.
- [ ] **F8. Fresh Snow on the Tent.** After a squall at camp the tent and the boulders keep a dusting that melts over a minute.
- [ ] **F9. Aspen Groves That Flicker.** When the breeze is up the aspens swap their lit and mid leaves a pixel at a time.

### G. Sound

Measure every new sound in the sound lab (`sound.sh`). Nobody listens until TJ does at review, so say so in the PR.

- [ ] **G1. Sounds From Where They Happen.** An effect at the edge of the view plays quieter and to that side.
- [ ] **G2. A Set for the Rest of the Places.** The larch basin, the walk to camp and the Spires climb get their own sets of instruments on Auto.
- [ ] **G3. Footsteps and Gear.** Quiet footsteps that change with the ground: dirt, rock, snow. They must not wear thin at three steps a second.
- [ ] **G4. The Sound of the Shower.** While the rain in the west is on screen, a soft hiss of rain on leaves that swells and dies with the front, quieter the farther off the view is.
- [ ] **G5. Wind as the Squall Arrives.** When a squall starts while he is at camp or on a climb, the wind rises a few seconds before the first flakes.

### H. Scenes

- [ ] **H1. A Kit Change at the Packs.** He arrives at the packs in his trail cap and swaps it for his helmet (drawing).
- [ ] **H2. A Shivering Belayer.** TJ's own idea of 2026-11-15. When the West Ridge looks windy and cold, whoever is belaying shivers while waiting (drawing). It must read at 22 pixels tall.
- [ ] **H3. The Camera Leads the Climber.** The view looks a little ahead of whoever is moving.
- [ ] **H4. The Camera Pulls Back for the Haul.** The camera eases out to hold him and the two hauling in one frame, then closes in again at the anchor. Check it on a phone.
- [ ] **H5. The Far Crest Kept Under the Six.** Lower the crest behind the Spires that shows between the second and third summits, so only the six break the skyline. Bake after.
- [ ] **H6. Straight On Where Trails Share.** Sent from the peak's trail to the Spires' on the stretch they share, he carries on to where they part.
- [ ] **H7. The Map Behind Glass, Up Close.** A tap on the little map in the register box opens the trail map sheet.
- [ ] **H8. A Flag on the Register.** Once a visitor has finished all three routes, a small red flag is up on the register's post (drawing).
- [ ] **H9. Crampons at the Ice's Edge.** Where the moraine meets the ice he stops for a second and puts on crampons, and his steps crunch from there to camp (drawing).
- [ ] **H10. The Pot Boils.** The stove's smoke at camp becomes puffs of steam, and the lid rattles now and then with a small sound.
- [ ] **H11. Stones Knocked Off the Knife-Edge.** While he shuffles astride, a stone goes from under his hand and falls a long way into the haze, with a late clatter.
- [ ] **H12. Cloud Filling the Gap.** On some visits a bank of cloud lies under the knife-edge in place of the haze.
- [ ] **H13. Zoom in the Binoculars.** Plus and minus, or a pinch, bring the view twice as close.
- [ ] **H14. Places in the Binoculars.** Panned over a named place, the binoculars show its name under the round view.

### I. The Forest, Issue 40

Done last of the building parts, because it changes the most. The mockups and TJ's answers are at https://claude.ai/artifact/2uyuJ1qPrCFMhCbxe12QNx, and section 5 has the layout in words. The forest becomes a network of single track joined at signs, and the switchback climb goes. Every trail is a side scene built in code from what `forest.js` already has: the giants, the limbs and their moss, the ferns, the nurse log, the stream's mirror, the fog, the shafts of light. No find is added.

- [ ] **I1. A Leg May End in a Choice.** Write the decision record first: a route's leg may end at a sign where the visitor picks the next leg, each trail keeps its one progress number, and scrubbing back stops at the last sign. Then the scene manager (`pixel.js`): the lake route's forest part becomes legs chosen one sign at a time.
- [ ] **I2. The Sign and Its Two Buttons.** At a junction he stops at a wooden sign with two arms (drawing). Two buttons, left and right, carry the arms' words. A click, a tap, or the left or right arrow key chooses. Space, Start and Auto do nothing at a sign, and the idle tour waits at sign 1. A line under the sign says to pick a trail. One arm of every sign names Reflection Lake and its distance. Every junction is a meeting of three trails: he arrives on one, and the other two are the left arm and the right arm, where left means he runs off to the left of the screen and right to the right. A screen reader hears the sign as two buttons. All of its words are drafts.
- [ ] **I3. Layout A.** Five trails and two signs, as section 5 lays them out: the Trail In (today's forest run, with the About TJ card before sign 1 so every visitor passes it), Cache Creek, Happy Path, Fallback Falls and Infinite Loop (drawing). Every way to the lake ends heading east, so he comes onto the lakeshore from the left. Each trail looks at least as good as today's forest, side by side, and holds 16.7 ms.
- [ ] **I4. The Beach.** A new trail on the map from the forest's west edge down to the sand, routed by the land's own rules (a bake). Infinite Loop comes out of the fog onto it: the view goes back to the map at the coast, he stops on the sand for the view of the ferry, the whales, the orca pod and the tide pools, and Space or Start carries him on, back into the trees and round to the Trail In before sign 1. The stop has no card.
- [ ] **I5. Footprints That Stay.** His prints show on the bared sand at low tide, fade after a while, and are washed out when the tide comes in. Needs I4.
- [ ] **I6. The Trail Taken, on the Timeline and the Trail Map.** The timeline names the trail he is on, and the forest's part of the bar grows as he chooses. The trail map sheet draws the forest as its network in place of one hidden stretch, with this visit's trails inked in, as it does for the map's trails.
- [ ] **I7. The Switchback Climb Goes.** Remove the three legs of steps and their landings from `forest.js`, and everything that only they used. The fall stays, as where Cache Creek and Fallback Falls lead. Delete **A Rest on the Landing** and **Spray on the Steps** from `docs/IDEAS.md`, and correct every doc and test that knew the climb.
- [ ] **I8. Layout B.** On top of A: sign 3 half way up Happy Path, sign 4 at the top of the fall, Long-Lived Branches along the high ground between them, Fallback Falls now ending at sign 4, the short spur to a viewpoint over the fall, and the last stretch to the lake (drawing). A sign met from a different side offers different arms.
- [ ] **I9. The Fall's Roar.** A waterfall sound that grows as he nears the fall, on the trails that reach it, over the forest's own ambience.
- [ ] **I10. A Beam on the Runner.** When he runs through a shaft of sun he is lit a step for the moment he is in it, on every trail that has shafts.
- [ ] **I11. The Stop's View by Window Width.** Where the last trail meets the lake, the forest edge's giants clear the view by the window's width. Check at 2560 wide.
- [ ] **I12. Scenes Named on the Trail Map.** The trail map's forest and lakeshore carry small labels. With I6 the forest's label names its network. The labels are drafts.

### J. The Old Tags, Issue 41

- [ ] **J1. Bundle, Then Delete.** In a fresh clone that has every tag, write all `archive/*` and `pixel-r4-*` tags and `pixel-r3-final` (30 on 2026-12-22) into one bundle, `~/Documents/trailhead-archive/trailhead-old-tags-2026-12.bundle`. Check it with `git bundle verify`, and check that a clone made from the bundle lists the same 30 tags at the same commits. Only then delete those tags on GitHub, one plain `git push origin --delete <tag>` at a time. Measure a fresh clone before and after (71 MiB before, about 12 MiB expected after), check the tree once more for leftover working files, write the numbers and the bundle's path in a comment on the issue, and close it. Never touch `main`, a `v0.x` tag or the `issue-assets` branch.

### K. Closing

- [ ] **K1.** A soak of the map and the crowded map. Read the branch's CI history for tests that failed and later passed, and list them in the PR.
- [ ] **K2.** Delete **A Drawn Night** from `docs/IDEAS.md` and move it to Dropped on the ranked page. The lasting rules move to `web/ENGINE.md` and `docs/DEVELOPMENT.md`. `docs/IDEAS.md` and the ranked page agree. A review page shows every change of look, before and after. The PR's description says what was built, what was not and why, what waits for TJ (every draft in section 5, every drawing listed on issue 37, and that nobody has listened to the new sounds), and closes issue 40. Delete this file and mark the PR ready.

## 5. What TJ Gave, and the Drafts That Wait for Him

**The forest's layout, in words.** Seen from the side, east is to the right and uphill is up. He comes in from the Trailhead low on the right, running west.

- **Sign 1**, in the middle of the forest floor. Right: Happy Path, which doubles back and climbs east through the giants and the shafts of light to Reflection Lake. Left: Cache Creek, which runs on west along the stream.
- **Sign 2**, at the pool under the fall, at the end of Cache Creek. Right: Fallback Falls, which climbs east beside the fall to the lake. Left: Infinite Loop, which runs west through the fog hollow where the owl is, out onto the sand at the beach, and back into the trees to join the Trail In before sign 1.
- **Layout B adds** sign 3 half way up Happy Path (left: Long-Lived Branches, west along the high ground; right: Edge Case Rim, the last stretch east to the lake) and sign 4 at the top of the fall, where Fallback Falls now ends, Long-Lived Branches arrives, and a short spur named Log Rotation leads to a viewpoint.

**Drafts for TJ to approve before the merge** (each is added here when its item is built):

- The trail names, all drafts: Cache Creek, Happy Path, Fallback Falls, Infinite Loop, Long-Lived Branches, Edge Case Rim, Log Rotation.
- B10, the line under a project's numbers (`content/game/interface.yaml`): `UI.card.read` "Read from GitHub {when}", and in `AGO` "within the last hour", "an hour ago", "{n} hours ago" and "on {date}". A card reads "Read from GitHub 3 hours ago" with the API up and "Read from GitHub on 2026-11-14" without it.

## 6. Links

- The audit TJ answered: https://claude.ai/artifact/G9cHmw79MW65qYmaM6SqYy
- The forest mockups and his answers: https://claude.ai/artifact/2uyuJ1qPrCFMhCbxe12QNx
- The ranked ideas page: https://claude.ai/artifact/6Pd19D6BQVGtWrFeKFguhw
- The drawings to remake from pictures: https://github.com/zimmertr/trailhead/issues/37
- The draft PR: https://github.com/zimmertr/trailhead/pull/139
- The round's game: https://claude.ai/artifact/JywWbkhP3n2inSpFJTZbYR (slug `919e99fd-886a-4854-bf21-7ce409b3ba26`; made by `~/claude-scratch/r10-5062507d/game.sh`, which exports `web/www` and prints the list of files to send).
- The review page: added when it exists.

## 7. Log

One line per call, newest last.

- 2026-12-22. The plan is written from TJ's picks and answers. Nothing is built. The loop has not been started: TJ starts it.
- 2026-12-23. TJ started the loop. `main` had moved to `2b05a85` (`v0.9.20`, a knip bump by Renovate) and is merged in.
- 2026-12-23. The numbers before A1, from the last Lighthouse run on `main`'s tree (the PR Checks run of https://github.com/zimmertr/trailhead/pull/140, three runs): script 499,326 B of 520,000 (20,674 free), stylesheet 12,779 B of 12,850 (71 free), document 4,932 B of 5,500, fonts 35,885 B of 58,000, total 1,806,085 to 1,810,727 B, largest paint 1,553, 1,562 and 1,795 ms of 3,000, layout shift 0.
- 2026-12-23. The ranked page's folder is copied to `~/claude-scratch/r10-5062507d/ideas-rank`. One item: delete the idea from `docs/IDEAS.md`, copy that file over `IDEAS.after.md` there, then `built.py "<name>" "round 10, <item>"`, `rank.py 0` and `gen.py`, each with the folder mounted at `/w` in a `python:3-alpine` container, and publish `index.html` to the page.
- 2026-12-23. A1 built. `web/build.mjs` writes `style.css` and `noscript.css` into `dist/` without their comments and without the lines those leave empty; a quoted string is matched first and kept. Served by the built image, gzipped as nginx sends it, with headers: 12,779 B before, 10,064 B after, so 2,786 B are free under 12,850 for B1, C6, C7 and I2 (was 71). Unzipped the file went from 40,978 to 35,926 B. A browser test reads both served files (`site.spec.ts`). The budget is left where it is. Nothing a visitor sees changed, so no before-and-after pictures and no game artifact yet.
- 2026-12-23. A1's check: 255 of 256 browser tests passed, frame time 11.7 ms, sound in balance. The one that failed is round 9's "on the crowded map a place for the hour keeps off another group's home" (`wildlife.spec.ts`: an elk's place for Dusk at 580, 724 inside a bear's home at 576, 727), which the stylesheet cannot reach. Not run again by hand: CI's runs say whether it repeats, and it goes on K1's list either way.
- 2026-12-23. CI on A1 (`e98d013`): all 30 checks passed, the crowded-map test among them. Lighthouse counts the stylesheet at 10,077 B, so 2,773 B are free; script 499,326 B and document 4,932 B as before; largest paint 1,531, 1,531 and 1,588 ms.
- 2026-12-23. A2 built. Three things made a film differ from run to run, and each is dealt with. (1) The page's clock ran in real time through the load, and the script then pushed it on 50 ms at a time until the page was ready, so every film started somewhere else: `frames.mjs` now stops the clock (at 1,000 ms) before the page opens and moves it only in its own steps. The page gets ready with its clock stopped on every route tried. (2) A scene's code fetched late could land a frame sooner or later: the clock now goes on 100 ms at a time, and only once every request the page made has finished. (3) A card's drop into place is a CSS animation on the browser's clock: a frame is taken with animations run to their end. For the visit's own dice, `seed=<n>` in the address: a new module `dice.js` (not `core.js`, which the bake's signature covers, so no bake) gives `Math.random` without it and a seeded `rng` with it, to the animals' homes, the bears at the forest's edge, the shorebirds' shores, the party on a tower at camp and the debug panel's pick-one buttons. Sound is left on `Math.random` (an idea is filed).
- 2026-12-23. A2 checked by filming twice and comparing the two files with `cmp`: the map at the junction, the lake route from the sign into the forest (a scene loaded part way), the Spires route to camp, the peak route into the larches, a climb's first pitch, a stretch of the lake route, and the map zoomed out at Dusk with fifteen events started. All seven pairs are the same, byte for byte. Without `seed=` a pair differs, as it should. A browser test opens `seed=7` twice and three other seeds (`map.spec.ts`). `sweep.sh`, `walk.sh` and the soak keep their old way of loading (an idea is filed). Nothing a visitor sees changed.
- 2026-12-23. A2's check passed: 257 of 257 browser tests, frame time 10.9 ms, nothing moved more than 8 px since A1's check, sound in balance, lint and the type check clean. The type check first failed on the new test (a home typed as a list, not a pair), which the subagent building A4 found; fixed before the push. From here the type check runs before every push that adds a test.
- 2026-12-23. Subagents, by TJ's word of today: one built A4 and one built B5 to B7, each in its own clone under `agents/`, while A2 was checked. Their commits wait there and come onto `round10` in order, each read first.
- 2026-12-23. CI on A2 (`867996b`): all 30 checks passed. Lighthouse counts the script at 500,634 B (1,308 B more, the new `dice.js` and its headers; 19,366 B free), the stylesheet at 10,077 B, the document at 4,932 B; largest paint 1,520, 1,521 and 1,684 ms.
- 2026-12-23. A3 built, and a call made: less moves than this file said. The item said everything placed moves once. Reading `habitat()`, only two placements throw dice, the elk herd and the whale, and both drew in turn from the grid's one sequence: the herd took a number for every spot it could stand on, so a change to the parkland handed the whale different numbers. The grid's own order is made before the land is read and does not change with it. So only those two get dice of their own (`diceOf(name)`: seeded by the name, thrown at the spot, so a spot's number never changes), and every sign and every other animal stays where TJ has seen it. After the bake: the herd's first home moved 38 px, in the same meadow under the lake's bench (689, 754 to 655, 737), its other three homes not at all; the whale's first home moved 117 px up the coast (307, 1007 to 234, 915) and two of its four other homes changed; nothing else on the map moved, by the check and by a list of all 82 homes before and after. No test knew an old place.
- 2026-12-23. A3 looked at: the herd and the whale's blow by Day, at Dusk and on a phone, beside `v0.9.19`: each reads as well as before. The soak of the map ran clean for an hour of game time. The soak of the crowded map found one elk stopped by a step five times at 636, 780, and so does `v0.9.19`'s, at the same pixel: not A3's, and not fixed here. It must be gone by K1, whose soak has to be clean.
- 2026-12-23. A3's check failed, and A3 was changed for it: the herd is back where it was. The browser test "the herd goes to water at Dusk" failed, alone as well as in the suite: from the new home 38 px away only two of the four elk found ground of their own at the bank, and the other two stayed home, which `v0.9.19` does not do. So the herd keeps the grid's dice (nothing else draws from them once the grid is made, so the whale can no longer disturb it or be disturbed) and stands at 689, 754 as before, and only the whale has dice of its own at the spot. After the second bake the whale's first home and two of its other four are the only things on the map that moved. An idea is filed for what dice at the spot would take for the herd.
- 2026-12-23. A3's check, the rest: two other tests failed in that run (a zoom test and a start-button test) and passed alone afterwards, with the herd's test and the seed test; the frame time read 18.0 ms in that run and 12.7, 13.8 and 14.6 ms straight after. Four subagents were building in Docker at the time. From here the whole browser suite is read from CI's four shards (TJ's rule: CI is the test runner), and the local check is the other steps of `check.sh` (syntax, frame time, places, sound) plus the specs the item touches, run alone: a suite run beside the subagents' builds says more about the machine than about the code.
- 2026-12-23. A2 was not finished: a film with a seed came out differently about one run in three. The subagent building C2 saw it, and it reproduced here (three different files in six runs of one film). Cause: between starting the page's clock and stopping it, 0 to 2 ms of real time go by, a different number each run, and the page counts its animation frames from the start, so the frames fall in a different place against the film's steps. A step that ended at the very moment a frame is drawn showed that frame on some runs and not on others (every eighth frame of that film, as 150 ms steps against 16 ms frames predict). Fixed in `frames.mjs`: once the page is ready the clock is moved to half way between two frames, and every step after is a whole number of frames. The cats' dice came from the wall clock, which is off by the same few ms, so with `seed=` they come from `dice.js` too. Checked: the film that failed, nine runs, one file; three other views, three runs each, one file each.
- 2026-12-23. How items land from here, a call: subagents' commits that are read and accepted come onto `round10` a few at a time, each still its own commit, tick and log line, with one type check, one lint, one run of the specs they touch and one push for the group, and CI's four shards as the whole suite. One push an item would be 91 CI runs of about twenty minutes each.
- 2026-12-23. A4 built by a subagent, read and accepted. `make typecheck` now also checks `pixel.js` and `app.js` in place through `// @ts-check` and JSDoc (`web/tsconfig.json` lists the two files; nothing is emitted and no build step is added). The shapes they share (`Api`, the events, a scene, `window.__info`) are in `web/types.ts`, outside `www/`, so no visitor downloads them. 83 errors were reported at the setting kept (null checks off: nearly all of what they reported was elements that are always in `index.html`), and none was a bug a visitor could meet. One line of `app.js` that handled an event nothing sends was removed; nothing else changes what runs. The two files grew by 832 B as sent.
- 2026-12-23. A5 built by a subagent, read and accepted. Why round 9's test failed one run in four: the whale's home is drawn by lot and one of its five (27, 678) put all the open water a blow could use behind the junction's sign; replayed on round 9's build that home failed 8 of 8 and the other four passed 8 of 8. The rule chosen is "no blow in that view": the whale's blow, slap, flipper and flukes come up only where the view has room for them clear of every panel, each with its own measured room (`WHALE_ROOM`; a blow needs 32 by 24 where the old check asked for a breach's 76 by 56, so it fits in more places), and where there is sea but no room the whale stays under and the debug panel's start answers no. A breach still always comes up. The test is back in `events.spec.ts` on a stopped clock, the whale's first home and a seed, and fails on the code before. `critters.js` grew by 559 B gzipped. Its result is read from CI's runs from here.
- 2026-12-23. A6 built by a subagent, read and accepted. `check.sh`'s places step walks all nine streams over the baked picture, falls and the moraine lakes' threads included: 6,425 pixels of their lines, all water, with 169 under footbridges and 643 out of sight passed over, each exception written beside its reason in `check.mjs`. Three breaks planted in a throwaway copy were each named with their stream and position.
- 2026-12-23. A7 built by a subagent, read and accepted. `rules.js` checks every plant and all 19 signs against the ground under them (round 6's audit measures: a foot on snow or ice by its colour; sheer rock as slope over 1.4 with rock at the foot and on both sides; a row for each sign in `SIGN_ON`). Every sign stood where its name says and nothing grew on snow or ice. 24 low plants stood on sheer rock, 18 of them on the walls beside the Spires' glacier: `land.js` now takes such a plant out after the dice are thrown, so no other plant moved (7,392 plants to 7,368; 637 pixels of the bake differ, all at the four places). Looked at before and after by Day and at Dusk: the walls read as plain rock.
- 2026-12-23. A8 built by a subagent, read and accepted. `rules.js` looks for a drop of more than 5 between two meadow pixels three apart across the picture (east to west only: a wall that faces the eye is a bench's front; an idea is filed), and passes a stream's own notch. It found the round 8 wall in the build before round 8's fix, and one on today's map: a line of rock 1 to 2 px wide in the grass at the east end of the Spires' lake, the east edge of the forest stream's square cut, which round 8 had left alone beside a lake. The meadow outside the square now slopes down to the cut, the lake is unchanged, 193 pixels differ, and one fir that the wall's steepness had refused now stands on the new slope (kept: it reads as one of its neighbours).
- 2026-12-23. A4 to A8 together on `round10`: the map baked again after A7 and after A8 (the subagent's bakes were made before the herd went back); the places step says nothing moved more than 8 px since A3 and the water line reads as above; `rules.js` is 3,041 B gzipped (1,469 before) and `land.js` 507 B more; type check and lint clean; the six spec files they touch (`map`, `events`, `wildlife`, `harden`, `keyboard`, `site`) passed alone, 74 of 74; frame time 12.3, 13.2 and 14.7 ms with two subagents' containers busy.
- 2026-12-23. CI on A3 with the film's fix (`0ad151f`) and on A4 to A8 (`5e65bad`): all 30 checks passed both times. Lighthouse on `5e65bad`: script 504,839 B of 520,000, stylesheet 10,077 B, document 4,932 B, total 1.81 MB, largest paint 1,520 to 1,798 ms. The script has 15,161 B of room left before B5.
- 2026-12-23. B5, B6, B7, C1 and C2 land ahead of B1 to B4: they were built by subagents while B1 to B3 were still being built, and none of them needs an address.
- 2026-12-23. B5 built by a subagent, read and accepted. `gzip_comp_level 6;` in `web/nginx.conf`, and the line in `docs/DEVELOPMENT.md` says so.
- 2026-12-23. B6 looked into by a subagent, read and accepted: no preload changed. The junction's first view is drawn in all four fonts, and with the two Jersey preloads taken out its text swapped faces about 0.7 s after the sign was up on a slow connection. A test in `site.spec.ts` now holds the preload list to the fonts the first view uses. Firefox's note about an unused preload stays passed over: it comes from a page opened straight on a route. An idea is filed (Slow Fonts on Film).
- 2026-12-23. B7 built by a subagent, sent back once, read and accepted. Its first version fetched the forest's, the lake's, the side scenes' and the weather's code as soon as the browser was idle, which put 60,704 B on every first view and inside Lighthouse's count. Now the four files are fetched (and not run) after the visitor's first move, tap or key, when the browser is idle and only while the junction's sign shows; a first view sends 431,531 B of script by Chromium's count. On a slowed phone the scenes were ready 0.1 to 0.17 s after Start where they took 0.8 s. B4 must rewrite the four names in `AHEAD` (`pixel.js`), which are plain strings.
- 2026-12-23. C1 built by a subagent, read and accepted. Axe on the open sheet finds no low contrast and no name under the map below 24 pixels: round 8 gave the names their height, and the intro band read as faint only while the sheet fades in. What axe still counts is the map's dots, which stand closer than 24 pixels; a crowded dot passes only while its place has a name of 24 by 24 under the map. The tests run axe with the sheet open on a desktop and a phone, by Day and at Dusk, and over the register. Tests and one line of `web/ENGINE.md`; nothing in the page changed. An idea is filed (Dots That Share a Tap).
- 2026-12-23. C2 built by a subagent, read and accepted. With reduced motion set, the whiteout on the Kubernetes-Manifests climb is a thin still haze with the slope, the wands and him in sight, and the burst at the top of each of the six glissades is the same haze, come and gone in about a second. Looked at as two films side by side: without the setting the view still goes white for about a second, with it he never leaves sight. Without the setting the films before and after matched byte for byte. An idea is filed (The Storm Slows Down Too).
- 2026-12-23. B5 to C2 together on `round10`: type check and lint clean; the five spec files they touch (`routes`, `site`, `keyboard`, `register`, `scenes`) passed alone, 100 of 100.
- 2026-12-23. The round's game artifact created at C2 (A7 and A8 are the first items that change the look), and the ranked ideas page updated with the thirteen ideas built so far.
- 2026-12-23. CI on B5 to C2 (`cbdc1d6`): all 30 checks passed. Lighthouse with nginx at level 6: script 435,299 B (504,839 before; 84,701 B of room under 520,000), stylesheet 7,959 B (10,077 before; 4,891 B of room under 12,850), document 4,540 B, total 1.74 MB, largest paint 1,515 to 1,670 ms. B7's fetch after the first input stays out of Lighthouse's count, as meant.
- 2026-12-23. B8 built by a subagent, read and accepted, ahead of B1 to B4 and B9. The idea's note was wrong on two points: `seaRow` holds each row's stretches of shore and the open water's glints, not animals, and the sea's loop already kept to the rows in view. What each frame wasted was columns: it walked through every glint west of the view (55,344 in the desktop's opening view) to draw none. The first glint in view is now found by halving the row's list, a two-line change. The sea's part of the frame that first shows the coast went from 21.2 to 10.2 ms on a phone slowed four times (median of 7 loads); `check.sh`'s zoomed-out view did not change, since the whole sea is in it. Fourteen pairs of films (Day and Dusk, desktop and phone, zoomed in and out, the sea's events started) matched byte for byte. Three ideas are filed.
- 2026-12-23. B10 built by a subagent, read and accepted. A project card and the page of text say when the numbers were read: counted from the API's `fetchedAt` in hours up to 47 and then whole days (never "yesterday", which is wrong between 24 and 48 hours), or the date in the new `NUMBERS_READ` field of `sideproject-spires.yaml` when the numbers are the game's own. The API already answered `fetchedAt` for each project, so no service, contract or migration changed. The built page always gives the date. The line uses the card's existing `.legend` class: the stylesheet did not grow, the document grew 24 B. Looked at on a desktop and a 390 by 844 phone, Day and Dusk: it fits. The date 2026-11-14 comes from the file's own comment, the only source there is. Five phrases wait for TJ (section 5). An idea is filed (A Release as Old as Its Numbers).
- 2026-12-23. B8 and B10 together on `round10`: type check, lint and the unit tests clean; `text`, `site`, `phones` and `wildlife` passed alone, 56 of 56. The subagent's one failure (the herd at the water) was the first version of A3 it was built on, which `round10` no longer has.
- 2026-12-23. The ranked page takes the built ideas as each item lands. The ideas filed this round (20 so far, under Newest in `docs/IDEAS.md`) are not on it yet: each needs a score, and they are scored and added in one pass at K2, where the page and the file must agree.
- 2026-12-23. CI on B8 and B10 (`1560b11`): all 30 checks passed. Lighthouse: script 435,902 B, stylesheet 7,959 B, document 4,564 B, largest paint 1,516 to 1,545 ms.
- 2026-12-23. Paused here at TJ's word (the internet goes off). B1, B3 and B2 were built by a subagent, read, and brought onto `round10`; three of the 17 preview pictures were made again on today's map. Type check, lint, the unit tests (153) and the smoke script pass. They are NOT ticked: the address specs were still running when the loop stopped, CI has not been read on this push, and their log lines, their drafts for section 5 (weak preview words for the page of text, the register and the summit card; the tab's title; a real 404 with the game as its body) and their idea (A Sitemap From the Addresses) are still to write. Subagents for C3 to C7, D3 to D5 and E1 to E3 were told to commit what they have in their clones under `agents/` and stop. Next: read CI on this push, finish B1 to B3's write-up, then review those three.
