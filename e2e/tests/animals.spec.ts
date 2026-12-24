// Round 8, part L's animals: the hen's ducklings, the orca calf, the shorebirds on the low-tide flats and the
// marks of a whistle or a call.
import { type Page, expect, test } from '@playwright/test'
import { open, info, atRest } from './support.ts'

type Chick = { x: number; y: number; dir: number; wet: boolean }
type Duck = { st: string; x: number; y: number; wet: boolean }
type Lake = { __life: { ducks: () => Duck[]; brood: () => Chick[]; click: (t: number) => string }; __api: { showEvent: (id: string) => number; now: () => number } }

// L14: four ducklings on every visit, in a line behind the hen. They cannot fly, so while the pair is up they
// bunch on the water and wait, and when she is down they fall in behind her again.
test('four ducklings keep behind the hen, and bunch on the water while she flies', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/')
  const look = () => page.evaluate(() => { const w = window as unknown as Lake; return { brood: w.__life.brood(), hen: w.__life.ducks()[1] } })
  await page.evaluate(() => (window as unknown as Lake).__api.showEvent('ducks'))
  await page.waitForTimeout(3000)
  const before = await look()
  expect(before.brood).toHaveLength(4)
  expect(before.brood.every((c) => c.wet)).toBe(true)
  // Near her, and spread out behind her rather than piled up: one may paddle past another on its way to its
  // place, so the line is looked for over a few seconds.
  for (const c of before.brood) expect(Math.hypot(c.x - (before.hen?.x ?? 0), c.y - (before.hen?.y ?? 0))).toBeLessThan(45)
  const apart = (brood: Chick[]) => brood.every((a, i) => brood.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 7 || Math.abs(a.y - b.y) >= 3))
  await expect.poll(async () => apart((await look()).brood), { timeout: 10_000 }).toBe(true)
  expect(await page.evaluate(() => { const w = window as unknown as Lake; return w.__life.click(w.__api.now()) })).toBe('quack')
  // While she is up: still four on the water, close together.
  await page.waitForTimeout(5000)
  const up = await look()
  expect(up.hen?.st).toBe('fly')
  expect(up.brood.every((c) => c.wet)).toBe(true)
  const xs = up.brood.map((c) => c.x), ys = up.brood.map((c) => c.y)
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(18)
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(8)
  // Down again: they paddle back to her.
  await expect.poll(async () => { const { brood, hen } = await look(); return !!hen && hen.st !== 'fly' && brood.every((c) => c.wet && Math.hypot(c.x - hen.x, c.y - hen.y) < 45) }, { timeout: 30_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, K6: the ducklings are not stepped while the lake is far out of the view.
type Away = Lake & { __life: { lake: { x0: number; x1: number; y0: number; y1: number } }; __info: { o: { x: number; y: number }; VW: number; VH: number } }
type Sample = { o: { x: number; y: number }; VW: number; VH: number; brood: Chick[] }
// Every frame for ms milliseconds: where the view is and where the ducklings are.
const frames = (page: Page, ms: number) => page.evaluate((ms) => new Promise<Sample[]>((done) => {
  const w = window as unknown as Away, out: Sample[] = [], end = performance.now() + ms
  const step = () => { const i = w.__info; out.push({ o: { ...i.o }, VW: i.VW, VH: i.VH, brood: w.__life.brood() }); if (performance.now() < end) requestAnimationFrame(step); else done(out) }
  requestAnimationFrame(step)
}), ms)
const apart = (brood: Chick[]) => brood.every((a, i) => brood.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 7 || Math.abs(a.y - b.y) >= 3))
// The view comes back to the lake: from the first frame a duckling is on screen it moves no more than it can paddle
// in a frame, and the brood is spread out, not piled on one spot. A step counts from a frame the duckling was on screen
// in: out of sight it is put where it would be (settle in life.js) as the lake comes near, and a slow frame can bring
// the lake from well out of the view into it at once, so the step from out of sight to its place is not one anybody
// saw (after round 8: WebKit on CI's runner counted that step as a jump of 44 to 65 pixels).
function cameBack(samples: Sample[]) {
  const on = (s: Sample, c: Chick) => c.x - s.o.x > -8 && c.x - s.o.x < s.VW + 8 && c.y - s.o.y > -6 && c.y - s.o.y < s.VH + 4
  const first = samples.findIndex((s) => s.brood.some((c) => on(s, c)))
  let jump = 0
  for (let i = Math.max(1, first); i < samples.length; i++) for (let k = 0; k < 4; k++) {
    const a = samples[i - 1]?.brood[k], b = samples[i]?.brood[k], s = samples[i - 1]
    if (a && b && s && on(s, a)) jump = Math.max(jump, Math.hypot(b.x - a.x, b.y - a.y))
  }
  return { first, jump, spread: first >= 0 && apart(samples[first]?.brood ?? []) }
}

// As the lake comes back into the view they are where they would have been: bunched while she is up, in their
// places behind her once she is down, never in a heap and never jumping on screen.
test('the ducklings are right when the view comes back to the lake', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?arrive=0')
  const showEvent = (id: string) => page.evaluate((id) => (window as unknown as Away).__api.showEvent(id), id)
  const look = () => page.evaluate(() => { const l = window as unknown as Away; return { brood: l.__life.brood(), hen: l.__life.ducks()[1], lake: l.__life.lake, o: l.__info.o, VW: l.__info.VW, VH: l.__info.VH } })
  const farOff = (v: Awaited<ReturnType<typeof look>>) => v.lake.x1 < v.o.x - 48 || v.lake.x0 > v.o.x + v.VW + 48 || v.lake.y1 < v.o.y - 48 || v.lake.y0 > v.o.y + v.VH + 48
  await showEvent('ducks')
  await page.waitForTimeout(3000)
  // Away to the dry side, where the lake is well out of the view; she goes up while nobody is looking.
  await showEvent('devil')
  await expect.poll(async () => farOff(await look()), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const l = window as unknown as Away; return l.__life.click(l.__api.now()) })
  await page.waitForTimeout(2000)
  await showEvent('ducks')
  const up = cameBack(await frames(page, 2500))
  const v1 = await look()
  expect(v1.hen?.st).toBe('fly')
  expect(up.first).toBeGreaterThanOrEqual(0)
  expect(up.jump).toBeLessThan(1)
  expect(up.spread).toBe(true)
  expect(v1.brood.every((c) => c.wet)).toBe(true)
  const xs = v1.brood.map((c) => c.x), ys = v1.brood.map((c) => c.y)
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(18)
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(8)
  // Away again until she is down and has paddled a while, then back: in a line near her.
  await showEvent('devil')
  await expect.poll(async () => farOff(await look()), { timeout: 10_000 }).toBe(true)
  await expect.poll(async () => (await look()).hen?.st, { timeout: 30_000 }).not.toBe('fly')
  await page.waitForTimeout(4000)
  await showEvent('ducks')
  const down = cameBack(await frames(page, 2500))
  const v2 = await look()
  expect(down.first).toBeGreaterThanOrEqual(0)
  expect(down.jump).toBeLessThan(1)
  expect(down.spread).toBe(true)
  expect(v2.brood.every((c) => c.wet && Math.hypot(c.x - (v2.hen?.x ?? 0), c.y - (v2.hen?.y ?? 0)) < 45)).toBe(true)
  expect(problems).toEqual([])
})

