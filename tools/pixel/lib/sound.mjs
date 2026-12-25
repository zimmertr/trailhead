// The audio lab's measurements and the balance it holds the game to (round 8, K4). tools/pixel/sound.mjs runs
// them against www/ and prints the report; the browser suite's sound.spec.ts runs them against the built image in
// CI. Both import this, so the limits are the same in both.
//
// How it works. audio.js makes its sound with the browser's Web Audio nodes, so the lab runs audio.js itself,
// unchanged, in headless Chromium, and hands it an OfflineAudioContext where it asks for an AudioContext. The
// browser then renders the sound as fast as it can into a buffer instead of a loudspeaker. The lab owns the
// timers audio.js sets (the one that writes the next notes, and the birds), and calls them by the buffer's own
// clock, so a minute of music takes about a second to render and comes out the same every time (the dice are
// seeded too). Everything is measured where the visitor hears it: after the mixer and the limiter.
//
// What it measures, per render:
//   I     integrated loudness in LUFS (ITU-R BS.1770: K-weighting, 400 ms blocks, gated), for music and beds
//   M     the loudest 400 ms in LUFS (momentary loudness), for effects, which are too short to gate
//   peak  the highest sample in dBFS; 0 is where the browser clips
//
// The balance it holds the game to (round 8, I4), and fails on:
//   every tune through every set within 1 LU of the mean of them all,
//   every effect within 3 LU of itself from set to set, and its peak above -40 dBFS, so it can be heard,
//   an effect in the middle of the view as loud as one with no place, one at its edge quieter and 9.5 LU louder on its
//   own side, and as loud on one speaker as one that leans to neither (round 10, G1),
//   a minute of his footsteps on any ground at least 18 LU under the music and never under -50 LUFS, and the quietest
//   tune within 0.2 LU of itself with them under it (round 10, G3),
//   every bed between -44 and -35 LUFS, the weather's too, and each of those at least 2 LU over the place's own bed at its
//   heaviest, so that it is heard to come (round 10, G4),
//   the pile-up's peak at or under -1 dBFS.

// The page the lab is run in: one of the game's own origin with nothing on it, for audio.js to be imported into.
// The caller serves it (the tool's server, or the spec's route) with this body.
export const PAGE = { path: '/__sound.html', body: '<!doctype html><title>sound</title>' };
// The places whose beds are measured.
export const AMB = ['world', 'forest', 'lakeside', 'wall', 'larches', 'approach', 'camp'];
// The weather's beds and the forest's fall (audio.js, SKY), each with a place it is heard in.
export const SKY = { rain: 'lakeside', shower: 'world', squall: 'camp', fall: 'forest' };

// The effects measured by where they happen, and the places: none given, the middle, and the middle of three edges.
const PLACED = ['bugle', 'splash', 'clack', 'horn'], WHERE = { none: null, middle: [0, 0], left: [-1, 0], right: [1, 0], bottom: [0, 1] };

