// The page round the canvas (round 8, L23 to L27): the card's button, the stop labels on a phone, the clock's
// button, photo mode and the release on the conditions board.
import { type Page, expect, test } from '@playwright/test'
import { open } from './support.ts'

type Clock = { mode: string; t: number }
const setClock = (page: Page, c: Partial<Clock>) => page.evaluate((c) => (window as unknown as { __api: { setClock: (c: Partial<Clock>) => void } }).__api.setClock(c), c)
// The clock's picture as the button shows it: sun or moon, how many pixels it has sunk, and the horizon.
const sky = (page: Page) => page.locator('#b-dusk .sky').evaluate((e) => ({ moon: e.classList.contains('moon'), sink: +(e as HTMLElement).style.getPropertyValue('--sink'), low: e.classList.contains('low') }))

// Round 8, L25: through the sunset the sun sinks under a horizon and the moon rises after it, the other way at
// sunrise. Held at Day or Dusk the button shows the whole picture, and under reduced motion it only ever jumps.
test('the clock button\'s sun sets and its moon rises with the world\'s clock, and is whole when held', async ({ page }) => {
  const problems = await open(page, '/?time=100')
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  // A quarter of the way into the 20 second sunset, then three quarters: half sunk, then the moon half up.
  await setClock(page, { t: 290 })
  await expect.poll(() => sky(page)).toMatchObject({ moon: false, low: true })
  expect((await sky(page)).sink).toBeGreaterThanOrEqual(3)
  expect((await sky(page)).sink).toBeLessThanOrEqual(5)
  await setClock(page, { t: 300 })
  await expect.poll(() => sky(page)).toMatchObject({ moon: true, low: true })
  expect((await sky(page)).sink).toBeLessThanOrEqual(3)
  await setClock(page, { t: 330 })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  // Day held in the middle of the sunset: the whole sun. Dusk held: the whole moon.
  await setClock(page, { t: 293, mode: 'day' })
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(problems).toEqual([])
})

test('under reduced motion the clock button jumps between the whole sun and the whole moon', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?time=293')
  await page.waitForTimeout(500)
  expect(await sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(problems).toEqual([])
  await page.close()
})