type Calf = { x: number; y: number; room: number; mum: [number, number] | null }
type Pod = { __crit: { calf: (t: number) => Calf | null; podDoes: () => (string | null)[] }; __api: { trigger: (id: string) => boolean; now: () => number } }

// L15: a calf beside one cow, all through a pass, in water as deep as the shared rule asks of an orca (never in
// the shallows), farther out to sea than the lane its mother swims, and never one of the pod that breaches.
test('the orca calf keeps beside its mother in deep water through a whole pass', async ({ page }) => {
  const problems = await open(page, '/')
  expect(await page.evaluate(() => (window as unknown as Pod).__api.trigger('orcas'))).toBe(true)
  const pass = await page.evaluate(() => { const w = window as unknown as Pod, t0 = w.__api.now(); return Array.from({ length: 240 }, (_, k) => w.__crit.calf(t0 + k * 0.5)) })
  const there = pass.filter((c): c is Calf => c !== null)
  expect(there.length).toBeGreaterThan(100)
  for (const c of there) expect(c.room).toBeGreaterThanOrEqual(0)
  // Beside her: within a few body lengths of where she is.
  for (const c of there) if (c.mum) expect(Math.hypot(c.x - c.mum[0], c.y - c.mum[1])).toBeLessThan(16)
  // Four grown orcas still do the pod's things; the calf is not one of them.
  await page.waitForTimeout(500)
  expect((await page.evaluate(() => (window as unknown as Pod).__crit.podDoes())).length).toBeLessThanOrEqual(4)
  expect(problems).toEqual([])
})