// Runs in the page: puts render() and facts() on window.
function setup() {
  const RATE = 48000;
  // BS.1770's K-weighting at 48 kHz: a high shelf, then a high-pass.
  const K = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]];
  const weigh = x => { let y = x; for (const [b0, b1, b2, a1, a2] of K) { const o = new Float64Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } y = o; } return y; };
  const lufs = ms => -0.691 + 10 * Math.log10(Math.max(ms, 1e-12));
  // from, to: the stretch that is measured, in seconds.
  // ears: each ear's own loudest 400 ms instead, and that of the two on one speaker.
  function measure(buf, from = 0, to = buf.duration, ears = false) {
    const a = Math.floor(from * RATE), b = Math.min(buf.length, Math.floor(to * RATE)), chans = [...Array(buf.numberOfChannels).keys()].map(c => buf.getChannelData(c).subarray(a, b));
    let peak = 0; for (const ch of chans) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; }
    const kw = chans.map(weigh), BLOCK = 0.4 * RATE, HOP = 0.1 * RATE, blocks = [];
    for (let s = 0; s + BLOCK <= kw[0].length; s += HOP) { let sum = 0; for (const ch of kw) { let e = 0; for (let i = s; i < s + BLOCK; i++) e += ch[i] * ch[i]; sum += e / BLOCK; } blocks.push(sum); }
    const loud = blocks.filter(m => lufs(m) > -70), mean = l => l.reduce((s, v) => s + v, 0) / (l.length || 1), rel = lufs(mean(loud)) - 10, kept = loud.filter(m => lufs(m) > rel);
    const r = v => Math.round(v * 10) / 10;
    if (ears) { const top = x => { let m = 0; for (let s = 0; s + BLOCK <= x.length; s += HOP) { let e = 0; for (let i = s; i < s + BLOCK; i++) e += x[i] * x[i]; m = Math.max(m, e / BLOCK); } return Math.round(100 * lufs(m)) / 100; }, sum = new Float64Array(b - a);
      for (const ch of chans) for (let i = 0; i < sum.length; i++) sum[i] += ch[i] / chans.length;
      return { left: top(kw[0]), right: top(kw[1]), mono: top(weigh(sum)) }; }
    return { I: kept.length ? r(lufs(mean(kept))) : -99, M: blocks.length ? r(lufs(Math.max(...blocks))) : -99, peak: r(20 * Math.log10(Math.max(peak, 1e-6))) };
  }
  // One render. job: { secs, set, track, music, amb, sky, skyAt, at: [[seconds, effect name, how loud, where], ...], from, to, ears }
  window.render = async job => {
    const { makeAudio } = await import('./audio.js');
    localStorage.clear();
    if (job.track != null) localStorage.setItem('trailhead.track', String(job.track));
    if (job.set != null) localStorage.setItem('trailhead.set', String(job.set));
    const timers = [], keep = [window.setInterval, window.clearInterval, window.AudioContext, Math.random];
    window.setInterval = (fn, ms) => { timers.push({ fn, every: ms / 1000, next: ms / 1000 }); return timers.length; };
    window.clearInterval = id => { if (timers[id - 1]) timers[id - 1].dead = true; };
    let seed = 20261125; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let ctx = null;
    // audio.js plays only while its context says it is running, which an offline one says only while it renders.
    window.AudioContext = function () { ctx = new OfflineAudioContext(2, Math.ceil(job.secs * RATE), RATE); Object.defineProperty(ctx, 'state', { get: () => 'running' }); return ctx; };
    const audio = makeAudio();
    audio.start();
    // The first timer is the one that writes the music's next notes. The others are a place's birds, which
    // are effects with their own lines in the report, so a bed is measured without them.
    timers.forEach((t, n) => { if (n > 0 || !job.music) t.dead = true; });
    if (job.amb) { audio.ambience(job.amb); timers.forEach((t, n) => { if (n > 0) t.dead = true; }); }
    const due = (job.at || []).slice().sort((p, q) => p[0] - q[0]);
    let sky = job.sky;
    const tick = t => { if (sky && t >= (job.skyAt || 0)) { if (audio.weather) audio.weather(sky, 1); else if (sky === 'rain' && audio.rain) audio.rain(1); sky = null; }   // a build from before round 10 has only the rain
      for (const tm of timers) while (!tm.dead && tm.next <= t) { tm.fn(); tm.next += tm.every; } while (due.length && due[0][0] <= t) audio.sfx(...due.shift().slice(1)); };
    tick(0);
    for (let t = 0.05; t < job.secs; t += 0.05) ctx.suspend(t).then(() => { tick(t); ctx.resume(); });
    const buf = await ctx.startRendering();
    [window.setInterval, window.clearInterval, window.AudioContext, Math.random] = keep;
    return measure(buf, job.from || 0, job.to || job.secs, job.ears);
  };
  window.facts = async () => { const m = await import('./audio.js'), a = m.makeAudio(); return { tunes: m.TRACKS.map(t => ({ name: t.name, secs: 3 * t.lead.length * 60 / t.bpm / t.div })), sets: m.SETS.map(s => s.name), fx: a.fxNames() }; };
}

