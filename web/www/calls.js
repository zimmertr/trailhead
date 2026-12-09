// The marks of a call (round 8, L17): small curved lines out from the mouth of a marmot that whistles or a pika
// that calls, so a call reads with the sound off as well as on. One drawing for the map and every scene that has
// a marmot or a pika (critters.js, approach.js, lakeside.js, larches.js). It is a module of its own, outside
// what land.js imports, so a change to it leaves the baked map as it is.
import { R, DAY } from './core.js';

// How long each call lasts, in seconds, and the marks with it: a marmot's whistle is two notes (audio.js plays
// them over 0.36 s), a pika's call one short one, held a little longer than its sound so it can be seen.
export const CALL = { whistle: 0.4, eep: 0.25 };

// The front of the head of a drawing that faces east: the eastmost pixel in its top half, where the mouth is.
// Worked out once for each drawing.
const mouthOf = bm => { if (bm.mouth) return bm.mouth; let mx = 0, my = 0;
  for (let y = 0; y < Math.ceil(bm.h / 2); y++) for (let x = bm.w - 1; x > mx; x--) if (bm.d[y * bm.w + x]) { mx = x; my = y; break; }
  return (bm.mouth = [mx, my]); };
// Each line is white, and dark where what is behind it is pale (snow, a sign's board, sand), so it reads on both.
const PALE = DAY.map(([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b > 185);
const dot = (scr, x, y) => { if (x < 0 || y < 0 || x >= scr.VW || y >= scr.VH) return; scr.set(x, y, PALE[scr.fb[y * scr.VW + x]] ? R.fur[1] : R.white[1]); };
// Three arcs, as the pictures had them (round 8, M13): the small one from the start, each larger one farther out a third
// of the call later, so the call spreads out from the mouth. As [across, down].
const ARCS = [[[2, -1], [3, 0], [2, 1]], [[4, -2], [5, -1], [5, 0], [5, 1], [4, 2]], [[6, -3], [7, -2], [7, -1], [7, 0], [7, 1], [7, 2], [6, 3]]];

// bm, x, y and flip as the animal is drawn (scr.put), age: seconds since the call began, len: how long it lasts.
// x, y are in the scene's own pixels, so a scene that draws its strip mirrored passes the drawn spot and flip.
export function callMarks(scr, bm, x, y, flip, age, len) {
  if (!(age >= 0 && age < len)) return;
  const [mx, my] = mouthOf(bm), d = flip ? -1 : 1, X = Math.round(flip ? x + bm.ox - mx : x - bm.ox + mx), Y = Math.round(y - bm.oy + my);
  ARCS.forEach((arc, k) => { if (age >= len * k / 3) for (const [a, b] of arc) dot(scr, X + d * a, Y + b); });
}