// Round 9, D1: the pod passes in open water, clear of the map's west edge, where the view cannot centre it. On v0.8.3
// it came onto the map at the edge and crept down along it for a quarter of the pass. The calf's mother stands for
// the pod; the calf test above keeps the depth.
test('the orca pod passes clear of the map\'s west edge', async ({ page }) => {
  const problems = await open(page, '/')
  expect(await page.evaluate(() => (window as unknown as Pod).__api.trigger('orcas'))).toBe(true)
  const xs = await page.evaluate(() => { const w = window as unknown as Pod, t0 = w.__api.now(); return Array.from({ length: 480 }, (_, k) => w.__crit.calf(t0 + k * 0.25)?.mum?.[0]).filter((x): x is number => x != null) })
  expect(xs.length).toBeGreaterThan(100)
  expect(Math.min(...xs)).toBeGreaterThan(56)
  expect(problems).toEqual([])
})

// Round 9, D2: once a pass, after the grown orcas have done their spyhop, breach and tail slap, the calf tries a leap
// of its own. At eight times speed, with the view following the pod, the page notes every 30 ms what each is at.
test('the orca calf leaps once a pass, after the grown ones have done theirs', async ({ page }) => {
  test.setTimeout(90_000)
  type Watch = { __crit: { podDoes: () => (string | null)[]; calfDoes?: () => string | null }; __api: { trigger: (id: string) => boolean; showPlace: (k: string[]) => boolean }; __log: { pod: (string | null)[]; calf: string | null }[] }
  const problems = await open(page, '/?arrive=0&speed=8')
  await page.locator('#fork-x').click()
  expect(await page.evaluate(() => (window as unknown as Watch).__api.trigger('orcas'))).toBe(true)
  await page.evaluate(() => { const w = window as unknown as Watch; w.__log = []; setInterval(() => w.__log.push({ pod: w.__crit.podDoes(), calf: w.__crit.calfDoes ? w.__crit.calfDoes() : null }), 30) })
  await expect.poll(() => page.evaluate(() => (window as unknown as Watch).__api.showPlace(['orca'])), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(16_000)
  const log = await page.evaluate(() => (window as unknown as Watch).__log)
  const acts = ['spyhop', 'breach', 'slap'], first = log.findIndex((l) => l.calf === 'leap'), lastAct = log.map((l) => l.pod.some((p) => acts.includes(p ?? ''))).lastIndexOf(true)
  expect(first, 'the calf leaps').toBeGreaterThanOrEqual(0)
  expect(lastAct, 'the grown ones did their acts in sight').toBeGreaterThanOrEqual(0)
  expect(first, 'after the last of theirs').toBeGreaterThan(lastAct)
  // Once: one run of looks at it leaping, not two.
  expect(log.filter((l, i) => l.calf === 'leap' && log[i - 1]?.calf !== 'leap')).toHaveLength(1)
  expect(problems).toEqual([])
})

type Bird = { home: number; pool: boolean; kind: string; x: number; y: number; down: boolean; up?: boolean; room: number }
type Flats = {
  __crit: { shore: (t: number) => Bird[]; shoreHomes: () => { birds: number }[]; tideAt: (t: number) => number; pick: (wx: number, wy: number, ox: number, oy: number) => unknown }
  __api: { now: () => number; showEvent: (id: string) => number; spawnList: () => { kind: string; homes: string[] }[]; spawn: (kind: string, i: number | 'all') => boolean }
}

// L16: shorebirds feed on the flat the low water bares, beside the pools and the channels, apart from each other.
// They are scenery: no click finds them. They come with the low tide and are gone before the water is back.
test('shorebirds feed on the bared flat at low water, answer no click, and leave before the tide returns', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?homes=0&tide=40&arrive=0')
  await page.evaluate(() => (window as unknown as Flats).__api.showEvent('tide'))
  const look = () => page.evaluate(() => { const w = window as unknown as Flats, t = w.__api.now(); return { birds: w.__crit.shore(t), tide: w.__crit.tideAt(t) } })
  await expect.poll(async () => (await look()).birds.filter((b) => b.down).length, { timeout: 10_000 }).toBeGreaterThan(4)
  // Every one on the ground stands where the shared rule lets a bird that walks wet sand stand, and none on another.
  for (let k = 0; k < 8; k++) {
    const { birds } = await look()
    const down = birds.filter((b) => b.down)
    for (const b of down) expect(b.room, `${b.kind} at ${Math.round(b.x)}, ${Math.round(b.y)}`).toBeGreaterThanOrEqual(0)
    for (const [i, a] of down.entries()) for (const b of down.slice(i + 1)) if (a.home === b.home) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1.5)
    await page.waitForTimeout(500)
  }
  // No click finds one.
  const { birds } = await look()
  const hit = await page.evaluate((b) => { const w = window as unknown as Flats & { __info: { o: { x: number; y: number } } }; return b.map((p) => w.__crit.pick(p.x, p.y - 1, w.__info.o.x, w.__info.o.y)) }, birds.filter((b) => b.down))
  expect(hit.every((h) => h === null)).toBe(true)
  // The water comes back in: none is still on the sand once it is a third of the way in, and none while it is high.
  await expect.poll(async () => { const { birds, tide } = await look(); return tide < 0.6 && birds.every((b) => !b.down) }, { timeout: 60_000, intervals: [1000] }).toBe(true)
  for (let k = 0; k < 4; k++) { const { birds, tide } = await look(); if (tide < 0.8) expect(birds.filter((b) => b.down && b.room < 0)).toEqual([]); await page.waitForTimeout(500) }
  expect(problems).toEqual([])
})

