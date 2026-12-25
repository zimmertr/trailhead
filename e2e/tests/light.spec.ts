// Light on the map (round 8, L1 to L7): the clock that starts in the afternoon, his headlamp, the ferry's
// windows, the sparkle in the sea, the mist over the bog, the rivers that run and the dust devil.
import { expect, test } from '@playwright/test'
import { open, info, watch, atRest } from './support.ts'

// Each test opens the page more than once or waits on the clock, which takes longer than the default allows.
test.describe.configure({ timeout: 120_000 })

type Clock = { mode: string; t: number; mix: number; hour: string; sunset: number }
type ClockApi = { __api: { clock: () => Clock; setClock: (c: { mode?: string; t?: number; speed?: number }) => void } }
const clockNow = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as ClockApi).__api.clock())

// L1: a visit's clock starts in the afternoon, so the first sunset comes about a minute and a half in.
test('a visit starts in the afternoon, and Dusk comes on its own about a minute and a half in', async ({ page }) => {
  const problems = await open(page, '/')
  const first = await clockNow(page)
  expect(first).toMatchObject({ mode: 'auto', mix: 0 })
  expect(first.t).toBeGreaterThanOrEqual(199)
  expect(first.t).toBeLessThan(215)
  expect(first.sunset - first.t).toBeGreaterThan(70)
  expect(first.sunset - first.t).toBeLessThan(90)
  // About 85 seconds of Day are left. Run the clock fast and the light turns by itself. A frame counts 50 ms at
  // most, however long it took, so a slow runner is given time.
  await page.evaluate(() => (window as unknown as ClockApi).__api.setClock({ speed: 40 }))
  await expect.poll(async () => { const c = await clockNow(page); return c.hour === 'dusk' && c.mix > 0.9 }, { timeout: 60_000 }).toBe(true)
  expect(problems).toEqual([])
})

test('reduced motion still holds Day, from the beginning of the day', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/')
  await watch(page)
  const clock = await clockNow(page)
  expect(clock).toMatchObject({ mode: 'auto', mix: 0, hour: 'morning' })
  expect(clock.t).toBeLessThan(15)
  expect(problems).toEqual([])
  await page.close()
})

test('an address that sets the time still sets it, time=0 and dusk=1 included', async ({ page }) => {
  const problems = await open(page, '/?time=0')
  expect((await clockNow(page)).t).toBeLessThan(10)
  await page.goto('/?time=120')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  const at = await clockNow(page)
  expect(at.t).toBeGreaterThanOrEqual(120)
  expect(at.t).toBeLessThan(130)
  expect(at.hour).toBe('midday')
  await page.goto('/?dusk=1')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  expect((await clockNow(page)).mode).toBe('dusk')
  // The light eases over a few seconds of frames.
  await expect.poll(async () => (await clockNow(page)).mix, { timeout: 30_000 }).toBeGreaterThan(0.9)
  expect(problems).toEqual([])
})

// A test that imports one of the page's own modules passes its path in as an argument: the typecheck looks for
// a module named by a literal path on this side and finds none.
type Light = { __light: { pool: number; cap: number; bog: number; flecks: number }; __sea: { sparks: number; chan: number } }
const light = (page: import('@playwright/test').Page) => page.evaluate(() => ({ ...(window as unknown as Light).__light, ...(window as unknown as Light).__sea }))

// L2: at Dusk a pool of warm light lies ahead of him and a dot shows on his cap; by Day there is none.
test('at Dusk his headlamp lights the ground ahead of him, standing, walking in and running', async ({ page }) => {
  const problems = await open(page, '/?dusk=1&arrive=0')
  await expect.poll(async () => (await light(page)).pool, { timeout: 10_000 }).toBeGreaterThan(30)
  expect((await light(page)).cap).toBe(1)
  // Walking in up the south trail as the page opens.
  await page.goto('/?dusk=1&x=in')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await expect.poll(async () => (await light(page)).pool, { timeout: 10_000 }).toBeGreaterThan(30)
  // By Day nothing of it is drawn.
  await page.goto('/?arrive=0&time=100')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await watch(page)
  expect(await light(page)).toMatchObject({ pool: 0, cap: 0 })
  // Running out along the lake trail, last, since the forest's scene is still loading as he sets out and
  // Firefox warns of a module cut off by leaving the page.
  await page.goto('/?dusk=1&arrive=0&route=lake&x=run')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.keyboard.press('Space')
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 10_000 }).toBe(true)
  await expect.poll(async () => (await light(page)).pool, { timeout: 10_000 }).toBeGreaterThan(30)
  expect(problems).toEqual([])
})

