// How the page opens (round 10, B9). The map used to be made in one piece of work, over five seconds of it on a slow
// phone, and until it ended the page drew nothing and answered nothing. It is made a step at a time now, with a stop
// for the browser between the steps (rest in core.js), and the places the land's rules find come from the bake.
import { type Page, expect, test } from '@playwright/test'
import { heed, info, open, origin, plainName, watch } from './support.ts'

// What the page notes about its own start: every task of 50 ms or more as the browser reports it (when it began and
// how long it ran), how long each tap waited for its answer, and when the page said it was ready.
type Start = { tasks: [number, number][]; waits: number[]; readyAt: number }
const startOf = (page: Page) => page.evaluate(() => (window as unknown as { __start: Start }).__start)

// The measures are shares of the page's own start, not milliseconds, so a busy machine moves both sides alike. In one
// piece, the making of the map was nine tenths of the start, and a tap sent as it began waited that long.
test('the page goes on answering while the map is made', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the processor is slowed, and a long task is read, through Chromium alone')
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    const s: Start = { tasks: [], waits: [], readyAt: 0 }
    ;(window as unknown as { __start: Start }).__start = s
    new PerformanceObserver((list) => { for (const e of list.getEntries()) s.tasks.push([e.startTime, e.duration]) }).observe({ type: 'longtask', buffered: true })
    // An event's time is when the browser was handed it, so the difference is how long it lay waiting for the page.
    addEventListener('pointerdown', (e) => s.waits.push(performance.now() - e.timeStamp), true)
    let ready: unknown
    Object.defineProperty(window, '__ready', { configurable: true, get: () => ready, set: (v) => { ready = v; if (v === true && !s.readyAt) s.readyAt = performance.now() } })
  })
  const problems = await heed(page)
  // A phone four times slower than this machine, as Lighthouse measures the site.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto(`${origin}/`, { waitUntil: 'commit' })
  let ready = false
  const done = page.waitForFunction(() => window.__ready === true, null, { timeout: 100_000 }).then(() => { ready = true })
  // A tap every tenth of a second until the page is ready, at the window's left edge, sent without waiting for the
  // page to take the one before: a page that is busy leaves them lying, and that wait is what is measured.
  const y = Math.round((page.viewportSize()?.height ?? 720) / 2), sent: Promise<unknown>[] = []
  while (!ready) {
    for (const type of ['mousePressed', 'mouseReleased'] as const) sent.push(cdp.send('Input.dispatchMouseEvent', { type, x: 4, y, button: 'left', clickCount: 1 }))
    await new Promise((next) => setTimeout(next, 100))
  }
  await done
  await Promise.all(sent)
  const s = await startOf(page)
  expect((await info(page))?.baked, 'the map came from the bake').toBe(true)
  expect(s.waits.length, 'taps answered').toBeGreaterThan(3)
  const longest = Math.max(0, ...s.tasks.filter(([began]) => began < s.readyAt).map(([, ran]) => ran))
  expect.soft(longest / s.readyAt, `the longest task, ${Math.round(longest)} ms of a start of ${Math.round(s.readyAt)} ms`).toBeLessThan(0.5)
  expect(Math.max(...s.waits) / s.readyAt, `the longest wait of a tap, ${Math.round(Math.max(...s.waits))} ms of a start of ${Math.round(s.readyAt)} ms`).toBeLessThan(0.5)
  expect(problems).toEqual([])
})

