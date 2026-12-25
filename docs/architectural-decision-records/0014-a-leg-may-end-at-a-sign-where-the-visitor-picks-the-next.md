# 0014. A leg of a route may end at a sign, where the visitor picks the next leg

- Status: Accepted
- Date: 2026-12-22, when TJ put the forest's trail network into round 10 and answered its mockups. The rules below are from 2026-12-24, when it was built.
- Decider: TJ. "He stops at a sign and must click a left or right arrow. There is no auto or space". On the mockups he chose two signs and five trails first, an arm of every sign that names Reflection Lake, and the left and right arrow keys as a second way to choose. What a place opened by its name does, what scrubbing does, and how the route's number behaves were settled while building it, and are his to confirm.
- Issues and PRs: #40, round 10 items I1 to I3
- Cited in code as: record 0014
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Rules, One progress number

## Context

Until round 10 a route was a fixed list of legs, known before he set off, and record [0002](0002-one-progress-number-drives-everything.md) gave the whole route one number. The forest was one run that ended in a switchback climb, there only to turn him round. TJ asked for a network of single track in its place, joined at signs where the visitor chooses. A way through such a network is not known before he sets off, and one of its trails is a loop, so the ways through it cannot be listed.

## Decision

**The trails.**

- The forest is a set of trails, and each is a leg of the lake's route (Infinite Loop is three: the fog hollow, the beach, which is the map's to draw, then the last of the Trail In). A trail is drawn by the forest's scene from one number of its own, 0 at its start and 1 at its end, exactly as record 0002 says. Nothing in a trail is simulated.
- `TRAILS` in `pixel.js` says how each trail ends: on the lakeshore, or at a sign, with the trail on its left arm, the trail on its right arm, and which of the two names Reflection Lake. The arms belong to the trail he arrives by, so a sign met from another side can offer other arms.
- Left means he runs off to the left of the screen, and right to the right.

**A sign met from another side** (item I8, four signs and eight trails).

- Happy Path, Cache Creek, Fallback Falls and Long-Lived Branches can be run either way. In `TRAILS` a name with a `-` is that trail run from its far end, with arms of its own. The two arms are the trails he did not come by:

| Sign | He comes by | Left arm | Right arm, which names the lake |
| --- | --- | --- | --- |
| 1 | the Trail In, Infinite Loop, Happy Path or Cache Creek | Cache Creek | Happy Path |
| 2 | Cache Creek | Infinite Loop | Fallback Falls |
| 2 | Fallback Falls | Infinite Loop | Cache Creek |
| 3 | Happy Path | Long-Lived Branches | Edge Case Rim |
| 3 | Long-Lived Branches | Happy Path | Edge Case Rim |
| 4 | Fallback Falls | Log Rotation | Long-Lived Branches |
| 4 | Long-Lived Branches | Log Rotation | Fallback Falls |
| 4 | Log Rotation | Fallback Falls | Long-Lived Branches |

- Sign 1 is the exception. Its third trail is the Trail In, which only leads back out of the forest, so it is never an arm. Come to it by Happy Path or Cache Creek and one arm is the trail he came by.
- Happy Path, run down, comes out on the Trail In a few steps short of sign 1, as Infinite Loop does.
- At signs 3 and 4 on the high ground the trail from below comes up to the sign from straight down the slope, so its arm can be the left one or the right.
- The arm that names the lake always leads there by the lake's arms alone, so following them never goes round in a circle.
- Log Rotation is a spur, out and back. At its viewpoint he stops by himself and looks at the fall for 3.5 seconds while the route's number waits, then turns and runs back to sign 4, where he chooses again. There is no card and nothing to press. Its distance on the arm is there and back.

**The route.**

- The lake's route holds the legs he has chosen so far, and after them the lakeshore and the map home. Before sign 1 the forest is the Trail In alone.
- A sign is a stop at the end of its leg, named `sign:1` to `sign:4`, with no card and no address.
- At a sign only a choice moves him on: one of its two buttons, the left or right arrow key, or A or D. Space, the Start button, Up and W do nothing there, and neither does a held Space. Nothing chooses for him while he runs.
- There is no Auto that moves him: Auto is the clock's and the music's. The idle tour is a look round from the Trailhead and has never moved him, and it does not start at a sign.

**The route's number.**

- The route still has one number, 0 at the Trailhead and 1 back at it, and the bar shows it.
- When he chooses, every leg behind him keeps its place on the bar and he stays where he is on it. The chosen trail, the lakeshore and the map home share the rest of the bar in proportion to their seconds. So the number never goes back and never jumps while he runs and chooses, and the forest's part of the bar grows to the right.
- A consequence: a second on the bar is shorter after each choice. After Cache Creek is chosen at sign 1 it is about four fifths of what it was, and after Happy Path about three quarters.

