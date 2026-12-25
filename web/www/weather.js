// How the side scenes show the world's weather (round 8, E1; TJ: the forest's weather and light in every
// scene). The map and the forest draw their own. What is here is laid over a part of the frame that is already
// drawn, in screen pixels, and costs nothing while its strength k is 0. What the weather is comes from
// world.js (sky): the marine layer, the squall, the map's gusts and its fair-weather clouds.
import { covered, saw, clamp, lerp, frac, hash, vnoise, bayer, glowLeft, glowCut, warmSky, SKYW, R, DAY, RAMP_OF, STEP_OF, INK, SHADE, LIGHT, veilTable, mixTable } from './core.js';

const pale = c => { const p = DAY[c] || [0, 0, 0]; return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] > 150; };
// Made when first wanted: each table takes a millisecond or two, and a clear day needs none of them.
// rain and flake: a falling thing's colour over what it crosses (rain pale over dark ground and grey over
// pale; a flake white, or the snow's own shade over snow and bright sky). veil: toward fog. grey: toward the
// blue-grey of falling snow, picked from the rock's, the snow's and the sky's colours alone (the fog's own
// table never picks a neutral grey, and turned granite green). white: toward snow.
let T = null;
const tables = () => T || (T = {
  rain: new Uint8Array(256).map((_, c) => pale(c) ? R.nebel[1] : R.fog[1]),
  flake: new Uint8Array(256).map((_, c) => pale(c) ? R.snow[1] : R.snow[4]),
  veil: [0.2, 0.38, 0.55, 0.72].map(veilTable),
  // The sky's own bands each go a few steps paler instead, so its gradient stays smooth (mixed like the rest,
  // two of them landed on one much paler colour and left a stripe across the sky).
  grey: [0.22, 0.4, 0.56, 0.7].map((a, l) => { const g = mixTable(R.snow[2], a, ['snow', 'far', 'farsnow', 'ice', 'rock', 'granite', 'nebel', 'white']).slice(), sb = R.skyband; sb.forEach((c, i) => { g[c] = sb[Math.min(sb.length - 1, i + 2 * (l + 1))]; }); return g; }),
  white: [0.3, 0.55, 0.8].map(a => mixTable(R.snow[4], a)),
  // The patches a wet face dries in: a tile of soft noise that wraps without a seam, each spot blended with the noise
  // a tile away, as the marine layer's is on the map. Asked for afresh at every pixel, it would cost a phone its frame.
  patch: new Uint8Array(PW * PH).map((_, i) => { const x = i % PW, y = (i / PW) | 0, n = (a, b) => 0.7 * vnoise(a / 15, b / 8, 175) + 0.3 * vnoise(a / 5, b / 3, 176), u = x / PW, v = y / PH;
    return 255 * ((1 - u) * (1 - v) * n(x, y) + u * (1 - v) * n(x - PW, y) + (1 - u) * v * n(x, y - PH) + u * v * n(x - PW, y - PH)); }) });
// They are made ahead, once the browser is idle after this module has arrived, which is long before he
// reaches a scene that uses them (round 8, I5: made by the first frame that wanted them, they cost that
// frame 20 to 28 ms on a phone four times slower than this machine, and it was dropped).
(typeof requestIdleCallback === 'function' ? requestIdleCallback : f => setTimeout(f, 300))(() => tables());

// How much of each weather the helpers drew in the last frame, for the browser suite (round 8, K5), as window.__light
// counts the headlamp's pixels: rain, the streaks; fog, the rows veiled or misted and the cloud sea's columns; snow,
// the flakes and the rows of a snowy veil; banner, the spindrift's streaks; shade, the rows a cloud's shadow crossed;
// wet, the pixels of wet stone, and crown, those of them in the upper half of their rock (round 10, F4); dust, the
// pixels of a squall's dusting (F8); beam, the pixels of him lit by a shaft of sun in the forest (I10).
// Numbers only: pixel.js sets them back to 0 as each frame starts, and the forest adds its own rain and fog.
export const DREW = { rain: 0, fog: 0, snow: 0, banner: 0, shade: 0, wet: 0, crown: 0, dust: 0, beam: 0 };
if (typeof window !== 'undefined') window.__weather = DREW;

