// The forest's trails and signs (round 10, part I; record 0014): he stops at a sign until an arm is chosen, nothing
// else takes him past one, every way through reaches the lake heading east, scrubbing back stops at the last sign, and
// the route's number never goes back or jumps.
import { type Page, expect, test } from '@playwright/test'
import { atRest, axe, found, jump, open, toTrail, unfonted } from './support.ts'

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
const atSign = (page: Page, n: number) => expect.poll(async () => (await state(page)).sign, { timeout: 30_000, message: `standing at sign ${n}` }).toBe(n)
const stopAt = (page: Page, id: string) => page.evaluate((s) => (window as unknown as Forest).__api.stops().find((x) => x.id === s)?.at ?? -1, id)
const titles = (page: Page) => page.evaluate(async (path) => { const W = (await import(path)) as { CARDS: Record<string, { title: string }> }; return { who: W.CARDS.who!.title, mountains: W.CARDS.mountains!.title } }, '/content.js')

// Space, the Start button, Up and W set him off anywhere else. At a sign each of them, pressed or held, leaves him
// where he is, and so does anything else that starts him (start()).
test('he stops at a sign, and Space, Start, Up and W do nothing there', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'in', 0.9)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).running).toBe(true)
  await atSign(page, 1)
  const at = (await state(page)).p
  expect(at).toBeCloseTo(await stopAt(page, 'sign:1'), 9)
  const tries: [string, () => Promise<unknown>][] = [
    ['Space', () => page.keyboard.press('Space')], ['Start', async () => { const b = (await page.locator('#run').boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }], ['Up', () => page.keyboard.press('ArrowUp')], ['W', () => page.keyboard.press('KeyW')],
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
const KEYS: [number, string, string, string][] = [[1, 'in', 'ArrowLeft', 'creek'], [1, 'in', 'KeyA', 'creek'], [1, 'in', 'ArrowRight', 'happy'], [1, 'in', 'KeyD', 'happy'], [2, 'creek', 'ArrowLeft', 'loop'], [2, 'creek', 'KeyA', 'loop'], [2, 'creek', 'ArrowRight', 'falls'], [2, 'creek', 'KeyD', 'falls'], [3, 'happy', 'ArrowLeft', 'branches'], [3, 'happy', 'ArrowRight', 'rim'], [4, 'falls', 'ArrowLeft', 'logs'], [4, 'falls', 'ArrowRight', 'branches']]
for (const [n, from, key, trail] of KEYS) {
  test(`at sign ${n}, ${key} takes him onto ${trail}`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    await toTrail(page, from, 1)
    await atSign(page, n)
    await page.keyboard.press(key)
    await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe(trail)
    expect((await state(page)).sign).toBe(0)
    expect(unfonted(problems)).toEqual([])
  })
}

// A key held down repeats. Its repeats neither choose at a sign nor undo a choice, so an arrow held a moment too long
// takes the arm once and he runs on along it.
test('an arrow key held down at a sign takes its arm once and does not give it up', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'in', 1)
  await atSign(page, 1)
  const at = (await state(page)).p
  for (let k = 0; k < 6; k++) { await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(60) }
  await page.keyboard.up('ArrowLeft')
  await page.waitForTimeout(600)
  const now = await state(page)
  expect(now.trail).toBe('creek')
  expect(now.sign).toBe(0)
  expect(now.p).toBeGreaterThan(at)
  expect(unfonted(problems)).toEqual([])
})