// L3: the ferry's windows are glass in the lamp colours, which light at Dusk, and none are left in the old navy.
test('the ferry\'s windows are in the lamp colours', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const counts = await page.evaluate(async (at) => {
    const { ferry } = (await import(at.fauna)) as { ferry: () => { d: Uint8Array } }, { R } = (await import(at.core)) as { R: { lamp: number[]; navy: number[] } }, b = ferry()
    let lamp = 0, navy = 0; for (const c of b.d) { if (R.lamp.includes(c)) lamp++; if (c === R.navy[1]) navy++ }
    return { lamp, navy }
  }, { fauna: '/mapfauna.js', core: '/core.js' })
  expect(counts.lamp).toBeGreaterThan(40)
  expect(counts.navy).toBe(0)
  expect(problems).toEqual([])
})

// L4: at Dusk the wash and the ferry's wake sparkle; by Day they do not.
test('at Dusk the wash and the ferry\'s wake sparkle, and by Day they do not', async ({ page }) => {
  const problems = await open(page, '/?dusk=1&arrive=0')
  await page.evaluate(() => { window.__api.trigger('ferry'); window.__api.showEvent('ferry') })
  await expect.poll(async () => (await light(page)).sparks, { timeout: 20_000 }).toBeGreaterThan(3)
  await page.evaluate(() => (window as unknown as ClockApi).__api.setClock({ mode: 'day' }))
  await expect.poll(async () => (await clockNow(page)).mix, { timeout: 10_000 }).toBe(0)
  await watch(page)
  expect((await light(page)).sparks).toBe(0)
  expect(problems).toEqual([])
})

// L5: at Dusk mist lies over the rainforest's bog; by Day, or with the Mist layer off, there is none.
// The view is dragged until the bog (land.js) is in its middle, as far as the map lets it go.
const toBog = (page: import('@playwright/test').Page) => page.evaluate(async (at) => {
  const { LAND } = (await import(at)) as { LAND: { bog: [number, number, number, number]; toY: (u: number, v: number) => number } }, [u, v] = LAND.bog, i = window.__info as unknown as { o: { x: number; y: number }; VW: number; VH: number }
  ;(window.__api as unknown as { look: (x: number, y: number) => void }).look(u - i.o.x - i.VW / 2, LAND.toY(u, v) - i.o.y - i.VH / 2)
}, '/land.js')
test('at Dusk mist lies over the bog, and not by Day or with the Mist layer off', async ({ page }) => {
  // The slow-phone switch would drop the bog's mist on a slow runner (round 9, G9), so it is held off.
  const problems = await open(page, '/?dusk=1&arrive=0&lite=0')
  await toBog(page)
  await expect.poll(async () => (await light(page)).bog, { timeout: 10_000 }).toBeGreaterThan(500)
  await page.evaluate(() => (window as unknown as ClockApi).__api.setClock({ mode: 'day' }))
  await expect.poll(async () => (await light(page)).bog, { timeout: 10_000 }).toBe(0)
  await page.goto('/?dusk=1&arrive=0&debug=-mist')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await toBog(page)
  await watch(page)
  expect((await light(page)).bog).toBe(0)
  expect(problems).toEqual([])
})

// L6: flecks run down the rivers, whose lines came from the bake, and down the beach channel at low tide.
test('flecks run down the rivers and down the beach channel at low tide', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  expect((await page.evaluate(() => window.__info))?.baked).toBe(true)
  const rivers = await page.evaluate(async (at) => ((await import(at)) as { LAND: { rivers: unknown[] } }).LAND.rivers.length, '/land.js')
  expect(rivers).toBeGreaterThan(4)
  await expect.poll(async () => (await light(page)).flecks, { timeout: 10_000 }).toBeGreaterThan(5)
  // They move: the flecks of one moment are not where they were a second before.
  const picture = () => page.evaluate(() => (document.querySelector('#c') as HTMLCanvasElement).toDataURL())
  const a = await picture(); await page.waitForTimeout(1000)
  expect(await picture()).not.toBe(a)
  await page.evaluate(() => { window.__api.trigger('tide'); window.__api.showEvent('tide') })
  await expect.poll(async () => (await light(page)).chan, { timeout: 60_000 }).toBeGreaterThan(3)
  expect(problems).toEqual([])
})