// Rain: steep streaks leaning a little east, as the forest's.
export function rain(scr, t, k) {
  if (k <= 0.02) return;
  const { VW, VH, fb } = scr, S = tables().rain, n = Math.round(VW * VH / 520 * k), H = VH + 30, W = VW + 30;
  DREW.rain += n;
  for (let i = 0; i < n; i++) {
    const sp = 300 + 120 * hash(i, 1, 4070), len = 4 + (hash(i, 2, 4070) * 5 | 0), fall = t * sp / H + hash(i, 3, 4070), y0 = frac(fall) * H - 15;
    const x0 = hash(i, Math.floor(fall), 4074) * W - 15 + y0 * 0.16;
    for (let j = 0; j < len; j++) { const X = Math.round(x0 + j * 0.16), Y = Math.round(y0 + j); if (X >= 0 && Y >= 0 && X < VW && Y < VH) { const q = Y * VW + X; fb[q] = S[fb[q]]; } }
  }
}

// Rings where drops land on still water: each opens to three pixels wide and is gone. wet(x, y) says where
// the water is, and y0 to y1 are the rows it may lie in.
export function rings(scr, t, k, y0, y1, wet) {
  if (k <= 0.02 || y1 <= y0) return;
  const { VW, VH, fb } = scr, m = Math.round(VW / 5 * k), beat = Math.floor(t * 3);
  for (let i = 0; i < m; i++) {
    const age = frac(t * 3 + hash(i, 5, 4075)), c = beat - (age > frac(t * 3) ? 1 : 0), x = Math.floor(hash(i, c, 4076) * VW), y = Math.round(lerp(y0, y1, hash(i, c, 4077))), r = Math.round(age * 3);
    if (y < 0 || y >= VH || !wet(x, y)) continue;
    for (const dx of r ? [-r, r] : [0]) { const X = x + dx; if (X >= 0 && X < VW) fb[y * VW + X] = LIGHT[fb[y * VW + X]]; }
  }
}

// A veil of fog over rows y0 to y1, k from 0 to 1, dithered between its four steps; snowy: of falling snow,
// over rock, ice and sky.
export function veil(scr, k, y0 = 0, y1 = scr.VH, snowy = false) {
  if (k <= 0.01) return;
  const { VW, VH, fb } = scr, V = tables()[snowy ? 'grey' : 'veil'], L = Math.min(1, k) * V.length;
  DREW[snowy ? 'snow' : 'fog'] += Math.max(0, Math.min(VH, y1) - Math.max(0, y0));
  for (let y = Math.max(0, y0); y < Math.min(VH, y1); y++) { const row = y * VW; for (let x = 0; x < VW; x++) { const l = Math.min(V.length, Math.floor(L + bayer(x, y))); if (l > 0) fb[row + x] = V[l - 1][fb[row + x]]; } }
}

// Mist lying in a band along row y, h rows deep either way: thickest along its middle, in long drifting
// wisps with clear air between them.
export function mist(scr, t, k, y, h) {
  if (k <= 0.02) return;
  const { VW, VH, fb } = scr, V = tables().veil;
  DREW.fog += 2 * h;
  for (let r = Math.max(0, y - h); r < Math.min(VH, y + h); r++) {
    const row = r * VW, lie = 1 - Math.abs(r - y) / h, ph = r * 0.9 + t * 0.6;
    for (let x = 0; x < VW; x++) {
      const wisp = 0.55 + 0.3 * Math.sin((x + t * 4) / 37 + r * 0.21) + 0.25 * Math.sin((x - t * 2.5) / 13 + ph * 0.3), l = Math.min(V.length, Math.floor(k * lie * wisp * (V.length + 1) + bayer(x, r) - 0.5));
      if (l > 0) fb[row + x] = V[l - 1][fb[row + x]];
    }
  }
}

