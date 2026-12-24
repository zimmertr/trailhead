// The soak itself (round 8, K4): one case of it, left running at eight times speed on a clock the caller's page
// owns, with its checks along the way. tools/pixel/soak.mjs runs every case against www/ and prints them; the
// browser suite's soak.spec.ts runs the map and the crowded map against the built image. Both import this, so
// the limits are the same in both.
//
// The checks, once a simulated minute:
//   errors   anything on the console that is an error or a warning, and anything thrown
//   rules    on the map, every engine rule the map's animals break (rules.js), such as standing in water
//   stuck    an animal that has been walking for two checks running without moving a pixel, on the map and in
//            every scene (each says where its animals are through window.__animals, round 8, K3)
//   balked   a walker on the map whose walks were stopped by a step at the pixel it stands on five times, none stopped
//            anywhere else between (balks: after round 8, N1, an elk set off for a point of its way it could not reach,
//            stopped in the frame it set off, and did so over two hundred times on one spot, never walking at a check)
//   overlap  two land animals drawn on top of each other (closer than half the narrower one's
//            width across and two pixels deep) for two checks running, mother and young, twins, and a pair
//            met head to head, and two that have just butted heads, excepted
//   young    a young animal further from its mother than it may fall behind (YOUNG_FAR, a row counting as 1 / 0.6 of a
//            pixel, as everywhere the animals measure) for five checks running (round 10, E2): it cannot get back to her.
//            How far each kind's young were at most, and for how many checks running, is said whether it fails or not
//   ground   in a scene that knows the ground an animal may stand on, one off it for two checks running
//   scene    the scene is still the one asked for (a scene that throws is replaced)
//   memory   the page's heap after a forced collection, at the start and at the end; it fails when it grew by
//            more than a fifth and by more than 8 MB
// It also fails when the page drew under nine tenths of the frames an hour needs, or ran under nine tenths of its time.
// The checks above pass over nothing when the page gives no animals or no rules (a renamed hook, a scene not wired
// through shell()), so the answer says how many it was given (round 8, K6): the most animals at one check, how many
// the map had before the crowd was put on it, and how many checks asked the rules. The caller decides what is enough.

// Every case: the map, the map with every animal put on every home it has (as the debug panel's "everywhere it
// lives" does), and each scene.
export const CASES = ['map', 'crowd', 'forest', 'lakeside', 'larches', 'wall', 'approach', 'camp', 'climb', 'offroute'];

// At eight times speed a frame of 16 ms on the page's clock is 0.128 s of the game's, so a simulated minute
// is 469 frames, 7.5 s on the page's clock.
export const MINUTE = 7500;
const FRAMES = 469;
const BALKS = 5, YOUNG_CHECKS = 5;
export const YOUNG_FAR = 60;