// Every measurement, with page open at origin. About a minute in all.
export async function measure(page, origin) {
  await page.goto(origin + PAGE.path);
  await page.evaluate(setup);
  const facts = await page.evaluate(() => window.facts());
  const render = job => page.evaluate(j => window.render(j), job);
  const out = { tunes: facts.tunes.map(t => t.name), sets: facts.sets, music: [], fx: {}, place: {}, run: {}, amb: {}, sky: {}, pile: [] };
  // Every tune through every set: one whole play (the first part, the second, the first again), measured from
  // 2 seconds in, once the music has faded up.
  for (let s = 0; s < facts.sets.length; s++) { out.music.push([]); for (let k = 0; k < facts.tunes.length; k++) out.music[s].push(await render({ secs: facts.tunes[k].secs + 1.5, set: s, track: k, music: true, from: 2 })); }
  // Every effect through every set, alone.
  for (const name of facts.fx) { out.fx[name] = []; for (let s = 0; s < facts.sets.length; s++) out.fx[name].push(await render({ secs: 7, set: s, at: [[0, name]] })); }
  // A few effects by where in the view they happen (round 10, G1): with no place, in the middle, and at each edge. A second
  // in, as the footsteps below are two seconds in: the browser's limiter takes a moment to settle after it is made, and an
  // effect in the very first tenth of a second, as those above are, comes out up to 12 dB quieter than it plays later.
  for (const name of PLACED) { out.place[name] = {}; for (const [where, at] of Object.entries(WHERE)) out.place[name][where] = await render({ secs: 4, set: 0, at: [[1, name, 1, at]], ears: true }); }
  // A minute of his footsteps on each ground at three a second (round 10, G3), alone, and then with the quietest tune over
  // them, beside a minute of that tune alone: what the steps add to it is what they would mask.
  const quiet = facts.tunes.map((_, k) => k).reduce((b, k) => (out.music[0][k].I < out.music[0][b].I ? k : b), 0), tune = { secs: 62, set: 0, track: quiet, music: true, from: 2 };
  for (const name of facts.fx.filter(n => /^step[A-Z]/.test(n))) { const at = Array.from({ length: 180 }, (_, i) => [2 + i / 3, name]);
    if (!out.run.tune) out.run.tune = { name: facts.tunes[quiet].name, alone: await render(tune) };
    out.run[name] = { alone: await render({ secs: 62, set: 0, at, from: 2 }), over: await render({ ...tune, at }) }; }
  // Every place's bed, alone, and each of the weather's at its heaviest, alone and over the bed of a place it is heard in.
  // Over it, the weather starts a second and a bit later, as it does in the game: started at once, the two play the same
  // stretch of the same noise together and come out 3 dB louder than they are.
  for (const name of AMB) out.amb[name] = await render({ secs: 20, set: 0, amb: name, from: 2 });
  for (const [name, amb] of Object.entries(SKY)) out.sky[name] = { amb, alone: await render({ secs: 12, set: 0, sky: name, from: 4 }), over: await render({ secs: 20, set: 0, amb, sky: name, skyAt: 1.35, from: 5 }) };
  // The pile-up: for each set, its loudest tune, the loudest bed, the loudest weather, and the five loudest effects all
  // at once, three times over. What matters here is the peak: under 0 dBFS nothing clips.
  const loudBed = AMB.reduce((b, n) => (out.amb[n].I > out.amb[b].I ? n : b), AMB[0]), loudSky = Object.keys(SKY).reduce((b, n) => (out.sky[n].alone.I > out.sky[b].alone.I ? n : b));
  for (let s = 0; s < facts.sets.length; s++) {
    const k = out.music[s].reduce((b, m, n) => (m.I > out.music[s][b].I ? n : b), 0);
    const top = facts.fx.slice().sort((p, q) => out.fx[q][s].peak - out.fx[p][s].peak).slice(0, 5);
    out.pile.push({ tune: facts.tunes[k].name, bed: loudBed, sky: loudSky, fx: top, ...(await render({ secs: 16, set: s, track: k, music: true, amb: loudBed, sky: loudSky, at: [4, 8, 12].flatMap(t => top.map(n => [t, n])) })) });
  }
  return out;
}

