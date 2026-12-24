// The forest's trails and signs (round 10, part I; record 0014): he stops at a sign until an arm is chosen, nothing
// else takes him past one, every way through reaches the lake heading east, scrubbing back stops at the last sign, and
// the route's number never goes back or jumps.
import { type Page, expect, test } from '@playwright/test'
import { jump, open, unfonted } from './support.ts'

type Arm = { trail: string; km: number; lake: boolean }
type Sign = { n: number; left: Arm; right: Arm }
type Forest = {
  __api: { sign: () => Sign | null; choose: (side: string) => boolean; toTrail: (name: string, u: number) => Promise<boolean>; progress: () => number; running: () => boolean; start: () => void; touring: () => boolean; taken: () => string[]; stops: () => { id: string; at: number }[] }
  __info: { p: number; running: boolean; trail: string | null; face: number; scene: string }
  __seen: { trails: string[]; last: { trail: string | null; face: number } | null; who: number; p: number[] }
}
const state = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Forest, card = document.getElementById('card')!
  return { p: w.__api.progress(), running: w.__api.running(), trail: w.__info.trail, scene: w.__info.scene, sign: w.__api.sign()?.n ?? 0, card: card.hidden ? '' : document.getElementById('card-title')!.textContent }
})
const onTrail = (page: Page, name: string, u: number) => page.evaluate(([n, q]) => (window as unknown as Forest).__api.toTrail(n, q), [name, u] as const)
const atSign = (page: Page, n: number) => expect.poll(async () => (await state(page)).sign, { timeout: 30_000, message: `standing at sign ${n}` }).toBe(n)
const stopAt = (page: Page, id: string) => page.evaluate((s) => (window as unknown as Forest).__api.stops().find((x) => x.id === s)?.at ?? -1, id)
const titles = (page: Page) => page.evaluate(async (path) => { const W = (await import(path)) as { CARDS: Record<string, { title: string }> }; return { who: W.CARDS.who!.title, mountains: W.CARDS.mountains!.title } }, '/content.js')

// Space, the Start button, Up and W set him off anywhere else. At a sign each of them, pressed or held, leaves him
// where he is, and so does anything else that starts him (start()).
test('he stops at a sign, and Space, Start, Up and W do nothing there', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await onTrail(page, 'in', 0.9)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).running).toBe(true)
  await atSign(page, 1)
  const at = (await state(page)).p
  expect(at).toBeCloseTo(await stopAt(page, 'sign:1'), 9)
  const tries: [string, () => Promise<unknown>][] = [
    ['Space', () => page.keyboard.press('Space')], ['Start', () => page.locator('#run').click()], ['Up', () => page.keyboard.press('ArrowUp')], ['W', () => page.keyboard.press('KeyW')],
    ['Space held', async () => { await page.keyboard.down('Space'); await page.waitForTimeout(600); await page.keyboard.up('Space') }],
    ['start()', () => page.evaluate(() => (window as unknown as Forest).__api.start())],
  ]
  for (const [name, press] of tries) {
    await press()
    await page.waitForTimeout(300)
    const now = await state(page)
    expect({ p: now.p, running: now.running, sign: now.sign, scene: now.scene }, name).toEqual({ p: at, running: false, sign: 1, scene: 'forest' })
  }
  expect(unfonted(problems)).toEqual([])
})

// The left and right arrow keys choose, and A and D as their twins: left is the arm he runs off to the left by.
const KEYS: [number, string, string, string][] = [[1, 'in', 'ArrowLeft', 'creek'], [1, 'in', 'KeyA', 'creek'], [1, 'in', 'ArrowRight', 'happy'], [1, 'in', 'KeyD', 'happy'], [2, 'creek', 'ArrowLeft', 'loop'], [2, 'creek', 'KeyA', 'loop'], [2, 'creek', 'ArrowRight', 'falls'], [2, 'creek', 'KeyD', 'falls']]
for (const [n, from, key, trail] of KEYS) {
  test(`at sign ${n}, ${key} takes him onto ${trail}`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    await onTrail(page, from, 1)
    await atSign(page, n)
    await page.keyboard.press(key)
    await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe(trail)
    expect((await state(page)).sign).toBe(0)
    expect(unfonted(problems)).toEqual([])
  })
}

// The idle tour is a look round from the Trailhead. Left alone at sign 1 for longer than the tour waits (two seconds
// here, tour=2), he still stands there, nothing has been chosen, and the tour has not begun.
test('left alone at sign 1 for the idle tour\'s time, he still stands there', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0&tour=2')
  await onTrail(page, 'in', 1)
  await atSign(page, 1)
  const at = (await state(page)).p
  await page.waitForTimeout(5000)
  const now = await state(page)
  expect({ p: now.p, running: now.running, sign: now.sign, trail: now.trail }).toEqual({ p: at, running: false, sign: 1, trail: 'in' })
  expect(await page.evaluate(() => (window as unknown as Forest).__api.touring())).toBe(false)
  expect(unfonted(problems)).toEqual([])
})

