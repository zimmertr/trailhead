// The scenes' part of round 8 (L8 to L13): the map's alpenglow at camp, on the walk to camp and in the larch
// basin, Mount Monolith over the forest's rim, the rainbow in the fall's spray, the glacier lilies, the ice
// axes and rope at camp, and the climbers on the wall.
import { type Page, expect, test } from '@playwright/test'
import { open } from './support.ts'

type Scenes = { __api: { scene: () => string; jumpTo: (n: string) => Promise<boolean>; saw: () => Set<string>; setTheme: (t: string) => void } }
const goTo = async (page: Page, scene: string) => {
  expect(await page.evaluate((n) => (window as unknown as Scenes).__api.jumpTo(n), scene)).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe(scene)
}
const sawGlow = (page: Page) => page.evaluate(() => (window as unknown as Scenes).__api.saw().has('alpenglow'))

// Round 8, L8: the light turning to Dusk with one of these scenes on screen starts the map's alpenglow, and the
// scene lights its summits with it, so the board has it as observed. By Day nothing glows.
for (const scene of ['camp', 'approach', 'larches']) {
  test(`the alpenglow lights the summits in ${scene} as the light turns`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await open(page, '/?arrive=0')
    await goTo(page, scene)
    await page.waitForTimeout(1500)
    expect(await sawGlow(page)).toBe(false)
    await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
    await expect.poll(() => sawGlow(page), { timeout: 15_000 }).toBe(true)
    expect(await page.evaluate(() => (window as unknown as Scenes).__api.scene())).toBe(scene)
    expect(problems).toEqual([])
  })
}
