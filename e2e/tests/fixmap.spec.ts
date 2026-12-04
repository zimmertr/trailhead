// Round 8, K6: the second review's findings on the map's side, each held by a test.
import { type Page, expect, test } from '@playwright/test'
import { info, open } from './support.ts'

type View = { S: number; VW: number; VH: number }
type Lit = { key: string; lit: number; drawn: boolean; lifted: number[]; signs: [number, number][] }
type MapPage = { __lit: () => Lit; __api: { pickAt: (x: number, y: number) => string | null; look: (x: number, y: number) => void } }
const lit = (page: Page) => page.evaluate(() => (window as unknown as MapPage).__lit())
const pickAt = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => (window as unknown as MapPage).__api.pickAt(a ?? 0, b ?? 0), [x, y])
const view = async (page: Page) => (await info(page)) as unknown as View
// How many CSS pixels one of the view's pixels takes now.
const cssPer = async (page: Page) => (await view(page)).S / (await page.evaluate(() => window.devicePixelRatio || 1))

// The opening view with the junction sign put away, so the map is open under the mouse.
async function openMap(page: Page) {
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.waitForTimeout(1500)
  return problems
}
// A sign well inside the view, in CSS pixels, and its number.
async function signOnScreen(page: Page): Promise<[number, number, number]> {
  const v = await view(page), k = await cssPer(page), signs = (await lit(page)).signs
  const i = signs.findIndex(([x, y]) => x > 60 && x < v.VW - 60 && y > 60 && y < v.VH - 80)
  expect(i).toBeGreaterThanOrEqual(0)
  const [x, y] = signs[i] as [number, number]
  return [x * k, y * k, i]
}

// The outline asks every frame what is under the mouse (L18). A zoom changes the size of the view's pixels under a
// mouse that has not moved, so the point it asks about is worked out again for every frame from where the mouse is.
test('the outline stays on a sign through a wheel zoom with the mouse still', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).lit).toBeGreaterThan(0.9)
  expect((await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  // The wheel zooms in about the mouse, so the sign stays under it; the mouse itself does not move again.
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  expect((await view(page)).S).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe('sign:' + i)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(after.drawn).toBe(true)
  expect(problems).toEqual([])
})

test('the outline follows what is under the mouse through a zoom by the + key', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  // A sign brought to the middle of the view, where the key zooms about, so it is still under the mouse after.
  const v = await view(page), sign = (await lit(page)).signs.find(([sx, sy]) => sx > 60 && sx < v.VW - 60 && sy > 60 && sy < v.VH - 80) as [number, number]
  await page.evaluate(([dx, dy]) => (window as unknown as MapPage).__api.look(dx ?? 0, dy ?? 0), [sign[0] - v.VW / 2, sign[1] - v.VH / 2])
  await page.waitForTimeout(1500)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  await page.keyboard.press('Equal')
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  // Where the point kept from before the zoom would now fall is somewhere else, so the test can tell the two apart.
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe('sign:' + i)
  const under = await pickAt(page, x, y)
  expect(under).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe(under)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(problems).toEqual([])
})

// The destination under the mouse rises (D12a). It asks the same point, so it stays up through a zoom.
test('the destination under a still mouse stays lifted through a zoom', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openMap(page)
  const v = await view(page), k = await cssPer(page)
  // A spot on a destination whose point, were it kept from before the zoom (in view pixels, which grow by half
  // from a size of 2 to 3), would fall off that destination after it.
  let at: [number, number] | null = null, act: string | null = null
  for (let gy = 0.25; gy < 0.7 && !at; gy += 0.05) for (let gx = 0.1; gx < 0.72 && !at; gx += 0.04) {
    const x = Math.round(v.VW * gx * k), y = Math.round(v.VH * gy * k), here = await pickAt(page, x, y)
    if (!here || !here.startsWith('dest:')) continue
    const there = await pickAt(page, Math.round(x * 4 / 3), Math.round(y * 4 / 3))
    if (there !== here) { at = [x, y]; act = here }
  }
  expect(at).not.toBeNull()
  const [x, y] = at as [number, number]
  await page.mouse.move(x, y)
  await expect.poll(async () => Math.max(...(await lit(page)).lifted)).toBeGreaterThan(0.9)
  const up = (await lit(page)).lifted.findIndex((l) => l > 0.9)
  const S0 = v.S
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe(act)
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe(act)
  const after = (await lit(page)).lifted
  expect(after[up]).toBeGreaterThan(0.9)
  expect(after.filter((l, n) => n !== up).every((l) => l < 0.1)).toBe(true)
  expect(problems).toEqual([])
})