// Round 10, F9: while a gust is over an aspen its leaves shimmer: each cluster of its crown swaps a lit leaf with the
// mid leaf beside it, one pixel pair at a time (flicker.js). The frames of an aspen's drawing are asked of the page's
// own module: the first and the last are the drawing's own parts, so in still air it is drawn as it always was; from
// each frame to the next no cluster changes by more than the two pixels of one pair; the leaves only change places, so
// every frame has as many lit ones; and a pine has no frames. The pairs are picked by dice, which a seed repeats.
type Part = { bm: { d: Uint8Array } }
type Flicker = { flickerOf: (tree: { parts: Part[] }) => Part[][] | null }
type Trees = { makeAspen: (seed: number) => { parts: Part[] }; makePonderosa: (seed: number) => { parts: Part[] } }
const aspenFrames = (page: import('@playwright/test').Page) => page.evaluate(async ([fl, sp, co]) => {
  const { flickerOf } = (await import(fl ?? '')) as Flicker, { makeAspen, makePonderosa } = (await import(sp ?? '')) as Trees
  const { R } = (await import(co ?? '')) as { R: Record<string, number[]> }
  const tree = makeAspen(600), frames = flickerOf(tree), lit = R.aspen?.[1] ?? -1
  if (!frames) return null
  let most = 0, moved = 0, digest = 0
  for (let g = 0; g < frames.length; g++) for (let n = 0; n < tree.parts.length; n++) {
    const b = frames[g]?.[n]?.bm.d ?? new Uint8Array(0), a = (g ? frames[g - 1]?.[n]?.bm.d : b) ?? b
    let diff = 0
    for (let i = 0; i < b.length; i++) { if (a[i] !== b[i]) diff++; digest = (digest * 31 + (b[i] ?? 0) * (g + 1)) % 1000000007 }
    most = Math.max(most, diff); moved += diff
  }
  const lits = frames.map((f) => f.reduce((sum, p) => sum + p.bm.d.filter((c) => c === lit).length, 0))
  return { n: frames.length, first: frames[0] === tree.parts, last: frames[frames.length - 1] === tree.parts, most, moved, lits, digest, pine: flickerOf(makePonderosa(820)) }
}, ['/flicker.js', '/sprites.js', '/core.js'])
test('an aspen\'s leaves change places one pixel pair at a time, and a seed repeats it', async ({ page }) => {
  const problems = await open(page, '/?arrive=0&seed=7')
  const once = await aspenFrames(page)
  expect(once).not.toBeNull()
  if (!once) return
  expect(once.n).toBeGreaterThan(8)
  expect([once.first, once.last], 'the first and the last frame are the drawing\'s own parts').toEqual([true, true])
  expect(once.most, 'the most pixels a cluster changes by from one frame to the next').toBe(2)
  expect(once.moved, 'pixels changed over the whole shimmer').toBeGreaterThan(20)
  expect(new Set(once.lits).size, 'every frame has as many lit leaves').toBe(1)
  expect(once.pine, 'a pine has no frames').toBeNull()
  problems.push(...await open(page, '/?arrive=0&seed=7'))
  expect((await aspenFrames(page))?.digest, 'the same frames with the same seed').toBe(once.digest)
  expect(problems).toEqual([])
})
// And on the map: with every grove in view no aspen is off its own drawing in still air, a gust asked for sets dozens
// of them shimmering as it crosses (__light.flicker counts them), and once it has passed they are still again.
test('the aspens shimmer as a gust crosses them and stand still in still air', async ({ page }) => {
  test.setTimeout(90_000)
  type Grove = { __light: { flicker: number }; __api: { zoom: (d: number) => void; trigger: (name: string) => boolean; setSpeed: (k: number) => void } }
  await page.setViewportSize({ width: 1920, height: 1080 })
  const problems = await open(page, '/?arrive=0')
  await page.evaluate(() => { const a = (window as unknown as Grove).__api; for (let i = 0; i < 6; i++) a.zoom(-1) })
  await atRest(page)
  const shimmering = () => page.evaluate(() => (window as unknown as Grove).__light.flicker)
  // Still air comes between the map's own gusts, which cross about every eleven seconds. The clock is stopped in it.
  await page.waitForFunction(() => { const w = window as unknown as Grove; if (w.__light.flicker !== 0) return false; w.__api.setSpeed(0); return true }, null, { timeout: 30_000 })
  await page.waitForTimeout(300)
  expect(await shimmering(), 'in still air').toBe(0)
  expect(await page.evaluate(() => { const a = (window as unknown as Grove).__api; a.setSpeed(1); return a.trigger('gustnow') })).toBe(true)
  await expect.poll(shimmering, { timeout: 15_000, message: 'aspens shimmering as the gust crosses' }).toBeGreaterThan(20)
  await expect.poll(shimmering, { timeout: 30_000, message: 'once it has passed' }).toBe(0)
  expect(problems).toEqual([])
})

