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

type Calf = { x: number; y: number; room: number; mum: [number, number] | null }
type Pod = { __crit: { calf: (t: number) => Calf | null; podDoes: () => (string | null)[] }; __api: { trigger: (id: string) => boolean; now: () => number } }

// L15: a calf beside one cow, all through a pass, in water as deep as the shared rule asks of an orca (never in
// the shallows), farther out to sea than the lane its mother swims, and never one of the pod that breaches.
test('the orca calf keeps beside its mother in deep water through a whole pass', async ({ page }) => {
  const problems = await open(page, '/')
  expect(await page.evaluate(() => (window as unknown as Pod).__api.trigger('orcas'))).toBe(true)
  const pass = await page.evaluate(() => { const w = window as unknown as Pod, t0 = w.__api.now(); return Array.from({ length: 240 }, (_, k) => w.__crit.calf(t0 + k * 0.5)) })
  const there = pass.filter((c): c is Calf => c !== null)
  expect(there.length).toBeGreaterThan(100)
  for (const c of there) expect(c.room).toBeGreaterThanOrEqual(0)
  // Beside her: within a few body lengths of where she is.
  for (const c of there) if (c.mum) expect(Math.hypot(c.x - c.mum[0], c.y - c.mum[1])).toBeLessThan(16)
  // Four grown orcas still do the pod's things; the calf is not one of them.
  await page.waitForTimeout(500)
  expect((await page.evaluate(() => (window as unknown as Pod).__crit.podDoes())).length).toBeLessThanOrEqual(4)
  expect(problems).toEqual([])
})

type Bird = { home: number; pool: boolean; kind: string; x: number; y: number; down: boolean; room: number }
type Flats = {
  __crit: { shore: (t: number) => Bird[]; shoreHomes: () => { birds: number }[]; tideAt: (t: number) => number; pick: (wx: number, wy: number, ox: number, oy: number) => unknown }
  __api: { now: () => number; showEvent: (id: string) => number; spawnList: () => { kind: string; homes: string[] }[]; spawn: (kind: string, i: number | 'all') => boolean }
}

// L16: shorebirds feed on the flat the low water bares, beside the pools and the channels, apart from each other.
// They are scenery: no click finds them. They come with the low tide and are gone before the water is back.
test('shorebirds feed on the bared flat at low water, answer no click, and leave before the tide returns', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?homes=0&tide=40&arrive=0')
  await page.evaluate(() => (window as unknown as Flats).__api.showEvent('tide'))
  const look = () => page.evaluate(() => { const w = window as unknown as Flats, t = w.__api.now(); return { birds: w.__crit.shore(t), tide: w.__crit.tideAt(t) } })
  await expect.poll(async () => (await look()).birds.filter((b) => b.down).length, { timeout: 10_000 }).toBeGreaterThan(4)
  // Every one on the ground stands where the shared rule lets a bird that walks wet sand stand, and none on another.
  for (let k = 0; k < 8; k++) {
    const { birds } = await look()
    const down = birds.filter((b) => b.down)
    for (const b of down) expect(b.room, `${b.kind} at ${Math.round(b.x)}, ${Math.round(b.y)}`).toBeGreaterThanOrEqual(0)
    for (const [i, a] of down.entries()) for (const b of down.slice(i + 1)) if (a.home === b.home) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1.5)
    await page.waitForTimeout(500)
  }
  // No click finds one.
  const { birds } = await look()
  const hit = await page.evaluate((b) => { const w = window as unknown as Flats & { __info: { o: { x: number; y: number } } }; return b.map((p) => w.__crit.pick(p.x, p.y - 1, w.__info.o.x, w.__info.o.y)) }, birds.filter((b) => b.down))
  expect(hit.every((h) => h === null)).toBe(true)
  // The water comes back in: none is still on the sand once it is a third of the way in, and none while it is high.
  await expect.poll(async () => { const { birds, tide } = await look(); return tide < 0.6 && birds.every((b) => !b.down) }, { timeout: 60_000, intervals: [1000] }).toBe(true)
  for (let k = 0; k < 4; k++) { const { birds, tide } = await look(); if (tide < 0.8) expect(birds.filter((b) => b.down && b.room < 0)).toEqual([]); await page.waitForTimeout(500) }
  expect(problems).toEqual([])
})

test('the spawn menu puts shorebirds on every home and brings the low water', async ({ page }) => {
  const problems = await open(page, '/?tide=0&arrive=0')
  const kinds = await page.evaluate(() => (window as unknown as Flats).__api.spawnList().find((k) => k.kind === 'shore'))
  expect(kinds?.homes.length ?? 0).toBeGreaterThanOrEqual(2)
  expect(await page.evaluate(() => (window as unknown as Flats).__api.spawn('shore', 'all'))).toBe(true)
  expect((await page.evaluate(() => (window as unknown as Flats).__crit.shoreHomes())).every((h) => h.birds > 0)).toBe(true)
  await expect.poll(async () => page.evaluate(() => { const w = window as unknown as Flats; return w.__crit.shore(w.__api.now()).filter((b) => b.down).length }), { timeout: 20_000 }).toBeGreaterThan(4)
  expect(problems).toEqual([])
})