// The sign's two buttons (round 10, I2). What each says comes from content/game/: the trail's name, how far it goes,
// and on the arm that leads to the lake the lake's name and how far it is.
// said: what a screen reader says for the arm's button, as a pattern: its side, its trail, how far.
type Said = { name: string; far: string; said: string }
type Words = { UI: { sign: { label: string; pick: string; left: string; right: string; far: (km: number, lake: boolean) => string } }; NAMES: { forest: { trails: Record<string, string> } }; DEST_NAMES: { lake: string } }
const armWords = (page: Page) => page.evaluate(async (path) => {
  const C = (await import(path)) as Words, s = (window as unknown as Forest).__api.sign()!, plain = (t: string) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  const one = (side: 'left' | 'right'): Said => { const a = s[side], name = C.NAMES.forest.trails[a.trail]!, far = C.UI.sign.far(a.km, a.lake); return { name, far, said: [C.UI.sign[side], name, far].map(plain).join('\\s*') } }
  return { label: C.UI.sign.label, pick: C.UI.sign.pick, lake: C.DEST_NAMES.lake, left: one('left'), right: one('right') }
}, '/content.js')
const ARMS: [number, string, 'left' | 'right', string][] = [[1, 'in', 'left', 'creek'], [1, 'in', 'right', 'happy'], [2, 'creek', 'left', 'loop'], [2, 'creek', 'right', 'falls'], [3, 'happy', 'left', 'branches'], [4, 'branches', 'right', 'falls']]
for (const [n, from, side, trail] of ARMS) {
  test(`at sign ${n} the ${side} button takes him onto ${trail}`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    await expect(page.locator('#arms')).toBeHidden()
    await toTrail(page, from, 1)
    await atSign(page, n)
    await expect(page.locator('#arms')).toBeVisible()
    await expect(page.locator('#run')).toHaveAttribute('aria-disabled', 'true')
    const W = await armWords(page)
    await page.getByRole('button', { name: new RegExp(`^${W[side].said}$`) }).click()
    await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe(trail)
    await expect(page.locator('#arms')).toBeHidden()
    await expect(page.locator('#run')).not.toHaveAttribute('aria-disabled')
    expect(unfonted(problems)).toEqual([])
  })
}

// What a screen reader is given at each sign: a named region with two buttons, the left arm first, each saying its
// side, its trail and how far, and the line that says to pick one. One arm, and only one, names the lake. The
// accessibility checker passes with the sign up, by Day and at Dusk.
for (const [n, from] of [[1, 'in'], [2, 'creek'], [3, 'happy'], [4, 'falls']] as const) {
  test(`a screen reader hears sign ${n} as two buttons, one of which names the lake`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    await toTrail(page, from, 1)
    await atSign(page, n)
    const W = await armWords(page)
    await expect(page.locator('#arms')).toMatchAriaSnapshot(`
      - region "${W.label}":
        - button /^${W.left.said}$/
        - button /^${W.right.said}$/
        - paragraph: ${W.pick}
    `)
    expect([W.left, W.right].filter((a) => a.far.includes(W.lake)).length).toBe(1)
    for (const a of [W.left, W.right]) expect(a.far).toMatch(/\d/)
    await expect(page.locator('#arms button').first()).toContainText(W.left.name)
    await expect(page.locator('#arms button').last()).toContainText(W.right.far)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => (window as unknown as { __api: { setTheme: (t: string) => void } }).__api.setTheme(t), theme)
      await page.waitForTimeout(600)
      expect(found(await axe(page)), theme).toEqual([])
    }
    expect(unfonted(problems)).toEqual([])
  })
}