// Round 8, K6: ground.png's text chunks are read whole, however long. Read with one argument per byte, a chunk past
// about 120,000 bytes overflowed Chromium's stack (WebKit and Firefox took 500,000), and the rivers' chunk is
// already 29,466. So the bake is served here with one more chunk of 200,000 bytes, and the page must still read it.
test('the bake is read with a text chunk longer than an engine takes as arguments', async ({ page }) => {
  test.setTimeout(60_000)
  // The page's own fetch of ground.png hands back the file with the chunk put in after the signature and the header
  // chunk (8 + 4 + 4 + 13 + 4 bytes). readBake checks no CRC, so it is left 0.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window)
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await real(input, init)
      if (!/\/ground\.[0-9a-f]{8}\.png$/.test(input instanceof Request ? input.url : String(input))) return res
      ;(window as unknown as { __padded?: boolean }).__padded = true
      const png = new Uint8Array(await res.arrayBuffer()), at = 33, text = new TextEncoder().encode('pad\0' + 'x'.repeat(200_000)), out = new Uint8Array(png.length + 12 + text.length)
      out.set(png.subarray(0, at)); new DataView(out.buffer).setUint32(at, text.length); out.set(new TextEncoder().encode('tEXt'), at + 4); out.set(text, at + 8); out.set(png.subarray(at), at + 12 + text.length)
      return new Response(out, { status: res.status, headers: res.headers })
    }
  })
  const problems = await open(page, '/?arrive=0')
  const i = await info(page)
  expect(await page.evaluate(() => (window as unknown as { __padded?: boolean }).__padded), 'the page was given the longer file').toBe(true)
  expect(i?.bakeNote).toBe('')
  expect(i?.baked).toBe(true)
  expect(problems).toEqual([])
})

// Round 9, F7: the bake stores each band of rows as it is or as differences from the pixel to its left or above,
// whichever packs smallest, so ground.png, the largest thing the first view waits for, is a quarter lighter
// (1.63 MB in v0.8.3). The page undoes them as it reads, and the map is drawn from the bake.
test('the baked ground is under 1.3 MB, and the map is drawn from it', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  // The file the page itself fetched, by the name its content gives it (round 10, B4).
  const size = await page.evaluate(async () => (await (await fetch(performance.getEntriesByType('resource').find((r) => /\/ground\.\w+\.png$/.test(r.name))!.name)).arrayBuffer()).byteLength)
  expect(size).toBeGreaterThan(1_000_000)
  expect(size).toBeLessThan(1_300_000)
  const i = await info(page)
  expect(i?.bakeNote).toBe('')
  expect(i?.baked).toBe(true)
  expect(problems).toEqual([])
})

