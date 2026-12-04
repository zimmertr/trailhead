// Round 8, K6: the second review's findings on the map's side, each held by a test.
import { type Page, expect, test } from '@playwright/test'
import { info, open } from './support.ts'

type View = { S: number; VW: number; VH: number }
type Lit = { key: string; lit: number; drawn: boolean; lifted: number[]; signs: [number, number][] }
type MapPage = { __lit: () => Lit; __api: { pickAt: (x: number, y: number) => string | null; look: (x: number, y: number) => void } }
const lit = (page: Page) => page.evaluate(() => (window as unknown as MapPage).__lit())
const pickAt = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => (window as unknown as MapPage).__api.pickAt(a ?? 0, b ?? 0), [x, y])
const view = async (page: Page) => (await info(page)) as unknown as View
// How many CSS pixels one of the view's pixels takes now.
const cssPer = async (page: Page) => (await view(page)).S / (await page.evaluate(() => window.devicePixelRatio || 1))

// The opening view with the junction sign put away, so the map is open under the mouse.
async function openMap(page: Page) {
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.waitForTimeout(1500)
  return problems
}
// A sign well inside the view, in CSS pixels, and its number.
async function signOnScreen(page: Page): Promise<[number, number, number]> {
  const v = await view(page), k = await cssPer(page), signs = (await lit(page)).signs
  const i = signs.findIndex(([x, y]) => x > 60 && x < v.VW - 60 && y > 60 && y < v.VH - 80)
  expect(i).toBeGreaterThanOrEqual(0)
  const [x, y] = signs[i] as [number, number]
  return [x * k, y * k, i]
}

// The outline asks every frame what is under the mouse (L18). A zoom changes the size of the view's pixels under a
// mouse that has not moved, so the point it asks about is worked out again for every frame from where the mouse is.
test('the outline stays on a sign through a wheel zoom with the mouse still', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).lit).toBeGreaterThan(0.9)
  expect((await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  // The wheel zooms in about the mouse, so the sign stays under it; the mouse itself does not move again.
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  expect((await view(page)).S).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe('sign:' + i)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(after.drawn).toBe(true)
  expect(problems).toEqual([])
})

test('the outline follows what is under the mouse through a zoom by the + key', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  // A sign brought to the middle of the view, where the key zooms about, so it is still under the mouse after.
  const v = await view(page), sign = (await lit(page)).signs.find(([sx, sy]) => sx > 60 && sx < v.VW - 60 && sy > 60 && sy < v.VH - 80) as [number, number]
  await page.evaluate(([dx, dy]) => (window as unknown as MapPage).__api.look(dx ?? 0, dy ?? 0), [sign[0] - v.VW / 2, sign[1] - v.VH / 2])
  await page.waitForTimeout(1500)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  await page.keyboard.press('Equal')
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  // Where the point kept from before the zoom would now fall is somewhere else, so the test can tell the two apart.
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe('sign:' + i)
  const under = await pickAt(page, x, y)
  expect(under).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe(under)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(problems).toEqual([])
})

// The destination under the mouse rises (D12a). It asks the same point, so it stays up through a zoom.
test('the destination under a still mouse stays lifted through a zoom', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openMap(page)
  const v = await view(page), k = await cssPer(page)
  // A spot on a destination whose point, were it kept from before the zoom (in view pixels, which grow by half
  // from a size of 2 to 3), would fall off that destination after it.
  let at: [number, number] | null = null, act: string | null = null
  for (let gy = 0.25; gy < 0.7 && !at; gy += 0.05) for (let gx = 0.1; gx < 0.72 && !at; gx += 0.04) {
    const x = Math.round(v.VW * gx * k), y = Math.round(v.VH * gy * k), here = await pickAt(page, x, y)
    if (!here || !here.startsWith('dest:')) continue
    const there = await pickAt(page, Math.round(x * 4 / 3), Math.round(y * 4 / 3))
    if (there !== here) { at = [x, y]; act = here }
  }
  expect(at).not.toBeNull()
  const [x, y] = at as [number, number]
  await page.mouse.move(x, y)
  await expect.poll(async () => Math.max(...(await lit(page)).lifted)).toBeGreaterThan(0.9)
  const up = (await lit(page)).lifted.findIndex((l) => l > 0.9)
  const S0 = v.S
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe(act)
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe(act)
  const after = (await lit(page)).lifted
  expect(after[up]).toBeGreaterThan(0.9)
  expect(after.filter((l, n) => n !== up).every((l) => l < 0.1)).toBe(true)
  expect(problems).toEqual([])
})