// The junction's sign drops in as the map comes up, in the frame that takes the "Drawing the world" line away, and
// that line stays the largest thing the start has painted. Now that the browser paints between the steps, a sign shown
// before the map is made drops in behind the line, where nobody sees it, and its words then count as the largest
// paint, at the end of the start and not at its beginning: Lighthouse allows that 3 s, and the map takes longer.
type Sign = { largest: string[]; drop: string }
test('the sign drops in as the map comes up, and the largest paint stays the line before it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the largest paint is read through Chromium alone')
  await page.addInitScript(() => {
    const s: Sign = { largest: [], drop: '' }
    ;(window as unknown as { __sign: Sign }).__sign = s
    new PerformanceObserver((list) => { for (const e of list.getEntries()) s.largest.push((e as PerformanceEntry & { id: string }).id) }).observe({ type: 'largest-contentful-paint', buffered: true })
    let ready: unknown
    Object.defineProperty(window, '__ready', { configurable: true, get: () => ready, set: (v) => { ready = v; if (v === true && !s.drop) s.drop = document.querySelector('#fork .placard')?.getAnimations().map((a) => a.playState).join() ?? 'no sign' } })
  })
  const problems = await open(page, '/')
  await page.locator('#fork .placard').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)))
  await watch(page)
  const s = await page.evaluate(() => (window as unknown as { __sign: Sign }).__sign)
  expect.soft(s.drop, 'the sign\'s drop as the page said it was ready').toBe('running')
  expect(s.largest.at(-1), 'the largest paint of the start').toBe('status')
  expect(problems).toEqual([])
})

// Loads the page again with the ground's file held back until the visitor has done something, then lets the map be made.
async function beforeTheMap(page: Page, act: () => Promise<void>) {
  let asked = () => {}, release = () => {}
  const wanted = new Promise<void>((go) => { asked = go }), held = new Promise<void>((go) => { release = go })
  await page.route((url) => plainName(url.pathname) === '/ground.png', async (route) => { asked(); await held; await route.continue() })
  await page.reload({ waitUntil: 'commit' })
  await wanted
  await act()
  expect(await page.evaluate(() => window.__ready), 'the map is not up yet').toBeUndefined()
  release()
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
}

test('Back before the map is up opens the address it goes to, with its title', async ({ page }) => {
  await open(page, '/')
  const title = await page.title()
  await page.keyboard.press('p')
  await expect(page).toHaveURL(/\/page$/)
  await beforeTheMap(page, () => page.evaluate(() => history.back()))
  await expect(page).toHaveURL(`${origin}/`)
  await expect(page).toHaveTitle(title)
  await expect(page.locator('#plain')).toBeHidden()
  await expect(page.locator('#fork')).toBeVisible()
})

// Nothing on the page listens until the map is up, so what comes before is kept and answered then (playEarly in core.js).
test('a key and a click made before the map is up are answered once it is', async ({ page }) => {
  await open(page, '/')
  const plank = (await page.locator('#signs [data-route="stack"]').boundingBox())!
  await beforeTheMap(page, async () => {
    await page.keyboard.press('t')
    await page.mouse.click(plank.x + plank.width / 2, plank.y + plank.height / 2)
  })
  await expect.poll(async () => (await info(page))?.route, 'the click on the sign\'s plank').toBe('stack')
  const mode = await page.evaluate(() => (window.__api as unknown as { clock: () => { mode: string } }).clock().mode)
  expect(mode, 'the T key moved the light on from AUTO').not.toBe('auto')
})

// The canvas takes the window's size as mount() begins, and the map is made after that. The processor is slowed so that
// the window changes in between.
test('a window made larger while the map is made is filled by it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the processor is slowed through Chromium alone')
  await page.setViewportSize({ width: 700, height: 600 })
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto(`${origin}/`, { waitUntil: 'commit' })
  await page.waitForFunction(() => (document.querySelector<HTMLCanvasElement>('#c')?.width ?? 300) !== 300, null, { timeout: 60_000 })
  await page.setViewportSize({ width: 1300, height: 800 })
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60_000 })
  const wide = await page.locator('#c').evaluate((e) => e.getBoundingClientRect().width)
  expect(wide, 'the canvas is as wide as the window').toBeGreaterThanOrEqual(1300)
})

// Without them in the bake the page finds them again as it opens, which is slow, not wrong: nothing else would say so.
test('the baked ground carries every sign\'s place and every animal\'s home', async ({ page, request }) => {
  const problems = await open(page, '/')
  const ground = (await page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname))).find((path) => plainName(path) === '/ground.png')
  expect(ground, 'the page asked for ground.png').toBeTruthy()
  const png = await (await request.get(origin + ground)).body()
  expect(png.includes(Buffer.from('tEXtplaces\0', 'latin1')), 'ground.png has its places').toBe(true)
  expect((await info(page))?.baked).toBe(true)
  expect(problems).toEqual([])
})
