// Timed events on the map that are not animals (E5k): tumbleweeds rolling across the sage on a gust, dust
// devils spinning up on the dry flats and a shooting star on the Dusk sky. (The float plane left in round 5,
// T12.) Where each happens comes from land.js (habitat); each runs on the
// scenes' clock, so the speed buttons work on it, and each can be started now from the debug panel.
import { TAU, smooth, lerp, hash, bayer, R, BM, outline, saw, covered } from './core.js';
import { NW } from './land.js';
import { dice } from './dice.js';

// A tumbleweed, 15 across (note 5: the 9 of round 5 was lost on the hills): a see-through ball of stems
// (art pass D11), its rim outlined in the darkest wood so it reads on the gold grass. f turns it a sixteenth.
function weed(f) {
  const b = new BM(15, 15); b.ox = 7; b.oy = 14;
  const rot = f * TAU / 16, put = (x, y, c) => { const X = Math.round(x), Y = Math.round(y); if (X >= 0 && Y >= 0 && X < 15 && Y < 15) b.set(X, Y, c); };
  // The dark hollow inside, seen through the gaps, deepest on the side away from the light.
  for (let j = 3; j <= 12; j++) for (let i = 3; i <= 12; i++) { const r = Math.hypot(i - 8, j - 8.2); if (r <= 3.4 && hash(i, j, 7103 + f) < 0.75 - r * 0.1) b.set(i, j, R.wood[r < 1.6 ? 0 : 1]); }
  // Stems: great circles round the ball at a few tilts. Two behind, broken, in shade; four in front over
  // them, lit by how they face the light. What lies between is see-through.
  const ring = (az, tl, front, k) => { for (let s = 0; s < 72; s++) {
    const t = s / 72 * TAU, x0 = Math.cos(t), y0 = Math.sin(t) * Math.cos(tl), z = Math.sin(t) * Math.sin(tl);
    if ((z > 0) !== front || (!front && hash(s >> 2, k, 7104) < 0.4)) continue;
    const a = az + rot, x = x0 * Math.cos(a) - y0 * Math.sin(a), y = x0 * Math.sin(a) + y0 * Math.cos(a), r = 5.9;
    const lit = -0.6 * x - 0.6 * y + 0.5 * z;
    put(7 + x * r, 7.2 + y * r * 0.97, !front ? R.wood[1] : lit > 0.78 ? R.wood[4] : lit > 0.2 ? R.wood[3] : R.wood[2]);
  } };
  for (let k = 0; k < 2; k++) ring(k * 1.7 + 0.9, 1.1, false, k);
  for (let k = 0; k < 4; k++) ring(k / 4 * Math.PI + 0.5 * hash(k, 1, 7101), 0.75 + 0.7 * hash(k, 2, 7101), true, k);
  outline(b, (x, y) => Math.hypot(x - 7, y - 7.2) > 5.4 ? R.wood[0] : 0);
  // Stray twigs sticking out past the rim, thin and dark, so its edge is spiky rather than round.
  for (let k = 0; k < 9; k++) { const a = (k + 0.6 * hash(k, 3, 7102)) / 9 * TAU + rot, x = Math.cos(a), y = Math.sin(a), n = 1 + (hash(k, 4, 7102) < 0.5 ? 1 : 0); for (let d = 0; d < n; d++) put(7 + x * (7 + d), 7.2 + y * (7 + d), R.wood[d ? 1 : 0]); }
  return b;
}
// A sprite seen only in part: each pixel shows where the dither is under a, so it can fade in and out.
export function blitA(scr, bm, x, y, a, flip) {
  for (let j = 0; j < bm.h; j++) for (let i = 0; i < bm.w; i++) { const c = bm.d[j * bm.w + (flip ? bm.w - 1 - i : i)]; if (!c) continue; const X = x + i, Y = y + j; if (a < 1 && bayer(X, Y) >= a) continue; scr.set(X, Y, c); }
}

