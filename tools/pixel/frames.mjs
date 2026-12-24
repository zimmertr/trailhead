// Films the game frame by frame on a clock the script owns, and lays the frames out as one sheet.
// A single still cannot show whether something moves well; a row of frames a tenth of a second apart can.
// usage: frames.mjs <out.png> '<query>' <width> <height> '<steps>' [dpr] [clip] [columns] [cell width]
// steps: wheel=<x,y,dy> turns the mouse wheel there; views prints each filmed frame's pixel size and the map point at its top-left corner.
// steps: wait=<ms>;key=<code>;tap=<x,y>;tapme=<dx,dy>;click=<selector>;scrub=<0..1>;film=<frames>x<ms>
//   wait runs the page's clock on by that much; tapme clicks that many scene pixels from his middle; scrub puts him at that point of the route by pressing
//   on the timeline; film takes that many frames, the clock running on by <ms> before each.
//   shot=<name.png> saves the clip as it is now to out/<name.png> at its own size, where film lays its frames on a sheet.
//   time runs that many frames of 16 ms and prints how long each took to draw, to catch a slow scene.
// clip: 'me:<w>x<h>' follows the runner, or 'x,y,w,h', all in scene pixels. Without it the whole page is filmed.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [out = 'frames.png', query = '', w = '1440', h = '900', steps = 'film=8x100', dpr = '1', clip = '', cols = '6', cellW = '240'] = process.argv.slice(2);
// Where the page's clock is stopped, and how far one step takes it, both in ms.
// FRAME is how far apart the stopped clock draws the page's animation frames, and STEP is six of them.
const START = 1000, FRAME = 16, STEP = 96;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = path.join('/www', path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith('/www') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(8080, r));
const browser = await chromium.launch();
// CALM=1 films as a visitor who asked for reduced motion.
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' });
const errors = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '')));
// SLOWFONT=<ms> holds every font file back that long, as a slow connection would (B9, J3).
if (process.env.SLOWFONT) await page.route('**/*.woff2', async r => { await new Promise(t => setTimeout(t, +process.env.SLOWFONT)); await r.continue(); });
const cdp = process.env.SLOWFONT ? await page.context().newCDPSession(page) : null;
// The page's clock only moves when this script says so, so every run films the same frames (round 10, A2). It is
// stopped before the page opens and stays stopped while the page loads: how long a load takes differs from run to
// run, and a clock that ran through it would start every film somewhere else. The page gets ready without it.
// With seed=<n> in the query the visit's own dice are fixed too (dice.js), and two runs give the same pixels.
await page.clock.install({ time: 0 });
await page.clock.pauseAt(START);
// What the page has asked the server for and not been given yet: a scene's code fetched late, a font. The clock
// waits for those as well, or the frame a scene first shows in would depend on how fast the file came.
let asking = 0;
page.on('request', () => { asking++; });
for (const done of ['requestfinished', 'requestfailed']) page.on(done, () => { asking--; });
const settled = async () => { for (let i = 0; i < 400 && asking > 0; i++) await new Promise(r => setTimeout(r, 10)); await page.evaluate(() => 0); };
// The clock goes on about a tenth of a second at a time, so a file asked for part of the way through a long wait is
// in before the next step, on every run. It only ever moves by whole frames, and what is left of a wait is kept for
// the next one: with the clock lined up half way between two frames (below), no step ends at the moment a frame is
// drawn. One that did showed that frame on some runs and not on others.
let owed = 0;
const run = async ms => { owed += ms; let go = owed - owed % FRAME; owed -= go; for (; go > 0; go -= STEP) { await settled(); await page.clock.runFor(Math.min(STEP, go)); } };
await page.goto('http://localhost:8080/' + (query ? '?' + query : ''), { waitUntil: process.env.SLOWFONT ? 'commit' : 'load' });
let ready = false;
for (let i = 0; i < 300 && !ready; i++) { ready = await page.evaluate(() => window.__ready === true); if (!ready) await new Promise(r => setTimeout(r, 50)); }
// A page that needs its clock to get ready is given it, 50 ms at a time, and the film says that it may not repeat.
if (!ready) { for (let i = 0; i < 600 && !ready; i++) { await page.clock.runFor(50); ready = await page.evaluate(() => window.__ready === true); if (!ready) await new Promise(r => setTimeout(r, 50)); } errors.push(ready ? 'the page needed its clock to load, so this film may not repeat' : 'never became ready'); }
// Between starting the page's clock and stopping it, up to a few ms of real time go by, a different number on each
// run, and the page counts its frames from the start: so the frames fall at 16, 32, 48 ms by performance.now(),
// which is not the same place twice against the steps taken here. The clock is moved to half way between two
// frames once, now, and every step after is a whole number of frames.
const toMiddle = ((FRAME / 2 - await page.evaluate(() => performance.now())) % FRAME + FRAME) % FRAME;
if (toMiddle > 0) await page.clock.runFor(toMiddle);
await run(700);

