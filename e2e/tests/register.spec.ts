// The Trailhead's register and conditions board (round 8, K1): the box and its book, the one
// click target, the board's Observed and Reported lists, its notice and what counts as observed.
import { type Page, expect, test } from '@playwright/test'
import { origin, open, info, axe, axeMap, found, watch, atRest } from './support.ts'

test('the trail register opens from its address', async ({ page }) => {
  const problems = await open(page, '/#register')
  await watch(page)
  await expect(page.locator('#book')).toBeVisible()
  expect(problems).toEqual([])
})

// The register opens on the box seen from a step back (B01): the book zooms into its pages, Close the book
// zooms back out to the box, and the map on the back wall opens the trail map.
test('the register book opens to its pages and closes back to the box, and its map opens the trail map', async ({ page }) => {
  const problems = await open(page, '/#register')
  const book = page.locator('#book .spot.open')
  await expect(book).toBeVisible({ timeout: 10_000 })
  await book.click()
  await expect(page.locator('#book .page.right')).toBeVisible()
  await page.locator('#book-x').click()
  await expect(page.locator('#book .page')).toHaveCount(0)
  await expect(book).toBeVisible()
  expect(await axe(page).then(found)).toEqual([])
  await page.locator('#book .spot.map').click()
  await expect(page.locator('#sheet')).toBeVisible()
  expect(await axeMap(page).then(found)).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, H7: the map on the back wall opens the trail map by the keyboard and by a fingertip as it does by a click
// (above). Enter and Space on it open the sheet, and closing it puts the focus back on the map; on a phone a tap in
// the middle of the picture is a tap on the map and on nothing else.
test('the map on the register\'s back wall opens the trail map from the keyboard, and takes the focus back', async ({ page }) => {
  const problems = await open(page, '/#register')
  const map = page.locator('#book .spot.map'), sheet = page.locator('#sheet .mapbox')
  await expect(map).toBeVisible({ timeout: 15_000 })
  for (const key of ['Enter', 'Space']) {
    await map.focus()
    await page.keyboard.press(key)
    await expect(sheet, key).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet, key).toBeHidden()
    await expect(map, `${key}: the focus goes back`).toBeFocused()
  }
  expect((await info(page))?.route).toBe('register')
  expect(problems).toEqual([])
})
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('a tap on the map on the register\'s back wall opens the trail map', async ({ page }) => {
    const problems = await open(page, '/#register')
    const map = page.locator('#book .spot.map')
    await expect(map).toBeVisible({ timeout: 15_000 })
    const box = (await map.boundingBox())!
    expect(Math.min(box.width, box.height), 'room for a fingertip').toBeGreaterThan(44)
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.locator('#sheet .mapbox')).toBeVisible()
    expect(problems).toEqual([])
  })
})

// Round 10, H8: with all three routes done a small red flag is up on the register, on the map and on the box's post in
// the register's own scene; with two of them done it is not. The flag's reds are counted in the space it stands in,
// read off the canvas in the view's own pixels: over the box on the map (whose foot is where the trail to it ends),
// and at the top of the right-hand post up close.
const reds = (page: Page, where: 'map' | 'box') => page.evaluate(async (at) => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][] }
  const want = core.R.red!.map((k) => core.DAY[k]!.join())
  const api = window.__api as unknown as { view: () => [number, number]; trailAt: (p: string, s: number) => [number, number] }, S = (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1)
  const [w, h] = api.view()
  let [x0, y0, cw, ch] = [Math.round(w * 0.9), 0, Math.round(w * 0.1), Math.round(h * 0.3)]
  if (at === 'map') { const [fx, fy] = api.trailAt('register', 1); [x0, y0, cw, ch] = [Math.round(fx / S) - 4, Math.round(fy / S) - 34, 10, 8] }
  const copy = document.createElement('canvas'); copy.width = cw; copy.height = ch
  const g = copy.getContext('2d', { willReadFrequently: true })!
  g.drawImage(document.querySelector('#c') as HTMLCanvasElement, x0, y0, cw, ch, 0, 0, cw, ch)
  const d = g.getImageData(0, 0, cw, ch).data
  let n = 0; for (let p = 0; p < d.length; p += 4) if (want.includes(`${d[p]},${d[p + 1]},${d[p + 2]}`)) n++
  return n
}, where)
for (const [width, height] of [[1440, 900], [390, 844]] as [number, number][]) {
  test(`at ${width} by ${height} the register's red flag is up once all three routes are done, and not before`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const [done, up] of [['lake,stack', false], ['lake,stack,spires', true]] as [string, boolean][]) {
      const problems = await open(page, `/?arrive=0&seed=3&done=${done}`)
      await page.evaluate(() => (window.__api as unknown as { setTheme: (t: string) => void }).setTheme('light'))
      await atRest(page)
      const map = expect.poll(() => reds(page, 'map'), { message: `${done}, on the map` })
      if (up) await map.toBeGreaterThan(14); else await map.toBe(0)
      await page.keyboard.press('KeyR')
      await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 15_000 })
      const box = expect.poll(() => reds(page, 'box'), { message: `${done}, on the box` })
      if (up) await box.toBeGreaterThan(80); else await box.toBe(0)
      expect(problems).toEqual([])
    }
  })
}