// A timed event asks whether it may happen (the hour, the light) once, when it is first met, and plays out whole
// or not at all (L7). The shared clock of every event table, makeClock in events.js, keeps the answer.
test('a timed event that could not happen when it started stays away, and one that could plays out whole', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  const got = await page.evaluate(async (path) => {
    type Clock = { now: (k: string, t: number) => [number, number] | null }
    const { makeClock } = (await import(path)) as { makeClock: (EV: Record<string, { slot: number; first: number; dur: number; ok: () => boolean }>) => Clock }
    const run = (ok: (i: number) => boolean) => { let i = 0; const c = makeClock({ x: { slot: 10, first: 5, dur: 4, ok: () => ok(i) } }), out: number[] = []; for (; i < 400; i++) { const e = c.now('x', i / 10); out.push(e ? e[0] : 0) } return out }
    // Where the first two happenings fall when nothing stands in their way.
    const all = run(() => true), first = all.find((n) => n > 0) ?? 0, second = all.find((n) => n > first) ?? 0
    const of = (n: number) => all.flatMap((m, i) => (m === n ? [i] : []))
    const A = of(first), B = of(second), midA = A[A.length >> 1] ?? 0, midB = B[B.length >> 1] ?? 0
    // The first may not happen as it starts, and may by its middle; the second may as it starts, and not after its middle.
    const some = run((i) => (A.includes(i) ? i >= midA : B.includes(i) ? i < midB : true))
    return { a: A.map((i) => some[i]), b: B.map((i) => some[i]), lengths: [A.length, B.length] }
  }, `${new URL('/events.js', page.url()).href}`)
  expect(got.lengths[0]).toBeGreaterThan(30)
  expect(got.lengths[1]).toBeGreaterThan(30)
  expect(got.a.every((n) => n === 0)).toBe(true)
  expect(got.b.every((n) => (n ?? 0) > 0)).toBe(true)
  expect(problems).toEqual([])
})

type Devil = { __events: { devil: number }; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; clock: () => { t: number; hour: string }; setClock: (c: { t: number }) => void } }
test('a dust devil started late in midday plays out whole after midday ends', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0&time=181')
  await page.evaluate(() => (window as unknown as Devil).__api.showEvent('devil'))
  await page.waitForTimeout(1000)
  expect(await page.evaluate(() => (window as unknown as Devil).__api.clock().hour)).toBe('midday')
  expect(await page.evaluate(() => (window as unknown as Devil).__api.trigger('devil'))).toBe(true)
  // Into the evening, the devil goes on. The world clock is put just short of the evening rather than waited for:
  // on a slow machine it moves slower than the scenes' clock (its step is capped), and the devil would be over first.
  await page.evaluate(() => (window as unknown as Devil).__api.setClock({ t: 189.6 }))
  await expect.poll(() => page.evaluate(() => (window as unknown as Devil).__api.clock().hour), { timeout: 20_000 }).toBe('evening')
  expect(await page.evaluate(() => (window as unknown as Devil).__events.devil)).toBeGreaterThan(0)
  // And to its end: the last moment drawn is near its twelve seconds.
  let last = 0
  await expect.poll(async () => { const s = await page.evaluate(() => (window as unknown as Devil).__events.devil); if (s > 0) last = s; return s }, { timeout: 20_000, intervals: [100] }).toBe(-1)
  expect(last).toBeGreaterThan(10)
  expect(problems).toEqual([])
})

type Chick = { x: number; y: number; dir: number; wet: boolean }
type Lake = { __life: { lake: { x0: number; x1: number; y0: number; y1: number }; ducks: () => { st: string; x: number; y: number }[]; brood: () => Chick[]; click: (t: number) => string }; __api: { showEvent: (id: string) => number; now: () => number }; __info: { o: { x: number; y: number }; VW: number; VH: number } }
type Sample = { o: { x: number; y: number }; VW: number; VH: number; brood: Chick[] }
// Every frame for ms milliseconds: where the view is and where the ducklings are.
const frames = (page: Page, ms: number) => page.evaluate((ms) => new Promise<Sample[]>((done) => {
  const w = window as unknown as Lake, out: Sample[] = [], end = performance.now() + ms
  const step = () => { const i = w.__info; out.push({ o: { ...i.o }, VW: i.VW, VH: i.VH, brood: w.__life.brood() }); if (performance.now() < end) requestAnimationFrame(step); else done(out) }
  requestAnimationFrame(step)
}), ms)
const apart = (brood: Chick[]) => brood.every((a, i) => brood.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 7 || Math.abs(a.y - b.y) >= 3))
// The view comes back to the lake: from the first frame a duckling is on screen it moves no more than it can paddle
// in a frame, and the brood is spread out, not piled on one spot.
function cameBack(samples: Sample[]) {
  const on = (s: Sample, c: Chick) => c.x - s.o.x > -8 && c.x - s.o.x < s.VW + 8 && c.y - s.o.y > -6 && c.y - s.o.y < s.VH + 4
  const first = samples.findIndex((s) => s.brood.some((c) => on(s, c)))
  let jump = 0
  for (let i = Math.max(1, first); i < samples.length; i++) for (let k = 0; k < 4; k++) {
    const a = samples[i - 1]?.brood[k], b = samples[i]?.brood[k], s = samples[i - 1], s2 = samples[i]
    if (a && b && s && s2 && (on(s, a) || on(s2, b))) jump = Math.max(jump, Math.hypot(b.x - a.x, b.y - a.y))
  }
  return { first, jump, spread: first >= 0 && apart(samples[first]?.brood ?? []) }
}

