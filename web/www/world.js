// The world map: the top-down view of the Trailhead and its three destinations.
import { covered, DEBUG, clamp, lerp, smooth, frac, sq, rng, hash, vnoise, fbm, bayer, R, DAY, RAMP_OF, STEP_OF, INK, SHADE, LIGHT, KIND, BM, makePath } from './core.js';
import { breeze, gustOver, askGust, veilTable, saw, glowLeft, glowCut, warmSky, SKYW } from './core.js';
import { DUSK, N, LITE, rest, restDue } from './core.js';
import { makeCloud, makeSmallSign, makeKiosk, makeLookout, makeTent, makeCampers, makeJournal, makeFlag, makeRegister } from './sprites.js';
import { speck } from './fauna.js';
import { SIGNS, NAMES, DEST_NAMES, UI } from './content.js';
import { makeCats } from './cats.js';
import { makeCritters } from './critters.js';
import { checkRules } from './rules.js';
import { makeEvents, drawLens, startLens, takeLens, capSink, CAP_DROP, inClear, hearAt } from './events.js';
import { makeLife } from './life.js';
import { makeRunner, SIDE_STRIDE, FRONT_STRIDE, cycle } from './tj.js';
import { buildTerrain, NW as WW, NH as WH, T } from './land.js';
import { LAND } from './land.js';
import { faceSnow } from './monolith.js';
import { flickerOf, flickerAt } from './flicker.js';
import { flagged, FLAG_UP } from './kiosk.js';
// How much of the bottom of the window the timeline bar covers, in page pixels: from its top edge down, measured
// from its layout once it shows (F9; 32 of its own pixels, the old guess, was a third too tall on a big window and
// let rows past the map's foot show above it). Read again only when the page is resized or the bar comes or goes.
// Photo mode hides the bar, and then nothing covers the foot of the view (round 9, B5): none.
let barAt = -1, barH = 0;
const photoOn = () => document.documentElement.classList.contains('photo');
const barCss = () => { if (photoOn()) return 0; const el = document.getElementById('bar'), up = !!el && !el.hidden && el.offsetHeight > 0, key = (innerWidth * 1e4 + innerHeight) * 2 + (up ? 1 : 0); if (barAt !== key) { barAt = key; barH = up ? innerHeight - el.offsetTop : 32 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 2); } return barH; };
// The opening frame (F5a). He stands a little below and right of the middle of what shows above the timeline
// bar (or above the junction sign on an upright phone), so the eye finds him at once (round 6, note 7). Within
// that, the frame is the one that shows the most destination names, then the largest share of each
// destination's country (each counts the same, however big). Ground under the junction sign (sign: its box
// in map pixels from the view's corner) does not count. Ties go to the frame that puts him nearest the
// middle of his window.
const OPEN_X = [0.52, 0.66], OPEN_Y = [0.56, 0.72];
function openFrame(T, boxes, names, VW, VH, WW, WH, bar, sign) {
  // Where the view's centre may be for him to stand in his window: x and y on screen are OPEN_X of the
  // width and OPEN_Y of the height left above the bar. The map's edges come first if they disagree.
  const H = VH - bar, inX = [VW / 2, WW - VW / 2], inY = [VH / 2, Math.max(VH / 2, WH - VH / 2 + bar)];
  const cxs = [T.x + VW / 2 - OPEN_X[1] * VW, T.x + VW / 2 - OPEN_X[0] * VW], cys = [T.y + VH / 2 - OPEN_Y[1] * H, T.y + VH / 2 - OPEN_Y[0] * H];
  const clampTo = (v, r) => Math.min(r[1], Math.max(r[0], v));
  const x0 = clampTo(cxs[0], inX), x1 = Math.max(x0, clampTo(cxs[1], inX)), y0 = clampTo(cys[0], inY), y1 = Math.max(y0, clampTo(cys[1], inY));
  const mx = T.x + VW / 2 - (OPEN_X[0] + OPEN_X[1]) / 2 * VW, my = T.y + VH / 2 - (OPEN_Y[0] + OPEN_Y[1]) / 2 * H;
  let best = -1, bx = T.x, by = T.y;
  for (let cy = y0; cy <= y1; cy += 3) for (let cx = x0; cx <= x1; cx += 3) {
    const ox = cx - VW / 2, oy = cy - VH / 2; let s = 0;
    for (const b of boxes) {
      if (b.x1 < b.x0) continue;
      const w = Math.max(0, Math.min(b.x1, ox + VW) - Math.max(b.x0, ox)), h = Math.max(0, Math.min(b.y1, oy + VH - bar) - Math.max(b.y0, oy));
      let a = w * h;
      if (a && sign) { const sw = Math.max(0, Math.min(b.x1, ox + sign.x1) - Math.max(b.x0, ox + sign.x0)), sh = Math.max(0, Math.min(b.y1, oy + sign.y1) - Math.max(b.y0, oy + sign.y0)); a -= sw * sh; }
      s += a / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1));
    }
    for (const n of names) { const x = n.x - ox, y = n.y - oy; if (x > 30 && x < VW - 30 && y > 12 && y < VH - bar - 8 && !(sign && x > sign.x0 - 30 && x < sign.x1 + 30 && y > sign.y0 - 8 && y < sign.y1 + 8)) s += 4; }
    s -= Math.hypot(cx - mx, cy - my) * 1e-5;
    if (s > best) { best = s; bx = cx; by = cy; }
  }
  return { x: bx, y: by };
}
// ---------------------------------------------------------------------------------------------
// The world. Pixel coordinates, x east, y south. North is up the screen, so the three
// destinations stand along the top of the meadow: the forest and Reflection Lake on the left,
// Proficiency Peak in the middle, Sideproject Spires on the right. The ground itself, every biome and
// everything rooted in it, comes from land.js; this file adds what moves and what is clicked.

// Low tide is observed when a spot of the flat it bares by the big pool is in the clear view, with no margin
// (round 8, K2: the pool's middle with a margin of -60 counted it from 60 pixels off screen). The spots are the
// pool's middle and the ground round it that the pool's own rule found bared at low water (BIG in critters.js).
function tideSeen(scr, p, ox, oy) {
  for (const [dx, dy] of [[0, 0], [-p.rx - 3, 0], [p.rx + 3, 0], [0, -p.ry - 3], [0, p.ry + 5]]) if (inClear(scr, p.x + dx - ox, p.y + dy - oy, 0)) return true;
  return false;
}
const KM = 0.008; // kilometres per pixel along a trail, for the sign's distances
const RUN = 78; // pixels a second

// ---------------------------------------------------------------------------------------------
// The scene. Built once; drawn for whichever stretch of trail (a leg) he is on.

// Everything on the map that stands still or only sways: trees, ferns, flags, signs, rocks. Kept out of
// draw(): that function is too big for the browser to optimise, and with E5b2's denser forest the
// sprite loops inside it cost about 19 ms a frame against under 4 when they run here.
// Trees have one function of their own, taking plain numbers, so it only ever sees tree parts.
function drawTree(scr, parts, x, y, clip, v, tq, ox, oy, dl, clipBlit) {
  for (let n = 0; n < parts.length; n++) {
    const part = parts[n], [wx, wy] = breeze(x + (part.lx || 0), y + part.y, tq, part.sway);
    if (clip) clipBlit(part.bm, x + part.x + wx, y + part.y + wy, v, dl); else blitRuns(scr.fb, scr.VW, scr.VH, part.bm, x + part.x + wx - ox, y + part.y + wy - oy);
  }
}
// A tree part drawn by its solid runs only (E11): zoomed out the map shows about 22,000 parts, nearly
// five million pixels a frame, many of them clear, so each bitmap's runs are found once and kept on it.
function runsOf(bm) { const r = []; for (let j = 0; j < bm.h; j++) for (let i = 0; i < bm.w; i++) { if (!bm.d[j * bm.w + i]) continue; let n = 1; while (i + n < bm.w && bm.d[j * bm.w + i + n]) n++; r.push(j, i, n); i += n; } return bm.runs = Int16Array.from(r); }
function blitRuns(fb, VW, VH, bm, sx, sy) {
  sx = Math.round(sx); sy = Math.round(sy); if (sx >= VW || sy >= VH || sx + bm.w <= 0 || sy + bm.h <= 0) return;
  const R = bm.runs || runsOf(bm), d = bm.d, w = bm.w;
  for (let r = 0; r < R.length; r += 3) { const y = sy + R[r]; if (y < 0 || y >= VH) continue; let x = sx + R[r + 1], n = R[r + 2], si = R[r] * w + R[r + 1]; if (x < 0) { si -= x; n += x; x = 0; } if (x + n > VW) n = VW - x; for (let di = y * VW + x, e = di + n; di < e; di++, si++) fb[di] = d[si]; }
}
// Everything that stands, back to front (E11). What never moves is sorted once (still); only what moves
// (mov: the animals, him, the cats, the ferry) is sorted each frame and merged in, an equal row putting
// the still thing first as the one sort over all of them did. Sorting all 6,400 cost 2.5 ms zoomed out.
function standing(still, moves, mov, out, ox, oy, VW, VH, done) {
  const seen = th => { if ((th.flag && !done[th.flag]) || (th.when && !done[th.when])) return false; if (((th.kind === 'tree' && !th.t.tree.low) || th.isTree) && !DEBUG.trees || (th.critter && !DEBUG.animals)) return false;
    const w = th.kind === 'tree' ? th.t.tree.w + 8 : th.bm.w, h = (th.kind === 'tree' ? th.t.tree.h + 10 : th.bm.h) + (th.lift || 0); return !(th.x + w < ox || th.x - w > ox + VW || th.y - h > oy + VH || th.y + 4 < oy); };
  for (const th of moves) if (seen(th)) mov.push(th);
  mov.sort((a, b) => a.y - b.y);
  out.length = 0; let k = 0;
  for (const th of still) { if (!seen(th)) continue; while (k < mov.length && mov[k].y < th.y) out.push(mov[k++]); out.push(th); }
  while (k < mov.length) out.push(mov[k++]);
}
function drawStill(scr, th, tq, ox, oy, dl, clipBlit, flags, t) {
  if (th.fern) {
    const [wx] = breeze(th.x, th.y, tq, 0.6);
    scr.blit(th.bm, th.x - th.bm.ox + wx - ox, th.y - th.bm.oy - oy);
  } else if (th.flag) {
    scr.blit(flags[Math.floor(t * 5) & 1], th.x - 2 - ox, th.y - th.lift - 15 - oy);
  } else if (th.lift) {
    scr.blit(th.bm, th.x - th.bm.ox - ox, th.y - th.lift - th.bm.oy - oy);
    if (th.rope) for (let j = 1; j < 12; j++) scr.set(th.x + Math.round(j * 0.25) - ox, th.y - 70 + j - oy, R.yellow[0]);
  } else if (th.clip) clipBlit(th.bm, th.x - th.bm.ox, th.y - th.bm.oy, th.v, dl); else scr.blit(th.bm, th.x - th.bm.ox - ox, th.y - th.bm.oy - oy);
}
// The last light on the foothills at Dusk (E5j), laid over the finished picture: warm on the hills' upper
// west faces and on the tree tops along their crests, while the valleys round them go a step darker
// first (the valleys are in the Dusk copy of the ground, below). H holds the rest of land.js's hillLight
// as a list: for each row of the map, its marked pixels' columns and values, so a frame visits only those.
function duskHills(fb, VW, VH, ox, oy, H, ground, mix, WARM) {
  const y0 = Math.max(0, -oy), y1 = Math.min(VH, WH - oy), { rows, xs, vals } = H;
  for (let y = y0; y < y1; y++) { const wy = y + oy, row = y * VW, wrow = wy * WW;
    for (let k = rows[wy], e = rows[wy + 1]; k < e; k++) { const x = xs[k] - ox; if (x < 0) continue; if (x >= VW) break; const m = vals[k], wi = wrow + xs[k], b = bayer(xs[k], wy), i = row + x;
      if (m < 16) { if (b < mix * m * 0.08) fb[i] = WARM[fb[i]]; }
      else if (fb[i] !== ground[wi] && b < mix * (m - 32) * 0.1) fb[i] = WARM[fb[i]]; } }
}
// The fog of the inversion (E5e), laid over the finished picture the way the mist is: each pixel swapped
// for its own colour seen through fog, in seven strengths and then plain white, by how thick it lies
// there (W.fog) and how much of it is in. Whatever stands (a crown, an animal) shows through two steps
// clearer than the ground under it, so the summits' trees stand out of the fog in the valleys. Only the
// sea goes wholly white. It parts round him as the mist does. G is the ground the frame was drawn from
// (GW west of the weather's edge when it is wet), to tell what stands.
function fogPass(fb, VW, VH, ox, oy, F, G, GW, wetOn, VEIL, w, here, k8, X0, X1) {
  const y0 = Math.max(0, -oy), y1 = Math.min(VH, WH - oy);
  for (let y = y0; y < y1; y++) { const wy = y + oy; if (X0[wy] < 0) continue;
    const fr = w.front + 26 * Math.sin(wy / 37 + w.n) + 14 * Math.sin(wy / 11 + 2 * w.n), xa = Math.max(X0[wy] - ox, 0), xb = Math.min(X1[wy] + 1, Math.ceil(fr + 70), VW + ox) - ox;
    const row = y * VW, wrow = wy * WW, his = here !== null && wy > here.y - 23 && wy < here.y + 3, hx = here !== null ? here.x : 0, we = wetOn ? fr : -1;
    for (let x = xa; x < xb; x++) { const wx = x + ox, f = F[wrow + wx]; if (f < 72 || (his && wx > hx - 9 && wx < hx + 9)) continue;
      const i = row + x, gate = fr + 70 - wx, under = wx < we ? GW[wrow + wx] : G[wrow + wx];
      let l = Math.floor(f * k8 * (gate >= 90 ? 1 : gate / 90) + bayer(wx, wy) - 0.5) - (fb[i] !== under ? 2 : 0); if (l <= 0) continue; if (l >= 8 && f < 230) l = 7;
      fb[i] = l >= 8 ? (hash(wx >> 4, wy >> 2, 231) > 0.74 ? R.fog[1] : R.fog[2]) : VEIL[(l - 1) * 256 + fb[i]]; } }
}
// The marine layer's deck (E5e), laid on the same way: each pixel swapped for its own colour seen through
// fog, up to the strongest veil, by how deep in the deck its spot lies (land.js's deck), how far in the
// deck is and a slow churn. Things standing in it are hidden with the ground, so the hills' trees go into
// the cloud. Behind the deck's edge only, which never reaches Reflection Lake.
function deckPass(fb, VW, VH, ox, oy, M, VEIL, CHURN, w, t, k, X0, X1) {
  const y0 = Math.max(0, -oy), y1 = Math.min(VH, WH - oy), cx = Math.floor(t * 3), cy = Math.floor(t * 1.2);
  for (let y = y0; y < y1; y++) { const wy = y + oy; if (X0[wy] < 0) continue;
    const fr = w.front + 26 * Math.sin(wy / 37 + w.n) + 14 * Math.sin(wy / 11 + 2 * w.n), xa = Math.max(X0[wy] - ox, 0), xb = Math.min(X1[wy] + 1, Math.ceil(fr + 50), VW + ox) - ox, row = y * VW, wrow = wy * WW, crow = ((wy + cy) & 63) * 128;
    for (let x = xa; x < xb; x++) { const wx = x + ox, m = M[wrow + wx]; if (m < 14) continue; const gate = fr + 50 - wx;
      let l = Math.floor(m * (70 + 1.1 * CHURN[crow + ((wx + cx) & 127)]) * k * (gate >= 60 ? 1 : gate / 60) + bayer(wx, wy) - 0.5); if (l <= 0) continue; if (l > 7) l = 7;
      fb[row + x] = VEIL[(l - 1) * 256 + fb[row + x]]; } }
}
// The drizzle under the deck: short streaks, light and steady, slanting east, over the rainforest and the
// sea behind the deck's edge. Each streak is pale over dark ground and grey over the pale deck (STREAK), so
// it shows on both. Every streak belongs to a patch of the world (RCW by RCH map pixels, one streak to a
// patch) and falls there, so the rain stays with the land under it when the view pans or zooms (T14). A
// streak starts anywhere in its patch and the one beside it, so the patches never show as a grid.
const RCW = 20, RCH = 13;
function drizzle(scr, ox, oy, t, w, F, M, frontAt, STREAK) {
  const { VW, VH, fb } = scr, gx0 = Math.max(0, Math.floor((ox - 4) / RCW) - 2), gx1 = Math.min(Math.floor((ox + VW) / RCW), Math.floor((w.front + 42) / RCW)), gy0 = Math.max(0, Math.floor((oy - 10) / RCH) - 2), gy1 = Math.min(Math.floor((oy + VH) / RCH), Math.floor(WH / RCH));
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    const id = gy * 97 + gx, life = t / 0.5 + hash(id, 3, 5149), c = Math.floor(life), q = life - c;
    if (hash(id, c, 5150) > w.rain) continue;
    const x = Math.round(gx * RCW + hash(id, c, 5151) * 2 * RCW + q * 2), y = Math.round(gy * RCH + hash(id, c, 5152) * 2 * RCH + q * 6);
    if (x < 0 || y < 0 || x >= WW || y >= WH || !(F[y * WW + x] || M[y * WW + x]) || x > frontAt(y, w)) continue;
    for (let j = 0; j < 4; j++) { const X = x + (j >> 1) - ox, Y = y + j - oy; if (X >= 0 && Y >= 0 && X < VW && Y < VH) { const k = Y * VW + X; fb[k] = STREAK[fb[k]]; } }
  }
}
// After the drizzle, while the fog lingers, a pale drop now and then falls from a crown in the rainforest.
function drip(scr, ox, oy, t, w, D, frontAt) {
  if (!D.length) return;
  for (let k = 0; k < 90; k++) {
    const life = t / 0.7 + hash(k, 1, 5160), c = Math.floor(life), q = life - c, [x, y0, foot] = D[(hash(k, c, 5161) * D.length) | 0];
    if (hash(k, c, 5162) > w.drip || x > frontAt(y0, w)) continue;
    const y = Math.round(y0 + q * q * Math.min(12, foot - y0));
    scr.set(x - ox, y - oy, q < 0.8 ? R.white[1] : R.fog[2]); if (q > 0.15 && q < 0.8) scr.set(x - ox, y - 1 - oy, R.fog[1]);
    if (q > 0.85) { scr.set(x - 1 - ox, y - oy, R.fog[1]); scr.set(x + 1 - ox, y - oy, R.fog[1]); }
  }
}
// ---- the avalanches on Mount Monolith's icefalls (E5c; all of them since round 5) ----
// The cover of snow over the icefall, drawn on the bare seracs of the ground: a pixel is covered once
// the cover has built past its own threshold (the top of the icefall first, as the spindrift settles
// from above). Before it goes, a crack opens across its top and the slab below the crack creeps down.
function coverPass(fb, VW, VH, ox, oy, A, cover, crack, creep, crackC) {
  const { AX, AY, snow, q, thr, cx, x0, x1 } = A, half = Math.max(cx - x0, x1 - cx) + 1;
  for (let j = 0; j < AX.length; j++) {
    if (thr[j] >= cover) continue;
    const x = AX[j] - ox; if (x < 0 || x >= VW) continue;
    const below = q[j] > 16, y = AY[j] - oy + (below ? creep : 0); if (y < 0 || y >= VH) continue;
    fb[y * VW + x] = crack > 0 && q[j] > 12 && q[j] <= 20 && Math.abs(AX[j] - cx) < crack * half ? crackC : snow[j];
  }
}
// The slab once it gives way: it breaks into blocks that slide off down the face's own line (ux, uy), faster
// and faster, each its own way, and comes apart into powder.
function slabPass(fb, VW, VH, ox, oy, A, a) {
  const { AX, AY, snow, ux, uy } = A, gone = smooth(0.4, 2.6, a);
  for (let j = 0; j < AX.length; j++) {
    const X = AX[j], Y = AY[j], h = hash(X >> 2, Y >> 2, 4801), off = 2 + a * a * 16 * (0.75 + 0.5 * h), y = Math.round(Y + off * uy) - oy, x = Math.round(X + off * ux + (h - 0.5) * a * 6) - ox;
    if (x < 0 || y < 0 || x >= VW || y >= VH || bayer(X, Math.round(Y + off)) < gone * (0.7 + 0.6 * h)) continue;
    fb[y * VW + x] = snow[j];
  }
}
// A round cloud of powder, lit from above: white on top, blue-grey snow shade under, with no outline so
// that puffs laid over each other merge into one billowing cloud. Used for the avalanche's cloud and the
// plume off the summit. heavy: the base of the squall's cloud, dark under (round 10, K0, after a picture,
// R10-checked/qlens-s1.png): a pale one was lost against the pale sky behind it and the snow under it.
function puffAt(fb, VW, VH, ox, oy, cx, cy, r, al, sq, heavy) {
  for (let dy = -Math.ceil(r); dy <= r * 0.7; dy++) { const y = Math.round(cy + dy) - oy; if (y < 0 || y >= VH) continue;
    for (let dx = -Math.ceil(r * sq); dx <= r * sq; dx++) { const x = Math.round(cx + dx) - ox; if (x < 0 || x >= VW) continue; const d2 = (dx * dx / (sq * sq) + dy * dy) / (r * r); if (d2 > 1 || bayer(x + ox, y + oy) >= al * (1.3 - d2)) continue;
      const f = (dy + r) / (1.7 * r) + 0.25 * (bayer(x + ox + 1, y + oy) - 0.5); fb[y * VW + x] = heavy ? (f < 0.26 ? R.snow[4] : f < 0.42 ? R.snow[2] : f < 0.72 ? R.snow[1] : R.snow[0]) : f < 0.36 ? R.snow[4] : f < 0.62 ? R.snow[3] : R.snow[2]; } }
}
// The summit squall's curtain of falling snow (round 5, T20): a haze of pale snow colours laid through a
// dither over the mountain under the cloud, thickest under the middle of the cloud and thinning to the sides
// and downward. It hangs from the cloud's base (y0) as half an oval rx wide and ry deep, leaning east with
// the wind, in slanting bands that slide down it, so it is seen to fall. (A first try with the fog's colours
// tinted the snow green.)
// (Frame time: each row is walked only between the curtain's own edges, the bands come from a table of sines
// and each column's share of the wave is worked out once a frame. Done pixel by pixel with two sines each it
// cost 3 ms.)
const SINE = new Float32Array(256).map((_, i) => Math.sin(i / 256 * 6.283185)), COLW = new Float32Array(4096);
function squallVeil(fb, VW, VH, ox, oy, cx, y0, rx, ry, den, t) {
  const ya = Math.max(0, Math.round(y0) - oy), yb = Math.min(VH, Math.round(y0 + ry) - oy), K = 256 / 6.283185, sh = t * 30, S2 = R.snow[2], S3 = R.snow[3];
  for (let x = 0; x < VW && x < 4096; x++) { const wx = x + ox; COLW[x] = (wx * 0.5 / 4.5 + 2 * Math.sin(wx / 17)) * K; }
  for (let y = ya; y < yb; y++) { const wy = y + oy, v = (wy - y0) / ry, row = y * VW, mid = cx + 0.25 * (wy - y0), half = rx * Math.sqrt(Math.max(0, 1 - v * v * 0.8)), rowW = (wy - sh) / 4.5 * K, v2 = v * v * 0.8;
    for (let x = Math.max(0, Math.ceil(mid - half) - ox), xb = Math.min(VW, Math.floor(mid + half) - ox); x < xb; x++) { const wx = x + ox, u = (wx - mid) / rx, bay = bayer(wx, wy);
      const al = den * (1 - u * u - v2) * (0.62 + 0.38 * SINE[(rowW + COLW[x]) & 255]) * 0.7; if (bay >= al) continue;
      fb[row + x] = bay < al * 0.45 ? S3 : S2; } }
}
// The flakes in it: each falls down its own line of the curtain and starts again at the cloud, drawn in a
// colour that shows on what is behind it (FLAKE: grey-blue on snow, white on rock and sky).
const FLK = 1500, FLH = new Float32Array(FLK * 3).map((_, i) => hash(Math.floor(i / 3), 1 + i % 3, 4811));
function squallFlakes(fb, VW, VH, ox, oy, FLAKE, cx, y0, rx, ry, den, t) {
  const n = Math.round(FLK * den);
  for (let k = 0; k < n; k++) { const fall = frac(FLH[3 * k + 1] + t * (0.15 + 0.1 * FLH[3 * k + 2])), wy = y0 + fall * ry, wx = cx + (FLH[3 * k] * 2 - 1) * rx * Math.sqrt(Math.max(0, 1 - fall * fall * 0.8)) + 0.25 * (wy - y0) + 2 * SINE[(t * 80 + k * 41) & 255];
    const x = Math.round(wx) - ox, y = Math.round(wy) - oy; if (x < 0 || y < 0 || x >= VW || y >= VH - 1) continue; fb[y * VW + x] = FLAKE[fb[y * VW + x]]; if (k & 1) fb[(y + 1) * VW + x] = FLAKE[fb[(y + 1) * VW + x]]; }
}
// Every waterfall and rapid moves (E8a): white water streams down it in streaks that slide down the
// screen, and at its foot the water churns. P and F: the falls' and the feet's pixels as x and y.
function whiteWater(fb, VW, VH, ox, oy, P, F, t) {
  const W1 = R.white[1], W3 = R.water[3], W4 = R.water[4], sh = t * 26;
  for (let k = 0; k < P.x.length; k++) { const sx = P.x[k] - ox, sy = P.y[k] - oy; if (sx < 0 || sy < 0 || sx >= VW || sy >= VH) continue;
    const s = frac((P.y[k] - sh) / P.p[k] + P.o[k]); fb[sy * VW + sx] = s < (P.e[k] ? 0.45 : 0.7) ? W1 : s < 0.9 ? W4 : W3; }
  const beat = Math.floor(t * 7);
  for (let k = 0; k < F.x.length; k++) { const sx = F.x[k] - ox, sy = F.y[k] - oy; if (sx < 1 || sy < 0 || sx >= VW - 1 || sy >= VH - 1) continue;
    for (let d = 0; d < 3; d++) { const h = hash(F.x[k] * 3 + d, beat, 5201); if (h < 0.45) fb[(sy + (d >> 1)) * VW + sx + (d === 1 ? 1 : d === 2 ? -1 : 0)] = h < 0.3 ? W1 : W4; } }
}

