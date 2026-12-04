// Light on the map (round 8, L1 to L7): the clock that starts in the afternoon, his headlamp, the ferry's
// windows, the sparkle in the sea, the mist over the bog, the rivers that run and the dust devil.
import { expect, test } from '@playwright/test'
import { open, watch } from './support.ts'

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
  // About 85 seconds of Day are left. Run the clock fast and the light turns by itself.
  expect(first.sunset - first.t).toBeGreaterThan(70)
  expect(first.sunset - first.t).toBeLessThan(90)
  await page.evaluate(() => (window as unknown as ClockApi).__api.setClock({ speed: 8 }))
  await expect.poll(async () => (await clockNow(page)).mix, { timeout: 30_000 }).toBe(1)
  expect((await clockNow(page)).hour).toBe('dusk')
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
  await expect.poll(async () => (await clockNow(page)).mix, { timeout: 10_000 }).toBe(1)
  expect((await clockNow(page)).mode).toBe('dusk')
  expect(problems).toEqual([])
})