// Round 10, C4: the keyboard's outline goes all the way round the book's slanted shape. The scene draws it, so it is
// read off the canvas: how many of the rows down each slanted side, and columns along the top and the foot, have the
// line's colour within a few pixels outside the book, as shares of them all.
const bookLine = (page: Page) => page.evaluate(() => {
  type Reg = { view: () => [number, number]; pages: () => { book: { x: number; y: number; w: number; h: number; top: [number, number] } } }
  const api = window.__api as unknown as Reg, [w, h] = api.view(), b = api.pages().book, copy = document.createElement('canvas')
  copy.width = w; copy.height = h
  const g = copy.getContext('2d', { willReadFrequently: true })!
  g.drawImage(document.querySelector('#c') as HTMLCanvasElement, 0, 0, w, h, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data, dark = document.documentElement.dataset.theme === 'dark'
  const lit = (x: number, y: number) => { const o = (Math.round(y) * w + Math.round(x)) * 4; return [d[o], d[o + 1], d[o + 2]].join() === (dark ? '255,224,138' : '244,208,72') }
  const near = (x: number, y: number, dx: number, dy: number) => [0, 1, 2, 3].some((k) => lit(x + dx * k, y + dy * k))
  const share = (n: number, on: (i: number) => boolean) => Array.from({ length: n }, (_, i) => on(i)).filter(Boolean).length / n
  const [l, r] = b.top
  return {
    left: share(b.h, (i) => near(b.x + l * (1 - i / b.h), b.y + i, -1, 0)), right: share(b.h, (i) => near(b.x + r + (b.w - r) * i / b.h, b.y + i, 1, 0)),
    top: share(Math.floor(r - l), (i) => near(b.x + l + i, b.y, 0, -1)), foot: share(Math.floor(b.w), (i) => near(b.x + i, b.y + b.h - 1, 0, 1)),
  }
})
for (const [width, height] of [[1440, 900], [390, 844]] as [number, number][]) {
  test(`at ${width} by ${height} the keyboard's outline follows the book's slanted sides, by Day and at Dusk`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/#register')
    const book = page.locator('#book .spot.open')
    await expect(book).toBeVisible({ timeout: 15_000 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => (window.__api as unknown as { setTheme: (t: string) => void }).setTheme(t), theme)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      // The light is still turning when the page's own colours change; the line is read once it has come to rest.
      await expect.poll(() => page.evaluate(() => (window.__api as unknown as { clock: () => { mix: number } }).clock().mix)).toBe(theme === 'dark' ? 1 : 0)
      await book.evaluate((e) => (e as HTMLElement).blur())
      await expect.poll(async () => Math.max(...Object.values(await bookLine(page))), { message: `${theme}, not focused` }).toBeLessThan(0.2)
      for (let i = 0; i < 20 && !(await book.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab')
      await expect(book).toBeFocused()
      for (const side of ['left', 'right', 'top', 'foot'] as const) await expect.poll(async () => (await bookLine(page))[side], { message: `${theme}, focused: ${side}` }).toBeGreaterThan(0.95)
    }
    expect(problems).toEqual([])
  })
}

// Round 10, C5: the arrows and W, A, S and D go from one thing to press to the next in the register and on the board,
// round and back again. They used to reach the route behind it: Left shut the box with its buttons still over it.
const focusOf = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement; return a.id || a.className })
test('the arrow keys go round the register and the conditions board, and leave its box open', async ({ page }) => {
  // Short enough that the board holds more than it shows.
  await page.setViewportSize({ width: 1440, height: 640 })
  const problems = await open(page, '/#register')
  const inBox = async () => { const i = (await info(page))!; return [i.route, i.p, i.running] }
  await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 15_000 })
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  const box = ['spot map', 'spot open', 'notice', 'book-x']
  for (const want of [...box, 'spot map']) { await page.keyboard.press('ArrowRight'); expect(await focusOf(page), 'Right').toBe(want) }
  for (const want of ['book-x', 'notice']) { await page.keyboard.press('ArrowLeft'); expect(await focusOf(page), 'Left').toBe(want) }
  for (const [key, want] of [['KeyA', 'spot open'], ['KeyD', 'notice'], ['ArrowUp', 'spot open'], ['ArrowDown', 'notice'], ['KeyW', 'spot open'], ['KeyS', 'notice']] as [string, string][]) { await page.keyboard.press(key); expect(await focusOf(page), key).toBe(want) }
  // Space with nothing focused does nothing: it used to swing the box's front open again.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.keyboard.press('Space')
  expect(await inBox()).toEqual(['register', 1, false])
  // The notice opens the board, where they go from Close through the lines the map can show, and Up and Down scroll it.
  await page.locator('#book .notice').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#sheet .board')).toBeVisible()
  await expect(page.locator('#close')).toBeFocused()
  const scrolled = () => page.locator('#sheet > section').evaluate((e) => e.scrollTop), text = () => page.evaluate(() => document.activeElement?.textContent)
  const y = await scrolled()
  await page.keyboard.press('ArrowDown')
  await expect.poll(scrolled).toBeGreaterThan(y)
  await expect(page.locator('#close')).toBeFocused()
  const lines = await page.locator('#sheet .told button').allInnerTexts()
  expect(lines.length).toBeGreaterThan(2)
  for (const want of [lines[0], lines[1]]) { await page.keyboard.press('ArrowRight'); expect(await text()).toBe(want) }
  await page.keyboard.press('ArrowLeft'); expect(await text()).toBe(lines[0])
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); expect(await text()).toBe(lines.at(-1))
  await page.keyboard.press('Escape')
  await expect(page.locator('#book .notice')).toBeFocused()
  expect(await inBox()).toEqual(['register', 1, false])
  expect(problems).toEqual([])
})

