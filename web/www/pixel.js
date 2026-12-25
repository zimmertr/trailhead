// @ts-check
// Trailhead as SNES-style pixel art. This file runs the show: it owns the screen, the one number
// that says how far along a route he is, and the cut from one scene to the next. Each scene lives
// in its own file and only has to draw itself for a given place along its stretch of the route.
/** @import { Api, ClockMode, GameEvent, Leg, Scene } from '../types.ts' */

import { clamp, lerp, Screen, DEBUG, INK, LITE, R, RAMP_OF, SAW,COVER, covered, whenIdle } from './core.js';
import { makeWorld } from './world.js';
import { BAKE } from './land.js';
import { linesOn, trailsOn } from './kiosk.js';
const BRUSH5 = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) BRUSH5.push([dx, dy]);

// Scenes beyond the world map are built the first time a route needs them.
const MAKERS = {
  forest: () => import('./forest.js').then(m => m.makeForest()),
  lakeside: () => import('./lakeside.js').then(m => m.makeLakeside()),
  // Proficiency Peak is climbed by the West Ridge.
  wall: () => import('./ridge.js').then(m => m.makeRidge()),
  camp: () => import('./camp.js').then(m => m.makeCamp()),
  climb: () => import('./climb.js').then(m => m.makeClimb()),
  offroute: () => import('./offroute.js').then(m => m.makeOffroute()),
  larches: () => import('./larches.js').then(m => m.makeLarches()),
  approach: () => import('./approach.js').then(m => m.makeApproach()),
  register: () => import('./register.js').then(m => m.makeRegisterScene())
};
// The forest's and the lake's code, fetched and parsed at the junction so he seldom waits at the forest's edge for it
// (round 10, B7): once the visitor has first moved the pointer, pressed or typed, and the browser is then idle. A visitor
// who looks and leaves pays for neither scene, and the first view's script stays what it was. It is not run: run,
// weather.js makes its tables, 8 to 24 ms in one go, which would cost the junction a frame. The browser fetches only the
// files named, not what they import, so every file of theirs that the page has not loaded already is named here. A
// browser test fails when one is missing.
const AHEAD = ['./forest.js', './lakeside.js', './side.js', './weather.js'];
export function fetchAhead() {
  const heard = new AbortController();
  const first = () => { heard.abort(); whenIdle(() => { for (const file of AHEAD) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: new URL(file, import.meta.url).href })); }); };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'touchstart']) addEventListener(type, first, { capture: true, passive: true, signal: heard.signal });
}
const READY = ['forest', 'lakeside', 'wall', 'camp', 'climb', 'offroute', 'larches', 'approach', 'register'];
// How long the scenes the junction signs time take, in seconds, so a sign can say how long its route is
// without loading the scene (asking them loaded every scene with the page, a fifth of its script). A
// browser test holds these to the scenes' own numbers.
const SECS = { wall: 133.6, larches: 18.5, approach: 22.2, camp: 1.4 };
// What the timeline needs of the lake's two scenes before their code has arrived (round 8, A6): the route bar
// at the start is the lake's, and its marks and its profile used to load both with the page. Each stands in
// with its length, its stops, its sounds and its ups and downs (25 heights, start to end) until he sets off,
// scrubs or jumps there. A browser test holds every number here to the scene's own.
// The forest's are the Trail In's, which is all of the forest the route holds before sign 1, and how long Happy Path
// and Edge Case Rim take, for the junction sign's time and a place past the signs asked for by name (record 0014).
const LATER = {
  forest: { dur: { in: 4.0231, happy: 5.0609, rim: 5.0481 }, stops: [{ id: 'who', at: 0.6146 }], cues: [], elev: [10.5, 10.5, 10.5, 9, 9, 7.5, 6, 4.5, 3, 3, 1.5, 1.5, 1.5, 1.5, 3, 3, 3, 3, 3, 3, 1.5, 0, -1.5, -3, -4.5] },
  lakeside: { dur: 9.75, stops: [{ id: 'mountains', at: 0.1645 }, { id: 'note', at: 0.575 }], cues: [], elev: [3, 3, 1.5, 1.5, 0, 0, -1.5, -1.5, -3, -3, -3, -3, -3, -1.5, -1.5, -1.5, 0, 0, 1.5, 1.5, 3, 3, 3, 3, 3] }
};
const standIn = n => { const T = LATER[n], k = T.elev.length - 1, own = arg => !arg.trail || arg.trail === 'in';
  return { name: n, later: true, dur: arg => T.dur[arg.trail || 'in'] || T.dur, stops: arg => own(arg) ? T.stops : [], cues: arg => own(arg) ? T.cues : [], elev: (arg, q) => { const f = (own(arg) ? clamp(q, 0, 1) : 1) * k, i = Math.min(k - 1, Math.floor(f)); return lerp(T.elev[i], T.elev[i + 1], f - i); } }; };

// The forest's trails (round 10, I1 to I3; record 0014). Each is a leg of the lake's route, and this says how it ends:
// with nothing here, on the lakeshore; otherwise at a sign, with its number, the trail on each arm, and which arm names
// Reflection Lake (to). The arms belong to the trail he arrives by, so a sign met from another side can offer others:
// a name with a - is that trail run from its far end (item I8). The arms are the two trails he did not come by. Sign 1
// alone always has the same two, since its third trail, the Trail In, only leads back out of the forest.
const SIGN1 = { sign: 1, left: 'creek', right: 'happy', to: 'right' };
const TRAILS = {
  in: SIGN1,
  happy: { sign: 3, left: 'branches', right: 'rim', to: 'right' },
  rim: {},
  creek: { sign: 2, left: 'loop', right: 'falls', to: 'right' },
  falls: { sign: 4, left: 'logs', right: 'branches-', to: 'right' },
  loop: SIGN1,
  branches: { sign: 4, left: 'logs', right: 'falls-', to: 'right' },
  logs: { sign: 4, left: 'falls-', right: 'branches-', to: 'right' },
  'happy-': SIGN1,
  'creek-': SIGN1,
  'falls-': { sign: 2, left: 'loop', right: 'creek-', to: 'right' },
  'branches-': { sign: 3, left: 'happy-', right: 'rim', to: 'right' }
};
const trailName = key => key.replace('-', '');
// Infinite Loop's legs: west through the fog hollow, out onto the sand on the map (round 10, I4), where he stops for the
// view, then back on the Trail In, past the About TJ card and short of sign 1 (REJOIN of the way along it).
const REJOIN = 0.7;
const loopLegs = () => [['forest', { trail: 'loop' }], ['world', { path: 'beach', from: 0, to: 1 }], ['forest', { trail: 'in', from: REJOIN }]];
// The other trails of more than one leg. Log Rotation is a spur: out to its viewpoint, where the scene holds him while he
// looks (hold in forest.js), and back to its sign. Happy Path, run down, comes out on the Trail In just short of sign 1.
const back = trail => ['forest', { trail, back: true }];
const LEGS = { loop: loopLegs, logs: () => [['forest', { trail: 'logs' }], back('logs')], 'happy-': () => [back('happy'), ['forest', { trail: 'in', from: 0.9 }]] };
// A trail as legs for a route's list: each with its trail's name and its key in TRAILS (way), and the last with how the trail ends.
const trailLegs = key => { const trail = trailName(key), raw = LEGS[key] ? LEGS[key]() : [trail === key ? ['forest', { trail }] : back(trail)], T = TRAILS[key]; return raw.map(([s, arg], i) => [s, arg, { trail, way: key, ...(i === raw.length - 1 && T.sign ? { ends: T } : {}) }]); };

// The forest as the trail map sheet draws it (item I6), north up: where each sign stands, in the map's own pixels, and
// a row for each trail of TRAILS (once, for both ways along it), from where he sets out on it to where it ends. A row is spots joined by a curve: a
// sign by its number, 'in' and 'lake' for the two ends of the stretch of the loop the forest stands for, or [x, y]. A
// new trail is one row here, and a new sign one spot; a browser test holds the rows to TRAILS.
const SIGN_AT = { 1: [358, 746], 2: [284, 695], 3: [398, 648], 4: [276, 596] };
const WAYS = {
  in: ['in', [462, 736], [425, 750], [390, 753], 1],
  happy: [1, [352, 722], [372, 702], [418, 700], [446, 684], [432, 664], 3],
  rim: [3, [404, 630], [430, 621], [466, 625], [502, 642], [536, 660], 'lake'],
  creek: [1, [336, 730], [322, 710], [304, 704], 2],
  falls: [2, [266, 662], [261, 624], 4],
  branches: [3, [376, 616], [355, 590], [317, 577], 4],
  logs: [4, [252, 588], [236, 570]],
  loop: [2, [270, 721], [245, 729], [230, 726], [232, 744], [251, 763], [276, 795], [292, 810], [302, 793], [320, 786], [352, 790], [386, 782], [400, 752]]
};

// The colours that are rock and snow underfoot, by their ramps in core.js; everything else is dirt (env.foot).
const UNDER = { rock: 'rock', granite: 'rock', basalt: 'rock', mauve: 'rock', gold: 'rock', snow: 'snow', farsnow: 'snow', ice: 'snow', glac: 'snow', serac: 'snow' };
const SPIRES = ['bluebird', 'tks', 'hevy-garmin-sync', 'trailhead', 'yggdrasil', 'kubernetes-manifests'];
// The weather's start buttons (world.js, trigger), and which country's sky each side scene is under.
const WEATHER = ['shower', 'squall', 'gustnow', 'shade', 'clear'], COUNTRY = { forest: 'lake', lakeside: 'lake', larches: 'peak', wall: 'peak', approach: 'spires', camp: 'spires', climb: 'spires' };

// How long a press on one of camp's summits, or on its name (app.js), is held before it traces the climb instead of
// starting it, in ms: past any click, and before a phone takes a long touch for its own.
export const HOLD = 450;

// breakAt is for testing what happens when something goes wrong: a scene's name makes that scene throw
// the first time it is drawn, 'load:' and a name makes it fail to build, 'renderer' breaks the frame itself.
/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ onEvent?: (e: GameEvent) => void, theme?: string, breakAt?: string | null, arrive?: boolean }} [opts]
 */