// With the keyboard: Tab comes to the left arm, then the right, then Start, each showing the focus, and Enter on an
// arm takes it. On a phone held upright and on a desktop each arm is at least 44 by 44, the sign is inside the window
// and clear of the route's bar, and he is not under it.
for (const [width, height] of [[390, 844], [1440, 900]] as const) {
  test(`at ${width} by ${height} the sign's arms are big enough to tap, in Tab's order, and not over him`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/?route=lake&arrive=0')
    await toTrail(page, 'in', 1)
    await atSign(page, 1)
    await expect(page.locator('#arms')).toBeVisible()
    await page.waitForTimeout(800)
    const left = (await page.locator('#arms button').first().boundingBox())!, right = (await page.locator('#arms button').last().boundingBox())!
    const sign = (await page.locator('#arms').boundingBox())!, bar = (await page.locator('#bar').boundingBox())!
    for (const b of [left, right]) { expect(b.width).toBeGreaterThanOrEqual(44); expect(b.height).toBeGreaterThanOrEqual(44) }
    expect(left.x).toBeLessThan(right.x)
    expect(left.y + left.height).toBeLessThanOrEqual(right.y + 1)
    expect(sign.x).toBeGreaterThanOrEqual(0)
    expect(sign.x + sign.width).toBeLessThanOrEqual(width)
    expect(sign.y).toBeGreaterThanOrEqual(0)
    expect(right.y + right.height).toBeLessThanOrEqual(bar.y)
    const under = await page.evaluate(() => { const [x, y] = (window as unknown as { __api: { me: () => [number, number] } }).__api.me(); return document.elementFromPoint(x, y)?.id ?? '' })
    expect(under, 'what is over him').toBe('c')
    await page.locator('#arms button').first().focus()
    const ring = () => page.evaluate(() => { const e = document.activeElement!, s = getComputedStyle(e); return { side: (e as HTMLElement).dataset.side ?? e.id, ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 } })
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    expect(await ring()).toEqual({ side: 'left', ring: true })
    await page.keyboard.press('Tab')
    expect(await ring()).toEqual({ side: 'right', ring: true })
    await page.keyboard.press('Tab')
    expect((await ring()).side).toBe('run')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe('happy')
    expect(unfonted(problems)).toEqual([])
  })
}

// The idle tour is a look round from the Trailhead. Left alone at sign 1 for longer than the tour waits (two seconds
// here, tour=2), he still stands there, nothing has been chosen, and the tour has not begun.
test('left alone at sign 1 for the idle tour\'s time, he still stands there', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0&tour=2')
  await toTrail(page, 'in', 1)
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
// Waits until he stands at the next sign. On Infinite Loop he stops on the beach first, for the view (beach.spec.ts), and
// Space carries him on.
const nextSign = (page: Page) => expect.poll(async () => { const now = await state(page); if (now.trail === 'loop' && now.scene === 'world' && !now.running) await page.keyboard.press('Space'); return now.sign }, { timeout: 30_000 }).toBeGreaterThan(0)
// Runs the lake's route from the Trailhead, taking these arms at the signs as he comes to them, to the lakeshore's first card.
async function run(page: Page, way: string[]) {
  const T = await titles(page)
  await watchRun(page, T.who)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await state(page)).card, { timeout: 30_000 }).toBe(T.who)
  await page.keyboard.press('Space')
  for (const side of way) {
    await nextSign(page)
    await page.keyboard.press(side === 'left' ? 'ArrowLeft' : 'ArrowRight')
    await expect.poll(async () => (await state(page)).sign).toBe(0)
  }
  await expect.poll(async () => (await state(page)).card, { timeout: 40_000 }).toBe(T.mountains)
}