test('in the open book the arrow keys scroll a long page, go from page to page, and stay in a field', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const problems = await open(page, '/#register')
  await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 15_000 })
  await page.locator('#book .spot.open').focus()
  await page.keyboard.press('Enter')
  const left = page.locator('#book .page.left.long'), right = page.locator('#book .page.right.long')
  await expect(right).toBeVisible()
  await expect(page.locator('#book-x')).toBeFocused()
  await page.keyboard.press('ArrowRight'); await expect(left).toBeFocused()
  await page.keyboard.press('ArrowRight'); await expect(right).toBeFocused()
  await page.keyboard.press('ArrowDown')
  // A page rests with a paragraph at its top, the first a few pixels down.
  await expect.poll(() => right.evaluate((e) => e.scrollTop)).toBeGreaterThan(12)
  await expect(right).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => right.evaluate((e) => e.scrollTop)).toBeLessThan(6)
  await page.keyboard.press('ArrowLeft'); await expect(left).toBeFocused()
  // Once it may be signed, the arrows and the letters in a field are the field's.
  await page.goto(`${origin}/?done=lake,stack,spires#register`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.locator('#book .spot.open').click({ timeout: 15_000 })
  const name = page.locator('#book input.field')
  await name.focus()
  await page.keyboard.type('Sad')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('w')
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Sawd')
  expect((await info(page))!.p).toBe(1)
  expect(problems).toEqual([])
})

// Round 8, F1: the register's box and the conditions board beside it are one thing to click on the map. Either
// end of it carries the register's name and opens the register's scene, where the notebook, the conditions
// and the map open from.
test('the register and the conditions board are one click target that opens the register', async ({ page }) => {
  const problems = await open(page, '/')
  await page.locator('#fork-x').click()
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('register')), { timeout: 15_000 }).not.toBeNull()
  expect(await page.evaluate(() => window.__api.hitAt('kiosk'))).toBeNull()
  const [x, y] = (await page.evaluate(() => window.__api.hitAt('register'))) as [number, number]
  const scale = await page.evaluate(() => (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1))
  // Its left end is the register's box, its right end the board: 44 map pixels across.
  for (const dx of [3, 40]) {
    await page.mouse.move(x + dx * scale, y + 12 * scale)
    await expect(page.locator('#tip')).toHaveText('Trail register')
  }
  await page.mouse.click(x + 40 * scale, y + 12 * scale)
  await expect(page.locator('#book')).toBeVisible({ timeout: 15_000 })
  for (const part of ['.spot.open', '.spot.map', '.notice']) await expect(page.locator('#book ' + part)).toBeVisible()
  expect(problems).toEqual([])
})

// Round 8, F2: the conditions board sorts what lives and happens here in two lists. Observed holds what has
// been on the screen this visit and Reported the rest, so each thing is in one of them and never in both.
test('the conditions board lists what has been seen as Observed and the rest as Reported', async ({ page }) => {
  const problems = await open(page, '/')
  type Seer = { __api: { saw: () => Set<string> } }
  const saw = (name: string) => page.evaluate((n) => (window as unknown as Seer).__api.saw().has(n), name)
  // The two cats live at the kiosk, in the first view. The forest's owl is a scene away, and the cap cloud
  // that forms on Mount Monolith in the first seconds is across the map until the view goes there.
  await expect.poll(() => saw('cats'), { timeout: 15_000 }).toBe(true)
  expect(await saw('lens')).toBe(false)
  expect(await saw('owl')).toBe(false)
  await page.evaluate(() => window.__api.showEvent('lens'))
  await expect.poll(() => saw('lens'), { timeout: 20_000 }).toBe(true)
  await page.evaluate(() => { location.hash = 'kiosk' })
  const seen = page.locator('#sheet .board .seen'), told = page.locator('#sheet .board .told')
  await expect(seen.locator('dt')).toHaveText('Observed')
  await expect(told.locator('dt')).toHaveText('Reported')
  await expect(seen.locator('li').filter({ hasText: 'Two cats at this kiosk' })).toHaveCount(1)
  await expect(seen.locator('li').filter({ hasText: /cap cloud/i })).toHaveCount(1)
  await expect(told.locator('li').filter({ hasText: /cap cloud/i })).toHaveCount(0)
  await expect(told.locator('li').filter({ hasText: 'An owl in the forest' })).toHaveCount(1)
  await expect(seen.locator('li').filter({ hasText: /owl/i })).toHaveCount(0)
  expect(problems).toEqual([])
})

