// Life at every place (round 8, E2, TJ's note 19): timed events on the map at Sideproject Spires, Proficiency
// Peak, Reflection Lake and the rainforest, as Mount Monolith has its avalanches and its cap cloud. Each runs
// on the scenes' clock (so the speed buttons work on it), has a start button in the debug panel and a line on
// the conditions board. Where each happens is read off the land (spots.life in land.js, the lakes' own water).
import { covered, TAU, smooth, hash, bayer, frac, lerp, rng, gustOver, R, RAMP_OF, INK, BM, outline, DEBUG, saw } from './core.js';
import { makeClock, inView, inClear, blitA, hearAt } from './events.js';
import { goat } from './fauna.js';
import { NW, NH, LAND } from './land.js';
import { NAMES } from './content.js';

// A soaring raven seen from the side and a little below: a black bar of wing with the tips fingered and
// lifted, the body a pixel deeper in the middle. f 0: wings flat. f 1: wings in a shallow V.
function raven(f) {
  const b = new BM(9, 4); b.ox = 4; b.oy = 2;
  for (let x = 0; x < 9; x++) { const d = Math.abs(x - 4), y = f ? (d > 2 ? 0 : d > 0 ? 1 : 2) : (d > 3 ? 1 : 2); b.set(x, y, INK); }
  b.set(4, 2, INK); b.set(4, 3, INK); b.set(3, 2, INK); b.set(5, 2, INK);
  return b;
}

// When the evening's alpenglow starts to climb off the summits, in seconds after it starts (round 9, E2).
const CLIMB = 8;

// The rainbow's six bands, outside in (the forest's bow in the spray takes them too, round 8, L10).
export const BOW = [R.red[1], R.blaze[2], R.yellow[1], R.kit[2], R.jay[3], R.lupine[1]];

