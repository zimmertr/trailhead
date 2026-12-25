// Quaking aspens (round 10, F9): while a gust is over an aspen, each cluster of its crown swaps a lit leaf with the
// mid leaf beside it, one pixel pair at a time, so a grove shimmers gold as the gust crosses it while the pines beside
// it only sway. In still air an aspen is drawn from its own parts, untouched.
// The frames are drawings made once for each aspen drawing, so a frame costs the map no more than picking one: asked
// for every leaf in every frame, the swaps would cost what the trees themselves do.
import { R, BM, hash, gustOver } from './core.js';
import { dice } from './dice.js';

// A cluster goes through nine frames: still, then four pairs, each swapped as the one before it swaps back, and still
// again. STEP: the seconds a frame lasts; the clusters of a tree start one frame apart, and each tree a little after
// the gust's front reaches it (WAIT), so no two lie in step.
const PAIRS = 4, FRAMES = 2 * PAIRS + 1, LAG = 3, STEP = 0.25, WAIT = 0.4, LAST = FRAMES - 1 + LAG - 1;
const LEN = (LAST + 1) * STEP + WAIT;
// The pairs are picked by dice, so a seed in the address repeats them.
const roll = dice(9600);

const copyOf = bm => { const b = new BM(bm.w, bm.h); b.d.set(bm.d); b.ox = bm.ox; b.oy = bm.oy; b.cx = bm.cx; b.cy = bm.cy; return b; };
// The frames of one cluster: its own drawing first and last.
function clusterFrames(bm) {
  const LIT = R.aspen[1], MID = R.aspen[0], { w, h, d } = bm, found = [];
  for (let i = 0; i < d.length; i++) { if (d[i] !== LIT) continue; const x = i % w; for (const j of [i + 1, i + w, i - 1, i - w]) if (j >= 0 && j < w * h && d[j] === MID && Math.abs(j % w - x) <= 1) found.push([i, j]); }
  const pairs = [], used = new Set();
  for (let n = 0; n < 40 && pairs.length < PAIRS && found.length; n++) { const p = found[Math.floor(roll() * found.length)]; if (used.has(p[0]) || used.has(p[1])) continue; used.add(p[0]); used.add(p[1]); pairs.push(p); }
  if (!pairs.length) return null;
  const made = on => { const b = copyOf(bm); for (const k of on) { const [i, j] = pairs[k % pairs.length]; b.d[i] = MID; b.d[j] = LIT; } return b; };
  // Laid out as: still, a, a and b, b, b and c, c, c and d, d, still. One pair changes from each to the next.
  const seq = [bm];
  for (let k = 0; k < PAIRS; k++) { if (k) seq.push(made([k - 1, k])); seq.push(made([k])); }
  seq.push(bm);
  return seq;
}
// The frames of a tree drawing, each a list of parts as the drawing's own is, or null for a tree that is no aspen
// (only an aspen's leaves are in the aspen's two yellows). Frame 0 is the drawing's own list.
export function flickerOf(tree) {
  const LIT = R.aspen[1];
  if (tree.low || !tree.parts.some(p => p.bm.d.includes(LIT))) return null;
  const per = tree.parts.map(p => (p.sway && p.bm.d.includes(LIT) ? clusterFrames(p.bm) : null));
  let c = 0; const lag = per.map(f => (f ? c++ % LAG : 0)), frames = [tree.parts];
  for (let g = 1; g < LAST; g++) frames.push(tree.parts.map((p, n) => (per[n] ? { ...p, bm: per[n][Math.max(0, Math.min(FRAMES - 1, g - lag[n]))] } : p)));
  frames.push(tree.parts);
  return frames;
}
// Which frame the tree standing at x, y shows at t: 0 while no gust is over it.
export function flickerAt(frames, x, y, t) {
  const g = gustOver(x, y, t, LEN); if (!g) return 0;
  return Math.max(0, Math.min(frames.length - 1, Math.floor((g[0] - WAIT * hash(Math.round(x), Math.round(y), 9601)) / STEP)));
}