// A cloud's shadow on the ground: everything in an oval round cx, cy, rx by ry, goes a step darker, with an uneven,
// checkered edge. seed: its own shape. a: how much of it is there, 0 to 1, through a dither. Answers how many pixels it darkened.
function cloudShade(fb, VW, VH, ox, oy, cx, cy, rx, ry, seed, a) {
  const y0 = Math.max(0, Math.round(cy - ry - oy)), y1 = Math.min(VH - 1, Math.round(cy + ry - oy)), x0 = Math.max(0, Math.round(cx - rx - ox)), x1 = Math.min(VW - 1, Math.round(cx + rx - ox));
  let n = 0;
  for (let y = y0; y <= y1; y++) { const wy = y + oy, ny = (wy - cy) / ry, wave = 0.22 * Math.sin(ny * 5 + seed * 2); for (let x = x0; x <= x1; x++) {
    const nx = (x + ox - cx) / rx, d = nx * nx + ny * ny + wave * Math.sin(nx * 7 + seed);
    if ((d < 0.82 || (d < 1 && ((x + ox + wy) & 1))) && (a >= 1 || bayer(x + ox, wy) < a)) { const i = y * VW + x; fb[i] = SHADE[fb[i]]; n++; }
  } }
  return n;
}

// The rings a drop leaves, on a lake and on the sea. w, h: the patch of water each drop has to itself. life: how many
// seconds it is seen. thin: how much of the last, widest ring is missing. at: the pixels of its three steps, as dx, dy.
// The lakes are small, so theirs are two dots drawing apart. The sea is wide and full of swells, where such dots read
// as specks, so a drop there opens as a flat oval, drawn after a picture (round 10, K0; R10-checked/eringssea-s1.png):
// fewer drops, each larger and seen longer.
const LAKE_RING = { w: 7, h: 4, life: 0.5, thin: 0.4, at: [[[0, 0]], [[-1, 0], [1, 0]], [[-2, 0], [2, 0]]] };
const SEA_RING = { w: 15, h: 9, life: 0.9, thin: 0.15, at: [[[0, 0]], [[-1, -1], [0, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [0, 1], [1, 1]],
  [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [-4, -1], [-3, -1], [3, -1], [4, -1], [-5, 0], [5, 0], [-4, 1], [-3, 1], [3, 1], [4, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2]]] };
// What the rain did to the water in the last frame, for the checks: the rings' pixels it drew on the lakes and on the
// sea, and whether a fish may jump.
const WET = { rings: 0, sea: 0, fish: true };
// Rain rings on water in the box x0 to x1, y0 to y1: each drop lands in its own patch of it, a dot that opens in two
// steps, thinner and dimmer at the last, and is gone (ring: LAKE_RING or SEA_RING). k: how hard it rains. edge(y): the
// column the rain reaches in a row. wet(x, y, v, i): whether water lies there, v being the colour drawn there now and i
// its place in fb. tint(r, v): the ring's colour over v at step r, 0 to 2. Answers how many pixels it drew.
function rainRings(fb, VW, VH, ox, oy, x0, x1, y0, y1, t, k, edge, ring, wet, tint) {
  const { w, h, life, thin, at } = ring; let n = 0;
  for (let gy = Math.floor(Math.max(y0, oy) / h); gy * h <= Math.min(y1, oy + VH - 1); gy++) { const far = edge(gy * h); for (let gx = Math.floor(Math.max(x0, ox) / w); gx * w <= Math.min(x1, ox + VW - 1, far); gx++) {
    const id = gy * 311 + gx, age = t / life + hash(id, 1, 6150), c = Math.floor(age); if (hash(id, c, 6151) > k * 0.55) continue;
    const q = age - c, x = gx * w + Math.floor(hash(id, c, 6152) * w), y = gy * h + Math.floor(hash(id, c, 6153) * h), r = q < 0.3 ? 0 : q < 0.65 ? 1 : 2; if (x + 2 >= far) continue;
    for (const [dx, dy] of at[r]) { const X = x + dx, Y = y + dy, sx = X - ox, sy = Y - oy;
      if (X < x0 || X > x1 || Y < y0 || Y > y1 || sx < 0 || sy < 0 || sx >= VW || sy >= VH) continue;
      const i = sy * VW + sx, v = fb[i]; if (!wet(X, Y, v, i) || (r === 2 && hash(X + 97 * dy, c, 6154) < thin)) continue;
      fb[i] = tint(r, v); n++; } } }
  return n;
}
// Rain on the sea (round 10, F5), under the drizzle the marine layer brings, on the water between the swells. That is
// told by the colour there, so nothing that swims, floats or breaks in the sea takes one: its four darker steps, and in
// the pale shallows the fifth, which is also a swell's own colour, only where it lies two rows deep both ways, as a
// swell never does (a ring's own pale pixels, just drawn, count as that water). None opens from white on dark water:
// that many read as snow.
const DARK_SEA = new Uint8Array(256); for (let s = 0; s < 4; s++) DARK_SEA[R.sea[s]] = 1;
const shoal = c => c === R.sea[4] || c === R.sea[5];
const seaRings = (fb, VW, VH, ox, oy, S, t, k, edge) => rainRings(fb, VW, VH, ox, oy, 0, S.w - 1, S.y0, S.y0 + S.h - 1, t, k * 0.8, edge, SEA_RING,
  (x, y, v, i) => DARK_SEA[v] || (v === R.sea[4] && shoal(fb[i - 2 * VW]) && shoal(fb[i + 2 * VW])),
  (r, v) => v === R.sea[4] ? (r ? R.sea[5] : R.white[1]) : r < 2 ? R.sea[4] : LIGHT[LIGHT[v]]);
// Still water moves too (round 8, C6, TJ), drawn over the ground each frame after pictures of a calm alpine
// lake in a breeze: short level ripples that drift east and come and go, a few glints in patches where the
// light catches, now and then a gust that crosses from the west as a darker, ruffled band and wipes the
// reflection out as it goes, and in the clear lakes a fish that jumps and leaves two rings.
// L: the lakes, each with its pixels (x, y), its box, a mask of its water over that box, and the spots a
// fish can rise at. glint: how much the water glitters (less at Dusk). fish: whether the animals show.
// rain (round 8, H6): how hard it rains (k), where the weather's edge is in each row (front), and the lake
// the drizzle carries to at half strength (light: Reflection Lake, as its lakeside shows). Water in the
// rain loses its glints to the grey sky, drops open rings on it, and no fish jumps there.
function stillWater(fb, VW, VH, ox, oy, L, t, glint, fish, calmL, calm, rain) {
  const W = R.water, WHITE = R.white[1], beat = Math.floor(t * 4);
  WET.rings = 0; WET.fish = true;
  for (let n = 0; n < L.length; n++) { const l = L[n]; if (l.x1 < ox || l.x0 >= ox + VW || l.y1 < oy || l.y0 >= oy + VH) continue;
    const lake = l.kind === 'lake', w = l.x1 - l.x0 + 1, ym = (l.y0 + l.y1) / 2, edge = !rain ? -1e9 : l === rain.light ? 1e9 : rain.front(ym), rk = l.x0 >= edge ? 0 : l === rain.light ? 0.5 * rain.k : rain.k, dull = glint * (1 - rk);
    // The gust: one every 16 to 26 s, a slanted band about a third of the lake wide, patchy inside.
    const every = 16 + 10 * hash(n, 0, 6101), tg = t + every * hash(n, 1, 6101), gk = Math.floor(tg / every), gu = tg - gk * every, cross = 3.5 + w / 30, bw = Math.max(7, 0.32 * w);
    const front = gu < cross ? Math.floor(l.x0 - bw + (w + 2 * bw) * gu / cross) : null;
    for (let k = 0; k < l.x.length; k++) { const x = l.x[k], y = l.y[k], sx = x - ox, sy = y - oy; if (sx < 0 || sy < 0 || sx >= VW || sy >= VH) continue;
      // A dead calm (round 8, E2): the gusts, the ripples and the glints leave this lake patch by patch, and it lies like glass.
      if (calm > 0 && l === calmL && hash(x >> 2, y >> 1, 6140) < calm) continue;
      const i = sy * VW + sx, c = fb[i], wet = RAMP_OF[c] === 'water';
      if (front !== null) { const a = 1 - Math.abs(x + 0.7 * (y - ym) - front) / bw;
        // Ruffled water is short dashes, and they travel with the band.
        if (a > 0 && hash((x - front + (y & 1)) >> 1, y, 6104) < 1.5 * a * (0.35 + 0.65 * vnoise(x / 8, y / 2.5 + gk, 6102))) { fb[i] = lake && !wet ? (hash(x >> 1, y, 6103) < 0.25 ? W[2] : W[1]) : SHADE[c]; continue; } }
      // A ripple: a dash two or three long in a cell of four that slides east, each row at its own pace.
      const xs = x + Math.floor(t * (1.5 + (y % 3))), h = hash(xs >> 2, y, 6110 + n);
      if (h < 0.065 && (xs & 3) < 2 + (h * 1000 & 1) && frac(h * 211 + t * 0.3) < 0.55) fb[i] = lake ? (wet ? W[3] : W[2]) : LIGHT[c];
      else if (glint > 0 && hash(x, y, 6120 + beat) < (x < edge ? dull : glint) * 0.012 && vnoise(x / 13, y / 4, 6121 + n) > 0.62) fb[i] = WHITE;
    }
    if (rk > 0.05) WET.rings += rainRings(fb, VW, VH, ox, oy, l.x0, l.x1, l.y0, l.y1, t, rk, () => edge, LAKE_RING, (X, y) => l.m[(y - l.y0) * w + X - l.x0],
      (r, v) => !r ? WHITE : lake ? (r === 1 ? W[4] : RAMP_OF[v] === 'water' ? W[3] : W[2]) : r === 1 ? LIGHT[LIGHT[v]] : LIGHT[v]);
    if (rk > 0.3) WET.fish = false;
    if (!fish || !l.spots.length || rk > 0.3) continue;
    // The fish: every 9 to 20 s it leaves the water at one of the lake's spots, arcs five pixels up and six
    // along, head first up and head first down, and drops back with a splash. A ring spreads from where it
    // left and another from where it landed: pale on dark water, dark where the water is pale with the
    // mountain's reflection. The fish is a trout, brown and gold with a flash of its side, to stand off the blue.
    const fe = 9 + 11 * hash(n, 2, 6130), tf = t + fe * hash(n, 3, 6130), fk = Math.floor(tf / fe), u = tf - fk * fe; if (u > 2.6) continue;
    const s = l.spots[Math.floor(hash(n, fk, 6131) * l.spots.length)], fx0 = s % l.w + l.x0, fy0 = (s / l.w | 0) + l.y0, dir = hash(n, fk, 6132) < 0.5 ? -1 : 1, AIR = 0.6, FAR = 6 * dir;
    const on = (x, y) => { const sx = x - ox, sy = y - oy; return sx >= 0 && sy >= 0 && sx < VW && sy < VH ? sy * VW + sx : -1; }, put = (x, y, c) => { const i = on(x, y); if (i >= 0) fb[i] = c; };
    const inWater = (x, y) => x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1 && l.m[(y - l.y0) * l.w + x - l.x0];
    for (const [cx, u0] of [[fx0, 0.05], [fx0 + FAR, AIR]]) { const a = u - u0; if (a < 0 || a > 2) continue;
      for (const r of a > 0.6 ? [2 + 4.5 * a, 1 + 2.4 * a] : [2 + 4.5 * a]) { const ry = Math.max(1, 0.33 * r), N = Math.ceil(5 * r);
        for (let j = 0; j < N; j++) { const an = j / N * 6.2832, x = Math.round(cx + r * Math.cos(an)), y = Math.round(fy0 + ry * Math.sin(an)), i = inWater(x, y) && hash(x, y, 6133) > a / 2 ? on(x, y) : -1; if (i < 0) continue;
          const c = fb[i]; fb[i] = lake ? (RAMP_OF[c] === 'water' && STEP_OF[c] <= 2 ? (a < 0.7 ? WHITE : W[4]) : W[1]) : a < 0.7 ? WHITE : LIGHT[LIGHT[c]]; } } }
    if (u < AIR) { const q = u / AIR, x = fx0 + Math.round(FAR * q), y = fy0 - Math.round(5 * Math.sin(q * Math.PI)), tip = q < 0.4 ? -1 : q < 0.6 ? 0 : 1;
      put(x - 2 * dir, y - tip, R.wood[0]); put(x - dir, y - tip, R.wood[2]); put(x, y, R.dirt[3]); put(x + dir, y, R.shoe[2]); put(x + 2 * dir, y + tip, R.wood[1]);
      if (q < 0.3) { put(fx0, fy0, WHITE); put(fx0 - 1, fy0 - 1, WHITE); put(fx0 + 1, fy0 - 1, WHITE); } }
    else if (u < AIR + 0.25) { const x = fx0 + FAR; put(x, fy0, WHITE); put(x - 1, fy0 - 1, WHITE); put(x + 1, fy0 - 1, WHITE); put(x, fy0 - 2, WHITE); }
  }
}

// Made a step at a time, with a stop for the browser between the steps (rest in core.js; round 10, B9). Work asked
// for in idle time here (makeBog, and the animals' places for the hour in critters.js) can run at a stop, before the
// map is whole, so it may lean only on what was made before it was asked for.
export async function makeWorld() {
  const W = await buildTerrain(), { g: ground, spots, forestAmt } = W;
  const paths = {}; for (const k of ['lake', 'stack', 'spires', 'south', 'beach']) paths[k] = makePath({ pts: W.trails[k], stops: [] });
  // The few steps from the junction to the register's east side, where he stands to fold its front down (L2).
  { const [rx, ry] = W.spots.register; paths.register = makePath({ pts: [[T.x, T.y], [(T.x + rx + 9) / 2, (T.y + ry + 1) / 2 + 1], [rx + 9, ry + 1]], stops: [] });
    // Its points with their depth, as the trails carry, so ground nearer than him still stands in front.
    W.lines.register = [...Array(9).keys()].map(k => { const p = paths.register.at(k / 8); return [p.x, p.y, W.vAt(p.x, p.y)]; }); }
  // The colours of open lake water, with the pale ones of the mountain's reflection in it.
  const LAKEC = new Uint8Array(256); for (const k of ['water', 'ice', 'snow', 'glac', 'far']) for (const c of R[k]) LAKEC[c] = 1;
  // Shafts of light slant through the forest, and give out where the mist takes over in the west.
  const shaftMask = new Uint8Array(WW * WH);
  for (let y = 300; y < WH; y++) for (let x = 0; x < 760; x++) {
    if (!x && restDue()) await rest();
    if (forestAmt(x, y) < 0.7) continue;
    shaftMask[y * WW + x] = 4;
    const band = frac((x * 0.55 + y) / 64);
    if (band < 0.15 && vnoise((x * 0.55 + y) / 64, (y - x * 0.4) / 40, 77) > 0.42 + smooth(430, 200, x) * 0.4) shaftMask[y * WW + x] = 4 | (band < 0.05 || band > 0.1 ? 1 : 2);
  }

  // Everything that stands up, sorted by its feet each frame.
  // The last light at Dusk (D16): the tips of the Spires and of Proficiency Peak catch the sun after the
  // land below has lost it, as Mount Monolith's snow does. For each column, the top of each landmark; a
  // band below it is lit with the snow's dusk colours, one step lighter than the rock's own, thinning
  // downward through a dither. GLOW maps a colour to the snow step of the same lightness.
  await rest();
  const tipTop = [6, 7].map(k => { const top = new Int16Array(WW).fill(-1); for (let x = 0; x < WW; x++) for (let y = 0; y < WH; y++) if (W.dest[y * WW + x] === k) { top[x] = y; break; } return top; });
  // The skyline of the whole map, for the alpenglow on every other mountain (TJ, round 8): for each column the
  // first row that is not sky, then the highest of those within 48 columns either way, so the light is measured
  // down from the summit nearest each column and lies on a mountain as a cap, not as a stripe along its outline. PEAK: the colours a mountain is made of (snow, ice and rock, near and far), so
  // the forested foothills on the skyline stay dark.
  const skyTop = new Int16Array(WW).fill(-1), PEAK = new Uint8Array(256).map((_, c) => ['snow', 'farsnow', 'far', 'ice', 'glac', 'serac', 'granite', 'rock', 'white', 'ash', 'mauve'].includes(RAMP_OF[c]) ? 1 : 0);
  for (let x = 0; x < WW; x++) for (let y = 0; y < 330; y++) { const k = RAMP_OF[ground[y * WW + x]]; if (k !== 'sky' && k !== 'skyband') { skyTop[x] = y; break; } }
  // tall: how far each column's mountain reaches down from the sky, to where its snow and rock give way to trees,
  // so the light can cover the same share of a tall mountain as of a small one.
  const skyOwn = skyTop.slice(), tall = new Int16Array(WW);
  { const own = skyOwn; for (let x = 0; x < WW; x++) { let m = 999; for (let i = Math.max(0, x - 48); i <= Math.min(WW - 1, x + 48); i++) if (own[i] >= 0 && own[i] < m) m = own[i]; skyTop[x] = own[x] < 0 ? -1 : m; } }
  for (let x = 0; x < WW; x++) { if (skyTop[x] < 0) continue; let y = skyOwn[x], miss = 0; while (y < WH - 1 && miss < 8) { y++; miss = PEAK[ground[y * WW + x]] ? 0 : miss + 1; } tall[x] = y - 8 - skyTop[x]; }
  { const t = tall.slice(); for (let x = 0; x < WW; x++) { let m = 0; for (let i = Math.max(0, x - 48); i <= Math.min(WW - 1, x + 48); i++) m = Math.max(m, t[i]); tall[x] = m; } }
  // How deep the skyline's alpenglow reaches in each column at its strongest (see the draw).
  const glowH = Float32Array.from(tall, (h, x) => Math.max(84, 0.25 * h) * (1 + 0.35 * (fbm(x / 40, 2, 811, 3) - 0.5)));
  // How high each summit stands, 0 to 1, for the order the evening's alpenglow goes out in (round 9, E2): by how
  // near the top of the map the summit nearest each column is, so Mount Monolith goes last. (tall would not do: the
  // long rock faces in the east reach furthest down.) The towers' tips are ranked on the same scale (TIP_R).
  let skyLo = 1e9, skyHi = 0; for (let x = 0; x < WW; x++) if (skyTop[x] >= 0) { skyLo = Math.min(skyLo, skyTop[x]); skyHi = Math.max(skyHi, skyTop[x]); }
  const rankAt = y => skyHi > skyLo ? Math.min(1, Math.max(0, (skyHi - y) / (skyHi - skyLo))) : 1;
  const glowR = Float32Array.from(skyTop, y => rankAt(y));
  // The warm light on the hills: only the lit half of each colour (the sunny side of a crown, the lit
  // tips of the canopy) turns to ochre, so by Dusk the faces glint rust while the shade between stays
  // blue and the trees keep their shapes. Ink, water, sky and lit glass keep theirs.
  const WARM = new Uint8Array(256).map((_, c) => { const r = c && R[RAMP_OF[c]], k = RAMP_OF[c]; if (!r || c === INK || KIND[c] === 4 || k === 'sky' || k === 'lamp' || k === 'water') return c; const f = STEP_OF[c] / Math.max(1, r.length - 1); return f < 0.5 ? c : R.ochre[f < 0.8 ? 2 : 3]; });
  // The valleys round the hills go a step darker at Dusk, through a dither. That never changes, so it is
  // done once, in a copy of the ground drawn instead of it once the light is half gone; done each frame
  // it cost 2 ms.
  // Made the first time Dusk is drawn (M3), so a visit by Day never pays for it.
  let groundDuskC = null;
  const groundDusk = () => { if (groundDuskC) return groundDuskC; const groundDusk = groundDuskC = ground.slice(); for (let i = 0; i < ground.length; i++) { const m = W.hillLight[i]; if (m >= 16 && m < 32 && bayer(i % WW, (i / WW) | 0) < (m - 16) * 0.05) groundDusk[i] = SHADE[ground[i]]; } return groundDuskC; };
  let gNow = ground;
  const keep = m => m && (m < 16 || m >= 32);
  await rest();
  const HLIT = (() => { const M = W.hillLight, rows = new Int32Array(WH + 1); let n = 0; for (let i = 0; i < M.length; i++) if (keep(M[i])) n++;
    const xs = new Int16Array(n), vals = new Uint8Array(n); n = 0;
    for (let y = 0; y < WH; y++) { rows[y] = n; for (let x = 0; x < WW; x++) { const m = M[y * WW + x]; if (keep(m)) { xs[n] = x; vals[n++] = m; } } } rows[WH] = n; return { rows, xs, vals }; })();
  const TIP_H = [26, 34], TIP_R = tipTop.map(top => rankAt(Math.min(...Array.from(top).filter(y => y >= 0)))), GLOW = new Uint8Array(256).map((_, c) => { const r = c && R[RAMP_OF[c]]; if (!r) return c; const k = Math.min(R.snow.length - 1, Math.round((STEP_OF[c] + 1) / r.length * (R.snow.length - 1)) + 1); return R.snow[k]; });
  // The alpenglow's colours, after pictures of it (R8-E2): at the tips the rock's lit steps go to orange and its shade
  // to dusky rose; below them, lit rock to peach, half-lit to rose and shade to dusky rose. All are colours with a
  // Dusk of their own (the lamp's orange, the snow's evening steps): a ramp without one goes dark at Dusk.
  const lit3 = to => new Uint8Array(256).map((_, c) => { const r = c && R[RAMP_OF[c]]; if (!r || c === INK) return c; const f = STEP_OF[c] / Math.max(1, r.length - 1); return to[f > 0.5 ? 0 : f > 0.2 ? 1 : 2]; });
  const ALPEN = [[R.lamp[0], R.ochre[3], R.snow[1]], [R.snow[3], R.snow[2], R.snow[1]]].map(lit3);
  // Proficiency Peak's granite (round 10, F6) glows a step pinker than the crest behind it: where the crest's lit rock
  // is peach the Peak's sunny planes are rose, their palest grains a paler rose, and its shaded planes are dusky, so
  // they still part. Along its edge the light is a paler rose and not the other tips' orange (after a picture of a fin
  // at sunset, R10-F-light: pink to its rim, the crest behind it keeping the warm edges). fin: the planes' table;
  // rim: the edge's; last: how much of its lit band is left as the glow climbs, which is most of it until every other
  // summit's has gone. The larch basin lights its Peak with the same three.
  ALPEN.fin = lit3([R.farsnow[0], R.snow[1], R.snow[0]]); ALPEN.fin[R.gold[6]] = R.farsnow[1];
  ALPEN.rim = lit3([R.farsnow[1], R.farsnow[0], R.snow[1]]);
  ALPEN.last = q => 1 - q ** 6;
  // The crests' snow (round 10, F7), in their cirques and down their couloirs, takes the glow a step pinker than the
  // rock round it: pink where the rock goes orange or peach, and rose in its own shade, so the gullies show as lines
  // of pink for the minute (after a picture of couloirs at sunset, R10-F-light). It used to take the rock's colours
  // and was lost in them. Each step of the snow keeps a colour of its own, or a cirque's lit and shaded snow would
  // run into one flat patch. Mount Monolith's snow is its painted picture's and glows as it did.
  ALPEN.snow = new Uint8Array(256).map((_, c) => c); [R.snow[1], R.snow[1], R.farsnow[0], R.ice[4], R.farsnow[1]].forEach((to, k) => { ALPEN.snow[R.snow[k]] = to; });
  const SNOWY = new Uint8Array(256).map((_, c) => (RAMP_OF[c] === 'snow' ? 1 : 0));
  // The skyline's alpenglow on one pixel of the map (see the draw): the colour it paints over c there, or c. A function
  // of the pixel, so Reflection Lake's mirror can ask it of Monolith's snow out of view (round 9, E3).
  const skyGlowAt = (x, y, c, glow, climb, mix) => {
    if (skyTop[x] < 0 || !PEAK[c] || W.dest[y * WW + x] >= 6) return c;
    const y0 = Math.round((skyTop[x] + skyOwn[x]) / 2), H = Math.round(glowH[x] * glow), cut = y0 + H * glowLeft(climb, glowR[x]);
    if (y < y0 || y >= y0 + H || !glowCut(x, y, cut)) return c;
    const d = (y - y0) / H;
    return bayer(x, y) < mix * Math.pow(1 - d, 0.8) && bayer(x + 2, y + 1) < glow ? (SNOWY[c] && !LAND.painted[y * WW + x] ? ALPEN.snow : ALPEN[bayer(x + 1, y + 3) < (d - 0.1) / 0.5 ? 1 : 0])[c] : c;
  };
  // The lenticular cloud (E3) over Mount Monolith's summit: its clock and its drawing are in events.js,
  // shared with the lake scene.
  const lenticular = (scr, ox, oy, t) => drawLens(scr, spots.summit[0], spots.summit[1], t, 1, ox, oy);
  // The serac fall (E4): every 40 to 50 seconds, the first about 15 seconds after the page opens (E5a), a block of ice breaks off one of the icefalls (spots.seracs),
  // tumbles down the slope under it with a puff of powder following and spreading, and a low rumble comes
  // a moment later, as sound would from that far off. Never twice running from the same place, and never
  // from a face of Mount Monolith that is still under snow (round 5, T11): each fall picks, as it starts,
  // among the spots on bare ice.
  // serac=<seconds> in the address starts the clock that far on, for screenshots.
  const SER = spots.seracs; let serAhead = typeof location !== 'undefined' ? +(/[?&]serac=([\d.]+)/.exec(location.search) || [])[1] || 0 : 0; const SLOT = 40;
  let serPick = { n: -1, k: -1 };
  const bareSer = () => SER.map((_, k) => k).filter(k => serFace[k] < 0 || FACE[serFace[k]].cover <= 0.5);
  // The fall the start button asks for, from where the button sends the view first (round 8, K5: the view went to
  // the first spot on Monolith, under snow, while the block fell on the Spires): the first spot on bare ice that
  // is not the last to have fallen, or -1 when there is none.
  const serNow = () => { const ok = bareSer(), pool = ok.length > 1 ? ok.filter(k => k !== serPick.k) : ok; return pool.length ? pool[0] : -1; };
  const serAt = n => { if (serPick.n === n) return serPick.k; const ok = bareSer(), pool = ok.length > 1 ? ok.filter(k => k !== serPick.k) : ok;
    serPick = { n, k: pool.length ? pool[Math.floor(hash(n, 2, 4741) * pool.length)] : -1 }; return serPick.k; };
  let rumbled = -1;
  function seracFall(scr, ox, oy, t, env) {
    if (SER.length < 2) return;
    const T = t + serAhead + SLOT - 15, n = Math.floor(T / SLOT), a = T - n * SLOT - 10 * hash(n, 3, 4741); if (a < 0 || a > 4.5) return;
    const sk = serAt(n); if (sk < 0) return;
    const [sx, sy] = SER[sk], fall = 40, path = q => [sx + Math.round(2 * Math.sin(q * 5 + n)), sy + Math.round(fall * Math.pow(q, 1.6))];
    const ear = hearAt(scr, sx - ox, sy - oy); if (ear > 0.03 && a > 0.9 && rumbled !== n) { rumbled = n; env.sfx('rumble', ear, sx - ox, sy - oy); }
    if (a > 0.2 && a < 3 && inClear(scr, sx - ox, sy - oy)) saw('serac');
    const dot = (x, y, c) => { const vx = x - ox, vy = y - oy; if (vx >= 0 && vy >= 0 && vx < scr.VW && vy < scr.VH) scr.fb[vy * scr.VW + vx] = c; };
    // The puffs: one where each stretch of the fall was passed, growing and fading from when it was made.
    for (let k = 0; k < 5; k++) { const age = a - 0.3 - k * 0.25; if (age < 0) continue; const [px, py] = path(Math.min(1, k / 4)), r = 2 + 8 * Math.min(1, age / 3), al = smooth(4.2, 0.6, age);
      for (let dy = -Math.ceil(r); dy <= r * 0.6; dy++) for (let dx = -Math.ceil(r * 1.3); dx <= r * 1.3; dx++) { const d = Math.hypot(dx / 1.3, dy) / r; if (d > 1 || bayer(px + dx, py + dy - Math.round(age * 2)) >= al * (1.3 - d * d)) continue; dot(px + dx, py + dy - Math.round(age * 2), dy > r * 0.25 || d > 0.82 ? R.snow[1] : d < 0.5 ? R.white[1] : R.snow[3]); } }
    // The block itself, until it is lost in its own powder.
    if (a < 1.4) { const [bx, by] = path(a / 1.4); for (let i = -2; i <= 1; i++) { dot(bx + i, by - 1, R.white[1]); dot(bx + i, by, R.serac[i < 1 ? 2 : 1]); dot(bx + i, by + 1, R.serac[0]); } }
  }
  // The avalanches (E5c; on every icefall since round 5, T11). Each of Mount Monolith's icefalls begins a
  // visit under a cover of snow. About 40 s in, and then every 60 to 120 s (and whenever a debug button
  // says), one of the faces still under snow, picked at random, warns: a crack across the top, a creep of a
  // pixel or two, a few bits trickling off its foot, a breath, and then it goes: the slab breaks and slides,
  // a cloud of powder pours down the glacier and billows, a deep rumble, a fan of debris at the glacier's
  // foot that fades over a minute. Never two at once. The blue seracs a slide leaves can fall like any
  // other icefall's; a face still under snow drops none.
  // The summit squall (round 5, T20) puts the snow back. It comes only when every face is bare, 60 to 120 s
  // after the last one slid: a bank of cloud builds on the summit and hides it, snow falls from it over the
  // upper mountain for about 15 s, the bare faces whiten under the falling snow from their tops down, and
  // the cloud thins and lifts off east with a banner of spindrift streaming from the summit. Then every face
  // is under snow and the round starts over. (Round 4 built the snow up a little at a time from plumes off
  // the summit; TJ: "The way the snow just accumulates on it again looks a bit strange.")
  // It all lives as long as the page does, through scene changes; a reload starts every face covered.
  const AVS = (W.avalanche || []).map((A, f) => { const n = A.at.length, AX = new Int16Array(n), AY = new Int16Array(n), thr = new Float32Array(n);
    for (let j = 0; j < n; j++) { AX[j] = A.at[j] % WW; AY[j] = (A.at[j] / WW) | 0; thr[j] = Math.min(0.999, 0.55 * hash(AX[j], AY[j], 4790) + 0.44 * A.q[j] / 255); }
    return { ...A, f, AX, AY, thr, set: new Set(A.at) }; });
  // Each face: 'covered', 'falling' (from its warning until its debris has faded) or 'bare'.
  const FACE = AVS.map(() => ({ phase: 'covered', start: 0, cover: 1, gone: false }));
  const AVA = { next: 40, count: 0, last: 0, squall: -1, squallAt: -1, cap: false, dust: -1 };
  const AV_RELEASE = 4.2, AV_LONG = 75, AV_GAP = [60, 120];
  // The squall, in seconds from its start: the cloud has built by build, the faces whiten over white, the
  // snow stops and the cloud starts to clear at clear, and all is over at end.
  const SQ = { build: 6, white: [10, 21], clear: 21, end: 30 };
  // How long the dusting it leaves at camp takes to melt (round 10, F8). AVA.dust: when the last squall began, kept
  // after the squall itself is over.
  const DUST_MELT = 60;
  // A face with no snow on it, or with its slab already gone.
  const bareNow = F => F.phase === 'bare' || (F.phase === 'falling' && F.gone);
  const snowyFaces = () => FACE.map((F, f) => F.phase === 'covered' ? f : -1).filter(f => f >= 0);
  // What the lake scene shows of the same mountain (monolith.js): an icefall is under snow there while its
  // face here is more than half covered. An icefall that is no face on the map stays bare, as it is painted.
  const tellLake = () => { const on = faceSnow.on.map((_, k) => { const f = AVS.findIndex(A => A.k === k); return f >= 0 && FACE[f].cover > 0.5; }); if (on.some((v, k) => v !== faceSnow.on[k])) { faceSnow.on = on; faceSnow.rev++; } };
  tellLake();
  const slide = (f, t) => { const F = FACE[f]; F.phase = 'falling'; F.start = t; F.gone = false; F.cover = 1; AVA.count++; AVA.last = t; AVA.next = t + lerp(AV_GAP[0], AV_GAP[1], hash(AVA.count, 6, 4792)); };
  // Which face a serac's spot is on (-1: none of Monolith's, so the Spires' icefall, which is always bare).
  const serFace = SER.map(([x, y]) => AVS.findIndex(A => [0, 1, 2, 3].some(d => A.set.has((y + d) * WW + x))));
  // cap: whether this squall's cloud comes out of the lenticular cloud, which was over the summit as it began (F2).
  function startSquall(t, env, ox, oy, VW, VH) { AVA.squall = AVA.dust = t; AVA.cap = DEBUG.clouds && takeLens(t); const [sx, sy] = spots.summit, ear = env ? hearAt({ VW, VH }, sx - ox, sy - oy) : 0; if (ear > 0.03) env.sfx('wind', ear, sx - ox, sy - oy); }
  function avalancheStep(t, env, ox, oy, VW, VH) {
    if (!AVS.length) return;
    if (t >= AVA.next) { const snowy = snowyFaces(); if (snowy.length) slide(snowy[Math.floor(hash(AVA.count, 5, 4792) * snowy.length)], t); }
    FACE.forEach((F, f) => { if (F.phase !== 'falling') return; const a = t - F.start, A = AVS[f];
      if (a >= AV_RELEASE && A.cx - ox > 8 && A.cx - ox < VW - 8 && A.y0 - oy > 0 && A.y0 - oy < VH - 8 && !covered(A.cx - ox, A.y0 - oy)) saw('avalanche');
      if (a >= AV_RELEASE && !F.gone) { F.gone = true; F.cover = 0; const ear = hearAt({ VW, VH }, A.cx - ox, A.y0 - oy); if (ear > 0.03) env.sfx('avalanche', ear, A.cx - ox, A.y0 - oy); }
      if (a > AV_LONG) F.phase = 'bare'; });
    // Every face bare: the squall is due 60 to 120 s after the last slide began.
    if (AVA.squall < 0) { if (!FACE.every(bareNow)) AVA.squallAt = -1; else { if (AVA.squallAt < 0) AVA.squallAt = AVA.last + lerp(AV_GAP[0], AV_GAP[1], hash(AVA.count, 9, 4792)); if (t >= AVA.squallAt) startSquall(t, env, ox, oy, VW, VH); } }
    if (AVA.squall >= 0) { const q = t - AVA.squall, w = smooth(SQ.white[0], SQ.white[1], q);
      // Every face that is not under snow whitens together, and is a covered face again once it is white.
      for (const F of FACE) if (F.phase !== 'covered' && (F.phase !== 'falling' || F.gone)) { F.cover = Math.max(F.cover, w); if (w >= 1) { F.cover = 1; F.phase = 'covered'; } }
      if (q >= SQ.end) { AVA.squall = -1; AVA.squallAt = -1; AVA.next = t + lerp(AV_GAP[0], AV_GAP[1], hash(AVA.count, 7, 4792)); } }
    tellLake();
  }
  function avalancheCover(fb, VW, VH, ox, oy, t) {
    AVS.forEach((A, f) => { const F = FACE[f]; if (F.cover <= 0 || A.x1 < ox || A.x0 > ox + VW || A.y1 + 4 < oy || A.y0 > oy + VH) return;
      let crack = 0, creep = 0;
      // (A face whose slab has gone has cover again only once the squall is whitening it.)
      if (F.phase === 'falling' && !F.gone) { const a = t - F.start; crack = smooth(0, 1.4, a); creep = a < 1.6 ? 0 : a < 2.2 ? 1 : 2; }
      coverPass(fb, VW, VH, ox, oy, A, F.cover, crack, creep, R.serac[0]); });
  }
  // One face's slide, a seconds after its warning began.
  function slideFx(scr, ox, oy, A, a) {
    const { fb, VW, VH } = scr, w = A.x1 - A.x0, [fx, fy] = A.foot, mx = (A.top[0] + A.low[0]) / 2, my = (A.top[1] + A.low[1]) / 2, sd = 4800 + 20 * A.f;
    // A few bits of snow trickle off the slab's foot before it goes.
    if (a > 2.4 && a < AV_RELEASE + 0.3) for (let k = 0; k < 6; k++) { const s = (a - 2.4 - k * 0.27); if (s < 0 || s > 0.9) continue; const o = (hash(k, 1, sd + 2) - 0.5) * w * 0.7, x = Math.round(A.low[0] + o + A.ux * s * s * 30) - ox, y = Math.round(A.low[1] + 2 + A.uy * s * s * 30) - oy; if (x >= 0 && y >= 0 && x < VW && y < VH) fb[y * VW + x] = R.white[1]; }
    if (a < AV_RELEASE) return; const b = a - AV_RELEASE;
    if (b < 3) slabPass(fb, VW, VH, ox, oy, A, b);
    // The powder: puffs thrown off along the way down, each growing, rising and thinning.
    for (let k = 0; k < 34; k++) { const te = k * 0.13, age = b - te; if (age < 0) continue; const u = k / 33, h = hash(k, 3, sd + 3), grow = Math.min(1, age / 2.5), v = Math.pow(u, 1.1);
      const r = (4 + 17 * Math.sqrt(grow)) * (0.7 + 0.6 * h) * (0.8 + 0.5 * u), al = smooth(18, 4, age) * 0.97, side = (h - 0.5) * w * (1.1 - 0.3 * u) * (1 + 0.5 * grow);
      if (al > 0.02) puffAt(fb, VW, VH, ox, oy, lerp(mx, fx, v) + side * A.uy, lerp(my, fy, v) - side * A.ux - age * 2, r, al, 1.35); }
    // The debris: a fan of snow at the foot of the glacier, fading over a minute.
    const den = smooth(5, 9, b) * smooth(70, 35, b);
    if (den > 0.01) for (let dy = -2; dy <= 8; dy++) for (let dx = -Math.round(w * 0.45); dx <= w * 0.45; dx++) { const e = (dx / (w * 0.45)) ** 2 + ((dy + 2) / 10) ** 2; if (e > 1) continue; const x = fx + dx - ox, y = fy + dy - oy; if (x < 0 || y < 0 || x >= VW || y >= VH || bayer(fx + dx, fy + dy) >= den * (1.1 - e)) continue; fb[y * VW + x] = hash(fx + dx, fy + dy, sd + 4) < 0.5 ? R.white[1] : R.snow[3]; }
  }
  function avalancheFx(scr, ox, oy, t) {
    if (!AVS.length) return;
    const { fb, VW, VH } = scr;
    FACE.forEach((F, f) => { if (F.phase === 'falling') slideFx(scr, ox, oy, AVS[f], t - F.start); });
    if (AVA.squall < 0) return;
    const q = t - AVA.squall, [sx, sy] = spots.summit, grow = smooth(0, SQ.build, q), fade = smooth(SQ.end, SQ.clear, q), den = smooth(SQ.build - 3, SQ.build + 2, q) * smooth(SQ.clear + 2, SQ.clear - 3, q);
    // The snow falling under the cloud, from its base down past the foot of the lowest face.
    if (den > 0.02) { const y0 = sy + 4, ry = Math.max(...AVS.map(A => A.y1)) + 30 - y0; squallVeil(fb, VW, VH, ox, oy, sx, y0, 150, ry, den, t); squallFlakes(fb, VW, VH, ox, oy, FLAKE, sx, y0, 150, ry, den, t); }
    // The cloud: a bank that builds on the summit and hides it down to the dome's shoulders, heavier under
    // than a fair-weather cloud and slowly churning. As it clears it thins, lifts and moves off east.
    // Out of the lenticular cloud (round 10, F2) it fills in from inside that cloud, starting at its width and height,
    // and comes down with it.
    if (grow * fade > 0.02) { const off = 1 - fade, cap = AVA.cap, up = cap ? smooth(1.5, SQ.build, q) : grow, wide = cap ? 0.62 + 0.38 * up : 0.4 + 0.6 * grow, big = cap ? 0.6 + 0.4 * up : 0.55 + 0.45 * grow, al = up * fade, sy = spots.summit[1] - (cap ? CAP_DROP * (1 - capSink(q)) : 0);
      // Its base, low on the dome's shoulders, then its bright top over the summit.
      for (let k = 0; k < 12; k++) { const u = k / 11 * 2 - 1, h = hash(k, 1, 4812); puffAt(fb, VW, VH, ox, oy, sx + u * 122 * wide + 5 * Math.sin(t * 0.45 + k * 1.7) + off * 34, sy + 12 + 20 * u * u + (h - 0.5) * 8 - off * 18, (13 + 9 * (1 - u * u) + 4 * h) * big, al * (0.85 + 0.15 * (1 - Math.abs(u))), 1.9, true); }
      for (let k = 0; k < 9; k++) { const u = k / 8 * 2 - 1, h = hash(k, 2, 4812); puffAt(fb, VW, VH, ox, oy, sx + u * 88 * wide + 4 * Math.sin(t * 0.6 + k * 2.3) + off * 40, sy - 5 + 11 * u * u + (h - 0.5) * 8 - off * 22, (12 + 10 * (1 - u * u) + 3 * h) * big, al * (0.85 + 0.15 * (1 - Math.abs(u))), 1.9); } }
    // As it clears, spindrift is torn off the summit by the wind and streams east against the sky as a banner.
    const p = q - SQ.clear + 2; if (p > 0) { const head = Math.min(1, p / 4), al = smooth(0, 1.2, p) * smooth(SQ.end - SQ.clear + 2, SQ.end - SQ.clear - 1, p);
      for (let k = 0; k <= 20; k++) { const u = k / 20; if (u > head) break; puffAt(fb, VW, VH, ox, oy, sx + 6 + 120 * u + p * 3, sy - 4 + 14 * u * u + 2 * Math.sin(u * 9 + p), 2 + 6 * u, al * (0.9 - 0.45 * u), 2.4); } }
  }
  // The squall's shadow (round 10, F3): while its cloud sits on the summit, the flower parkland below is a step darker,
  // in the same shade the fair-weather clouds cast (PARK, below, is where). It comes a moment after the cloud has
  // begun to build, and as the cloud lifts off east it thins and goes east with it.
  function squallShade(fb, VW, VH, ox, oy, t) {
    if (AVA.squall < 0) return 0;
    const q = t - AVA.squall, fade = smooth(SQ.end, SQ.clear, q), a = smooth(1, SQ.build + 1, q) * fade; if (a <= 0.02) return 0;
    return cloudShade(fb, VW, VH, ox, oy, PARK.x + 34 * (1 - fade), (PARK.y0 + PARK.y1) / 2, 165, (PARK.y1 - PARK.y0) / 2 + 6, 5, a);
  }
  // ---- the weather in the west: the marine layer (E5e) ----
  // Rain in the Northwest seldom comes as a storm. A low grey deck rolls in off the sea ten seconds after
  // the page opens and settles onto the rainforest's hills, hiding their tops and their trees, with a
  // light steady drizzle under it, and stops short of Reflection Lake. Then it lifts and thins, and leaves
  // white fog in the valleys with the summits standing out of it (the inversion), the trees dripping for
  // a while; that burns off too. About two minutes in all, then half a minute clear. rain=<seconds> moves
  // the clock on, for screenshots, and the debug panel's Shower button starts one now.
  const RAIN = { roll: 15, settle: 40, gone: 120, gap: 30 }; RAIN.cycle = RAIN.gone + RAIN.gap;
  let rainAhead = typeof location !== 'undefined' ? +(/[?&]rain=([\d.]+)/.exec(location.search) || [])[1] || 0 : 0;
  // Reflection Lake's water (the core of its country): the deck never reaches it.
  let lx0 = WW, lx1 = 0, ly0 = WH, ly1 = 0;
  for (let i = 0; i < W.dest.length; i++) if (W.dest[i] === 5) { const x = i % WW, y = (i / WW) | 0; if (x < lx0) lx0 = x; if (x > lx1) lx1 = x; if (y < ly0) ly0 = y; if (y > ly1) ly1 = y; }
  // The flower parkland the squall's shadow falls on (F3), read off the land: under the summit, from the lowest row of
  // the mountain's picture down to Reflection Lake's far shore.
  const PARK = (() => { if (!spots.summit || !AVS.length) return null; const [x, top] = spots.summit; let y = ly0; while (y > top && !LAND.painted[y * WW + x]) y--; return { x, y0: y, y1: ly0 }; })();
  const weather = t => {
    const T = t + rainAhead + RAIN.cycle - 10, n = Math.floor(T / RAIN.cycle), s = T - n * RAIN.cycle, reach = lx0 - 50 - 50 * hash(n, 1, 5101);
    return { n, s, reach,
      front: lerp(-80, reach, smooth(0, RAIN.settle, s)),
      deck: smooth(0, RAIN.roll, s) * smooth(78, 64, s),
      rain: smooth(10, 18, s) * smooth(74, 64, s),
      wet: smooth(12, 40, s) * smooth(125, 80, s),
      fog: smooth(74, 90, s) * smooth(RAIN.gone, 102, s),
      drip: smooth(68, 74, s) * smooth(108, 92, s) };
  };
  // The deck's edge is not a straight line: row by row it bulges ahead and lags behind.
  const frontAt = (wy, w) => w.front + 26 * Math.sin(wy / 37 + w.n) + 14 * Math.sin(wy / 11 + 2 * w.n);
  // How much of the fog that lies at a spot is in, for the mist and the sea's bank (critters.js).
  const fogIn = (wx, wy, w) => Math.max(w.fog, w.deck * 0.8) * clamp((frontAt(wy, w) + 70 - wx) / 90, 0, 1);
  // How loud the shower is heard on the map (round 10, G4): as heavy as the drizzle is, times how near the view's
  // middle the nearest of it falls, 1 when the middle is in it and 0 when the last of it leaves the view's edge. It
  // falls where drizzle() lets it: west of the front, over the ground the fog and the deck can lie on.
  let showerK = 0;
  const showerAt = (w, ox, oy, VW, VH) => {
    let near = 1; const cx = ox + VW / 2, cy = oy + VH / 2;
    for (let y = 0; y < WH; y += 6) { if (FX0[y] < 0 && DX0[y] < 0) continue;
      const x0 = Math.min(FX0[y] < 0 ? WW : FX0[y], DX0[y] < 0 ? WW : DX0[y]), x1 = Math.min(Math.max(FX1[y], DX1[y]), frontAt(y, w)); if (x1 < x0) continue;
      near = Math.min(near, Math.max((cx - x1) / (VW / 2), (x0 - cx) / (VW / 2), Math.abs(y - cy) / (VH / 2))); }
    return w.rain * (1 - Math.max(0, near));
  };
  // The deck's churn: a tile of soft noise, wider than tall as stratus is, that slides slowly through it
  // so it never sits still. It wraps without a seam: each spot blends the noise there with the noise a
  // tile away, by how near the tile's edge it lies. (A first tile of small cells read as polka dots.)
  const CHURN = new Uint8Array(128 * 64).map((_, i) => { const x = i & 127, y = i >> 7, n = (a, b) => 0.65 * vnoise(a / 30, b / 11, 5131) + 0.35 * vnoise(a / 13, b / 6, 5132), u = x / 128, v = y / 64;
    return Math.round(255 * ((1 - u) * (1 - v) * n(x, y) + u * (1 - v) * n(x - 128, y) + (1 - u) * v * n(x, y - 64) + u * v * n(x - 128, y - 64))); });
  // The drips: where a tree in the rainforest holds its crown, for drops to fall from after the drizzle.
  const DRIPS = W.things.filter(th => th.tree && !th.tree.low && th.x < 800 && forestAmt(th.x, th.y) > 0.5).map(th => [th.x + Math.round((hash(th.x, th.y, 5140) - 0.5) * th.tree.w * 0.6), th.y - Math.round(th.tree.h * (0.35 + 0.3 * hash(th.x, th.y, 5141))), th.y]);
  // Wet ground under the rain: a step darker through a dither, drying after. Water stays as it is.
  const WATERY = KIND[R.water[3]];
  // That never changes but for where the deck's edge is, so it is done once, in copies of the ground (by
  // Day and at Dusk) drawn west of the edge once the drizzle has wet it; done each frame it cost 4 ms.
  const wetOf = g => { const o = g.slice(); for (let y = 0; y < WH; y++) for (let x = 0; x < 900; x++) { const i = y * WW + x; if (W.depth[i] > 1e8 || KIND[g[i]] === WATERY || bayer(x, y) >= 0.25) continue; o[i] = SHADE[g[i]]; } return o; };
  // Each copy is made the first time the rain needs it (M3), not at the page's start.
  let groundWet = null, groundDuskWet = null;
  const wetCopy = dusk => dusk ? groundDuskWet || (groundDuskWet = wetOf(groundDusk())) : groundWet || (groundWet = wetOf(ground));
  // The veils the fog and the deck lay on, from faint to the strongest (westVeil, above makeWorld).
  const FOGV = [0.12, 0.26, 0.4, 0.53, 0.65, 0.76, 0.86].map(veilTable);
  // For each row of the picture, the columns the fog and the deck can reach, so a frame only visits those.
  // A deck value under 14 never shows even at its thickest (the dither never lifts it to the first veil),
  // so it is left out. The fog is left out under 72: there it was only the faintest veils on the hills'
  // slopes, which cost frame time and blurred the summits that should stand out of it.
  const span = (A, lo) => { const X0 = new Int16Array(WH).fill(-1), X1 = new Int16Array(WH).fill(-1); for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) if (A[y * WW + x] >= lo) { if (X0[y] < 0) X0[y] = x; X1[y] = x; } return [X0, X1]; };
  await rest();
  const [FX0, FX1] = span(W.fog, 72), [DX0, DX1] = span(W.deck, 14);
  await rest();
  // The veils as one flat table, seven of 256: entry (l - 1) * 256 + c is colour c through veil l.
  const VEIL = new Uint8Array(7 * 256); FOGV.forEach((t, k) => VEIL.set(t, k * 256));
  // The mist over the bog at Dusk (round 8, L5): the four faintest of the fog's veils, and its shape, made once the page is idle,
  // or after two seconds at most, since a busy page may never be idle.
  const BOGV = FOGV.slice(0, 4); let bogT = null; const makeBog = () => { bogT = bogTex(); };
  if (window.requestIdleCallback) requestIdleCallback(makeBog, { timeout: 2000 }); else setTimeout(makeBog, 300);
  // The rivers' lines a pixel apart, for the flecks that run down them (round 8, L6).
  const RIVP = riverPaths(LAND.rivers), MIR = LAND.mirror;
  // How many pixels the headlamp, the mist over the bog, the rivers' flecks and the squall's shadow drew in the last
  // frame, for the browser suite; and flicker, how many aspens it drew with their leaves mid-shimmer (round 10, F9).
  const DREW = { pool: 0, cap: 0, bog: 0, flecks: 0, shade: 0, flicker: 0 }; window.__light = DREW;
  // A drizzle streak's colour over each colour: grey over light ones, pale over dark ones.
  const STREAK = new Uint8Array(256).map((_, c) => { const p = DAY[c] || [0, 0, 0]; return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] > 150 ? R.nebel[1] : R.fog[1]; });
  // A snowflake's colour over each colour (the summit squall): grey-blue over light ones, white over dark ones.
  const FLAKE = new Uint8Array(256).map((_, c) => { const p = DAY[c] || [0, 0, 0]; return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] > 170 ? R.snow[1] : R.white[1]; });
  // A cloud drawn in pixels: rounded lobes along a flat base, tallest in the middle, white with the sky's
  // blue underneath (the fair-weather clouds).
  const puff = (w, h, seed) => {
    const r = rng(seed), b = new BM(w, h); b.ox = w >> 1; b.oy = h - 1;
    const n = Math.max(3, Math.round(w / 13)), base = h - 2, lobes = [];
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; lobes.push([w * (0.1 + 0.8 * f) + (r() - 0.5) * 5, base - h * (0.2 + 0.42 * Math.sin(Math.PI * f) * (0.7 + 0.3 * r())), h * (0.22 + 0.14 * r()) + h * 0.16 * Math.sin(Math.PI * f)]); }
    for (let y = 0; y <= base; y++) for (let x = 0; x < w; x++) {
      if (!lobes.some(([lx, ly, lr]) => sq(x - lx) + sq((y - ly) * 1.25) <= lr * lr)) continue;
      const q = y / base, d = bayer(x, y);
      b.set(x, y, q < 0.6 ? R.white[1] : q < 0.82 ? (d < 0.5 ? R.white[1] : R.sky[4]) : R.sky[3]);
    }
    return b;
  };
  // The small fair-weather clouds that cast the drifting shadows, each its shadow's size, FAIR_ALT above it.
  const FAIR_ALT = 64, FAIR = [0, 1, 2, 3].map(k => { const cw = 40 + 16 * hash(k, 1, 91), chh = 11 + 5 * hash(k, 2, 91); return { cw, chh, y: Math.round(620 + hash(k, 3, 91) * 380), bm: puff(Math.round(cw * 1.9), Math.round(chh * 2.4), 610 + k) }; });
  // fairOff: how far the debug panel has moved the first of them on, to bring its shadow over a spot (E1).
  let fairOff = 0;
  const fairX = (k, t) => ((k * 310 + t * (5 + k * 1.3) + (k ? 0 : fairOff)) % (WW + 300)) - 150;
  // On the map the Shade button also brings the first cloud to the row he stands on (round 8, K2: its shadow kept to the
  // cloud's own row, so it seldom reached him). It keeps that row until it next goes off the east edge of the map.
  let fairRow = null;
  const fairLap = t => Math.floor((t * 5 + fairOff) / (WW + 300)), fairY = (k, t) => (k === 0 && fairRow && fairLap(t) === fairRow.lap ? fairRow.y : FAIR[k].y);
  const shadeOn = (spot, t) => { fairRow = { y: Math.round(spot[1]), lap: fairLap(t) }; };
  let lastHere = { x: T.x, y: T.y };
  // Where each side scene's country is on the map, for the weather over it (sky): the lake's west shore, and
  // the ends of the peak's trail and of the Spires'.
  const PLACE = { lake: [lx0, (ly0 + ly1) >> 1], peak: W.trails.stack[W.trails.stack.length - 1], spires: W.trails.spires[W.trails.spires.length - 1] };
  const things = [];
  // An aspen's drawing gets the frames its leaves shimmer through in a gust (round 10, F9; flicker.js), once for each
  // drawing, here where the map is built: made by the first frame that wanted them they would cost that frame.
  for (const th of W.things) if (th.tree && th.tree.flick === undefined) th.tree.flick = flickerOf(th.tree);
  for (const th of W.things) things.push(th.tree ? { kind: 'tree', t: th, x: th.x, y: th.y } : th);
  const put = (bm, x, y, extra = {}) => { const th = { bm, x: Math.round(x), y: Math.round(y), ...extra }; things.push(th); return th; };
  const SIGN_TH = spots.signs.map(s => put(makeSmallSign(), s[0], s[1]));
  put(makeJournal(), spots.journal[0], spots.journal[1]); const KIOSK = makeKiosk(), KIOSK_TH = put(KIOSK, spots.kiosk[0], spots.kiosk[1]);
  const REGS = [...Array(16).keys()].map(k => makeRegister(k & 7, k > 7)), regBox = { bm: REGS[0], x: spots.register[0], y: spots.register[1] }; things.push(regBox);
  // With all three routes done its red flag is up (round 10, H8): shut and open, each in the flag's two flutters.
  const REGF = [7, 15].map(k => [0, 1].map(f => flagged(REGS[k], f)));
  const LOOK_TH = spots.lookout ? put(makeLookout(), spots.lookout[0], spots.lookout[1]) : null;
  for (const [x, y, c] of spots.tents) put(makeTent(c), x, y);
  // TJ and Kayti sit by the stove east of their tent once the Spires walk is done (round 9, F8). `when` is the route
  // a thing waits for, as `flag` is for a flag.
  { const [x, y] = spots.tents[0], [tj, kayti] = makeCampers(); put(tj, x + 10, y + 3, { when: 'spires' }); put(kayti, x + 16, y + 3, { when: 'spires' }); }
  // The falls' and the feet's pixels, as x and y, with each column's own offset so the streaks are not in step.
  // Each column streams at its own length (p) and phase (o); the fall's edges (e) show more blue.
  const xy = (I, off) => { const n = I.length, x = new Int16Array(n), y = new Int16Array(n), o = new Float32Array(n), p = new Float32Array(n), e = new Uint8Array(n), S = new Set(I);
    for (let k = 0; k < n; k++) { x[k] = I[k] % WW; y[k] = (I[k] / WW) | 0; if (off) { o[k] = hash(x[k], 0, 5202); p[k] = 7 + hash(x[k], 1, 5203) * 6; e[k] = !S.has(I[k] - 1) || !S.has(I[k] + 1) ? 1 : 0; } } return { x, y, o, p, e }; };
  const WWP = W.whiteWater ? xy(W.whiteWater.fall, true) : null, WWF = W.whiteWater ? xy(W.whiteWater.foot) : null;
  // The lakes for stillWater. A fish rises only in clear water (not in glacial silt), at a spot with water
  // six pixels either side and two above and below, so its arc and its rings stay on the lake.
  const STILL = W.still.map(l => { const { x, y } = xy(l.px), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), w = x1 - x0 + 1, m = new Uint8Array(w * (y1 - y0 + 1)), spots = [];
    for (let k = 0; k < x.length; k++) m[(y[k] - y0) * w + x[k] - x0] = 1;
    const wet = (a, b) => a >= 0 && b >= 0 && a < w && b <= y1 - y0 && m[b * w + a];
    if (l.kind === 'lake' || l.kind === 'tarn' || l.kind === 'pond') for (let k = 0; k < x.length; k++) { const a = x[k] - x0, b = y[k] - y0; if (wet(a - 6, b) && wet(a + 6, b) && wet(a, b - 2) && wet(a, b + 2) && wet(a - 3, b - 1) && wet(a + 3, b + 1)) spots.push(b * w + a); }
    return { kind: l.kind, x, y, x0, x1, y0, y1, w, m, spots }; });
  // At Dusk the tents glow from inside (E8): the fabric warm, brightest low down and at the door.
  const tentGlow = spots.tents.map(([x, y, c]) => { const b = makeTent(c); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const k = j * b.w + i, v = b.d[k]; if (!v || v === INK) continue; b.d[k] = v === R.ink[0] || (j > b.h * 0.55 && bayer(i, j) < (j / b.h - 0.4) * 1.6) ? R.lamp[1] : R.lamp[0]; } return { b, x, y }; });
  // Headlamps (E8): at Dusk a party of eight climbs the boot track from base camp up the Spires' glacier
  // for an early start, already clear of camp when the light goes, two ropes of four, a step apart on the rope and a gap between the ropes, moving
  // up for 6 s and stopping 4 s to rest, over and over; at the top of the track they fade out and the
  // next party sets off from camp. A lamp turns away now and then and dims. Each climber is a dark figure
  // under the light, since the snow still holds the afterglow and a light alone does not show on it.
  // Hidden where the ground in front stands over the track.
  const TRK = (() => { const P = W.trackUp || []; if (P.length < 2) return null; const s = [0]; for (let k = 1; k < P.length; k++) s.push(s[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); return { P, s, L: s[s.length - 1] }; })();
  const lampAt = d => { const { P, s } = TRK; let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] < d) a = m; else b = m; } const q = (d - s[a]) / Math.max(1e-6, s[b] - s[a]); return [P[a][0] + (P[b][0] - P[a][0]) * q, P[a][1] + (P[b][1] - P[a][1]) * q, P[a][2] + (P[b][2] - P[a][2]) * q]; };
  const GAP = [0, 5, 10, 15, 27, 32, 37, 42]; let duskT = null;
  function headlamps(scr, ox, oy, t, mix) {
    if (!TRK || mix < 0.5) { duskT = null; return; } if (duskT === null) duskT = t;
    const r = Math.max(0, t - duskT - 4), cyc = Math.floor(r / 10), walk = cyc * 6 + Math.min(6, r - cyc * 10), lead = (50 + walk * 4) % (TRK.L + 60);
    for (let k = 0; k < GAP.length; k++) { const d = lead - GAP[k]; if (d < 0 || d > TRK.L) continue; const [x, y, v] = lampAt(d), sx = Math.round(x) - ox, sy = Math.round(y) - 2 - oy;
      if (sx < 0 || sy < 0 || sx >= scr.VW || sy >= scr.VH || W.depth[Math.round(y) * WW + Math.round(x)] < v - 4) continue;
      const fade = smooth(TRK.L, TRK.L - 20, d) * smooth(0, 6, d) * smooth(0.5, 0.75, mix); if (bayer(sx + ox, sy + oy) > fade) continue;
      const dim = hash(k, Math.floor(t * 1.3), 4901) < 0.12; scr.set(sx, sy + 1, INK); scr.set(sx, sy + 2, INK); scr.set(sx, sy, dim ? R.lamp[0] : R.lamp[1]); if (fade > 0.8 && inClear(scr, sx, sy)) saw('headlamps'); if (!dim) { const [ax, ay] = lampAt(Math.min(TRK.L, d + 3)); scr.set(Math.round(ax) - ox, Math.round(ay) - 2 - oy, R.lamp[0]); } }
  }
  // The animals look after themselves: see critters.js. Where each one lives comes from land.js.
  await rest();
  const crit = makeCritters(W); window.__crit = crit;
  await rest();
  let pokeAt = [0, 0];   // where the last animal under the pointer was, so a click on it knows which way to flee
  // For the browser suite: every engine rule the map breaks (rules.js).
  window.__rules = () => checkRules(W.things, crit.items, crit.collide, LAND, W.spots.signs);
  // For the soak (tools/pixel/soak.sh): where every map animal is and what it is doing. pixel.js asks whatever scene
  // is drawn (round 8, K3: the side scenes say where theirs are, in this shape, with census() in side.js).
  const animals = () => crit.items.map(a => ({ k: a.critter, col: a.col, x: a.x, y: a.y, st: (a.st || '') + (a.act ? ':' + a.act : '') + (a.goal ? '>' + a.goal : '') + (a.homing ? ' homing' : ''), w: a.bm ? a.bm.w : 0, walker: !!a.walker, perch: !!a.perch, mum: a.mum ? crit.items.indexOf(a.mum) : -1, with: a.with ? crit.items.indexOf(a.with) : -1, balks: a.balkAt === a.x + ',' + a.y ? a.balks : 0 }));
  const ev = makeEvents(W, crit.collide), life = makeLife(W, STILL); crit.ducks(life.ducks); window.__life = life; window.__events = ev.shown; window.__wet = Object.assign(WET, window.__wet);
  // The streamside plants by kind, each with its spot and how far it stands from the water (H8), for the checks.
  window.__plants = () => W.things.filter(th => th.tree && th.tree.what).map(th => [th.tree.what, th.x, th.y, th.near || 0]);
  // Where the beach's driftwood gathers and where its logs lie (H7), for the checks.
  window.__pair = () => ANS.key === 'register' ? ANS.lit : 0;
  // For the checks (L19): whether a ring is waiting for the view to arrive, closing on its animal, or not there.
  window.__sent = () => ({ state: SENT.who ? (SENT.t0 < 0 ? 'waiting' : 'ringing') : 'none', rung: SENT.n, widest: SENT.k, at: SENT.at2 });
  // For the checks (L18): what is lit and how far, whether its drawing was marked, how far each destination is
  // lifted (K6), and where on the screen (in the map's own pixels) the signs, the lookout and the tide pool are,
  // which hitAt cannot find by an act.
  window.__lit = () => ({ key: ANS.key, lit: ANS.lit, drawn: ANS.any, lifted: lifted.slice(), signs: spots.signs.map(s => [s[0] - last.ox, s[1] - 9 - last.oy]), lookout: spots.lookout ? [spots.lookout[0] - last.ox, spots.lookout[1] - 14 - last.oy] : null, pool: (p => p ? [p.x - last.ox, p.y - last.oy] : null)(crit.findPool(nowT)) });
  window.__jams = { spots: W.jams, logs: W.things.filter(th => th.bm && th.bm.what === 'drift').map(th => [th.x, th.y]) };
  for (const it of crit.items) things.push(it);
  const birds = [speck(0), speck(1)];
  const clouds = [0, 1, 2, 3, 4, 5].map(i => ({ bm: makeCloud(600 + i), x: i * 330 + 40, y: 50 + (i & 1) * 70 + i * 18, v: 3 + (i % 4) }));
  const runner = makeRunner('trail');
  // In by headlamp (round 8, L2; M11): the pool's four strengths, where the lamp sits on each drawing of him, and the
  // way the beam points, which swings round as he turns rather than jumping (lampPool, below makeWorld).
  const LIT = [0.16, 0.3, 0.46, 0.64].map(lampLit), LAMP = new Map(), beam = { x: 0, y: 1 };
  for (const [set, view] of [['side', 'side'], ['sideIdle', 'side'], ['down', 'front'], ['downIdle', 'front'], ['up', 'back'], ['upIdle', 'back']]) for (const bm of runner[set]) LAMP.set(bm, lampSpot(bm, R.blaze[0], view));
  function headlamp(scr, x, y, dt, k) {
    const [tx, ty] = facing === 'side' ? [flip ? -1 : 1, 0] : [0, facing === 'up' ? -1 : 1], e = Math.min(1, dt * 6);
    beam.x += (tx - beam.x) * e; beam.y += (ty - beam.y) * e; const n = Math.hypot(beam.x, beam.y) || 1;
    return lampPool(scr.fb, scr.VW, scr.VH, last.ox, last.oy, x, y, beam.x / n, beam.y / n, k, LIT, W.depth, WW, WH, W.depth[Math.round(y) * WW + Math.round(x)]);
  }
  // The lamp on his cap: its bright dot, and once the light is well down (mix over 0.8, where the lamp's colours are
  // near their Dusk ones) a pixel of its warm glow on each side of it seen from the front, or ahead of it from the side.
  const capLamp = (scr, bm, X, Y, mix) => { const s = LAMP.get(bm), f = flip && facing === 'side'; if (!s) return 0; const lx = f ? X + bm.ox - s[0] : X - bm.ox + s[0], ly = Y - bm.oy + s[1];
    scr.set(lx, ly, R.lamp[1]); if (mix > 0.8) { if (facing === 'side') scr.set(lx + (f ? -1 : 1), ly, R.lamp[0]); else { scr.set(lx - 1, ly, R.lamp[0]); scr.set(lx + 1, ly, R.lamp[0]); } } return 1; };
  const kit = makeCats(); window.__cats = kit;
  const flags = [makeFlag(0), makeFlag(1)];
  const FLAGS = spots.flags;
  for (const k in FLAGS) things.push({ flag: k, bm: flags[0], x: FLAGS[k].x, y: FLAGS[k].y, lift: FLAGS[k].lift });
  // The top of the boot track lies behind the Spires on the map, so it is drawn again over them.
  const trackPix = W.trackPix;
  // His footprints stay on a finished trail: a pair of dark dots every few steps.
  const prints = {};
  for (const k in paths) {
    const P = paths[k], out = [];
    for (let d = 6, n = 0; d < P.len - 4; d += 5, n++) { const a = P.at(d / P.len), l = Math.hypot(a.dx, a.dy) || 1, s = n & 1 ? 1 : -1; out.push([Math.round(a.x - a.dy / l * s), Math.round(a.y + a.dx / l * s)]); }
    prints[k] = out;
  }

  // Where the lake loop goes into the trees and where it comes back out by the lake.
  const lakeIn = (() => { const P = paths.lake; for (let q = 0; q < 1; q += 0.002) { const a = P.at(q); if (forestAmt(a.x, a.y) > 0.75) return q; } return 0.2; })();
  // The walk to base camp leaves the map for its own side-on scene (section J) once the trail has done
  // two fifths of its climb: from there on it is the high traverse and the moraine. Height on the map is
  // read the way the land lays it out: a pixel's row plus its depth, less for higher ground.
  const spiresIn = (() => { const P = paths.spires, h = q => { const a = P.at(q); return -(W.vAt(a.x, a.y) + a.y); }, h0 = h(0), h1 = h(1); for (let q = 0; q < 1; q += 0.002) if (h(q) - h0 >= 0.4 * (h1 - h0)) return q; return 0.5; })();
  // The Peak's trail leaves the map where it comes up the step into Postmortem Burn (round 8, C2), a quarter
  // of its climb done: the larch basin's scene begins in the burn.
  const stackIn = (() => { const P = paths.stack, h = q => { const a = P.at(q); return -(W.vAt(a.x, a.y) + a.y); }, h0 = h(0), h1 = h(1); for (let q = 0; q < 1; q += 0.002) if (h(q) - h0 >= 0.25 * (h1 - h0)) return q; return 0.6; })();
  const lakeOut = (() => { const P = paths.lake; let best = 0, bd = 1e9; for (let q = 0.5; q < 1; q += 0.002) { const a = P.at(q), d = Math.hypot(a.x - spots.lakeShore[0], a.y - spots.lakeShore[1]); if (d < bd) { bd = d; best = q; } } return best; })();
  // Between the two the map is not shown: the forest scene stands for the trail from lakeIn to the lake's outlet
  // (lakeMid: where the trail comes nearest the lake's west end) and the lakeshore scene for the rest (round 5, F5).
  const lakeMid = (() => { const P = paths.lake; let best = lakeIn, bd = 1e9; for (let q = lakeIn; q < lakeOut; q += 0.002) { const a = P.at(q), d = Math.hypot(a.x - spots.lakeWest[0], a.y - spots.lakeWest[1]); if (d < bd) { bd = d; best = q; } } return best; })();

  // Where each place's name is pinned: over the junction, a little to his left so it clears the register's box
  // beside the board (round 5 B2), on the lake's near shore, on the wall's rim, on the ice under the summits.
  const PLACES = [{ id: 'trailhead', x: T.x - 12, y: T.y - 31 }, ...['lake', 'stack', 'spires'].map(id => ({ id, x: spots.places[id][0], y: spots.places[id][1] }))];
  // How far from the camera he is on a trail, from the trail's own points.
  const vOn = (path, x, y) => { let best = 0, bd = 1e9; for (const p of W.lines[path]) { const d = Math.abs(p[0] - x) + Math.abs(p[1] - y); if (d < bd) { bd = d; best = p[2]; } } return best; };
  const saved = new Uint8Array(25 * 34);
  let homeRings = null;
  // Everything on the map that answers a click lights with one white outline while the pointer is on it (round
  // 8, L18), as the register and the board have since H12: the lookout, the signs and every animal. The outline
  // is read off the drawing itself. Whatever draws the thing under the pointer draws it through a screen that
  // also marks each pixel it sets inside a window round the thing (via, recorder), and the outline goes round
  // the marks, so it fits a moose, an orca or a sign alike. The register's box and the board light as one: each
  // row is outlined from their leftmost mark to the rightmost, the ground between them included. Anything else
  // is outlined alone, by the marks that touch the one nearest the pointer, since a flock or the pod is drawn
  // in one go. The tide pool is ground, not a drawing, so it takes a ring. It comes in faint, then full.
  const ANS = { key: '', t: 0, on: [], whole: false, pool: false, want: false, rec: false, any: false, lit: 0, at: [0, 0], x0: 0, y0: 0, m: new Uint8Array(AW * AW), q: new Int32Array(AW * AW), lo: new Int16Array(AW + 2), hi: new Int16Array(AW + 2) };
  // What the pointer is on (pick's answer), as a key that names one thing to draw through the recorder.
  function aim(h) {
    const key = !h || !(h.label || h.act) || (h.act && h.act.startsWith('dest:')) ? '' : h.act || h.what || '';
    ANS.want = !!key; if (!key) return;
    ANS.at[0] = h.x + last.ox; ANS.at[1] = h.y + last.oy;
    if (key === ANS.key) return;
    const [kind, id] = key.split(':'), cat = kind === 'cat' && kit.items().find(it => it.cat.id === id);
    ANS.key = key; ANS.lit = 0; ANS.whole = key === 'register'; ANS.pool = key === 'pool';
    ANS.on = key === 'register' ? [KIOSK_TH, regBox] : kind === 'sign' ? [SIGN_TH[+id]] : key === 'lookout' ? [LOOK_TH] : kind === 'animal' ? [crit.items[+id]]
      : key === 'whale' ? [crit.items.find(a => a.critter === 'whale')] : cat ? [cat.cat] : kind === 'duck' ? ['life'] : kind === 'orca' || kind === 'jelly' ? ['sea'] : kind === 'air' || kind === 'flock' ? ['over'] : key === 'ferry' ? ['ferry'] : [];
  }
  // The window the marks are kept in for this frame, round where pick put the thing's name.
  function prep(ox, oy, fixed) {
    ANS.rec = !fixed && ANS.on.length > 0; ANS.any = false; if (!ANS.rec) return;
    ANS.x0 = Math.round(ANS.at[0]) - ox - (AW >> 1); ANS.y0 = Math.round(ANS.at[1]) - oy - 16; ANS.m.fill(0);
  }
  let recOf = null, rec = null, tooted = -9;
  const via = (what, scr) => { if (!ANS.rec || !ANS.on.includes(what)) return scr; if (recOf !== scr) { recOf = scr; rec = recorder(scr, ANS); } return rec; };
  // Faint, then full, and out again as it came; then nothing is drawn through the recorder. It keeps the page's
  // own time, not the scenes' clock, so it answers the pointer with the debug panel's clock paused too.
  function lightUp(scr, env, t, ox, oy) {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (ANS.t || now)); ANS.t = now;
    ANS.lit += ((ANS.want ? 1 : 0) - ANS.lit) * Math.min(1, dt * 9);
    if (!ANS.want && ANS.lit < 0.05) { ANS.key = ''; ANS.on = []; ANS.pool = false; }
    if (ANS.lit <= 0.25 || env.fixed) return;
    const c = R.white[ANS.lit > 0.6 ? 1 : 0];
    if (ANS.pool) { const p = crit.findPool(t); if (p) ring(scr, p.x - ox, p.y - oy, p.rx + 3, p.ry + 2, c, 1, false); }
    else if (ANS.any) outlineMarks(scr, ANS, c, env.ptr || [ANS.at[0] - ox, ANS.at[1] - oy + 8]);
  }
  // A tap on a line of the conditions board sends the view to an animal (H9), and a white ring closes on it as
  // the view arrives and follows it for a second (round 8, L19; TJ: only after a tap, never on a first
  // sighting). who: where the animal is now, as [x, y of its middle, half its width, half its height], or
  // null once it has gone; it is a map animal where whereIs found it, one of the cats or the mallards, or the
  // whale, an orca or the osprey.
  // The ring waits for the view to stop moving with the animal in it, and gives up after 6 seconds.
  // With reduced motion it does not close: it stands round the animal for the second. Page time throughout.
  // at2: the ring's middle in view pixels at the last frame, for the checks to ask what is under it (round 9, C4).
  const SENT = { who: null, at: 0, t0: -1, ox: 0, oy: 0, still: 0, n: 0, k: 0, at2: null };
  function sentTo(key, p) {
    if (key === 'cats') { const c = kit.items().map(it => it.cat)[0]; return c && (() => { const it = kit.items().find(q => q.cat === c); return it ? [it.x, it.y - 5, 8, 7] : null; }); }
    if (key === 'ducks') return () => { const d = life.ducks()[0]; return d ? [d.x, d.y - 3, 8, 5] : null; };
    // The whale, an orca and the osprey (round 9, C4): where crit.now last saw it, one orca throughout, held where it
    // was while it is under the water or hidden, so the ring does not jump or blink as it dives.
    if (key === 'whale' || key === 'orca' || key === 'osprey') { let last = null; return () => { const q = crit.now(key, last ? last[4] : undefined); if (q) last = q; return last; }; }
    const a = p && crit.items.find(q => q.critter && !q.gone && q.bm && Math.round(q.x) === p[0] && Math.round(q.y) === p[1]);
    // Round what is drawn of the animal, not its whole picture, which has room above for a raised head, and
    // where crit.draw puts it: an act shoves it along (push, ofx), lifts it (hop, perch) or sinks it (drop).
    return a ? () => { if (a.gone || !a.bm) return null; const [x0, y0, x1, y1] = solidBox(a.bm), l = a.flip ? a.bm.w - 1 - x1 : x0, r = a.flip ? a.bm.w - 1 - x0 : x1;
      const dx = (a.push ? a.faces * (a.flip ? -1 : 1) * a.push : 0) + (a.ofx || 0), dy = (a.drop || 0) - (a.hop || 0) - (a.perch || 0);
      return [a.x + dx - (a.flip ? a.bm.w - 1 - a.bm.ox : a.bm.ox) + (l + r) / 2, a.y + dy - a.bm.oy + (y0 + y1) / 2, (r - l) / 2 + 4, (y1 - y0) / 2 + 4]; } : null;
  }
  function sentRing(scr, env, ox, oy) {
    if (!SENT.who || env.fixed) return;
    // Not seen yet (the whale under the water as the view comes): wait for it, as for the view, up to 6 seconds.
    const now = performance.now() / 1000, p = SENT.who(); if (!p) { if (SENT.t0 >= 0 || now - SENT.at > 6) SENT.who = null; return; }
    const sx = p[0] - ox, sy = p[1] - oy; SENT.at2 = [sx, sy];
    if (SENT.t0 < 0) {
      SENT.still = ox === SENT.ox && oy === SENT.oy ? SENT.still + 1 : 0; SENT.ox = ox; SENT.oy = oy;
      if (sx > 0 && sy > 0 && sx < scr.VW && sy < scr.VH && SENT.still > 2) { SENT.t0 = now; SENT.n++; SENT.k = 0; }
      else { if (now - SENT.at > 6) SENT.who = null; return; }
    }
    const u = now - SENT.t0; if (u > 1.1) { SENT.who = null; return; }
    const e = Math.min(1, u / 0.6), k = env.calm ? 1 : 1 + 4 * (1 - e) * (1 - e); SENT.k = Math.max(SENT.k, k);
    ring(scr, sx, sy, p[2] * k, p[3] * k, R.white[1], 1, true);
  }
  // The destinations rise a little, each with its whole country, when the pointer rests on one or it is
  // tapped (D12a, D12b). W.dest holds the destination's number (1 to 3) and 4 on the landmark itself.
  const lifted = [0, 0, 0, 0]; let tapped = 0, tapUntil = 0;
  const destUnder = (wx, wy) => { wx = Math.round(wx); wy = Math.round(wy); return wx < 0 || wy < 0 || wx >= WW || wy >= WH ? 0 : W.dest[wy * WW + wx] & 3; };
  // How far something standing at a spot is raised: as much as the ground under its feet.
  const liftAt = (x, y) => { if (x === undefined) return 0; const k = destUnder(x, y); return k ? Math.round(2 * lifted[k]) : 0; };
  // Redraws destination k d pixels higher, from what the ground pass put in the frame. Rows are read top
  // to bottom, so a row is always read before anything is written over it. Where it has left its foot
  // the ground goes dark, softer one row further down: a shadow under a place that has stepped up. While
  // it is up the country round the landmark is a step brighter; the landmark has its contrast already.
  // A step brighter, except the two lightest steps of a colour, which would go flat white (the ice did).
  const BRIGHT = new Uint8Array(256).map((_, c) => c && R[RAMP_OF[c]] && STEP_OF[c] < R[RAMP_OF[c]].length - 2 ? LIGHT[c] : c);
  function liftDest(scr, k, d, ox, oy) {
    const { VW, VH, fb } = scr, b = W.destBox[k], D = W.dest;
    const x0 = Math.max(b.x0, ox), x1 = Math.min(b.x1, ox + VW - 1), y0 = Math.max(b.y0, oy + d), y1 = Math.min(b.y1, oy + VH - 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const m = D[y * WW + x]; if ((m & 3) !== k) continue; const c = fb[(y - oy) * VW + (x - ox)]; fb[(y - oy - d) * VW + (x - ox)] = m & 4 ? c : BRIGHT[c]; }
    for (let y = Math.max(b.y0, oy); y <= Math.min(b.y1 + 1, oy + VH - 1); y++) for (let x = x0; x <= x1; x++) {
      const w = y * WW + x; if (y >= WH) continue; const here = (D[w] & 3) === k, under = y + d < WH && (D[w + d * WW] & 3) === k;
      if (here && !under) { const i = (y - oy) * VW + (x - ox); fb[i] = SHADE[SHADE[fb[i]]]; }
      else if (!here && y > 0 && (D[w - WW] & 3) === k && ((x + y) & 1)) { const i = (y - oy) * VW + (x - ox); fb[i] = SHADE[fb[i]]; }
    }
  }
  const cam = { x: T.x, y: 0 };
  let facing = 'down', flip = false, last = { ox: 0, oy: 0, VW: 1, VH: 1 }, focus = { x: 0, y: 0 };
  const list = [], mov = []; let still = null, moves = null;
  // The view from the Trailhead. On an upright phone the junction sign covers the lower half, so
  // the view sits lower to keep him above it, past the bottom edge of the map if it has to.
  // A wide view taller than about 600 pixels (the opening view) rests lower, down to the near edge of the
  // map, so the meadow, the lake and all three destinations are in frame under the skyline.
  // Since E5h the Trailhead stands low in the meadow, so a wide view sets him just above the timeline bar
  // (about a fifth of the view up from its bottom), which leaves the skyline in frame above the destinations.
  // Since F5a the wide view's rest is openFrame's, worked out again only when the view's size changes.
  let openKey = -1, openAt = null, openCover = 0;
  // On the few steps to the register and back (L6) the junction sign is put away, but the view keeps the frame
  // it had with the sign up, so it does not pan off and back again. regTrip is set as each frame is drawn.
  let signAt = null, regTrip = false;
  const vista = scr => {
    if (regTrip && signAt && signAt.size === scr.VW * 1e4 + scr.VH) return signAt.at;
    // Worked out again when the sign comes, goes or changes height too: it is not up on the first frames, it is
    // taller until its font has loaded, and closing it frees ground.
    const el = document.getElementById('fork'), up = !!el && !el.hidden, key = (scr.VW * 1e4 + scr.VH) * 1e4 + (up ? el.offsetTop + 1 : 0);
    if (key !== openKey) {
      // The sign's layout box, not its drawn one: it slides in when it first shows, and a box measured mid-slide is wrong.
      openKey = key; const k = (window.devicePixelRatio || 1) / scr.S;
      const sign = up && el.offsetWidth ? { x0: el.offsetLeft * k, x1: (el.offsetLeft + el.offsetWidth) * k, y0: el.offsetTop * k, y1: (el.offsetTop + el.offsetHeight) * k } : null;
      // On an upright phone the sign spans the width, so everything below its top counts as covered, like the bar (F8).
      openCover = scr.narrow && sign ? scr.VH - sign.y0 : barCss() * k;
      openAt = scr.narrow && sign ? openFrame(T, W.destBox, PLACES.slice(1), scr.VW, scr.VH, WW, WH + (scr.VH - sign.y0), scr.VH - sign.y0 + 4, null)
        : openFrame(T, W.destBox, PLACES.slice(1), scr.VW, scr.VH, WW, WH, barCss() * k, sign);
      if (sign) signAt = { size: scr.VW * 1e4 + scr.VH, at: openAt };
    }
    return openAt;
  };
  // Left alone at the Trailhead the view looks round (F5a; it was a sideways sway before): from the opening it
  // goes to each destination in the order of the junction sign, rests there, and comes home, over and over.
  // A destination's rest puts its name a little above the middle, right of the sign, so its peaks and its country show.
  // On an upright phone the sign spans the bottom, so the name sits 40% of the way down what shows above it, centred across the narrow view (F8). Skipped when everything is in frame.
  // restOn: the destination it rests on now, for the junction sign to light that plank (round 8, L22), or null.
  // It starts after 2 minutes with no input at all (T2, round 5): an idle animation, never part of the opening.
  // Any key, click, tap, wheel or drag stops it, and the camera eases back to him. tour=<seconds> in the
  // address starts it sooner, for screenshots.
  const ROUND = { hold: 5, go: 3.5 }, TOUR = (typeof location !== 'undefined' && +(/[?&]tour=([\d.]+)/.exec(location.search) || [])[1]) || 120;
  let restOn = null;
  const lookRound = (scr, t, hx, hy) => {
    const { VW, VH } = scr, stops = [[hx, hy]];
    for (let k = 1; k <= 3; k++) { const b = W.destBox[k], p = PLACES[k], cx = scr.narrow ? p.x : (b.x0 + b.x1) / 2 - VW * 0.1, cy = scr.narrow ? p.y + VH / 2 - 0.4 * (VH - openCover) : p.y + VH * 0.06; if (p.x - hx < -VW / 2 + 40 || p.x - hx > VW / 2 - 40 || p.y - hy < -VH / 2 + 20 || p.y - hy > VH / 2 - 60) stops.push([cx, cy, W.DEST[k]]); }
    if (stops.length < 2) return [hx, hy];
    const leg = ROUND.hold + ROUND.go, n = stops.length, i = Math.floor(t / leg) % n, u = smooth(ROUND.hold, leg, t % leg), a = stops[i], b = stops[(i + 1) % n];
    restOn = u === 0 ? a[2] || null : null;
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  };
  // The page never opens on a pan (T1). A new view size (the first frame, the canvas growing once the fonts
  // are in, a turned phone) puts the camera straight at its rest, and so does the sign settling in during the
  // first 3 seconds or while the web fonts are still loading (it is taller until its font loads). Later changes,
  // such as closing the sign, still ease. sized, seenKey: what the camera last settled for; born: its first frame.
  let past = 0, low = -1, nowT = 0, sized = '', seenKey = null, born = null;
  // walkTo: a leg that is walked over that part of its time and then stood still (the register, L2).
  // The beach (round 10, I4). Its trail keeps to the dry sand, and as the tide goes out he runs it farther out, over the
  // flat it bares and back up to where he stops. So where he is follows from the route's number and the tide, and the
  // water never reaches him: he keeps SAFE short of its line, more than a wave runs up. stop: where he stops, a share of
  // the trail. out: how far west of the trail he runs at each pixel along it at the lowest water, at most to LOW from the
  // high-water line, short of the stacks and the pools.
  const DRY = -9, LOW = 14, SAFE = 8, SHORE = (() => { const P = paths.beach, n = Math.floor(P.len), sand = [], far = [];
    for (let d = 0; d <= n; d++) { const a = P.at(d / P.len); if (W.coast(a.x, a.y) > -19) sand.push(d); let w = 0; while (w < 40 && W.coast(a.x - w, a.y) < LOW) w++; far.push(w); }
    const on = sand[0], stop = Math.round(lerp(on, sand[sand.length - 1], 0.76)), mean = d => { let s = 0; for (let k = -8; k <= 8; k++) s += far[clamp(d + k, 0, n)]; return s / 17; };
    return { stop: stop / P.len, out: far.map((_, d) => mean(d) * smooth(on, on + 34, d) * smooth(stop - 2, stop - 36, d)) }; })();
  // wade: how far out of that he is now, 0 to 1. The falling tide lets him farther out only while he runs. Stood on the
  // flat as the water comes in, he runs some way back up the sand each time it is SAFE from him (backTo), and stands
  // again. back: how far he has gone so, in pixels, while he goes.
  let wade = null, backTo = 1, back = 0;
  const wadeStep = (env, t, dt) => { const k = clamp((crit.ebbAt(t) - SAFE - DRY) / (LOW - DRY), 0, 1), was = wade;
    if (was == null || (env.moving && !env.running)) { wade = backTo = k; back = 0; return; }
    if (env.running) { wade = Math.min(k, was + dt * 1.2); backTo = 1; back = 0; return; }
    if (k < was) backTo = Math.max(0, k - 0.4);
    wade = Math.min(was, Math.max(backTo, was - dt * 1.2)); back = wade < was ? back + 20 * (was - wade) : 0; };
  // A point of a leg's trail, u of the way along the trail.
  const spot = (leg, u) => { const a = paths[leg.path].at(u); return leg.path === 'beach' ? { ...a, x: a.x - (SHORE.out[Math.round(u * paths.beach.len)] || 0) * (wade || 0) } : a; };
  // On the beach the view leans out to sea (sea: how much), so the water fills it and not the forest behind him.
  const where = (leg, q) => { if (leg.walkTo) q = Math.min(1, q / leg.walkTo); const a = spot(leg, lerp(leg.from, leg.to, q)), s = leg.to < leg.from ? -1 : 1; return { x: a.x, y: a.y, dx: a.dx * s, dy: a.dy * s, P: paths[leg.path], sea: leg.path === 'beach' ? smooth(0, 0.3, q) * smooth(1, 0.88, q) : 0 }; };
  // His footprints on the bared sand (round 10, I5): one every PACE pixels, left and right in turn, on sand the tide has
  // left and nowhere else. A print fades over KEEP seconds and goes at once when the water comes back over it. They are
  // laid only as he runs from one step to the next: put down somewhere else (a drag, a key, a place opened by its name),
  // he leaves none on the way, and those of a run he is no longer on go too.
  const PACE = 6, KEEP = 45, tracks = []; let paced = null; window.__tracks = tracks;
  function footprints(scr, leg, q, env, t, ox, oy) {
    if (leg.path !== 'beach') paced = null;
    else { const len = paths.beach.len, n = Math.floor(q * len / PACE), ran = env.running && paced != null && n >= paced && n - paced < 10;
      if (!env.running && (paced == null || env.moving)) tracks.length = 0;
      for (let k = ran ? paced + 1 : n + 1; k <= n; k++) { const a = spot(leg, k * PACE / len), b = spot(leg, Math.min(1, (k + 1) * PACE / len)), l = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / l, dy = (b.y - a.y) / l, s = k & 1 ? 1.5 : -1.5, x = a.x - dy * s, y = a.y + dx * s, c = W.coast(x, y);
        if (c > -3 && c < crit.ebbAt(t) - 3) tracks.push({ x, y, dx, dy, c, t }); }
      paced = n; }
    for (let i = tracks.length - 1; i >= 0; i--) { const m = tracks[i], age = (t - m.t) / KEEP; if (age > 1 || crit.ebbAt(t) < m.c + 3) { tracks.splice(i, 1); continue; }
      for (const f of [0, 1]) { const x = Math.round(m.x + m.dx * f) - ox, y = Math.round(m.y + m.dy * f) - oy; if (x < 0 || y < 0 || x >= scr.VW || y >= scr.VH || bayer(x + ox, y + oy) < 3 * age - 2) continue;
        scr.fb[y * scr.VW + x] = R.ash[age < 0.25 ? 0 : age < 0.5 ? 1 : 2]; } }
  }
  // The trail still ahead of him on this leg, for the animals that let him by (round 10, E4): asked for a spot of the map,
  // it answers how far along the trail he is from the place nearest it, in pixels, or null where the trail ahead does not
  // come within 9 of it. Its points are worked out only when something asks: in most frames nothing is near a trail.
  const roadOf = (leg, q) => { let pts = null; return (x, y) => {
    if (!pts) { const P = paths[leg.path], s = leg.to < leg.from ? -1 : 1, u = lerp(leg.from, leg.to, leg.walkTo ? Math.min(1, q / leg.walkTo) : q), far = Math.min(640, Math.abs(leg.to - u) * P.len); pts = []; for (let d = 0; d <= far; d += 6) { const a = spot(leg, u + s * d / P.len); pts.push([a.x, a.y, d]); } }
    let best = null, bd = 9; for (const p of pts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p[2]; } } return best; }; };
  // Which way he faces (T37): from where the trail takes him over the next 32 pixels (and the 8 behind), not
  // the step under his feet, since a trail drawn on a diagonal steps sideways and up in turn, and the zigzag
  // up a cliff is one climb. Then with some give: he turns to
  // walk up or down the screen only when the way ahead is nearly upright, back to his side only when it
  // leans clearly sideways, and to his other side only when it leans clearly the other way. In between he
  // keeps the way he faced.
  function face(leg, q) {
    if (leg.walkTo) q = Math.min(1, q / leg.walkTo);
    const P = paths[leg.path], s = leg.to < leg.from ? -1 : 1, u = lerp(leg.from, leg.to, q), a = spot(leg, clamp(u - s * 8 / P.len, 0, 1)), b = spot(leg, clamp(u + s * 32 / P.len, 0, 1));
    let dx = b.x - a.x, dy = b.y - a.y; const n = Math.hypot(dx, dy);
    if (n < 3) return;
    dx /= n; dy /= n;
    if (facing === 'side') {
      if (Math.abs(dx) < 0.3) facing = dy < 0 ? 'up' : 'down';
      else if ((dx < 0) !== flip && Math.abs(dx) > 0.55) flip = dx < 0;
    } else if (Math.abs(dx) > 0.6) { facing = 'side'; flip = dx < 0; }
    else if (Math.abs(dx) < 0.3) facing = dy < 0 ? 'up' : 'down';
  }
  const target = (scr, here, env) => {
    // env.lead: the hand-off from the opening frame to following him, eased over 2 seconds in pixel.js (F6).
    const v = vista(scr), k = !env || env.lead === undefined ? smooth(0, 60, Math.hypot(here.x - T.x, here.y - T.y)) : env.lead;
    return [lerp(v.x, here.x - here.sea * scr.VW * (scr.narrow ? 0.3 : 0.2), k), lerp(v.y, here.y - 24, k)];
  };

  // The roam areas' colours, one per kind, none of them a colour of the ground (T32).
  const ROAM_C = { elk: R.yellow[1], moose: R.lupine[2], goat: R.white[1], sheep: R.lamp[0], bear: R.pink[2], marmot: R.sky[4] || R.white[0], squirrel: R.red[1], gulls: R.jay[3], birds: R.aurora[2], shore: R.sand[2], bluebird: R.jay[2] };
  function roamArea(scr, a, ox, oy) {
    const c = a.c || ROAM_C[a.kind] || R.white[1], cx = a.x - ox, cy = a.y - oy, x0 = Math.floor(cx - a.rx - 2), x1 = Math.ceil(cx + a.rx + 2), y0 = Math.floor(cy - a.ry - 2), y1 = Math.ceil(cy + a.ry + 2);
    if (x1 < 0 || y1 < 0 || x0 >= scr.VW || y0 >= scr.VH) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const q = Math.hypot((x - cx) / a.rx, (y - cy) / a.ry), edge = (1 - q) * Math.min(a.rx, a.ry);
      if (edge < -2 || edge > 1.2 && ((x + y) & 3)) continue;
      scr.set(x, y, edge < 0 ? c : edge < 1.2 ? INK : c);
    }
    tinyText(scr, Math.round(cx), Math.round(cy - a.ry - 9), (a.label || UI.debug.animals[a.kind] || a.kind).toUpperCase(), c);
  }
  // The spawn menu (C4): each map animal with its homes, each named after the nearest place the map names
  // (a joke sign within 160 pixels, else the nearest of the four places, as "near ..." or "east of ...").
  const placeName = (x, y) => {
    let best = null, bd = 160; for (const [sx, sy, id] of spots.signs) { const d = Math.hypot(sx - x, sy - y); if (d < bd && SIGNS[id]) { bd = d; best = SIGNS[id].split(',')[0]; } }
    if (best) return best;
    let pd = 1e9, at = null; for (const p of PLACES) { const d = Math.hypot(p.x - x, p.y - y); if (d < pd) { pd = d; at = p; } }
    const dx = x - at.x, dy = y - at.y, way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
    return (pd < 150 ? UI.debug.near : way + ' of') + (at.id === 'trailhead' ? ' the ' : ' ') + DEST_NAMES[at.id];
  };
  // A name that comes up twice in one animal's list gets a number, so every choice reads differently.
  const spawnList = () => crit.homes().map(({ kind, homes }) => { const names = homes.map(([x, y]) => placeName(x, y)), seen = {};
    return { kind, name: UI.debug.animals[kind] || kind, homes: names.map(n => names.filter(m => m === n).length > 1 ? n + ' ' + (seen[n] = (seen[n] || 0) + 1) : n) }; });

  await rest();
  return {
    animals,
    name: 'world', paths, spawnList, homeAt: (kind, i) => { const k = crit.homes().find(q => q.kind === kind); return (k && k.homes[i]) || null; }, actors: () => crit.actors(), doAct: (i, name, t) => crit.doAct(i, name, t), spawn: (kind, i) => { const ok = crit.spawn(kind, i); for (const it of crit.items) if (!things.includes(it)) { things.push(it); still = null; } return ok; }, lakeIn, lakeMid, lakeOut, spiresIn, stackIn, T, WW, WH,
    // For the trail map sheet (L9): the peak's summit and the six Spires summits on the map, and the picture's
    // frame: the box round the Trailhead and the three destinations' countries with a margin, widened to the
    // sheet's shape (8 by 5) and kept on the map.
    peakTop: [spots.flags.stack.x, spots.flags.stack.y - spots.flags.stack.lift], spireTops: spots.spireTops,
    mapFrame() {
      let x0 = T.x, x1 = T.x, y0 = T.y, y1 = T.y;
      for (let k = 1; k <= 3; k++) { const b = W.destBox[k]; if (b.x1 < 0) continue; x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); y0 = Math.min(y0, b.y0); y1 = Math.max(y1, b.y1); }
      x0 -= 40; x1 += 40; y0 -= 30; y1 += 40;
      let w = x1 - x0, h = y1 - y0; if (w / h < 1.6) { const d = h * 1.6 - w; x0 -= d / 2; w = h * 1.6; } else { const d = w / 1.6 - h; y0 -= d / 2; h = w / 1.6; }
      w = Math.min(w, WW); h = Math.min(h, WH); x0 = clamp(x0, 0, WW - w); y0 = clamp(y0, 0, WH - h);
      return { x: Math.round(x0), y: Math.round(y0), w: Math.round(w), h: Math.round(h) };
    },
    // The distances (L8), all read off the map's own trails at one scale, as a trail sign gives them: to the
    // lake's shore along the loop (where it comes out by the water), to the foot of the peak's ridge, to base
    // camp; and the lake loop all the way round, for the trail map. Round 3 wrote the lake's 5.2 by hand.
    lengths: () => { const km = (k, f = 1) => Math.round(paths[k].len * f * KM * 10) / 10; return { lake: km('lake', lakeOut), loop: km('lake'), stack: km('stack'), spires: km('spires') }; },
    // The stretch of the lake's loop that the forest stands for, in kilometres, for the distances on its signs.
    forestKm: paths.lake.len * (lakeMid - lakeIn) * KM,
    dur: leg => leg.secs || Math.abs(leg.to - leg.from) * paths[leg.path].len / RUN,
    // The way in (round 8, J13): a route asked for while he is still coming up from the foot of the map
    // waits at the junction until he is there. And he stops short of the herd while it crosses the bottom trail
    // (round 10, E5): he is still on his way, so the button says Stop and he goes on by himself when they are over.
    hold: env => !!env.arrive || crit.holds(),
    // How far a leg is, in the same kilometres, for the arm of a sign that leads over the map (round 10, I4).
    km: leg => Math.abs(leg.to - leg.from) * paths[leg.path].len * KM,
    // On the beach he stops for the view, with no card (app.js, isView).
    stops: leg => leg.path === 'beach' ? [{ id: 'view:beach', at: SHORE.stop }] : [],
    // North on the map is uphill, which is all the profile along the bottom needs. But the beach is the sea's level, the
    // lowest there is.
    elev: (leg, q) => leg.path === 'beach' ? -24 : (T.y - where(leg, q).y) * 0.8,
    // One frame of the map from a fixed spot, without him: the picture on the trail map.
    still(scr, x, y, env) {
      const keep = [cam.x, cam.y, last, focus, facing, flip];
      this.draw(scr, { ...env, dt: 0, moving: false, home: false, idle: 0, look: { x: 0, y: 0 }, hideMe: true, fixed: { x, y } }, { path: 'lake', from: 0, to: 0 }, 0);
      [cam.x, cam.y, last, focus, facing, flip] = keep;
    },
    // The named place nearest a spot of the map and within `reach` of it, or '' (round 10, H14: what the binoculars
    // are over): the Trailhead and the three destinations, the places the signs name, and the lookout.
    nameAt(x, y, reach) {
      let best = '', bd = reach; const near = (px, py, name) => { const d = Math.hypot(px - x, py - y); if (d < bd && name) { bd = d; best = name; } };
      near(T.x, T.y, DEST_NAMES.trailhead); for (const id of ['lake', 'stack', 'spires']) near(spots.places[id][0], spots.places[id][1], DEST_NAMES[id]);
      for (const [sx, sy, id] of spots.signs) near(sx, sy - 8, SIGNS[id]);
      if (spots.lookout) near(spots.lookout[0], spots.lookout[1] - 14, NAMES.lookout);
      return best;
    },
    // Back from the register's close-up (L6) the view opens on the Trailhead's own frame, not one leaning toward him.
    enter(scr, leg, q) { wade = null; regTrip = leg.path === 'register'; const [tx, ty] = target(scr, where(leg, q), regTrip ? { lead: 0 } : undefined); cam.x = tx; cam.y = ty; },
    focus: () => focus,
    resting: () => restOn,
    // The spot of the map under a point of the screen.
    at: (sx, sy) => ({ x: sx + last.ox, y: sy + last.oy }),
    // Where the camera is, to a hundredth of a pixel, for the page's word on whether the view is at rest.
    camKey: () => cam.x.toFixed(2) + ',' + cam.y.toFixed(2),
    // Which way he faces, for the test scripts (B8): 'side-l', 'side-r', 'up' or 'down'.
    pose: () => facing === 'side' ? (flip ? 'side-l' : 'side-r') : facing,
    // The four places he can be sent to, for the page to pin a name on. The page keeps a name on screen
    // when its place is out of view.
    // A place's tag rises and brightens with it when it lifts (E5j): lift is how far up it is, 0 to 1.
    labels() { return PLACES.map(d => { const k = W.DEST.indexOf(d.id), l = k > 0 ? lifted[k] : 0; return { id: 'go:' + d.id, name: DEST_NAMES[d.id], x: d.x - last.ox, y: d.y - last.oy - 2 * l, lift: l }; }); },
    // What is under a point of the screen: a sign with a name, the kiosk, a cat.
    pick(sx, sy) {
      const wx = sx + last.ox, wy = sy + last.oy;
      for (let i = 0; i < spots.signs.length; i++) { const s = spots.signs[i]; if (Math.abs(wx - s[0]) < 8 && wy > s[1] - 17 && wy < s[1] + 3) return { label: SIGNS[s[2]], x: s[0] - last.ox, y: s[1] - 18 - last.oy, what: 'sign:' + i }; }
      const c = kit.pick(wx, wy); if (c) return { label: c.label, x: c.wx - last.ox, y: c.wy - last.oy, act: c.act };
      // Every animal on the map answers a click (round 6, note 10); critters.js says which is under the point.
      { const a = crit.pick(wx, wy, last.ox, last.oy) || life.pick(wx, wy); if (a) { pokeAt = [wx, wy]; return { label: a.label, x: a.wx - last.ox, y: a.wy - last.oy, act: a.act }; } }
      if (spots.lookout) { const [lx, ly] = spots.lookout; if (Math.abs(wx - lx) < 9 && wy > ly - 30 && wy < ly + 2) return { label: NAMES.lookout, x: lx - last.ox, y: ly - 31 - last.oy, what: 'lookout' }; }
      // The register's box and the conditions board beside it are one thing to click (round 8, F1; TJ's note 6):
      // one box round the pair and the gap between them, one name tag over its middle in the register's own
      // words. It opens the register's scene, where the notebook, the conditions and the map open from.
      { const [rx, ry] = spots.register, [kx, ky] = spots.kiosk, x0 = Math.min(rx - 6, kx - 14), x1 = Math.max(rx + 6, kx + 14), y0 = Math.min(ry - 21 - (regBox.up ? FLAG_UP : 0), ky - 27), y1 = Math.max(ry + 2, ky + 3);
        if (wx > x0 && wx < x1 && wy > y0 && wy < y1) { return { label: NAMES.register, x: Math.round((x0 + x1) / 2) - last.ox, y: y0 - last.oy, act: 'register' }; } }
      // The tide pool to find (E7), only while the low water has left it.
      { const p = crit.findPool(nowT); if (p && Math.abs(wx - p.x) <= p.rx + 3 && Math.abs(wy - p.y) <= p.ry + 3) return { label: NAMES.tidepool, x: p.x - last.ox, y: p.y - p.ry - 5 - last.oy, act: 'pool' }; }
      { const k = destUnder(wx, wy); if (k) return { label: DEST_NAMES[W.DEST[k]], named: true, x: sx, y: sy, act: 'dest:' + W.DEST[k] }; }
      return null;
    },
    // Where a map event happens (round 6, note 26): the face or the serac that falls, the summit, the edge of
    // the marine layer, or what the animals and the timed events say. And how far to look from where the
    // camera rests to put a point of the map in the middle of the view.
    where(name) {
      if (/^ava\d$/.test(name)) { const A = AVS[+name[3]]; return A ? [A.AX[A.AX.length >> 1], A.AY[A.AY.length >> 1]] : null; }
      if (name === 'avalanche') return AVS.length ? [AVS[AVS.length >> 1].AX[AVS[AVS.length >> 1].AX.length >> 1], AVS[AVS.length >> 1].AY[AVS[AVS.length >> 1].AY.length >> 1]] : null;
      if (name === 'serac') { const k = SER.length < 2 ? -1 : serNow(); return k < 0 ? null : [SER[k][0], SER[k][1]]; }
      // The shooting star falls in the top of whatever view is up, over the sky, so its button sends the view up to
      // the volcano's summit, where the sky is (round 8, K5: from the Trailhead it fell where no sky showed).
      if (name === 'squall' || name === 'lens' || name === 'star') return spots.summit || null;
      if (name === 'shower') return [lx0 - 50, (ly0 + ly1) >> 1];
      return crit.where(name) || ev.where(name) || life.where(name);
    },
    // The weather at a moment, for the side scenes. The marine layer (the forest's rain and fog, note 13), and
    // for the other scenes (round 8, E1) what else the map's sky is doing: snow, while the squall is over the
    // volcano; banner, the spindrift as it clears; the map's gusts and the shadows of its fair-weather
    // clouds over a place ('lake', 'peak' or 'spires'). gust answers as gustOver does; shade answers how far
    // a shadow has crossed the place, from 1 (coming in from the west) to -1 (gone east), or null. wind is the squall's
    // own (round 10, G5): it rises from the squall's first moment, some three seconds before snow has any flakes, and
    // dies as the cloud moves off.
    sky: t => { const w = weather(t), q = AVA.squall >= 0 ? t - AVA.squall : -1;
      w.snow = q < 0 ? 0 : smooth(SQ.build - 3, SQ.build + 2, q) * smooth(SQ.clear + 2, SQ.clear - 3, q);
      w.wind = q < 0 ? 0 : smooth(0, SQ.build - 2, q) * smooth(SQ.end, SQ.clear, q);
      w.banner = q < 0 ? 0 : smooth(SQ.clear - 4, SQ.clear + 1, q) * smooth(SQ.end, SQ.end - 4, q);
      // dusting (round 10, F8): the snow the squall leaves lying at camp. It settles while the snow falls and melts
      // over the minute after the last flake, so it is counted from the squall's start, which outlasts the squall.
      { const d = AVA.dust < 0 ? -1 : t - AVA.dust; w.dusting = d < 0 ? 0 : smooth(SQ.build, SQ.build + 8, d) * smooth(SQ.clear + 2 + DUST_MELT, SQ.clear + 2, d); }
      w.gust = place => gustOver(PLACE[place][0], PLACE[place][1], t);
      w.shade = place => { for (let k = 0; k < 4; k++) { const u = (PLACE[place][0] - fairX(k, t) - 8) / (FAIR[k].cw * 2.2); if (u > -1 && u < 1) return u; } return null; };
      return w; },
    shower: () => showerK,
    // The mountain's clock while another scene is on screen (round 8, H15): the faces slide and the summit
    // squall comes round as they do on the map, unseen and unheard, so the sky a high scene reads is the
    // one the map would show. The view given is nowhere, so nothing is sounded or counted as observed.
    tick(t) { avalancheStep(t, null, 1e9, 1e9, 0, 0); },
    // The map's alpenglow for a side scene that looks up at summits (round 8, L8): how strong it is now, and its
    // colours. Asking is what lets the light turning with that scene on screen start it, as the map would.
    glow(env) { life.turn(env.t, env.mix); return life.alpenglow(env.t, env.dawn); },
    climb(env) { return life.climb(env.t); },
    alpen: ALPEN,
    // What the sky is doing, for the debug panel's one line (round 8, H13): the marine layer's part of its
    // round (rolling in, drizzling, breaking up, fog left in the trees, the ground drying, or clear), and the
    // summit's squall or the spindrift after it. The names are the keys of `debug.sky` in the words.
    skyNow(t) { const w = this.sky(t), out = [w.rain > 0.05 ? 'drizzle' : w.deck > 0.02 ? (w.s < 20 ? 'rolling' : 'breaking') : w.fog > 0.05 ? 'fog' : w.wet > 0.05 ? 'drying' : 'clear'];
      if (w.snow > 0.05) out.push('squall'); else if (w.banner > 0.05) out.push('banner'); return out; },
    // Where a thing on the kiosk's board lives or happens (round 8, H9), by the board's name for it: an animal
    // where it is now, an event where it happens, the weather where it comes in, the cats at the kiosk, the
    // sky's own (shooting stars, the aurora) over the volcano's summit, and what lives only in a side scene
    // at that scene's place on the map.
    whereIs(key) {
      const as = { whale: 'breach', orca: 'orcas', rain: 'shower', marine: 'shower', owl: 'hoot', foxfire: 'hoot', star: 'lens', aurora: 'lens' };
      if (key === 'cats') return spots.kiosk;
      // The trail map's legend (round 9, C2): a sign by its id, the lookout, and a side scene at its place on the map.
      if (key.startsWith('sign:')) { const s = spots.signs.find(q => q[2] === key.slice(5)); return s ? [s[0], s[1]] : null; }
      if (key === 'lookout') return spots.lookout ? [spots.lookout[0], spots.lookout[1]] : null;
      if (key.startsWith('scene:')) return PLACE[{ forest: 'lake', lakeside: 'lake', wall: 'peak', climb: 'spires' }[key.slice(6)]] || null;
      if (key === 'pika') return PLACE.peak;
      // The roped pair are seen only from base camp, at the head of the Spires trail.
      if (key === 'climbers') return PLACE.spires;
      if (key === 'headlamps') { const P = W.trackUp || []; return P.length ? [P[P.length >> 1][0], P[P.length >> 1][1]] : null; }
      return crit.lives(key) || this.where(as[key] || key);
    },
    lookFor: (x, y) => [x - cam.x, y - cam.y],
    // Where a thing that moves is at time t, by its event's name or the board's name for it (round 9, C5): the
    // ferry, the pod, a tumbleweed or a dust devil; null while none is out.
    moving(key, t) { const name = key === 'orca' ? 'orcas' : key; return crit.moving(name, t) || ev.moving(name, t); },
    // The board has sent the view to key (L19): an animal there gets its ring when the view arrives.
    ringOn(key) { SENT.who = key ? sentTo(key, this.whereIs(key)) : null; SENT.at = performance.now() / 1000; SENT.t0 = -1; SENT.still = 0; },
    // The debug panel's start buttons (E5f): each moves its event's clock so the event begins now.
    // The weather's own buttons work in every scene (round 8, E1; TJ: the weather is managed from the debug
    // panel). place: the side scene's country ('lake', 'peak' or 'spires'); on the map, where he stands.
    trigger(name, t, place) {
      const spot = PLACE[place] || [lastHere.x, lastHere.y];
      // A gust that reaches the spot now; the first fair-weather cloud, moved to just west of it so that its
      // shadow comes over; and a clear sky: the marine layer gone and the squall over.
      if (name === 'gustnow') { askGust(spot[0], spot[1], t); return true; }
      if (name === 'shade') { const span = WW + 300, want = spot[0] - 8 - FAIR[0].cw * 1.4 + 150; fairOff = ((want - t * 5) % span + span) % span; if (!PLACE[place]) shadeOn(spot, t); return true; }
      if (name === 'clear') { const s = weather(t).s; if (s < RAIN.gone) rainAhead += RAIN.gone + 1 - s; if (AVA.squall >= 0) AVA.squall = t - SQ.end; AVA.dust = -1; return true; }
      if (name === 'shower') { const n = Math.floor((t + rainAhead + RAIN.cycle - 10) / RAIN.cycle) + 1; rainAhead = n * RAIN.cycle - t - RAIN.cycle + 10; return true; }
      // An avalanche now: on a face still under snow, picked at random (any face, covered again first, if none
      // is), or on the face asked for (ava0 is the westernmost).
      if (name === 'avalanche' || /^ava\d$/.test(name)) { let f = name === 'avalanche' ? -1 : +name[3]; if (!AVS.length || f >= AVS.length) return false;
        if (f < 0) { const snowy = snowyFaces(), pool = snowy.length ? snowy : AVS.map((_, k) => k); f = pool[Math.floor(hash(Math.floor(t * 10), 8, 4792) * pool.length)]; }
        // A squall cut short while its snow still falls leaves no dusting either (round 10, F8).
        if (AVA.squall >= 0 && t - AVA.squall < SQ.clear + 2) AVA.dust = -1;
        AVA.squall = -1; slide(f, t); return true; }
      // The summit squall now: it puts the snow back on every bare face.
      if (name === 'squall') { if (!AVS.length) return false; startSquall(t); return true; }
      if (name === 'serac') { const k = SER.length < 2 ? -1 : serNow(); if (k < 0) return false; const n = Math.floor((t + serAhead + SLOT - 15) / SLOT) + 1; serAhead = n * SLOT + 10 * hash(n, 3, 4741) - t - SLOT + 15; serPick = { n, k }; return true; }
      if (name === 'lens') return startLens(t);
      return ev.trigger(name, t) || crit.trigger(name, t) || life.trigger(name, t);
    },
    can: name => ev.can(name) && life.can(name) && crit.can(name),
    act(id, env, x, y) { if (id === 'pool') { env.found('tidepool'); return false; }
      // The ferry's horn (round 10, E16): each blast is heard out before the next, however fast it is tapped.
      if (id === 'ferry') { if (env.t < tooted || env.t - tooted > 1.7) { tooted = env.t; env.sfx('horn', 1, x, y); } env.found('ferry'); return true; }
 if (id.startsWith('dest:')) { const k = W.DEST.indexOf(id.slice(5)); if (lifted[k] > 0.5) return false; tapped = k; tapUntil = env.t + 3; return true; } if (/^(animal|orca|jelly|flock|air):|^whale$/.test(id)) { const snd = crit.click(id, pokeAt[0], pokeAt[1], env.t); if (snd) env.sfx(snd, 1, x, y); return true; } if (id.startsWith('duck:')) { env.sfx(life.click(env.t), 1, x, y); return true; } return id.startsWith('cat:') ? kit.click(id.slice(4), env, x, y) : false; },
    draw(scr, env, legOn, qOn) {
      const { VW, VH, fb } = scr, { t, tq, dt } = env; nowT = t;
      // The way in (J13): while he comes up the trail from the foot of the map, that trail is the stretch
      // he is drawn on. The view is the opening's all the while, since it does not follow him at home.
      const leg = env.arrive ? env.arrive.leg : legOn, q = env.arrive ? env.arrive.q : qOn;
      regTrip = leg.path === 'register';
      if (leg.path === 'beach') wadeStep(env, t, dt);
      const here = where(leg, q); lastHere = here;
      if (env.moving || env.arrive) face(leg, q);
      if (env.home && !env.arrive) facing = 'down';
      // Running back from the tide he heads up the sand, and at his stop he looks out to sea.
      if (back || env.shown === 'view:beach') { facing = 'side'; flip = !back; }

      // Camera: the whole view from the Trailhead, then follow him.
      let [tx, ty] = target(scr, here, env);
      env.touring = env.home && env.idle > TOUR && !env.calm && Math.abs(env.look.x) + Math.abs(env.look.y) < 1;
      restOn = null; if (env.touring) [tx, ty] = lookRound(scr, env.idle - TOUR, tx, ty);
      if (born === null) born = t;
      const size = VW + 'x' + VH + (scr.narrow ? 'n' : ''), jump = env.home && (size !== sized || ((t - born < 3 || (document.fonts && document.fonts.status === 'loading')) && openKey !== seenKey)); sized = size; seenKey = openKey;
      const damp = env.calm || jump ? 1 : 1 - Math.exp(-dt * 3.2);
      cam.x += (tx - cam.x) * damp; cam.y += (ty - cam.y) * damp;
      // The ease ends: the last twentieth of a pixel is closed at once, so the view comes to rest (round 9, A2).
      if (Math.abs(tx - cam.x) < 0.05) cam.x = tx; if (Math.abs(ty - cam.y) < 0.05) cam.y = ty;
      // A zoom step keeps one spot of the map under the pointer: the camera goes straight to its new rest and the dragged view makes up the difference.
      if (env.anchor && !env.fixed) { const a = env.anchor; cam.x = tx; cam.y = ty; env.look.x = a.wx - a.sx + VW / 2 - cam.x; env.look.y = a.wy - a.sy + VH / 2 - cam.y; env.anchor = null; }
      // How far a drag may take the view: the hard limits below keep the edge of the world out of sight,
      // and the last 26 pixels before them push back.
      // The timeline bar covers the bottom of the view, so the view may go that much further down and the
      // bottom of the map (the river's mouth, the dry corner) can be brought up above it (D11).
      const bar = barCss() * (window.devicePixelRatio || 1) / scr.S;
      if (!env.fixed) { const M = 26, b = { x0: Math.min(0, VW / 2 + M - cam.x), x1: Math.max(0, WW - VW / 2 - M - cam.x), y0: Math.min(0, VH / 2 + M - cam.y), y1: Math.max(0, WH - VH / 2 - M + bar - cam.y) }; if (VW >= WW) b.x0 = b.x1 = 0; env.lookBox = b; }
      let cx = cam.x + env.look.x, cy = cam.y + env.look.y;
      cx = VW >= WW ? WW / 2 : clamp(cx, VW / 2, WW - VW / 2);
      // Both ease, so when photo mode takes the panels away the view glides up off the map's dark edge (round 9, B5).
      const ease = env.fixed ? 0 : jump ? 1 : Math.min(1, dt * 4);
      past += ((scr.narrow && env.home && !photoOn() ? VH * 0.34 : 0) - past) * ease; low = low < 0 ? bar : low + (bar - low) * ease;
      // Down, the view may go past the map's foot by what the bar (and on a phone the panels) cover. The
      // limit closes smoothly as the view grows to the map's height, so a zoom out never jumps at the end (F4).
      cy = clamp(cy, VH / 2, Math.max(VH / 2, WH - VH / 2 + past + low));
      const ox = env.fixed ? env.fixed.x : Math.round(cx - VW / 2), oy = env.fixed ? env.fixed.y : Math.round(cy - VH / 2);
      last = { ox, oy, VW, VH };
      if (!env.fixed) aim(env.ptr ? this.pick(env.ptr[0], env.ptr[1]) : null);
      prep(ox, oy, env.fixed);
      // The night sky is pinned to the world's own sky, laid out over a height that keeps the aurora in its dark upper part.
      scr.sky = { ox, oy, w: WW, h: 330, moon: [1180, 60] };

      // Ground. West of the weather's edge, once the drizzle has wet it, the wet copy.
      gNow = env.mix > 0.5 ? groundDusk() : ground;
      const sky = weather(t), wetOn = DEBUG.clouds && sky.wet > 0.3, gWet = wetOn ? wetCopy(env.mix > 0.5) : gNow;
      for (let y = 0; y < VH; y++) {
        const wy = oy + y, row = y * VW;
        if (wy < 0) { fb.fill(R.skyband[0], row, row + VW); continue; }
        if (wy >= WH) { const my = 2 * WH - 1 - wy, a = Math.max(0, ox), b = Math.min(WW, ox + VW); fb.fill(R.grass[2], row, row + VW); if (my >= 470 && b > a) fb.set(gNow.subarray(my * WW + a, my * WW + b), row + (a - ox)); continue; }
        const a = Math.max(0, ox), b = Math.min(WW, ox + VW);
        if (a > ox) fb.fill(wy < 330 ? R.sky[2] : R.grass[2], row, row + (a - ox));
        if (b < ox + VW) fb.fill(wy < 330 ? R.sky[2] : R.grass[2], row + (b - ox), row + VW);
        if (b > a) { const e = wetOn ? clamp(Math.round(frontAt(wy, sky)), a, b) : a; if (e > a) fb.set(gWet.subarray(wy * WW + a, wy * WW + e), row + (a - ox)); if (b > e) fb.set(gNow.subarray(wy * WW + e, wy * WW + b), row + (e - ox)); }
      }
      // With the Trees switch off, the snags and shadows painted into the ground give way to what lay under them.
      if (!DEBUG.trees) for (let y = Math.max(0, -oy); y < Math.min(VH, WH - oy); y++) { const wy = y + oy, row = y * VW; for (let x = Math.max(0, -ox); x < Math.min(VW, WW - ox); x++) { const c = W.bare[wy * WW + x + ox]; if (c) fb[row + x] = c; } }
      avalancheStep(t, env, ox, oy, VW, VH);
      avalancheCover(fb, VW, VH, ox, oy, t);
      // Fair (round 10, D7): the sky's one line reads clear and nothing more, or the Clouds switch has the weather off.
      crit.weather(Math.max(sky.fog, sky.deck * 0.8), (x, y) => fogIn(x, y, sky), !DEBUG.clouds || this.skyNow(t).join() === 'clear');
      // The alpenglow (round 8, E2): for a while at Dusk the last light reaches three times as far down every
      // summit and turns warm, orange at the tips and rose below, where the usual glow is the snow's cool pink.
      // On Mount Monolith as on the Spires (TJ, round 8: it is the same sun).
      life.under(DEBUG.clouds ? sky : null, env.hour);
      const glow = life.alpenglow(t, env.dawn), calm = life.calm(t); if (calm > 0.8 && life.lake && inClear(scr, (life.lake.x0 + life.lake.x1) / 2 - ox, (life.lake.y0 + life.lake.y1) / 2 - oy, 0)) saw('calm');
      // Seen on any summit in the view: a tower's tip, or the skyline of Mount Monolith and the ranges.
      if (glow > 0.5 && (tipTop.some(top => top.some((y, x) => y >= 0 && inClear(scr, x - ox, y - oy + 20, 0))) || skyTop.some((y, x) => y >= 0 && x % 8 === 0 && inClear(scr, x - ox, y - oy + 12, 0)))) saw('alpenglow');
      // As the evening's alpenglow climbs (round 9, E2) its warm band shrinks up each summit to the cut, lower
      // summits first; under the cut a tower's tip keeps the snow's cool pink it has all Dusk.
      const climb = life.climb(t);
      if (env.mix > 0.02) for (let n = 0; n < 2; n++) { const top = tipTop[n], warm = glow, H = Math.round(TIP_H[n] * (1 + 2.2 * warm)), k = 6 + n, fin = n === 0, left = fin ? ALPEN.last(climb) : glowLeft(climb, TIP_R[n]);
        for (let x = Math.max(0, ox); x < Math.min(WW, ox + VW); x++) { const y0 = top[x]; if (y0 < 0) continue; const cut = y0 + H * left;
          for (let y = Math.max(y0, oy); y < Math.min(y0 + H, oy + VH, WH); y++) { if (W.dest[y * WW + x] !== k) continue; const hot = warm > 0 && left > 0 && glowCut(x, y, cut), d = (y - y0) / (hot ? H : TIP_H[n]); if (d < 1 && bayer(x, y) < env.mix * Math.pow(1 - d, 0.8)) { const i = (y - oy) * VW + (x - ox); fb[i] = hot && bayer(x + 2, y + 1) < warm ? (fin ? (d < 0.06 + 0.1 * bayer(x + 1, y + 3) ? ALPEN.rim : ALPEN.fin) : ALPEN[d < 0.3 ? 0 : 1])[fb[i]] : GLOW[fb[i]]; } } } }
      // The same light on Mount Monolith and the ranges: a band below the skyline, a quarter of each mountain's
      // height (never under 84), thinning downward. The Spires and the Peak have had theirs above. It is measured
      // from half way between the summit nearest the column and the column's own top, so on a broad dome it
      // follows the slopes; its depth wanders a little along the skyline; and its orange gives way to rose
      // through a dither (TJ, 25 November: on Mount Monolith it ended on a straight line, too shallow for so
      // tall a mountain).
      if (glow > 0.02 && env.mix > 0.02) {
        for (let x = Math.max(0, ox); x < Math.min(WW, ox + VW); x++) { if (skyTop[x] < 0 || glowLeft(climb, glowR[x]) <= 0) continue; const y0 = Math.round((skyTop[x] + skyOwn[x]) / 2), H = Math.round(glowH[x] * glow);
          for (let y = Math.max(y0, oy); y < Math.min(y0 + H, oy + VH, WH); y++) { const i = (y - oy) * VW + (x - ox); fb[i] = skyGlowAt(x, y, fb[i], glow, climb, env.mix); } } }
      // And the sky behind the lit summits warms with them (round 9, E3): a level band from SKYW rows over the map's
      // highest summit, at its warmest SKYW rows below that and on down to the skyline (warmSky in core.js). It
      // fades as the last summit's light goes. Measured from each column's own summit it rose in a plume over every
      // peak, and fading column by column it broke into stripes.
      const sk = env.mix * glow * glowLeft(climb, 1);
      // It only turns the sky's own colours, so it runs down every column to where the sky can end (330).
      if (glow > 0.02 && sk > 0) for (let x = Math.max(0, ox); x < Math.min(WW, ox + VW); x++)
        for (let y = Math.max(skyLo - SKYW, oy, 0); y < Math.min(330, oy + VH); y++) { const i = (y - oy) * VW + (x - ox); fb[i] = warmSky(x, y, fb[i], sk, skyLo); }
      // The water takes env.wt, which steps under reduced motion (round 9, F3).
      const wt = env.wt ?? t;
      crit.sea(via('sea', scr), ox, oy, t, env); WET.sea = DEBUG.clouds && sky.rain > 0.05 ? seaRings(fb, VW, VH, ox, oy, W.sea, wt, sky.rain, y => frontAt(y, sky)) : 0; if (WWP) whiteWater(fb, VW, VH, ox, oy, WWP, WWF, wt); stillWater(fb, VW, VH, ox, oy, STILL, wt, 1 - 0.8 * env.mix, DEBUG.animals, life.lake, calm, DEBUG.clouds && sky.rain > 0.05 ? { k: sky.rain, front: y => frontAt(y, sky), light: life.lake } : null); life.ice(scr, ox, oy, t); crit.falls(scr, ox, oy, wt);
      // Reflection Lake mirrors Monolith, so where the alpenglow lights its snow the mirror takes the lit colour a shade
      // darker (round 9, E3). The summit is usually out of view when the lake is in it, so the glow is asked of
      // Monolith's own pixel. Only the lake's own picture takes it: whatever has been drawn on the water (ice, a
      // glint) stays.
      if (glow > 0.02 && env.mix > 0.02) for (let n = 0; n < MIR.length; n += 2) { const i = MIR[n], x = i % WW - ox, y = ((i / WW) | 0) - oy;
        if (x < 0 || x >= VW || y < 0 || y >= VH) continue; const s = MIR[n + 1], o = y * VW + x;
        if (fb[o] !== gNow[i]) continue; const c = skyGlowAt(s % WW, (s / WW) | 0, gNow[s], glow, climb, env.mix); if (c !== gNow[s]) fb[o] = SHADE[c]; }
      DREW.flecks = riverFlecks(fb, VW, VH, ox, oy, RIVP, wt, env.mix);
      crit.update(dt, t, env.hideMe ? null : here, env.hour, !env.hideMe && (env.running || env.arrive) ? roadOf(leg, q) : null);
      if (DEBUG.clouds) for (const c of clouds) scr.blit(c.bm, ((c.x + t * c.v) % (WW + 120)) - 60 - ox, c.y - oy);
      if (DEBUG.clouds) lenticular(scr, ox, oy, t);
      seracFall(scr, ox, oy, t, env);
      avalancheFx(scr, ox, oy, t);
      for (const k in prints) if (env.done[k]) for (const [x, y] of prints[k]) { const sx = x - ox, sy = y - oy; if (sx >= 0 && sy >= 0 && sx < VW && sy < VH && KIND[fb[sy * VW + sx]] >= 3 && KIND[fb[sy * VW + sx]] !== 4) { const i = sy * VW + sx; fb[i] = KIND[fb[i]] === 3 ? R.dirt[0] : SHADE[fb[i]]; } }
      if (!env.hideMe) footprints(scr, leg, q, env, t, ox, oy);
      { const over = env.ptr && !env.fixed ? destUnder(env.ptr[0] + ox, env.ptr[1] + oy) : 0, want = over || (t < tapUntil ? tapped : 0);
        for (let k = 1; k < 4; k++) { lifted[k] += ((k === want ? 1 : 0) - lifted[k]) * Math.min(1, dt * 9); const d = Math.round(2 * lifted[k]); if (d > 0) liftDest(scr, k, d, ox, oy); } }

      DREW.cap = 0; DREW.pool = env.mix > 0.5 && !env.hideMe ? headlamp(scr, here.x, here.y, dt, smooth(0.5, 0.8, env.mix)) : 0;
      // Everything that stands, back to front.
      // The Trees switch hides trees, not the flowers, bushes and sage that sway like them (marked low).
      if (!still) { still = things.filter(th => !th.critter).sort((a, b) => a.y - b.y); moves = things.filter(th => th.critter); }
      mov.length = 0;
      if (!env.hideMe) mov.push({ me: true, x: here.x, y: here.y });
      { const fh = crit.ferryHull(t, ox, oy, VW, VH); if (fh) { mov.push({ ferryHull: true, y: fh.y }); if (inClear(scr, fh.x0 - ox + 12, fh.y - oy)) saw('ferry'); } }
      kit.update(env, here, scr.narrow && !env.fixed, env.home && !env.fixed ? oy + (scr.narrow ? VH * 0.56 : VH - 38) : 0, ox, oy);
      for (const it of kit.items()) mov.push(it);
      // Once he is at the box, its front is down (L2).
      { const k = (env.done.lake ? 1 : 0) | (env.done.stack ? 2 : 0) | (env.done.spires ? 4 : 0) | (leg.path === 'register' && leg.to === 1 && q > 0.8 ? 8 : 0); regBox.up = (k & 7) === 7; regBox.bm = regBox.up ? REGF[k >> 3][Math.floor(t * 5) & 1] : REGS[k]; }
      standing(still, moves, mov, list, ox, oy, VW, VH, env.done);
      // A tree that nearer ground partly hides is drawn only where the land under each pixel is no
      // nearer than the tree itself (D6a), so it can sway and still stand behind the slope in front.
      // It visits only the bitmap's solid runs, as blitRuns does (round 6, K3: C3's trees in the hills' empty
      // patches all come this way, and visiting their clear pixels too cost about 1 ms a frame zoomed out).
      const OY = oy, DEP = W.depth, clipBlit = (bm, sx, sy, v, dy = 0) => { sx = Math.round(sx); sy = Math.round(sy); const lim = v - 3, RN = bm.runs || runsOf(bm), d = bm.d, w = bm.w; for (let r = 0; r < RN.length; r += 3) { const j = RN[r], y = sy + j, vy = y - oy - dy; if (vy < 0 || vy >= VH || y < 0 || y >= WH) continue; for (let i = RN[r + 1], e = i + RN[r + 2]; i < e; i++) { const x = sx + i, vx = x - ox; if (vx < 0 || vx >= VW || x < 0 || x >= WW || DEP[y * WW + x] < lim) continue; fb[vy * VW + vx] = d[j * w + i]; } } };
      DREW.flicker = 0;
      for (const th of list) {
        const dl = liftAt(th.x, th.y), oy = OY + dl;
        if (th.me) {
          const goes = (env.moving || env.arrive || back) &&!crit.holds() && !(leg.walkTo && q > leg.walkTo), set = goes ? (facing === 'side' ? runner.side : facing === 'up' ? runner.up : runner.down) : (facing === 'side' ? runner.sideIdle : facing === 'up' ? runner.upIdle : runner.downIdle);
          const strides = (Math.abs(leg.to - leg.from) * q * here.P.len + back) /(facing === 'side' ? SIDE_STRIDE : FRONT_STRIDE), bm = cycle(set, strides);
          if (goes) env.foot(strides, (dx, dy) => ground[(Math.round(th.y) + dy) * WW + Math.round(th.x) + dx]);
          // Ground nearer the camera than he is stands in front of him: what was there is put back over him.
          const X = Math.round(th.x - ox), Y = Math.round(th.y - oy), vMe = vOn(leg.path, th.x, th.y), x0 = Math.max(0, X - 12), x1 = Math.min(VW - 1, X + 12), y0 = Math.max(0, Y - 30), y1 = Math.min(VH - 1, Y + 3);
          { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) saved[n++] = fb[y * VW + x]; }
          scr.shadow(X, Y, 5, 2);
          scr.put(bm, th.x - ox, th.y - oy, flip && facing === 'side');
          if (env.mix > 0.5) DREW.cap = capLamp(scr, bm, X, Y, env.mix);
          { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++, n++) if (W.vAt(x + ox, y + OY) < vMe - 3) fb[y * VW + x] = saved[n]; }
          focus = { x: Math.round(th.x - ox), y: Math.round(th.y - oy) - 14 };
        } else if (th.ferryHull) {
          crit.drawHull(scr, ox, oy, t, via('ferry', scr).mark);
        } else if (th.cat) {
          kit.drawOne(via(th.cat, scr), th.cat, ox, oy, t);
        } else if (th.critter) {
          crit.draw(via(th, scr), th, ox, oy, t);
        } else if (th.kind === 'tree') { const T = th.t, F = T.tree.flick, f = F ? flickerAt(F, T.x, T.y, tq) : 0; if (f) DREW.flicker++; drawTree(scr, f ? F[f] : T.tree.parts, T.x, T.y, !!T.clip, T.v || 0, tq, ox, oy, dl, clipBlit); }
        else drawStill(via(th, scr), th, tq, ox, oy, dl, clipBlit, flags, t);
      }

      // A name alone, as the list held before round 10, is still a sound with no place.
      if (crit.sounds.length) { for (const s of crit.sounds) { if (typeof s === 'string') env.sfx(s); else env.sfx(s[0], 1, s[1], s[2]); } crit.sounds.length = 0; }
      ev.draw(scr, ox, oy, t, env.mix || 0, env.hour); life.draw(via('life', scr), ox, oy, t, env, DEBUG.clouds ? sky : null);
      if (env.mix > 0.02) duskHills(fb, VW, VH, ox, oy, HLIT, gNow, env.mix, WARM);
      // Cloud shadows cross the meadow: everything under one goes a step darker, with a soft edge. Each is
      // cast by a small fair-weather cloud drifting above it (E5a), drawn after the mist.
      for (let k = 0; DEBUG.clouds && k < 4; k++) {
        cloudShade(fb, VW, VH, ox, oy, fairX(k, t) + 8, fairY(k, t), FAIR[k].cw, FAIR[k].chh, k, 1);
      }
      DREW.shade = DEBUG.clouds && PARK ? squallShade(fb, VW, VH, ox, oy, t) : 0;
      // The boot track on the glacier, then the mist over the forest and the fog bank off the coast.
      for (const [x, y, c] of trackPix) scr.set(x - ox, y - oy, c);
      if (DEBUG.mist && sky.fog > 0.01) fogPass(fb, VW, VH, ox, oy, W.fog, gNow, gWet, wetOn, VEIL, sky, env.hideMe ? null : here, sky.fog * 8 / 255, FX0, FX1);
      if (DEBUG.clouds && sky.deck > 0.06) deckPass(fb, VW, VH, ox, oy, W.deck, VEIL, CHURN, sky, t, sky.deck * 7.4 / 255 / 255, DX0, DX1);
      // The drifting mist and the bog's are the slow-phone switch's to drop (G9); the fog itself stays, as it is weather.
      if (DEBUG.mist && !LITE.on) crit.mist(scr, ox, oy, t, env.hideMe ? null : here);
      DREW.bog = DEBUG.mist && !LITE.on && env.mix > 0.3 && bogT && spots.bog ? bogMist(fb, VW, VH, ox, oy, spots.bog, bogT, BOGV, smooth(0.3, 0.9, env.mix), t) : 0;
      if (DEBUG.clouds && sky.rain > 0.02) drizzle(scr, ox, oy, t, sky, W.fog, W.deck, frontAt, STREAK);
      if (!env.fixed) showerK = DEBUG.clouds && sky.rain > 0.02 ? showerAt(sky, ox, oy, VW, VH) : 0;
      // The conditions board's weather, the tide and the cats, when they are in the view (round 8, F2).
      if (DEBUG.clouds && frontAt(oy + VH / 2, sky) > ox + 40) { if (sky.deck > 0.5) saw('marine'); if (sky.rain > 0.5) saw('rain'); }
      { const p = crit.findPool(t); if (p && tideSeen(scr, p, ox, oy)) saw('tide'); }
      if (kit.items().some(c => inClear(scr, c.x - ox, c.y - oy))) saw('cats');
      if (DEBUG.clouds && sky.drip > 0.02) drip(scr, ox, oy, t, sky, DRIPS, frontAt);
      if (DEBUG.clouds) { for (let k = 0; k < 4; k++) scr.blit(FAIR[k].bm, Math.round(fairX(k, t)) - FAIR[k].bm.ox - ox, fairY(k, t) - FAIR_ALT - FAIR[k].bm.oy - oy); }
      kit.drawOver(scr, ox, oy, t);
      if (env.mix > 0.5) for (const g of tentGlow) { scr.put(g.b, g.x - ox, g.y - oy, false); for (let dx = -7; dx <= 7; dx++) for (let dy = 1; dy <= 2; dy++) if (bayer(g.x + dx, g.y + dy) < 0.4 * (1 - Math.abs(dx) / 8) * smooth(0.5, 0.8, env.mix)) scr.set(g.x + dx - ox, g.y + dy - oy, R.lamp[0]); }
      headlamps(scr, ox, oy, t, env.mix);
      // Smoke from the stove at base camp, drifting off with the wind.
      for (let k = 0; k < 6; k++) {
        const age = frac(t * 0.35 + k / 6), x = Math.round(spots.tents[0][0] + 9 + age * 10 + Math.sin(age * 6 + k) * 1.5) - ox, y = Math.round(spots.tents[0][1] - age * 26) - oy;
        if (x < 1 || y < 1 || x >= VW - 1 || y >= VH - 1) continue;
        const c = age < 0.5 ? R.white[1] : R.white[0];
        fb[y * VW + x] = c; if (age > 0.3) fb[y * VW + x + 1] = c;
      }
      if (DEBUG.animals) crit.over(via('over', scr), ox, oy, t, env);
      // Birds cross the sky in a loose V, flapping a few times a second.
      for (let k = 0; DEBUG.animals && k < 4; k++) {
        const bx = ((t * 22 + k * 11) % (WW + 200)) - 100, by = 250 + 8 * Math.sin(t * 0.7) + [0, 5, 9, 4][k];
        scr.blit(birds[(Math.floor(t * 3) + k) & 1], bx - [0, -9, 9, -17][k] - 3 - ox, by - 2 - oy);
      }
      // Butterflies over the flowers by the Trailhead.
      for (let k = 0; DEBUG.animals && k < 3; k++) {
        const bx = Math.round(T.x - 96 + k * 88 + 14 * Math.sin(t * 0.6 + k * 2)), by = Math.round(T.y + 10 - (k % 3) * 22 + 6 * Math.sin(t * 1.1 + k));
        const sx = bx - ox, sy = by - oy, col = k % 3 ? R.white[1] : R.yellow[1];
        if (sx < 1 || sy < 1 || sx >= VW - 1 || sy >= VH - 1) continue;
        const open = (Math.floor(t * 5) + k) & 1;
        fb[sy * VW + sx] = INK; fb[sy * VW + sx - 1] = col; fb[sy * VW + sx + 1] = col;
        if (open) { fb[(sy - 1) * VW + sx - 1] = col; fb[(sy - 1) * VW + sx + 1] = col; }
      }
      // Fireflies blink in the forest once the light goes.
      if (env.mix > 0.4) for (let k = 0; k < 110; k++) {
        const fx = Math.round(20 + hash(k, 1, 90) * 640 + 6 * Math.sin(t * 0.6 + k)), fy = Math.round(420 + hash(k, 2, 90) * 640 + 4 * Math.sin(t * 0.8 + k * 1.7));
        if (forestAmt(fx, fy) < 0.5 || frac(t * 0.4 + hash(k, 3, 90)) > 0.55) continue;
        scr.set(fx - ox, fy - oy, R.yellow[1]);
      }
      // Shafts of light slant down through the forest canopy: every other pixel one step lighter.
      for (let y = 0; y < VH; y++) {
        const wy = oy + y; if (wy < 300 || wy >= WH) continue;
        for (let x = (y + oy + ox) & 1; x < VW; x += 2) {
          const wx = ox + x; if (wx < 0 || wx >= WW || !(shaftMask[wy * WW + wx] & 3)) continue;
          const i = y * VW + x; fb[i] = (shaftMask[wy * WW + wx] & 3) === 2 ? LIGHT[LIGHT[fb[i]]] : LIGHT[fb[i]];
        }
      }
      // A dead calm (round 8, E2): Reflection Lake is a mirror. What stands above each stretch of open water
      // (the far bank and its flowers, the island's tree) stands upside down in it, a step darker, fading with depth.
      if (calm > 0.05 && life.lake) { const l = life.lake;
        for (let wx = Math.max(l.x0, ox); wx <= Math.min(l.x1, ox + VW - 1); wx++) { let edge = -1;
          for (let wy = Math.max(l.y0, oy + 1); wy <= Math.min(l.y1, oy + VH - 1); wy++) { const i = (wy - oy) * VW + wx - ox;
            if (!l.m[(wy - l.y0) * l.w + wx - l.x0] || !LAKEC[fb[i]]) { edge = -1; continue; }
            if (edge < 0) edge = wy; const dd = wy - edge, sy = edge - 1 - dd; if (sy < oy) continue;
            const s = fb[(sy - oy) * VW + wx - ox]; if (!LAKEC[s] && s !== INK && bayer(wx, wy) < calm * 0.6 * smooth(30, 3, dd)) fb[i] = SHADE[s]; } } }
      // What the pointer is on, outlined over the finished map (L18), so mist and shade never hide it.
      lightUp(scr, env, t, ox, oy); sentRing(scr, env, ox, oy);
      // The debug panel's outlines, over the finished map.
      // Where the chosen kind of mover may not go (collide.js), tinted, under the outlines.
      if (DEBUG.collide) crit.collide.overlay(scr, DEBUG.collide, ox, oy, t, R.red[1]);
      // Where a click sent him (T3): a red cross hovering over the spot on the trail, gone when he gets there.
      if (env.walkMark) { const mx = Math.round(env.walkMark.x) - ox, my = Math.round(env.walkMark.y) - oy, bob = Math.floor(t * 3) & 1;
        const X = [], Y = my - 4 - bob; for (let k = -3; k <= 3; k++) for (const d of [0, 1]) X.push([mx + k + d, Y + k], [mx + k + d, Y - k]);
        for (const [x, y] of X) for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) scr.set(x + ax, y + ay, INK);
        for (const [x, y] of X) scr.set(x, y, R.red[1]); scr.set(mx, my, INK); scr.set(mx + 1, my, INK); }
      if (!env.fixed && (DEBUG.roam || DEBUG.trails || DEBUG.camera || DEBUG.signs || DEBUG.homes)) {
        const dot = (x, y, c) => scr.set(Math.round(x) - ox, Math.round(y) - oy, c);
        const box = (b, c, step) => { for (let x = b.x0; x <= b.x1; x += step) { dot(x, b.y0, c); dot(x, b.y1, c); } for (let y = b.y0; y <= b.y1; y += step) { dot(b.x0, y, c); dot(b.x1, y, c); } };
        // Where each animal wanders and each flock circles (T32): its own bright colour, two pixels wide with a
        // dark inner edge, a light dithered fill and its name. Pink boxes: where the cats keep to.
        if (DEBUG.roam) { for (const a of crit.areas()) roamArea(scr, a, ox, oy); for (const b of kit.areas()) box(b, R.pink[1], 2); }
        // A ring round every sign with its name over it, and round every animal home with its kind, in the
        // kind's own colour (round 8, H13). A sign with no name has a ring and nothing over it.
        if (DEBUG.signs) for (const [x, y, id] of spots.signs) roamArea(scr, { x, y: y - 8, rx: 11, ry: 11, c: R.white[1], label: (SIGNS[id] || '').split(',')[0] }, ox, oy);
        if (DEBUG.homes) { homeRings = homeRings || crit.homes(); for (const { kind, homes } of homeRings) for (const [x, y] of homes) roamArea(scr, { kind, x, y, rx: 9, ry: 6 }, ox, oy); }
        // Each trail as the line he actually follows, with a knot every twenty pixels, and a white cross
        // where the lake loop goes into the forest and where it comes back out.
        if (DEBUG.trails) {
          for (const [k, c] of [['lake', R.red[1]], ['stack', R.yellow[1]], ['spires', R.pink[2]], ['beach', R.sky[2]]]) { const P = paths[k]; for (let d = 0; d <= P.len; d++) { const a = P.at(d / P.len); dot(a.x, a.y, c); if (d % 20 === 0) { dot(a.x + 1, a.y, c); dot(a.x - 1, a.y, c); dot(a.x, a.y + 1, c); dot(a.x, a.y - 1, c); } } }
          for (const q of [lakeIn, lakeOut]) { const a = paths.lake.at(q); for (let k = -3; k <= 3; k++) { dot(a.x + k, a.y + k, R.white[1]); dot(a.x + k, a.y - k, R.white[1]); } }
        }
        // Yellow: where the middle of the view may go. Orange: where a drag starts to be pushed back.
        // White: the edge of the world. Yellow cross: where the camera rests. White cross: the middle of the view.
        // Drawn bold since round 6 (note 24), as the roam areas are: two pixels of colour with a dark inner
        // edge, and each line's name inside its top left corner.
        if (DEBUG.camera) {
          const L = UI.debug.cameraLines;
          boldBox(scr, { x0: VW / 2, x1: WW - VW / 2, y0: VH / 2, y1: WH - VH / 2 + past }, R.yellow[1], ox, oy, L[0]);
          boldBox(scr, { x0: VW / 2 + 26, x1: WW - VW / 2 - 26, y0: VH / 2 + 26, y1: WH - VH / 2 - 26 }, R.blaze[1], ox, oy, L[1]);
          boldBox(scr, { x0: 0, x1: WW - 1, y0: 0, y1: WH - 1 }, R.white[1], ox, oy, L[2]);
          for (let k = -4; k <= 4; k++) { dot(cam.x + k, cam.y, R.yellow[1]); dot(cam.x, cam.y + k, R.yellow[1]); dot(ox + VW / 2 + k, oy + VH / 2, R.white[1]); dot(ox + VW / 2, oy + VH / 2 + k, R.white[1]); }
        }
      }
    }
  };
}

