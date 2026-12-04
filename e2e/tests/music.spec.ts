// The music and the sound (round 8, K1): the music menu, the sets of instruments and Auto, and
// the sound stopping while the page is out of sight.
import { expect, test } from '@playwright/test'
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