// The ways through layout B: the lake's arms alone, from the Trail In and from Cache Creek, each after a lap of Infinite
// Loop, and ways that run every trail in both of its directions and come to every sign from every side, the spur Log
// Rotation from both the trails that lead to it. On each he passes the About TJ card once, before sign 1, and leaves the
// forest heading east.
const WAYS: [string[], string[]][] = [
  [['right', 'right'], ['in', 'happy', 'rim']],
  [['left', 'right', 'right', 'right'], ['in', 'creek', 'falls', 'branches', 'rim']],
  [['left', 'left', 'right', 'right'], ['in', 'creek', 'loop', 'happy', 'rim']],
  [['left', 'left', 'left', 'right', 'right', 'right'], ['in', 'creek', 'loop', 'creek', 'falls', 'branches', 'rim']],
  [['right', 'left', 'left', 'right', 'right'], ['in', 'happy', 'branches', 'logs', 'branches', 'rim']],
  [['right', 'left', 'right', 'right', 'right', 'right'], ['in', 'happy', 'branches', 'falls', 'creek', 'happy', 'rim']],
  [['left', 'right', 'left', 'left', 'left', 'right', 'right'], ['in', 'creek', 'falls', 'logs', 'falls', 'loop', 'happy', 'rim']],
  [['left', 'right', 'right', 'left', 'left', 'right', 'right', 'right'], ['in', 'creek', 'falls', 'branches', 'happy', 'creek', 'falls', 'branches', 'rim']],
]
for (const [way, trails] of WAYS) {
  test(`taking ${way.join(', ')} he passes the About TJ card and reaches the lake heading east`, async ({ page }) => {
    test.setTimeout(180_000)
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

// The arms belong to the trail he arrives by (item I8): at a sign met from each side they are the two trails he did not
// come by, sign 1 apart, whose third trail only leads back out of the forest. One arm, and only one, names the lake.
// A trail of two legs is run on to its sign.
const MET: [string, number, string, string][] = [
  ['in', 1, 'creek', 'happy'], ['loop', 1, 'creek', 'happy'], ['happy-', 1, 'creek', 'happy'], ['creek-', 1, 'creek', 'happy'],
  ['creek', 2, 'loop', 'falls'], ['falls-', 2, 'loop', 'creek'],
  ['happy', 3, 'branches', 'rim'], ['branches-', 3, 'happy', 'rim'],
  ['falls', 4, 'logs', 'branches'], ['branches', 4, 'logs', 'falls'], ['logs', 4, 'falls', 'branches'],
]
test('a sign met from another side offers other arms, and one of them always names the lake', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?route=lake&arrive=0&speed=8')
  for (const [trail, n, left, right] of MET) {
    expect(await toTrail(page, trail, 0.95), trail).toBe(true)
    await page.evaluate(() => (window as unknown as Forest).__api.start())
    await nextSign(page)
    await atSign(page, n)
    const s = (await page.evaluate(() => (window as unknown as Forest).__api.sign()))!
    expect({ left: s.left.trail, right: s.right.trail }, `sign ${n} from ${trail}`).toEqual({ left, right })
    expect([s.left, s.right].filter((a) => a.lake).length, `arms that name the lake from ${trail}`).toBe(1)
    for (const a of [s.left, s.right]) expect(a.km, `${a.trail} from ${trail}`).toBeGreaterThan(0)
    if (n > 1) expect([left, right]).not.toContain(trail.replace('-', ''))
  }
  expect(unfonted(problems)).toEqual([])
})

// Log Rotation (item I8) is a spur. At its viewpoint he stops by himself, faces the fall for a few seconds with the
// route still under way, and then runs back to sign 4, where he must choose again. Nothing is asked of the visitor.
test('at the end of Log Rotation he looks at the fall, then runs back to sign 4 by himself', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'logs', 0.9)
  const seen = await page.evaluate(() => new Promise<{ still: number; face: number; back: boolean; sign: number }>((done) => {
    const w = window as unknown as Forest, out = { still: 0, face: 0, back: false, sign: 0 }, t0 = performance.now()
    let at = -1, since = 0
    w.__api.start()
    const frame = (t: number) => {
      const i = w.__info
      if (i.p !== at) { at = i.p; since = t } else if (i.running && t - since > out.still) { out.still = t - since; out.face = i.face }
      if (i.trail === 'logs' && i.face === 1) out.back = true
      out.sign = w.__api.sign()?.n ?? 0
      if (out.sign || t - t0 > 30_000) done(out); else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }))
  expect(seen.still, 'milliseconds he stood at the viewpoint').toBeGreaterThan(2500)
  expect({ face: seen.face, back: seen.back, sign: seen.sign }).toEqual({ face: -1, back: true, sign: 4 })
  expect(unfonted(problems)).toEqual([])
})

// The route's number, read in every frame of a run through three signs, a lap of the loop and sign 1 again: it never
// goes back, and never moves further in a frame than he can run in one (at eight times speed, under a fiftieth).
test('the route\'s number never goes back or jumps as he runs and chooses', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?route=lake&arrive=0&speed=8')
  await run(page, ['left', 'left', 'right', 'right'])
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
  await toTrail(page, 'happy', 0.5)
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
  await toTrail(page, 'in', 0.5)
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
  await toTrail(page, 'in', 0.2)
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await state(page)).card).toBe(T.who)
  await page.keyboard.press('KeyD')
  await atSign(page, 1)
  const sign = await stopAt(page, 'sign:1')
  expect((await state(page)).p).toBe(sign)
  await toTrail(page, 'in', 0.8)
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