// The marine layer seen from above it: a sea of cloud filling the valley, its lumpy top at row `top` when it
// is all in (k = 1) and sunk to `bot` when it is gone. Drawn behind whatever stands nearer than the valley.
export function cloudSea(scr, t, k, top, bot) {
  if (k <= 0.03) return;
  const { VW, VH, fb } = scr, W = tables().white, lvl = lerp(bot, top, clamp(k * 1.3, 0, 1));
  DREW.fog += VW;
  for (let x = 0; x < VW; x++) {
    const h = Math.round(lvl + 4 * Math.sin((x + t * 1.7) / 29) + 2.5 * Math.sin((x - t * 1.1) / 11 + 2) + 1.5 * Math.sin(x / 5 + t * 0.4));
    for (let y = Math.max(0, h); y < Math.min(VH, bot); y++) {
      const d = y - h, q = y * VW + x;
      // Lit along its top, then thick and white, with the blue of its own shade in the hollows lower down.
      fb[q] = d < 1 ? R.snow[4] : d < 3 + (bayer(x, y) < 0.5 ? 1 : 0) ? R.snow[3] : W[2][(d + (x >> 2)) % 9 < 2 ? R.snow[1] : fb[q]];
    }
  }
}

// Snow in the air: flakes that fall slowly and drift with the wind (lean: 1 to the right, -1 to the left).
export function flurry(scr, t, k, lean = 1) {
  if (k <= 0.02) return;
  const { VW, VH, fb } = scr, F = tables().flake, n = Math.round(VW * VH / 380 * k), W = VW + 20, H = VH + 20;
  DREW.snow += n;
  for (let i = 0; i < n; i++) {
    const x = Math.round(((hash(i, 1, 4078) * W + lean * t * (45 + 60 * hash(i, 2, 4078)) + 5 * Math.sin(t * 2.1 + i)) % W + W) % W) - 10;
    const y = Math.round((hash(i, 3, 4078) * H + t * (20 + 30 * hash(i, 4, 4078)) + 3 * Math.sin(t * 1.3 + i * 2)) % H) - 10;
    if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
    // One in four is two pixels wide, and one in seven of those a clump of four.
    const q = y * VW + x; fb[q] = F[fb[q]]; if (i % 4 === 0 && x + 1 < VW) { fb[q + 1] = F[fb[q + 1]]; if (i % 28 === 0 && y + 1 < VH) { fb[q + VW] = F[fb[q + VW]]; fb[q + VW + 1] = F[fb[q + VW + 1]]; } }
  }
}

// Spindrift: snow the wind lifts off a crest and carries away in a plume of thin streaks that lengthen, spread
// and thin as they go. src: the spots it leaves from, as [x, y] on the screen; len: how far it carries; dir: 1
// to the right, -1 to the left.
export function spindrift(scr, t, k, src, len, dir = 1) {
  if (k <= 0.03 || !src.length) return;
  const { VW, VH, fb } = scr, F = tables().flake, n = Math.round(44 * src.length * Math.min(1, k));
  DREW.banner += n;
  for (let i = 0; i < n; i++) {
    const [sx, sy] = src[i % src.length], a = frac(t * (0.5 + 0.4 * hash(i, 1, 4079)) + hash(i, 2, 4079)), far = a * len * (0.55 + 0.45 * hash(i, 3, 4079));
    const x = Math.round(sx + dir * far), y = Math.round(sy - 1 - far * (0.34 * hash(i, 4, 4079) - 0.08) + 2 * a * Math.sin(t * 5 + i));
    if (y < 0 || y >= VH || bayer(x & 3, y & 3) < a * 1.15 - 0.25 * k) continue;
    for (let j = 0, L = 2 + Math.round(3 * a) + (i % 3); j < L; j++) { const X = x + dir * j; if (X >= 0 && X < VW) fb[y * VW + X] = F[fb[y * VW + X]]; }
  }
}

// A cloud's shadow crossing the ground between rows y0 and y1: one step darker with a ragged, dithered edge,
// leaning as the ground comes nearer. u runs from 1 (coming in at the left) to -1 (gone off the right).
export function shadow(scr, u, y0, y1) {
  const { VW, VH, fb } = scr, half = VW * 0.3, cx = VW * (0.5 - u * 0.95);
  DREW.shade += Math.max(0, Math.min(VH, y1) - Math.max(0, y0));
  for (let y = Math.max(0, y0); y < Math.min(VH, y1); y++) {
    const mid = cx + (y - y0) * 0.7, w = half * (0.8 + 0.2 * Math.sin(y / 17 + 1)), row = y * VW;
    for (let x = Math.max(0, Math.round(mid - w)); x < Math.min(VW, Math.round(mid + w)); x++) { const d = Math.abs(x - mid) / w; if (d < 0.86 || ((x + y) & 1)) fb[row + x] = SHADE[fb[row + x]]; }
  }
}