// Whether a spot of the screen is well inside it, m from every edge: what counts as seen (round 8, F2).
export const inView = (scr, x, y, m = 8) => x >= m && y >= m && x < scr.VW - m && y < scr.VH - m;
// How loud a thing at a spot of the view is heard, 0 to 1 (round 9, C6): all of it in the view, and past the view's
// edge quieter the farther off, falling away to nothing a quarter of a view's width out, so what is about to come
// into sight is heard first and what is farther off stays silent.
export const hearAt = (scr, x, y) => { const d = Math.hypot(Math.max(0, -x, x - scr.VW), Math.max(0, -y, y - scr.VH)), far = scr.VW / 4; return d >= far ? 0 : (1 - d / far) ** 2; };
// Inside the view and clear of the page's own panels (round 8, H10): what counts as seen for the kiosk's board.
export const inClear = (scr, x, y, m = 8) => inView(scr, x, y, m) && !covered(x, y);

// The lenticular cloud (E3): a stack of smooth lenses standing still over Mount Monolith's summit, the
// sign of a strong wind up high. It forms over fifteen seconds, sits half a minute, thins and is gone,
// and the sky stays clear for half a minute before the next (E5a: loops are quick). The first starts
// forming five seconds after the page opens. Its clock lives here, not in a scene, so that the map and
// the lake scene show the same cloud at the same moment, and a start from the debug menu in either
// starts both. lens=<seconds> in the address starts it that far into its cycle, for screenshots.
export const LENS = { cycle: 90, form: 15, sit: 45, gone: 60, ahead: typeof location !== 'undefined' ? +(/[?&]lens=([\d.]+)/.exec(location.search) || [])[1] || 0 : 0 };
const lensPhase = t => (((t + LENS.ahead + LENS.cycle - 5) % LENS.cycle) + LENS.cycle) % LENS.cycle, lensRound = t => Math.floor((t + LENS.ahead + LENS.cycle - 5) / LENS.cycle);
export const startLens = t => { LENS.ahead = (((-(t + LENS.cycle - 5)) % LENS.cycle) + LENS.cycle) % LENS.cycle; LENS.took = null; return true; };
// The squall takes the cloud (round 10, F2). One that is over the summit when the squall starts stops where it is in
// its round, thickens and turns the grey of snow cloud, sinks onto the summit, and is gone by the time the squall's
// own cloud (world.js), which comes up inside it and sinks with it, has filled out. It does not come back before its
// next round. It is kept here with the cloud's clock, so the lake scene shows the same cloud settling.
// capSink: how far down it has come s seconds after the squall began, 0 to 1. CAP_DROP: how far that is, in map pixels.
export const CAP_DROP = 18, capSink = s => smooth(0, 4.5, s);
export function takeLens(t) { const ph = lensPhase(t), n = lensRound(t); if (ph >= LENS.gone || (LENS.took && LENS.took.n === n)) return false; LENS.took = { t, n, ph }; return true; }
// Draws it with the summit at sx, sy, k times the map's size, in a picture whose top left is ox, oy.
// Drawn with the drifting clouds' white and their blue underside, lit from above.
const LAYERS = [[0, 1, 7], [-8, 0.8, 6], [-14, 0.56, 4]];
export function drawLens(scr, sx, sy, t, k = 1, ox = 0, oy = 0) {
  // s: seconds since the squall took it, 0 while none has; thick: how far it has thickened.
  const took = LENS.took && LENS.took.n === lensRound(t) ? LENS.took : null, s = took ? t - took.t : 0, thick = smooth(0, 3.5, s);
  const ph = took ? took.ph : lensPhase(t), stands = ph < LENS.form ? smooth(0, LENS.form, ph) : ph < LENS.sit ? 1 : ph < LENS.gone ? smooth(LENS.gone, LENS.sit, ph) : 0;
  const a = took ? lerp(stands, 1, smooth(0, 3, s)) * smooth(6.5, 4, s) : stands; if (a <= 0) return;
  if (a > 0.6 && inClear(scr, sx - ox, sy - oy - 9 * k, 20)) saw('lens');
  const W0 = k * 66 * (0.55 + 0.45 * Math.min(1, ph / LENS.form)) * (ph > LENS.sit ? 1 + 0.12 * (ph - LENS.sit) / (LENS.gone - LENS.sit) : 1) * (1 + 0.35 * thick), cy = sy - Math.round(9 * k) + Math.round(CAP_DROP * capSink(s) * k);
  for (const [dy, wk, T0] of LAYERS) { const w = W0 * wk, y0 = cy + Math.round(dy * k), T = T0 * k * (1 + 1.3 * thick);
    for (let x = Math.round(sx - w); x <= sx + w; x++) { const q = (x - sx) / w, th = T * Math.pow(Math.max(0, 1 - q * q), 0.7), top = Math.round(th), bot = Math.round(th * 0.3);
      for (let y = y0 - top; y <= y0 + bot; y++) { const vx = x - ox, vy = y - oy; if (vx < 0 || vy < 0 || vx >= scr.VW || vy >= scr.VH) continue;
        const edge = Math.min(1, (1 - Math.abs(q)) * 4); if (bayer(x, y) >= a * edge) continue;
        const f = (y - (y0 - top)) / Math.max(1, top + bot);
        // The squall cloud's own greys, taking it over grain by grain as it thickens.
        if (thick > 0 && bayer(x + 2, y + 3) < thick) { const g = f + 0.25 * (bayer(x + 1, y) - 0.5); scr.fb[vy * scr.VW + vx] = g < 0.36 ? R.snow[4] : g < 0.62 ? R.snow[3] : R.snow[2]; continue; }
        scr.fb[vy * scr.VW + vx] = y === y0 + bot && bot > 0 ? R.sky[3] : f > 0.45 && bayer(x + 1, y) < (f - 0.45) * 1.6 ? R.sky[4] : R.white[1]; } } }
}

