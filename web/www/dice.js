// The dice a visit throws once, in real time: which homes the animals take, whether the bears are out at the
// forest's edge, whether a party is on a tower. They are Math.random, so no two visits are the same. seed=<n> in
// the address gives each of them a seed instead, so that the tools can film the same visit twice and compare the
// pixels (round 10, A2). Without seed= nothing here changes what the game does.
// Not in core.js on purpose: land.js imports that, and a change to it makes the baked ground stale.
import { rng } from './core.js';

const asked = typeof location !== 'undefined' && /[?&]seed=(\d+)/.exec(location.search);
// salt keeps one choice's throws apart from another's, so adding a choice moves none of the others. or: the dice a
// choice has without a seed, where they are not Math.random (the cats' are seeded by the time of day).
export const dice = (salt, or = Math.random) => asked ? rng(+asked[1] * 7919 + salt) : or;