const shots = [];
let clock = 0;
// How a picture is taken now: the clip in the page's pixels, and every sign and card where it ends up. One drops into
// place by a CSS animation, which runs on the browser's own clock, not the page's: a frame taken part of the way
// through one would differ from run to run.
function framed(i) {
  const S = i.S / +dpr, opt = { animations: 'disabled' };
  if (clip) {
    let x, y, cw, ch;
    if (clip.startsWith('me:')) { [cw, ch] = clip.slice(3).split('x').map(Number); x = Math.max(0, Math.min(i.VW - cw, i.fx - cw / 2)); y = Math.max(0, Math.min(i.VH - ch, i.fy - ch * 0.6)); }
    else [x, y, cw, ch] = clip.split(',').map(Number);
    opt.clip = { x: x * S, y: y * S, width: cw * S, height: ch * S };
  }
  return opt;
}
async function frame(label) {
  const i = await page.evaluate(() => window.__info), opt = framed(i);
  // Playwright's screenshot waits for the fonts, so with fonts held back the frame comes from Chrome itself.
  const png = cdp ? (await cdp.send('Page.captureScreenshot', { format: 'png', ...(opt.clip ? { clip: { ...opt.clip, scale: 1 } } : {}) })).data : (await page.screenshot(opt)).toString('base64');
  shots.push({ label, png, p: i.p, S: i.S, o: i.o });
}
let views = false;
for (const st of steps.split(';').filter(Boolean)) {
  const k = st.slice(0, st.indexOf('=')), v = st.slice(st.indexOf('=') + 1);
  if (k === 'wait') { await run(+v); clock += +v; }
  else if (k === 'key') await page.keyboard.press(v);
  else if (k === 'click') await page.click(v);
  else if (k === 'wheel') { const [x, y, dy] = v.split(',').map(Number); await page.mouse.move(x, y); await page.mouse.wheel(0, dy); }
  else if (k === 'views') views = true;
  else if (k === 'tap') { const [x, y] = v.split(',').map(Number); await page.mouse.click(x, y); }
  else if (k === 'tapme') { const [dx, dy] = v.split(',').map(Number), i = await page.evaluate(() => window.__info), S = i.S / +dpr; await page.mouse.click((i.fx + dx) * S, (i.fy + dy) * S); }
  else if (k === 'scrub') { const r = await page.evaluate(() => { const b = document.getElementById('line').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }); await page.mouse.click(r[0] + r[2] * +v, r[1] + r[3] / 2); await run(400); }
  else if (k === 'film') { const [n, ms] = v.split('x').map(Number); for (let f = 0; f < n; f++) { await run(ms); clock += ms; await frame((clock / 1000).toFixed(2) + ' s'); } }
  else if (k === 'eval') await page.evaluate(v);
  else if (k === 'shot') await page.screenshot({ ...framed(await page.evaluate(() => window.__info)), path: '/out/' + v });
  else if (k === 'time') { const t0 = Date.now(); for (let f = 0; f < +v; f++) await page.clock.runFor(16); console.log('time: ' + ((Date.now() - t0) / +v).toFixed(1) + ' ms a frame over ' + v + ' frames'); }
}
console.log('frames: ' + shots.length + ', p from ' + (shots[0] ? shots[0].p.toFixed(4) : '-') + ' to ' + (shots.length ? shots[shots.length - 1].p.toFixed(4) : '-'));
if (shots.length) {
  const sheet = await browser.newPage({ viewport: { width: +cols * (+cellW + 2), height: 100 } });
  await sheet.setContent('<body style="margin:0;background:#222;display:grid;gap:2px;grid-template-columns:repeat(' + cols + ',' + cellW + 'px);font:11px monospace;color:#ddd">' + shots.map(s => '<div><img src="data:image/png;base64,' + s.png + '" style="width:' + cellW + 'px;display:block;image-rendering:pixelated"><div style="padding:1px 3px">' + s.label + '</div></div>').join('') + '</body>');
  await sheet.screenshot({ path: '/out/' + out, fullPage: true });
}
if (views) for (const s of shots) console.log('view ' + s.label + ' S ' + (s.S || 0).toFixed(4) + (s.o ? ' at ' + s.o.x.toFixed(1) + ',' + s.o.y.toFixed(1) : ''));
if (errors.length) console.log(errors.join('\n'));
await browser.close();
server.close();