// The clock of a table of timed events (shared with life.js since round 8, E2). Each entry says how long a
// slot is, when the first falls, and how long the event lasts: one happens in every slot, starting at a
// point of it the dice pick. start(k, t) is a start button: a start time of its own, which runs once and
// then gives way to the clock again. now(k, t) says which one of event k is on at t and how far into it:
// [number, seconds in], or null.
// Whether one may happen (its ok, which can read the hour or the light) is asked once, the first time it is
// met, and the answer holds to its end (round 8, K6): the hour and the light run on the world's clock, not on
// this one, and a dust devil asked on every frame popped in at full height as midday began and vanished
// whole as it ended. So each plays out whole or not at all. A start from a button was asked at the press.
// An event that leans on the sky or the hour says how likely a happening is as they stand (odds, 0 to 1; a row
// without it always happens), and is thrown for when it is first met, with dice of its own (salt; round 10, F1).
// A start from a button is never thrown for. chance(k): how likely one met now would be.
export function makeClock(EV) {
  const manual = {}, metN = {}, metOk = {}, throws = {};
  const thrown = (k, e) => (throws[k] || (throws[k] = dice(e.salt)))() < e.odds();
  return {
    start(k, t) { manual[k] = t; },
    chance(k) { const e = EV[k]; return !(e.clock || e.ok)() ? 0 : e.odds ? e.odds() : 1; },
    now(k, t) {
      const e = EV[k];
      if (manual[k] !== undefined) { const s = t - manual[k]; if (s >= 0 && s < e.dur) return [manual[k] * 7 | 0, s, true]; if (s >= e.dur) delete manual[k]; }
      const T = t - e.first + e.slot, n = Math.floor(T / e.slot), s = T - n * e.slot - (e.slot - e.dur) * 0.6 * hash(n, 1, 7110);
      if (!(n > 0 && s >= 0 && s < e.dur)) return null;
      // An event may have a rule of its own for its clock (clock), wider than the one its start button keeps to (ok).
      if (metN[k] !== n) { metN[k] = n; metOk[k] = (e.clock || e.ok)() && (!e.odds || thrown(k, e)); }
      return metOk[k] ? [n, s] : null;
    }
  };
}