// The trail conditions and the trail register are one place (round 6, note 23): C opens the board over the
// register box, Escape puts the board away, and the notice on the box's back wall brings it back.
test('C opens the trail conditions over the register, and its notice opens them again', async ({ page }) => {
  const problems = await open(page, '/')
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet .board')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  const notice = page.locator('#book .notice')
  await expect(notice).toBeVisible({ timeout: 10_000 })
  await notice.click()
  await expect(page.locator('#sheet .board')).toBeVisible()
  await page.waitForTimeout(1000)
  expect(await axe(page).then(found)).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, H9: a tap on a line under Reported closes the board and moves the view to where that thing lives
// or happens, and starts nothing. The board is up in the register's scene, so the tap goes back out to the map first.
test('a tap on a reported line closes the board and moves the view there, without starting anything', async ({ page }) => {
  type Board = { __api: { saw: () => Set<string>; scene: () => string } }
  const problems = await open(page, '/')
  const view = async () => (await info(page))?.o ?? null
  const before = await view()
  await page.evaluate(() => { location.hash = 'kiosk' })
  await expect.poll(() => page.evaluate(() => (window as unknown as Board).__api.scene()), { timeout: 15_000 }).toBe('register')
  const told = page.locator('#sheet .board .told')
  // The map knows a place for every reported line, so every one is a button.
  await expect(told.locator('li button').first()).toBeVisible()
  expect(await told.locator('li button').count()).toBe(await told.locator('li').count())
  // The Spires' line: the board closes, the map comes back and the view goes up to the Spires.
  await told.locator('li button').filter({ hasText: /at Sideproject Spires/ }).click()
  await expect(page.locator('#sheet')).toBeHidden()
  await expect.poll(() => page.evaluate(() => (window as unknown as Board).__api.scene()), { timeout: 15_000 }).toBe('world')
  await expect.poll(async () => { const o = await view(); return o && before ? before.y - o.y : 0 }, { timeout: 10_000 }).toBeGreaterThan(100)
  // Nothing was started: none of the line's events has been on the screen (the first comes 26 seconds in).
  for (const id of ['rockfall', 'calve', 'pair']) expect(await page.evaluate((k) => (window as unknown as Board).__api.saw().has(k), id), id).toBe(false)
  expect(problems).toEqual([])
})

// Round 8, H10: a thing counts as observed only when it is clear of the page's own panels.
test('a thing behind one of the page\'s panels does not count as observed', async ({ page }) => {
  type Cover = { __api: { coveredAt: (x: number, y: number) => boolean; saw: () => Set<string>; trigger: (id: string) => boolean; showEvent: (id: string) => number } }
  const problems = await open(page, '/')
  const covered = (x: number, y: number) => page.evaluate(([a, b]) => (window as unknown as Cover).__api.coveredAt(a ?? 0, b ?? 0), [x, y])
  const seen = (id: string) => page.evaluate((k) => (window as unknown as Cover).__api.saw().has(k), id)
  const start = (id: string) => page.evaluate((k) => { const w = window as unknown as Cover; w.__api.showEvent(k); return w.__api.trigger(k) }, id)
  // The junction's placard covers its own part of the view, and the middle of the view is clear.
  const box = await page.locator('#fork .placard').boundingBox()
  const size = page.viewportSize()
  if (!box || !size) throw new Error('the junction\'s placard is not on the page')
  const mid: [number, number] = [size.width / 2, size.height / 2 - 40]
  await expect.poll(() => covered(box.x + box.width / 2, box.y + box.height / 2), { timeout: 5_000 }).toBe(true)
  expect(await covered(...mid)).toBe(false)
  // With the Keys sheet up nothing behind it counts: a rockfall in the middle of the view comes and goes unobserved.
  await page.keyboard.press('KeyK')
  await expect(page.locator('#sheet')).toBeVisible()
  await expect.poll(() => covered(...mid), { timeout: 5_000 }).toBe(true)
  expect(await start('rockfall')).toBe(true)
  await page.waitForTimeout(7500)
  expect(await seen('rockfall')).toBe(false)
  // The sheet closed, the next one is observed.
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect.poll(() => covered(...mid), { timeout: 5_000 }).toBe(false)
  expect(await start('rockfall')).toBe(true)
  await expect.poll(() => seen('rockfall'), { timeout: 10_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, L13 on the board: the roped pair at camp are a line of their own. Their line under Reported sends the view
// to base camp's place on the map and starts nothing; at camp a party behind a sheet is not observed, and one in the
// clear is, and its line moves to Observed.
test('the roped pair at camp are a line on the board, observed only when clear of the panels', async ({ page }) => {
  test.setTimeout(90_000)
  type Camp = { __api: { saw: () => Set<string>; scene: () => string; trigger: (n: string) => boolean; setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> } }
  const problems = await open(page, '/?arrive=0')
  const seen = () => page.evaluate(() => (window as unknown as Camp).__api.saw().has('climbers'))
  const scene = () => page.evaluate(() => (window as unknown as Camp).__api.scene())
  // The line as the board writes it: who, then where, with a capital.
  const text = await page.evaluate(async () => {
    const { W } = (await import(new URL('./words.js', location.origin).href)) as { W: { UI: { kiosk: { sightings: { who: Record<string, string>; where?: string }[] } } } }
    const s = W.UI.kiosk.sightings.find((l) => 'climbers' in l.who)
    const line = s ? [s.who.climbers, s.where].filter(Boolean).join(' ') : ''
    return line.charAt(0).toUpperCase() + line.slice(1)
  })
  expect(text, 'the pair have a line under kiosk.sightings').not.toBe('')
  const view = async () => (await info(page))?.o ?? null
  const before = await view()
  // The board as the register's scene shows it, so the tap goes back out to the map first.
  await page.evaluate(() => { location.hash = 'kiosk' })
  await expect.poll(scene, { timeout: 15_000 }).toBe('register')
  const told = page.locator('#sheet .board .told li button').filter({ hasText: text })
  await expect(told).toHaveCount(1)
  await told.click()
  await expect(page.locator('#sheet')).toBeHidden()
  await expect.poll(scene, { timeout: 15_000 }).toBe('world')
  await expect.poll(async () => { const o = await view(); return o && before ? before.y - o.y : 0 }, { timeout: 10_000 }).toBeGreaterThan(100)
  expect(await seen(), 'nothing is observed of the pair on the map').toBe(false)
  // At camp with the Keys sheet over the whole view, a party sent up a tower is not observed.
  await page.keyboard.press('KeyK')
  await expect(page.locator('#sheet')).toBeVisible()
  await page.evaluate(async () => { const a = (window as unknown as Camp).__api; await a.setRoute('spires'); await a.scrub(0.99) })
  await expect.poll(scene, { timeout: 15_000 }).toBe('camp')
  await expect.poll(() => page.evaluate(() => (window as unknown as Camp).__api.trigger('climbers')), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(3000)
  expect(await seen(), 'a party behind the sheet').toBe(false)
  // The sheet put away, the party on the wall is observed, and the board has it under Observed.
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect.poll(seen, { timeout: 10_000 }).toBe(true)
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet .board .seen li').filter({ hasText: text })).toHaveCount(1)
  await expect(page.locator('#sheet .board .told li').filter({ hasText: text })).toHaveCount(0)
  expect(problems).toEqual([])
})

// Round 8, K6: the panels' rectangles, where the game asks whether a thing is clear of them (H10), are in the view's
// pixels, so they are worked out again when the pixel size changes. The canvas is kept as large as the widest view
// so far, so after a zoom out and back in it reaches past the window, and its size says nothing of the view's pixels.
test('the panels cover the same part of the view after a zoom out and back in', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.keyboard.press('Minus')
  await atRest(page)
  await page.keyboard.press('Equal')
  await atRest(page)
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

// Round 8, H11: the notice in the register's scene says how much of the board has been observed, under the
// checklist's count, and all of its lines fit on the card on a desktop and on a phone.
test('the register\'s notice counts what has been observed, and its lines fit the card', async ({ page }) => {
  type Board = { __api: { saw: () => Set<string> } }
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size)
    const problems = await open(page, '/')
    await page.keyboard.press('KeyC')
    await expect(page.locator('#sheet .board')).toBeVisible()
    await page.keyboard.press('Escape')
    const notice = page.locator('#book .notice')
    await expect(notice).toBeVisible({ timeout: 10_000 })
    const lines = notice.locator('span')
    await expect(lines).toHaveCount(3)
    await expect(lines.nth(1)).toHaveText(/^Field checklist: \d+ of \d+ found$/)
    const count = /^(\d+) of (\d+) observed$/.exec(await lines.nth(2).innerText())
    expect(count, 'the count line').not.toBeNull()
    // One thing for every name on the board, and those of them the game has reported are the observed ones
    // (it also reports a few that the board does not list, the ravens over the meadow for one).
    const [n, of] = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.origin).href) as { W: { UI: { kiosk: { sightings: { who: Record<string, string> }[] } } } }
      const names = W.UI.kiosk.sightings.flatMap((s) => Object.keys(s.who)), saw = (window as unknown as Board).__api.saw()
      return [names.filter((k) => saw.has(k)).length, names.length]
    })
    expect([Number(count?.[1]), Number(count?.[2])]).toEqual([n, of])
    expect(of).toBeGreaterThan(40)
    // Nothing is cut off: the card is as tall as its words.
    expect(await notice.evaluate((n) => n.scrollHeight - n.clientHeight), 'words cut off at ' + size.width).toBeLessThanOrEqual(0)
    expect(problems).toEqual([])
  }
})

// Round 8, H12: the pointer on either the register's box or the board lights the one outline round both, and
// it goes out when the pointer leaves the pair.
test('the pointer on the register or the board lights one outline round both', async ({ page }) => {
  type Pair = { __pair: () => number }
  const problems = await open(page, '/')
  await page.locator('#fork-x').click()
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('register')), { timeout: 15_000 }).not.toBeNull()
  const [x, y] = (await page.evaluate(() => window.__api.hitAt('register'))) as [number, number]
  const scale = await page.evaluate(() => (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1))
  const lit = () => page.evaluate(() => (window as unknown as Pair).__pair())
  expect(await lit()).toBe(0)
  for (const dx of [3, 40]) {
    await page.mouse.move(x + dx * scale, y + 12 * scale)
    await expect.poll(lit, { timeout: 5_000 }).toBeGreaterThan(0.9)
    await page.mouse.move(x - 30 * scale, y - 30 * scale)
    await expect.poll(lit, { timeout: 5_000 }).toBeLessThan(0.1)
  }
  expect(problems).toEqual([])
})