export function makeLife(W, STILL) {
  const { spots } = W, L = spots.life;
  const SILT = STILL.find(l => l.kind === 'silt'), wetAt = (l, x, y) => x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1 && l.m[(y - l.y0) * l.w + x - l.x0] === 1;
  // Where a glacier calves: columns in the middle of its lake, every so many pixels, at the top water pixel, which
  // has the ice above it. As [x, y, lake].
  const fronts = (l, step) => { const out = []; for (let x = Math.round(lerp(l.x0, l.x1, 0.3)); x <= lerp(l.x0, l.x1, 0.7); x += step) { let y = l.y0; while (y <= l.y1 && !wetAt(l, x, y)) y++; if (y <= l.y1) out.push([x, y, l]); } return out; };
  const CALVE = SILT ? fronts(SILT, 6) : [];
  // And Mount Monolith's two moraine lakes (round 9, G7), whose glaciers end in a low wall of ice (G1): only where
  // the wall stands three high all across the block that falls, as rock comes down to the water toward the ends;
  // shuffled, so one after another they come at either lake.
  const walled = ([x, y]) => { for (let dx = -4; dx <= 1; dx++) for (let dy = 1; dy <= 3; dy++) { const r = RAMP_OF[W.g[(y - dy) * NW + x + dx]]; if (r !== 'serac' && r !== 'white') return false; } return true; };
  const TARNCALVE = STILL.filter(l => l.kind === 'moraine').flatMap(l => fronts(l, 3).filter(walled)).sort((a, b) => hash(a[0], a[1], 7330) - hash(b[0], b[1], 7330));
  // The towers the ravens ride beside: the two highest of the six summits.
  const TOWERS = [...(spots.spireTops || [])].sort((a, b) => a[1] - b[1]).slice(0, 2);
  // A line of picture points as a path: how long it is, and the point a distance along it.
  const pathOf = pts => { const at = [0]; for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return { len: at[at.length - 1] || 0, at(d) { d = Math.max(0, Math.min(this.len, d)); let k = 1; while (k < at.length - 1 && at[k] < d) k++; const f = (d - at[k - 1]) / Math.max(1e-6, at[k] - at[k - 1]); return [lerp(pts[k - 1][0], pts[k][0], f), lerp(pts[k - 1][1], pts[k][1], f)]; } }; };
  const SCREE = L.talus.map(pathOf), CROSS = L.cross.length > 8 ? pathOf(L.cross) : null;
  // The band that crosses the talus: three grown goats and two kids in single file, 15 apart, at a goat's walk.
  const BAND = [false, false, true, false, true], GAP = 15, PACE = 7;
  const GOAT = [false, true].map(kid => [goat('stand', kid, 1), goat('stand', kid, 2)]);
  // Reflection Lake: the widest still water of its kind. Where the ducks come down on it: three quarters of
  // the way east along its longest row of open water, so they have the row to paddle and to run west along.
  const LAKE = STILL.filter(l => l.kind === 'lake').sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0] || null;
  const POND = LAKE ? (() => { let best = null; for (let y = LAKE.y0 + 3; y <= LAKE.y1 - 3; y++) { let run = 0; for (let x = LAKE.x0; x <= LAKE.x1 + 1; x++) { if (x <= LAKE.x1 && wetAt(LAKE, x, y) && wetAt(LAKE, x, y - 3) && wetAt(LAKE, x, y + 3)) run++; else { if (!best || run > best[2]) best = [x - run, y, run]; run = 0; } } } return best && best[2] > 84 ? [Math.round(best[0] + best[2] * 0.76), best[1]] : null; })() : null;
  // The deep rainforest, east of the mist: spots with unbroken canopy all round, for the tree that falls, the
  // owl's two perches.
  const FOREST = (() => { const out = [], f = W.forestAmt; for (let y = 340; y < NH - 70; y += 22) for (let x = 230; x < 720; x += 26) if (f(x, y) > 0.95 && f(x - 22, y) > 0.9 && f(x + 22, y) > 0.9 && f(x, y - 16) > 0.9 && f(x, y + 16) > 0.9) out.push([x, y]); return out; })();
  const spot = (n, key) => n < 0 ? FOREST[FOREST.length >> 1] : FOREST[Math.floor(hash(n, 1, key) * FOREST.length) % FOREST.length];
  // An owl flies from a perch to the one nearest 90 away.
  const perchFrom = A => FOREST.reduce((b, P) => P === A ? b : !b || Math.abs(Math.hypot(P[0] - A[0], P[1] - A[1]) - 90) < Math.abs(Math.hypot(b[0] - A[0], b[1] - A[1]) - 90) ? P : b, null);
  // The rainbow stands over the wildflower meadow below Mount Monolith (TJ, round 8: over the rainforest it was
  // out of place): its feet at the level of Reflection Lake's north shore, either side of the lake, and its top
  // against the mountain's rock and ice. As [middle, feet, radius].
  const ARC = LAKE ? [Math.round((LAKE.x0 + LAKE.x1) / 2), LAKE.y0 - 4, 170] : null;
  // A fir that stands out of the canopy, as [across, up, colour]: a trunk's foot, then tiers that narrow to the tip, lit from the west.
  const FIR = (() => { const out = [], C = R.conifer; for (let j = 0; j < 38; j++) { const hw = j < 3 ? 0 : Math.max(0, Math.round(6.4 * (1 - (j - 3) / 35) + (j % 5 === 3 ? 1 : j % 5 === 2 ? -0.6 : 0))); for (let i = -hw; i <= hw; i++) out.push([i, j, j < 3 ? R.bark[1] : j % 5 === 2 ? C[i < 0 ? 1 : 0] : i === -hw && hw ? C[4] : i < 0 ? C[3] : i === hw && hw ? C[0] : i > 0 ? C[1] : C[2]]); } return out; })();
  const MOTE = [R.mist[5], R.mist[4], R.mist[3]];
  // ---- ice that moves (round 8, H5) ----------------------------------------------------------
  // The bergs in the glacier's lake, as land.js painted them until now: each a white top over a blue side
  // with its shadow on the water, three to seven wide, thick against the ice at the lake's far side and few
  // farther out. And a few small floes on the upper tarns (the higher half of them). Each is a thing with a
  // home on the water: a gust pushes it east a little way and it eases back, and it turns slowly, so its lit
  // side and its cap change.
  const roomAt = (l, x, y, w) => { for (let dx = -1; dx <= w; dx++) for (let dy = -2; dy <= 3; dy++) if (!wetAt(l, x + dx, y + dy)) return false; return true; };
  const BERGS = (() => { const out = [], rnd = rng(4872), put = (l, n, wide, thick) => { let got = 0; for (let k = 0; k < 900 && got < n; k++) { const x = l.x0 + Math.floor(rnd() * l.w), y = l.y0 + Math.floor(rnd() * (l.y1 - l.y0 + 1)), f = 1 - (y - l.y0) / Math.max(1, l.y1 - l.y0), w = wide(rnd());
        if (rnd() > (thick ? 0.05 + 0.9 * f * f : 1) || !roomAt(l, x, y, w) || out.some(b => Math.abs(y - b.y) < 5 && x < b.x + b.w + 6 && b.x < x + w + 6)) continue;
        out.push({ l, x, y, w, hx: x, off: 0, v: 0, ph: rnd() * TAU, slow: 34 + 26 * rnd(), floe: !thick }); got++; } };
    if (SILT) put(SILT, 9, r => r < 0.35 ? 5 + Math.floor(r / 0.35 * 3) : 3 + Math.floor((r - 0.35) / 0.65 * 2), true);
    const tarns = STILL.filter(l => l.kind === 'tarn').map(l => ({ l, h: LAND.hAt((l.x0 + l.x1) >> 1, W.vAt((l.x0 + l.x1) >> 1, (l.y0 + l.y1) >> 1)) })).sort((a, b) => b.h - a.h);
    for (const { l } of tarns.slice(0, Math.ceil(tarns.length / 2))) put(l, 3, r => 2 + Math.floor(r * 2), false);
    return out; })();
  let iceT = null;
  function ice(scr, ox, oy, t) {
    const dt = iceT == null ? 0 : Math.max(0, Math.min(0.1, t - iceT)); iceT = t;
    for (const b of BERGS) {
      // The push of a gust for a second and a half after its front goes by, a pull back toward home, and the water's drag.
      const G = gustOver(b.hx, b.y, t, 1.5), push = G ? G[2] * (1 - G[0] / 1.5) : 0;
      b.v += (push * (b.floe ? 9 : 6) - b.off * 0.22 - b.v * 0.9) * dt; const off = Math.max(-4, Math.min(8, b.off + b.v * dt)), nx = Math.round(b.hx + off);
      if (nx === b.x || roomAt(b.l, nx, b.y, b.w)) { b.off = off; b.x = nx; } else b.v = 0;
      const x = b.x - ox, y = b.y - oy; if (x < -10 || y < -4 || x > scr.VW + 2 || y > scr.VH + 4) continue;
      const turn = Math.sin(t / b.slow + b.ph), lit = b.w * (0.5 + 0.38 * turn);
      for (let dx = 0; dx < b.w; dx++) { scr.set(x + dx, y, R.white[1]);
        if (b.floe) { if (bayer(b.hx + dx, b.y) < 0.6) scr.set(x + dx, y + 1, R.tarn[2]); continue; }
        scr.set(x + dx, y + 1, dx < lit ? R.serac[4] : R.serac[2]); scr.set(x + dx + 1, y + 2, bayer(b.hx + dx, b.y) < 0.7 ? R.tarn[2] : R.tarn[3]); }
      if (!b.floe && b.w >= 5) for (let dx = turn > 0.5 ? 2 : 1; dx < b.w - (turn < -0.5 ? 3 : 2); dx++) scr.set(x + dx, y - 1, R.white[1]);
    }
  }
  let mix = 0, drawnAt = -9, born = null;
  // The sky the map is under (world.js's weather, or null with the Clouds layer off) and the part of the day (round 10,
  // F1). Wet rock lets go: rained() is from the end of the drizzle until the ground has dried. Ice gives way at the end
  // of a day's sun: the marine layer never reaches either glacier, so a warm afternoon is one by the hour alone.
  let air = null, part = null;
  const rained = () => !!air && air.rain < 0.3 && air.wet > 0.05, warm = () => part === 'evening';
  // slot: one in each so many seconds. first: when the first slot ends. dur: how long it lasts. ok: whether it can happen now.
  // odds and salt: how likely it is under this sky, and its dice (makeClock). The slots of a row with odds are shorter
  // to match, so over a whole day it comes about as often as it did when it came every time (one in 75, 95, 110 and
  // 160 seconds), only more of them in its own weather.
  const EV = {
    rockfall: { slot: 49, first: 26, dur: 6.5, ok: () => L.rock.length > 0, odds: () => rained() ? 1 : 0.5, salt: 9601 },
    calve: { slot: 60, first: 48, dur: 12, ok: () => CALVE.length > 0, odds: () => warm() ? 1 : 0.5, salt: 9602 },
    tarncalve: { slot: 70, first: 58, dur: 12, ok: () => TARNCALVE.length > 0, odds: () => warm() ? 1 : 0.5, salt: 9603 },
    pair: { slot: 85, first: 34, dur: 17, ok: () => TOWERS.length > 0 },
    // The alpenglow has no slots of its own either (TJ, 25 November): it comes as the light turns to Dusk, by the
    // clock's sunset or the Dusk button, and before sunrise by the clock (alpenglow() below). Its button plays it now.
    alpenglow: { slot: 1e9, first: 2e9, dur: 60, ok: () => mix > 0.5 },
    talus: { slot: 65, first: 40, dur: 5.5, ok: () => SCREE.length > 0 },
    band: { slot: 150, first: 70, dur: CROSS ? (CROSS.len + (BAND.length - 1) * GAP) / PACE + 0.5 : 1, ok: () => !!CROSS },
    // The wind has not got up yet in the morning, so most of the day's calms are then.
    calm: { slot: 80, first: 62, dur: 28, ok: () => !!LAKE, odds: () => part === 'morning' ? 1 : 0.3, salt: 9604 },
    ducks: { slot: 130, first: 96, dur: 15, ok: () => !!POND },
    treefall: { slot: 180, first: 110, dur: 9, ok: () => FOREST.length > 0 },
    // The rainbow has no slots of its own: it follows the shower by the weather's clock, and its button.
    rainbow: { slot: 1e9, first: 2e9, dur: 26, ok: () => !!ARC && mix < 0.5 },
    hoot: { slot: 70, first: 30, dur: 8, ok: () => FOREST.length > 1 && mix > 0.5 }
  };
  const { now, start, chance } = makeClock(EV), heard = {};
  // One started by its button happens where the debug panel looks (where() below): its count is below 0 then,
  // a different one for each press, so a second press makes its sound again (round 8 review).
  const on = (k, t) => { const e = now(k, t); if (e && e[2]) e[0] = -1 - e[0]; return e; }, nth = (n, len) => n < 0 ? 0 : n % len;
  // A sound once for each happening of an event, as loud as hearAt says (round 9, C6: in the view, or just past its edge
  // and quieter); one too far off to hear is not counted as heard, so it sounds if the view comes near while it lasts.
  // x, y: the spot of the view it happens at, for the side it is heard from (round 10, G1).
  const sound = (env, key, n, name, k, x, y) => { if (k > 0.03 && heard[key] !== n) { heard[key] = n; env.sfx(name, k, x, y); } };
  const RAVEN = [raven(0), raven(1)], G = R.granite, ROCKDUST = [R.white[0], R.sand[2], R.sand[1]];

  // A puff of rock dust: pale specks in a round patch that spreads and thins. a: how much is left of it.
  const puff = (scr, x, y, r, a, key, DUST = ROCKDUST) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dy * 1.3) / r; if (d > 1 || bayer(x + dx, y + dy) >= a * (1.25 - d * d) || hash(x + dx, y + dy, key) < 0.08) continue; scr.set(x + dx, y + dy, DUST[d < 0.4 ? 0 : d < 0.75 ? 1 : 2]); } };

  // Rockfall off a tower: a block lets go under a summit, drops down the face glancing off it, and leaves a
  // trail of dust that hangs and drifts east. Small stones follow. A cloud where it lands, and a rumble.
  function rockfall(scr, ox, oy, n, s, env) {
    const [x0, y0, len] = L.rock[nth(n, L.rock.length)], fall = Math.min(3.2, 1.6 + len / 50), q = Math.min(1, s / fall), d = len * q * q;
    const wob = k => Math.round(2.5 * Math.sin(d / 9 + k * 2.1) + k * 2 - 2), sx = x0 - ox, sy = y0 - oy, seen = inView(scr, sx, sy + len / 2, 4);
    if (seen && s > 0.3 && !covered(sx, sy + len / 2)) saw('rockfall');
    { const my = sy + len / 2, ear = hearAt(scr, sx, my); sound(env, 'rockfall', n, 'clack', ear, sx, my); if (q >= 1) sound(env, 'rockfall2', n, 'rumble', ear, sx, my); }
    // The trail: a puff every 5 down the face behind the block, each older than the one below it.
    for (let k = 0; k * 5 < d; k++) { const at = Math.sqrt(k * 5 / len) * fall, age = s - at, a = smooth(3.3, 0.6, age); if (a > 0.02) puff(scr, sx + wob(1) + Math.round(age * 5 + 2 * Math.sin(k)), sy + k * 5 - Math.round(age * 2), 2 + Math.min(4, Math.round(age * 2.5)), a, 7301 + k); }
    if (q < 1) {
      for (let k = 0; k < 3; k++) { const lag = [0, 0.18, 0.31][k], dk = len * Math.pow(Math.max(0, s - lag) / fall, 2); if (dk <= 0 || dk > len) continue; const x = sx + wob(k), y = sy + Math.round(dk);
        if (k === 0) { for (let j = -2; j <= 2; j++) for (let i = -1; i <= 3; i++) { const edge = j === -2 || j === 2 || i === -1 || i === 3; if (edge && (j === -2 || j === 2) && (i === -1 || i === 3)) continue; scr.set(x + i, y + j, edge ? INK : j < 0 ? G[i < 1 ? 5 : 4] : G[i < 1 ? 3 : 2]); } } else { scr.set(x, y, G[4]); scr.set(x, y + 1, INK); } }
    } else { const a = smooth(fall + 2.8, fall + 0.3, s), up = s - fall; puff(scr, sx + Math.round(up * 3), sy + len - 3 - Math.round(up * 2), 5 + Math.min(5, Math.round(up * 4)), a, 7310); }
  }

  // The glacier calves: a crack opens in the ice above the lake, a slab tips out and drops, a column of
  // spray, a ring that spreads over the water, and a new berg that rocks where it fell and drifts out.
  // Round 9, G7: the same at Mount Monolith's moraine lakes, smaller, as their wall of ice is only four to six
  // high: a block 4 by 5 off it, the crack as tall as the wall, and the spray, ring, berg and sound in proportion.
  const CALVING = { calve: { pts: CALVE, w: 6, h: 8, crack: 9, k: 1 }, tarncalve: { pts: TARNCALVE, w: 4, h: 5, crack: 5, k: 0.6 } };
  function calve(scr, ox, oy, n, s, env, key) {
    const Z = CALVING[key], [x0, y0, l] = Z.pts[nth(n, Z.pts.length)], { w: SW, h: SH, crack: CR, k: K } = Z;
    const sx = x0 - ox, sy = y0 - oy, seen = inView(scr, sx, sy, 6), ICE = [R.white[1], R.serac[4], R.serac[3], R.serac[2]];
    if (seen && s > 0.6 && !covered(sx, sy)) saw(key);
    { const ear = hearAt(scr, sx, sy) * (K < 1 ? 0.7 : 1); sound(env, key, n, 'crack', ear, sx, sy); if (s > 1.5) sound(env, key + '2', n, 'splash', ear, sx, sy); }
    const slab = (x, y, lean) => { for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) scr.set(x + i + Math.round(lean * (SH - 1 - j) / 3), y - (SH - 1) + j, j === 0 ? ICE[0] : i < SW / 3 ? ICE[1] : i < SW * 2 / 3 ? ICE[2] : ICE[3]); };
    if (s < 0.9) { for (let j = 0; j < CR; j++) if (j < s * 14) scr.set(sx - 4, sy - 2 - j, R.serac[0]); slab(sx - 3, sy - 2, 0); }
    else if (s < 1.5) { const q = (s - 0.9) / 0.6; slab(sx - 3, sy - 2 + Math.round(CR * q * q), 2 * q); for (let j = 0; j < CR; j++) scr.set(sx - 4 + (j & 1), sy - 2 - j, R.serac[0]); }
    // The hollow it left stays darker for a while.
    if (s >= 1.5) for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) if (!((i === 0 || i === SW - 1) && (j === 0 || j === SH - 1)) && hash(x0 + i, y0 + j, 7320) > 0.18 && bayer(x0 + i, y0 + j) < smooth(12, 6, s) * 0.85) scr.set(sx - 3 + i, sy - 1 - SH + j, j < 2 || i === 0 ? R.serac[1] : R.serac[0]);
    const w = s - 1.5; if (w < 0) return;
    // Spray: up fast, falling back.
    if (w < 1.2) for (let k = 0; k < Math.round(14 * K); k++) { const a = w - hash(k, n, 7321) * 0.2; if (a < 0) continue; const vx = (hash(k, 1, 7322) - 0.5) * 16 * K, up = K * ((9 + 9 * hash(k, 2, 7322)) * a - 16 * a * a); if (up < 0) continue; scr.set(sx + Math.round(vx * a), sy + 2 - Math.round(up), k & 3 ? R.white[1] : R.glac[4]); }
    // The wave: a ring on the water only, broken more as it spreads.
    if (w < 6) { const rx = K * (5 + 13 * w), ry = K * (1.5 + 2.6 * w), thin = w / 6; for (let k = 0; k < 120; k++) { if (hash(k, Math.floor(w * 5), 7323) < thin) continue; const an = k / 120 * TAU, x = Math.round(x0 + Math.cos(an) * rx), y = Math.round(y0 + 3 * K + Math.sin(an) * ry); if (wetAt(l, x, y)) scr.set(x - ox, y - oy, w < 2 ? R.white[1] : R.glac[5]); } }
    // The berg: up through the spray, then low in the water, rocking, drifting out, and gone by the end.
    const BW = SW - 1, bob = Math.round(1.5 * K * Math.exp(-w / 2) * Math.sin(w * 5)), bx = sx - 2 + Math.round(w * 0.6), by = sy + Math.round(3 * K) + Math.round(w * 0.35) + bob, left = smooth(10.5, 8.5, w);
    if (wetAt(l, bx + ox + 2, by + oy + 1)) for (let i = 0; i < BW; i++) { if (bayer(bx + i, by) >= left) continue; scr.set(bx + i, by, R.white[1]); scr.set(bx + i, by + 1, i < BW * 0.6 ? R.serac[4] : R.serac[2]); if (i > 0 && i < BW - 1) scr.set(bx + i, by - 1, R.white[1]); }
  }

  // A pair of ravens rides the updraft beside a tower: round and round, climbing, one a half turn behind the
  // other, wings set. Now and then one tips its wings. Near the top they croak, peel off east and are gone.
  function pair(scr, ox, oy, n, s, env) {
    const [tx, ty] = TOWERS[nth(n, TOWERS.length)], cx = tx + 24, base = ty + 26;
    for (let k = 0; k < 2; k++) {
      const u = s - k * 1.1; if (u < 0) continue;
      const ride = Math.min(u, 12.5), an = ride * 1.25 + k * Math.PI, r = 15 - 0.5 * ride, away = Math.max(0, u - 12.5);
      const x = Math.round(cx + Math.cos(an) * r + away * away * 9), y = Math.round(base - ride * 4.6 + Math.sin(an) * r * 0.35 - away * 3);
      const a = smooth(0, 0.8, u) * smooth(4.2, 3.2, away); if (bayer(x, y) >= a) continue;
      const seen = inView(scr, x - ox, y - oy, 4); if (seen && u > 1 && !covered(x - ox, y - oy)) saw('pair');
      if (away > 0) sound(env, 'pair', n, 'croak', hearAt(scr, x - ox, y - oy), x - ox, y - oy);
      scr.put(RAVEN[frac(u / 2.3 + k * 0.4) < 0.18 || away > 0 ? 1 : 0], x - ox, y - oy, Math.sin(an) > 0);
    }
  }

  // Rocks down the talus: one lets go at the top of the fan and bounds down it, smaller stones after it, a
  // puff of dust and a clack where each lands, slower and lower as the fan flattens.
  function talus(scr, ox, oy, n, s, env) {
    const P = SCREE[nth(n, SCREE.length)], HOPS = 5, FALL = 3;
    for (let k = 0; k < 3; k++) {
      const u = (s - k * 0.35) / (FALL + 0.4 * k); if (u <= 0) continue;
      const q = Math.min(1, u), d = P.len * (0.15 * q + 0.85 * q * q * (k ? 0.8 + 0.1 * k : 1)), [px, py] = P.at(d), ph = q * HOPS, hop = q < 1 ? Math.abs(Math.sin(ph * Math.PI)) * (k ? 3 : 5) * (1 - 0.6 * q) : 0;
      const x = Math.round(px) - ox, y = Math.round(py - hop) - oy, seen = inView(scr, x, y, 4);
      if (!k && seen && s > 0.4 && !covered(x, y)) saw('talus');
      if (!k && q < 1) sound(env, 'talus' + Math.floor(ph), n, Math.floor(ph) % 2 ? 'tink' : 'clack', Math.floor(ph) > 0 ? hearAt(scr, x, y) : 0, x, y);
      // The dust of the last landing, left behind where it hit.
      if (!k) for (let h = Math.max(1, Math.floor(ph) - 1); h <= Math.floor(ph) && h < HOPS; h++) { const qh = h / HOPS, [hx, hy] = P.at(P.len * (0.15 * qh + 0.85 * qh * qh)), age = (ph - h) / HOPS * FALL; if (age < 1.7) puff(scr, Math.round(hx) - ox + Math.round(age * 2), Math.round(hy) - 2 - Math.round(age * 3) - oy, 3 + Math.round(age * 2.5), smooth(1.7, 0.2, age), 7330 + h); }
      const left = smooth(1.55, 1.2, u); if (bayer(x, y) >= left) continue;
      if (k) { scr.set(x, y - 1, R.white[0]); scr.set(x, y, G[4]); scr.set(x + 1, y, INK); scr.set(x, y + 1, INK); }
      // The block: pale on top where the light is, so it shows against the talus, and inked round.
      else for (let j = -3; j <= 1; j++) for (let i = -2; i <= 3; i++) { const edge = j === -3 || j === 1 || i === -2 || i === 3; if (edge && (j === -3 || j === 1) && (i === -2 || i === 3)) continue; scr.set(x + i, y + j, edge ? INK : j === -2 ? R.white[0] : i < 1 ? G[5] : G[3]); }
    }
  }

  // A band of goats crosses the talus: out from one edge of the fan in single file, the kids keeping up, over
  // the blocks to the other edge, and gone. One of them bleats half way.
  function band(scr, ox, oy, n, s, env) {
    const east = n < 0 || n % 2 === 0;
    BAND.forEach((kid, k) => {
      const d = s * PACE - k * GAP; if (d < 0 || d > CROSS.len) return;
      const [px, py] = CROSS.at(east ? d : CROSS.len - d), x = Math.round(px) - ox, y = Math.round(py) - oy, a = smooth(0, 8, d) * smooth(CROSS.len, CROSS.len - 8, d), bm = GOAT[kid ? 1 : 0][Math.floor(d / 3 + k) & 1];
      const seen = inView(scr, x, y, 4); if (seen && a > 0.9 && !covered(x, y)) saw('band');
      if (k === 1 && d > CROSS.len / 2) sound(env, 'band', n, 'bleat', hearAt(scr, x, y), x, y);
      if (a > 0.9) scr.shadow(x, y, kid ? 3 : 5, 1);
      blitA(scr, bm, east ? x - bm.ox : x - (bm.w - 1 - bm.ox), y - bm.oy, a, !east);
    });
  }

  // The mallards of Reflection Lake (TJ, round 8: twice the size and in more detail, after the pictures logged
  // in design/art/R8-J4/, and they live on the lake now: the landing is the event). Each pose is drawn once, in
  // letters, and serves both birds: the drake's colours (green head, yellow bill, white collar, chestnut breast,
  // grey flanks, black and white tail), or the hen's mottled browns on the same shapes. Both have the blue patch
  // on the wing. A pose on the water ends at the waterline, so it has no outline under it.
  const DUCK = (() => {
    const A = {
      swim: ['..........gg...', '.........gLgGYY', '.........GgGG..', '..........WW...', 'KKBBBBBBBCCC...', 'TKFFFSsFFCCc...', '.TfFFFFFFfc....'],
      preen: ['...............', '...............', '.......gLg.....', '......YGgGW....', 'KKBBBBBgGCCC...', 'TKFFFSsFFCCc...', '.TfFFFFFFfc....'],
      tip: ['....K....', '...KTK...', '...TTT...', '..FKKKF..', '.FFFfFFF.', '.fFFfFFf.'],
      tip2: ['...K.....', '...KTK...', '...TTT...', '..FKKKF..', '.FFFfFFF.', '.fFFfFFf.'],
      up: ['.....BB..........', '....BBBB.........', '....BSsBB........', '.....BSsB...gg...', 'KTFFFFFFFCCWgLGYY', '.KfFFFFFfCC.GG...', '....OO...........', '.................'],
      down: ['.................', '.................', '.................', '............gg...', 'KTFFBBBBFCCWgLGYY', '.KfFBSsBBCC.GG...', '.....BSsB........', '......BB.........']
    };
    const DR = { g: R.kit[1], G: R.kit[0], L: R.kit[2], Y: R.yellow[1], W: R.white[1], K: R.fur[0], T: R.white[0], B: R.gold[2], F: R.rock[4], f: R.rock[3], C: R.bark[2], c: R.bark[1], S: R.jay[2], s: R.white[1], O: R.red[1] }, WD = R.wood;
    const drake = ch => DR[ch] || 0;
    // The hen: a dark stripe through the eye, an orange bill, and every feather a little different from the next.
    const hen = (ch, x, y) => ch === '.' ? 0 : ch === 'S' || ch === 's' || ch === 'O' ? DR[ch] : ch === 'Y' ? R.red[2] : ch === 'L' || ch === 'K' ? WD[1] : ch === 'T' || ch === 'W' ? WD[4] : ch === 'B' ? WD[(x + y) & 1 ? 2 : 1] : ch === 'f' || ch === 'c' ? WD[2] : ch === 'F' || ch === 'C' ? WD[(x + y) & 1 ? 3 : 2] : WD[3];
    const make = (rows, pal, oy, afloat) => { const w = rows[0].length, bm = new BM(w + 2, rows.length + 2); bm.ox = 1 + (w >> 1); bm.oy = 1 + oy;
      rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = pal(ch, x, y); if (c) bm.set(x + 1, y + 1, c); })); outline(bm, INK);
      if (afloat) bm.d.fill(0, (bm.h - 1) * bm.w); return bm; };
    return [drake, hen].map(pal => ({ swim: make(A.swim, pal, 6, true), preen: make(A.preen, pal, 6, true), tip: [make(A.tip, pal, 5, true), make(A.tip2, pal, 5, true)], up: make(A.up, pal, 5), down: make(A.down, pal, 5) }));
  })();
  // Each has its own place on the lake's longest row of open water (POND). It paddles a little way, stops to feed
  // with its tail in the air or to preen, and paddles on. st: 'swim', 'tip', 'preen' or 'fly'. px, py: where it
  // was last drawn, for a click.
  const rnd = rng(7350), MAL = POND ? [0, 1].map(k => { const x = POND[0] - 16 + k * 19, y = POND[1] + k * 5 - 2; return { k, x, y, tx: x, ty: y, st: 'swim', until: 2 + k * 3, dir: -1, t0: 0, ax: x, ay: y, px: x, py: y }; }) : [];
  const afloat = (x, y) => [-8, 0, 8].every(i => [-1, 0, 1].every(j => wetAt(LAKE, Math.round(x) + i, Math.round(y) + j)));
  // What a duck does next. The drake picks a place along the row, and the hen sets off with him for a place 20
  // or more to its east: both paddle at one speed, so the two never ride over each other.
  const onward = (d, t, go) => { const r = go ? 1 : rnd();
    if (d.st === 'swim' && r < 0.45) { d.st = 'tip'; d.until = t + 1.6 + rnd() * 1.4; return; }
    if (d.st === 'swim' && r < 0.62) { d.st = 'preen'; d.until = t + 1.4 + rnd(); return; }
    d.st = 'swim'; d.until = t + 1 + rnd() * 3;
    for (let n = 0; n < 6; n++) { const x = d.k ? MAL[0].tx + 20 + rnd() * 8 : POND[0] - 12 - rnd() * 40, y = POND[1] + d.k * 5 - 2 + Math.round(rnd() * 2 - 1); if (afloat(x, y)) { d.tx = x; d.ty = y; break; } }
    if (!d.k && MAL[1].st !== 'fly') { MAL[1].st = 'tip'; onward(MAL[1], t, 1); } };
  // A flight, in seconds from its start: a run along the water (run), out to the west climbing (out), round
  // behind the lake (arc), in low from the east (inn) and a skid to a stop (skid). The hen goes a moment after
  // the drake. It starts from wherever the duck was (ax, ay) and ends at the duck's own place.
  const FL = { run: 1.4, out: 3.4, arc: 8.6, inn: 12.1, skid: 13.3 };
  const flush = t => { for (const d of MAL) if (d.st !== 'fly') { d.st = 'fly'; d.t0 = t + d.k * 0.8; d.ax = d.x; d.ay = d.y; } };
  let malT = null, flew = null, quackAt = 20;
  function mallards(scr, ox, oy, t, e, env) {
    const dt = malT == null ? 0 : Math.max(0, Math.min(0.1, t - malT)); malT = t;
    // The event: they go up, round and down again. One met part-way through (the map was out of sight) is let go by.
    if (e) { const at = Math.round((t - e[1]) * 4); if (flew !== at) { flew = at; if (e[1] < 3) flush(t); } }
    if (BROOD.length) ducklings(scr, ox, oy, t, dt);
    const Wc = R.white[1], wet = (X, Y, c) => { if (wetAt(LAKE, X, Y)) scr.set(X - ox, Y - oy, c); }, ease = v => v * v * (3 - 2 * v);
    for (const d of MAL) {
      const k = d.k, L = [POND[0] - 6 + k * 19, POND[1] + k * 5 - 2], F = DUCK[k], u = d.st === 'fly' ? t - d.t0 : -1;
      let x = d.x, y = d.y, h = 0, bm = F.swim, dir = d.dir, moving = false;
      if (u >= 0) {
        const x1 = d.ax - 26, W = x1 - 46, E = L[0] + 80, cx = (W + E) / 2, rx = (E - W) / 2;
        dir = -1; bm = Math.floor(u * 9) & 1 ? F.down : F.up;
        if (u < FL.run) { const q = u / FL.run; x = d.ax - 26 * q * q; y = d.ay; h = 3 * q * q;
          // The run: a splash at each footfall, left behind on the water.
          for (let j = 1; j <= 5; j++) { const qj = q - j * 0.07; if (qj > 0) wet(Math.round(d.ax - 26 * qj * qj), Math.round(y) + (j & 1), j < 3 ? Wc : R.water[4]); } }
        else if (u < FL.out) { const q = (u - FL.run) / (FL.out - FL.run); x = lerp(x1, W, q); y = lerp(d.ay, L[1], ease(q)); h = lerp(3, 24, ease(q)); }
        else if (u < FL.arc) { const q = (u - FL.out) / (FL.arc - FL.out), an = Math.PI * (1 + q); x = cx + rx * Math.cos(an); y = L[1] + 30 * Math.sin(an); h = 24 + 12 * Math.sin(Math.PI * q) + 4 * q; dir = 1; }
        else if (u < FL.inn) { const q = (u - FL.arc) / (FL.inn - FL.arc); x = L[0] + 80 * (1 - q) * (1 - 0.35 * q); y = L[1]; h = 28 * Math.pow(1 - q, 1.7); }
        else if (u < FL.skid) { const q = (u - FL.inn) / (FL.skid - FL.inn); x = L[0] - 10 * (1 - (1 - q) * (1 - q)); y = L[1]; bm = q < 0.4 ? F.up : F.swim;
          // The skid: spray thrown up behind and to both sides, less as it slows.
          for (let j = 0; j < 14; j++) if (hash(j, Math.floor(u * 12), 7340 + k) > q) wet(Math.round(x) + 6 + j, L[1] + ((j & 1) ? 1 : -1) * (1 + (j >> 2)) - (j < 4 ? 1 : 0), Wc); }
        else { d.st = 'swim'; d.x = d.tx = x = L[0] - 10; d.y = d.ty = y = L[1]; d.dir = -1; d.until = t + 2 + rnd() * 2; bm = F.swim; }
      } else if (d.st !== 'fly') {
        if (d.st === 'swim') { const dx = d.tx - d.x, dy = d.ty - d.y, far = Math.hypot(dx, dy);
          if (far > 0.4) { const v = Math.min(far, 2.6 * dt); d.x += dx / far * v; d.y += dy / far * v; if (Math.abs(dx) > 0.3) d.dir = dx < 0 ? -1 : 1; moving = true; } else if (t >= d.until) onward(d, t); }
        else if (t >= d.until) onward(d, t);
        x = d.x; y = d.y; dir = d.dir; bm = d.st === 'tip' ? F.tip[Math.floor(t * 3) & 1] : d.st === 'preen' ? F.preen : F.swim;
      }
      const up = Math.round(h), X = Math.round(x), Y = Math.round(y), sx = X - ox, sy = Y - up - oy, seen = inView(scr, sx, sy, 8);
      d.px = X; d.py = Y - up;
      if (seen && !up && !covered(sx, sy)) saw('ducks');
      // What is heard: wings on the water as they go up, the splash as the drake comes down, and a quack from the
      // hen once both are settled. On the water the drake quacks now and then.
      if (u >= 0) { const ear = hearAt(scr, sx, sy); if (!k) { sound(env, 'ducks', d.t0, 'slap', ear, sx, sy); if (u >= FL.inn) sound(env, 'ducks2', d.t0, 'splash', ear, sx, sy); } else if (u >= FL.skid - 0.2) sound(env, 'ducks3', d.t0, 'quack', ear, sx, sy); }
      else if (!k && seen && t >= quackAt) { env.sfx('quack', 1, sx, sy); quackAt = t + 16 + rnd() * 16; }
      if (!up && !(u >= 0 && u < FL.inn)) {
        // On the water: its own dark reflection under it, a ring round a duck that has tipped up, and a wake that
        // opens behind one that is paddling.
        for (let i = -6; i <= 5; i++) if (d.st !== 'tip' || Math.abs(i) < 4) wet(X + i * dir, Y + 1, R.water[1]);
        if (d.st === 'tip') { for (const [i, j] of [[-6, 0], [6, 0], [-5, 1], [5, 1], [-3, 2], [0, 2], [3, 2], [-5, -1], [5, -1]]) wet(X + i, Y + j, (i + Math.floor(t * 2)) & 1 ? Wc : R.water[4]); }
        else if (moving) { const b = -dir, f = Math.floor(t * 3) & 1; for (const [i, j, c] of f ? [[9, 1, Wc], [11, 2, R.water[4]], [13, 3, R.water[4]], [10, -2, R.water[4]], [12, -3, R.water[4]]] : [[10, 1, R.water[4]], [12, 2, Wc], [9, -2, Wc], [11, -3, R.water[4]]]) wet(X + i * b, Y + j, c); }
      }
      // Low over the water its shadow runs under it.
      if (up > 0 && up < 14) for (let i = -4; i <= 4; i++) wet(X + i, Y + 1, R.water[1]);
      scr.put(bm, sx, sy, dir < 0);
    }
  }

  // The hen's four ducklings (round 8, L14; TJ: on every visit). Each paddles after the one in front of it, the
  // first after her, to a spot just behind whichever way that one faces, so they keep a line in her wake. They
  // cannot fly: while she is up they bunch on the water where they were and wait, and once she is down they
  // paddle over and fall in behind her again. Redrawn after pictures (round 8, M8; design/art/R8-M8/): a mallard's
  // young, not a yellow chick. The round head is nearly the size of the body, under a dark cap, with a yellow face
  // and a dark line through the eye; the back is dark brown down to a stub of a tail, the breast yellow. Three
  // poses: head up; head stretched forward as it paddles hard; and dabbling, head under and tail tipped up. Each of
  // the four has the yellow spots on its back in its own places, so the brood is four birds and not one stamp. The
  // dark edge is on the east side only; each is made for both ways it can face, so the shade stays on the east.
  const CHICK = (() => {
    const A = { swim: ['...KKK.', '..dkeYB', 'DdDdYY.', '.DDDSy.'], low: ['.......', '..dKKK.', 'DdDkeYB', '.DDDSY.'], dab: ['.k.....', '.KdDd..', '..DDDd.', '...DDSy'] };
    const P = { K: R.wood[1], k: R.wood[0], D: R.wood[1], d: R.wood[2], S: R.yellow[0], Y: R.yellow[1], y: R.yellow[0], e: INK, B: R.fur[1] };
    // Where each one's back spots are (x, row), on the back's brown in every pose.
    const SPOT = [[[1, 3]], [[2, 2]], [[1, 2], [3, 3]], []];
    const make = (rows, west, k) => { const w = rows[0].length, h = rows.length, bm = new BM(w + 1, h); bm.ox = 3; bm.oy = h - 1;
      rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = SPOT[k].some(s => s[0] === x && s[1] === y) && (ch === 'D' || ch === 'd') ? R.yellow[0] : P[ch]; if (c) bm.set(west ? w - 1 - x : x, y, c); }));
      // The shaded side: the pixel east of each row's last, but not past the bill, which would make it twice as long.
      for (let y = 0; y < h; y++) for (let x = w - 1; x >= 0; x--) if (bm.get(x, y)) { if (bm.get(x, y) !== P.B) bm.set(x + 1, y, INK); break; }
      return bm; };
    return [0, 1, 2, 3].map(k => ({ swim: [make(A.swim, true, k), make(A.swim, false, k)], low: [make(A.low, true, k), make(A.low, false, k)], dab: [make(A.dab, true, k), make(A.dab, false, k)] }));
  })();
  // How far behind her each one's place is, along the way she faces: the first clears her tail, and the spacing
  // is not even. NUDGE: a row up or down, so the line is not ruled. Where the line meets the shore it coils (BEND):
  // a place nearer her, a few rows to one side or the other, as [share of the way back, rows].
  const BEHIND = [12, 20, 27, 36], NUDGE = [0, 1, 0, -1], BEND = [[1, 0], [0.8, 4], [0.8, -4], [0.55, 5], [0.55, -5], [0.3, 6], [0.3, -6], [-0.1, 6], [-0.1, -6]];
  // Bunched while she is up, as [across, rows] from the middle of where they were, each facing its own way.
  const HUDDLE = [[-5, -2], [4, -2], [-1, 2], [8, 2]], HFACE = [1, -1, 1, -1];
  const brood = (x, y) => { const X = Math.round(x), Y = Math.round(y); return wetAt(LAKE, X - 3, Y) && wetAt(LAKE, X, Y) && wetAt(LAKE, X + 3, Y) && wetAt(LAKE, X, Y + 1); };
  // Each one's place: behind her, or the first place of the coil (BEND) that is open water and clear of her and of
  // the places already given out (a duckling is 8 across and 4 high, she is 17 by 7). PICK[k] is which place of the
  // coil duckling k has (-1: none), and AT[k] where it was when chosen. The choice is made again only when she has
  // moved a pixel since, turned, or come to rest (round 8, K6: made on every frame it cost some 36 small arrays and
  // as many closures); in between, each place moves with her as she paddles (toX, toY), as it did when made every frame.
  const AT = [[0, 0], [0, 0], [0, 0], [0, 0]], PICK = [-1, -1, -1, -1];
  const roomy = (x, y, H, k) => { if (Math.abs(x - H.x) < 12 && Math.abs(y - H.y) < 5) return false; for (let i = 0; i < k; i++) if (PICK[i] >= 0 && Math.abs(x - AT[i][0]) < 8 && Math.abs(y - AT[i][1]) < 4) return false; return true; };
  const toX = (H, k) => H.x - H.dir * BEHIND[k] * BEND[PICK[k]][0], toY = (H, k) => H.y + NUDGE[k] + BEND[PICK[k]][1];
  let atX = NaN, atY = NaN, atDir = 0;
  function places(H) {
    atX = H.x; atY = H.y; atDir = H.dir;
    for (let k = 0; k < 4; k++) { PICK[k] = -1;
      for (let b = 0; b < BEND.length && PICK[k] < 0; b++) { const x = H.x - H.dir * BEHIND[k] * BEND[b][0], y = H.y + NUDGE[k] + BEND[b][1]; if (brood(x, y) && roomy(x, y, H, k)) { AT[k][0] = x; AT[k][1] = y; PICK[k] = b; } } }
  }
  if (MAL.length) places(MAL[1]);
  const BROOD = MAL.length ? AT.map((p, k) => ({ k, x: PICK[k] >= 0 ? p[0] : MAL[1].x, y: PICK[k] >= 0 ? p[1] : MAL[1].y, dir: -1, moving: false, bx: 0, by: 0 })) : [];
  // A duckling under a point of the map: it is a mallard too, and a click on one alarms the hen, so the pair go up
  // and the brood bunches, as a click on her does.
  const pickBrood = (wx, wy) => { for (const c of BROOD) if (Math.abs(wx - c.x) <= 4 && wy >= c.y - 5 && wy <= c.y + 1) return { label: NAMES.map.mallard, wx: Math.round(c.x), wy: Math.round(c.y) - 6, act: 'duck:1' }; return null; };
  // Whether a step of duckling c to x, y lands on one ahead of it in the line that it is not already beside.
  const onto = (c, x, y) => { for (let i = 0; i < c.k; i++) { const o = BROOD[i]; if (Math.abs(o.x - x) < 8 && Math.abs(o.y - y) < 4 && !(Math.abs(o.x - c.x) < 8 && Math.abs(o.y - c.y) < 4)) return true; } return false; };
  const stepOk = (c, x, y) => brood(x, y) && !onto(c, x, y);
  const wetSet = (scr, ox, oy, X, Y, c) => { if (wetAt(LAKE, X, Y)) scr.set(X - ox, Y - oy, c); };
  // Where the hen was last frame, to tell that she has come to rest; and whether the brood was let be while the
  // lake was far out of the view.
  let waiting = false, henX = NaN, henY = NaN, away = false;
  // Where they would be by now had they been followed all along: in their places behind her, or bunched while she is up.
  const settle = (H, up) => { if (!up) places(H); for (const c of BROOD) { if (up) { c.x = c.bx; c.y = c.by; c.dir = HFACE[c.k]; } else if (PICK[c.k] >= 0) { c.x = toX(H, c.k); c.y = toY(H, c.k); c.dir = H.dir; } c.moving = false; } };
  function ducklings(scr, ox, oy, t, dt) {
    const H = MAL[1], up = H.st === 'fly';
    // With the lake well out of the view nobody sees them, so they are not stepped; they are put where they would
    // be (settle) as she goes up and as the lake comes near the view again, while still out of sight.
    const gone = LAKE.x1 < ox - 48 || LAKE.x0 > ox + scr.VW + 48 || LAKE.y1 < oy - 48 || LAKE.y0 > oy + scr.VH + 48;
    if (gone && !away) away = true; else if (!gone && away) { away = false; settle(H, up); }
    // The moment she goes up: where they bunch, round the middle of the line.
    if (up && !waiting) { if (away) settle(H, false);
      let mx = 0, my = 0; for (const c of BROOD) { mx += c.x; my += c.y; } mx /= BROOD.length; my /= BROOD.length;
      for (const c of BROOD) { const bx = mx + HUDDLE[c.k][0], by = my + HUDDLE[c.k][1], ok = brood(bx, by); c.bx = ok ? bx : c.x; c.by = ok ? by : c.y; }
      if (away) settle(H, true); }
    waiting = up;
    if (away) return;
    // Her places are worked out again when she has turned, moved a pixel since, or stopped short of a pixel.
    if (!up && (H.dir !== atDir || Math.abs(H.x - atX) >= 1 || Math.abs(H.y - atY) >= 1 || (H.x === henX && H.y === henY && (H.x !== atX || H.y !== atY)))) places(H);
    henX = H.x; henY = H.y;
    const Wc = R.white[1];
    for (const c of BROOD) {
      const has = !up && PICK[c.k] >= 0, tx = up ? c.bx : has ? toX(H, c.k) : c.x, ty = up ? c.by : has ? toY(H, c.k) : c.y;
      const dx = tx - c.x, dy = ty - c.y, far = Math.hypot(dx, dy); c.moving = false;
      // A little faster than she paddles, more when it has fallen behind; never off the open water.
      // It gives way to those ahead of it in the line: no step onto one of them, so it goes round or waits.
      if (far > 0.6) { const v = Math.min(far, (far > 10 ? 5 : 3) * dt), nx = c.x + dx / far * v, ny = c.y + dy / far * v, ys = c.y + Math.sign(dy || 1) * v;
        let gx = nx, gy = ny, go = stepOk(c, nx, ny);
        if (!go && stepOk(c, nx, ys)) { gy = ys; go = true; } else if (!go && stepOk(c, c.x, ny)) { gx = c.x; go = true; }
        if (go) { c.x = gx; c.y = gy; c.moving = v > 0.01; if (Math.abs(dx) > 0.5) c.dir = dx < 0 ? -1 : 1; } }
      else c.dir = up ? HFACE[c.k] : H.dir;
      const X = Math.round(c.x), Y = Math.round(c.y), sx = X - ox, sy = Y - oy; if (sx < -8 || sy < -6 || sx > scr.VW + 8 || sy > scr.VH + 4) continue;
      // Its reflection, and a wake when it paddles: a short V behind it that flickers.
      for (let i = -3; i <= 3; i++) wetSet(scr, ox, oy, X + i, Y + 1, R.water[1]);
      if (c.moving) { const b = -c.dir, f = (Math.floor(t * 4) + c.k) & 1; wetSet(scr, ox, oy, X + b * (5 + f), Y + 1, f ? Wc : R.water[4]); wetSet(scr, ox, oy, X + b * (6 - f), Y - 1, f ? R.water[4] : Wc); wetSet(scr, ox, oy, X + b * 7, Y + 2, R.water[4]); }
      // Stopped, it dabbles now and then, each in its own time; paddling, its head goes forward with the strokes.
      const dab = !c.moving && frac(t * 0.37 + c.k * 0.29) < 0.3, low = c.moving && frac(t * 1.7 + c.k * 0.41) < 0.4, F = CHICK[c.k], P = dab ? F.dab : low ? F.low : F.swim;
      scr.put(P[c.dir < 0 ? 0 : 1], sx, sy, false);
    }
  }

  // A tree falls far off in the rainforest: a fir that stands out of the canopy shivers, leans and goes over,
  // slowly and then all at once. Needles and dust rise where it came down, and the birds of that wood go up.
  function treefall(scr, ox, oy, n, s, env) {
    const [fx, fy] = spot(n, 7350), dir = hash(n, 2, 7350) < 0.5 ? -1 : 1, seen = inView(scr, fx - ox, fy - oy - 10, 8), DOWN = 3.5;
    if (seen && s > 1.7 && s < 5 && !covered(fx - ox, fy - oy - 10)) saw('treefall');
    const hx = fx - ox, hy = fy - oy - 10, ear = hearAt(scr, hx, hy);
    if (s > 0.4) sound(env, 'tree', n, 'creak', ear, hx, hy); if (s > 1.7) sound(env, 'tree2', n, 'crack', ear, hx, hy); if (s > DOWN) sound(env, 'tree3', n, 'bang', ear, hx, hy);
    if (s < DOWN) {
      const q = Math.max(0, (s - 1.7) / (DOWN - 1.7)), an = 1.54 * q * q, sn = Math.sin(an), cs = Math.cos(an), shake = s > 0.6 && s < 1.7 ? Math.round(Math.sin(s * 34) * 0.8) : 0, a = smooth(0, 0.5, s) * smooth(1.5, 1.05, an), sink = 12 * smooth(0.7, 1.5, an);
      for (const [i, j, c] of FIR) for (let h = 0; h < 2; h++) { const jj = j + h * 0.5, X = Math.round(fx + dir * jj * sn + i * cs + (j > 12 ? shake : 0)), up = jj * cs - dir * i * sn; if (up < sink || bayer(X, Math.round(fy - up)) >= a) continue; scr.set(X - ox, Math.round(fy - up) - oy, c); }
      return;
    }
    const age = s - DOWN, lx = fx + dir * 22 - ox, ly = fy - 6 - oy;
    puff(scr, lx + Math.round(age * 1.5), ly - Math.round(age * 3.2), 6 + Math.min(9, Math.round(age * 3)), smooth(5.2, 0.6, age), 7351, MOTE);
    puff(scr, lx - dir * 13, ly + 1 - Math.round(age * 2), 5 + Math.min(5, Math.round(age * 2)), smooth(3.6, 0.3, age), 7352, MOTE);
    // The birds: up out of the canopy round it, and away east in a loose flock.
    for (let k = 0; k < 9; k++) { const u = age - 0.08 * k; if (u < 0) continue; const x = Math.round(fx + (hash(k, 4, 7353) - 0.5) * 44 + u * (7 + 9 * hash(k, 1, 7354))), y = Math.round(fy - 6 - hash(k, 2, 7354) * 8 - u * (5 + 5 * hash(k, 3, 7354)) + 1.5 * Math.sin(u * 3 + k));
      if (bayer(x, y) >= smooth(5.4, 3.4, u)) continue; const up = Math.floor(u * 7 + k) & 1; scr.set(x - ox, y - oy, INK); scr.set(x - 1 - ox, y - up - oy, INK); scr.set(x + 1 - ox, y - up - oy, INK); }
  }

  // A rainbow over the meadow when a shower has passed: six bands on a bow, strongest at its top and
  // thinning to nothing before its feet reach the ground. a: how much of it shows.
  function rainbow(scr, ox, oy, a) {
    const [cx, cy, r] = ARC, W = BOW.length * 2, x0 = Math.max(0, cx - r - W - ox), x1 = Math.min(scr.VW - 1, cx + r + W - ox), y0 = Math.max(0, cy - r - W - oy), y1 = Math.min(scr.VH - 1, cy - oy);
    if (a > 0.6 && inClear(scr, cx - ox, cy - r - oy, 0)) saw('rainbow');
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const wx = x + ox, wy = y + oy, d = Math.hypot(wx - cx, wy - cy) - r; if (d < 0 || d >= W) continue; if (bayer(wx, wy) < a * 0.62 * smooth(0.08, 0.5, (cy - wy) / r)) scr.set(x, y, BOW[BOW.length - 1 - (d >> 1)]); }
  }

  // An owl calls at Dusk: two eyes in a crown and a hoot, then it lets go and glides low over the canopy on
  // pale wings to another tree, and calls again from there.
  function hoot(scr, ox, oy, n, s, env) {
    const A = spot(n, 7360), B = perchFrom(A), EYE = R.lamp[1], P = [R.snow[4], R.snow[3], R.snow[2]];
    const eyes = (x, y) => { if (frac(s * 0.45) < 0.9) { scr.set(x - 1 - ox, y - oy, EYE); scr.set(x + 1 - ox, y - oy, EYE); } scr.set(x - ox, y - oy, INK); };
    const call = (key, [hx, hy]) => sound(env, key, n, 'hoot', hearAt(scr, hx - ox, hy - oy), hx - ox, hy - oy);
    if (s > 0.3) call('hoot', A); if (s > 5.8) call('hoot2', B);
    if (s < 1.4) return eyes(A[0], A[1] - 6);
    if (s > 4.8) return eyes(B[0], B[1] - 6);
    const q = smooth(1.4, 4.8, s), x = Math.round(lerp(A[0], B[0], q)), y = Math.round(lerp(A[1], B[1], q) - 6 + 7 * Math.sin(q * Math.PI)), flap = q < 0.2 || q > 0.85 ? Math.floor(s * 6) & 1 : 0, sx = x - ox, sy = y - oy;
    if (inClear(scr, sx, sy, 4)) saw('hoot');
    // From above and behind: a broad pale back, the wings a little raised at the tips or drawn down on a beat.
    for (let i = -5; i <= 5; i++) { const d = Math.abs(i), wy = sy + (flap ? (d > 2 ? 1 : 0) : d > 3 ? -1 : 0); scr.set(sx + i, wy, P[d < 2 ? 0 : d < 4 ? 1 : 2]); if (d > 0 && d < 5) scr.set(sx + i, wy + 1, P[2]); }
    scr.set(sx, sy + 1, P[1]); scr.set(sx - 1, sy + 1, P[2]); scr.set(sx + 1, sy + 1, P[2]);
  }

  // The light at t: as it crosses to Dusk with the map (or a scene that shows the glow, round 8, L8) on screen,
  // the alpenglow starts. A map that comes back on screen at Dusk, or a page that opens at Dusk (dusk=1 turns the
  // light in its first frames), has not seen the light turn.
  function turn(t, m) { const was = mix; mix = m || 0; if (born == null) born = t; if (was <= 0.5 && mix > 0.5 && t - drawnAt < 1 && t - born > 2) start('alpenglow', t); drawnAt = t; }

  return {
    turn,
    // The sky and the part of the day the events lean on, told before any of them is asked for in a frame; and how
    // likely an event met now would be, for the checks.
    under(sky, hour) { air = sky; part = hour; }, chance,
    draw(scr, ox, oy, t, env, sky) {
      turn(t, env.mix);
      let e;
      if ((e = on('rockfall', t))) rockfall(scr, ox, oy, e[0], e[1], env);
      if ((e = on('calve', t))) calve(scr, ox, oy, e[0], e[1], env, 'calve');
      if ((e = on('tarncalve', t))) calve(scr, ox, oy, e[0], e[1], env, 'tarncalve');
      if ((e = on('pair', t))) pair(scr, ox, oy, e[0], e[1], env);
      if ((e = on('talus', t))) talus(scr, ox, oy, e[0], e[1], env);
      if ((e = on('band', t))) band(scr, ox, oy, e[0], e[1], env);
      if (MAL.length && DEBUG.animals) mallards(scr, ox, oy, t, on('ducks', t), env);
      if ((e = on('treefall', t))) treefall(scr, ox, oy, e[0], e[1], env);
      if ((e = on('hoot', t))) hoot(scr, ox, oy, e[0], e[1], env);
      // The rainbow: by its button, or as the shower clears off (the rain stops at 74 on the weather's clock). It
      // fades as the light turns to Dusk rather than going out whole at the middle of the sunset (round 8, K6).
      if (ARC && mix < 0.5) { e = on('rainbow', t); const bow = Math.max(e ? smooth(0, 4, e[1]) * smooth(EV.rainbow.dur, EV.rainbow.dur - 6, e[1]) : 0, sky ? smooth(66, 75, sky.s) * smooth(99, 88, sky.s) : 0) * smooth(0.5, 0.3, mix); if (bow > 0.02) rainbow(scr, ox, oy, bow); }
    },
    // How strong the alpenglow is now, 0 to 1. In the evening it comes up over a few seconds as the light turns
    // and holds; it goes out by climbing off the summits (climb below), not by fading. dawn: seconds since the
    // clock's sunrise began, or null when no sunrise is coming (Dusk held by its button). It comes up again over
    // the 22 seconds before sunrise and goes as the day comes.
    alpenglow(t, dawn) { const e = on('alpenglow', t); return Math.max(e ? smooth(0, 7, e[1]) : 0, dawn == null ? 0 : smooth(-22, -12, dawn) * smooth(14, 0, dawn)); },
    // How far the evening's alpenglow has climbed, 0 to 1 (round 9, E2): from CLIMB seconds in, the shadow comes up
    // the snow under it, and the lit band shrinks toward each summit until the last goes out at the end. See
    // glowLeft in weather.js for how much of a summit's band is left.
    climb(t) { const e = on('alpenglow', t); return e ? Math.min(1, Math.max(0, (e[1] - CLIMB) / (EV.alpenglow.dur - CLIMB))) : 0; },
    // How still Reflection Lake lies, 0 to 1: the wind drops over a few seconds, the water is glass, and it picks up again.
    calm(t) { const e = on('calm', t); return e ? smooth(0, 5, e[1]) * smooth(EV.calm.dur, EV.calm.dur - 5, e[1]) : 0; },
    lake: LAKE,
    // The drifting ice, drawn on the water before anything that stands in front of it. bergs: for the checks.
    ice, bergs: () => BERGS.map(b => ({ x: b.x, y: b.y, w: b.w, home: b.hx, floe: b.floe, wet: roomAt(b.l, b.x, b.y, b.w) })),
    // A duck under a point of the map (world pixels), for the name tag and a click; and the click itself: it
    // quacks, and both go up, round the lake and come down again.
    pick(wx, wy) { if (DEBUG.animals) for (const d of MAL) if (Math.abs(wx - d.px) <= 9 && wy >= d.py - 9 && wy <= d.py + 2) return { label: NAMES.map.mallard, wx: d.px, wy: d.py - 10, act: 'duck:' + d.k }; return DEBUG.animals ? pickBrood(wx, wy) : null; },
    // The ducklings, for the checks: where each is, and whether it is on open water.
    brood: () => BROOD.map(c => ({ x: c.x, y: c.y, dir: c.dir, wet: brood(c.x, c.y) })),
    click(t) { flush(t); return 'quack'; },
    ducks: () => MAL.map(d => ({ st: d.st, x: d.px, y: d.py, wet: d.st === 'fly' || afloat(d.x, d.y) })),
    // Where each happens, for the debug panel to look there first.
    where(name) {
      if (name === 'rockfall') return L.rock.length ? [L.rock[0][0], L.rock[0][1] + 20] : null;
      if (name === 'calve') return CALVE.length ? CALVE[0].slice(0, 2) : null;
      if (name === 'tarncalve') return TARNCALVE.length ? TARNCALVE[0].slice(0, 2) : null;
      if (name === 'pair') return TOWERS.length ? [TOWERS[0][0], TOWERS[0][1] + 30] : null;
      if (name === 'talus') return SCREE.length ? SCREE[0].at(SCREE[0].len / 2) : null;
      if (name === 'band') return CROSS ? CROSS.at(CROSS.len / 2) : null;
      if (name === 'calm') return LAKE ? [(LAKE.x0 + LAKE.x1) / 2, (LAKE.y0 + LAKE.y1) / 2] : null;
      if (name === 'ducks') return POND ? [POND[0] - 10, POND[1]] : null;
      if (name === 'rainbow') return ARC ? [ARC[0], ARC[1] - ARC[2] * 0.6] : null;
      if (name === 'treefall' || name === 'hoot') return FOREST.length ? FOREST[FOREST.length >> 1] : null;
      return null;
    },
    // The debug panel's start buttons. One that cannot happen now (the alpenglow by Day) says no.
    trigger(name, t) { if (!EV[name] || !EV[name].ok()) return false; start(name, t); return true; },
    // Whether its button would start it now, for the panel to grey out one that cannot happen (TJ, 25 November).
    can: name => !EV[name] || EV[name].ok(),
    names: Object.keys(EV)
  };
}
