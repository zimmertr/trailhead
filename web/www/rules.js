// The engine rules (web/ENGINE.md), checked against the map as it was built: each rule broken, in plain
// words, with how many things break it and where the first one is. The browser suite fails on any.
import { COLLIDE_KINDS } from './collide.js';
import { RAMP_OF, catmull } from './core.js';
import { NW, NH, VD, SY } from './land.js';

// The drawings that may stand still on the map, as land.js tags them.
const STILL = ['rock', 'snag', 'log', 'drift', 'stack', 'fern', 'bridge'];
// How far young may be from a mother the hour has sent elsewhere, in pixels across (a row counts as 1 / 0.6 of
// one). At home they may stray further for a while, so the rule asks only where the hour has moved her.
const YOUNG_REACH = 120;
// What no plant stands on, by the colour of the picture at its foot, and how steep rock is sheer (round 6, C8).
const ICY = ['snow', 'farsnow', 'glac', 'serac', 'ice'], ROCK = ['rock', 'granite', 'basalt'], SHEER = 1.4;
// The ground each sign's name promises: what it is made of, then what is measured there, the least and the most of it.
// A measure is one of land.js's own, or how far it is to the nearest lake of a kind, the lookout or the coulee's floor.
const SIGN_ON = Object.fromEntries(`yak-shave land forestAmt 0 .1 dryAmt 0 .1 burnAmt 0 .1
stack-trace land forestAmt .45 1
git-blame land forestAmt .85 1
old-growth land forestAmt .85 1
scope-creep moraine silt 0 110
feature-creep moraine silt 0 70
merge-conflict land hAt 80 130
rollback land pond 0 70 burnAmt 0 .1
feature-flag gran milk 0 50
hotfix land burnAmt .6 1
cron-job land dryAmt .3 1 coulee 0 60
tech-debt land sageAmt .7 1
off-by-one land lookout 0 36
dependency gran hAt 80 999
segfault gran talusAt .5 1
cache-miss land coast -14 -7
latency land coast -14 -7
wildcard volc flowerAmt .5 1 parkAmt .6 1
rolling-release land palAmt .5 1`.split('\n').map(l => { const [key, ...on] = l.split(' '); return [key, on]; }));
const measure = (land, what, x, v) => land[what] instanceof Function ? land[what](x, v)
  : Math.min(...(what === 'lookout' ? [land.lookout] : what === 'coulee' ? catmull(land.C.coulee) : land.C.lakes.filter(l => l[4] === what)).map(([a, b]) => Math.hypot(a - x, (b - v) * 1.4)));
function fits(land, [mat, ...on], x, v) {
  if (land.matAt(x, v) !== mat) return false;
  for (let k = 0; k < on.length; k += 3) { const n = measure(land, on[k], x, v); if (n < +on[k + 1] || n > +on[k + 2]) return false; }
  return true;
}

// Every spot, as [x, y] on the picture, where the ground drops more than CUT to the meadow three pixels east or west of
// it: the wall a square cut leaves (round 8, J12). It asks east to west only, so a cut's wall that faces the eye is
// missed: it looks the same as a bench's front. Within NOTCH of running water it is a stream's own bank. Worked out once.
const CUT = 5, NOTCH = 14, cuts = new WeakMap();
function drops(land) {
  if (cuts.has(land)) return cuts.get(land);
  const out = [], { hg, mg, g, depth, water, MATS } = land, soil = MATS.indexOf('land');
  const row = (u, v) => Math.round(SY - v - hg[v * NW + u]);
  const meadow = (u, v) => { const y = row(u, v), i = y * NW + u; return mg[v * NW + u] === soil && y >= 0 && y < NH && depth[i] === v && RAMP_OF[g[i]] === 'grass'; };
  for (let v = 0; v < VD; v++) for (let u = 0; u < NW - 3; u++) {
    const i = v * NW + u; if (Math.abs(hg[i] - hg[i + 3]) <= CUT || !meadow(u, v) || !meadow(u + 3, v)) continue;
    if (!water.subarray(v * NW + Math.max(0, u - NOTCH), v * NW + Math.min(NW, u + 4 + NOTCH)).some(w => w)) out.push([u, row(u, v)]);
  }
  cuts.set(land, out); return out;
}

// How many different drawings an animal has, wherever in its set of drawings they sit.
function drawings(f) {
  const s = new Set();
  const add = v => { if (!v || typeof v !== 'object') return; if (v.d && v.w) s.add(v); else for (const k in v) add(v[k]); };
  add(f); return s.size;
}

// things: the map's planted things (land.js). items: its animals (critters.js). col: the collision module.
// land: LAND in land.js. signs: each [x, y, key]. Without the last two, only the rest is asked.
export function checkRules(things, items, col, land, signs = []) {
  const broken = new Map();
  const breach = (what, x, y) => { const b = broken.get(what); if (b) b.n++; else broken.set(what, { n: 1, x: Math.round(x), y: Math.round(y) }); };
  // A foot behind nearer ground is passed over: the picture shows that ground there. One pixel of rock is a step in the turf.
  if (land) for (const { tree, fern, x, y, v } of things) {
    const i = y * NW + x; if ((!tree && !fern) || y < 0 || y >= NH || land.depth[i] < v - 3) continue;
    if (ICY.includes(RAMP_OF[land.g[i]])) breach('a plant on snow or ice', x, y);
    else if ([i - 1, i, i + 1].every(j => ROCK.includes(RAMP_OF[land.g[j]])) && land.matAt(x, v) !== 'volc' && land.slope(x, v) > SHEER) breach('a plant on sheer rock', x, y);
  }
  if (land) for (const [x, y] of drops(land)) breach('a drop in the meadow with no slope', x, y);
  for (const [x, y, key] of signs) {
    if (!SIGN_ON[key]) breach(`a sign (${key}) with no row in SIGN_ON for its ground`, x, y);
    else if (!fits(land, SIGN_ON[key], x, land.depth[y * NW + x])) breach(`a sign (${key}) on ground its name does not match`, x, y);
  }
  for (const th of things) {
    if (th.tree) { if (!th.tree.parts || !th.tree.parts.some(p => p.sway > 0)) breach('a plant that does not sway', th.x, th.y); continue; }
    if (!th.bm) continue;
    const what = th.bm.what;
    if (!STILL.includes(what)) breach('a still drawing that is not a rock, snag, log, driftwood, sea stack, fern or footbridge rail', th.x, th.y);
    if (what === 'fern' && !th.fern) breach('a fern that does not sway', th.x, th.y);
    if (th.bm.solid && !col.solid(th.x, th.y - 1)) breach('a solid thing that collide.js does not know', th.x, th.y);
  }
  for (const a of items) {
    if (!COLLIDE_KINDS.includes(a.col)) breach(`a ${a.critter} that does not say which mover it is to collide.js`, a.x, a.y);
    if (drawings(a.f) < 2) breach(`a ${a.critter} with fewer than two drawings`, a.x, a.y);
    // A marmot on its boulder lies on the rock, so only the ground animals standing on their feet are asked.
    if (a.col === 'land' && !a.perch && !col.canBe('land', a.x, a.y, 0)) breach(`a ${a.critter} standing where no land animal may`, a.x, a.y);
    // Young go with their mother when the hour moves her home (round 8, K2).
    if (a.mum && a.mum.away && Math.hypot(a.x - a.mum.x, (a.y - a.mum.y) / 0.6) > YOUNG_REACH) breach(`a young ${a.critter} left far from its mother`, a.x, a.y);
  }
  return [...broken].map(([what, b]) => `${b.n} x ${what} (the first at ${b.x}, ${b.y})`);
}