// The words the register and the trail map show, read from the page's own tables (content.js shapes words.js).
type Said = { cleared: string; clear: string; open: string; lake: string; signed: string; thanks: string; allDone: string; camp: string; bluebird: string }
const said = (page: Page) => page.evaluate(async () => {
  type UI = { UI: { map: { cleared: string; clear: string; lake: [string] }; kiosk: { open: string }; register: { signed: string; thanks: string }; allDone: string }; CARDS: Record<string, { title: string }>; PROJECTS: Record<string, { name: string }> }
  const { UI, CARDS, PROJECTS } = (await import(new URL('./content.js', location.origin).href)) as UI
  return { cleared: UI.map.cleared, clear: UI.map.clear, open: UI.kiosk.open, lake: UI.map.lake[0], signed: UI.register.signed, thanks: UI.register.thanks, allDone: UI.allDone, camp: CARDS['base-camp']?.title ?? '', bluebird: PROJECTS.bluebird?.name ?? '' } satisfies Said
})
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key)

// Round 8, K5: Clear my flags on the trail map clears the finished routes, the finds, the cairn and the note that the
// register is open, so a visitor can start over; the entry they signed in the register is their own words and stays.
// The pikas' haystacks (round 9, G4) start over with the cairn.
test('Clear my flags clears the routes, the finds, the cairn and the all-done note, and keeps a signed entry', async ({ page }) => {
  const entry = JSON.stringify([{ name: 'Mel', note: 'Fine trail', date: '2026-12-01' }])
  await page.addInitScript((mine) => {
    if (localStorage.getItem('trailhead.done') !== null) return
    localStorage.setItem('trailhead.done', JSON.stringify({ lake: true, stack: true, spires: true, 'spire:bluebird': true }))
    localStorage.setItem('trailhead.found', JSON.stringify({ kiosk: 1, offroute: 1 }))
    localStorage.setItem('trailhead.cairn', '3')
    localStorage.setItem('trailhead.hay', JSON.stringify({ larches: 4 }))
    localStorage.setItem('trailhead.told', '1')
    localStorage.setItem('trailhead.register', mine)
  }, entry)
  const problems = await open(page, '/?arrive=0')
  const w = await said(page)
  // The places he has finished carry a flag on their name tags on the map.
  await expect.poll(() => page.locator('#names .name.done').count(), { timeout: 15_000 }).toBeGreaterThan(0)
  await page.locator('#b-map').click()
  await page.locator('#sheet .side .plank', { hasText: w.clear }).click()
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(page.locator('#toast')).toHaveText(w.cleared)
  expect(JSON.parse((await stored(page, 'trailhead.done')) ?? '{}')).toEqual({})
  for (const key of ['trailhead.found', 'trailhead.cairn', 'trailhead.hay', 'trailhead.told']) expect(await stored(page, key), key).toBeNull()
  expect(await stored(page, 'trailhead.register')).toBe(entry)
  await expect(page.locator('#names .name.done')).toHaveCount(0)
  // The board says the lake is open again, and nothing on its checklist is found.
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet .board')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#sheet .board > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${w.lake}$`) }) }).locator('dd')).toHaveText(w.open)
  // Opening the board is itself a find, the only one now.
  await expect(page.locator('#sheet .checks li.got')).toHaveCount(1)
  expect(Object.keys(JSON.parse((await stored(page, 'trailhead.found')) ?? '{}'))).toEqual(['kiosk'])
  expect(problems).toEqual([])
})

