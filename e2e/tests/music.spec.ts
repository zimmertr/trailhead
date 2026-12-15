// The music and the sound (round 8, K1): the music menu, the sets of instruments and Auto, and
// the sound stopping while the page is out of sight.
import { type Page, expect, test } from '@playwright/test'
import { heard, open, axe, found } from './support.ts'

// One button for the music and the sound (round 6, note 29): the first click turns sound on if the
// browser has not, and after that it opens the menu, where Sound off is.
test('the music button opens its menu, and Sound off turns the sound off', async ({ page }) => {
  const problems = await open(page, '/')
  const button = page.locator('#b-track'), menu = page.locator('#music')
  await button.click()
  if (await menu.isHidden()) await button.click()
  await expect(menu).toBeVisible()
  // Auto and seven tunes, Auto and six sets of instruments, and Sound off.
  await expect(menu.getByRole('menuitemradio')).toHaveCount(16)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await button.click()
  await menu.getByRole('menuitemradio', { name: 'Sound off' }).click()
  await expect(menu).toBeHidden()
  await expect(button).toContainText('Sound off')
  expect(await axe(page).then(found)).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, E3: three more sets of instruments, each picked from the music menu and each playing the tune.
test('the three new sets of instruments can be picked and play', async ({ page, browserName }) => {
  const problems = await open(page, '/')
  const button = page.locator('#b-track'), menu = page.locator('#music')
  for (const name of ['Mallets', 'Quartet', 'Winds']) {
    await button.click()
    if (await menu.isHidden()) await button.click()
    await menu.getByRole('menuitemradio', { name, exact: true }).click()
    await expect(menu).toBeHidden()
    // Long enough for the scheduler to have played a bar of it through the set's voices.
    await page.waitForTimeout(1500)
    if (heard(browserName)) expect(await page.evaluate(() => window.__sound()), name).toBe(true)
    await button.click()
    await expect(menu.getByRole('menuitemradio', { name, exact: true })).toHaveAttribute('aria-checked', 'true')
    await page.keyboard.press('Escape')
  }
  expect(problems).toEqual([])
})

// The sound plays only while the page is in front (round 8, note 24): it stops when the window loses focus or
// the tab is hidden, and comes back when the visitor does. Sound that was never started stays off.
test('the sound stops while the page is out of sight and comes back with it', async ({ page, browserName }) => {
  test.skip(!heard(browserName), 'this engine plays no sound here, so there is nothing to stop')
  const problems = await open(page, '/')
  const sound = () => page.evaluate(() => window.__sound())
  const hide = (hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')) }, hidden)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  expect(await sound()).toBe(false)
  await page.locator('#b-track').click()
  await expect.poll(sound, { timeout: 5_000 }).toBe(true)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect.poll(sound, { timeout: 5_000 }).toBe(false)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect.poll(sound, { timeout: 5_000 }).toBe(true)
  await hide(true)
  await expect.poll(sound, { timeout: 5_000 }).toBe(false)
  await hide(false)
  await expect.poll(sound, { timeout: 5_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, H14: on Auto the music picks the instruments by the place as it picks the tune: winds in the
// rainforest, the quartet at the lake, mallets on the ridge and the music box at camp after Dusk. A set picked
// by hand stays until Auto is picked again.
test('on Auto the set of instruments follows the place, and a set picked by hand stays', async ({ page, browserName }) => {
  type Band = { __set: () => { name: string; auto: boolean; autoName: string }; __api: { jumpTo: (n: string) => Promise<boolean> } }
  const problems = await open(page, '/')
  const button = page.locator('#b-track'), menu = page.locator('#music')
  const playing = () => page.evaluate(() => (window as unknown as Band).__set().name)
  const go = (scene: string) => page.evaluate((n) => (window as unknown as Band).__api.jumpTo(n), scene)
  // The sound is started, so every change goes through the fade that a visitor hears.
  await button.click()
  if (await menu.isVisible()) await page.keyboard.press('Escape')
  if (heard(browserName)) await expect.poll(() => page.evaluate(() => window.__sound()), { timeout: 5_000 }).toBe(true)
  expect(await playing()).toBe('Console')
  for (const [scene, name] of [['forest', 'Winds'], ['lakeside', 'Quartet'], ['wall', 'Mallets'], ['camp', 'Console']] as [string, string][]) {
    expect(await go(scene), scene).toBe(true)
    await expect.poll(playing, { timeout: 8_000, message: scene }).toBe(name)
  }
  // Dusk at camp brings the music box, and Day takes it away again.
  const sky = page.locator('#b-dusk')
  while (!(await sky.innerText()).includes('Dusk')) await sky.click()
  await expect.poll(playing, { timeout: 8_000 }).toBe('Music box')
  while (!(await sky.innerText()).includes('Day')) await sky.click()
  await expect.poll(playing, { timeout: 8_000 }).toBe('Console')
  // The menu says so: the style's Auto entry is the checked one and names the place's set.
  await go('forest')
  await expect.poll(playing, { timeout: 8_000 }).toBe('Winds')
  await button.click()
  const autoStyle = menu.getByRole('menuitemradio', { name: 'Auto: Winds', exact: true })
  await expect(autoStyle).toHaveAttribute('aria-checked', 'true')
  // A set picked by hand stays through a change of place.
  // It comes in at the bottom of a fade, never in the middle of a bar (ENGINE.md, Music).
  await menu.getByRole('menuitemradio', { name: 'Handheld', exact: true }).click()
  await expect.poll(playing, { timeout: 8_000 }).toBe('Handheld')
  await go('lakeside')
  await page.waitForTimeout(2500)
  expect(await playing()).toBe('Handheld')
  // Auto again, and the lake's quartet is back.
  await button.click()
  await menu.getByRole('menuitemradio', { name: 'Auto: Quartet', exact: true }).click()
  await expect.poll(playing, { timeout: 8_000 }).toBe('Quartet')
  expect(problems).toEqual([])
})

// The music's words as the game has them: the tunes', the sets' and Sound off.
type Words = { tracks: string[]; sets: string[]; off: string; auto: string[] }
const words = (page: Page): Promise<Words> => page.evaluate(async (path) => {
  const c = (await import(path)) as { TRACK_NAMES: string[]; SET_NAMES: string[]; UI: { soundOff: string; auto: (name: string) => string } }
  return { tracks: c.TRACK_NAMES, sets: c.SET_NAMES, off: c.UI.soundOff, auto: c.TRACK_NAMES.map((n) => c.UI.auto(n)) }
}, `${new URL('/content.js', page.url()).href}`)
// Opens the music menu: the first click of a visit turns the sound on, and the next opens it.
const menuOpen = async (page: Page) => {
  const button = page.locator('#b-track'), menu = page.locator('#music')
  await button.click()
  if (await menu.isHidden()) await button.click()
  await expect(menu).toBeVisible()
  return menu
}
const reload = async (page: Page) => {
  await page.reload()
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
}

// Round 8, K5: a tune or a set picked by hand, and Sound off, are kept between visits (ENGINE.md, Music), and the
// clock is not: every visit starts on Auto.
test('the tune, the set and Sound off are kept between visits, and the clock is not', async ({ page }) => {
  const problems = await open(page, '/')
  const w = await words(page)
  // A tune and a set that are not the ones Auto plays at the Trailhead.
  const tune = w.tracks[2] ?? '', set = w.sets[3] ?? ''
  await (await menuOpen(page)).getByRole('menuitemradio', { name: tune, exact: true }).click()
  await (await menuOpen(page)).getByRole('menuitemradio', { name: set, exact: true }).click()
  await reload(page)
  let menu = await menuOpen(page)
  await expect(menu.getByRole('menuitemradio', { name: tune, exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(menu.getByRole('menuitemradio', { name: set, exact: true })).toHaveAttribute('aria-checked', 'true')
  // Sound off is kept.
  await menu.getByRole('menuitemradio', { name: w.off, exact: true }).click()
  await reload(page)
  await expect(page.locator('#b-track')).toContainText(w.off)
  // Auto for the tune (which turns the sound back on) and Auto for the set are kept too.
  menu = await menuOpen(page)
  await menu.getByRole('menuitemradio', { name: /^Auto: / }).first().click()
  menu = await menuOpen(page)
  await menu.getByRole('menuitemradio', { name: /^Auto: / }).nth(1).click()
  await reload(page)
  menu = await menuOpen(page)
  for (const k of [0, 1]) await expect(menu.getByRole('menuitemradio', { name: /^Auto: / }).nth(k)).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  // Dusk picked on the clock is not kept: the next visit is on Auto.
  type Clock = { __api: { clock: () => { mode: string } } }
  const mode = () => page.evaluate(() => (window as unknown as Clock).__api.clock().mode)
  while ((await mode()) !== 'dusk') await page.locator('#b-dusk').click()
  await reload(page)
  expect(await mode()).toBe('auto')
  expect(problems).toEqual([])
})

// Round 9, F1: the music menu has a slider for the music and one for the effects, which move with the keys and are
// kept between visits. __volume() is how loud each is, 0 to 1.
test('the music and the effects each have a slider, kept between visits', async ({ page }) => {
  const problems = await open(page, '/')
  const volume = () => page.evaluate(() => (window as unknown as { __volume: () => number[] }).__volume())
  let menu = await menuOpen(page)
  const sliders = menu.getByRole('slider')
  await expect(sliders).toHaveCount(2)
  for (const k of [0, 1]) await expect(sliders.nth(k)).toHaveValue('100')
  expect(await axe(page).then(found)).toEqual([])
  // The effects down to 30 from the keys: Home to the bottom, then six steps of 5 up.
  await sliders.nth(1).focus()
  await page.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  expect(await volume()).toEqual([1, 0.3])
  // The arrows up and down still move along the placard from a slider: up twice from the effects is Sound off.
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(menu.getByRole('menuitemradio', { name: 'Sound off' })).toBeFocused()
  await page.keyboard.press('Escape')
  await reload(page)
  expect(await volume()).toEqual([1, 0.3])
  menu = await menuOpen(page)
  await expect(menu.getByRole('slider').nth(1)).toHaveValue('30')
  expect(problems).toEqual([])
})

// Round 8, K5: the tune and the set change only at the bottom of a fade, never in the middle of a bar (ENGINE.md,
// Music). __set().lowAt is how loud the music was at the moment the tune last changed: a change of place fades it
// out first, and so does a tune picked by hand.
test('the music changes only at the bottom of a fade', async ({ page, browserName }) => {
  test.skip(!heard(browserName), 'this engine plays no sound here, so the music never fades')
  type Band = { __set: () => { lowAt: number | null }; __api: { jumpTo: (n: string) => Promise<boolean> } }
  const problems = await open(page, '/')
  const low = () => page.evaluate(() => (window as unknown as Band).__set().lowAt)
  const button = page.locator('#b-track')
  await button.click()
  await expect.poll(() => page.evaluate(() => window.__sound()), { timeout: 5_000 }).toBe(true)
  expect(await low()).toBeNull()
  // A change of place: the forest's tune.
  const before = await button.innerText()
  expect(await page.evaluate(() => (window as unknown as Band).__api.jumpTo('forest'))).toBe(true)
  await expect.poll(low, { timeout: 10_000 }).not.toBeNull()
  expect(await button.innerText()).not.toBe(before)
  const first = await low()
  expect(first).toBeLessThan(0.02)
  // A tune picked by hand, through the quick fade.
  const w = await words(page)
  const menu = await menuOpen(page)
  await menu.getByRole('menuitemradio', { name: w.tracks[0] ?? '', exact: true }).click()
  await expect(button).toContainText(w.tracks[0] ?? '')
  await expect.poll(low, { timeout: 5_000 }).not.toBe(first)
  expect(await low()).toBeLessThan(0.02)
  expect(problems).toEqual([])
})

// Round 8, K5: on Auto the tune follows the place (ENGINE.md, Music: PLACES in audio.js, the first tune of each
// place's list), a tune picked by hand plays and turns Sound off back on, and the music menu takes its keys.
test('on Auto the tune follows the place, a tune picked by hand plays, and the music menu takes its keys', async ({ page, browserName }) => {
  test.setTimeout(90_000)
  type Go = { __api: { jumpTo: (n: string) => Promise<boolean>; scene: () => string } }
  const problems = await open(page, '/')
  const w = await words(page)
  const button = page.locator('#b-track'), menu = page.locator('#music')
  await button.click()
  if (await menu.isVisible()) await page.keyboard.press('Escape')
  // Each place's own first tune; back on the map from a scene, the walk out's (Glissade).
  for (const [scene, k] of [['forest', 1], ['lakeside', 5], ['wall', 2], ['camp', 3], ['climb', 3], ['world', 6]] as [string, number][]) {
    expect(await page.evaluate((n) => (window as unknown as Go).__api.jumpTo(n), scene), scene).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Go).__api.scene()), { timeout: 15_000 }).toBe(scene)
    await expect(button, scene).toContainText(w.auto[k] ?? '')
  }
  // A tune by its name: the button names it, and it plays.
  await (await menuOpen(page)).getByRole('menuitemradio', { name: w.tracks[4] ?? '', exact: true }).click()
  await expect(button).toHaveText(w.tracks[4] ?? '')
  if (heard(browserName)) await expect.poll(() => page.evaluate(() => window.__sound()), { timeout: 5_000 }).toBe(true)
  // With Sound off, picking a tune turns the sound back on.
  await (await menuOpen(page)).getByRole('menuitemradio', { name: w.off, exact: true }).click()
  await expect(button).toHaveText(w.off)
  await (await menuOpen(page)).getByRole('menuitemradio', { name: w.tracks[0] ?? '', exact: true }).click()
  await expect(button).toHaveText(w.tracks[0] ?? '')
  await expect(button).toHaveAttribute('data-state', 'playing')
  // The menu's keys: the arrows move along it, Tab closes it and gives the button the focus back.
  await menuOpen(page)
  const focused = () => page.evaluate(() => document.activeElement?.textContent ?? '')
  const first = await focused()
  await page.keyboard.press('ArrowDown')
  expect(await focused()).not.toBe(first)
  await page.keyboard.press('ArrowUp')
  expect(await focused()).toBe(first)
  await page.keyboard.press('Tab')
  await expect(menu).toBeHidden()
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('b-track')
  // A click anywhere else closes it too: beside the menu, level with its middle, which is outside it and its button
  // whatever size the engine draws the menu at.
  await menuOpen(page)
  const box = await menu.boundingBox()
  if (!box) throw new Error('the music menu is not on the page')
  const beside: [number, number] = [Math.max(8, box.x - 40), box.y + box.height / 2]
  await page.mouse.click(...beside)
  await expect(menu, `a click at ${beside.join(', ')} beside a menu at ${JSON.stringify(box)}`).toBeHidden()
  expect(problems).toEqual([])
})