// p= in the address is by name too, by the lake's arm at each sign. A point before sign 1 leaves the choice open: he
// runs to the sign and stops, with the forest past it off the route again.
test('opened by p= before the signs, he must still choose at sign 1', async ({ page }) => {
  const problems = await open(page, '/?route=lake&p=0.3&arrive=0')
  await expect.poll(async () => (await state(page)).trail, { timeout: 15_000 }).toBe('in')
  await page.keyboard.press('Space')
  await atSign(page, 1)
  const now = await state(page)
  expect({ running: now.running, trail: now.trail }).toEqual({ running: false, trail: 'in' })
  expect(unfonted(problems)).toEqual([])
})

// Every trail draws all the way along (the lake's route in routes.spec.ts opens only the trails the lake's arm gives).
// A trail that throws while it draws puts him on the off-route page, and what it logs fails the test.
const TRAILS = ['in', 'creek', 'happy', 'rim', 'falls', 'branches', 'logs', 'loop']
for (const trail of TRAILS) {
  test(`the forest's ${trail} trail draws all the way along`, async ({ page }) => {
    const problems = await open(page, '/?route=lake&arrive=0')
    for (let k = 0; k < 6; k++) {
      await toTrail(page, trail, 0.02 + k * 0.19)
      // The first time, the window opens on the trail once its picture is made.
      await expect.poll(async () => { const now = await state(page); return { scene: now.scene, trail: now.trail } }, { timeout: 15_000, message: `${trail} at ${2 + k * 19}%` }).toEqual({ scene: 'forest', trail })
      await page.waitForTimeout(400)
    }
    expect(unfonted(problems)).toEqual([])
  })
}

// His footsteps (round 10, G3) are heard on every trail: on dirt, but for a stone set in the trail that he steps on.
test('he is heard to run on every trail of the forest', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?route=lake&arrive=0')
  for (const trail of TRAILS) {
    await toTrail(page, trail, trail === 'in' ? 0.7 : 0.45)
    await expect.poll(async () => { const now = await state(page); return { scene: now.scene, trail: now.trail } }, { timeout: 15_000 }).toEqual({ scene: 'forest', trail })
    await page.waitForTimeout(600)
    const steps = await page.evaluate(async () => {
      const w = window as unknown as Forest & { __steps: string[]; __api: { stop: () => void } }
      w.__steps.length = 0; w.__api.start()
      // Three a second, though a busy machine shows fewer.
      for (let k = 0; k < 30 && w.__steps.length < 3 && w.__api.running(); k++) await new Promise((r) => setTimeout(r, 100))
      w.__api.stop()
      return w.__steps.slice()
    })
    expect(steps.length, `steps on ${trail}`).toBeGreaterThanOrEqual(2)
    expect(steps.filter((s) => s === 'stepDirt').length, `${trail}: ${steps.join(', ')}`).toBeGreaterThan(steps.length / 2)
    expect(steps, trail).not.toContain('stepSnow')
  }
  expect(unfonted(problems)).toEqual([])
})