export function makeEvents(W, col) {
  const { spots } = W, D = W.depth;
  const weeds = [0, 1, 2, 3].map(weed);
  // Each event's natural clock: one in every slot, starting at a point of it the dice pick. A start
  // button sets a start time of its own instead, which runs once and then gives way to the clock again.
  const EV = {
    tumble: { slot: 32, first: 12, dur: 8, ok: () => spots.tumbles.length > 0 },
    // A dust devil spins up only in the heat of midday (round 8, L7), by the hour of the world's clock. A visit starts
    // in the afternoon (the clock's evening), so a first visit saw none for about five minutes; one is let through if
    // it starts in the first minute of a visit's first evening (round 9, D5), once a visit. Its start button still
    // keeps to midday.
    devil: { slot: 55, first: 30, dur: 12, ok: () => spots.devils.length > 0 && hour === 'midday', clock: () => EV.devil.ok() || (spots.devils.length > 0 && hour === 'evening' && !eve.used && eve.from != null && eve.t - eve.from < 60) },
    star: { slot: 50, first: 20, dur: 1.1, ok: () => lastMix > 0.5 }
  };
  const { now, start } = makeClock(EV);
  let lastMix = 0, hour = null;
  // The visit's first evening: when it began (from), the time now (t), and whether its devil has come (used).
  const eve = { from: null, t: 0, used: false };
  // For the checks (round 8, K6): how many seconds into each the frame last drawn was, or -1 when none was on.
  const shown = { tumble: -1, devil: -1, star: -1 };

  // A tumbleweed rolls east about 170 pixels on a gust, bouncing, turning as it goes, and fades out.
  // How far each tumbleweed may roll before ground a land thing may not cross (collide.js) stops it.
  const rollTo = spots.tumbles.map(T => { for (let d = 0; d <= 170; d++) if (T.ys[d] == null || !col.canBe('land', T.x + d, T.ys[d], 0)) return Math.max(0, d - 2); return 170; });
  // How far along its roll it is s seconds in, and the ground's height there.
  const rollAt = (n, s) => { const T = spots.tumbles[n % spots.tumbles.length], d = Math.min(rollTo[n % spots.tumbles.length], 19 * s + 3 * Math.sin(s * 1.7)); return [T, d, T.ys[Math.round(d)]]; };
  function tumble(scr, ox, oy, n, s) {
    const [T, d, y] = rollAt(n, s);
    const hop = Math.abs(Math.sin(s * 2.7)) * 7 * (1 - s / 9), a = smooth(0, 0.6, s) * smooth(8, 6.8, s), bm = weeds[Math.floor(d / 3) & 3];
    // Its shadow on the ground, shrinking as it bounces up, then the weed over it.
    const sw = Math.round(5 - hop * 0.3); for (let i = -sw; i <= sw; i++) if (bayer(i, y) < a * 0.9) { scr.set(Math.round(T.x + d + i - ox), y - oy, R.wood[0]); if (Math.abs(i) < sw - 1) scr.set(Math.round(T.x + d + i - ox), y + 1 - oy, R.wood[1]); }
    blitA(scr, bm, Math.round(T.x + d - bm.ox - ox), Math.round(y - hop - bm.oy - oy), a); if (a > 0.6 && inClear(scr, T.x + d - ox, y - oy)) saw('tumble');
    // A puff of dust behind it each time it lands, spreading and thinning over a third of a second.
    const land = (s * 2.7 / Math.PI) % 1, puff = land < 0.3 ? 1 - land / 0.3 : 0;
    if (puff > 0) for (let k = 0; k < 7; k++) { const px = Math.round(T.x + d - 6 - k * (1.2 + 1.6 * (1 - puff)) - ox), py = y - (k & 1) - Math.round((1 - puff) * 2) - oy; if (hash(k, Math.floor(s * 10), 7104) < puff * a) scr.set(px, py, k & 2 ? R.sand[2] : R.sand[1]); }
  }
  // A dust devil spins up, wanders a little with the wind and leans with it, and falls apart. Its dust is
  // paler than the dry ground on the side toward the light and shaded on the other, so it reads as a column.
  // Round 8, L7: denser, its foot thick and pale and its shaded side darker, with bits of sage and twig
  // whirling round it, so it reads from the opening view. It casts no shadow on the ground.
  // Redrawn after pictures in round 8 (M3): the column is a stack of rounded puffs of dust of different depths,
  // thin and dense at the ground and swelling upward, the column bending from one to the next as they wind round,
  // so it twists as it spins. Each puff is pale on its west side, tan in the middle and shaded on the east,
  // with a darker seam along its foot where it sits on the puff below, and its edge thins to loose grains toward
  // the top, where dust streams off downwind. A low skirt of dust lies round its foot. The grains change five
  // times a second, never every frame, so it reads as dust and not as static.
  // Where its foot is s seconds in: it wanders about its spot and drifts east.
  const devilAt = (n, s) => { const [x0, y0] = spots.devils[n % spots.devils.length]; return [x0 + 18 * Math.sin(s * 0.45) + 3 * s, y0 + 5 * Math.sin(s * 0.6)]; };
  function devil(scr, ox, oy, n, s, t) {
    const a = smooth(0, 2.2, s) * smooth(12, 9, s), [cx, cy] = devilAt(n, s), H = 8 + 34 * a;
    if (a > 0.6 && inClear(scr, cx - ox, cy - oy)) saw('devil');
    const F = Math.floor(t * 5), spin = t * 3.2;
    // The skirt first, so the column stands in it: a low mound of dust, ragged along its top.
    const sw = Math.round(3 + 4 * a);
    for (let dx = -sw; dx <= sw; dx++) {
      const e = 1 - Math.abs(dx) / (sw + 1), h = Math.round(Math.sqrt(e) * (1 + 2.5 * a) * (0.4 + 0.9 * hash(dx >> 1, F, 7124)));
      for (let k = 0; k < h; k++) if (hash(dx, k, F + 7125) < a * (1.1 - 0.25 * k)) scr.set(Math.round(cx + dx - ox), Math.round(cy - k - oy), k === h - 1 && dx < 0 ? R.white[0] : dx > sw * 0.3 ? R.sand[1] : R.sand[2]);
    }
    // Up the column, puff by puff: each 4 to 8 rows deep, by its own dice.
    for (let j = 0, p = 0, p0 = 0; j <= H; j++) {
      while (j - p0 >= 4 + Math.floor(hash(p, 1, 7126) * 5)) { p0 += 4 + Math.floor(hash(p, 1, 7126) * 5); p++; }
      const deep = 4 + Math.floor(hash(p, 1, 7126) * 5), v = (j - p0) / (deep - 1), hk = j / H;
      const r = (1.5 + 9 * Math.pow(hk, 1.2) * (0.5 + 0.5 * a)) * (0.72 + 0.4 * Math.sin(Math.PI * Math.min(1, v * 1.15))), sway = i => Math.sin(spin + i * 2.1 + hash(i, 2, 7126) * 2), side = 0.4 * r * (sway(p) + (sway(p + 1) - sway(p)) * smooth(0, 1, v));
      const lean = hk * H * 0.22 + 1.2 * Math.sin(t * 3 + j * 0.3), y = Math.round(cy - j - oy), dens = a * (1.3 - 0.6 * hk - 2.5 * Math.max(0, hk - 0.8));
      for (let dx = -Math.ceil(r + Math.abs(side)); dx <= r + Math.abs(side); dx++) {
        const q = (dx - side) / r; if (Math.abs(q) > 1 || hash(dx + 40, j, F + 7123) > dens * (1.5 - 1.2 * q * q)) continue;
        const x = Math.round(cx + dx + lean - ox);
        scr.set(x, y, v > 0.82 && q > 0.35 && hash(p, 3, 7126) < 0.6 ? R.ochre[2] : q < -0.15 && hash(dx, j, F + 7129) < 0.75 ? (hk < 0.55 ? R.white[1] : R.white[0]) : q < 0.2 ? R.sand[2] : q < 0.6 ? R.sand[1] : R.ochre[3]);
      }
    }
    // Dust streaming off the top downwind, grains rising and drifting east and fading.
    for (let k = 0; k < 14; k++) { const u = (t * (0.6 + 0.4 * hash(k, 3, 7127)) + hash(k, 4, 7127)) % 1; if (hash(k, F, 7128) > a * (1 - u)) continue;
      scr.set(Math.round(cx + H * 0.22 + 2 + u * 14 + 4 * (hash(k, 5, 7127) - 0.5) - ox), Math.round(cy - H + 2 - u * 6 + 6 * hash(k, 6, 7127) - oy), u < 0.5 ? R.sand[2] : R.sand[1]); }
    debris(scr, ox, oy, cx, cy, H, a, t);
  }
  // Nine bits of sage and twig whirling round the column at heights of their own, a twig two pixels long.
  function debris(scr, ox, oy, cx, cy, H, a, t) {
    for (let k = 0; k < 9; k++) {
      const hk = 0.1 + 0.8 * hash(k, 1, 7140), r = 2 + 9 * hk * (0.5 + 0.5 * a), ang = t * (5 + 2 * hash(k, 2, 7140)) + k * 1.9, lean = hk * H * 0.22;
      const x = Math.round(cx + Math.cos(ang) * r + lean - ox), y = Math.round(cy - hk * H + Math.sin(ang) * r * 0.3 - oy), c = k % 3 === 0 ? R.wood[1] : R.sage[k & 1 ? 1 : 2];
      scr.set(x, y, c); if (k % 3 === 0) scr.set(x + 1, y, c);
    }
  }
  // A shooting star: a bright head and a long fading trail, about a second, drawn only over the sky. It
  // starts in the top band of whatever view is on screen, since the sky shows in a different band of
  // the map at every zoom and a star that falls out of sight is wasted.
  function star(scr, ox, oy, n, s) {
    const x0 = ox + 60 + hash(n, 2, 7130) * (scr.VW - 120), y0 = Math.max(4, oy + 6 + hash(n, 3, 7130) * 40), dir = hash(n, 4, 7130) < 0.5 ? -1 : 1, q = s / 1.1, hx = x0 + dir * 150 * q, hy = y0 + 60 * q, fade = smooth(1.1, 0.75, s);
    for (let k = 0; k < 34; k++) { const x = Math.round(hx - dir * k * 0.92), y = Math.round(hy - k * 0.37); if (y < 0 || x < 0 || x >= NW || D[y * NW + x] < 1e8) continue; if (k > 8 && bayer(x, y) >= fade * (1 - (k - 8) / 26) * 1.3) continue;
      if (!k && inClear(scr, x - ox, y - oy, 2)) saw('star');
      scr.set(x - ox, y - oy, k < 3 && fade > 0.5 ? R.white[1] : k < 12 ? R.star[2] : R.star[1]); if (k < 2) scr.set(x - ox, y - oy - 1, R.star[2]); }
  }
  return {
    draw(scr, ox, oy, t, mix, part) {
      lastMix = mix; hour = part; eve.t = t; if (part === 'evening' && eve.from == null) eve.from = t;
      let e;
      if ((e = now('tumble', t))) tumble(scr, ox, oy, e[0], e[1]); shown.tumble = e ? e[1] : -1;
      if ((e = now('devil', t))) { devil(scr, ox, oy, e[0], e[1], t); if (!e[2] && part !== 'midday') eve.used = true; } shown.devil = e ? e[1] : -1;
      if ((e = now('star', t))) star(scr, ox, oy, e[0], e[1]); shown.star = e ? e[1] : -1;
    },
    // Where a tumbleweed or a dust devil starts, for the debug panel to look there first. A shooting star
    // crosses whatever sky is in view, so it has no place.
    // A tumbleweed's start is its roll (x and the ground's height along it), so the place is the middle of the roll.
    where(name) { if (name === 'tumble') { const T = spots.tumbles[0]; return T ? [T.x + 60, T.ys[60]] : null; } return name === 'devil' && spots.devils.length ? spots.devils[0] : null; },
    // Where a tumbleweed or a dust devil is at time t while one is on, or null, for the view that follows it (round 9, C5).
    moving(name, t) {
      const e = (name === 'tumble' || name === 'devil') && now(name, t); if (!e) return null;
      if (name === 'devil') return devilAt(e[0], e[1]).map(Math.round);
      const [T, d, y] = rollAt(e[0], e[1]); return y == null ? null : [Math.round(T.x + d), y];
    },
    // The debug panel's start buttons. The shooting star only shows at Dusk, so its button says no by Day.
    trigger(name, t) {
      if (!EV[name] || !EV[name].ok()) return false;
      start(name, t); return true;
    },
    can: name => !EV[name] || EV[name].ok(),
    shown
  };
}