export async function mount(canvas, { onEvent = () => {}, theme = 'light', breakAt = null, arrive: arriving = false } = {}) {
  const scr = new Screen(canvas);
  const world = await makeWorld();
  // The window may have changed while the map was made, before anything here listened for it (a phone turned over).
  scr.resize();
  /** @type {Record<string, Scene>} */
  const scenes = { world };
  // broken: the stretch of route whose scene threw, left undrawn until he is somewhere else.
  let broken = null, sabotage = breakAt;
  // A scene that cannot be built still gets a place on the route: it throws when he reaches it, and
  // from there it is handled like any other scene that throws.
  const stub = (name, err) => ({ name, dur: () => 1, stops: () => [], elev: () => 0, enter() {}, focus: () => ({ x: 0, y: 0 }), draw() { throw err; } });
  // real: fetch a scene even if a stand-in would do (LATER), and hand it to the legs that held the stand-in.
  async function need(names, real) {
    for (const n of names) if (READY.includes(n) && (!scenes[n] || (real && scenes[n].later))) {
      if (LATER[n] && !real) { scenes[n] = standIn(n); continue; }
      try { if (sabotage === 'load:' + n) throw new Error('Broken on purpose: loading ' + n); scenes[n] = await MAKERS[n](); }
      catch (err) { console.error(err); scenes[n] = stub(n, err); }
      for (const l of legs) if (l.s === n) l.scene = scenes[n];
    }
  }
  // Fetches whatever on his route is still a stand-in: called as he sets off, and before a scrub or a jump
  // lands in one. Answers a promise while there is something to wait for, and nothing when there is not.
  let waking = null;
  const wake = () => waking || (legs.some(l => l.scene.later) ? (waking = need(legs.map(l => l.s), true).then(() => { waking = null; if (!running) setTimeout(warm, 0, ['forest', 'lakeside']); })) : null);

  // A route is a list of legs, each one scene drawing one stretch. Legs are weighted by how long
  // they take, so the timeline runs at an even pace across scene changes.
  const ROUTES = {
    // Of the forest, only the Trail In: the trails after it join the route as he chooses them at the signs (record 0014).
    lake: () => [['world', { path: 'lake', from: 0, to: world.lakeIn }], ...trailLegs('in'), ['lakeside', {}], ['world', { path: 'lake', from: world.lakeOut, to: 1 }]],
    // The map hands over where the trail comes up into the burn (round 8, C2), and the larch basin's scene,
    // which begins in the burn, runs the way the trail heads from there.
    stack: () => [['world', { path: 'stack', from: 0, to: world.stackIn }], ['larches', { dir: [0.01, 0.03, 0.05, 0.07].reduce((s, q) => s + world.paths.stack.at(world.stackIn + q).dx, 0) < 0 ? -1 : 1 }], ['wall', {}], ['world', { path: 'stack', from: 1, to: 0 }]],
    // The walk to base camp: the map up to the traverse, then the side-on walk (section J), then camp. It
    // runs the way the map's trail heads over its last tenth, up the glacier to camp (round 8, note 4: where
    // the map hands over, the trail is still crossing the meadow the other way, and the walk ran backwards).
    spires: () => [['world', { path: 'spires', from: 0, to: world.spiresIn }], ['approach', { dir: [0.9, 0.93, 0.96, 0.99].reduce((s, q) => s + world.paths.spires.at(q).dx, 0) < 0 ? -1 : 1 }], ['camp', {}]],
    'spires-home': () => [['world', { path: 'spires', from: 1, to: 0 }]],
    'off-route': () => [['offroute', {}]],
    // The register (L2): he walks the few steps to the box (the first 55% of 1.3 s), stands at it while
    // its front comes down, then the close-up of the book.
    // One click on the box opens the book straight away, as the board opens its sheet (TJ, round 5 B2).
    register: () => [['register', {}]],
    // Closing the book (L6): back on the map where he stands at the junction (no walk since round 5 B2).
    'register-back': () => [['world', { path: 'register', from: 0, to: 0, secs: 0.05 }]]
  };
  for (const id of SPIRES) ROUTES['spire:' + id] = () => [['climb', { id }]];
  // One stretch of map walked for its own sake: back to the junction from part way along a trail.
  // `next` is where he sets off for once he gets there.
  let detour = { path: 'lake', from: 0, to: 0 }, next = null;
  // The way in (round 8, J13). He comes up the trail from the foot of the map to the junction: at a run as
  // the page opens, at a walk when he leaves the off-route page. The opening view, its sign and the page are
  // as they would be with him stood there. A route asked for before he is in waits for him (the map holds
  // it); anything that takes him somewhere other than out from the junction drops it. Never under reduced motion.
  let arrive = null;
  const IN = { path: 'south', from: 0, to: 1 }, WALK = 0.55;
  const comeIn = kind => { if (calm.matches || running || p !== 0 || !world.paths.south) return false; arrive = { leg: IN, q: 0, secs: world.dur(IN) / (kind === 'walk' ? WALK : 1) }; return true; };
  const fromFork = a => { const P = world.paths[a.path]; if (!P) return false; const b = P.at(a.from), j = world.paths.south.at(1); return Math.hypot(b.x - j.x, b.y - j.y) < 4; };
  ROUTES.back = () => [['world', { ...detour }]];
  // Click and tap to move (T3): a walk over the trail network to a point on a trail. The network is four
  // branches out from the Trailhead (the lake loop's way out and its way back, the peak's trail, the Spires'
  // trail), each sampled every 2 pixels. Two branches run together from the Trailhead until they part, so a
  // walk from one to another goes back to where they part and out along the other, by the shortest way.
  let walkLegs = [], walkMark = null, BR = null;
  ROUTES.walk = () => walkLegs.map(([path, from, to]) => ['world', { path, from, to }]);
  const branches = () => BR || (BR = /** @type {[string, number, number][]} */ ([['lake', 0, world.lakeIn], ['lake', 1, world.lakeOut], ['stack', 0, 1], ['spires', 0, 1]]).map(([path, a, b]) => {
    const P = world.paths[path], n = Math.max(2, Math.ceil(P.len * Math.abs(b - a) / 2)), pts = [];
    for (let k = 0; k <= n; k++) { const s = a + (b - a) * k / n, q = P.at(s); pts.push({ s, f: k / n, x: q.x, y: q.y }); }
    return { path, a, b, pts };
  }));
  const nearestOn = (B, x, y) => { let best = null, bd = 1e9; for (const q of B.pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } } return { q: best, d: bd }; };
  const fracOf = (B, s) => (s - B.a) / (B.b - B.a);
  // Where branches i and j part: the last point of i still within 3 pixels of j, and its match on j.
  const PART = new Map(), partOf = (i, j) => { const key = i * 4 + j; if (PART.has(key)) return PART.get(key);
    const A = branches()[i], B = branches()[j]; let last = A.pts[0]; for (const q of A.pts) { if (nearestOn(B, q.x, q.y).d > 3) break; last = q; }
    const r = [last.s, nearestOn(B, last.x, last.y).q.s]; PART.set(key, r); return r; };
  // The branch he is on and where, from the leg of the map he is walking or standing at the end of.
  function hereOnTrail() {
    const l = legAt(p); if (!l || l.s !== 'world') return null; const a = l.arg, u = lerp(a.from, a.to, local(l, p));
    if (a.path === 'register') return { i: 0, s: 0 };
    const i = a.path === 'lake' ? (u <= world.lakeIn + 1e-6 ? 0 : 1) : a.path === 'stack' ? 2 : a.path === 'spires' ? 3 : -1;
    return i < 0 ? null : { i, s: u };
  }
  function planWalk(from, to) {
    const Bs = branches(), I = Bs[from.i], J = Bs[to.i];
    if (from.i === to.i) return [[I.path, from.s, to.s]];
    const [dI, dJ] = partOf(from.i, to.i);
    if (fracOf(I, from.s) <= fracOf(I, dI)) { const q = I.path === J.path && I.a === J.a ? { s: from.s } : nearestOn(J, ...(p => [p.x, p.y])(world.paths[I.path].at(from.s))).q; return [[J.path, q.s, to.s]]; }
    if (fracOf(J, to.s) <= fracOf(J, dJ)) { const q = nearestOn(I, ...(p => [p.x, p.y])(world.paths[J.path].at(to.s))).q; return [[I.path, from.s, q.s]]; }
    return [[I.path, from.s, dI], [J.path, dJ, to.s]];
  }
  // A click at (sx, sy) in pixels of the view: within 24 CSS pixels of a trail (the same feel at every zoom)
  // he walks there; anywhere else it does nothing. Says whether he set off.
  async function walkTo(sx, sy) {
    if (drawn.s !== 'world' || tr) return false;
    const w = world.at(sx, sy), reach = 24 * (window.devicePixelRatio || 1) / scr.S;
    let best = null; branches().forEach((B, i) => { const n = nearestOn(B, w.x, w.y); if (n.d < reach && (!best || n.d < best.d)) best = { i, s: n.q.s, d: n.d, x: n.q.x, y: n.q.y }; });
    const here = hereOnTrail(); if (!best || !here) return false;
    walkLegs = planWalk(here, best).filter(([, a, b]) => Math.abs(a - b) > 1e-5); if (!walkLegs.length) return false;
    plan('walk'); p = 0; next = null; leave(); walkMark = { x: best.x, y: best.y }; running = true; emit({ type: 'walk' });
    return true;
  }

  let route = 'lake', /** @type {Leg[]} */ legs = [], stops = [], cues = [];
  // The forest's trails he has run this visit, in the order he first set foot on each (for the trail map, item I6).
  const ran = new Set();
  // pinned: the sign a drag back was stopped at, until the next press (record 0014). off: the arm he has just chosen,
  // for the frame that closes the window on him as he runs off that way.
  let /** @type {Leg | null} */ pinned = null, /** @type {{ side: string, from: Leg } | null} */ off = null;
  let p = 0, running = false, shown = null, mix = theme === 'dark' ? 1 : 0;
  // One world clock for day and dusk (T76), on the map and in every scene. A cycle is 390 s: 285 of day, a 20 s
  // sunset, 65 of dusk, a 20 s sunrise, so about three quarters of it is day (round 6, note 32). A visit starts
  // in the afternoon, FIRST seconds in (round 8, L1), so the first sunset comes about a minute and a half into
  // it, before most visitors have left; every later day is whole. AUTO follows it; DAY or DUSK
  // hold that light until switched back. The palettes blend through the sunset and the sunrise (the LUT in
  // core.js is rebuilt in 65 steps, so the blend costs nothing per pixel). time=<seconds into the cycle> in the
  // address sets the clock, for screenshots.
  const CYCLE = 390, FADE = 20, SUNSET = 285, DUSK_AT = SUNSET + FADE, SUNRISE = CYCLE - FADE, FIRST = 200;
  // A visitor who asked for reduced motion gets no day going by on its own (K1): AUTO holds Day until they
  // choose Dusk or Day themselves. Their visit starts at the beginning of day as before, since they will
  // not see the sunset come sooner, and the animals keep the morning's ways.
  const stillQ = typeof window !== 'undefined' && window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null, still = () => !!stillQ && stillQ.matches;
  const asked = typeof location !== 'undefined' && /[?&]time=([\d.]+)/.exec(location.search);
  /** @type {{ mode: ClockMode, t: number, speed: number }} */
  const clock = { mode: theme === 'dark' ? 'dusk' : 'auto', t: asked ? +asked[1] % CYCLE : still() ? 0 : FIRST, speed: 1 };
  const cycleMix = s => { s = ((s % CYCLE) + CYCLE) % CYCLE; const e = v => v * v * (3 - 2 * v); return s < SUNSET ? 0 : s < DUSK_AT ? e((s - SUNSET) / FADE) : s < SUNRISE ? 1 : 1 - e((s - SUNRISE) / FADE); };
  const autoMix = () => (still() ? 0 : cycleMix(clock.t));
  if (clock.mode === 'auto') mix = autoMix();   // the first frame already has the light of its time
  // The part of the day, for what the animals do by the hour (round 8, H1): dusk while the light is Dusk's,
  // and the day in thirds by the clock. Held at Day while the clock is in its dusk, it is evening.
  const hourNow = () => mix > 0.5 ? 'dusk' : clock.t >= SUNRISE || clock.t < SUNSET / 3 ? 'morning' : clock.t < 2 * SUNSET / 3 ? 'midday' : 'evening';
  let darkNow = mix > 0.5;
  let /** @type {Leg} */ drawn = null, tr = null, scrubbing = 0, stillAt = performance.now() / 1000;
  // Two stretches with no window between them: both the map's, or two trails painted on one strip of the forest.
  const joined = (a, b) => (a.s === 'world' && b.s === 'world') || (a.scene === b.scene && !!a.scene.joins && a.scene.joins(a.arg, b.arg));
  // The stretch on screen changes. A trail of the forest counts as run from the moment it does.
  const on = l => { drawn = l; if (l.trail) ran.add(l.trail); };
  // Held down, Space or the Start button doubles his pace for as long as it is held.
  const FAST = 2; let fast = false, pace = 1;
  const look = { x: 0, y: 0 }, FREE = { x0: -150, x1: 150, y0: -40, y1: 40, k: 1 };
  let panTo = null;   // where the debug panel has sent the view (round 6, note 26)
  // A moving thing the view was sent to (round 9, C5): the view keeps to it until it ends, then goes back to him.
  // key: its name; seen: it has been out since; from: the page's clock (ms) at which the follow begins, after a debug
  // button's own wait, so one of the same kind already ending on its own clock is not followed and left before the
  // button's starts; at: the game's time it began, for one that never comes out.
  let follow = null;
  let recentre = false, wasRunning = false;
  // Zoom, on the map only. The pixel size eases toward the one asked for, any size in between, about
  // the point under the pointer. It goes out until the map fills the window one way (the whole map shows
  // along that edge) and in to twice the size that suits the window. Left alone, it settles on a whole
  // pixel size so the pixels are crisp again (debug: snap).
  // zSet: the first change of size (from the page's own to the opening's) has happened. That one is not
  // anchored to the middle of the screen, so the opening view rests where the world frames it (E5h).
  let zT = 0, zC = 0, zAt = null, zLast = 0, zDir = 0, glide = null, zSet = false;
  // The hand-off (F6). Setting out from the Trailhead, the view takes 2 seconds to go from the opening frame to
  // following him and from the opening's size to the travelling size, while he is already running; coming home
  // it does the same backwards. lead: 0 at home, 1 away (eased). A zoom of the visitor's own stops the size's
  // part until the next hand-off (zUser).
  const HAND = 2; let homeAt = 0, leadT = 0, leadTo = 0, zUser = false, zFrom = 0, zTo = 0;
  const zOpen = () => scr.narrow ? scr.S0 : Math.min(scr.S0, 2 * (window.devicePixelRatio || 1));
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const zoomRange = () => { const dpr = window.devicePixelRatio || 1, fit = Math.max(innerWidth * dpr / world.WW, innerHeight * dpr / world.WH); return [Math.min(scr.S0, fit), scr.S0 * 2]; };
  function zoomTo(z, at) {
    if (drawn.s !== 'world' || tr) return false;
    zUser = true;
    const [lo, hi] = zoomRange(), was = zT || scr.S; zT = clamp(z, lo, hi); zAt = at || null; zLast = performance.now(); if (zT !== was) zDir = Math.sign(zT - was);
    return zT !== was;
  }
  // at: the point of the page, in CSS pixels, that should stay over the same spot of the map.
  // One step, from a key or a button: to the next whole size, or out to the whole map.
  function zoomBy(d, at) {
    const base = zT || scr.S, next = d > 0 ? Math.floor(base + 1e-3) + 1 : Math.ceil(base - 1e-3) - 1;
    const ok = zoomTo(next < zoomRange()[0] ? 0 : next, at); if (ok) emit({ type: 'sfx', name: 'step' }); return ok;
  }
  // A zoom step swaps to a new whole pixel size in one frame, which reads as a jump. So the picture glides
  // from the old view to the new one for a moment and only rests on whole pixels. Zooming in, the last
  // picture at the old size grows over the new one and then gives way to it. Zooming out, the new, wider
  // picture starts enlarged to where the old one was and settles.
  const GLIDE = 190;
  // Below the map's foot (F9). The view may go past it only by what the timeline bar (and on a phone the junction
  // sign) covers, so the foot can come up above them; what shows in the gaps round their planks is plain ink, the
  // frame's colour, never the copy of the map's lowest rows that used to be drawn there.
  function pastFoot() { const o = world.at(0, 0), y0 = Math.max(0, Math.ceil(world.WH - o.y)); if (y0 < scr.VH) scr.fb.fill(R.ink[0], y0 * scr.VW, scr.VH * scr.VW); }
  function startGlide(g) {
    const dpr = window.devicePixelRatio || 1, o1 = world.at(0, 0), S1 = scr.S, /** @type {KeyframeAnimationOptions} */ opts = { duration: GLIDE, easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'forwards' };
    if (g.shot) {
      const k = S1 / g.S, dx = (g.o.x - o1.x) * S1 / dpr, dy = (g.o.y - o1.y) * S1 / dpr;
      canvas.after(g.shot);
      glide = { el: g.shot, into: true, k, dx, dy, anim: g.shot.animate([{ transform: 'translate(0px, 0px) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], opts) };
    } else {
      const k = g.S / S1, dx = (o1.x - g.o.x) * g.S / dpr, dy = (o1.y - g.o.y) * g.S / dpr;
      canvas.style.transformOrigin = '0 0';
      glide = { el: null, into: false, k, dx, dy, anim: canvas.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: 'translate(0px, 0px) scale(1)' }], opts) };
    }
    glide.anim.onfinish = glide.anim.oncancel = endGlide;
  }
  function endGlide() { if (!glide) return; const g = glide; glide = null; try { g.anim.cancel(); } catch { /* already over */ } if (g.el) g.el.remove(); }
  // Where a point of the settled view is on the page right now, in CSS pixels, so the name tags can ride along.
  function glidePoint(x, y) {
    if (!glide) return [x, y];
    const tm = glide.anim.effect && glide.anim.effect.getComputedTiming(), e = tm && tm.progress != null ? tm.progress : 1, { k, dx, dy } = glide;
    if (glide.into) { const ke = 1 + (k - 1) * e; return [(x - dx) / k * ke + dx * e, (y - dy) / k * ke + dy * e]; }
    const ke = k + (1 - k) * e; return [x * ke + dx * (1 - e), y * ke + dy * (1 - e)];
  }
  let done = {};
  try { done = JSON.parse(localStorage.getItem('trailhead.done') || '{}') || {}; } catch { done = {}; }
  let found = {};
  try { found = JSON.parse(localStorage.getItem('trailhead.found') || '{}') || {}; } catch { found = {}; }
  const saveDone = () => { try { localStorage.setItem('trailhead.done', JSON.stringify(done)); } catch { /* private window */ } };
  // The trails walked this visit (round 8, L20), for the map on the register's back wall: each as points on the
  // map, and where the last one walked took him (its far end; the lake loop's is where it comes out by the
  // lake). Kept in memory only: a new visit starts with none, and nothing of it goes into the browser's storage.
  const walked = {};
  // A trail of the forest on the map (WAYS), as points about a pixel and a half apart from its start to its end.
  const lines = {};
  const lineOf = name => lines[name] || (lines[name] = (() => {
    const L = world.paths.lake, ends = { ...SIGN_AT, in: L.at(world.lakeIn), lake: L.at(world.lakeMid) }, out = [];
    const spots = WAYS[name].map(s => { const e = Array.isArray(s) ? s : ends[s]; return Array.isArray(e) ? e : [e.x, e.y]; }), spot = i => spots[clamp(i, 0, spots.length - 1)];
    for (let i = 0; i < spots.length - 1; i++) {
      const [a, b, c, d] = [spot(i - 1), spot(i), spot(i + 1), spot(i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5);
      for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); }
    }
    return [...out, spot(spots.length - 1)];
  })());
  const network = () => Object.keys(TRAILS).filter(name => WAYS[name]).map(name => ({ name, ran: ran.has(name), line: lineOf(name) }));
  const walk = k => { const P = world.paths[k], pts = []; for (let d = 0; d <= P.len; d += 2) { const a = P.at(d / P.len); pts.push([a.x, a.y]); } const f = P.at(k === 'lake' ? world.lakeOut : 1); walked[k] = pts; walked.at = [f.x, f.y]; };

  /** @returns {Leg[]} */
  const made = raw => raw.filter(([s]) => scenes[s]).map(([s, arg, more]) => ({ s, scene: scenes[s], arg, dur: scenes[s].dur(arg), t0: 0, t1: 1, ...more }));
  // Lays the legs along the bar, each as wide as its seconds. keep: a leg whose end, and everything before it, stay
  // where they are, so the legs after it share what is left of the bar (record 0014). A sign is a stop at the end of
  // its leg, and has no card.
  function lay(keep = null) {
    const i0 = keep ? legs.indexOf(keep) + 1 : 0, at = keep ? keep.t1 : 0, after = legs.slice(i0), secs = after.reduce((a, l) => a + l.dur, 0) || 1;
    let t = at;
    for (const l of after) { l.t0 = t; t += l.dur * (1 - at) / secs; l.t1 = t; }
    if (after.length) after[after.length - 1].t1 = 1;
    stops = []; cues = [];
    for (const l of legs) {
      for (const st of l.scene.stops(l.arg)) stops.push({ ...st, at: l.t0 + st.at * (l.t1 - l.t0), leg: l });
      if (l.ends) stops.push({ id: 'sign:' + l.ends.sign, at: l.t1, leg: l, sign: true });
      if (l.scene.cues) for (const c of l.scene.cues(l.arg)) cues.push({ name: c.name, at: l.t0 + c.at * (l.t1 - l.t0) });
    }
    if (shown) shown = stops.find(s => s.id === shown.id && s.leg === shown.leg) || shown;
  }
  function plan(name) { legs = made(ROUTES[name]()); pinned = null; lay(); route = name; }
  const legAt = q => legs.find(l => q <= l.t1 + 1e-9) || legs[legs.length - 1];
  const local = (l, q) => clamp((q - l.t0) / Math.max(1e-9, l.t1 - l.t0), 0, 1);
  // How far along the bar a second takes him on this leg. Even over a route with no choice in it.
  const rate = l => (l.t1 - l.t0) / Math.max(1e-9, l.dur);
  // The sign he has not chosen at yet: the route holds nothing of the forest past it. And that sign, when he stands at it.
  const openLeg = () => legs.find(l => l.ends && !l.took);
  const atSign = () => { const o = openLeg(); return o && Math.abs(p - o.t1) < 1e-7 ? o : null; };
  const lastTook = () => [...legs].reverse().find(l => l.took);
  // An arm is taken: its trail's legs go in after the sign's. And given up: they, and every trail chosen after, go again.
  const take = (l, side) => { l.took = side; legs.splice(legs.indexOf(l) + 1, 0, ...made(trailLegs(l.ends[side])).map(x => Object.assign(x, { chosen: true }))); };
  const giveUp = l => { const i = legs.indexOf(l); let j = i + 1; while (legs[j] && legs[j].chosen) j++; legs.splice(i + 1, j - i - 1); l.took = null; };
  // By name (record 0014): he is put u of the way along leg l. Past a sign with no choice yet, the arm that names the
  // lake is taken for him at each. No choice at or after l stands. A changed route is laid out afresh.
  function putOn(l, u) {
    const o = openLeg(), past = !!o && legs.indexOf(l) > legs.indexOf(o);
    if (past) for (let q; (q = openLeg());) take(q, q.ends.to);
    const first = legs.slice(legs.indexOf(l)).find(x => x.took); if (first) giveUp(first);
    if (past || first) { lay(); emit({ type: 'way' }); }
    pinned = null; p = l.t0 + u * (l.t1 - l.t0);
  }
  // The lake's route as it is by the arm that names the lake at every sign: what the junction's sign times, and where
  // the trail map puts the forest's card.
  const quickest = r => { const raw = ROUTES[r](); for (let i = 0; i < raw.length; i++) { const e = raw[i][2] && raw[i][2].ends; if (e) raw.splice(i + 1, 0, ...trailLegs(e[e.to])); } return raw; };
  // How long a trail takes, all its legs together, and how far that is: the Trail In, Happy Path and Edge Case
  // Rim together are as long as the map says the hidden stretch of the loop is, from where it enters the forest to the
  // lake's outlet. A leg over the map (the beach) is as long as it is there.
  const trailSecs = name => trailLegs(name).reduce((a, [s, arg]) => a + scenes[s].dur(arg), 0);
  const trailKm = name => trailLegs(name).reduce((a, [s, arg]) => a + (s === 'world' ? world.km(arg) : scenes[s].dur(arg) * world.forestKm / (trailSecs('in') + trailSecs('happy') + trailSecs('rim'))), 0);
  const lakeKm = name => trailKm(name) + (TRAILS[name].sign ? lakeKm(TRAILS[name][TRAILS[name].to]) : 0);
  await need(ROUTES.lake().map(l => l[0]));
  plan('lake');
  drawn = legs[0];
  if (arriving) comeIn('run');

  /** @param {GameEvent} e */
  function emit(e) { try { onEvent(e); } catch (err) { console.error(err); } }
  // Something threw. A scene that throws is left undrawn and the page is told, so it can take him to
  // the off-route page. If it was the map, the off-route page itself, or anything outside the scenes,
  // the world cannot be shown at all: the loop stops and the page falls back to plain text.
  function fail(leg, err) {
    console.error(err);
    const fatal = leg.s === 'world' || leg.s === 'offroute' || leg.s === 'renderer';
    broken = leg; running = false; tr = null; if (sabotage === leg.s) sabotage = null;
    if (fatal) alive = false;
    emit({ type: 'broken', scene: leg.s, fatal });
  }
  function showStop(s) { shown = s; emit({ type: 'stop', id: s.id }); }
  function leave() { if (shown) { shown = null; emit({ type: 'leave' }); } }
  function finish() {
    running = false;
    const first = !done[route];
    if (route === 'lake' || route === 'stack') done[route] = true;
    if (route.startsWith('spire:')) { done[route] = true; done.spires = true; }
    saveDone();
    if (first && done[route]) emit({ type: 'sfx', name: 'flag' });
    const then = next; next = null;
    emit({ type: 'end', route, next: then });
  }

  function step(dt) {
    if (!running || (tr && tr.phase === 'out' && !tr.to)) return;
    if (atSign()) { running = false; return; }
    wake();
    // A scene may keep him where he is while something plays out (he swims back before he runs on).
    if (!tr && drawn.scene.hold && drawn.scene.hold(env)) return;
    // A scene may have played on behind a card while it was read (the West Ridge's followers, H17):
    // the timeline catches up by that much as he sets off again.
    if (!tr && drawn.scene.skip) { const sk = drawn.scene.skip(); if (sk > 0) p = Math.min(drawn.t1 - 1e-6, p + sk * rate(drawn)); }
    const before = p, open = openLeg();
    pace += ((fast ? FAST : 1) - pace) * (1 - Math.exp(-dt * 9));
    // Nothing carries him past a sign he has not chosen at (record 0014).
    let next = Math.min(open ? open.t1 : 1, p + dt * pace * rate(legAt(p)));
    const hit = stops.find(s => s.at > before + 1e-6 && s.at <= next + 1e-6 && !(s.sign && s.leg.took));
    if (hit) next = hit.at;
    for (const c of cues) if (c.at > before + 1e-6 && c.at <= next + 1e-6) emit({ type: 'sfx', name: c.name });
    p = next;
    // At the end of a trail he has walked it, whether a stop waits there (base camp) or not (L20).
    if (p >= 1 && (route === 'lake' || route === 'stack' || route === 'spires' || route.startsWith('spire:'))) walk(route.startsWith('spire:') ? 'spires' : route);
    if (hit) { running = false; showStop(hit); return; }
    if (p >= 1) finish();
  }

  // The scenes' clock (E5f). It keeps time with the page at 1x; the debug panel can run it at 0 (paused)
  // to 8 times, so every timed thing (the weather, the sea's animals, the forest's) comes round faster.
  // He runs at the same speed, so a pause stops everything. The camera and the cuts between scenes keep
  // the page's own time. speed=<k> in the address sets it, for screenshots.
  const SPEEDS = [0, 0.5, 1, 2, 4, 8];
  let simT = performance.now() / 1000, speed = (() => { const k = typeof location !== 'undefined' ? +(/[?&]speed=([\d.]+)/.exec(location.search) || [])[1] : NaN; return SPEEDS.includes(k) ? k : 1; })();
  let last = performance.now(), alive = true, lastAct = simT, dragging = null;
  // Whether the view has come to rest (round 9, A2), for the browser suite, which waits for this rather than for
  // a fixed time a busy machine can miss: no hand-off, glide, pan or drag under way, him not moving, and the same view
  // (scene, size, where he stands in it and, on the map, where it is looked at) for a third of a second. It answers
  // after two more frames, so a move asked for just before is seen first.
  let restKey = '', restAt = 0;
  window.__atRest = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - restAt > 330))));
  // lastStir: when the visitor last stirred him, for how long he has been still (env.still). A press on the view over
  // something that answers a click (pressHit) does not stir him until its release shows it was not a click on it
  // (endLook). The jay that shares his snack flies off once he is stirred, and a frame drawn between press and release
  // took it away before the click could reach it (after round 8: no click held for a frame could find the jay).
  let lastStir = simT, pressHit = false;
  const acted = e => { lastAct = simT; if (!(e && e.type === 'pointerdown' && e.target === canvas && pressHit)) lastStir = simT; };
  addEventListener('pointerdown', acted); addEventListener('keydown', acted);
  const onResize = () => scr.resize();
  addEventListener('resize', onResize);
  // A thing to find, the first time it is found.
  const find = id => { if (found[id]) return; found[id] = 1; try { localStorage.setItem('trailhead.found', JSON.stringify(found)); } catch { /* private window */ } emit({ type: 'found', id }); };
  // A scene asks for an effect: k is how loud, and x, y the spot of the view it happened at, in the view's pixels (round
  // 10, G1). Left out, or not a number, it has no place and plays from the middle. The page is told the spot from the
  // view's middle, -1 to 1 each way (audio.js, sfx).
  /** @param {string} name @param {number} [k] @param {number} [x] @param {number} [y] */
  const heardAt = (name, k = 1, x, y = scr.VH / 2) => emit({ type: 'sfx', name, k, at: x == null || isNaN(x + y) ? null : [clamp(2 * x / scr.VW - 1, -1, 1), clamp(2 * y / scr.VH - 1, -1, 1)] });
  const env = { t: 0, tq: 0, dt: 0, mix: 0, moving: false, running: false, home: false, idle: 0, look, lookBox: FREE, done, walked, shown: null, bookLit: false, sfx: heardAt, emit, found: find };
  // His footsteps (round 10, G3). A scene that draws him on his feet says how many steps he has taken so far, and what he
  // stands on: a name of STEPS, or a function giving the colour of the ground so far across and down from his feet, which
  // says it best where the trail changes underfoot. Each new step then sounds as most of that ground does, and as dirt,
  // the plainest, where the scene gives nothing or the colours are none of these. It is heard only while he runs by
  // himself, never while the line is dragged. A run counts one step for a whole stride, three a second, though the picture
  // puts two feet down in it: six a second is a rattle. For the same reason no two are nearer than STEP_GAP ms, so at
  // twice the speed every other one sounds.
  const STEPS = { dirt: 'stepDirt', rock: 'stepRock', snow: 'stepSnow' }, STEP_GAP = 190; let stepN = 0, stepAt = 0;
  /** @param {number} n @param {string | ((dx: number, dy: number) => number)} [ground] */
  env.foot = (n, ground = 'dirt') => {
    n = Math.floor(n); if (n === stepN) return; stepN = n;
    const now = performance.now(); if (!(env.running || env.arrive) || now - stepAt < STEP_GAP) return; stepAt = now;
    // An outline, and the air over an edge, say nothing about the ground. Nor does white: it is the light on snow in one
    // place, the pale slab of the West Ridge's first pitch in another and a drift of flowers in a third.
    if (typeof ground === 'function') { const n = { rock: 0, snow: 0, dirt: 0 }; for (let dy = 0; dy < 3; dy++) for (let dx = -2; dx <= 2; dx++) { const ramp = RAMP_OF[ground(dx, dy)]; if (ramp && ramp !== 'ink' && ramp !== 'white') n[UNDER[ramp] || 'dirt']++; }
      ground = n.rock > n.snow + n.dirt ? 'rock' : n.snow > n.rock + n.dirt ? 'snow' : 'dirt'; }
    emit({ type: 'sfx', name: STEPS[ground] });
  };
  // The map's alpenglow, for the scenes that light their summits with it (round 8, L8).
  env.glow = () => world.glow(env); env.climb = () => world.climb(env); env.alpen = world.alpen;
  // For a scene that shows the map from afar: paints the map over the whole frame, its top left corner at this spot of the world.
  env.mapStill = (x, y) => world.still(scr, x, y, env);
  env.mapSize = [world.WW, world.WH];
  env.mapName = (x, y, reach) => world.nameAt(x, y, reach);

  // The forest's and the lake's pictures are made once their code has arrived while he stands still (wake,
  // above), one scene to a turn so a click in between is not kept waiting for both. Arriving while he runs,
  // each is made as he enters it, behind the closed window, as the other scenes are.
  const warm = names => { const s = scenes[names[0]]; if (s && s.warm) s.warm(); if (names.length > 1) setTimeout(warm, 0, names.slice(1)); };
  // The slow-phone switch (round 9, G9). cost: how long a drawn frame takes, in ms, smoothed over about a third of a
  // second. Over the frame's budget (16.7) for two seconds, LITE goes on, and the costliest layers are dropped; under
  // 11 for four seconds, it goes off again. A machine that keeps up never comes near the budget, so on it nothing
  // changes. With it on, the map zoomed out further than the travelling size is drawn every other frame, 30 a second;
  // a skipped frame is not timed. lite=1 or lite=0 in the address holds it on or off.
  const held = typeof location !== 'undefined' ? /[?&]lite=([01])/.exec(location.search) : null;
  if (held) { LITE.on = held[1] === '1'; LITE.held = true; }
  let cost = 0, overFor = 0, underFor = 0, skip = false, timedAt = null;
  function draw(now) {
    if (!alive) return;
    requestAnimationFrame(draw);
    if (LITE.on && drawn.s === 'world' && scr.S < scr.S0 - 0.01 && (skip = !skip)) return;
    const a = performance.now();
    try { frame(now); } catch (err) { fail({ s: 'renderer' }, err); }
    const ms = performance.now() - a, secs = timedAt == null ? 0 : Math.min(0.1, (now - timedAt) / 1000); timedAt = now;
    cost += (ms - cost) * 0.05;
    if (LITE.held) return;
    overFor = cost > 16.7 ? overFor + secs : 0; underFor = cost < 11 ? underFor + secs : 0;
    if (!LITE.on && overFor > 2) { LITE.on = true; underFor = 0; } else if (LITE.on && underFor > 4) { LITE.on = false; overFor = 0; }
  }
  function frame(now) {
    if (sabotage === 'renderer') throw new Error('Broken on purpose: the renderer');
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw); last = now;
    simT += Math.min(raw, 1) * speed;
    const t = simT, sdt = dt * speed;
    step(sdt);
    clock.t = (clock.t + sdt * clock.speed) % CYCLE;
    { const goal = clock.mode === 'auto' ? autoMix() : clock.mode === 'dusk' ? 1 : 0; mix += (goal - mix) * (1 - Math.exp(-dt * 3)); if (Math.abs(mix - goal) < 0.002) mix = goal; }
    // The page's own colours (its wood and paper) turn at the middle of the blend.
    if ((mix > 0.5) !== darkNow) { darkNow = mix > 0.5; emit({ type: 'theme', dark: darkNow }); }
    // A dragged view stays where it is left. Let go near the edge of what a scene lets you see and it
    // eases back inside; it returns to him only when he starts or stops moving.
    if (running !== wasRunning) { wasRunning = running; recentre = true; follow = null; }
    // The thing followed: the view goes where it is each frame. When it ends the view eases back to him; one that
    // has not come out 6 seconds after the tap is given up (the pod takes 3 to come onto the map), and the view
    // stays where it was sent.
    if (follow && (drawn.s !== 'world' || tr || dragging === 'look')) follow = null;
    if (follow && performance.now() >= follow.from) {
      if (follow.at == null) follow.at = t;
      const q = world.moving(follow.key, t);
      // Gone for 2 seconds, not for a frame: the pod's lead has no spot for a moment where no orca may be drawn.
      if (q) { follow.seen = true; follow.miss = null; const [x, y] = world.lookFor(q[0], q[1]); panTo = { x, y }; }
      else if (follow.seen) { if (follow.miss == null) follow.miss = t; else if (t - follow.miss > 2) { follow = null; panTo = null; recentre = true; } }
      else if (t - follow.at > 6) follow = null;
    }
    if (dragging !== 'look') {
      // Reduced motion (F7): every ease of the camera is a cut.
      const b = env.lookBox, k = calm.matches ? 1 : 1 - Math.exp(-dt * 7), r = calm.matches ? 0 : Math.exp(-dt * 4);
      if (panTo) { look.x += (panTo.x - look.x) * k; look.y += (panTo.y - look.y) * k; if (Math.abs(panTo.x - look.x) + Math.abs(panTo.y - look.y) < 1) panTo = null; }
      else if (recentre) { look.x *= r; look.y *= r; if (Math.abs(look.x) + Math.abs(look.y) < 0.5) { look.x = look.y = 0; recentre = false; } }
      else {
        const gx = clamp(look.x, b.x0, b.x1), gy = clamp(look.y, b.y0, b.y1); look.x += (gx - look.x) * k; look.y += (gy - look.y) * k;
        if (Math.abs(gx - look.x) < 0.05) look.x = gx; if (Math.abs(gy - look.y) < 0.05) look.y = gy;
      }
    }
    env.lookBox = FREE;
    if (scrubbing > 0) scrubbing -= dt;

    // The cut between scenes: a round window closes on him, the scene changes, it opens again.
    // While he runs, the window starts to close a moment before a stretch ends and is shut just as he
    // reaches the next one, so he never stands still at a scene change. `to` is the stretch it closes for.
    // Under reduced motion the window does not close: the scene simply changes (F7).
    if (running && !tr && scrubbing <= 0 && drawn === legAt(p) && !calm.matches) {
      const nx = legs[legs.indexOf(drawn) + 1], left = (drawn.t1 - p) / rate(drawn);
      if (legs.includes(drawn) && nx && nx !== broken && !nx.scene.later && !joined(drawn, nx) && left > 0.12 && left <= 0.3 && !stops.some(s => s.at > p && s.at <= drawn.t1 + 1e-6)) { tr = { phase: 'out', k: 0, to: nx, lead: left }; emit({ type: 'sfx', name: 'iris' }); }
    }
    // His next stretch has not arrived yet (A6): he waits at the edge of this one until it has.
    if (legAt(p).scene.later) { wake(); p = clamp(p, drawn.t0, drawn.t1 - 1e-6); }
    const want = legAt(p);
    if (want !== drawn && want !== broken && !tr) {
      if (joined(drawn, want)) on(want);
      // side: the arm he chose at a sign, so the scene he leaves can show him running off that way as the window closes.
      else { tr = { phase: 'out', k: 0, fast: scrubbing > 0 || !running, side: running && off && off.from === drawn ? off.side : null }; emit({ type: 'sfx', name: 'iris' }); }
    }
    if (tr) {
      tr.k += calm.matches ? 1 : dt / (tr.fast ? 0.14 : tr.lead || (tr.phase === 'out' ? 0.3 : 0.36));
      // He was stopped while the window was closing ahead of the change: it opens again from where it had got to.
      if (tr.to && !running && legAt(p) !== tr.to) tr = { phase: 'in', k: 1 - Math.min(1, tr.k), fast: false };
      if (tr.k >= 1) {
        if (tr.phase === 'out') {
          if (tr.to && legAt(p) !== tr.to) p = Math.min(1, tr.to.t0 + 1e-6);
          on(legAt(p));
          // Back on the map from the register's close-up (L6): the map's own pixel size first, so the view
          // is placed for the size it will be drawn at and opens exactly where he left it.
          if (drawn.s === 'world' && route === 'register-back' && zC && scr.S !== zC) scr.setScale(zC);
          // Out of the forest onto the beach after a jump into the forest from the Trailhead (round 10, I4): the hand-off
          // from the opening frame has not run, and it would have the window open halfway back to the Trailhead.
          if (drawn.s === 'world' && drawn.trail && leadT < 1) { leadT = leadTo = 1; zT = zC = scr.S0; }
          try { drawn.scene.enter(scr, drawn.arg, local(drawn, p)); } catch (err) { fail(drawn, err); return; }
          look.x = look.y = 0; tr = calm.matches ? null : { phase: 'in', k: 0, fast: tr.fast }; emit({ type: 'scene', name: drawn.s });
        }
        else tr = null;
      }
    }
    // Before the hand-off reads it: on the first frame it would otherwise still be env's starting false, and
    // the opening would set out and come home again a frame later, dropping a zoom asked for between (I7).
    env.home = !running && p === 0 && !shown && scrubbing <= 0 && legs[0].s === 'world' && legs[0].arg.from === 0;
    let gliding = null;
    if (drawn.s === 'world') {
      if (zC && zC === zT) zSet = true;
      // It opens at twice one-to-one (TJ, F5a: the one-to-one opening chosen at STOP 2a halved every movement
      // and turned the trees and destinations to noise), never larger than the travelling size; on a phone
      // held upright, at the size that suits it.
      const away = env.home || route.startsWith('register') ? 0 : 1;
      if (away !== leadTo) { leadTo = away; zUser = false; zFrom = zT || zOpen(); zTo = away ? scr.S0 : zOpen(); }
      leadT = calm.matches ? away : clamp(leadT + (away ? dt : -dt) / HAND, 0, 1);
      const easing = leadT > 0 && leadT < 1 && !zUser; env.lead = leadT * leadT * (3 - 2 * leadT);
      if (zT && !zUser && zSet) zT = away ? zFrom + (zTo - zFrom) * env.lead : zTo + (zFrom - zTo) * env.lead;
      const [lo, hi] = zoomRange(); zT = clamp(zT || zOpen(), lo, hi); if (!zC) zC = zT; // the first frame already has the opening's size, with nothing to settle (T1)
      if (DEBUG.snap && !easing && dragging !== 'pinch' && performance.now() - zLast > 260 && zT > 1) { const w = zDir > 0 ? Math.ceil(zT - 0.15) : Math.floor(zT + 0.15); if (w >= lo && w <= hi) zT = w; }
      zC = calm.matches ? zT : zC + (zT - zC) * (1 - Math.exp(-dt * 14)); if (Math.abs(zC - zT) < 0.003) zC = zT;
      if (zC !== scr.S) {
        const dpr = window.devicePixelRatio || 1, at = zAt || [innerWidth / 2, innerHeight / 2], w = world.at(at[0] * dpr / scr.S, at[1] * dpr / scr.S);
        scr.setScale(zC); if (!tr && zSet && zUser) env.anchor = { wx: w.x, wy: w.y, sx: at[0] * dpr / zC, sy: at[1] * dpr / zC };
      }
    } else {
      // A side scene may ask for smaller pixels for a while (the West Ridge, so TJ and the climber both fit on a
      // phone, round 9, F6). The size glides there and back as the map's zoom does. Every other scene, and one
      // coming off a zoomed map, snaps to its size at once, as it always has: what it makes ahead is made for it.
      const asks = drawn.scene.scale, want = (asks && drawn.scene.scale(scr)) || scr.S0;
      if (scr.S !== want) scr.setScale(!asks || calm.matches || scr.S > scr.S0 || Math.abs(want - scr.S) < 0.01 ? want : scr.S + (want - scr.S) * (1 - Math.exp(-dt * 4)));
    }
    // Where the mouse rests, in the view's pixels at the size this frame is drawn at: a zoom or the hand-off
    // changes that size under a mouse that has not moved, and the outline and the destination's lift ask
    // every frame what is under it.
    if (ptrCss) { const k = (window.devicePixelRatio || 1) / scr.S; ptrV[0] = ptrCss[0] * k; ptrV[1] = ptrCss[1] * k; env.ptr = ptrV; } else env.ptr = null;
    // The panels, likewise, as soon as the size changes, not at the page's next report of them.
    if (coverS && (coverS !== scr.S || coverW !== scr.VW || coverH !== scr.VH)) coverView();
    const q = drawn === legAt(p) ? local(drawn, p) : (p > drawn.t1 ? 1 : 0);
    // wt: the water's time (round 9, F3). Under reduced motion the lakes, rivers, falls and sea step four times a
    // second instead of flowing; what lives on them keeps env.t.
    env.t = t; env.wt = calm.matches ? Math.floor(t * 4) / 4 : t; env.tq = Math.floor(t * 10) / 10; env.dt = sdt; env.mix = mix; env.hour = hourNow(); if (drawn.s !== 'world') world.tick(t); env.sky = DEBUG.clouds ? world.sky(t) : null; if (env.sky && window.__sky) Object.assign(env.sky, window.__sky);
    // What the weather helpers drew counts from nothing in every frame (weather.js sets it up, for the browser suite).
    { const wx = window.__weather; if (wx) wx.rain = wx.fog = wx.snow = wx.banner = wx.shade = wx.wet = wx.crown = wx.dust = wx.beam = 0; }
    // The squall's wind, as loud as the scene on screen says it blows there (camp and the climbs do, round 10, G5).
    // And the fall's roar, as near as he is to it on the forest's trails (round 10, I9).
    env.squallWind = env.roar = 0;
    env.walkMark = route === 'walk' && p < 1 ? walkMark : null;
    env.running = running; env.moving = running || scrubbing > 0; env.shown = shown ? shown.id : null;
    // He has chosen an arm and the window is closing on him: which arm, and how far shut it is.
    env.leave = tr && tr.phase === 'out' && tr.side ? { side: tr.side, k: Math.min(1, tr.k) } : null;
    if (arrive) {
      if (p !== 0 || shown || scrubbing > 0 || legs[0].s !== 'world' || !fromFork(legs[0].arg)) arrive = null;
      else if (drawn.s === 'world') { arrive.q += sdt / arrive.secs; if (arrive.q >= 1) arrive = null; }
    }
    env.arrive = drawn.s === 'world' ? arrive : null;
    // Seconds since the clock's sunrise began (before it, below zero), for what comes with the dawn; null when
    // the clock is not bringing one (Day or Dusk held, or reduced motion).
    env.dawn = clock.mode === 'auto' && !still() ? clock.t - SUNRISE : null;
    // Idle counts from his arrival home too, so the look round waits until the hand-off home has settled.
    if (!env.home || arrive) homeAt = t;
    env.idle = env.home && dragging == null ? t - Math.max(lastAct, homeAt) : 0; env.calm = calm.matches;
    if (env.moving || tr) stillAt = t;
    env.still = t - Math.max(stillAt, lastStir);
    // A scene that threw stays as it was last shown until the page has taken him somewhere else.
    if (drawn === broken) return;
    try {
      if (sabotage === drawn.s) throw new Error('Broken on purpose: ' + drawn.s);
      drawn.scene.draw(scr, env, drawn.arg, q);
      if (drawn.s === 'world') pastFoot();
    } catch (err) { fail(drawn, err); return; }
    if (env.ptr && !dragging && !tr && !tipQuiet) hoverAt(env.ptr[0], env.ptr[1]);
    // The debug panel's tap targets: every other pixel that answers a tap or a hover, in any scene, goes pink.
    if (DEBUG.taps && !tr && drawn.scene.pick) { const { VW, VH, fb } = scr; for (let y = 0; y < VH; y++) for (let x = y & 1; x < VW; x += 2) if (drawn.scene.pick(x, y)) fb[y * VW + x] = R.pink[1]; }
    scr.night(t, mix);
    if (tr) {
      const f = drawn.scene.focus(), e = tr.k * tr.k * (3 - 2 * tr.k), full = Math.hypot(Math.max(f.x, scr.VW - f.x), Math.max(f.y, scr.VH - f.y)) + 6;
      scr.iris(f.x, f.y, tr.phase === 'out' ? full * (1 - e) - 4 : full * e);
    }
    scr.present(env.wt, mix);   // the glint colours cycle on the water's time (round 9, F3)
    if (gliding && !calm.matches) startGlide(gliding);
    const f = drawn.scene.focus(), o = drawn.s === 'world' ? world.at(0, 0) : null;
    const key = [drawn.s, scr.S, scr.VW, scr.VH, Math.round(f.x), Math.round(f.y), o ? o.x : '', o ? o.y : '', o ? world.camKey() : '', look.x.toFixed(2), look.y.toFixed(2)].join();
    if (key !== restKey || tr || glide || panTo || dragging || env.moving) { restKey = key; restAt = now; }
    // trail and face: the trail of the forest he is on, and which way he heads there (-1 west, 1 east), for the tests.
    window.__info = { p, route, running, trail: drawn.trail || null, face: f.face || 0, baked: BAKE.used, bakeNote: BAKE.note, scene: drawn.s, VW: scr.VW, VH: scr.VH, S: scr.S, small: scr.small, fx: f.x, fy: f.y, o, pose: drawn.s === 'world' ? world.pose() : null, lite: LITE.on, cost: Math.round(cost * 10) / 10 };
  }
  drawn.scene.enter(scr, drawn.arg, 0);
  requestAnimationFrame(draw);
  // For the soak (tools/pixel/lib/soak.mjs): where the animals of the scene on screen are, in one shape for every
  // scene (round 8, K3), and nothing for a scene that has none.
  window.__animals = () => (drawn.scene.animals ? drawn.scene.animals() : []);

  // Drag to look around. The view pushes back as it nears a scene's limit. A press that does not move is a click on
  // whatever is under it.
  let lastPt = null, moved = 0, hover = null;
  // What is under the mouse, told to the page when the thing or the spot of its name changes. The frame asks it
  // again every frame, as the outline does, so the tag stays on its thing after a zoom and while the view follows
  // him (round 9, B2). After a click that sends the thing off, it stays quiet until the mouse moves.
  let tipAt = '', tipQuiet = false;
  function hoverAt(x, y) {
    const h = drawn.scene.pick ? drawn.scene.pick(x, y) : null, k = scr.S / (window.devicePixelRatio || 1), tipped = h && !h.named;
    if ((h && h.label) !== (hover && hover.label)) canvas.style.cursor = h ? 'pointer' : '';
    hover = h;
    const at = tipped ? h.label + '@' + Math.round(h.x * k) + ',' + Math.round(h.y * k) : '';
    if (at !== tipAt) { tipAt = at; emit({ type: 'hover', label: tipped ? h.label : null, x: tipped ? h.x * k : 0, y: tipped ? h.y * k : 0 }); }
  }
  // The mouse's spot in CSS pixels, which a zoom does not change (null when it is off the world or not a mouse);
  // each frame turns it into env.ptr.
  let ptrCss = null; const ptrV = [0, 0];
  // The page's panels in CSS pixels from the canvas's corner (cover() below), and the view they were last turned
  // into COVER for. A view pixel is S / dpr CSS pixels; the canvas is kept as large as the widest view so far, so
  // its own size does not say how large one is.
  let coverCss = [], coverAll = false, coverS = 0, coverW = 0, coverH = 0;
  const coverView = () => { const k = (window.devicePixelRatio || 1) / scr.S; coverS = scr.S; coverW = scr.VW; coverH = scr.VH; COVER.length = 0;
    if (coverAll) COVER.push([0, 0, scr.VW, scr.VH]); else for (const r of coverCss) COVER.push([Math.floor(r[0] * k), Math.floor(r[1] * k), Math.ceil(r[2] * k), Math.ceil(r[3] * k)]); };
  const toView = e => { const k = (window.devicePixelRatio || 1) / scr.S; return [e.clientX * k, e.clientY * k]; };
  // What is under a point. A fingertip is blunt, so a touch that misses also tries the ground close around it.
  const probe = (x, y, blunt) => { if (!drawn.scene.pick) return null; let h = drawn.scene.pick(x, y); if (!h && blunt) for (const r of [5, 9]) for (let a = 0; a < 8 && !h; a++) h = drawn.scene.pick(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4)); return h; };
  // Two fingers pinch to zoom, smoothly, about the point between them.
  const touches = new Map(); let pinch0 = 0, pinchZ = 0;
  /** @returns {[number, number[]]} */
  const spread = () => { const [a, b] = [...touches.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; };
  canvas.addEventListener('wheel', e => { if (drawn.s !== 'world') return; e.preventDefault(); acted(); const dy = clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -240, 240); zoomTo((zT || scr.S) * Math.exp(-dy * 0.0016), [e.clientX, e.clientY]); }, { passive: false });
  // A press held still on one of camp's summits (round 10, D5) traces its climb on the wall, and is then no click.
  // tracing: the summit held now, on the wall or by its name, or null.
  let holdT = 0, heldOn = false, /** @type {string | null} */ tracing = null;
  canvas.addEventListener('pointerdown', e => {
    clearTimeout(holdT); heldOn = false;
    if (touches.size || !drawn.scene.trace) return;
    const act = (probe(...toView(e), e.pointerType !== 'mouse') || {}).act || '';
    if (act.startsWith('spire:')) holdT = setTimeout(() => { if (dragging === 'look' && moved < 5) heldOn = api.trace(act.slice(6)); }, HOLD);
  });
  // A long touch would otherwise bring up the phone's own menu over the line.
  canvas.addEventListener('contextmenu', e => { if (heldOn) e.preventDefault(); });
  canvas.addEventListener('pointerdown', e => { touches.set(e.pointerId, [e.clientX, e.clientY]); pressHit = touches.size === 1 && !!(probe(...toView(e), e.pointerType !== 'mouse') || {}).act; if (touches.size > 1) { if (touches.size === 2) { dragging = 'pinch'; pinch0 = spread()[0]; pinchZ = zT || scr.S; lastPt = null; } try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer knows */ } return; } dragging = 'look'; recentre = false; moved = 0; lastPt = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer knows */ } });
  canvas.addEventListener('pointermove', e => {
    // Where a mouse rests, for things that notice being looked at; the frame turns it into the picture's pixels.
    if (e.pointerType === 'mouse') ptrCss = [e.clientX, e.clientY];
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    // Off the map a pinch goes to the scene, if it has a closer look of its own (the binoculars; round 10, H13),
    // once the fingers are a quarter further apart or nearer than they came down.
    if (dragging === 'pinch' || dragging === 'held') { if (dragging === 'pinch' && touches.size === 2) { const [d, mid] = spread(); if (pinch0 > 0) { zoomTo(pinchZ * d / pinch0, mid); if (drawn.scene.closer && Math.abs(Math.log(d / pinch0)) > 0.22) drawn.scene.closer(d > pinch0 ? 1 : -1, env); } } return; }
    if (dragging === 'look' && lastPt) {
      // A look box may say how close its view is drawn (k, the binoculars'): a drag then moves it that much less.
      const b = env.lookBox, k = (window.devicePixelRatio || 1) / scr.S / (b.k || 1);
      moved += Math.abs(e.clientX - lastPt[0]) + Math.abs(e.clientY - lastPt[1]);
      const push = (v, d, lo, hi) => { const over = d < 0 ? lo - v : v - hi; return v + d * (over > 0 ? Math.max(0, 1 - over / 26) : 1); };
      look.x = push(look.x, -(e.clientX - lastPt[0]) * k, b.x0, b.x1); look.y = push(look.y, -(e.clientY - lastPt[1]) * k, b.y0, b.y1);
      lastPt = [e.clientX, e.clientY];
      return;
    }
    tipQuiet = false; hoverAt(...toView(e));
  });
  const endLook = e => {
    touches.delete(e.pointerId);
    clearTimeout(holdT); if (heldOn) api.trace(null);
    // A press on something that answers stirs him once it turns out not to be a click on it.
    if (pressHit && !(dragging === 'look' && moved < 5 && e.type === 'pointerup')) lastStir = simT;
    pressHit = false;
    // After a pinch the finger still down neither drags nor clicks.
    if (dragging === 'pinch' || dragging === 'held') { dragging = touches.size ? 'held' : null; lastPt = null; return; }
    if (dragging === 'look' && moved < 5 && e.type === 'pointerup' && !heldOn) {
      const [x, y] = toView(e), h = probe(x, y, e.pointerType !== 'mouse');
      if (!h || !h.act) lastStir = simT;
      if (!h) walkTo(x, y);
      if (h) { const k = scr.S / (window.devicePixelRatio || 1); if (h.label && !h.named) emit({ type: 'hover', label: h.label, x: h.x * k, y: h.y * k, tap: true }); if (h.act) { if (!drawn.scene.act || !drawn.scene.act(h.act, env, x, y)) emit({ type: 'act', id: h.act }); else { hover = null; tipAt = ''; tipQuiet = true; emit({ type: 'hover', label: null, x: 0, y: 0 }); } } }
    }
    if (dragging === 'look') dragging = null; lastPt = null;
  };
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);
  // The pointer has left the world (onto a sign or a name tag, or off the page): drop the hover label.
  canvas.addEventListener('pointerleave', () => { ptrCss = env.ptr = null; tipAt = ''; if (hover) { hover = null; canvas.style.cursor = ''; emit({ type: 'hover', label: null, x: 0, y: 0 }); } });

  // The stop a point of the bar is at. A sign he has chosen at is no stop, and one he has not is only come to from before it.
  const stopNear = q => stops.find(s => Math.abs(s.at - q) < 0.006 && !(s.sign && s.leg.took));
  // He has been put somewhere: he stands there, on a sign if he is within a step of it, and its stop is shown.
  function land() {
    running = false; scrubbing = 0.16;
    const s = stopNear(p); if (s && s.sign) p = s.at;
    if (s) { if (shown !== s) { shown = null; showStop(s); } } else leave();
  }
  /** @type {Api} */
  const api = {
    // For screenshots: put the dragged view somewhere, in scene pixels from where the camera rests.
    look(x, y) { look.x = x; look.y = y; recentre = false; },
    stops: () => stops.map(s => ({ id: s.id, at: s.at })),
    route: () => route,
    // For the debug panel: makes the scene he is in throw on its next frame.
    breakScene() { sabotage = drawn.s; },
    // For the debug panel (E5f): the scenes' clock, its speed, and starting a timed event now in the
    // scene he is in (false if that scene has no such event).
    now: () => simT, saw: () => SAW, speeds: SPEEDS, speed: () => speed, setSpeed(k) { if (SPEEDS.includes(k)) speed = k; },
    // The weather is the world's, so its buttons work from a side scene too (the marine layer since round 6,
    // note 13; the rest since round 8, E1, now that every scene shows the weather): each is started on the
    // map's clocks, over the country the scene is in.
    can: name => !tr && (!drawn.scene.can || drawn.scene.can(name)),
    trigger(name) { const s = drawn.scene, at = COUNTRY[drawn.s]; if (tr) return false; if (s.trigger && s.trigger(name, simT, at)) return true; return WEATHER.includes(name) && s !== world && world.trigger(name, simT, at); },
    // The view eases to where a map event happens, so its start button shows it (note 26). Answers how many
    // milliseconds to wait before starting it: none when it has no place or the map is not on screen.
    showEvent(name) {
      const s = drawn && drawn.scene; if (!s || drawn.s !== 'world' || !s.where) return 0;
      const p = s.where(name); if (!p) return 0;
      const [x, y] = s.lookFor(p[0], p[1]); running = false; recentre = false; panTo = { x, y };
      const wait = calm.matches ? 0 : 900;
      follow = s.moving ? { key: name, seen: false, from: performance.now() + wait, at: null } : null;
      return wait;
    },
    // The view eases to where the first of these things lives or happens (round 8, H9: a tap on a line of the
    // kiosk's board), and nothing is started. It needs the map on screen and says whether it had it; hasPlace
    // says whether the map knows a place for any of them, whatever scene is up.
    showPlace(keys) {
      const s = drawn && drawn.scene; if (!s || drawn.s !== 'world' || tr || !s.whereIs) return false;
      const p = keys.map(k => s.whereIs(k)).find(Boolean); if (!p) return false;
      const [x, y] = s.lookFor(p[0], p[1]); running = false; recentre = false; panTo = { x, y };
      // An animal the view is sent to gets a ring that closes on it as the view arrives (round 8, L19).
      const key = keys.find(k => s.whereIs(k));
      if (s.ringOn) s.ringOn(key);
      follow = s.moving ? { key, seen: false, from: 0, at: null } : null;
      return true;
    },
    hasPlace: keys => keys.some(k => world.whereIs(k)),
    // The page says which parts of the window its panels cover (round 8, H10), as rectangles in the window's
    // own pixels. They are kept in CSS pixels and turned into the view's (coverView), where the game asks whether
    // a thing is clear of them, again whenever the pixel size changes (K6). all: a sheet or the plain page is up,
    // and nothing behind it counts. coveredAt answers for a spot of the window.
    cover(rects, all) { const b = canvas.getBoundingClientRect(); coverAll = !!all; coverCss = rects.map(r => [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top]); coverView(); },
    coveredAt(x, y) { const b = canvas.getBoundingClientRect(), k = (window.devicePixelRatio || 1) / scr.S; return covered((x - b.left) * k, (y - b.top) * k); },
    // For the debug menu (C4): the scene on screen, the map animals and their homes, placing one, and a jump to
    // the start of any scene (the first route that has it, a little way in).
    scene: () => drawn ? drawn.s : null,
    spawnList: () => world.spawnList(),
    spawn: (kind, i) => world.spawn(kind, i),
    // The view eases to the home an animal was put on (TJ, round 8), as it does to an event.
    showSpawn(kind, i) { const p = world.homeAt(kind, i); if (!p || !drawn || drawn.s !== 'world' || tr) return; const [x, y] = world.lookFor(p[0], p[1]); running = false; recentre = false; panTo = { x, y }; },
    // The debug panel's list of acts (round 8, H13): one line for each kind of animal that reads differently
    // (a name and the five things it does), the first such animal standing for all of them. showActor eases
    // the view to it as showEvent does to an event, and doAct starts one of its things now.
    actList() { const seen = new Set(); return world.actors().filter(a => { const k = a.name + '|' + a.does.join(); if (seen.has(k)) return false; seen.add(k); return true; }).map(({ i, name, does }) => ({ i, name, does })); },
    showActor(i) { const a = world.actors().find(q => q.i === i); if (!a || !drawn || drawn.s !== 'world' || tr) return 0; const [x, y] = world.lookFor(a.x, a.y); running = false; recentre = false; panTo = { x, y }; return calm.matches ? 0 : 900; },
    doAct: (i, name) => !!drawn && drawn.s === 'world' && !tr && world.doAct(i, name, simT),
    skyNow: () => world.skyNow(simT),
    // How hard it is raining in the sky the scenes are shown, 0 to 1 (round 8, H15: the lakeside's rain is heard).
    rainNow: () => env.sky ? env.sky.rain || 0 : 0,
    showerNow: () => world.shower(),
    windNow: () => env.squallWind || 0,
    roarNow: () => env.roar || 0,
    async jumpTo(name) {
      const r = Object.keys(ROUTES).find(k => !/back|home/.test(k) && ROUTES[k]().some(([n]) => n === name)); if (!r) return false;
      await api.setRoute(r); const w = wake(); if (w) await w; if (route !== r) return false;
      const l = legs.find(g => g.s === name); if (l) { putOn(l, 0.03); land(); } return true;
    },
    // The forest's signs and trails (record 0014). sign: the one he stands at, its number, and for each arm its
    // trail, how far that goes (to Reflection Lake, on the arm that names it) and whether it is that arm; null
    // anywhere else. choose: takes an arm, and says whether it did. trail: the trail he is on. taken: the trails
    // run this visit.
    sign() {
      const l = atSign(); if (!l) return null;
      const e = l.ends, arm = side => ({ trail: trailName(e[side]), km: Math.round((side === e.to ? lakeKm : trailKm)(e[side]) * 10) / 10, lake: side === e.to });
      return { n: e.sign, left: arm('left'), right: arm('right') };
    },
    choose(side) {
      const l = atSign(); if (!l || (side !== 'left' && side !== 'right')) return false;
      take(l, side); lay(l); pinned = null; off = { side, from: l };
      leave(); running = true; emit({ type: 'way' }); emit({ type: 'sfx', name: 'select' });
      return true;
    },
    // stretch: where the trail he is on lies along the bar, all its legs together, from the sign before it to the one
    // that ends it; null off the forest's trails. network: every trail as the trail map draws it (WAYS), and whether he
    // has run it this visit.
    stretch() {
      const name = drawn && drawn.trail, i = legs.indexOf(drawn); if (!name || i < 0) return null;
      let a = i, b = i; while (a && legs[a - 1].trail === name && !legs[a - 1].ends) a--; while (!legs[b].ends && legs[b + 1] && legs[b + 1].trail === name) b++;
      return { trail: name, from: legs[a].t0, to: legs[b].t1 };
    },
    network,
    trail: () => (drawn && drawn.trail) || null,
    taken: () => [...ran],
    // For the tools and the tests: puts him u of the way along a trail (its first leg; name is a key of TRAILS), by the fewest signs from the Trail In.
    async toTrail(name, u = 0) {
      if (!TRAILS[name]) return false;
      await api.setRoute('lake'); await need(['forest', 'lakeside'], true); if (route !== 'lake') return false;
      let ways = [['in']], way = null;
      while (!way && ways.length && ways[0].length < 9) { const more = []; for (const w of ways) { const T = TRAILS[w[w.length - 1]]; if (w[w.length - 1] === name) way = way || w; else if (T.sign) more.push([...w, T.left], [...w, T.right]); } ways = more; }
      if (!way) return false;
      for (const next of way.slice(1)) { const o = openLeg(); take(o, o.ends.left === next ? 'left' : 'right'); }
      lay(); emit({ type: 'way' });
      const l = legs.find(x => x.way === name); p = l.t0 + clamp(u, 0, 1) * (l.t1 - l.t0); land(); return true;
    },
    // To a point of the route by name, for p= in the address: the route is the one the lake's arms give.
    jump(f) {
      const w = wake(); if (w) { const r = route; return w.then(() => { if (route === r) api.jump(f); }); }
      for (let q; (q = openLeg());) take(q, q.ends.to);
      lay(); const l = legAt(clamp(f, 0, 1)); putOn(l, local(l, f)); emit({ type: 'way' }); land();
    },
    async setRoute(r) {
      if (!ROUTES[r]) return;
      await need(ROUTES[r]().map(l => l[0]));
      plan(r); p = 0; running = false; next = null; leave();
    },
    // Sends him to a place on the map from wherever he is on it. Out along a trail he turns round and
    // comes back through the junction; already heading back he carries on and sets off again from there.
    // Says what it did: 'start' (he is at the junction, the page starts the route), 'turn', 'on' or 'home'.
    async go(dest) {
      if (drawn.s !== 'world' || tr || !ROUTES[dest] && dest !== 'trailhead') return null;
      const l = legAt(p), a = l.arg, u = lerp(a.from, a.to, local(l, p));
      // On the beach the forest lies between him and every other place, and its trails are not on the map. So he is put
      // at the Trailhead and sets off from there, and for the lake, whose route he is on, he runs on.
      if (a.path === 'beach') {
        if (dest === route) { next = null; leave(); running = true; return 'on'; }
        await api.setRoute('lake'); emit({ type: 'way' }); return dest === 'trailhead' ? 'home' : 'start';
      }
      // Stood or walking where a click sent him, on the trail the route sets off along and short of where it
      // leaves the map: the route picks up from where he stands (round 6, G2: he used to walk back to the
      // Trailhead first and set off again).
      const first = route === 'walk' && dest !== 'trailhead' ? ROUTES[dest]()[0] : null, fa = first && first[0] === 'world' ? first[1] : null;
      if (fa && fa.path === a.path && fa.from === 0 && u <= fa.to) {
        await need(ROUTES[dest]().map(x => x[0])); leave(); plan(dest);
        const f = legs[0]; p = f.t0 + clamp(u / fa.to, 0, 1) * (f.t1 - f.t0); next = null; running = true; return 'turn';
      }
      // Anywhere else a click sent him: back to the Trailhead the way he is (on the lake loop's way back,
      // round its end), then off on the route.
      if (route === 'walk') { if (dest !== 'trailhead') await need(ROUTES[dest]().map(x => x[0])); leave(); detour = { path: a.path, from: u, to: a.path === 'lake' && u > world.lakeIn ? 1 : 0 }; plan('back'); p = 0; next = dest === 'trailhead' ? null : dest; running = true; return 'turn'; }
      if (l === legs[0] && a.from === 0 && p === 0) { if (dest === 'trailhead') { recentre = true; return 'home'; } return 'start'; }
      const inbound = a.to === 0 || (a.path === 'lake' && a.to === 1), mine = a.path === dest;
      if (dest !== 'trailhead') await need(ROUTES[dest]().map(x => x[0]));
      leave();
      if (mine && !inbound) { next = null; running = true; return 'on'; }
      if (mine && a.to === 0) {
        // Heading home on the trail he now wants: he turns round where he stands.
        plan(dest); const f = legs[0]; p = f.t0 + clamp((u - f.arg.from) / (f.arg.to - f.arg.from), 0, 1) * (f.t1 - f.t0); next = null; running = true; return 'turn';
      }
      if (inbound) { next = dest === 'trailhead' ? null : dest; running = true; return 'on'; }
      detour = { path: a.path, from: u, to: 0 }; plan('back'); p = 0; next = dest === 'trailhead' ? null : dest; running = true; return 'turn';
    },
    theme: () => darkNow ? 'dark' : 'light',
    setTheme(th) { clock.mode = th === 'dark' ? 'dusk' : th === 'light' ? 'day' : 'auto'; },
    // The world clock (T76): its mode ('auto', 'day', 'dusk'), where it is in the cycle and how fast it runs.
    clock: () => ({ mode: clock.mode, t: clock.t, speed: clock.speed, mix, cycle: CYCLE, sunset: SUNSET, sunrise: SUNRISE, hour: hourNow() }),
    setClock({ mode, t, speed } = {}) { if (mode) clock.mode = mode; if (t != null) clock.t = ((t % CYCLE) + CYCLE) % CYCLE; if (speed) clock.speed = speed; },
    // A scene holding him for something of its own (the binoculars) is told he is setting off, so it lets go.
    // At a sign it does nothing: only a choice moves him on (record 0014).
    start() { if ((route === 'walk' && p >= 1) || atSign()) return; if (p >= 1) p = 0; leave(); if (!tr && drawn.scene.go) drawn.scene.go(env); running = true; },
    walkTo,
    arrive: comeIn,
    stop() { running = false; pace = 1; },
    boost(on) { fast = !!on; },
    toggle() { if (running) running = false; else api.start(); },
    running: () => running,
    // The idle tour is running (for test scripts).
    touring: () => drawn.s === 'world' && !!env.touring,
    // The destination the look round rests on now (round 8, L22), for the junction sign, or null.
    resting: () => drawn.s === 'world' && env.touring ? world.resting() : null,
    // Where he stands on the page, in CSS pixels (for test scripts).
    me: () => { const f = drawn.scene.focus(), k = scr.S / (window.devicePixelRatio || 1); return [f.x * k, f.y * k]; },
    // For test scripts (K1): where a point of a trail on the map is on the page, in CSS pixels, and the
    // fractions where the lake loop leaves for the forest and comes back, and where the Spires' trail hands over.
    trailAt: (path, s) => { const q = world.paths[path].at(s), o = world.at(0, 0), k = scr.S / (window.devicePixelRatio || 1); return [(q.x - o.x) * k, (q.y - o.y) * k]; },
    trailMarks: () => ({ lakeIn: world.lakeIn, lakeOut: world.lakeOut, spiresIn: world.spiresIn }),
    // Which branch of the trails he is on (0 the lake's way out, 1 its way back, 2 the peak's, 3 the Spires') and how far along it (for test scripts).
    onTrail: () => hereOnTrail(),
    progress: () => p,
    // more: the same press, drag or swipe as the scrub before it.
    scrub(f, more = false) {
      if (!more) pinned = null;
      // Forward it stops at a sign he has not chosen at (record 0014).
      const o = openLeg(); f = clamp(f, 0, o ? o.t1 : 1);
      // Into a scene that has not arrived: it is fetched first, and the scrub lands when it has.
      const w = legAt(f).scene.later && wake();
      if (w) { const r = route; return w.then(() => { if (route === r) api.scrub(f, more); }); }
      // Back it stops at the last sign he chose at, whose choice is undone, and stays there until the next press.
      const last = pinned || lastTook();
      if (last && f < last.t1) { f = last.t1; if (!pinned) { giveUp(last); lay(last); pinned = last; emit({ type: 'way' }); } }
      p = f; land();
    },
    // A scene that has something open of its own (the binoculars) takes the keys first, down and up.
    grab(code, down) { return !tr && !!drawn.scene.key && !!drawn.scene.key(code, down, env); },
    // held: a repeat of a key held down, which neither chooses at a sign nor undoes a choice, so a key held a moment
    // too long cannot take an arm and give it up again.
    key(code, held = false) {
      if (code === 'Space') { api.toggle(); return true; }
      if (code === 'Equal' || code === 'NumpadAdd' || code === 'Minus' || code === 'NumpadSubtract') { zoomBy(code === 'Equal' || code === 'NumpadAdd' ? 1 : -1, Math.abs(look.x) + Math.abs(look.y) > 2 ? [innerWidth / 2, innerHeight / 2] : null); return true; }
      if (code === 'ArrowUp' || code === 'KeyW') { if (!running) api.start(); return true; }
      if (code === 'ArrowDown' || code === 'KeyS') { running = false; return true; }
      const fwd = code === 'ArrowRight' || code === 'KeyD';
      if (fwd || code === 'ArrowLeft' || code === 'KeyA') {
        // At a sign they choose, as its two buttons do (record 0014).
        if (atSign()) { if (!held) api.choose(fwd ? 'right' : 'left'); return true; }
        let s = fwd ? stops.find(q => q.at > p + 1e-4 && !(q.sign && q.leg.took)) : [...stops].reverse().find(q => q.at < p - 1e-4 && !(q.sign && q.leg.took));
        // Back stops at the last sign he chose at, and that choice is undone.
        const last = lastTook();
        if (!fwd && last && (!s || s.at < last.t1)) { if (held) return true; giveUp(last); lay(last); emit({ type: 'way' }); s = stops.find(q => q.sign && q.leg === last); }
        // Into a scene that has not arrived (A6): it is fetched first and he lands there when it has, as goto()
        // does. Without this he was held at the edge of the map with the milestone's card up (round 8, I3).
        if (s && s.leg.scene.later) { const r = route; wake().then(() => { if (route === r) api.goto(s.id); }); return true; }
        running = false; scrubbing = 0.16;
        if (s) { p = s.at; shown = null; showStop(s); } else { p = fwd ? 1 : 0; leave(); if (fwd) finish(); }
        return true;
      }
      return false;
    },
    done: () => ({ ...done }),
    // The trails walked this visit, for the checks (L20).
    walked: () => Object.keys(walked).filter(k => k !== 'at'),
    forget() { for (const k in done) delete done[k]; saveDone(); for (const k in found) delete found[k]; try { localStorage.removeItem('trailhead.found'); localStorage.removeItem('trailhead.cairn'); localStorage.removeItem('trailhead.hay'); } catch { /* private window */ } },
    found: () => ({ ...found }),
    find,
    // For test scripts (L11): where in the view, in CSS pixels, the first thing that answers to a click named
    // act is drawn (a prefix will do), or null. The test then clicks there as a visitor would.
    hitAt(act) {
      if (!drawn.scene.pick) return null; const k = scr.S / (window.devicePixelRatio || 1);
      for (let y = 0; y < scr.VH; y += 2) for (let x = 0; x < scr.VW; x += 2) { const h = drawn.scene.pick(x, y); if (h && h.act && h.act.startsWith(act)) return [Math.round(x * k), Math.round(y * k)]; }
      return null;
    },
    // For test scripts (round 8, K6): what answers a click at a point of the view in CSS pixels (its act, or what
    // it is), at the size the map is drawn at now, or null.
    pickAt(x, y) { if (!drawn.scene.pick) return null; const k = (window.devicePixelRatio || 1) / scr.S, h = drawn.scene.pick(x * k, y * k); return h ? h.act || h.what || h.label : null; },
    // Marks routes as finished without walking them (the screenshots use it).
    mark(list) { for (const k of list) { done[k] = true; if (k.startsWith('spire:')) done.spires = true; } },
    // How many CSS pixels one pixel of the page's own size takes: the panels are drawn at this size whatever the map's zoom.
    scale: () => scr.S0 / (window.devicePixelRatio || 1),
    // The register's pages in the close-up, in its pixels (L3), once it has been drawn.
    pages: () => drawn && drawn.s === 'register' && drawn.scene.pages ? drawn.scene.pages() : null,
    // Moves the register between the box and the page view (B01); the answer is how long the zoom takes, in ms.
    regView: v => (drawn && drawn.s === 'register' && drawn.scene.view ? drawn.scene.view(v) : 0),
    // Whether the keyboard is on the register's book, which the scene then draws an outline round.
    lightBook(on) { env.bookLit = on; },
    zoom: (d, at) => zoomBy(d, at),
    // For screenshot scripts: the pixel size the map is drawn at now.
    size: () => scr.S,
    // The view in the canvas's own pixels: the top-left VW by VH that each frame draws (the canvas can be larger, core.js).
    view: () => [scr.VW, scr.VH],
    // The ups and downs of the whole route, n heights from start to end. The map knows how high
    // each of its points is; the scenes between two stretches of map are tilted to meet them.
    profile(n = 120) {
      const E = legs.map(l => l.scene.elev ? [l.scene.elev(l.arg, 0), l.scene.elev(l.arg, 1)] : [0, 0]), off = legs.map(() => [0, 0]);
      let level = 0;
      for (let i = 0; i < legs.length; i++) {
        if (legs[i].s === 'world') { level = E[i][1]; continue; }
        let j = i; while (j + 1 < legs.length && legs[j + 1].s !== 'world') j++;
        const rise = E.slice(i, j + 1).reduce((a, e) => a + e[1] - e[0], 0), span = legs.slice(i, j + 1).reduce((a, l) => a + l.dur, 0);
        const miss = j + 1 < legs.length ? E[j + 1][0] - (level + rise) : 0;
        for (let k = i; k <= j; k++) { const a = level - E[k][0], b = a + miss * legs[k].dur / span; off[k] = [a, b]; level = E[k][1] + b; }
        i = j;
      }
      const out = [];
      for (let k = 0; k < n; k++) { const q = k / (n - 1), l = legAt(q), i = legs.indexOf(l), u = local(l, q); out.push((l.scene.elev ? l.scene.elev(l.arg, u) : 0) + off[i][0] + (off[i][1] - off[i][0]) * u); }
      return out;
    },
    // A still picture of part of the map as a canvas, for the trail map.
    // The trail map sheet's dots (L9), found from the routes themselves: a stop on a stretch of map sits on that
    // stretch of trail; one in a scene between two stretches of the same trail (the forest and the shore) sits
    // on the part of trail that scene stands for, by time; one on the climb sits on the line from the foot of
    // the ridge to the summit; base camp at the trail's end; each project on its own summit.
    async mapDots() {
      /** @type {Awaited<ReturnType<Api['mapDots']>>} */
      const out = [{ id: '', x: world.T.x, y: world.T.y, big: true }];
      for (const r of ['lake', 'stack', 'spires']) {
        await need(ROUTES[r]().map(l => l[0]));
        const legs = quickest(r).filter(([n]) => scenes[n]).map(([n, arg]) => ({ n, arg, dur: scenes[n].dur(arg), stops: scenes[n].stops(arg) }));
        legs.forEach((l, i) => { for (const st of l.stops) {
          let pt;
          if (l.n === 'world') { const a = world.paths[l.arg.path].at(lerp(l.arg.from, l.arg.to, st.at)); pt = [a.x, a.y]; }
          else {
            let j = i - 1, k = i + 1; while (j >= 0 && legs[j].n !== 'world') j--; while (k < legs.length && legs[k].n !== 'world') k++;
            const before = legs[j], after = legs[k], P = world.paths[before ? before.arg.path : r];
            if (before && after && before.arg.to !== after.arg.from) {
              let t = 0, T = 0; for (let m = j + 1; m < k; m++) { if (m < i) t += legs[m].dur; else if (m === i) t += st.at * legs[m].dur; T += legs[m].dur; }
              // On the lake loop each scene has its own part of the hidden trail: the forest as far as the lake's
              // outlet, the lakeshore from there on. A stop sits along its own scene's part, by time (round 5, F5).
              // In the forest it sits on its own trail, as the sheet draws it (round 10, I6).
              if (WAYS[l.arg.trail]) { const line = lineOf(l.arg.trail); pt = line[Math.round(st.at * (line.length - 1))]; }
              else { const a = P.at(l.n === 'lakeside' ? lerp(world.lakeMid, after.arg.from, st.at) : lerp(before.arg.to, after.arg.from, t / T)); pt = [a.x, a.y]; }
            } else if (r === 'stack') {
              // Stops on the climb, spaced evenly from the foot of the ridge to the summit in their order, stepping
              // left and right of the line as a route zigzags up, so their dots stand clear of each other.
              const n = l.stops.length, m = l.stops.indexOf(st), f = (m + 1) / n, a = P.at(1), side = m === n - 1 ? 0 : m % 2 ? 24 : -24;
              pt = [lerp(a.x, world.peakTop[0], f) + side, lerp(a.y, world.peakTop[1], f)];
            }
            else { const a = P.at(before ? before.arg.to : 1); pt = [a.x, a.y]; }
          }
          out.push({ id: st.id, x: Math.round(pt[0]), y: Math.round(pt[1]) });
        } });
      }
      world.spireTops.forEach(([x, y], k) => { if (SPIRES[k]) out.push({ id: SPIRES[k], x, y: y + 3 }); });
      return out;
    },
    mapFrame: () => world.mapFrame(),
    mapImage(x, y, w, h) {
      const cv = document.createElement('canvas'), still = new Screen(cv, [w, h]);
      // The picture is not the view: what it draws is not observed, as nothing behind the sheet or the page it sits in
      // is (round 8, K5). It drew every animal on the map into the board's Observed list as the trail map opened.
      const seen = [...SAW]; world.still(still, x, y, env); SAW.clear(); for (const k of seen) SAW.add(k);
      // This visit's walked trails on it, as the register's map has them (round 9, C3): five pixels wide at the map's
      // size, round at the corners, since the sheet shows the map at about half size on a phone and three were lost.
      // The forest is its network of trails (round 10, I6) in place of the one stretch the loop has there: each dashed in
      // the trail's own dirt until he has run it this visit, then inked with the rest of the lake's trail.
      const set = (px, py, c) => still.set(px, py, c), to = (wx, wy) => [Math.round(wx - x), Math.round(wy - y)], net = network(), L = world.paths.lake;
      const dashes = net.filter(n => !n.ran).flatMap(n => n.line.filter((_, i) => i % 15 < 9));
      linesOn(set, to, w, h, [[dashes, R.dirt[4]]], BRUSH5, INK);
      const open = (walked.lake || []).filter((_, i) => { const q = i * 2 / L.len; return q <= world.lakeIn || q >= world.lakeMid; });
      trailsOn(set, to, w, h, { ...walked, lake: [...open, ...net.filter(n => n.ran).flatMap(n => n.line)] }, BRUSH5, 7);
      still.present(env.t, mix);
      return cv;
    },
    spires: () => SPIRES.slice(),
    // Names to pin on the scene, in CSS pixels: the six summits at base camp, the four places on the map.
    labels() { const k = scr.S / (window.devicePixelRatio || 1); return drawn.scene.labels && !tr ? drawn.scene.labels().map(l => { const [x, y] = glidePoint(l.x * k, l.y * k); return { ...l, x, y, deep: (l.deep || 0) * k }; }) : []; },
    // At camp, draws this summit's climb up its tower, or lets go of the one that is up (null). The way he goes is the
    // climb's own, so its code is fetched if it is not here yet. False where nothing can be traced.
    trace(id) {
      const s = drawn.scene; if (!s.trace || tr) return false;
      tracing = id;
      if (!id) { s.trace(null); return true; }
      need(['climb']).then(() => { if (drawn.scene !== s || !scenes.climb.line) return; s.trace(id, scenes.climb.line({ id })); if (tracing !== id) s.trace(null); });
      return true;
    },
    // Puts him at a milestone by name, with its card open.
    goto(id) {
      const s = stops.find(q => q.id === id); if (!s) return false;
      if (s.leg.scene.later) { const r = route; wake().then(() => { if (route === r) api.goto(id); }); return true; }
      // By name, so a place past a sign opens (record 0014). The route may be laid out afresh, and the stop with it.
      putOn(s.leg, local(s.leg, s.at)); const now = stops.find(q => q.id === id && q.leg === s.leg) || s;
      running = false; scrubbing = 0.16; p = now.at; shown = null; showStop(now); return true;
    },
    info: () => ({ lengths: world.lengths() }),
    // What the timeline knows of a scene, loaded or standing in, with k heights along it: for the test that
    // holds LATER to the scenes themselves.
    facts(n, k = 25, arg = {}) { const s = scenes[n]; return s ? { later: !!s.later, dur: s.dur(arg), stops: s.stops(arg), cues: s.cues ? s.cues(arg) : [], elev: Array.from({ length: k }, (_, i) => s.elev(arg, i / (k - 1))) } : null; },
    // How long a route takes from the junction and back, in seconds, for the junction sign. The lake's is timed by the
    // arm that names the lake at each sign.
    async routeTime(r) { if (!ROUTES[r]) return 0; await need(ROUTES[r]().map(l => l[0]).filter(n => !(n in SECS))); return quickest(r).reduce((a, [n, arg]) => a + (scenes[n] ? scenes[n].dur(arg) : SECS[n] || 0), 0); },
    dispose() { alive = false; removeEventListener('resize', onResize); }
  };
  return api;
}