// Wet stone (round 10, F4; the lakeside's since round 8, H6), for every scene with rock in it: a step darker, speckled
// by the drops as the drizzle sets in, dark while the ground is wet, and dry again from the top down. A spot's `down`
// is how far it lies from the top of its rock (0) to its foot (1).
// wetness(sky): k, how wet the ground is; soaking, while the drizzle is still setting in.
export const wetness = sky => ({ k: sky ? sky.wet || 0 : 0, soaking: !!sky && sky.s < 40 });
// Whether the spot at x, y of the scene's own ground is wet: n, noise from 0 to 1, makes it dry in ragged patches.
export const damp = (w, x, y, salt, down, n) => (w.soaking ? hash(x, y, salt) < w.k : down + 0.6 * (n - 0.5) >= (1 - w.k) * 1.6 - 0.3);
// A drawing of a stone, marked with the row its crown is in, which is what makes wetStone() take it for one.
export const stone = bm => { let top = 0; while (top < bm.h - 1 && !bm.d.subarray(top * bm.w, (top + 1) * bm.w).some(c => c)) top++; bm.rock = top + 1; return bm; };
// The same stone a step darker, made the first time it rains on it (what lies on it, the journal, keeps its colours).
const wetBm = bm => bm.wet || (bm.wet = bm.d.map(c => RAMP_OF[c] === 'rock' ? SHADE[c] : 0));
// Wets a stone just drawn with put(bm, sx, sy, flip). x: where it stands in the scene, for its own speckle.
export function wetStone(scr, w, bm, sx, sy, flip, x) {
  if (w.k <= 0.02 || !bm.rock) return;
  const D = wetBm(bm), x0 = flip ? sx - (bm.w - 1 - bm.ox) : sx - bm.ox, y0 = sy - bm.oy, line = bm.rock - 1 + (1 - w.k) * (bm.h - bm.rock);
  for (let j = 0; j < bm.h; j++) for (let i = 0; i < bm.w; i++) { const c = D[j * bm.w + (flip ? bm.w - 1 - i : i)]; if (c && (w.soaking ? hash(i + x, j, 173) < w.k : j >= line + (bayer(i, j) < 0.5 ? 1 : 0))) { scr.set(x0 + i, y0 + j, c); DREW.wet++; if (j < (bm.rock - 1 + bm.h) / 2 - 1) DREW.crown++; } }
}
// Rock painted into a picture (a strip from side.js, or a drawing put on with blitScaled) is wet from a copy of the
// picture made once, as its scene is built: soak(s) gives s.wet, each pixel of stone a step darker and everything else
// 0. An edge that catches the light (two steps or more over what is above it, and not a speck on its own) keeps its
// colour: a dark face with its edges still bright is what makes rock look wet, where one darkened all over looked
// shaded. Worked out in every frame, for every pixel of the view, it cost a slow phone 5 ms a frame. tops: also the
// row each column of the picture begins at (s.tops), for a drawing that dries from its own skyline.
const STONY = new Uint8Array(256).map((_, c) => ['rock', 'granite', 'gold'].includes(RAMP_OF[c]) ? SHADE[c] : 0), PW = 128, PH = 64;
const LIT = new Uint8Array(256).map((_, c) => (STONY[c] ? STEP_OF[c] : 0));
export function soak(s, tops = false) {
  const d = s.d, w = s.w, out = s.wet = new Uint8Array(d.length);
  for (let i = 0, x = 0; i < d.length; i++, x = x === w - 1 ? 0 : x + 1) {
    const c = STONY[d[i]]; if (!c) continue;
    const l = LIT[d[i]]; if (i >= w && l - LIT[d[i - w]] > 1 && ((x > 0 && LIT[d[i - 1]] >= l) || (x < w - 1 && LIT[d[i + 1]] >= l))) continue;
    out[i] = c;
  }
  if (tops) s.tops = Int16Array.from({ length: w }, (_, x) => { let y = 0; while (y < s.h - 1 && !d[y * w + x]) y++; return y; });
  return s;
}
let HEADS = new Int16Array(0);
// Wets the rock of the strip s just drawn (its column camX at the left edge, its line on row baseY), down to row y1.
// top(x): the row, from that line, the rock begins at in the strip's column x, and deep: how far under that the last
// of it dries.
export function wetFace(scr, w, s, camX, baseY, y1, top, deep) {
  if (w.k <= 0.02) return;
  camX = Math.round(camX); baseY = Math.round(baseY);
  const { VW, VH, fb } = scr, D = s.wet, sw = s.w, N = tables().patch;
  if (HEADS.length < VW) HEADS = new Int16Array(VW);
  let first = 1e9; for (let x = 0; x < VW; x++) { const t = HEADS[x] = Math.round(top(camX + x)); if (t < first) first = t; }
  // No row above y0 can be wet (see damp): the patches move the drying's line by three tenths of the depth at most.
  const y0 = Math.max(0, baseY - s.up, w.soaking ? 0 : Math.floor(baseY + first + deep * ((1 - w.k) * 1.6 - 0.6))), b = Math.min(VH, y1, baseY - s.up + s.h), x0 = (camX % sw + sw) % sw;
  let wet = 0, crown = 0;
  for (let y = y0; y < b; y++) {
    const r = y - baseY, row = (r + s.up) * sw, nr = (r & (PH - 1)) * PW;
    for (let x = 0, i = y * VW, sx = x0; x < VW; x++, i++) {
      const c = D[row + sx]; if (++sx === sw) sx = 0;
      if (!c) continue;
      const down = clamp((r - HEADS[x]) / deep, 0, 1); if (!damp(w, camX + x, r, 174, down, N[nr + ((camX + x) & (PW - 1))] / 255)) continue;
      fb[i] = c; wet++; if (down < 0.5) crown++;
    }
  }
  DREW.wet += wet; DREW.crown += crown;
}
// The same for a drawing just put on with blitScaled(fb, VW, VH, bm, x, y, k): each column dries from its own top to
// the drawing's foot, and the drops and the patches are the drawing's own, so they grow with it.
export function wetScaled(scr, w, bm, x, y, k) {
  if (w.k <= 0.02) return;
  const { VW, VH, fb } = scr, D = bm.wet, T = bm.tops, bw = bm.w, bh = bm.h, N = tables().patch;
  const wd = Math.round(bw * k), h = Math.round(bh * k), x0 = Math.round(x - bm.ox * k), y0 = Math.round(y - bm.oy * k);
  let wet = 0, crown = 0;
  for (let j = Math.max(0, -y0); j < h && y0 + j < VH; j++) {
    const sj = Math.min(bh - 1, Math.floor(j / k)), row = (y0 + j) * VW + x0, nr = (sj & (PH - 1)) * PW;
    for (let i = Math.max(0, -x0); i < wd && x0 + i < VW; i++) {
      const si = Math.min(bw - 1, Math.floor(i / k)), c = D[sj * bw + si]; if (!c) continue;
      const down = (sj - T[si]) / (bh - T[si]); if (!damp(w, si, sj, 174, down, N[nr + (si & (PW - 1))] / 255)) continue;
      fb[row + i] = c; wet++; if (down < 0.5) crown++;
    }
  }
  DREW.wet += wet; DREW.crown += crown;
}