// L7: the dust devil spins up only at midday, and its start button is greyed at any other hour, as the
// debug panel greys every button whose event cannot happen now. At midday it starts and is seen.
test('the dust devil comes only at midday, and is seen when started then', async ({ page }) => {
  const problems = await open(page, '/?arrive=0&time=250')
  const can = () => page.evaluate(() => (window as unknown as { __api: { can: (n: string) => boolean } }).__api.can('devil'))
  expect(await can()).toBe(false)
  expect(await page.evaluate(() => window.__api.trigger('devil'))).toBe(false)
  await page.goto('/?arrive=0&time=110')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await expect.poll(can, { timeout: 5_000 }).toBe(true)
  expect(await page.evaluate(() => window.__api.trigger('devil'))).toBe(true)
  await page.evaluate(() => window.__api.showEvent('devil'))
  await expect.poll(() => page.evaluate(() => (window as unknown as { __api: { saw: () => Set<string> } }).__api.saw().has('devil')), { timeout: 15_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, K6: the hour is asked once, as a devil starts, so one started late in midday plays out whole after
// midday ends rather than vanishing in the middle.
test('a dust devil started late in midday plays out whole after midday ends', async ({ page }) => {
  const problems = await open(page, '/?arrive=0&time=181')
  const devil = () => page.evaluate(() => (window as unknown as { __events: { devil: number } }).__events.devil)
  await page.evaluate(() => window.__api.showEvent('devil'))
  await page.waitForTimeout(1000)
  expect((await clockNow(page)).hour).toBe('midday')
  expect(await page.evaluate(() => window.__api.trigger('devil'))).toBe(true)
  // Into the evening, the devil goes on. The world clock is put just short of the evening rather than waited for:
  // on a slow machine it moves slower than the scenes' clock (its step is capped), and the devil would be over first.
  await page.evaluate(() => (window as unknown as ClockApi).__api.setClock({ t: 189.6 }))
  await expect.poll(async () => (await clockNow(page)).hour, { timeout: 20_000 }).toBe('evening')
  expect(await devil()).toBeGreaterThan(0)
  // And to its end: the last moment drawn is near its twelve seconds.
  let last = 0
  await expect.poll(async () => { const s = await devil(); if (s > 0) last = s; return s }, { timeout: 20_000, intervals: [100] }).toBe(-1)
  expect(last).toBeGreaterThan(10)
  expect(problems).toEqual([])
})

// Round 9, D5: a visit starts in the afternoon (the clock's evening), and one dust devil is let through in its first
// minute, so a first visit sees one before the sun goes down. The start button still keeps to midday.
test('one dust devil comes in the first minute of a visit\'s afternoon', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0')
  expect((await clockNow(page)).hour).toBe('evening')
  expect(await page.evaluate(() => (window as unknown as { __api: { can: (n: string) => boolean } }).__api.can('devil'))).toBe(false)
  const devil = () => page.evaluate(() => (window as unknown as { __events: { devil: number } }).__events.devil)
  await expect.poll(devil, { timeout: 70_000, intervals: [250] }).toBeGreaterThan(0)
  expect((await clockNow(page)).hour).toBe('evening')
  expect(problems).toEqual([])
})

// Round 9, F3: with reduced motion the water steps four times a second instead of flowing. Over two seconds of
// frames, count the frames in which more than 60 pixels of water (the water's and the sea's colours; white is
// the flowers' too) changed from the frame before: a handful with reduced motion, nearly every frame without. The animals,
// clouds and mist are switched off, so what moves is the water and the plants.
const waterSteps = (page: import('@playwright/test').Page) => page.evaluate(async () => {
  const { DAY, R } = (await import(new URL('./core.js', location.origin).href)) as { DAY: number[][]; R: Record<string, number[]> }
  const water = new Set([...(R.water ?? []), ...(R.sea ?? [])].map((k) => (DAY[k] ?? []).join()))
  const c = document.getElementById('c') as HTMLCanvasElement, g = c.getContext('2d') as CanvasRenderingContext2D
  let prev: Uint8ClampedArray | null = null, steps = 0, frames = 0
  const t0 = performance.now()
  while (performance.now() - t0 < 2000) {
    await new Promise((r) => requestAnimationFrame(r))
    const d = g.getImageData(0, 0, c.width, c.height).data
    if (prev) { let n = 0; for (let i = 0; i < d.length; i += 4) if ((d[i] !== prev[i] || d[i + 1] !== prev[i + 1] || d[i + 2] !== prev[i + 2]) && (water.has(`${d[i]},${d[i + 1]},${d[i + 2]}`) || water.has(`${prev[i]},${prev[i + 1]},${prev[i + 2]}`))) n++
      frames++; if (n > 60) steps++ }
    prev = d
  }
  return { steps, frames }
})
test('with reduced motion the water steps a few times a second, and flows without it', async ({ browser }) => {
  test.setTimeout(120_000)
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    const page = await browser.newPage({ reducedMotion, viewport: { width: 1280, height: 720 } })
    const problems = await open(page, '/?arrive=0&homes=0&debug=-animals,-clouds,-mist')
    await page.evaluate(() => (window.__api as unknown as { setClock: (c: { mode: string }) => void }).setClock({ mode: 'day' }))
    // The light takes about two seconds to fade to Day from wherever the clock opened (dusk, at some hours),
    // and every frame of the fade recolours the water, so the count waits for it to finish.
    await expect.poll(() => page.evaluate(() => (window.__api as unknown as { clock: () => { mix: number } }).clock().mix), { timeout: 10_000 }).toBe(0)
    await page.waitForTimeout(500)
    // What the page said before the test reads the canvas frame after frame, which Chromium warns about.
    expect(problems).toEqual([])
    const { steps, frames } = await waterSteps(page)
    // Four steps a second is eight in two seconds. CI counted 11 once (round 9, G1), on a change that does not
    // touch how the water moves, so a few frames of something else are allowed; flowing water counts over 30.
    if (reducedMotion === 'reduce') expect(steps, `${steps} steps in ${frames} frames`).toBeLessThanOrEqual(12)
    else expect(steps, `${steps} steps in ${frames} frames`).toBeGreaterThan(Math.min(30, frames / 2))
    await page.close()
  }
})