// Happy Path, Fallback Falls and Infinite Loop are pictures of their own, so a round window closes on him at the sign
// and opens on the trail he chose. Under reduced motion it does not: he is on the chosen trail within a few frames.
// From the choice to the first frame drawn on the new trail: counted in frames under the setting, where it is the
// same few however slow the machine is, and timed without it, where the window takes its 0.3 s to close on any machine.
const framesTo = (page: Page, side: string, trail: string) => page.evaluate(([side, trail]) => new Promise<{ frames: number; ms: number }>((done) => {
  const w = window as unknown as Forest, t0 = performance.now()
  let n = 0
  w.__api.choose(side!)
  const frame = () => { if (w.__info.trail === trail || n >= 240) done({ frames: n, ms: performance.now() - t0 }); else { n++; requestAnimationFrame(frame) } }
  requestAnimationFrame(frame)
}), [side, trail])
test('under reduced motion no window closes between a sign and the trail chosen there', async ({ browser }) => {
  const counts: Record<string, { frames: number; ms: number }> = {}
  for (const motion of ['reduce', 'no-preference'] as const) {
    const page = await browser.newPage({ reducedMotion: motion })
    const problems = await open(page, '/?route=lake&arrive=0')
    await toTrail(page, 'creek', 1)
    await atSign(page, 2)
    await page.waitForTimeout(1500)
    counts[motion] = await framesTo(page, 'right', 'falls')
    expect(unfonted(problems)).toEqual([])
    await page.close()
  }
  expect(counts.reduce?.frames, 'frames to the new trail under reduced motion').toBeLessThanOrEqual(4)
  expect(counts['no-preference']?.ms, 'milliseconds to the new trail with the window').toBeGreaterThan(250)
})

// Reduced motion: the whole way is still run by the keys.
test('with reduced motion the lake is reached by the keys through every sign', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?route=lake&arrive=0&speed=8')
  await run(page, ['left', 'right', 'left', 'right', 'right'])
  expect((await seen(page)).trails).toEqual(['in', 'creek', 'falls', 'logs', 'branches', 'rim'])
  expect((await state(page)).scene).toBe('lakeside')
  expect(unfonted(problems)).toEqual([])
  await page.close()
})