// A dusting of fresh snow (round 10, F8): what the squall leaves on the things that stand in the open at camp and on
// the walk to it, the tent and the boulders, and not on the ground. It lies inside a drawing's outline along its top,
// two pixels deep on the crown and one on the shoulders, white above and the snow's shade under, and melts from its
// edges up to the crown, a pixel at a time (after a picture of a dusted tent and boulders, R10-F-light).
// dusted(sky, calm): how much of it lies, 0 to 1, from the squall's clock in world.js (sky.dusting). Under reduced
// motion it is there whole or not at all, with no melting to watch.
export const dusted = (sky, calm) => { const k = sky ? sky.dusting || 0 : 0; return calm ? (k >= 0.5 ? 1 : 0) : k; };
// Where it lies on a drawing, found once: for each column whose top is within the upper three tenths of the drawing,
// the pixel under its outline, and on a drawing of twelve rows or more a second under that on the crown (a small stone
// with two went all white), and a third here and there, or the tent's cap ended in one clean line like a painted rim. Kept as i, j, how soon the pixel melts (0 last, 255 first) and its row in the cap.
const capOf = bm => bm.cap || (bm.cap = (() => {
  const { w, h, d } = bm, T = Array.from({ length: w }, (_, i) => { let j = 0; while (j < h && !d[j * w + i]) j++; return j; }), hi = Math.min(...T), reach = Math.max(1, Math.round((h - hi) * 0.3)), deep = h - hi >= 12 ? 2 : 1, out = [];
  for (let i = 0; i < w; i++) {
    const s = 1 - (T[i] - hi) / (reach + 1); if (T[i] >= h || s <= 0) continue;
    // Under the ink of the outline where there is one, and on the top pixel itself where there is none.
    for (let r = 0, j = T[i] + (d[T[i] * w + i] === INK ? 1 : 0); r < (s > 0.5 ? deep + (deep > 1 && hash(i >> 1, 1, 179) < 0.4 ? 1 : 0) : 1) && j < h; r++, j++) { const c = d[j * w + i]; if (c && c !== INK) out.push(i, j, Math.round(255 * ((1 - s) * 0.75 + 0.25 * r)), r); }
  }
  return Int16Array.from(out);
})());
// Dusts a drawing just put with put(bm, sx, sy, flip). x: where it stands in the scene, so that no two melt alike.
// Only where the drawing itself shows (dry, or wet from the drizzle): what stands in front of it keeps its own colours.
export function dust(scr, k, bm, sx, sy, flip, x) {
  if (k <= 0.02) return;
  const { VW, VH, fb } = scr, C = capOf(bm), x0 = Math.round(flip ? sx - (bm.w - 1 - bm.ox) : sx - bm.ox), y0 = Math.round(sy - bm.oy), top = R.snow[4], under = R.snow[3];
  let n = 0;
  for (let q = 0; q < C.length; q += 4) {
    const i = C[q], j = C[q + 1], X = x0 + (flip ? bm.w - 1 - i : i), Y = y0 + j; if (X < 0 || Y < 0 || X >= VW || Y >= VH) continue;
    // Its own dice count for more than its place, so the whole cap thins as it shrinks: by place alone nine tenths
    // of a small stone's dusting lay until the last seconds and then went at once.
    if (C[q + 2] / 255 * 0.4 + 0.6 * hash(i + x, j, 178) >= k) continue;
    const at = Y * VW + X, own = bm.d[j * bm.w + i]; if (fb[at] !== own && fb[at] !== SHADE[own]) continue;
    fb[at] = C[q + 3] || C[q + 2] > 150 ? under : top; n++;
  }
  DREW.dust += n;
}