// Watches a run from inside the page: the trails he is on in order, where he was and which way he headed in the last
// frame of the forest, how many times the About TJ card came up, and the route's number in every frame.
const watchRun = (page: Page, who: string) => page.evaluate((title) => {
  const w = window as unknown as Forest, seen: Forest['__seen'] = (w.__seen = { trails: [], last: null, who: 0, p: [] })
  let up = false
  const frame = () => {
    const i = w.__info, card = document.getElementById('card')!, shown = !card.hidden && document.getElementById('card-title')!.textContent === title
    if (i.scene === 'forest') { seen.last = { trail: i.trail, face: i.face }; if (i.trail && seen.trails[seen.trails.length - 1] !== i.trail) seen.trails.push(i.trail) }
    if (shown && !up) seen.who++
    up = shown
    seen.p.push(w.__api.progress())
    requestAnimationFrame(frame)
  }
  frame()
}, who)
const seen = (page: Page) => page.evaluate(() => (window as unknown as Forest).__seen)
// Runs the lake's route from the Trailhead, taking these arms at the signs as he comes to them, to the lakeshore's first card.
async function run(page: Page, way: string[]) {
  const T = await titles(page)
  await watchRun(page, T.who)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).card, { timeout: 30_000 }).toBe(T.who)
  await page.keyboard.press('Space')
  for (const side of way) {
    await expect.poll(async () => (await state(page)).sign, { timeout: 30_000 }).toBeGreaterThan(0)
    await page.keyboard.press(side === 'left' ? 'ArrowLeft' : 'ArrowRight')
    await expect.poll(async () => (await state(page)).sign).toBe(0)
  }
  await expect.poll(async () => (await state(page)).card, { timeout: 40_000 }).toBe(T.mountains)
}

// Every way through layout A: the lake's arm at once, by Cache Creek and Fallback Falls, and each of those after a
// lap of Infinite Loop. On each he passes the About TJ card once, before sign 1, and leaves the forest heading east.
const WAYS: [string[], string[]][] = [
  [['right'], ['in', 'happy']],
  [['left', 'right'], ['in', 'creek', 'falls']],
  [['left', 'left', 'right'], ['in', 'creek', 'loop', 'happy']],
  [['left', 'left', 'left', 'right'], ['in', 'creek', 'loop', 'creek', 'falls']],
]
for (const [way, trails] of WAYS) {
  test(`taking ${way.join(', ')} he passes the About TJ card and reaches the lake heading east`, async ({ page }) => {
    test.setTimeout(120_000)
    const problems = await open(page, '/?route=lake&arrive=0&speed=8')
    await run(page, way)
    const s = await seen(page)
    expect(s.trails).toEqual(trails)
    expect(s.last).toEqual({ trail: trails[trails.length - 1], face: 1 })
    expect(s.who).toBe(1)
    expect((await state(page)).scene).toBe('lakeside')
    expect(unfonted(problems)).toEqual([])
  })
}

// The route's number, read in every frame of a run through both signs, a lap of the loop and sign 1 again: it never
// goes back, and never moves further in a frame than he can run in one (at eight times speed, under a fiftieth).
test('the route\'s number never goes back or jumps as he runs and chooses', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?route=lake&arrive=0&speed=8')
  await run(page, ['left', 'left', 'right'])
  const p = (await seen(page)).p
  expect(p.length).toBeGreaterThan(100)
  const steps = p.slice(1).map((v, i) => v - p[i]!)
  expect(Math.min(...steps), 'the furthest it went back').toBeGreaterThanOrEqual(0)
  expect(Math.max(...steps), 'the furthest it moved in a frame').toBeLessThan(0.02)
  expect(unfonted(problems)).toEqual([])
})