test('the spawn menu puts shorebirds on every home and brings the low water', async ({ page }) => {
  const problems = await open(page, '/?tide=0&arrive=0')
  const kinds = await page.evaluate(() => (window as unknown as Flats).__api.spawnList().find((k) => k.kind === 'shore'))
  expect(kinds?.homes.length ?? 0).toBeGreaterThanOrEqual(2)
  expect(await page.evaluate(() => (window as unknown as Flats).__api.spawn('shore', 'all'))).toBe(true)
  expect((await page.evaluate(() => (window as unknown as Flats).__crit.shoreHomes())).every((h) => h.birds > 0)).toBe(true)
  await expect.poll(async () => page.evaluate(() => { const w = window as unknown as Flats; return w.__crit.shore(w.__api.now()).filter((b) => b.down).length }), { timeout: 20_000 }).toBeGreaterThan(4)
  expect(problems).toEqual([])
})

// Round 9, D3: the ferry sounds its horn as it passes the flats, and the sandpipers feeding there go up together and
// settle further along their channel.
test('the ferry sounds its horn and the sandpipers lift together and settle further along', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?homes=0&arrive=0')
  // The ferry sets out from the west end, and the view goes with it past the first run of channel edge.
  await page.evaluate(() => (window as unknown as Flats).__api.showEvent('ferry'))
  await page.waitForTimeout(8000)
  // The water goes out and the birds come down on every home, so they are on the sand as it passes.
  await page.evaluate(() => (window as unknown as Flats).__api.spawn('shore', 'all'))
  const look = () => page.evaluate(() => { const w = window as unknown as Flats & { __sfx: string[] }; return { birds: w.__crit.shore(w.__api.now()).filter((b) => b.kind === 'sand'), horn: w.__sfx.includes('horn') } })
  await expect.poll(async () => (await look()).birds.filter((b) => b.down).length, { timeout: 10_000 }).toBeGreaterThan(4)
  const before = (await look()).birds
  // Watch until it has sounded and a flock has been up and come down again.
  const most: Record<number, number> = {}
  let horn = false
  for (let k = 0; k < 150; k++) {
    const now = await look()
    horn ||= now.horn
    for (const b of now.birds) if (b.up) most[b.home] = Math.max(most[b.home] ?? 0, now.birds.filter((o) => o.home === b.home && o.up).length)
    if (Object.keys(most).length && now.birds.every((b) => !b.up)) break
    await page.waitForTimeout(200)
  }
  expect(horn, 'the horn sounded').toBe(true)
  const homes = Object.keys(most).map(Number)
  expect(homes.length, 'a flock went up').toBeGreaterThan(0)
  const after = (await look()).birds
  for (const h of homes) {
    const was = before.filter((b) => b.home === h), now = after.filter((b) => b.home === h)
    // Together: every one of them in the air at once.
    expect(most[h], `home ${h} together`).toBe(was.length)
    // Further along: the flock's middle has moved, and each is down on a spot of its own.
    const mid = (l: Bird[]): [number, number] => [l.reduce((a, b) => a + b.x, 0) / l.length, l.reduce((a, b) => a + b.y, 0) / l.length]
    const [x0, y0] = mid(was), [x1, y1] = mid(now)
    expect(Math.hypot(x1 - x0, y1 - y0), `home ${h} moved`).toBeGreaterThan(12)
    for (const b of now) expect(b.down && b.room >= 0, `${Math.round(b.x)}, ${Math.round(b.y)} down`).toBe(true)
  }
  expect(problems).toEqual([])
})