// The map's alpenglow on a side scene's summits (round 8, L8), at the map's strength and in its colours (env.glow()
// and env.alpen), laid on as world.js lays it on the skyline. Each column's summit is the first pixel of rock, snow
// or ice from the top of the view down, and its foot is y1 (a row, or one for each column). The light is measured
// from half way between that summit and the highest within w columns, so it lies on a tower as a cap and not as a
// stripe down every notch, and reaches share of the way to the foot at full strength, wandering a little along the
// skyline. Strong, it is reported on the board when a summit it lights is clear of the panels (flip: the scene
// is drawn mirrored afterwards).
// The far ranges (2) are painted in their pale hazy steps, which the map's colours would turn all to orange, a
// stripe along the whole skyline; they take only the rose, in a band under half as deep and thinner, so the near summits glow the most.
// fin: the scene's bare rock (3) is Proficiency Peak (round 10, F6), which the map lights a step pinker than the crest
// behind it and last of all (ALPEN.fin, ALPEN.rim and ALPEN.last in world.js). Here too it gets a band of its own, from
// its own top in each column, whatever stands over it on the skyline: its sunny planes rose where the others' are
// peach, a paler rose along its rim, and nearly all of its band left until every other summit has gone out.
const SUMMIT = new Uint8Array(256).map((_, c) => ['far', 'farsnow'].includes(RAMP_OF[c]) ? 2 : ['granite', 'rock'].includes(RAMP_OF[c]) ? 3 : ['snow', 'ice', 'glac', 'serac'].includes(RAMP_OF[c]) ? 1 : 0);
let TOP = new Int16Array(0);
export function alpenglow(scr, env, y1, share, w, flip = false, fin = false) {
  const a = env.glow ? env.glow() : 0, mix = env.mix, tbl = env.alpen, q = env.climb ? env.climb() : 0;
  if (a < 0.02 || mix < 0.02 || !tbl) return;
  const { VW, fb } = scr; if (TOP.length !== VW) TOP = new Int16Array(VW);
  let lo = 1e9, hi = -1;
  for (let x = 0; x < VW; x++) { const f = typeof y1 === 'number' ? y1 : y1[x]; TOP[x] = -1; for (let y = 0, i = x; y < f; y++, i += VW) if (SUMMIT[fb[i]]) { TOP[x] = y; lo = Math.min(lo, y); hi = Math.max(hi, y); break; } }
  // The sky behind the lit summits warms with them (round 9, E3), as on the map: a level band over the highest
  // summit in view (warmSky in core.js), fading as the last summit's light goes. Hugging each summit, it read as a
  // halo.
  const sk = mix * a * glowLeft(q, 1);
  if (sk > 0) for (let x = 0; x < VW; x++) for (let y = Math.max(0, lo - SKYW), i = y * VW + x, f = typeof y1 === 'number' ? y1 : y1[x]; y < f; y++, i += VW) fb[i] = warmSky(x, y, fb[i], sk, lo);
  let seen = a <= 0.5;
  for (let x = 0; x < VW; x++) {
    const own = TOP[x]; if (own < 0) continue;
    let m = own; for (let i = Math.max(0, x - w); i <= Math.min(VW - 1, x + w); i++) if (TOP[i] >= 0 && TOP[i] < m) m = TOP[i];
    const f = typeof y1 === 'number' ? y1 : y1[x], y0 = Math.round((own + m) / 2), deep = share * a * (1 + 0.35 * (vnoise(x / 40, 2, 811) - 0.5)), H = Math.round((f - own) * deep);
    // The summit nearest the column (m) sets how high it stands, so a tower goes out whole, notches and all.
    const left = glowLeft(q, hi > lo ? (hi - m) / (hi - lo) : 1), cut = y0 + H * left, lit = H >= 1 && left > 0;
    if (!lit && !fin) continue;
    if (lit && !seen && !covered(flip ? VW - 1 - x : x, own + 4)) { seen = true; saw('alpenglow'); }
    // pk: the row the Peak begins at in this column, Hp: how deep its band is, cutP: where the shadow has come up to.
    let pk = -1, Hp = 0, cutP = 0;
    for (let y = own, i = own * VW + x, end = fin ? f : Math.min(y0 + H, f); y < end; y++, i += VW) {
      const k = SUMMIT[fb[i]]; if (!k) continue;
      if (fin && k === 3) {
        if (pk < 0) { pk = y; Hp = Math.round((f - pk) * deep); cutP = pk + Hp * tbl.last(q); }
        if (y >= pk + Hp) break;
        const d = (y - pk) / Hp; if (glowCut(x, y, cutP) && bayer(x, y) < mix * Math.pow(1 - d, 0.8) && bayer(x + 2, y + 1) < a) fb[i] = (d < 0.06 + 0.1 * bayer(x + 1, y + 3) ? tbl.rim : tbl.fin)[fb[i]];
        continue;
      }
      if (!lit || y >= y0 + H || !glowCut(x, y, cut)) continue;
      const d = (y - y0) / H * (k === 2 ? 2.2 : 1); if (d < 1 && bayer(x, y) < mix * Math.pow(1 - d, 0.8) * (k === 2 ? 0.7 : 1) && bayer(x + 2, y + 1) < a) fb[i] = tbl[k === 2 || bayer(x + 1, y + 3) < (d - 0.1) / 0.5 ? 1 : 0][fb[i]];
    }
  }
}