// Round 8, K5: the register is the reward for finishing all three. Until then its left-hand page is TJ's list of what
// is still to do; after, it is a form, typing in it is not taken for the game's keys (an M would open the trail map,
// an F photo mode), an empty field does not sign, and the entry is kept in the browser and waits on the right-hand
// page for TJ. Opened again, the page thanks the visitor instead of asking again.
test('the register is signed once all three are done, and the entry stays', async ({ page }) => {
  const problems = await open(page, '/#register')
  const w = await said(page)
  const left = page.locator('#book .page.left'), right = page.locator('#book .page.right')
  const book = async () => { await page.locator('#book .spot.open').click({ timeout: 15_000 }); await expect(right).toBeVisible() }
  await book()
  await expect(left.locator('.todo')).toHaveCount(3)
  await expect(left.locator('.todo .box')).toHaveCount(3)
  await expect(left.locator('.field')).toHaveCount(0)
  await page.goto(`${origin}/?done=lake,stack,spires#register`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await book()
  const name = left.locator('input.field'), note = left.locator('textarea.field'), sign = left.locator('button[type="submit"]')
  await expect(name).toBeVisible()
  await expect(note).toBeVisible()
  // Empty, it does not sign.
  await sign.click()
  await name.pressSequentially('Mel')
  await expect(page.locator('#sheet')).toBeHidden()
  await sign.click()
  expect(await stored(page, 'trailhead.register')).toBeNull()
  await note.pressSequentially('Fine trail')
  await expect(page.locator('#sheet')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.classList.contains('photo'))).toBe(false)
  await expect(name).toHaveValue('Mel')
  await expect(note).toHaveValue('Fine trail')
  await sign.click()
  await expect(page.locator('#toast')).toHaveText(w.signed)
  expect(JSON.parse((await stored(page, 'trailhead.register')) ?? '[]')).toEqual([expect.objectContaining({ name: 'Mel', note: 'Fine trail' })])
  const mine = right.locator('.hand').filter({ has: page.locator('.who', { hasText: /^Mel$/ }) })
  await expect(mine).toHaveCount(1)
  await expect(mine.locator('.pending')).toHaveCount(1)
  await expect(left).toContainText(w.thanks)
  await expect(left.locator('.field')).toHaveCount(0)
  // Another visit: the page thanks them, and the entry is still waiting on the right.
  await page.reload()
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await book()
  await expect(left).toContainText(w.thanks)
  await expect(left.locator('.field')).toHaveCount(0)
  await expect(right.locator('.hand').filter({ has: page.locator('.who', { hasText: /^Mel$/ }) }).locator('.pending')).toHaveCount(1)
  expect(problems).toEqual([])
})

