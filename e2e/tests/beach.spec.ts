// The beach (round 10, I4) and his footprints on it (I5): Infinite Loop comes out of the fog onto the sand on the map, he
// stops there for the view with no card, Space or Start carries him on to sign 1, the tide never reaches him, and his
// prints lie only where he has run, on sand the tide has bared, until they fade or the water comes back.
import { type Page, expect, test } from '@playwright/test'
import { open, toTrail, unfonted } from './support.ts'

type Print = { x: number; y: number; c: number; t: number }
type Frame = { x: number; y: number; dry: number; ebb: number; prints: number; t: number; running: boolean }
type Beach = {
  __api: { sign: () => { n: number; left: { trail: string; km: number }; right: { trail: string; km: number } } | null; progress: () => number; running: () => boolean; start: () => void; stop: () => void; now: () => number; setSpeed: (k: number) => void; go: (dest: string) => Promise<string | null>; goto: (id: string) => boolean; scrub: (f: number, more?: boolean) => void; stops: () => { id: string; at: number }[]; facts: (scene: string, k: number, arg: { trail: string }) => { dur: number }; route: () => string }
  __info: { p: number; scene: string; trail: string | null; pose: string | null; fx: number; fy: number; o: { x: number; y: number } }
  __crit: { ebbAt: (t: number) => number; trigger: (name: string, t: number) => boolean }
  __tracks: Print[]
  __frames: Frame[]
}
const VIEW = 'view:beach'
const state = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Beach
  return { p: w.__api.progress(), running: w.__api.running(), scene: w.__info.scene, trail: w.__info.trail, sign: w.__api.sign()?.n ?? 0, card: !document.getElementById('card')!.hidden, prints: w.__tracks.length, pose: w.__info.pose }
})
const stopAt = (page: Page, id: string) => page.evaluate((s) => (window as unknown as Beach).__api.stops().find((x) => x.id === s)?.at ?? -1, id)
const atView = async (page: Page) => { const at = await stopAt(page, VIEW); await expect.poll(async () => { const now = await state(page); return { p: now.p, running: now.running, scene: now.scene } }, { timeout: 30_000 }).toEqual({ p: at, running: false, scene: 'world' }) }
const speed = (page: Page, k: number) => page.evaluate((n) => (window as unknown as Beach).__api.setSpeed(n), k)
// Sets him running over the last of the fog hollow, with the tide's clock (100 s round, lowest from 44 to 60) at this
// second. The tide's own start puts its clock at 8, and the game's clock at eight times its speed brings it to the rest.
async function ontoTheBeach(page: Page, tide: number) {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'loop', 0.8)
  await expect.poll(async () => (await state(page)).scene, { timeout: 15_000 }).toBe('forest')
  await page.waitForTimeout(600)
  const from = await page.evaluate(() => { const w = window as unknown as Beach, t = w.__api.now(); w.__crit.trigger('tide', t); return t })
  await speed(page, 8)
  await page.waitForFunction((t) => (window as unknown as Beach).__api.now() >= t, from + tide - 8, { timeout: 60_000 })
  await speed(page, 1)
  await page.evaluate(() => (window as unknown as Beach).__api.start())
  return problems
}
// Notes, in every frame from here on that shows the map: where he stands, how far above the high-water line that is (dry,
// below zero on the flats), how far out the water stands, and how many prints lie on the sand.
const watch = (page: Page) => page.evaluate(async (path) => {
  const { LAND } = (await import(path)) as { LAND: { coast: (u: number, v: number) => number; depth: Float32Array; toY: (u: number, v: number) => number } }
  const w = window as unknown as Beach, frames: Frame[] = (w.__frames = [])
  const frame = () => {
    const i = w.__info
    if (i.scene === 'world' && i.trail === 'loop') { const x = i.fx + i.o.x, y = i.fy + 14 + i.o.y; frames.push({ x, y, dry: -LAND.coast(x, LAND.depth[Math.round(y) * 1920 + Math.round(x)]!), ebb: w.__crit.ebbAt(w.__api.now()), prints: w.__tracks.length, t: w.__api.now(), running: w.__api.running() }) }
    requestAnimationFrame(frame)
  }
  frame()
}, '/land.js')
const frames = (page: Page) => page.evaluate(() => (window as unknown as Beach).__frames)

