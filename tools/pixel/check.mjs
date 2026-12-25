// Writes where every trail runs and every sign and animal stands to /out/check/<item>.json, then prints what
// moved by more than 8 map pixels since the check before. Trails are routed afresh on every build, so a change
// to the land can move one that nobody touched (round 5, D1 and D2): this is how that is seen the same day.
// It also walks every stream over the picture and fails where one is broken.
// usage: check.mjs <item> [earlier item]   (run by check.sh)
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [item, earlier] = process.argv.slice(2);
if (!item) { console.error('usage: check.mjs <item> [earlier item]'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), file = path.join('/www', path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith('/www') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(8080, r));
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto('http://localhost:8080/relief.html'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const now = await page.evaluate(async () => {
  const m = await import('./land.js'), spots = (await m.buildTerrain()).spots, out = {};
  const pt = v => Array.isArray(v) ? [v[0], v[1]] : [v.x, v.y != null ? v.y : Object.values(v.ys || {})[0]];
  const isPt = v => v && (Array.isArray(v) ? typeof v[0] === 'number' : typeof v.x === 'number');
  for (const [k, v] of Object.entries(spots)) {
    if (isPt(v)) out[k] = [pt(v)];
    else if (Array.isArray(v)) out[k] = v.filter(isPt).map(pt);
    else if (v && typeof v === 'object') for (const [k2, v2] of Object.entries(v)) if (isPt(v2)) out[k + '.' + k2] = [pt(v2)];
  }
  return { trails: m.LAND.C.trails.map(t => t.map(p => [p[0], p[1]])), spots: out, baked: m.BAKE.used };
});
// The water audit (round 5, D4): every stream's own line is walked over the picture, the pixels between its points
// too (a fall drops 25 rows from one point to the next), and each must show water. The lines come from the land
// worked out afresh, which takes seconds: a bake keeps them thinned and without their depth, and the depth is what
// tells a stream behind a hill from a stream cut in two.
const water = await page.evaluate(async () => {
  const m = await import('./land.js'), { RAMP_OF, INK, N, veilTable } = await import('./core.js');
  const { NW, NH, VD, LAND: L } = m, F = m.BAKE.used ? await m.buildLand() : L;
  // Water's colours, and the same colours as the far forest's haze pales them (HILLHAZE in land.js).
  const WET = new Set(), HAZED = new Set(), veil = veilTable(0.28);
  for (let c = 1; c < N; c++) if (['water', 'glint', 'tarn', 'sea', 'white'].includes(RAMP_OF[c])) { WET.add(c); HAZED.add(veil[c]); }
  const wetAt = (x, y, v) => { const c = L.g[y * NW + x]; return WET.has(c) || (x < 760 && v > 560 && HAZED.has(c)); };
  // Each footbridge as the box round its rails, from the fresh land: a sign takes away the things in front of it.
  const decks = F.things.filter(t => t.bm && t.bm.what === 'bridge').map(t => [t.x, t.y - t.bm.oy, t.x + t.bm.w, t.y - t.bm.oy + t.bm.h]);
  const out = { streams: F.routes.length, wet: 0, bridge: 0, hidden: 0, bad: [] };
  F.routes.forEach((r, k) => {
    // Failures next to each other are one break in the stream.
    const fail = (x, y, what) => { const b = out.bad[out.bad.length - 1]; if (b && b.k === k && Math.abs(b.x1 - x) <= 3 && Math.abs(b.y1 - y) <= 3) { b.x1 = x; b.y1 = y; b.n++; } else out.bad.push({ k, x0: x, y0: y, x1: x, y1: y, n: 1, what }); };
    const look = (x, y, v) => {
      const i = y * NW + x, c = L.g[i], ramp = RAMP_OF[c], d = L.depth[i], lake = d < VD && L.lakeAt(x, Math.round(d));
      if (wetAt(x, y, v)) { out.wet++; return; }
      // Out of sight: nearer ground stands in front, or the picture shows sky there. The sky is where the rainforest's
      // stream rises behind Mount Monolith's west edge, whose painted outline is lower than the ground under it.
      if (d >= VD || d < v - 3) { out.hidden++; return; }
      // Under a footbridge: its planks and the tread that leads onto them, inside its own rails.
      if ((ramp === 'wood' || ramp === 'dirt') && decks.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) { out.bridge++; return; }
      // The dark edge drawn round Reflection Lake, and the milky water of the upper tarns, which is the glaciers' blue.
      if ((lake === 'lake' && c === INK) || (lake === 'milk' && ramp === 'glac')) { out.wet++; return; }
      // Along Mount Monolith's foot the mountain's ground is never cut, so the water lies against it and the line,
      // which is the stream's middle, can run a pixel or two up the bank.
      if (L.MATS[L.mat[i]] === 'volc' && [-1, 1, -2, 2].some(a => wetAt(x + a, y, v))) { out.wet++; return; }
      fail(x, y, ramp || 'nothing');
    };
    // A stream out of a moraine lake is painted down the mountain as a thread that wanders off its line, from the
    // notch in the lake's rim to where the stream first shows on the land. So down to there the thread is followed
    // instead, row by row, each row's water within 3 pixels of the row's above.
    const t = F.C.tarns.find(q => q.src === k && q.notch); let P = r.pts;
    if (t) {
      const n = P.findIndex(([u, v]) => L.water[Math.round(v) * NW + Math.round(u)] && L.matAt(u, v) === 'land'), end = L.toY(...P[n]); let [x, y] = t.notch; P = P.slice(n);
      for (; y <= end; y++) { const at = [0, -1, 1, -2, 2, -3, 3].find(a => wetAt(x + a, y, 0)); if (at === undefined) fail(x, y, RAMP_OF[L.g[y * NW + x]] || 'nothing'); else { x += at; out.wet++; } }
    }
    let was = null;
    for (const [pu, pv] of P) {
      const x = Math.round(pu), v = Math.round(pv); if (x < 0 || v < 0 || x >= NW || v >= VD) { was = null; continue; }
      const y = L.toY(x, v), [x0, y0, v0] = was || [x, y - 1, v], n = Math.max(Math.abs(x - x0), Math.abs(y - y0)); was = [x, y, v];
      for (let s = 1; s <= n; s++) { const X = Math.round(x0 + (x - x0) * s / n), Y = Math.round(y0 + (y - y0) * s / n); if (Y >= 0 && Y < NH) look(X, Y, Math.min(v, v0)); }
    }
  });
  return out;
});
await browser.close(); server.close();

const dir = '/out/check'; fs.mkdirSync(dir, { recursive: true });
const others = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== item + '.json').map(f => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
const before = earlier ? earlier + '.json' : others[0] && others[0].f;
fs.writeFileSync(path.join(dir, item + '.json'), JSON.stringify(now));
console.log('places: ' + now.trails.length + ' trails, ' + Object.values(now.spots).reduce((n, l) => n + l.length, 0) + ' signs and animals in ' + Object.keys(now.spots).length + ' kinds; ground ' + (now.baked ? 'read from the bake' : 'NOT from the bake: run ./bake.sh'));
// The streams are numbered from 1 in the order of C.src in land.js.
const dry = water.bad.map(b => 'stream ' + (b.k + 1) + ' at ' + b.x0 + ',' + b.y0 + (b.n > 1 ? ' to ' + b.x1 + ',' + b.y1 : '') + ' shows ' + b.what + ' (' + b.n + ' px)');
console.log('water: ' + water.streams + ' streams, ' + (dry.length ? 'broken in ' + dry.length + ' places:\n  ' + dry.join('\n  ') : water.wet + ' pixels of their lines, all water (and ' + water.bridge + ' under footbridges, ' + water.hidden + ' out of sight)'));
const ok = now.baked && !dry.length;
if (!before || !fs.existsSync(path.join(dir, before))) { console.log('moved: no earlier check to compare with'); process.exit(ok ? 0 : 1); }
const old = JSON.parse(fs.readFileSync(path.join(dir, before), 'utf8')), LIMIT = 8, moved = [];
// A trail has moved if any of its points is further than the limit from every stretch of the old one.
const toSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const off = (p, line) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, toSeg(p, line[i - 1], line[i])); return line.length > 1 ? d : Math.hypot(p[0] - line[0][0], p[1] - line[0][1]); };
const far = (a, b) => a.reduce((w, p) => { const d = off(p, b); return d > w.d ? { d, p } : w; }, { d: 0, p: null });
for (let k = 0; k < Math.max(now.trails.length, old.trails.length); k++) {
  const a = now.trails[k], b = old.trails[k];
  if (!a || !b) { moved.push('trail ' + k + (a ? ' is new' : ' is gone')); continue; }
  const w = [far(a, b), far(b, a)].sort((x, y) => y.d - x.d)[0];
  if (w.d > LIMIT) moved.push('trail ' + k + ' moved by up to ' + Math.round(w.d) + ' px, most near ' + w.p.map(Math.round).join(','));
}
for (const k of new Set([...Object.keys(now.spots), ...Object.keys(old.spots)])) {
  const a = now.spots[k], b = old.spots[k];
  if (!a || !b) { moved.push(k + (a ? ' is new (' + a.length + ')' : ' is gone')); continue; }
  if (a.length !== b.length) moved.push(k + ': ' + b.length + ' before, ' + a.length + ' now');
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); if (d > LIMIT) moved.push(k + ' ' + (i + 1) + ' moved ' + Math.round(d) + ' px, from ' + b[i].map(Math.round).join(',') + ' to ' + a[i].map(Math.round).join(',')); }
}
console.log('moved more than ' + LIMIT + ' px since ' + before.replace('.json', '') + ': ' + (moved.length ? '\n  ' + moved.join('\n  ') : 'nothing'));
process.exit(ok ? 0 : 1);
