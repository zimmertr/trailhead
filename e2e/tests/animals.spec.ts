// Round 8, part L's animals: the hen's ducklings, the orca calf, the shorebirds on the low-tide flats and the
// marks of a whistle or a call.
import { expect, test } from '@playwright/test'
import { open } from './support.ts'

type Chick = { x: number; y: number; dir: number; wet: boolean }
type Duck = { st: string; x: number; y: number; wet: boolean }
type Lake = { __life: { ducks: () => Duck[]; brood: () => Chick[]; click: (t: number) => string }; __api: { showEvent: (id: string) => number; now: () => number } }

// L14: four ducklings on every visit, in a line behind the hen. They cannot fly, so while the pair is up they
// bunch on the water and wait, and when she is down they fall in behind her again.
test('four ducklings keep behind the hen, and bunch on the water while she flies', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/')
  const look = () => page.evaluate(() => { const w = window as unknown as Lake; return { brood: w.__life.brood(), hen: w.__life.ducks()[1] } })
  await page.evaluate(() => (window as unknown as Lake).__api.showEvent('ducks'))
  await page.waitForTimeout(3000)
  const before = await look()
  expect(before.brood).toHaveLength(4)
  expect(before.brood.every((c) => c.wet)).toBe(true)
  // Near her, and spread out behind her rather than piled up: one may paddle past another on its way to its
  // place, so the line is looked for over a few seconds.
  for (const c of before.brood) expect(Math.hypot(c.x - (before.hen?.x ?? 0), c.y - (before.hen?.y ?? 0))).toBeLessThan(45)
  const apart = (brood: Chick[]) => brood.every((a, i) => brood.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 7 || Math.abs(a.y - b.y) >= 3))
  await expect.poll(async () => apart((await look()).brood), { timeout: 10_000 }).toBe(true)
  expect(await page.evaluate(() => { const w = window as unknown as Lake; return w.__life.click(w.__api.now()) })).toBe('quack')
  // While she is up: still four on the water, close together.
  await page.waitForTimeout(5000)
  const up = await look()
  expect(up.hen?.st).toBe('fly')
  expect(up.brood.every((c) => c.wet)).toBe(true)
  const xs = up.brood.map((c) => c.x), ys = up.brood.map((c) => c.y)
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(18)
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(8)
  // Down again: they paddle back to her.
  await expect.poll(async () => { const { brood, hen } = await look(); return !!hen && hen.st !== 'fly' && brood.every((c) => c.wet && Math.hypot(c.x - hen.x, c.y - hen.y) < 45) }, { timeout: 30_000 }).toBe(true)
  expect(problems).toEqual([])
})