// A debug outline in the roam areas' style (round 6, note 24): a rectangle of the map two pixels wide in its
// colour with a dark inner edge, drawn only where it is on screen, and its name inside the top left corner.
function boldBox(scr, b, c, ox, oy, label) {
  const X0 = Math.round(b.x0) - ox, X1 = Math.round(b.x1) - ox, Y0 = Math.round(b.y0) - oy, Y1 = Math.round(b.y1) - oy, { VW, VH } = scr;
  const xa = Math.max(X0, -3), xb = Math.min(X1, VW + 3), ya = Math.max(Y0, -3), yb = Math.min(Y1, VH + 3);
  const put = (x, y, k) => { if (x >= 0 && y >= 0 && x < VW && y < VH) scr.set(x, y, k < 2 ? c : INK); };
  for (let x = xa; x <= xb; x++) for (let k = 0; k < 3; k++) { if (Y0 + k <= Y1) put(x, Y0 + k, k); if (Y1 - k >= Y0) put(x, Y1 - k, k); }
  for (let y = ya; y <= yb; y++) for (let k = 0; k < 3; k++) { put(X0 + k, y, k); put(X1 - k, y, k); }
  if (label && X1 > 0 && Y1 > 0 && X0 < VW && Y0 < VH) tinyText(scr, Math.max(X0, 0) + 6 + label.length * 2, Math.max(Y0, 0) + 6, label.toUpperCase(), c);
}
// The window round a lit thing (L18), in pixels each way: room for the register's box and the board together,
// and for a whale's breach.
const AW = 96;
// A screen that draws as scr does and also marks, in A's window, every pixel it sets or blits (L18). Made once
// for a screen, and only what is lit is drawn through it, so nothing else pays for the marks.
function recorder(scr, A) {
  const r = Object.create(scr), m = A.m;
  const mark = (x, y) => { const i = x - A.x0, j = y - A.y0; if (i >= 0 && j >= 0 && i < AW && j < AW && x >= 0 && y >= 0 && x < scr.VW && y < scr.VH) { m[j * AW + i] = 1; A.any = true; } };
  const bits = (bm, sx, sy, flip) => { sx = Math.round(sx); sy = Math.round(sy); const { w, h, d } = bm; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[j * w + (flip ? w - 1 - i : i)]) mark(sx + i, sy + j); };
  r.mark = mark;   // for what writes its pixels itself (the ferry's hull)
  r.set = (x, y, c) => { mark(x, y); scr.set(x, y, c); };
  r.blit = (bm, sx, sy) => { bits(bm, sx, sy, false); scr.blit(bm, sx, sy); };
  r.blitFlip = (bm, sx, sy) => { bits(bm, sx, sy, true); scr.blitFlip(bm, sx, sy); };
  return r;
}
// The outline round the marks (L18): each row from its leftmost mark to its rightmost, a pixel out, and over or
// under wherever the next row does not reach. Unless the thing is whole (the register and the board), only
// the marks that touch the one nearest the pointer count, so one bird of a flock lights, not its neighbours.
function outlineMarks(scr, A, c, ptr) {
  const { VW, VH, fb } = scr, { m, q, lo, hi, x0, y0 } = A;
  let want = 1;
  if (!A.whole) {
    const px = ptr[0] - x0, py = ptr[1] - y0;
    let best = -1, bd = 1e9; for (let i = 0; i < AW * AW; i++) if (m[i]) { const d = sq(i % AW - px) + sq(((i / AW) | 0) - py); if (d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    let n = 0; q[n++] = best; m[best] = 2;
    for (let k = 0; k < n; k++) { const i = q[k], x = i % AW, y = (i / AW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * AW + X; if (X >= 0 && Y >= 0 && X < AW && Y < AW && m[j] === 1) { m[j] = 2; q[n++] = j; } } }
    want = 2;
    // A bird or a jelly is a few pixels of white or near it, which an outline touching it would swallow, so a
    // thing under six rows tall keeps a pixel of ground between itself and its outline.
    let top = AW, bot = -1; for (let k = 0; k < n; k++) { const y = (q[k] / AW) | 0; if (y < top) top = y; if (y > bot) bot = y; }
    if (bot - top < 5) for (let k = 0; k < n; k++) { const x = q[k] % AW, y = (q[k] / AW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * AW + X; if (X >= 0 && Y >= 0 && X < AW && Y < AW && m[j] !== 2) m[j] = 2; } }
  }
  lo.fill(32767); hi.fill(-32768);
  for (let y = 0; y < AW; y++) for (let x = 0; x < AW; x++) if (m[y * AW + x] === want) { if (x < lo[y + 1]) lo[y + 1] = x; if (x > hi[y + 1]) hi[y + 1] = x; }
  const set = (x, y) => { const X = x + x0, Y = y + y0; if (X >= 0 && Y >= 0 && X < VW && Y < VH) fb[Y * VW + X] = c; };
  for (let r = 1; r <= AW; r++) { if (lo[r] > hi[r]) continue; const y = r - 1; set(lo[r] - 1, y); set(hi[r] + 1, y);
    for (let x = lo[r]; x <= hi[r]; x++) { if (x < lo[r - 1] || x > hi[r - 1]) set(x, y - 1); if (x < lo[r + 1] || x > hi[r + 1]) set(x, y + 1); } }
}
// The columns and rows a drawing's solid pixels span, [x0, y0, x1, y1], kept for each drawing (L19). A walker
// has a handful of drawings, so this is a few hundred reads the first time each is ringed.
const BOXES = new WeakMap();
function solidBox(bm) {
  let b = BOXES.get(bm); if (b) return b;
  b = [bm.w, bm.h, -1, -1];
  for (let j = 0; j < bm.h; j++) for (let i = 0; i < bm.w; i++) if (bm.d[j * bm.w + i]) { if (i < b[0]) b[0] = i; if (j < b[1]) b[1] = j; if (i > b[2]) b[2] = i; if (j > b[3]) b[3] = j; }
  if (b[2] < 0) b = [0, 0, bm.w - 1, bm.h - 1];
  BOXES.set(bm, b); return b;
}
// A ring round a point of the screen, rx by ry: w pixels of c, with a dark line either side of it when edge is
// set. The tide pool's while the pointer is on it (L18), and the one that closes on an animal the board sent the view to (L19).
function ring(scr, cx, cy, rx, ry, c, w, edge) {
  const { VW, VH, fb } = scr, pad = w + 2, x0 = Math.max(0, Math.floor(cx - rx - pad)), x1 = Math.min(VW - 1, Math.ceil(cx + rx + pad)), y0 = Math.max(0, Math.floor(cy - ry - pad)), y1 = Math.min(VH - 1, Math.ceil(cy + ry + pad));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    // How far outside the ellipse the pixel is, in pixels: its value over how fast that changes there.
    const u = (x - cx) / rx, v = (y - cy) / ry, k = Math.hypot(u, v); if (k < 1e-6) continue;
    const d = (k - 1) * k / Math.hypot(u / rx, v / ry);
    if (d >= 0 && d < w) fb[y * VW + x] = c; else if (edge && ((d >= w && d < w + 1) || (d >= -1 && d < 0))) fb[y * VW + x] = INK;
  }
}
// A 3 by 5 pixel letter set for the debug labels on the map (T32), with a dark box behind for contrast.
const GLYPHS = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111' };
function tinyText(scr, cx, y, str, c) {
  const w = str.length * 4 - 1, x0 = cx - (w >> 1);
  for (let j = -1; j <= 5; j++) for (let i = -1; i <= w; i++) scr.set(x0 + i, y + j, INK);
  for (let n = 0; n < str.length; n++) { const g = GLYPHS[str[n]]; if (!g) continue; for (let k = 0; k < 15; k++) if (g[k] === '1') scr.set(x0 + n * 4 + (k % 3), y + ((k / 3) | 0), c); }
}

// In by headlamp (round 8, L2). At Dusk a pool of warm light lies on the ground ahead of him, walking in,
// running and standing at the Trailhead, and a dot of the lamp's light shows on the front of his cap.
// lampLit(a): each colour as the palette's nearest to itself mixed toward the lamp's bright Dusk yellow by a. Nearest is
// judged in Dusk alone, since the pool shows only then; the colours that cycle or only show in the sky are
// never picked, nor the lamp's own (blue glass by Day), so the pool keeps the ground's own texture, warmed.
function lampLit(a) {
  const out = new Uint8Array(256), L = DUSK[R.lamp[1]], skip = new Set(['glint', 'ink', 'star', 'aurora', 'lamp'].flatMap(k => R[k])), WK = [3, 4, 2];
  for (let i = 1; i < N; i++) {
    const want = DUSK[i].map((c, k) => c + (L[k] - c) * a); let best = i, bd = Infinity;
    for (let j = 1; j < N; j++) { if (skip.has(j)) continue; let d = 0; for (let k = 0; k < 3; k++) { const e = want[k] - DUSK[j][k]; d += e * e * WK[k]; } if (d < bd) { bd = d; best = j; } }
    out[i] = best;
  }
  return out;
}
// Where the lamp sits on a drawing of him: just above the middle of the cap's brim seen from the front, just
// above its peak from the side, and nowhere from behind, where the lamp faces away. The brim is the row with
// the most of its colour. [i, j] in the drawing, or null.
function lampSpot(bm, brim, view) {
  if (view === 'back') return null;
  let row = -1, most = 0; for (let j = 0; j < bm.h; j++) { let n = 0; for (let i = 0; i < bm.w; i++) if (bm.d[j * bm.w + i] === brim) n++; if (n > most) { most = n; row = j; } }
  if (row < 1) return null;
  let a = bm.w, b = -1; for (let i = 0; i < bm.w; i++) if (bm.d[row * bm.w + i] === brim) { a = Math.min(a, i); b = Math.max(b, i); }
  return [view === 'side' ? b - 3 : (a + b) >> 1, row - 1];
}
// The pool (round 8, L2; redrawn after pictures in M11, design/art/R8-M11/): the lamp's light on the ground, from
// his feet out along the beam (bx, by, eased round as he turns). It is worked out on the ground, where a row of the
// map is two of its columns deep, so it is long and narrow seen from the side and short and wide head on. It
// widens as it goes, like the beam, is brightest a few steps ahead of him and fades out toward its far end and
// its sides, in four strengths with the steps between them dithered and its edge broken by a hash of the ground
// under it, so it reads as light and not a painted disc. Walking away up the map it starts past his head, where
// it can be seen. It lies only on ground no farther from him than it reaches, so it never spills onto ground far
// behind a rise or onto the sky.
function lampPool(fb, VW, VH, ox, oy, x, y, bx, by, k, LIT, D, WW, WH, v) {
  const L = 26, back = Math.max(0, -by) * 22, reach = back + L, fx = x + bx * reach, fy = y + by * reach / 2;
  let n = 0;
  for (let wy = Math.floor(Math.min(y, fy) - 8); wy <= Math.max(y, fy) + 8; wy++) {
    const sy = wy - oy; if (sy < 0 || sy >= VH || wy < 0 || wy >= WH) continue;
    for (let wx = Math.floor(Math.min(x, fx) - 15); wx <= Math.max(x, fx) + 15; wx++) {
      const sx = wx - ox; if (sx < 0 || sx >= VW || wx < 0 || wx >= WW) continue;
      const gx = wx - x, gy = (wy - y - 1) * 2, u = gx * bx + gy * by - back; if (u < -1 || u > L) continue;
      const a = Math.abs(gy * bx - gx * by) / (5 + 0.5 * Math.max(0, u)); if (a >= 1) continue;
      const along = u < 6 ? 0.6 + 0.4 * Math.max(0, u) / 6 : 1 - ((u - 6) / (L - 6)) ** 2;
      const d = k * along * (1 - a * a * a) + 0.2 * (hash(wx >> 1, wy >> 1, 4931) - 0.5) + 0.2 * (bayer(wx, wy) - 0.5);
      if (d < 0.1 || Math.abs(D[wy * WW + wx] - v) > reach + 16) continue;
      const i = sy * VW + sx; fb[i] = LIT[d > 0.7 ? 3 : d > 0.48 ? 2 : d > 0.27 ? 1 : 0][fb[i]]; n++;
    }
  }
  return n;
}

// Mist over the bog (round 8, L5): at Dusk a low mist gathers over the rainforest's bog and drifts off east
// between the trees, reaching well past the clearing, since the bog is small among tall trees and a mist that
// kept to it would not read. It is the fog's own veils, so the trees show through and it turns lilac with the
// light as the map's other mist does. Its shape is slow noise worked out once (bogTex, when the page is idle)
// on a grid that wraps from east to west, read as it drifts, so a frame asks for no noise of its own.
const BOGW = 128, BOGH = 48;
function bogTex() {
  const T = new Float32Array(BOGW * BOGH);
  for (let y = 0; y < BOGH; y++) for (let x = 0; x < BOGW; x++) { const f = a => fbm(a / 18, y / 5, 991, 3); T[y * BOGW + x] = ((BOGW - x) * f(x) + x * f(x - BOGW)) / BOGW; }
  return T;
}
function bogMist(fb, VW, VH, ox, oy, B, T, V, k, t) {
  const cx = B[0] + 12, cy = B[1] + 1, RX = B[2] * 2.4 + 30, RY = B[3] + 7, drift = Math.floor(t * 3);
  const x0 = Math.max(ox, Math.floor(cx - RX * 1.2)), x1 = Math.min(ox + VW, Math.ceil(cx + RX * 1.5)), y0 = Math.max(oy, Math.floor(cy - RY * 1.6)), y1 = Math.min(oy + VH, Math.ceil(cy + RY * 1.3));
  let n = 0;
  for (let y = y0; y < y1; y++) {
    const ny = (y - cy) / RY, row = (((y % BOGH) + BOGH) % BOGH) * BOGW, out = (y - oy) * VW - ox;
    for (let x = x0; x < x1; x++) {
      const nx = (x - cx) / RX, r = Math.sqrt(nx * nx + ny * ny), d = ((1 - r) * 1.3 + (T[row + ((((x - drift) % BOGW) + BOGW) % BOGW)] - 0.5) * 1.6) * k;
      if (d < 0.18 || (d < 0.3 && bayer(x, y) > 0.5)) continue;
      const i = out + x; fb[i] = V[d > 0.85 ? 3 : d > 0.55 ? 2 : d > 0.3 ? 1 : 0][fb[i]]; n++;
    }
  }
  return n;
}

// Rivers that run (round 8, L6; redrawn in M12 after pictures): pale flecks drift down every river on the map, so it
// shows which way the water goes. Each river's line, which the bake keeps (land.js), is laid out once a pixel apart (riverPaths). A
// fleck rides the current from a start of its own, a short streak along the flow off to one side of the middle: the
// nearer the bank, the slower it goes, as the water there does. It shows for part of a slow cycle of its own, more
// of the time where the river runs narrow and fast, so they bunch there and thin out where it widens and slows; it
// comes and goes as a dim tail before and after its bright head, and they never line up into a dashed line. By Day a
// river has one for every four pixels of its length, a lively scatter of sun as the pictures had it. At Dusk, with no
// sun on the water, a quarter as many show, spaced well apart. It is drawn only where the picture shows the river's
// water, so a tree, a bridge or a bank in front hides it.
function riverPaths(rivers) {
  return rivers.map(P => {
    const X = [], Y = [], Wd = [];
    for (let n = 1; n < P.length; n++) { const [x0, y0, w0] = P[n - 1], [x1, y1, w1] = P[n], L = Math.hypot(x1 - x0, y1 - y0); for (let s = 0; s < L; s++) { X.push(x0 + (x1 - x0) * s / L); Y.push(y0 + (y1 - y0) * s / L); Wd.push(w0 + (w1 - w0) * s / L); } }
    const wide = Wd.reduce((a, b) => a + b, 0) / Math.max(1, Wd.length);
    return { X: Float32Array.from(X), Y: Float32Array.from(Y), W: Float32Array.from(Wd), L: X.length, v: 8 + 4 * wide, wide, box: [Math.min(...X) - 4, Math.min(...Y) - 4, Math.max(...X) + 4, Math.max(...Y) + 4] };
  }).filter(p => p.L > 8);
}
function riverFlecks(fb, VW, VH, ox, oy, P, t, mix) {
  let drawn = 0; const few = 1 - 0.75 * mix;
  for (let r = 0; r < P.length; r++) {
    const p = P[r], b = p.box; if (b[2] < ox || b[0] >= ox + VW || b[3] < oy || b[1] >= oy + VH) continue;
    for (let k = 0, n = (p.L / 4) | 0; k < n; k++) {
      const h = hash(k, r, 6501), g = hash(k, r, 6502), side = 2 * hash(k, r, 6503) - 1, c = frac(t / (2 + 2 * g) + h);
      if (c > 0.75) continue;
      const s = Math.floor((h * p.L + t * p.v * (0.75 + 0.5 * g) * (1 - 0.55 * side * side)) % p.L); if (s < 1) continue;
      const show = 0.6 * few * Math.min(1.25, Math.max(0.5, p.wide / p.W[s])); if (c > show) continue;
      const o = side * 0.65 * p.W[s], dx = p.X[s] - p.X[s - 1], dy = p.Y[s] - p.Y[s - 1], dim = c < 0.12 * show || c > 0.88 * show;
      for (let e = 0; e < 2; e++) {
        if (dim && !e) continue;
        const x = Math.round(p.X[s - e] - dy * o) - ox, y = Math.round(p.Y[s - e] + dx * o) - oy; if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
        const i = y * VW + x, rp = RAMP_OF[fb[i]]; if (rp === 'water' || rp === 'glint') { fb[i] = e ? R.water[4] : R.water[5]; drawn++; }
      }
    }
  }
  return drawn;
}