// The ducklings are not stepped while the lake is far out of the view (round 8, K6). As it comes back they are where
// they would have been: bunched while she is up, in their places behind her once she is down, never in a heap and
// never jumping on screen.
test('the ducklings are right when the view comes back to the lake', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?arrive=0')
  const showEvent = (id: string) => page.evaluate((id) => (window as unknown as Lake).__api.showEvent(id), id)
  const look = () => page.evaluate(() => { const l = window as unknown as Lake; return { brood: l.__life.brood(), hen: l.__life.ducks()[1], lake: l.__life.lake, o: l.__info.o, VW: l.__info.VW, VH: l.__info.VH } })
  const farOff = (v: Awaited<ReturnType<typeof look>>) => v.lake.x1 < v.o.x - 48 || v.lake.x0 > v.o.x + v.VW + 48 || v.lake.y1 < v.o.y - 48 || v.lake.y0 > v.o.y + v.VH + 48
  await showEvent('ducks')
  await page.waitForTimeout(3000)
  // Away to the dry side, where the lake is well out of the view; she goes up while nobody is looking.
  await showEvent('devil')
  await expect.poll(async () => farOff(await look()), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const l = window as unknown as Lake; return l.__life.click(l.__api.now()) })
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

// ground.png's text chunks are read whole, however long (round 8, K6). Read with one argument per byte, a chunk
// past about 120,000 bytes overflowed Chromium's stack (WebKit and Firefox took 500,000), and the rivers' chunk is
// already 29,466. So the bake is served here with one more chunk of 200,000 bytes, and the page must still read it.
test('the bake is read with a text chunk longer than an engine takes as arguments', async ({ page }) => {
  test.setTimeout(60_000)
  // The page's own fetch of ground.png hands back the file with the chunk put in after the signature and the header
  // chunk (8 + 4 + 4 + 13 + 4 bytes). readBake checks no CRC, so it is left 0.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window)
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await real(input, init)
      if (!(input instanceof Request ? input.url : String(input)).endsWith('/ground.png')) return res
      const png = new Uint8Array(await res.arrayBuffer()), at = 33, text = new TextEncoder().encode('pad\0' + 'x'.repeat(200_000)), out = new Uint8Array(png.length + 12 + text.length)
      out.set(png.subarray(0, at)); new DataView(out.buffer).setUint32(at, text.length); out.set(new TextEncoder().encode('tEXt'), at + 4); out.set(text, at + 8); out.set(png.subarray(at), at + 12 + text.length)
      return new Response(out, { status: res.status, headers: res.headers })
    }
  })
  const problems = await open(page, '/?arrive=0')
  const i = await info(page)
  expect(i?.bakeNote).toBe('')
  expect(i?.baked).toBe(true)
  expect(problems).toEqual([])
})

// The panels' rectangles, where the game asks whether a thing is clear of them (H10), are in the view's pixels, so
// they are worked out again when the pixel size changes. The canvas is kept as large as the widest view so far, so
// after a zoom out and back in it reaches past the window, and its size says nothing of the view's pixels.
test('the panels cover the same part of the view after a zoom out and back in', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.keyboard.press('Minus')
  await page.waitForTimeout(1500)
  await page.keyboard.press('Equal')
  await page.waitForTimeout(2000)
  const got = await page.evaluate(async (path) => {
    const { COVER } = (await import(path)) as { COVER: number[][] }
    const b = (document.getElementById('bar') as HTMLElement).getBoundingClientRect(), c = (document.getElementById('c') as HTMLElement).getBoundingClientRect()
    const k = (window.devicePixelRatio || 1) / ((window as unknown as { __info: { S: number } }).__info.S)
    return { canvas: c.width, window: innerWidth, want: [b.left * k, b.top * k, b.right * k, b.bottom * k], cover: COVER.map((r) => [...r]) }
  }, `${new URL('/core.js', page.url()).href}`)
  expect(got.canvas).toBeGreaterThan(got.window)
  const near = (r: number[]) => r.every((v, i) => Math.abs(v - (got.want[i] ?? 0)) <= 1)
  expect(got.cover.some(near)).toBe(true)
  expect(problems).toEqual([])
})
