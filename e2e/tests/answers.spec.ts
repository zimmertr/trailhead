// What answers on the map (round 8, L18 to L22): the outline round whatever answers a click, the ring where a
// line of the board sends the view, the walk on the register's map, the towers named from afar, and the
// junction's plank lit by the look round.
import { type Page, expect, test } from '@playwright/test'
import { open, info } from './support.ts'

type Lit = { __lit: () => { key: string; lit: number; drawn: boolean; signs: [number, number][]; lookout: [number, number] | null } }
type Herd = { __crit: { items: { x: number; y: number; walker?: boolean; gone?: boolean }[] } }
type Api = { setSpeed: (k: number) => void; showPlace: (keys: string[]) => boolean; showActor: (i: number) => number }
const lit = (page: Page) => page.evaluate(() => (window as unknown as Lit).__lit())
const speed = (page: Page, k: number) => page.evaluate((v) => (window.__api as unknown as Api).setSpeed(v), k)
// How many CSS pixels one pixel of the map takes now.
const scale = async (page: Page) => page.evaluate(() => (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1))

// Round 8, L18: the register's white outline goes round anything on the map that answers a click while the
// pointer is on it, and the tide pool, which is ground, takes a ring.
test('the pointer on a sign or an animal lights an outline round it, and the tide pool a ring', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const k = await scale(page), { VW, VH } = (await info(page)) as unknown as { VW: number; VH: number }
  // A sign well inside the view, clear of the bars along the top and the bottom.
  const signs = (await lit(page)).signs
  const i = signs.findIndex(([x, y]) => x > 20 && x < VW - 20 && y > 40 && y < VH - 60)
  expect(i, 'a sign in the opening view').toBeGreaterThanOrEqual(0)
  await page.mouse.move(signs[i][0] * k, signs[i][1] * k)
  await expect.poll(async () => { const l = await lit(page); return l.key === 'sign:' + i && l.drawn && l.lit > 0.9 }, { timeout: 5_000 }).toBe(true)
  // Off the map (onto the top bar), it goes out.
  await page.mouse.move(4, 4)
  await expect.poll(async () => (await lit(page)).lit, { timeout: 5_000 }).toBeLessThan(0.1)
  // An animal, held still by the paused clock so that it stays under the pointer, once the view has come to it.
  await speed(page, 0)
  const who = await page.evaluate(() => (window as unknown as Herd).__crit.items.findIndex((a) => !!a.walker && !a.gone))
  await page.evaluate((n) => (window.__api as unknown as Api).showActor(n), who)
  const where = () => page.evaluate((n) => {
    const v = window.__info as unknown as { S: number; VW: number; VH: number; o: { x: number; y: number } }, s = v.S / (window.devicePixelRatio || 1)
    const a = (window as unknown as Herd).__crit.items[n], x = a.x - v.o.x, y = a.y - 4 - v.o.y
    return x > 30 && x < v.VW - 30 && y > 50 && y < v.VH - 70 ? [x * s, y * s] : null
  }, who)
  await expect.poll(where, { timeout: 15_000 }).not.toBeNull()
  await page.waitForTimeout(1500)
  const at = (await where()) as [number, number]
  await page.mouse.move(at[0], at[1])
  await expect.poll(async () => { const l = await lit(page); return l.key === 'animal:' + who && l.drawn && l.lit > 0.9 }, { timeout: 5_000 }).toBe(true)
  // The tide pool at low water.
  await page.mouse.move(4, 4)
  await page.evaluate(() => window.__api.trigger('tide'))
  await speed(page, 8)
  await page.evaluate(() => (window.__api as unknown as Api).showPlace(['tide']))
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('pool')), { timeout: 30_000 }).not.toBeNull()
  await speed(page, 0)
  const pool = (await page.evaluate(() => window.__api.hitAt('pool'))) as [number, number]
  await page.mouse.move(pool[0] + 4, pool[1] + 4)
  await expect.poll(async () => { const l = await lit(page); return l.key === 'pool' && l.lit > 0.9 }, { timeout: 5_000 }).toBe(true)
  expect(problems).toEqual([])
})
