// The audio lab: measures how loud everything the game plays is, without anyone listening, and fails when the
// balance is broken. What it measures and the limits are lib/sound.mjs, which the browser suite's sound.spec.ts
// runs in CI too; this prints the report.
// usage: sound.mjs <label> [earlier label]
//   Writes /out/sound/<label>.json and prints a report. With an earlier label it also prints what changed.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { PAGE, AMB, measure, balance } from './lib/sound.mjs';

const [label = 'now', earlier = ''] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === PAGE.path) { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE.body); return; }
  const file = path.join('/www', path.normalize(url.pathname));
  if (!file.startsWith('/www') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(8080, r));
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const out = { label, ...(await measure(page, 'http://localhost:8080')) };
await browser.close(); server.close();

fs.mkdirSync('/out/sound', { recursive: true });
fs.writeFileSync('/out/sound/' + label + '.json', JSON.stringify(out));

// The report.
const pad = (v, n) => String(v).padStart(n), col = (v, n) => String(v).padEnd(n), f1 = v => v.toFixed(1);
const was = earlier && fs.existsSync('/out/sound/' + earlier + '.json') ? JSON.parse(fs.readFileSync('/out/sound/' + earlier + '.json', 'utf8')) : null;
console.log('music, integrated loudness in LUFS (a set down the side, a tune across)');
console.log(col('', 22) + out.tunes.map((_, k) => pad('T' + (k + 1), 7)).join('') + pad('mean', 8) + pad('peak', 7));
out.music.forEach((row, s) => console.log(col(out.sets[s], 22) + row.map(m => pad(f1(m.I), 7)).join('') + pad(f1(row.reduce((a, m) => a + m.I, 0) / row.length), 8) + pad(f1(Math.max(...row.map(m => m.peak))), 7)));
console.log(col('mean of the sets', 22) + out.tunes.map((_, k) => pad(f1(out.music.reduce((a, r) => a + r[k].I, 0) / out.music.length), 7)).join(''));
const all = out.music.flat().map(m => m.I);
console.log('  ' + out.tunes.map((n, k) => 'T' + (k + 1) + ' ' + n).join(', '));
console.log('  spread: ' + f1(Math.min(...all)) + ' to ' + f1(Math.max(...all)) + ' (' + f1(Math.max(...all) - Math.min(...all)) + ' LU)');
console.log('\neffects, the loudest 400 ms in LUFS through each set, and the highest peak in dBFS');
console.log(col('', 12) + out.sets.map((_, s) => pad('S' + (s + 1), 7)).join('') + pad('peak', 8));
for (const name of Object.keys(out.fx).sort((p, q) => out.fx[q][0].M - out.fx[p][0].M)) console.log(col(name, 12) + out.fx[name].map(m => pad(f1(m.M), 7)).join('') + pad(f1(Math.max(...out.fx[name].map(m => m.peak))), 8));
console.log('\neffects by where in the view they happen, the loudest 400 ms in LUFS: left ear, right ear, one speaker');
{ const f2 = v => v.toFixed(2), spots = Object.keys(Object.values(out.place)[0]); console.log(col('', 12) + spots.map(s => pad(s, 24)).join(''));
  for (const [name, p] of Object.entries(out.place)) console.log(col(name, 12) + spots.map(s => pad([p[s].left, p[s].right, p[s].mono].map(f2).join(' '), 24)).join('')); }
{ const { tune, ...grounds } = out.run; if (tune) { console.log('\na minute of footsteps at three a second: LUFS and peak alone, and with ' + tune.name + ' (' + f1(tune.alone.I) + ', ' + f1(tune.alone.peak) + ' without them)');
  for (const [name, r] of Object.entries(grounds)) console.log(col(name, 12) + pad(f1(r.alone.I), 7) + pad(f1(r.alone.peak), 8) + pad(f1(r.over.I), 10) + pad(f1(r.over.peak), 8)); } }
console.log('\nbeds, integrated loudness in LUFS');
for (const name of AMB) console.log(col(name, 12) + pad(f1(out.amb[name].I), 7) + pad(f1(out.amb[name].peak), 8));
console.log('\nthe weather\'s beds at their heaviest: LUFS and peak alone, and over a place\'s own bed');
for (const [name, s] of Object.entries(out.sky)) console.log(col(name, 12) + pad(f1(s.alone.I), 7) + pad(f1(s.alone.peak), 8) + pad(f1(s.over.I), 10) + pad(f1(s.over.peak), 8) + '   ' + s.amb + ', ' + f1(out.amb[s.amb].I) + ' without it');
console.log('\nthe pile-up, peak in dBFS (0 clips)');
out.pile.forEach((p, s) => console.log(col(out.sets[s], 22) + pad(f1(p.peak), 7) + '  ' + p.tune + ', ' + p.bed + ', ' + p.sky + ', ' + p.fx.join(' ')));
if (was) {
  console.log('\nchanged by more than half a unit since ' + earlier);
  const diff = (what, a, b, key) => { if (a && b && Math.abs(a[key] - b[key]) > 0.5) console.log('  ' + col(what, 34) + pad(f1(b[key]), 7) + ' to ' + pad(f1(a[key]), 6)); };
  out.music.forEach((row, s) => row.forEach((m, k) => diff(out.sets[s] + ', ' + out.tunes[k], m, was.music[s] && was.music[s][k], 'I')));
  for (const name of Object.keys(out.fx)) out.fx[name].forEach((m, s) => diff(name + ', set ' + (s + 1), m, was.fx[name] && was.fx[name][s], 'M'));
  for (const name of AMB) diff('bed: ' + name, out.amb[name], was.amb[name], 'I');
  for (const name of Object.keys(out.sky)) diff('weather: ' + name, out.sky[name].alone, was.sky ? was.sky[name] && was.sky[name].alone : name === 'rain' && was.rain, 'I');
  out.pile.forEach((p, s) => diff('pile-up peak, ' + out.sets[s], p, was.pile[s], 'peak'));
}
// The balance.
const { bad, mean, spread, fxSpread, pilePeak } = balance(out);
bad.push(...errors);
console.log('\nsound: ' + (bad.length ? 'FAILED' : 'music ' + f1(mean) + ' LUFS, every tune and set within ' + f1(spread) + ' LU; effects within ' + f1(fxSpread) + ' LU from set to set; the pile-up peaks at ' + f1(pilePeak) + ' dBFS'));
for (const b of bad) console.log('  ' + b);
if (bad.length) process.exit(1);