// Round 8, K5: finishing the last of the three tells the visitor once that the register is theirs to sign, and keeps
// that it has told them (trailhead.told), so finishing again on another visit says nothing; after Clear my flags it
// is told again. A Spires summit is finished by stepping past it with the arrow key, as the keyboard does. Each telling
// comes with the unlock sound, asked for once (window.__sfx, the effects asked for, with the sound on or off).
test('finishing all three says so once, and again after Clear my flags', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => { if (localStorage.getItem('trailhead.done') === null) localStorage.setItem('trailhead.done', JSON.stringify({ lake: true, stack: true })) })
  const problems = await open(page, '/#sideproject-spires/bluebird')
  const unlocks = () => page.evaluate(() => ((window as unknown as { __sfx: string[] }).__sfx).filter((n) => n === 'unlock').length)
  const w = await said(page)
  const finish = async () => {
    await expect(page.locator('#card-title')).toHaveText(w.bluebird, { timeout: 20_000 })
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('#card-title')).toHaveText(w.camp, { timeout: 20_000 })
    expect(JSON.parse((await stored(page, 'trailhead.done')) ?? '{}')).toMatchObject({ 'spire:bluebird': true, spires: true })
  }
  await finish()
  await expect(page.locator('#toast')).toHaveText(w.allDone)
  expect(await stored(page, 'trailhead.told')).toBe('1')
  expect(await unlocks(), 'the unlock sound').toBe(1)
  // Another visit, finished again: nothing is said.
  await page.reload()
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.evaluate(() => { location.hash = 'sideproject-spires/bluebird' })
  await finish()
  await page.waitForTimeout(500)
  await expect(page.locator('#toast')).not.toHaveText(w.allDone)
  expect(await unlocks(), 'the unlock sound on the next visit').toBe(0)
  // Cleared, and all three finished again: it is said again.
  await page.locator('#b-map').click()
  await page.locator('#sheet .side .plank', { hasText: w.clear }).click()
  await expect(page.locator('#toast')).toHaveText(w.cleared)
  expect(await stored(page, 'trailhead.told')).toBeNull()
  await page.evaluate(() => (window.__api as unknown as { mark: (l: string[]) => void }).mark(['lake', 'stack']))
  await page.evaluate(() => { location.hash = 'sideproject-spires/bluebird' })
  await finish()
  await expect(page.locator('#toast')).toHaveText(w.allDone)
  expect(await stored(page, 'trailhead.told')).toBe('1')
  expect(await unlocks(), 'the unlock sound').toBe(1)
  expect(problems).toEqual([])
})

