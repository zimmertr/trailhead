// The soak: the map and each scene left running at eight times speed for a simulated hour, on a clock the
// script owns, with checks along the way. It says what went wrong and fails if anything did. What it runs and
// checks is lib/soak.mjs, which the browser suite's soak.spec.ts runs in CI too.
// usage: soak.mjs <label> [minutes] [case ...]
//   minutes: simulated minutes for each case (60 unless told). case: map, or a scene's name (forest, lakeside,
//   larches, wall, approach, camp, climb, offroute), or crowd: the map with every animal put on every home it
//   has, as the debug panel's "everywhere it lives" does; all of them unless named. Writes /out/soak/<label>.json.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { CASES, YOUNG_FAR, soak } from './lib/soak.mjs';

const [label = 'now', mins = '60', ...asked] = process.argv.slice(2);
const cases = asked.length ? asked : CASES;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = path.join('/www', path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith('/www') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(8080, r));
const browser = await chromium.launch();

const rows = [];
for (const c of cases) { const t0 = Date.now(), page = await browser.newPage({ viewport: { width: 960, height: 600 } }), r = await soak(page, 'http://localhost:8080', c, +mins); await page.close();
  r.secs = Math.round((Date.now() - t0) / 1000); rows.push(r);
  // How many animals and rule checks it was given, so a case that checked nothing says so.
  console.log(c.padEnd(10) + String(r.minutes).padStart(4) + ' min (' + r.sim + ' s of game time, ' + r.frames + ' frames)' + (r.heap ? '   heap ' + r.heap[0] + ' to ' + r.heap[1] + ' MB' : '') + '   ' + (r.most ?? 0) + ' animals at most' + (r.before >= 0 ? ' (' + r.before + ' before the crowd)' : '') + ', rules asked ' + (r.rules ?? 0) + ' times   (' + r.secs + ' s)' + (r.found.length || r.errors.length ? '' : '   clean'));
  if (r.young && Object.keys(r.young).length) console.log('    young: ' + Object.entries(r.young).map(([k, y]) => y.n + ' ' + k + ', ' + y.far + ' px from the mother at most' + (y.checks ? ' (past ' + YOUNG_FAR + ' for ' + y.checks + ' checks running at most)' : '')).join('; '));
  for (const f of r.found) console.log('    ' + f); for (const e of r.errors.slice(0, 10)) console.log('    ' + e); }
await browser.close(); server.close();
fs.mkdirSync('/out/soak', { recursive: true });
fs.writeFileSync('/out/soak/' + label + '.json', JSON.stringify(rows));
const bad = rows.filter(r => r.found.length || r.errors.length);
console.log('\nsoak: ' + (bad.length ? 'FAILED: ' + bad.map(r => r.name).join(', ') : 'every case ran clean for ' + mins + ' simulated minutes'));
if (bad.length) process.exit(1);