// What breaks the balance, in words (an empty list when nothing does), with the numbers the report prints.
export function balance(out) {
  const bad = [], f1 = v => v.toFixed(1), all = out.music.flat().map(m => m.I), mean = all.reduce((a, v) => a + v, 0) / all.length;
  out.music.forEach((row, s) => row.forEach((m, k) => { if (Math.abs(m.I - mean) > 1) bad.push(out.sets[s] + ' plays ' + out.tunes[k] + ' at ' + f1(m.I) + ' LUFS, more than 1 from the mean of ' + f1(mean)); }));
  for (const [name, row] of Object.entries(out.fx)) { const ms = row.map(m => m.M), lo = Math.min(...row.map(m => m.peak));
    if (Math.max(...ms) - Math.min(...ms) > 3) bad.push(name + ' differs by ' + f1(Math.max(...ms) - Math.min(...ms)) + ' LU from set to set');
    if (lo < -40) bad.push(name + ' peaks at ' + f1(lo) + ' dBFS, too quiet to hear'); }
  for (const [name, p] of Object.entries(out.place)) {
    const near = (a, b, by) => Math.abs(a - b) <= by, same = ['left', 'right', 'mono'];
    if (same.some(e => !near(p.none[e], p.middle[e], 0.02))) bad.push(name + ' in the middle of the view is not as loud as one with no place');
    if (!near(p.left.left - p.left.right, 9.5, 0.3) || !near(p.right.right - p.right.left, 9.5, 0.3)) bad.push(name + ' at the edge of the view does not lean 9.5 LU to its side');
    if (!near(p.left.mono, p.bottom.mono, 0.1) || !near(p.right.mono, p.bottom.mono, 0.1)) bad.push(name + ' loses level on one speaker when it leans');
    if (p.none.mono - p.bottom.mono < 3) bad.push(name + ' at the edge of the view is not quieter than in the middle'); }
  const { tune, ...grounds } = out.run;
  for (const [name, r] of Object.entries(grounds)) {
    if (r.alone.I < -50 || r.alone.I > mean - 18) bad.push('a minute of ' + name + ' is at ' + f1(r.alone.I) + ' LUFS, outside -50 to 18 under the music');
    if (Math.abs(r.over.I - tune.alone.I) > 0.2) bad.push('a minute of ' + name + ' takes the music from ' + f1(tune.alone.I) + ' to ' + f1(r.over.I) + ' LUFS'); }
  for (const name of AMB) if (out.amb[name].I < -44 || out.amb[name].I > -35) bad.push('the bed of ' + name + ' is at ' + f1(out.amb[name].I) + ' LUFS, outside -44 to -35');
  for (const [name, s] of Object.entries(out.sky)) {
    if (s.alone.I < -44 || s.alone.I > -35) bad.push('the weather\'s ' + name + ' is at ' + f1(s.alone.I) + ' LUFS, outside -44 to -35');
    if (s.over.I - out.amb[s.amb].I < 2) bad.push('the weather\'s ' + name + ' takes the bed of ' + s.amb + ' only from ' + f1(out.amb[s.amb].I) + ' to ' + f1(s.over.I) + ' LUFS'); }
  out.pile.forEach((p, s) => { if (p.peak > -1) bad.push('the pile-up through ' + out.sets[s] + ' peaks at ' + f1(p.peak) + ' dBFS'); });
  const fxSpread = Math.max(...Object.values(out.fx).map(row => Math.max(...row.map(m => m.M)) - Math.min(...row.map(m => m.M))));
  return { bad, mean, spread: Math.max(...all.map(v => Math.abs(v - mean))), fxSpread, pilePeak: Math.max(...out.pile.map(p => p.peak)) };
}
