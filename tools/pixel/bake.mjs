// Works the map's ground out once, in headless Chromium, and writes it to www/ground.png, so the page
// does not spend a second on it every time it opens. Run it (bake.sh) after any change to the ground
// in land.js or to the palette; a stale bake is noticed by the page and ignored, which is slow, not wrong.
// The PNG carries the signature of the source it was made from (sourceSig in land.js) in a tEXt chunk.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
// staged: the ground as the first pass baked it, which the second pass's page is given as its ground.png.
let staged = null;
const server = http.createServer((req, res) => {
  const file = path.join('/www', path.normalize(new URL(req.url, 'http://x').pathname));
  if (staged && file === '/www/ground.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(staged); return; }
  if (!file.startsWith('/www') || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(8080, r));
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', e => { console.error('page error: ' + e.message); process.exitCode = 1; });
await page.goto('http://localhost:8080/bake.html'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const { w, h, data, sig, falls, homes, plants, rivers } = await page.evaluate(() => window.__bake);
const px = Buffer.from(data, 'base64'); if (px.length !== w * h) throw new Error('the page handed over ' + px.length + ' bytes, not ' + w * h);
// A grey PNG, eight bits to a pixel. Each band of 20 rows is stored as it is (PNG's filter 0), as the difference
// from the pixel to its left (1) or as the difference from the pixel above (2), whichever packs that band smallest:
// the heights pack far smaller as differences, the picture as it is. A quarter off the file (round 9, F7); readBake
// in land.js undoes them. Each row starts with the byte that says which.
const BAND = 20, rows = Buffer.alloc((w + 1) * h);
const filtered = (y, k) => {
  const r = Buffer.alloc(w + 1), o = y * w; r[0] = k;
  for (let x = 0; x < w; x++) r[x + 1] = (px[o + x] - (k === 1 ? (x ? px[o + x - 1] : 0) : k === 2 && y ? px[o - w + x] : 0)) & 255;
  return r;
};
for (let y0 = 0; y0 < h; y0 += BAND) {
  const ys = []; for (let y = y0; y < Math.min(h, y0 + BAND); y++) ys.push(y);
  const tries = [0, 1, 2].map(k => ys.map(y => filtered(y, k))), sizes = tries.map(t => zlib.deflateSync(Buffer.concat(t), { level: 9 }).length);
  tries[sizes.indexOf(Math.min(...sizes))].forEach((r, i) => r.copy(rows, ys[i] * (w + 1)));
}
const chunk = (type, body) => { const head = Buffer.alloc(8), tail = Buffer.alloc(4); head.writeUInt32BE(body.length); head.write(type, 4, 'latin1'); tail.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), body]))); return Buffer.concat([head, body, tail]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8;
const idat = chunk('IDAT', zlib.deflateSync(rows, { level: 9 }));
const made = places => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('tEXt', Buffer.from('sig\0' + sig, 'latin1')), chunk('tEXt', Buffer.from('falls\0' + falls, 'latin1')), chunk('tEXt', Buffer.from(places ? 'places\0' + places : 'homes\0' + homes, 'latin1')), chunk('tEXt', Buffer.from('plants\0' + plants, 'latin1')), chunk('tEXt', Buffer.from('rivers\0' + rivers, 'latin1')), idat, chunk('IEND', Buffer.alloc(0))]);
// The second pass (round 10, B9): every sign's place and every animal's home, found by a page that has read the ground
// just baked, as a visitor's page reads it, so that no page has to look for them again. They are not found in the
// first pass because the baked heights are rounded, and the places must be the ones a page finds on those. The file
// written keeps them where the first pass's extra homes were, which they hold and only the second pass reads.
staged = made(null);
await page.goto('http://localhost:8080/bake.html?places'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const { places } = await page.evaluate(() => window.__bake); await browser.close(); server.close();
const png = made(places);
const out = '/www/ground.png', same = fs.existsSync(out) && fs.readFileSync(out).equals(png);
if (!same) fs.writeFileSync(out, png);
console.log((same ? 'ground.png was already up to date' : 'ground.png written') + ' (' + Math.round(png.length / 1024) + ' KB)');