// Scrubbing (record 0014). A drag that begins beyond sign 1 and is carried back to the Trailhead in one motion stops at
// the sign: its choice is undone, its two arms are offered again, and the lakeshore's cards take back the room Happy
// Path had on the bar. The next press goes on from there. Forward, a press beyond a sign he has not chosen at stops at it.
test('a drag back over a sign stops at it and undoes the choice, and a press forward stops at a sign', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await onTrail(page, 'happy', 0.5)
  const box = (await page.locator('#line').boundingBox())!, x = (p: number) => box.x + box.width * p, y = box.y + box.height / 2
  const from = (await state(page)).p, sign = await stopAt(page, 'sign:1'), mountains = await stopAt(page, 'mountains')
  expect(from).toBeGreaterThan(sign)
  await page.mouse.move(x(from), y)
  await page.mouse.down()
  for (let k = 1; k <= 12; k++) await page.mouse.move(x(from + (0.03 - from) * k / 12), y)
  let now = await state(page)
  expect({ p: now.p, sign: now.sign, running: now.running }).toEqual({ p: sign, sign: 1, running: false })
  expect(await stopAt(page, 'sign:1')).toBe(sign)
  expect(await stopAt(page, 'mountains')).toBeLessThan(mountains - 0.05)
  await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe('in')
  // The bar's mark for the lakeshore's first card has moved with it.
  expect(await page.locator('#marks .mark').evaluateAll((marks) => marks.map((m) => +(m as HTMLElement).dataset.at!))).toContain(await stopAt(page, 'mountains'))
  await page.mouse.up()
  await page.mouse.click(x(0.03), y)
  await expect.poll(async () => Math.abs((await state(page)).p - 0.03)).toBeLessThan(0.01)
  // Forward again, to where the lakeshore's card is on the bar: he is stopped at the sign.
  await onTrail(page, 'in', 0.5)
  await page.mouse.click(x(await stopAt(page, 'mountains')), y)
  now = await state(page)
  expect({ p: now.p, sign: now.sign, card: now.card }).toEqual({ p: await stopAt(page, 'sign:1'), sign: 1, card: '' })
  expect(unfonted(problems)).toEqual([])
})

// The keys that step from milestone to milestone step to the sign and not past it, and the bar's slider, moved by its
// own arrow keys, stops there too.
test('the milestone keys and the slider\'s keys stop at a sign', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  const T = await titles(page)
  await onTrail(page, 'in', 0.2)
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await state(page)).card).toBe(T.who)
  await page.keyboard.press('KeyD')
  await atSign(page, 1)
  const sign = await stopAt(page, 'sign:1')
  expect((await state(page)).p).toBe(sign)
  await onTrail(page, 'in', 0.8)
  await page.locator('#thumb').focus()
  for (let k = 0; k < 12; k++) await page.keyboard.press('ArrowRight')
  const now = await state(page)
  expect({ p: now.p, sign: now.sign, scene: now.scene }).toEqual({ p: await stopAt(page, 'sign:1'), sign: 1, scene: 'forest' })
  expect(unfonted(problems)).toEqual([])
})

// A place past the signs opened by its name is the one way a sign is passed without a click: the card opens, on the
// lakeshore, with the lake's arm taken for him. Sent back before the sign by an address, he must choose when he
// reaches it.
test('a card past the signs opens from its address, and he must still choose when he runs there', async ({ page }) => {
  const problems = await open(page, '/#reflection-lake/in-the-mountains')
  const T = await titles(page)
  await expect.poll(async () => (await state(page)).card, { timeout: 30_000 }).toBe(T.mountains)
  await expect.poll(async () => (await state(page)).scene, { timeout: 15_000 }).toBe('lakeside')
  let now = await state(page)
  expect(now.p).toBeGreaterThan(await stopAt(page, 'sign:1'))
  // The way taken for him is on the route: he runs on from the card, and is not pulled back to a sign.
  expect(await page.evaluate(() => (window as unknown as Forest).__api.taken())).toEqual([])
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).p).toBeGreaterThan(now.p)
  await jump(page, 'reflection-lake/who')
  await expect.poll(async () => (await state(page)).card, { timeout: 30_000 }).toBe(T.who)
  await page.keyboard.press('Space')
  await atSign(page, 1)
  now = await state(page)
  expect({ running: now.running, trail: now.trail }).toEqual({ running: false, trail: 'in' })
  expect(problems).toEqual([])
})

// Every trail draws all the way along (the lake's route in routes.spec.ts opens only the trails the lake's arm gives).
// A trail that throws while it draws puts him on the off-route page, and what it logs fails the test.
for (const trail of ['in', 'creek', 'happy', 'falls', 'loop']) {
  test(`the forest's ${trail} trail draws all the way along`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    for (let k = 0; k < 6; k++) {
      await onTrail(page, trail, 0.02 + k * 0.19)
      await page.waitForTimeout(400)
      const now = await state(page)
      expect({ scene: now.scene, trail: now.trail }, `${trail} at ${2 + k * 19}%`).toEqual({ scene: 'forest', trail })
    }
    expect(unfonted(problems)).toEqual([])
  })
}

// Reduced motion: the whole way is still run by the keys.
test('with reduced motion the lake is reached by the keys through both signs', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?route=lake&arrive=0&speed=8')
  await run(page, ['left', 'right'])
  expect((await seen(page)).trails).toEqual(['in', 'creek', 'falls'])
  expect((await state(page)).scene).toBe('lakeside')
  expect(unfonted(problems)).toEqual([])
  await page.close()
})