// page: a fresh Chromium page (the heap is read through its DevTools protocol), 960 by 600. origin: where the
// game is served. ignore: messages an engine prints about itself, which are not the page's. Answers
// { name, minutes, sim, frames, heap, most, before, rules, young, found, errors }: found and errors are empty when the case
// ran clean; young is each kind with young, with how many, how far from the mother at most and for how many checks running; most is the most animals one check saw, before (crowd only, -1 otherwise) how many animals the map had
// before the crowd was put on it, and rules how many checks asked the map's rules.
export async function soak(page, origin, name, mins = 60, { ignore = [] } = {}) {
  const errors = [], found = [];
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !ignore.some(r => r.test(m.text()))) errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  const cdp = await page.context().newCDPSession(page);
  await page.clock.install({ time: 0 });
  const q = name === 'offroute' ? '?arrive=0&speed=8#no-such-trail' : '?arrive=0&speed=8';
  await page.goto(origin + '/' + q, { waitUntil: 'load' });
  let ready = false;
  for (let i = 0; i < 600 && !ready; i++) { await page.clock.runFor(50); ready = await page.evaluate(() => window.__ready === true); if (!ready) await new Promise(r => setTimeout(r, 30)); }
  if (!ready) return { name, minutes: 0, found: ['never became ready'], errors };
  const want = name === 'map' || name === 'crowd' ? 'world' : name === 'climb' ? 'climb' : name;
  let had = -1;
  if (name === 'climb') await page.evaluate(() => { window.__api.setRoute('spire:' + window.__api.spires()[0]); });
  else if (name === 'crowd') had = await page.evaluate(() => { const n = window.__animals ? window.__animals().length : 0; for (const k of new Set(window.__api.spawnList().map(s => s.kind))) window.__api.spawn(k, 'all'); return n; });
  else if (name !== 'map' && name !== 'offroute') await page.evaluate(n => { window.__api.jumpTo(n); }, name);
  for (let i = 0; i < 200; i++) { await page.clock.runFor(100); if (await page.evaluate(() => window.__info && window.__info.scene) === want) break; await new Promise(r => setTimeout(r, 20)); }
  // A side scene notes its animals only once it has been asked for them (side.js, census), so it is asked here, and
  // the frames before the first check fill its list.
  await page.evaluate(() => { if (window.__animals) window.__animals(); });
  await page.clock.runFor(2000);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize; };
  // Frames are counted, so a soak that skipped through its hour in a few long steps says so. The page's clock
  // puts its own requestAnimationFrame in place, so the count wraps that one, once the page is up.
  await page.evaluate(() => { window.__frames = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = cb => raf(t => { window.__frames++; cb(t); }); });
  await page.clock.runFor(500);
  const h0 = await heap(), sim0 = await page.evaluate(() => window.__api.now()), f0 = await page.evaluate(() => window.__frames);
  let before = null, stuckOnce = new Set(), balked = new Set(), overOnce = new Set(), offOnce = new Set(), minutes = 0, most = 0, rules = 0;
  // Each kind's young: how many there are at most, how far one was from its mother at most, and the most checks running one was past YOUNG_FAR.
  const young = {}; let behind = [];
  const note = (m, what) => { if (found.length < 40) found.push('minute ' + m + ': ' + what); };
  for (let m = 1; m <= +mins; m++) {
    await page.clock.runFor(MINUTE); minutes = m;
    const s = await page.evaluate(() => ({ scene: window.__info && window.__info.scene, asked: !!(window.__rules && window.__info && window.__info.scene === 'world'), rules: window.__rules && window.__info && window.__info.scene === 'world' ? window.__rules() : [], animals: window.__animals ? window.__animals() : [] }));
    if (s.scene !== want) { note(m, 'the scene is ' + s.scene + ', not ' + want); break; }
    for (const r of s.rules) note(m, 'rule: ' + r);
    if (s.asked) rules++;
    // A scene notes only the animals it draws, so its list can change length; the checks then start again.
    const A = s.animals, stuck = new Set(), over = new Set(), off = new Set(), same = before && before.length === A.length; most = Math.max(most, A.length);
    if (!same) { stuckOnce.clear(); overOnce.clear(); offOnce.clear(); behind = []; }
    const count = {}; A.forEach((a, i) => { const M = A[a.mum]; if (!M) return; const d = Math.round(Math.hypot(a.x - M.x, (a.y - M.y) / 0.6)), Y = young[a.k] || (young[a.k] = { n: 0, far: 0, checks: 0 });
      count[a.k] = (count[a.k] || 0) + 1; behind[i] = d > YOUNG_FAR ? (behind[i] || 0) + 1 : 0; Y.n = Math.max(Y.n, count[a.k]); Y.far = Math.max(Y.far, d); Y.checks = Math.max(Y.checks, behind[i]);
      if (behind[i] === YOUNG_CHECKS) note(m, 'a young ' + a.k + ' at ' + Math.round(a.x) + ', ' + Math.round(a.y) + ' has been more than ' + YOUNG_FAR + ' from its mother, now at ' + Math.round(M.x) + ', ' + Math.round(M.y) + ', for ' + YOUNG_CHECKS + ' checks (now ' + d + ')'); });
    if (same) A.forEach((a, i) => { const b = before[i]; if (a.walker && a.st === 'walk' && b.st === 'walk' && a.x === b.x && a.y === b.y) stuck.add(i); });
    for (const i of stuck) if (stuckOnce.has(i)) note(m, A[i].k + ' walking without moving at ' + Math.round(A[i].x) + ', ' + Math.round(A[i].y));
    A.forEach((a, i) => { const at = i + ':' + a.x + ',' + a.y; if (a.walker && a.balks >= BALKS && !balked.has(at)) { balked.add(at); note(m, a.k + ' stopped by a step ' + a.balks + ' times at ' + Math.round(a.x) + ', ' + Math.round(a.y)); } });
    A.forEach((a, i) => { if (a.col !== 'land') return; A.forEach((b, j) => { if (j <= i || b.col !== 'land' || a.mum === j || b.mum === i || (a.mum >= 0 && a.mum === b.mum) || a.with === j || (/:butt/.test(a.st) && /:butt/.test(b.st))) return;
      if (Math.abs(a.x - b.x) < Math.min(a.w, b.w) / 2 && Math.abs(a.y - b.y) < 2) over.add(i + ':' + j); }); });
    for (const k of over) if (overOnce.has(k)) { const [i, j] = k.split(':').map(Number); note(m, A[i].k + ' and ' + A[j].k + ' on top of each other at ' + Math.round(A[i].x) + ', ' + Math.round(A[i].y) + ' (' + (A[i].st || 'still') + ', ' + (A[j].st || 'still') + ')'); }
    A.forEach((a, i) => { if (a.ground === false) off.add(i); });
    for (const i of off) if (offOnce.has(i)) note(m, A[i].k + ' off the ground it may stand on at ' + Math.round(A[i].x) + ', ' + Math.round(A[i].y));
    stuckOnce = stuck; overOnce = over; offOnce = off; before = A;
  }
  const h1 = await heap(), sim = Math.round((await page.evaluate(() => window.__api.now())) - sim0), frames = (await page.evaluate(() => window.__frames)) - f0;
  if (frames < minutes * FRAMES * 0.9) found.push('only ' + frames + ' frames were drawn where ' + minutes * FRAMES + ' were wanted');
  if (sim < minutes * 60 * 0.9) found.push('the game ran ' + sim + ' s of its own time where ' + minutes * 60 + ' were asked');
  if (h1 - h0 > 8e6 && h1 > h0 * 1.2) found.push('the heap grew from ' + (h0 / 1e6).toFixed(1) + ' MB to ' + (h1 / 1e6).toFixed(1) + ' MB');
  return { name, minutes, sim, frames, heap: [Math.round(h0 / 1e5) / 10, Math.round(h1 / 1e5) / 10], most, before: had, rules, young, found, errors: [...new Set(errors)] };
}