// L17: the marks of a call, by the mouth of a whistling marmot or a calling pika, for as long as the call lasts:
// the one drawing every scene uses (calls.js), drawn the way the animal faces, and gone when the call is over.
test('a whistle and a call show their marks by the mouth only while they last', async ({ page }) => {
  const problems = await open(page, '/')
  const drawn = await page.evaluate(async () => {
    type Mod = { callMarks: (scr: unknown, bm: unknown, x: number, y: number, flip: boolean, age: number, len: number) => void; CALL: Record<string, number> }
    const { callMarks, CALL } = (await import(`${location.origin}/calls.js`)) as Mod
    const { marmot, pika } = (await import(`${location.origin}/fauna.js`)) as { marmot: (pose: string) => { w: number }; pika: (f: number, pose: string) => { w: number } }
    // A screen of its own, 60 by 40, that counts what is drawn east and west of x = 30.
    const count = (bm: unknown, flip: boolean, age: number, len: number) => {
      const VW = 60, VH = 40, fb = new Uint8Array(VW * VH), scr = { VW, VH, fb, set(x: number, y: number, c: number) { if (x >= 0 && y >= 0 && x < VW && y < VH) fb[y * VW + x] = c } }
      callMarks(scr, bm, 30, 30, flip, age, len)
      let east = 0, west = 0; fb.forEach((c, i) => { if (c) { if (i % VW > 30) east++; else west++ } }); return [east, west]
    }
    const up = marmot('up'), call = pika(0, 'up')
    return { len: CALL, start: count(up, false, 0.05, CALL.whistle!), late: count(up, false, 0.3, CALL.whistle!), flipped: count(up, true, 0.3, CALL.whistle!), over: count(up, false, CALL.whistle! + 0.01, CALL.whistle!), before: count(up, false, -0.1, CALL.whistle!), pika: count(call, false, 0.05, CALL.eep!) }
  })
  expect(drawn.len.whistle).toBeLessThanOrEqual(0.5)
  expect(drawn.start[0]).toBeGreaterThan(0)
  expect(drawn.late[0]).toBeGreaterThan(drawn.start[0] ?? 0)
  expect(drawn.flipped[1]).toBe(drawn.late[0])
  expect(drawn.over).toEqual([0, 0])
  expect(drawn.before).toEqual([0, 0])
  expect(drawn.pika[0]).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

// Round 10, D7: while the map's weather is clear a mountain bluebird sits on the Spires' sign, which is Scope Creep
// Glacier's, the one that stands beside the Spires' trail. The page opens in clear weather with the game's clock stopped,
// so the bird is found as a visitor finds it and nothing moves meanwhile: the pointer over it shows its name, and
// straight down from it the next thing the map answers with is the sign, by the sign's own words. A click steps it
// through its five things and round to the first again, and none is a find. Then the clock runs: on its sally it leaves
// the sign and comes back to it, it flies off (it does not blink out) when the marine layer rolls in, and it is back on
// the same sign when the sky has cleared.
test('in clear weather a bluebird sits on the Spires\' sign, a click steps it on, and it is gone when the weather turns', async ({ page }) => {
  test.setTimeout(120_000)
  type Blue = { critter: string; gone: boolean; st: string; x: number; hop: number; ask: [string, number] | null }
  type Sky = { __atRest: () => Promise<boolean>; __crit: { items: Blue[] }; __api: { skyNow: () => string[]; trigger: (n: string) => boolean; showPlace: (k: string[]) => boolean; hitAt: (a: string) => number[] | null; pickAt: (x: number, y: number) => string | null; saw: () => Set<string>; setSpeed: (k: number) => void } }
  // rain=132: the marine layer has just gone.
  const problems = await open(page, '/?arrive=0&rain=132&homes=0&speed=0')
  await page.locator('#fork-x').click()
  const w = await page.evaluate(async () => {
    const { W } = (await import(new URL('./words.js', location.origin).href)) as { W: { NAMES: { map: Record<string, string> }; SIGNS: Record<string, string>; UI: { kiosk: { sightings: { who: Record<string, string> }[] } } } }
    return { bird: W.NAMES.map.bluebird, sign: W.SIGNS['scope-creep'], board: W.UI.kiosk.sightings.some((s) => 'bluebird' in s.who) }
  })
  expect(w.bird).toBeTruthy()
  expect(w.sign).toBeTruthy()
  expect(w.board, 'a line for it on the conditions board').toBe(true)
  const bird = () => page.evaluate(() => { const c = (window as unknown as Sky).__crit.items, i = c.findIndex((a) => a.critter === 'bluebird'), a = c[i]; return a ? { i, gone: a.gone, st: a.st, x: a.x, hop: a.hop, does: a.ask ? a.ask[0] : null } : null })
  const sky =() => page.evaluate(() => (window as unknown as Sky).__api.skyNow())
  const hit = async () => { const b = await bird(); return page.evaluate((i) => (window as unknown as Sky).__api.hitAt(`animal:${i}`), b?.i ?? -1) }
  const finds = () => page.evaluate(() => JSON.stringify(localStorage))
  const before = await finds()
  expect(await sky()).toEqual(['clear'])
  // It is on the sign from the first frame: it did not have to fly in.
  const home = await bird()
  expect(home).toMatchObject({ gone: false, st: 'sit', does: null })
  if (!home) throw new Error('no bluebird on the map')
  // The board's own line sends the view to it.
  expect(await page.evaluate(() => (window as unknown as Sky).__api.showPlace(['bluebird']))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Sky).__atRest()), { timeout: 15_000 }).toBe(true)
  await expect.poll(hit, { timeout: 10_000 }).not.toBeNull()
  const at = await hit()
  if (!at) throw new Error('no click finds the bluebird')
  // hitAt gives the first point that answers, its top left corner: the pointer goes to the middle of that row of it.
  const x = await page.evaluate(([px, py, i]) => { const a = (window as unknown as Sky).__api; let r = px!; while (r - px! < 200 && a.pickAt(r + 1, py!) === `animal:${i}`) r++; return Math.round((px! + r) / 2) }, [at[0], at[1], home.i]), y = at[1]! + 2
  await page.mouse.move(x, y)
  await expect(page.locator('#tip')).toHaveText(w.bird!)
  expect(await page.evaluate(() => (window as unknown as Sky).__api.saw().has('bluebird')), 'observed, for the board').toBe(true)
  // Straight down from the bird, the next thing that answers is the sign it stands on, with no gap between them.
  const under = await page.evaluate(([px, py, i]) => { const a = (window as unknown as Sky).__api; for (let d = 1; d < 80; d++) { const p = a.pickAt(px!, py! + d); if (p !== `animal:${i}`) return { d, p } } return null }, [x, y, home.i])
  expect(under?.p ?? '', 'what is under the bird').toMatch(/^sign:\d+$/)
  await page.mouse.move(x, y + (under?.d ?? 0) + 2)
  await expect(page.locator('#tip')).toHaveText(w.sign!)
  // Five things, in order, and round again. With the clock stopped it stays where it is, so every click lands.
  const order = ['sing', 'turn', 'hover', 'sally', 'ring', 'sing', 'turn', 'hover']
  for (const [n, name] of order.entries()) { await page.mouse.click(x, y); await expect.poll(async () => (await bird())?.does, { message: `click ${n + 1}` }).toBe(name) }
  expect(await finds(), 'no find').toBe(before)
  await expect(page.locator('#toast')).toBeHidden()
  // The clock runs, and it begins to hover. The next click, wherever it is by then, is its sally: out from the sign and
  // back onto it. A click that misses changes nothing, so it is tried again.
  await page.evaluate(() => (window as unknown as Sky).__api.setSpeed(1))
  for (let k = 0; k < 6 && (await bird())?.does !== 'sally'; k++) { const p = await hit(); if (p) await page.mouse.click(p[0]!, p[1]!); await page.waitForTimeout(150) }
  expect((await bird())?.does).toBe('sally')
  await expect.poll(async () => Math.abs(((await bird())?.x ?? home.x) - home.x), { timeout: 5_000, intervals: [100] }).toBeGreaterThan(15)
  await expect.poll(async () => { const b = await bird(); return !!b && b.x === home.x && b.hop === home.hop }, { timeout: 8_000, intervals: [100] }).toBe(true)
  // The marine layer rolls in: it flies off, east and up, and then it is gone and no click finds it.
  await page.evaluate(() => (window as unknown as Sky).__api.trigger('shower'))
  await expect.poll(async () => (await sky())[0], { timeout: 10_000, intervals: [100] }).not.toBe('clear')
  await expect.poll(async () => { const b = await bird(); return !!b && b.st === 'out' && b.x > home.x + 5 && b.hop > home.hop + 5 }, { timeout: 8_000, intervals: [100] }).toBe(true)
  await expect.poll(async () => (await bird())?.gone, { timeout: 10_000 }).toBe(true)
  expect(await hit()).toBeNull()
  expect((await page.evaluate(([px, py]) => (window as unknown as Sky).__api.pickAt(px!, py!), [x, y])) ?? '', 'where it sat').not.toMatch(/^animal:/)
  // The sky clears: it flies back in and sits where it sat.
  await page.evaluate(() => (window as unknown as Sky).__api.trigger('clear'))
  await expect.poll(sky, { timeout: 10_000 }).toEqual(['clear'])
  await expect.poll(async () => { const b = await bird(); return !!b && !b.gone && b.st === 'sit' && b.x === home.x && b.hop === home.hop }, { timeout: 15_000 }).toBe(true)
  expect(await finds(), 'no find').toBe(before)
  expect(problems).toEqual([])
})