test('Infinite Loop comes out onto the beach, where he stops with no card, and Space carries him on to sign 1', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'loop', 0.8)
  await page.keyboard.press('Space')
  await atView(page)
  const now = await state(page)
  expect({ trail: now.trail, sign: now.sign, card: now.card, pose: now.pose }).toEqual({ trail: 'loop', sign: 0, card: false, pose: 'side-l' })
  // His stop for the view is no place on the bar, which would name it by its id. The view is the sea's: he stands
  // well right of the middle.
  await expect(page.locator('#marks')).not.toContainText('beach')
  expect(await page.evaluate(() => { const w = window as unknown as { __api: { me: () => [number, number] } }; return w.__api.me()[0] / innerWidth })).toBeGreaterThan(0.55)
  await expect(page.locator('#run')).not.toHaveAttribute('aria-disabled')
  await page.waitForTimeout(1000)
  expect((await state(page)).p).toBe(now.p)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).scene, { timeout: 15_000 }).toBe('forest')
  await expect.poll(async () => (await state(page)).sign, { timeout: 30_000 }).toBe(1)
  expect(await page.evaluate(() => { const s = (window as unknown as Beach).__api.sign()!; return [s.left.trail, s.right.trail] })).toEqual(['creek', 'happy'])
  expect(unfonted(problems)).toEqual([])
})

test('Start carries him on from the beach too, on a phone, where he is in the view with the sea', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'loop', 0.8)
  await page.locator('#run').tap()
  await atView(page)
  await page.waitForTimeout(1200)
  const x = await page.evaluate(() => (window as unknown as { __api: { me: () => [number, number] } }).__api.me()[0])
  expect(x, 'he leaves more than half the width to the sea').toBeGreaterThan(195)
  expect(x).toBeLessThan(370)
  await page.locator('#run').tap()
  await expect.poll(async () => (await state(page)).scene, { timeout: 15_000 }).toBe('forest')
  expect(unfonted(problems)).toEqual([])
  await page.close()
})

test('the keys and the bar step onto the beach and back off it, with no card', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'loop', 0.3)
  await page.keyboard.press('ArrowRight')
  await atView(page)
  expect((await state(page)).card).toBe(false)
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await state(page)).sign).toBe(1)
  // Back along the bar to a point of the beach, where he stands with no prints behind him. From there the keys step to
  // the stop, and back from it to the sign he chose at.
  const view = await stopAt(page, VIEW)
  await page.evaluate((f) => (window as unknown as Beach).__api.scrub(f), view - 0.008)
  await expect.poll(async () => { const now = await state(page); return { scene: now.scene, trail: now.trail, running: now.running, card: now.card, prints: now.prints } }).toEqual({ scene: 'world', trail: 'loop', running: false, card: false, prints: 0 })
  await page.keyboard.press('ArrowRight')
  await atView(page)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await state(page)).sign).toBe(2)
  expect(unfonted(problems)).toEqual([])
})

test('from the beach he can be sent to the Trailhead and to the Peak', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  for (const [dest, how] of [['trailhead', 'home'], ['stack', 'start']] as const) {
    await toTrail(page, 'loop', 0.3)
    await page.evaluate((id) => (window as unknown as Beach).__api.goto(id), VIEW)
    await atView(page)
    await page.waitForTimeout(500)
    expect(await page.evaluate((d) => (window as unknown as Beach).__api.go(d), dest), dest).toBe(how)
    expect(await page.evaluate(() => (window as unknown as Beach).__api.progress())).toBe(0)
  }
  expect(unfonted(problems)).toEqual([])
})

// The arm that leads onto Infinite Loop counts the beach: it is farther than its two stretches of forest are, by the pace
// the same sign's other arm gives. That one names the lake, and is forest all the way there: Fallback Falls, Long-Lived
// Branches and Edge Case Rim.
test("the sign's arm for Infinite Loop counts the beach", async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'creek', 1)
  await expect.poll(async () => (await state(page)).sign).toBe(2)
  const [loop, forest] = await page.evaluate(() => {
    const A = (window as unknown as Beach).__api, s = A.sign()!, dur = (trail: string) => A.facts('forest', 2, { trail }).dur
    return [s.left.km, (dur('loop') + 0.3 * dur('in')) * s.right.km / (dur('falls') + dur('branches') + dur('rim'))]
  })
  expect(loop - forest).toBeGreaterThan(1.5)
  expect(unfonted(problems)).toEqual([])
})