// Round 8, K5: every line of the conditions board can move from Reported to Observed (web/ENGINE.md: a thing that is
// never reported stays under Reported for good). Each name under kiosk.sightings is shown as a visitor would come to
// see it: a timed event is started where its button sends the view, anything else is looked at where the board's own
// line sends the view, the owl, the pika and the foxfire in their scenes, and the Dusk names after the light has
// turned. Chromium only: it is the one engine whose board this proves, and it takes a couple of minutes.
test('every line of the board can become Observed', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one engine is enough to show every name can be reported; the others run the board\'s own tests')
  test.setTimeout(300_000)
  type Board = { __api: { saw: () => Set<string>; showPlace: (k: string[]) => boolean; showEvent: (n: string) => number; trigger: (n: string) => boolean; spawn: (k: string, i: number | 'all') => boolean; setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> | void; jumpTo: (n: string) => Promise<boolean>; zoom: (d: number) => boolean; setTheme: (t: string) => void; setClock: (c: { t?: number }) => void; scene: () => string; can: (n: string) => boolean; progress: () => number; setSpeed: (k: number) => void } }
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const lines = await page.evaluate(async () => {
    const { W } = (await import(new URL('./words.js', location.origin).href)) as { W: { UI: { kiosk: { sightings: { lead?: string; who: Record<string, string> }[] } } } }
    return W.UI.kiosk.sightings.flatMap((s) => Object.keys(s.who).map((k): [string, boolean] => [k, !!s.lead]))
  })
  expect(lines.length).toBeGreaterThan(40)
  const seen = (n: string) => page.evaluate((k) => (window as unknown as Board).__api.saw().has(k), n)
  // Back on the map, once the round window has opened on it (a start asked for during the cut does nothing).
  const map = async () => { await page.evaluate(() => (window as unknown as Board).__api.setRoute('lake')); await expect.poll(() => page.evaluate(() => { const a = (window as unknown as Board).__api; return a.scene() === 'world' && a.can('tumble') }), { timeout: 15_000 }).toBe(true) }
  // The ways a name is shown that are not the board's own line or its event's button.
  const ways: Record<string, () => Promise<unknown>> = {
    // The orca pod's button is its event's, and the pod swims for 40 seconds before it passes the view: at eight times the
    // game's speed until it is seen.
    orca: () => page.evaluate(async () => { const a = (window as unknown as Board).__api; a.setSpeed(8); await new Promise((r) => setTimeout(r, a.showEvent('orcas'))); a.trigger('orcas') }),
    // The second bear family lives only on some draws of the homes: the debug panel's spawn puts it on the map.
    bear2: () => page.evaluate(() => { const a = (window as unknown as Board).__api; a.spawn('bear', 'all'); a.showPlace(['bear2']) }),
    // The bluebird keeps its sign only while the map's weather is clear (round 10, D7): the sky is cleared first.
    bluebird: () => page.evaluate(() => { const a = (window as unknown as Board).__api; a.trigger('clear'); a.showPlace(['bluebird']) }),
    // Dust devils turn only at midday.
    devil: () => page.evaluate(async () => { const a = (window as unknown as Board).__api; a.setClock({ t: 120 }); await new Promise((r) => setTimeout(r, 300 + a.showEvent('devil'))); a.trigger('devil') }),
    // The owl sits in the hollow of Infinite Loop, which only the left arm of both signs reaches.
    owl: () => page.evaluate(() => window.__api.toTrail('loop', 0.45)),
    // The foxfire's log lies by the Trail In, past the About TJ sign.
    foxfire: () => page.evaluate(() => window.__api.toTrail('in', 0.75)),
    // The pika bolts as he comes up and comes back when he is well away: he is moved along the larch basin until it shows.
    pika: async () => {
      await page.evaluate(() => (window as unknown as Board).__api.jumpTo('larches'))
      const p0 = await page.evaluate(() => (window as unknown as Board).__api.progress())
      for (let k = 0; k < 12 && !(await seen('pika')); k++) { await page.evaluate((p) => (window as unknown as Board).__api.scrub(p), p0 + k * 0.01); await page.waitForTimeout(1500) }
    },
    // The roped pair are seen only from base camp: a party is sent up a tower there.
    climbers: () => page.evaluate(async () => { const a = (window as unknown as Board).__api; await a.jumpTo('camp'); for (let k = 0; k < 40 && !a.trigger('climbers'); k++) await new Promise((r) => setTimeout(r, 250)) }),
    // The alpenglow comes as the light turns, on peaks a wide view shows.
    alpenglow: () => page.evaluate(() => { const a = (window as unknown as Board).__api; for (let i = 0; i < 6; i++) a.zoom(-1); a.setTheme('dark') }),
  }
  const missed: string[] = []
  // By Day first, the devil last as it moves the clock to midday; then the light turns, the alpenglow first.
  const day = lines.filter(([, dusk]) => !dusk).map(([k]) => k).sort((a, b) => +(a === 'devil') - +(b === 'devil'))
  const dusk = lines.filter(([, d]) => d).map(([k]) => k).sort((a, b) => +(b === 'alpenglow') - +(a === 'alpenglow'))
  for (const name of [...day, ...dusk]) {
    if (!(await seen(name))) {
      const way = ways[name]
      if (way) await way()
      else await page.evaluate(async (n) => { const a = (window as unknown as Board).__api, ms = a.showEvent(n); await new Promise((r) => setTimeout(r, ms)); if (!a.trigger(n)) a.showPlace([n]) }, name)
      // A name not seen in time is noted and the rest are tried, so one run names every line that never moves.
      try { await expect.poll(() => seen(name), { timeout: 20_000 }).toBe(true) } catch (e) { missed.push(e instanceof Error ? name : String(e)) }
      if (name === 'orca') await page.evaluate(() => (window as unknown as Board).__api.setSpeed(1))
    }
    // The light is turned for the rest of the Dusk names whether or not the alpenglow still needed showing. The clock runs by
    // itself from mid afternoon (pixel.js: FIRST, SUNSET), so a run slow enough to reach its own sunset among the Day names can
    // have the alpenglow already, and its way above, which is what turns the light, is then passed over.
    if (name === 'alpenglow') await page.evaluate(() => (window as unknown as Board).__api.setTheme('dark'))
    if (['owl', 'foxfire', 'pika', 'climbers'].includes(name)) await map()
  }
  expect(missed, 'names never Observed').toEqual([])
  expect(problems).toEqual([])
})