// Round 10, G1 with D7: the bluebird's song comes from the side its sign stands on. The view is moved until the sign is
// a tenth of the way in from the view's right edge, and then from its left. Each time the bird is clicked round to its
// song with the game's clock stopped, the clock runs, and the warble says where it came from (window.__sfxAt, across
// from the view's middle, -1 to 1) and is quieter than one in the middle would be.
test('the bluebird\'s song is heard from the side its sign stands on', async ({ page }) => {
  test.setTimeout(90_000)
  type Blue = { critter: string; hx: number; hy: number; ask: [string, number] | null }
  type Song = { __sfx: string[]; __sfxLoud: number[]; __sfxAt: ([number, number] | null)[]; __crit: { items: Blue[] }; __api: { look: (x: number, y: number) => void; hitAt: (a: string) => number[] | null; pickAt: (x: number, y: number) => string | null; setSpeed: (k: number) => void } }
  type View = { VW: number; VH: number; o: { x: number; y: number } }
  const problems = await open(page, '/?arrive=0&rain=132&homes=0&speed=0')
  await page.locator('#fork-x').click()
  const view = async () => (await info(page)) as unknown as View
  await page.evaluate(() => (window as unknown as Song).__api.look(0, 0))
  await atRest(page)
  const rest = await view()
  const sign = await page.evaluate(() => { const c = (window as unknown as Song).__crit.items, i = c.findIndex((a) => a.critter === 'bluebird'), a = c[i]; return a ? { i, x: a.hx, y: a.hy } : null })
  if (!sign) throw new Error('no bluebird on the map')
  const does = () => page.evaluate((i) => { const a = (window as unknown as Song).__crit.items[i]; return a?.ask ? a.ask[0] : null }, sign.i)
  const warbles = () => page.evaluate(() => { const w = window as unknown as Song; return w.__sfx.map((n, i) => ({ n, k: w.__sfxLoud[i] ?? 1, at: w.__sfxAt[i] ?? null })).filter((s) => s.n === 'warble') })
  for (const across of [0.9, 0.1]) {
    await page.evaluate((k) => (window as unknown as Song).__api.setSpeed(k), 0)
    await page.evaluate(([x, y]) => (window as unknown as Song).__api.look(x ?? 0, y ?? 0), [sign.x - across * rest.VW - rest.o.x, sign.y - rest.VH / 2 - rest.o.y])
    await atRest(page)
    const now = await view(), side = 2 * (sign.x - now.o.x) / now.VW - 1
    expect(Math.abs(side - (2 * across - 1)), `the sign, ${across} of the way across`).toBeLessThan(0.02)
    // Its five things come round in order, so at most five clicks reach the song. A click goes to the middle of the
    // first row of the bird that answers.
    for (let n = 0; n < 5 && (n === 0 || (await does()) !== 'sing'); n++) {
      const was = await does()
      const at = await page.evaluate((i) => { const a = (window as unknown as Song).__api, p = a.hitAt(`animal:${i}`); if (!p) return null; let r = p[0]!; while (r - p[0]! < 200 && a.pickAt(r + 1, p[1]!) === `animal:${i}`) r++; return [Math.round((p[0]! + r) / 2), p[1]! + 2] }, sign.i)
      if (!at) throw new Error('no click finds the bluebird')
      await page.mouse.click(at[0]!, at[1]!)
      await expect.poll(does, { message: `click ${n + 1}, ${across}` }).not.toBe(was)
    }
    expect(await does(), `its song, ${across}`).toBe('sing')
    const before = (await warbles()).length
    await page.evaluate(() => (window as unknown as Song).__api.setSpeed(1))
    await expect.poll(async () => (await warbles()).length, { timeout: 8_000, intervals: [100] }).toBeGreaterThan(before)
    const last = (await warbles()).at(-1)
    expect(Math.abs((last?.at?.[0] ?? 9) - side), `across, ${across}`).toBeLessThan(0.02)
    expect(last?.k, `how loud, ${across}`).toBeCloseTo(1 / 1.4, 1)
  }
  expect(problems).toEqual([])
})