// The tide goes round in 100 s. He runs over the beach at low water and is stopped out on the flat, and the clock runs
// on until the sea is in: in every frame he stands above the water's line by more than a wave runs up the sand (4.3).
test('stood on the bared flat as the tide comes in, he goes back up the sand and the water never reaches him', async ({ page }) => {
  test.setTimeout(90_000)
  // Late in the low water, so that the sea is in 40 s after his prints were laid, before they would fade by themselves.
  const problems = await ontoTheBeach(page, 52)
  await watch(page)
  await expect.poll(async () => { const f = (await frames(page)).at(-1); return f ? -f.dry : -99 }, { timeout: 20_000, intervals: [20] }).toBeGreaterThan(8)
  await page.evaluate(() => (window as unknown as Beach).__api.stop())
  await speed(page, 4)
  await expect.poll(async () => (await frames(page)).at(-1)!.ebb, { timeout: 60_000 }).toBeLessThan(0.5)
  const F = await frames(page)
  expect(Math.min(...F.map((f) => f.dry + f.ebb)), 'the nearest the water came').toBeGreaterThan(4.3)
  // He ran out on the flat, stayed there while it was dry, and stands on the dry sand now.
  expect(Math.min(...F.map((f) => f.dry))).toBeLessThan(-8)
  expect(F.at(-1)!.dry).toBeGreaterThan(4.3)
  // The water washed every print away as it came in.
  expect(Math.max(...F.map((f) => f.prints))).toBeGreaterThan(0)
  expect(F.at(-1)!.prints).toBe(0)
  expect(unfonted(problems)).toEqual([])
})

test('at high water he runs the dry sand, and leaves no prints', async ({ page }) => {
  const problems = await ontoTheBeach(page, 96)
  await watch(page)
  await atView(page)
  const F = await frames(page)
  expect(F.length).toBeGreaterThan(20)
  expect(Math.min(...F.map((f) => f.dry + f.ebb)), 'the nearest the water came').toBeGreaterThan(4.3)
  expect(Math.max(...F.map((f) => f.prints))).toBe(0)
  expect(unfonted(problems)).toEqual([])
})

// With and without reduced motion: one line of prints behind him, a step apart, on bared sand, there as long as 25 s
// later, and faded away by themselves before the water is back at them.
for (const motion of ['no-preference', 'reduce'] as const) {
  test(`his prints stay on the bared sand and fade (motion: ${motion})`, async ({ browser }) => {
    test.setTimeout(90_000)
    const page = await browser.newPage({ reducedMotion: motion })
    const problems = await ontoTheBeach(page, 24)
    await watch(page)
    await atView(page)
    const lain = await page.evaluate(() => { const w = window as unknown as Beach; return { prints: w.__tracks.map((m) => ({ ...m })), ebb: w.__crit.ebbAt(w.__api.now()), x: w.__info.fx + w.__info.o.x, y: w.__info.fy + 14 + w.__info.o.y, now: w.__api.now() } })
    expect(lain.prints.length).toBeGreaterThan(4)
    for (const m of lain.prints) { expect(m.c).toBeGreaterThan(-4); expect(m.c).toBeLessThan(lain.ebb); expect(m.y).toBeLessThan(lain.y) }
    const gaps = lain.prints.slice(1).map((m, i) => Math.hypot(m.x - lain.prints[i]!.x, m.y - lain.prints[i]!.y))
    expect(Math.max(...gaps), 'the longest step between two prints').toBeLessThan(14)
    await speed(page, 4)
    await page.waitForFunction((t) => (window as unknown as Beach).__api.now() > t, lain.now + 25)
    expect((await state(page)).prints).toBe(lain.prints.length)
    await expect.poll(async () => (await state(page)).prints, { timeout: 40_000 }).toBe(0)
    const last = (await frames(page)).filter((f) => f.prints > 0).at(-1)!
    expect(last.ebb, 'how far out the water still was').toBeGreaterThan(Math.max(...lain.prints.map((m) => m.c)) + 3)
    expect(unfonted(problems)).toEqual([])
    await page.close()
  })
}

// Dragged or jumped, he has not run there. Prints of a run he is taken off go, so none lies ahead of him.
test('a scrub or a jump leaves no line of prints', async ({ page }) => {
  const problems = await ontoTheBeach(page, 40)
  await atView(page)
  expect((await state(page)).prints).toBeGreaterThan(4)
  const view = await stopAt(page, VIEW)
  for (let k = 0; k <= 8; k++) { await page.evaluate(([f, more]) => (window as unknown as Beach).__api.scrub(f as number, more as boolean), [view - 0.02 + 0.0025 * k, k > 0]); await page.waitForTimeout(40) }
  await page.waitForTimeout(300)
  expect((await state(page)).prints, 'after a drag along the sand').toBe(0)
  await page.evaluate((f) => (window as unknown as Beach).__api.scrub(f), view - 0.03)
  await page.evaluate((id) => (window as unknown as Beach).__api.goto(id), VIEW)
  await page.waitForTimeout(500)
  expect((await state(page)).prints, 'after a jump to the stop').toBe(0)
  expect(unfonted(problems)).toEqual([])
})