**Scrubbing and the keys.**

- Forward, the bar, a swipe and the keys stop at a sign he has not chosen at.
- Back, they stop at the last sign he chose at. That choice is then undone and its two buttons are up again: the trail he took from it leaves the bar, and the lakeshore and the map home take the room back.
- A drag that began beyond a sign and is carried back past it stops at that sign for the rest of the drag. A new press goes on from there, to the sign before it or to the Trailhead.
- Whatever puts him before a sign undoes that sign's choice and every later one. He never runs through a sign on an old choice.

**A place opened by its name.**

- An address, a dot on the trail map, the browser's Back and Forward, `goto()`, `jumpTo()`, `jump()` and `p=` in the address open a place as before. For one that lies past a sign he has not chosen at, the arm that names Reflection Lake is taken for him at each such sign, and the whole route is laid out afresh at an even pace.
- This is the one case where a sign is passed without a click. A link to a card that showed a sign in a forest, and no card, would break every shared link to the lakeshore's cards and the trail map's dots for them. He has not run past the sign: he asked for a place, and the bar shows the way taken for him.
- Running, scrubbing, a swipe and the keys cannot do this.
- Finishing the route, or going home, forgets the way. The next visit to the forest starts at the Trail In with no choice made.

**The rest.**

- Under reduced motion the window does not close between two trails. He is simply on the trail he chose.
- Two trails painted on one strip (the Trail In and Cache Creek) follow each other with no window at all.
- The Trail In, Happy Path and Edge Case Rim together take as long as the forest took before (14.1 s), so the lakeshore's cards keep their places on the bar when they are opened by name. Run there by the lake's arms, the first one stands at 0.72 of the bar, where with two signs it stood at 0.70, since the bar is shared out once more at sign 3.
- The distance on an arm is worked out from the trails' own lengths. The Trail In, Happy Path and Edge Case Rim together are as long as the map says the hidden stretch of the loop is. The beach is as long as its trail is on the map, and counts in Infinite Loop's arm.
- On the beach he stops for the view (`view:beach`), with no card, no address and no name on the bar. It is not a sign: Space and Start carry him on, and the bar and the keys pass it both ways as they pass a card.
- Sent to another place from the beach (a name on the map, the Trailhead button), he is put at the Trailhead and sets off from there, since the trails between are not on the map.

## Evidence

- 2026-12-24. `e2e/tests/forest.spec.ts` in Chromium, each test seen to fail with its behaviour taken out: both buttons and both arrow keys at each sign; Space, Start, Up and W at a sign; the tour's time spent at sign 1; eight ways through layout B, which run every trail both ways and come to every sign from every side; the arms of each sign from each side; the stop at Log Rotation's viewpoint and the run back; a drag back over a sign; the number read every frame of a run through two signs and a lap of the loop; a card past a sign opened by its address.

## Alternatives rejected

- A route for every way through (`lake-happy`, `lake-creek-falls`). The loop makes the list endless, and the bar could not grow as he chooses.
- Laying the whole bar out afresh at each choice. The number went backwards at every sign: at sign 1 from 0.45 to 0.33 when Happy Path is taken.
- A fixed share of the bar for the forest, divided among the trails he takes. A lap of the loop would squeeze every trail before it, so the past would move.
- The quickest way to the lake drawn on the bar before he chooses. Then the bar does not grow when he takes the lake's arm, and it shows a way he may never take.
- A sign that stops a place opened by its name. See "A place opened by its name" above.
- The Trail In as an arm of sign 1. It would run him back out to the Trailhead with the lake unvisited, which the button to the Trailhead already does, and from Cache Creek both arms would lead east, so neither could be the left one.
- A stop at Log Rotation's viewpoint that waits for Space or Start. A visitor would stand at the end of a dead end wondering what to press.
- A choice remembered when he is put before its sign. He would either run through the sign on it, or be asked again with one arm already on the bar.

## Consequences

`e2e/tests/forest.spec.ts` holds the rules. A new trail is a row in `TRAILS`, a row in `WAYS` beside it (its line on the trail map) and a picture in `forest.js`; `e2e/tests/trailmap.spec.ts` fails for one with no line. Infinite Loop's legs are listed by `loopLegs()` in `pixel.js`, and `e2e/tests/beach.spec.ts` holds the beach. The page is told of a changed way with a `way` event and asks `api.trail()`, `api.taken()` and `api.sign()`, which is what the timeline and the trail map need to name and draw the trails (item I6). The cost: the bar's pace is no longer even across a route with a choice in it, and a tool that wants a trail other than the quickest way asks for it by name (`trail=` in the address).