// Round 10, I9 and I10: the fall is heard by how near he is to it, and he is lit while he runs through a shaft of sun.
// speed=0 stops the scenes' clock, so the shafts, which brighten and dim by it, stand still.
type Near = { __beds: () => Record<string, number>; __weather: { beam: number }; __sky?: Record<string, number> | undefined; __api: { setTheme: (t: string) => void; scrub: (p: number) => Promise<void> } }
const standAt = async (page: Page, trail: string, u: number) => {
  await toTrail(page, trail, u)
  await expect.poll(async () => { const now = await state(page); return { scene: now.scene, trail: now.trail } }, { timeout: 15_000 }).toEqual({ scene: 'forest', trail })
  await atRest(page)
}
// How many pixels of him a shaft lights at these points of the route, each read a few frames after he is put there.
const litAt = (page: Page, at: number[]) => page.evaluate(async (list) => {
  const w = window as unknown as Near, lit: number[] = []
  for (const p of list) { await w.__api.scrub(p); for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r)); lit.push(w.__weather.beam) }
  return lit
}, at)
// The same from one end of a trail to the other in steps, and the point where he is lit most. Moved along one trail he
// is drawn there at once, without the window that closes when he is put on another.
const along = async (page: Page, trail: string, steps = 30) => {
  await standAt(page, trail, 0.97)
  const end = (await state(page)).p
  await standAt(page, trail, 0.03)
  const from = (await state(page)).p, at = Array.from({ length: steps + 1 }, (_, k) => from + (end - from) * k / steps)
  const lit = await litAt(page, at), best = Math.max(...lit)
  return { lit, best, at: at[lit.indexOf(best)]! }
}
const setTheme = (page: Page, theme: string) => page.evaluate((t) => (window as unknown as Near).__api.setTheme(t), theme)
test('the fall roars louder the nearer he is to it, on the trails that reach it and no other', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0&speed=0')
  const roar = async (trail: string, u: number) => { await standAt(page, trail, u); return page.evaluate(() => (window as unknown as Near).__beds().fall ?? -1) }
  expect(await roar('in', 0.95), 'before sign 1').toBe(0)
  const near = [await roar('creek', 0.1), await roar('creek', 0.4), await roar('creek', 0.7), await roar('creek', 1)]
  for (let k = 1; k < near.length; k++) expect(near[k], near.join(', ')).toBeGreaterThan(near[k - 1]!)
  expect(near[3], 'at the pool').toBeGreaterThan(0.9)
  // The level is given in steps of 0.05, so the points are far enough apart to be a step each.
  const off = [await roar('falls', 0.05), await roar('falls', 0.35), await roar('falls', 0.65), await roar('falls', 0.95)]
  for (let k = 1; k < off.length; k++) expect(off[k], off.join(', ')).toBeLessThan(off[k - 1]!)
  expect(off[0]).toBeGreaterThan(0.9)
  // Sign 4 stands at the top of the fall (item I8), so it is heard all the way up, and as loud there from either side.
  // At Log Rotation's viewpoint it is louder, and still not as loud as at the pool. On Long-Lived Branches it fades out.
  const top = await roar('falls', 1), view = await roar('logs', 1), high = [await roar('branches', 1), await roar('branches', 0.7), await roar('branches', 0.4), await roar('branches', 0.02)]
  expect(top, 'at sign 4').toBeGreaterThan(0.5)
  expect(Math.abs(high[0]! - top), `sign 4 from both sides: ${top}, ${high[0]}`).toBeLessThan(0.1)
  expect(view, 'at the viewpoint').toBeGreaterThan(high[0]! + 0.2)
  expect(view, 'no louder than at the pool').toBeLessThan(near[3]!)
  for (let k = 1; k < high.length; k++) expect(high[k], high.join(', ')).toBeLessThan(high[k - 1]!)
  expect(high[3], 'at sign 3').toBeLessThan(0.01)
  expect(await roar('happy', 0.1)).toBe(0)
  expect(await roar('loop', 0.1)).toBe(0)
  // From the pool home to the map, it is gone.
  expect(await roar('creek', 1)).toBeGreaterThan(0.9)
  await page.evaluate(() => (window as unknown as { __api: { setRoute: (r: string) => Promise<void> } }).__api.setRoute('stack'))
  await expect.poll(() => page.evaluate(() => (window as unknown as Near).__beds().fall), { timeout: 15_000 }).toBe(0)
  expect(unfonted(problems)).toEqual([])
})
test('he is lit where a shaft of sun crosses the trail and not between, on every trail but the fog hollow', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0&speed=0&debug=-clouds')
  for (const trail of ['in', 'creek', 'happy', 'rim', 'falls', 'branches', 'logs']) {
    const { lit, best } = await along(page, trail)
    expect(best, `${trail}: pixels of him lit in a shaft`).toBeGreaterThan(120)
    expect(lit.filter((n) => !n).length, `${trail}: places between the shafts`).toBeGreaterThan(3)
  }
  expect((await along(page, 'loop')).best, 'in the hollow\'s own fog').toBe(0)
  expect(unfonted(problems)).toEqual([])
})
test('no shaft lights him under the marine layer, in the rain or at Dusk', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0&speed=0')
  const sky = (s: Record<string, number>) => page.evaluate((v) => { (window as unknown as Near).__sky = { deck: 0, fog: 0, rain: 0, ...v } }, s)
  await sky({})
  const { at } = await along(page, 'in'), lit = async () => (await litAt(page, [at]))[0]
  expect(await lit()).toBeGreaterThan(120)
  await sky({ deck: 1 })
  expect(await lit(), 'under the marine layer').toBe(0)
  await sky({ rain: 1 })
  expect(await lit(), 'in the rain').toBe(0)
  await sky({})
  await setTheme(page, 'dark')
  await expect.poll(lit, { timeout: 10_000, message: 'at Dusk' }).toBe(0)
  await setTheme(page, 'light')
  await expect.poll(lit, { timeout: 10_000, message: 'by Day' }).toBeGreaterThan(120)
  expect(unfonted(problems)).toEqual([])
})
