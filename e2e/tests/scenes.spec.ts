// The scenes' part of round 8 (L8 to L13): the map's alpenglow at camp, on the walk to camp and in the larch
// basin, Mount Monolith over the forest's rim, the rainbow in the fall's spray, the glacier lilies, the ice
// axes and rope at camp, and the climbers on the wall.
import { type Page, expect, test } from '@playwright/test'
import { open, info, atRest, spotOf, toTrail } from './support.ts'

type Scenes = { __api: { scene: () => string; jumpTo: (n: string) => Promise<boolean>; saw: () => Set<string>; setTheme: (t: string) => void } }
const goTo = async (page: Page, scene: string) => {
  expect(await page.evaluate((n) => (window as unknown as Scenes).__api.jumpTo(n), scene)).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe(scene)
}
const sawGlow = (page: Page) => page.evaluate(() => (window as unknown as Scenes).__api.saw().has('alpenglow'))
// How far the light has turned to Dusk, 0 to 1.
const mixNow = (page: Page) => page.evaluate(() => (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix)
// The alpenglow's colours (ALPEN in world.js): the lit rock and snow go to the lamp's orange and the ochre, the rest
// and the far ranges to the snow's rose steps (round 8, K6). Each scene is counted in the ones its summits take from
// the glow alone, over the top of the view where they stand: the colours a scene has of its own there by Day or at
// Dusk (camp's snow, the larch basin's ochre badlands, the Spires' snow on the walk in) are left out, so with the glow
// painted nowhere each count is 0, and with it there are well over a thousand.
// Since round 9 (E1) a count can start part way down the view (from), and a colour can be counted a shade darker
// (true), as the lake's reflection paints it.
type Glow = { cols: [string, number, boolean?][]; rows: number; from?: number }
const GLOW: Record<string, Glow> = {
  camp: { cols: [['lamp', 0], ['ochre', 3]], rows: 0.5 },
  approach: { cols: [['snow', 1], ['snow', 2], ['snow', 3]], rows: 0.3 },
  larches: { cols: [['lamp', 0], ['snow', 1], ['snow', 2], ['snow', 3]], rows: 0.2 },
  lakeside: { cols: [['lamp', 0], ['ochre', 3]], rows: 0.5 },
  // The lake below the far shore, where the glow comes back in the reflection a shade darker.
  'lakeside-water': { cols: [['ochre', 3, true]], from: 0.5, rows: 0.8 },
  // Round 10, F6. On the map with Proficiency Peak in view: the rose its granite alone takes from the glow, and the
  // peach the crest's lit rock takes. In the larch basin, over the benches: the paler rose along the Peak's rim, the
  // same rose, and the lit steps of the range behind.
  'peak-rose': { cols: [['farsnow', 0]], rows: 1 },
  'crest-peach': { cols: [['snow', 3]], rows: 1 },
  'larch-rim': { cols: [['farsnow', 1]], rows: 0.6 },
  'larch-rose': { cols: [['farsnow', 0]], rows: 0.6 },
  'larch-range': { cols: [['snow', 2], ['snow', 3]], rows: 0.6 },
  // Round 10, F7. On the map: the pink the crests' snow takes from the glow, and the orange of the rock round it.
  'crest-pink': { cols: [['ice', 4]], rows: 1 },
  'crest-orange': { cols: [['lamp', 0]], rows: 1 },
}
// How many pixels of that part of the view are in those colours, as the light is now.
const glowPixels = (page: Page, scene: string) => page.evaluate(async ({ cols: want, rows, from = 0 }) => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][]; SHADE: Uint8Array }
  const mix = (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix
  const cols = want.map(([ramp, step, dark]) => { const i = core.R[ramp]?.[step] ?? 0; return dark ? core.SHADE[i] ?? 0 : i }).map((i) => [0, 1, 2].map((k) => { const a = core.DAY[i]?.[k] ?? 0; return Math.round(a + ((core.DUSK[i]?.[k] ?? 0) - a) * mix) }))
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }, y0 = Math.floor(v.VH * from), h = Math.floor(v.VH * rows) - y0
  const copy = document.createElement('canvas'); copy.width = v.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, y0, v.VW, h, 0, 0, v.VW, h)
  const d = g.getImageData(0, 0, v.VW, h).data
  let n = 0
  for (let o = 0; o < d.length; o += 4) if (cols.some((k) => d[o] === k[0] && d[o + 1] === k[1] && d[o + 2] === k[2])) n++
  return n
}, GLOW[scene] ?? { cols: [], rows: 0 })

// Round 8, L8: the light turning to Dusk with one of these scenes on screen starts the map's alpenglow, and the
// scene lights its summits with it, so the board has it as observed. By Day nothing glows. The glow is counted in
// its colours too, since the board's flag is set before the glow is painted (K6).
// Since round 9 (E1) the lakeside too, and its lake carries the glow in Monolith's reflection.
for (const scene of ['camp', 'approach', 'larches', 'lakeside']) {
  test(`the alpenglow lights the summits in ${scene} as the light turns`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await open(page, '/?arrive=0')
    await goTo(page, scene)
    await atRest(page)
    expect(await sawGlow(page)).toBe(false)
    expect(await mixNow(page)).toBe(0)
    expect(await glowPixels(page, scene), 'pixels in the glow\'s colours by Day').toBe(0)
    await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
    await expect.poll(() => sawGlow(page), { timeout: 15_000 }).toBe(true)
    // Once the light is wholly Dusk's, so the colours are known to the last bit, the glow is on the summits.
    await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
    await expect.poll(() => glowPixels(page, scene), { timeout: 15_000, message: 'pixels in the glow\'s colours at Dusk' }).toBeGreaterThan(400)
    // About 10 of the reflection's colour lie on the lake without the glow; with it, well over a hundred.
    if (scene === 'lakeside') await expect.poll(() => glowPixels(page, 'lakeside-water'), { timeout: 15_000, message: 'the glow in the lake' }).toBeGreaterThan(60)
    expect(await page.evaluate(() => (window as unknown as Scenes).__api.scene())).toBe(scene)
    expect(problems).toEqual([])
  })
}

// Round 9, E2: the alpenglow goes out by climbing off the summits, the lowest first, where it used to fade on all of
// them at once. For each column of camp's view, the topmost row in the glow's colours (-1 for none).
const glowTops = (page: Page) => page.evaluate(async ({ cols: want, rows }) => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][] }
  const cols = want.map(([ramp, step]) => core.R[ramp]?.[step] ?? 0).map((i) => [0, 1, 2].map((k) => core.DUSK[i]?.[k] ?? 0))
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }, h = Math.floor(v.VH * rows)
  const copy = document.createElement('canvas'); copy.width = v.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, v.VW, h, 0, 0, v.VW, h)
  const d = g.getImageData(0, 0, v.VW, h).data
  const top: number[] = []
  for (let x = 0; x < v.VW; x++) { top[x] = -1; for (let y = 0; y < h; y++) { const o = (y * v.VW + x) * 4; if (cols.some((k) => d[o] === k[0] && d[o + 1] === k[1] && d[o + 2] === k[2])) { top[x] = y; break } } }
  return top
}, GLOW.camp as Glow)
// Stops the scenes' clock on the first frame where the glow (alpenglow) or its climb off the summits (climb) has come
// this far, 0 to 1, as life.js has it. Both are looked at on the page's own frames: a poll from here lands up to a
// second late, which at four times the speed is four seconds of the glow.
const holdAt = (page: Page, what: 'alpenglow' | 'climb', far: number) => page.waitForFunction(([w, k]) => {
  const { __api: api, __life: life } = window as unknown as { __api: { now: () => number; setSpeed: (k: number) => void }; __life: Record<'alpenglow' | 'climb', (t: number) => number> }
  if (life[w](api.now()) < k) return false
  api.setSpeed(0)
  return true
}, [what, far] as ['alpenglow' | 'climb', number], { timeout: 30_000 })
test('the alpenglow climbs off camp\'s towers and goes out on the lowest first', async ({ page }) => {
  test.setTimeout(90_000)
  const speed = (k: number) => page.evaluate((v) => (window as unknown as { __api: { setSpeed: (k: number) => void } }).__api.setSpeed(v), k)
  const problems = await open(page, '/?arrive=0')
  await goTo(page, 'camp')
  // Settled in the scene first: the test reads each column of the view twice and takes it for the same tower both
  // times, so the view must have stopped moving.
  await atRest(page)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  // At its full strength (7 seconds in) and before it climbs (8 seconds in), every tower is lit to its tip.
  await holdAt(page, 'alpenglow', 1)
  expect(await mixNow(page)).toBe(1)
  expect(await sawGlow(page)).toBe(true)
  const start = await glowTops(page)
  const lit = start.map((y, x): [number, number] => [y, x]).filter(([y]) => y >= 0).sort((a, b) => a[0] - b[0])
  expect(lit.length).toBeGreaterThan(120)
  // With the climb 0.72 of the way (45 seconds in), the lowest third of the summits have gone out and the highest
  // third are still lit. The lowest go out by 0.66 and the highest hold past 0.85, so this is well inside both.
  await speed(4)
  await holdAt(page, 'climb', 0.72)
  const mid = await glowTops(page), third = Math.floor(lit.length / 3)
  const share = (part: [number, number][]) => part.filter(([, x]) => (mid[x] ?? -1) >= 0).length / part.length
  expect(share(lit.slice(-third)), 'the lowest summits still lit').toBeLessThan(0.1)
  expect(share(lit.slice(0, third)), 'the highest summits still lit').toBeGreaterThan(0.3)
  // And by the end it has gone from all of them.
  await speed(4)
  await expect.poll(async () => (await glowTops(page)).filter((y) => y >= 0).length, { timeout: 30_000 }).toBeLessThan(5)
  expect(problems).toEqual([])
})

// Round 9, E3: while the summits are lit the band of sky behind them warms, and Reflection Lake on the map carries
// Monolith's lit snow. Each is looked at during the glow and again once it has gone, at Dusk both times.
type E3 = { __api: { now: () => number; setSpeed: (k: number) => void; zoom: (d: number) => void; look: (x: number, y: number) => void } }
// How warm the sky in the top half of the view is: the mean step of its pixels on the sky's band (higher is nearer
// the horizon's peach), at Dusk.
const skyWarmth = (page: Page) => page.evaluate(async () => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DUSK: number[][] }
  const steps = new Map((core.R.skyband ?? []).map((c, k) => [(core.DUSK[c] ?? []).join(), k]))
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }, h = Math.floor(v.VH * 0.45)
  const copy = document.createElement('canvas'); copy.width = v.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, v.VW, h, 0, 0, v.VW, h)
  const d = g.getImageData(0, 0, v.VW, h).data
  let n = 0, sum = 0
  for (let o = 0; o < d.length; o += 4) { const k = steps.get([d[o], d[o + 1], d[o + 2]].join()); if (k !== undefined) { n++; sum += k } }
  return n ? sum / n : 0
})
// How many pixels on the lake are the alpenglow's orange and ochre a shade darker, as the mirror paints them. The
// lake's box is a share of the view, as the view is aimed below (the box is the lake's, at 1280 by 720).
const lakeGlow = (page: Page) => page.evaluate(async () => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DUSK: number[][]; SHADE: Uint8Array }
  const want = [core.R.lamp?.[0] ?? 0, core.R.ochre?.[3] ?? 0].map((i) => (core.DUSK[core.SHADE[i] ?? 0] ?? []).join())
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }
  const x0 = Math.floor(v.VW * 0.16), y0 = Math.floor(v.VH * 0.31), w = Math.floor(v.VW * 0.17), h = Math.floor(v.VH * 0.08)
  const copy = document.createElement('canvas'); copy.width = w; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, x0, y0, w, h, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data
  let n = 0
  for (let o = 0; o < d.length; o += 4) if (want.includes([d[o], d[o + 1], d[o + 2]].join())) n++
  return n
})
// Waits until the glow has been going a while (at), then until it has gone, measuring at both.
const duringAndAfter = async (page: Page, measure: () => Promise<number>, at: number): Promise<[number, number]> => {
  const now = () => page.evaluate(() => (window as unknown as E3).__api.now())
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await expect.poll(() => sawGlow(page), { timeout: 15_000 }).toBe(true)
  const t0 = await now()
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  await expect.poll(now, { timeout: 30_000 }).toBeGreaterThan(t0 + at)
  const during = await measure()
  await page.evaluate(() => (window as unknown as E3).__api.setSpeed(8))
  await expect.poll(now, { timeout: 30_000 }).toBeGreaterThan(t0 + 62)
  await page.waitForTimeout(500)
  return [during, await measure()]
}
test('the sky behind camp\'s towers warms while they are lit', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  await goTo(page, 'camp')
  await page.waitForTimeout(2000)
  const [during, after] = await duringAndAfter(page, () => skyWarmth(page), 4)
  expect(during, `the sky's mean step during the glow (${during}) and after it (${after})`).toBeGreaterThan(after + 0.15)
  expect(problems).toEqual([])
})
test('Reflection Lake on the map carries Monolith\'s alpenglow', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  // The lake in view, below the summit, as close as it reads well.
  await page.evaluate(() => { const a = (window as unknown as E3).__api; for (let i = 0; i < 6; i++) a.zoom(-1); a.zoom(2); a.look(560, 400) })
  await page.waitForTimeout(2000)
  const [during, after] = await duringAndAfter(page, () => lakeGlow(page), 4)
  expect(during - after, `the glow's colours in the lake during the glow (${during}) and after it (${after})`).toBeGreaterThan(15)
  expect(problems).toEqual([])
})

// How many pixels of the picture in a box (shares of the canvas) are one of these Day colours. The canvas is copied
// first, so the game's own canvas is never read back more than once (Chromium warns when it is).
const count = (page: Page, rgb: number[][], box: number[]) => page.evaluate(([cols, b]) => {
  const c = document.querySelector('#c') as HTMLCanvasElement, w = c.width, h = c.height, copy = document.createElement('canvas')
  copy.width = w; copy.height = h
  const x2 = copy.getContext('2d') as CanvasRenderingContext2D
  x2.drawImage(c, 0, 0)
  const d = x2.getImageData(0, 0, w, h).data
  let n = 0
  const [bx0 = 0, by0 = 0, bx1 = 1, by1 = 1] = b
  for (let y = Math.floor(by0 * h); y < by1 * h; y++) for (let x = Math.floor(bx0 * w); x < bx1 * w; x++) {
    const o = (y * w + x) * 4
    if (cols.some((k) => d[o] === k[0] && d[o + 1] === k[1] && d[o + 2] === k[2])) n++
  }
  return n
}, [rgb, box] as [number[][], number[]])
// Opens a scene under a clear sky, so the weather's clock (the marine layer comes round on it) cannot hide what is looked for.
type Sky = { __sky?: Record<string, number> }
const clear = (page: Page) => page.evaluate(() => { (window as unknown as Sky).__sky = { rain: 0, deck: 0, fog: 0, wet: 0 } })
// It opens on the map and goes to the point of the route from there, as the debug panel's jumps do: opened
// straight into a scene, Firefox warns that the fonts the page preloads went unused for a few seconds.
type Go = { __api: { setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> } }
const openAt = async (page: Page, route: string, p: number, scene: string) => {
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  await page.evaluate(async ([r, q]) => { const a = (window as unknown as Go).__api; await a.setRoute(r as string); await a.scrub(q as number) }, [route, p])
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe(scene)
  await atRest(page)
  return problems
}
// The same for a share of the way along one of the forest's trails (round 10, part I).
const openOn = async (page: Page, trail: string, u: number) => {
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  expect(await toTrail(page, trail, u)).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('forest')
  await atRest(page)
  return problems
}

// Round 10, F6: Proficiency Peak's granite takes the alpenglow a step pinker than the crest behind it (rose on its
// sunny planes, where the crest's lit rock is peach) and is the last thing lit. Each is read with the glow at its
// full strength, again with its climb nine tenths done, and once it has gone. On the map 21 pixels of the view are that
// rose without the glow, about 2,000 with it and about 1,000 nine tenths of the way; the crest's glow adds some 4,500
// of the peach and has left none by then.
type PeakView = { __api: { showPlace: (keys: string[]) => boolean; setSpeed: (k: number) => void } }
const speedTo = (page: Page, k: number) => page.evaluate((v) => (window as unknown as PeakView).__api.setSpeed(v), k)
test('Proficiency Peak glows pinker than the crest behind it on the map, and is lit last', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const problems = await open(page, '/?arrive=0')
  expect(await page.evaluate(() => (window as unknown as PeakView).__api.showPlace(['pika']))).toBe(true)
  await atRest(page)
  const read = async () => ({ rose: await glowPixels(page, 'peak-rose'), peach: await glowPixels(page, 'crest-peach') })
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await holdAt(page, 'alpenglow', 1)
  // The light goes on to Dusk while the clock is held, and on a machine that draws few frames it is behind the glow.
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  const full = await read()
  await speedTo(page, 4)
  await holdAt(page, 'climb', 0.9)
  const late = await read()
  await speedTo(page, 4)
  await expect.poll(() => glowPixels(page, 'peak-rose'), { timeout: 30_000, message: 'the Peak\'s rose once the glow has gone' }).toBeLessThan(100)
  const after = await read()
  expect(full.rose, 'the Peak\'s rose with the glow at its full').toBeGreaterThan(800)
  expect(full.peach - after.peach, 'the crest\'s peach with the glow at its full').toBeGreaterThan(1500)
  expect(late.peach - after.peach, 'the crest\'s peach with the climb nine tenths done').toBeLessThan(400)
  expect(late.rose, 'the Peak\'s rose with the climb nine tenths done').toBeGreaterThan(300)
  expect(problems).toEqual([])
})
// Round 10, F7: the snow in the crests' cirques and couloirs takes the alpenglow a step pinker than the rock round it,
// where it used to go orange and peach with the rock and was lost in it. With Proficiency Peak in view the crests on
// either side carry about 1,800 pixels of that pink at the glow's full, beside about 2,100 of the rock's orange. Some
// 110 pixels of the view are the same colour at Dusk with no glow (the ice's palest step), so the pink is counted over
// what is left once the glow has gone.
test('the crests\' snow glows pinker than the rock round it', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const problems = await open(page, '/?arrive=0')
  expect(await page.evaluate(() => (window as unknown as PeakView).__api.showPlace(['pika']))).toBe(true)
  await atRest(page)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await holdAt(page, 'alpenglow', 1)
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  const pink = await glowPixels(page, 'crest-pink'), orange = await glowPixels(page, 'crest-orange')
  await speedTo(page, 8)
  await expect.poll(() => glowPixels(page, 'crest-orange'), { timeout: 30_000, message: 'the rock\'s orange once the glow has gone' }).toBe(0)
  await expect.poll(() => glowPixels(page, 'peak-rose'), { timeout: 30_000, message: 'the Peak\'s rose once the glow has gone' }).toBeLessThan(100)
  const after = await glowPixels(page, 'crest-pink')
  expect(orange, 'the rock\'s orange with the glow at its full').toBeGreaterThan(800)
  expect(pink - after, 'the snow\'s pink with the glow at its full').toBeGreaterThan(800)
  expect(problems).toEqual([])
})
// In the larch basin, from where the Peak stands large: about 4,500 pixels of the range behind are lit at the full, and
// none nine tenths of the way, when the Peak still has some 1,450 of the rose and 380 of the paler rose along its rim
// over what the far snow has of both by Day (about 1,500 and 1,600).
test('Proficiency Peak is the last summit lit in the larch basin, in the map\'s rose', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await openAt(page, 'stack', 0.12, 'larches')
  const read = async () => ({ rim: await glowPixels(page, 'larch-rim'), rose: await glowPixels(page, 'larch-rose'), range: await glowPixels(page, 'larch-range') })
  const day = await read()
  expect(day.range, 'the range\'s lit steps by Day').toBe(0)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await holdAt(page, 'alpenglow', 1)
  // The light goes on to Dusk while the clock is held, and on a machine that draws few frames it is behind the glow.
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  const full = await read()
  await speedTo(page, 4)
  await holdAt(page, 'climb', 0.9)
  const late = await read()
  await speedTo(page, 4)
  await expect.poll(() => glowPixels(page, 'larch-rose'), { timeout: 30_000, message: 'the rose once the glow has gone' }).toBeLessThan(day.rose + 100)
  expect(full.range, 'the range behind with the glow at its full').toBeGreaterThan(1500)
  expect(late.range, 'the range behind with the climb nine tenths done').toBeLessThan(100)
  expect(late.rose - day.rose, 'the Peak\'s rose with the climb nine tenths done').toBeGreaterThan(500)
  expect(late.rim - day.rim, 'the Peak\'s rim with the climb nine tenths done').toBeGreaterThan(150)
  expect(problems).toEqual([])
})

// Round 8, L9: where a trail comes out on the lake's rim Mount Monolith's snow stands over the far shore (its snow's
// shades, which nothing else in the forest's sky has), and in the thick of the forest it does not. Since round 10 two
// trails come out there, Edge Case Rim and Fallback Falls.
const SNOW = [[162, 180, 216], [202, 216, 238], [238, 244, 252]]
// Round 10, I11: there the giants stand clear of the view by the window's own width, so their bark (which nothing else
// up there has: a limb shows only its darkest) is never seen across its middle, and at the widths where one stands at
// an edge it frames the lake. How many giants stand near is the same at every width; which of them show is not.
const BARK = [[110, 70, 44], [146, 98, 60], [132, 86, 56], [172, 122, 78]]
for (const [width, height, trail, edges] of [[2560, 1440, 'rim', 2], [2560, 1440, 'falls', 1], [1440, 900, 'rim', 0], [1440, 900, 'falls', 2], [390, 844, 'rim', 1], [390, 844, 'falls', 0]] as const) {
  test(`at ${width} by ${height} no giant stands across the view at the end of the forest's ${trail} trail`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height })
    const problems = await openOn(page, trail, 1)
    // Shares of the view, which can be smaller than the canvas (core.js).
    const [kx, ky] = await page.evaluate(() => { const c = document.querySelector('#c') as HTMLCanvasElement, [w, h] = (window as unknown as { __api: { view: () => [number, number] } }).__api.view(); return [w / c.width, h / c.height] as const })
    const bark = (x0: number, x1: number) => count(page, BARK, [x0 * kx, 0, x1 * kx, 0.3 * ky])
    expect(await bark(0.22, 0.8), 'bark across the middle').toBeLessThan(5)
    const at = [await bark(0, 0.22), await bark(0.8, 1)]
    expect(at.filter((n) => n > 100).length, `giants at the edges: ${at.join(', ')}`).toBe(edges)
    expect(problems).toEqual([])
  })
}
for (const trail of ['rim', 'falls']) {
  test(`Mount Monolith rises over the rim at the end of the forest's ${trail} trail`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await openOn(page, trail, 0.97)
    expect(await count(page, SNOW, [0, 0, 1, 0.45])).toBeGreaterThan(300)
    expect(problems).toEqual([])
  })
}
test('Mount Monolith does not show in the thick of the forest', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openOn(page, 'in', 0.67)
  expect(await count(page, SNOW, [0, 0, 1, 0.45]), 'on the Trail In').toBe(0)
  await toTrail(page, 'happy', 0.05)
  await atRest(page)
  expect(await count(page, SNOW, [0, 0, 1, 0.45]), 'at the foot of Happy Path').toBe(0)
  expect(problems).toEqual([])
})

// Round 8, L10: a bow in the fall's spray by Day while the sun is out over the forest, and none under the marine
// layer or at Dusk. Since M5 it is drawn in the palest steps of the rainbow's ramps; these are its red, yellow and
// violet, the three that are scarce elsewhere in the forest. He stands at the sign by the pool, where Cache Creek ends.
const BOW = [[248, 130, 84], [251, 224, 112], [196, 176, 246]]
test('a rainbow stands in the spray while the sun is out', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openOn(page, 'creek', 1)
  const bow = () => count(page, BOW, [0, 0.3, 1, 1])
  const sun = await bow()
  await page.evaluate(() => { (window as unknown as Sky).__sky = { rain: 0, deck: 1, fog: 1 } })
  await page.waitForTimeout(500)
  const fog = await bow()
  expect(sun).toBeGreaterThan(fog + 40)
  await clear(page)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await page.waitForTimeout(6000)
  expect(await bow()).toBeLessThan(sun / 4)
  expect(problems).toEqual([])
})

// Round 8, L11: glacier lilies round the snow patches on the walk to camp, their swept-back petals in the sun's
// pale yellow, which no other flower there has.
test('glacier lilies ring the snow on the walk to camp', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openAt(page, 'spires', 0.44, 'approach')
  expect(await count(page, [[251, 224, 112]], [0, 0.4, 1, 1])).toBeGreaterThan(40)
  expect(problems).toEqual([])
})

// Round 8, L12: the ice axes and the coiled rope at camp's tent, and at the same tent seen on the walk in. The axes
// are drawn in the rock's greys, which camp has everywhere, so the rope's blues stand for the gear (the axes are
// checked by eye in the renders).
const ROPE = [[44, 104, 204], [92, 156, 232], [28, 60, 140]]
for (const [p, scene] of [[0.99, 'camp'], [0.945, 'approach']] as [number, string][]) {
  test(`the ice axes and the rope lie by the tent in ${scene}`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await openAt(page, 'spires', p, scene)
    expect(await count(page, ROPE, [0, 0.4, 1, 1])).toBeGreaterThan(20)
    expect(problems).toEqual([])
  })
}

// Round 8, L13: a roped pair on a tower. They come on some visits by the dice, and the debug panel's start button
// sends a party up a tower now; the leader's red jacket shows on the wall, high over camp.
test('a roped pair climbs a tower when the start button sends one', async ({ page }) => {
  test.setTimeout(90_000)
  type Start = { __api: { trigger: (n: string) => boolean; can: (n: string) => boolean } }
  const problems = await openAt(page, 'spires', 0.99, 'camp')
  expect(await page.evaluate(() => (window as unknown as Start).__api.can('climbers'))).toBe(true)
  expect(await page.evaluate(() => (window as unknown as Start).__api.trigger('climbers'))).toBe(true)
  await page.waitForTimeout(1000)
  expect(await count(page, [[222, 78, 44]], [0, 0, 1, 0.6])).toBeGreaterThan(2)
  expect(problems).toEqual([])
})

// Round 9, E4: at Dusk the pair wear headlamps, a dot of light each in the glacier party's colours. Counted in a box
// round the leader's red jacket (found in its colour as the light is now): none by Day, and at Dusk at least one.
const lampsByLeader = (page: Page) => page.evaluate(async () => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][] }
  const mix = (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix
  const now = (i: number) => [0, 1, 2].map((k) => { const a = core.DAY[i]?.[k] ?? 0; return Math.round(a + ((core.DUSK[i]?.[k] ?? 0) - a) * mix) }).join()
  const red = core.DAY.findIndex((c) => c?.join() === '222,78,44'), lamps = [core.R.lamp?.[0] ?? 0, core.R.lamp?.[1] ?? 0].map(now), jacket = now(red)
  const c = document.querySelector('#c') as HTMLCanvasElement, i = window.__info as unknown as { VW: number; VH: number }, h = Math.floor(i.VH * 0.6)
  const copy = document.createElement('canvas'); copy.width = i.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, i.VW, h, 0, 0, i.VW, h)
  const d = g.getImageData(0, 0, i.VW, h).data, at = (x: number, y: number) => { const o = (y * i.VW + x) * 4; return [d[o], d[o + 1], d[o + 2]].join() }
  let n = 0, sx = 0, sy = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < i.VW; x++) if (at(x, y) === jacket) { n++; sx += x; sy += y }
  if (!n) return -1
  const cx = Math.round(sx / n), cy = Math.round(sy / n)
  let lit = 0
  for (let y = Math.max(0, cy - 8); y < Math.min(h, cy + 8); y++) for (let x = Math.max(0, cx - 8); x < Math.min(i.VW, cx + 8); x++) if (lamps.includes(at(x, y))) lit++
  return lit
})
test('the roped pair wear headlamps at Dusk', async ({ page }) => {
  test.setTimeout(90_000)
  type Start = { __api: { trigger: (n: string) => boolean; setTheme: (t: string) => void } }
  // As openAt, but settled by a wait instead of atRest, which v0.8.3 has not got, so the test can be run against it.
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  await page.evaluate(async () => { const a = (window as unknown as Go).__api; await a.setRoute('spires'); await a.scrub(0.99) })
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('camp')
  await page.waitForTimeout(2000)
  expect(await page.evaluate(() => (window as unknown as Start).__api.trigger('climbers'))).toBe(true)
  await page.waitForTimeout(1000)
  expect(await lampsByLeader(page), 'lamp light by the leader by Day').toBe(0)
  await page.evaluate(() => (window as unknown as Start).__api.setTheme('dark'))
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  await expect.poll(() => lampsByLeader(page), { timeout: 15_000, message: 'lamp light by the leader at Dusk' }).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

// Round 8, K6: the dice are thrown once a visit, as camp's scene is made, and a party keeps its tower and its time on
// the wall: it climbs on while he is away, so on his next arrival it is on the same tower and further up, never back
// at the foot. Where the leader is: the middle of the red jacket's pixels in the top three fifths of the view.
type Spot = { n: number; x: number; y: number }
const leader = (page: Page) => page.evaluate((): Spot => {
  const c = document.querySelector('#c') as HTMLCanvasElement, i = window.__info as unknown as { VW: number; VH: number }, h = Math.floor(i.VH * 0.6)
  const copy = document.createElement('canvas'); copy.width = i.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, i.VW, h, 0, 0, i.VW, h)
  const d = g.getImageData(0, 0, i.VW, h).data
  let n = 0, x = 0, y = 0
  for (let o = 0; o < d.length; o += 4) if (d[o] === 222 && d[o + 1] === 78 && d[o + 2] === 44) { n++; x += (o / 4) % i.VW; y += Math.floor(o / 4 / i.VW) }
  return { n, x: n ? x / n : -1, y: n ? y / n : -1 }
})
test('a party at camp keeps its tower and climbs on while he is away', async ({ page }) => {
  test.setTimeout(90_000)
  type Start = { __api: { trigger: (n: string) => boolean } }
  const problems = await openAt(page, 'spires', 0.99, 'camp')
  expect(await page.evaluate(() => (window as unknown as Start).__api.trigger('climbers'))).toBe(true)
  await page.waitForTimeout(1000)
  const first = await leader(page)
  expect(first.n, 'the leader is on the wall').toBeGreaterThan(2)
  // Away on the walk in for some seconds, and back.
  await goTo(page, 'approach')
  await page.waitForTimeout(6000)
  await goTo(page, 'camp')
  await page.waitForTimeout(1000)
  const again = await leader(page)
  expect(again.n, 'the leader is still on the wall').toBeGreaterThan(2)
  expect(Math.abs(again.x - first.x), `the same tower (${first.x.toFixed(1)}, then ${again.x.toFixed(1)})`).toBeLessThan(6)
  expect(again.y, `further up (${first.y.toFixed(1)}, then ${again.y.toFixed(1)})`).toBeLessThan(first.y - 2)
  expect(problems).toEqual([])
})

// Round 8, K5: every animal answers a click (ENGINE.md, Animals), in the side scenes as on the map, where only the
// forest's elk, owl and slug were clicked before. He is put near the start of each scene and moved along it a step at
// a time; each animal is clicked as a visitor clicks it once it is in view, and its sound is asked for
// (window.__sfx keeps the effects asked for, with the sound on or off). Kayti waves and makes no sound, and the
// pika on the walk to camp calls only when it is not too shy to. In the forest the jay comes down only to share
// his snack, after a minute standing still (at eight times speed here), and the deer's eyes shine only at Dusk.
type Walk = { __sfx: string[]; __api: { scrub: (p: number) => Promise<void>; jumpTo: (n: string) => Promise<boolean>; scene: () => string; hitAt: (a: string) => [number, number] | null; trigger: (n: string) => boolean; can: (n: string) => boolean; setTheme: (t: string) => void } }
// Where the animal answers on the screen, unless a card or a sign stands over that spot and would take the click.
const hit = (page: Page, act: string) => page.evaluate((a) => { const at = (window as unknown as Walk).__api.hitAt(a); return at && document.elementFromPoint(at[0], at[1])?.id === 'c' ? at : null }, act)
// Clicks the animal until it has asked for its sound (one that springs about may be somewhere else by the click).
// hold: how long the button is held, in milliseconds, for an animal that a press alone could send off.
const answer = async (page: Page, act: string, sound: string | null, hold = 0) => {
  await page.evaluate(() => { (window as unknown as Walk).__sfx.length = 0 })
  if (!sound) {
    const at = await hit(page, act)
    if (at) await page.mouse.click(at[0], at[1])
    return
  }
  await expect.poll(async () => { const at = await hit(page, act); if (at) await page.mouse.click(at[0], at[1], { delay: hold }); return page.evaluate(() => (window as unknown as Walk).__sfx) }, { timeout: 10_000, intervals: [800], message: `${act}'s sound` }).toContain(sound)
}
const ANSWERS: [string, [string, string | null][]][] = [
  ['lakeside', [['chick', 'eep'], ['loon', 'plop']]],
  ['larches', [['kid', 'bleat'], ['nanny', 'snort'], ['billy', 'snort']]],
  ['wall', [['goat', 'snort'], ['raven', 'croak']]],
  ['approach', [['kayti', null], ['marmot', 'whistle'], ['pika', null]]],
  ['camp', [['goats', 'bleat'], ['kayti', null]]],
]
for (const [scene, animals] of ANSWERS) {
  test(`the animals in ${scene} answer a click`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await open(page, '/?arrive=0')
    await clear(page)
    await goTo(page, scene)
    let p = (await info(page))?.p ?? 0
    const left = new Map(animals)
    // The wall's raven rides the updraft only now and then (one in each 36 seconds, for ten), over the crest ahead of
    // the camera: at each step its start button sends one, which is in view there if the crest is.
    const sendRaven = async () => { if (scene === 'wall' && left.has('raven')) { await page.evaluate(() => (window as unknown as Walk).__api.trigger('raven')); await page.waitForTimeout(400) } }
    while (left.size) {
      await sendRaven()
      for (const [act, sound] of [...left]) if (await hit(page, act)) { await answer(page, act, sound); left.delete(act) }
      if (!left.size) break
      p += 0.004
      expect(p, `${[...left.keys()].join(', ')} in ${scene}`).toBeLessThan(1)
      await page.evaluate((q) => (window as unknown as Walk).__api.scrub(q), p)
      expect(await page.evaluate(() => (window as unknown as Walk).__api.scene()), `${[...left.keys()].join(', ')} before ${scene} ends`).toBe(scene)
    }
    await page.waitForTimeout(500)
    expect(problems).toEqual([])
  })
}
test('the jay and the deer in the forest answer a click', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0&speed=8')
  await clear(page)
  await goTo(page, 'forest')
  await expect.poll(() => hit(page, 'jay'), { timeout: 30_000, message: 'the jay comes down' }).not.toBeNull()
  // Held for a tenth of a second, as a visitor clicks, so frames are drawn between the press and the release: the jay
  // flies off once he is stirred, and a press on it must not stir him (after round 8: in Firefox and WebKit a frame
  // drawn between them sent it off, and the click found nothing).
  await answer(page, 'jay', 'chirp', 100)
  await page.evaluate(() => (window as unknown as Walk).__api.setTheme('dark'))
  await expect.poll(() => page.evaluate(() => (window as unknown as Walk).__api.can('eyeshine')), { timeout: 15_000 }).toBe(true)
  const eyes = async () => { await page.evaluate(() => (window as unknown as Walk).__api.trigger('eyeshine')); await page.waitForTimeout(200); return hit(page, 'deer') }
  // The deer stands somewhere along the forest's floor, which the Trail In and Cache Creek run: he is moved along both.
  let there = await eyes()
  for (const trail of ['in', 'creek']) for (let k = 0; k <= 25 && !there; k++) { await toTrail(page, trail, k / 25); there = await eyes() }
  expect(there, 'the deer along the forest\'s floor').not.toBeNull()
  await answer(page, 'deer', 'snort')
  expect(problems).toEqual([])
})


// Round 9, G2: at Dusk the forest owl's eyes catch the light as the deer's do. Counted in a box over its head (found
// where it answers a click), in the lamp's colours as the light is now: none by Day, some at Dusk. The owl blinks now
// and then, so it is read a few times.
const owlShine = (page: Page) => page.evaluate(async () => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][] }
  const w = window as unknown as { __api: { clock: () => { mix: number }; hitAt: (a: string) => [number, number] | null }; __info: { VW: number; VH: number; S: number } }
  const at = w.__api.hitAt('owl'), i = w.__info, k = (window.devicePixelRatio || 1) / i.S
  if (!at) return -1
  const mix = w.__api.clock().mix
  const now = (n: number) => [0, 1, 2].map((c) => { const a = core.DAY[n]?.[c] ?? 0; return Math.round(a + ((core.DUSK[n]?.[c] ?? 0) - a) * mix) }).join()
  const lamps = [core.R.lamp?.[0] ?? 0, core.R.lamp?.[1] ?? 0].map(now)
  const x0 = Math.max(0, Math.round(at[0] * k) - 8), y0 = Math.max(0, Math.round(at[1] * k)), bw = 16, bh = 14
  const copy = document.createElement('canvas'); copy.width = bw; copy.height = bh
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(document.querySelector('#c') as HTMLCanvasElement, x0, y0, bw, bh, 0, 0, bw, bh)
  const d = g.getImageData(0, 0, bw, bh).data
  let lit = 0
  for (let p = 0; p < d.length; p += 4) if (lamps.includes(`${d[p]},${d[p + 1]},${d[p + 2]}`)) lit++
  return lit
})
const mostOwlShine = async (page: Page) => { let most = -1; for (let n = 0; n < 4; n++) { most = Math.max(most, await owlShine(page)); await page.waitForTimeout(250) } return most }
test('at Dusk the forest owl\'s eyes catch the light', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?route=lake&trail=loop&q=0.45')
  await clear(page)
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('owl')), { timeout: 10_000 }).not.toBeNull()
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('light'))
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(0)
  expect(await mostOwlShine(page), 'shine in the owl\'s eyes by Day').toBe(0)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  expect(await mostOwlShine(page), 'shine in the owl\'s eyes at Dusk').toBeGreaterThan(2)
  expect(problems).toEqual([])
})

// Round 9, G3: on the walk to camp, as camp comes into view, the tent glows from inside at Dusk as camp's own does.
// Counted as the lamp's colours, as the light is now, in the lower 60% of the view (the alpenglow lights only the
// towers above it): none by Day, the tent's worth at Dusk.
const lampLow = (page: Page) => page.evaluate(async () => {
  const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][] }
  const mix = (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix
  const now = (n: number) => [0, 1, 2].map((c) => { const v = core.DAY[n]?.[c] ?? 0; return Math.round(v + ((core.DUSK[n]?.[c] ?? 0) - v) * mix) }).join()
  const lamps = [core.R.lamp?.[0] ?? 0, core.R.lamp?.[1] ?? 0].map(now)
  const i = window.__info as unknown as { VW: number; VH: number }, y0 = Math.floor(i.VH * 0.4), h = i.VH - y0
  const copy = document.createElement('canvas'); copy.width = i.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(document.querySelector('#c') as HTMLCanvasElement, 0, y0, i.VW, h, 0, 0, i.VW, h)
  const d = g.getImageData(0, 0, i.VW, h).data
  let n = 0
  for (let k = 0; k < d.length; k += 4) if (lamps.includes(`${d[k]},${d[k + 1]},${d[k + 2]}`)) n++
  return n
})
test('on the walk to camp the tent glows at Dusk', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  await page.evaluate(async () => { const a = (window as unknown as Go).__api; await a.setRoute('spires'); await a.scrub(0.94) })
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('approach')
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('light'))
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(0)
  await page.waitForTimeout(1000)
  expect(await lampLow(page), 'lamp light low in the view by Day').toBe(0)
  await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
  await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
  await expect.poll(() => lampLow(page), { timeout: 10_000, message: 'the tent\'s glow at Dusk' }).toBeGreaterThan(100)
  expect(problems).toEqual([])
})

// Round 9, G4: the larch basin's pika and the moraine's first pika each keep a haystack that takes one stem each
// time he passes, kept between visits; the heap grows with it, and a click tosses its loose stems for a moment.
test('the pikas\' haystacks take a stem each time he passes, and keep it', async ({ page }) => {
  test.setTimeout(120_000)
  type J = { __api: { jumpTo: (n: string) => Promise<boolean>; scrub: (p: number) => Promise<void> }; __info: { p: number } }
  const problems = await open(page, '/?arrive=0')
  await page.evaluate(() => localStorage.setItem('trailhead.hay', JSON.stringify({ larches: 5, moraine: 9 })))
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('trailhead.hay') ?? '{}') as Record<string, number>)
  for (const [scene, where, from] of [['larches', 'larches', 5], ['approach', 'moraine', 9]] as const) {
    await page.evaluate(async (s) => { await (window as unknown as J).__api.jumpTo(s) }, scene)
    await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe(scene)
    let p = await page.evaluate(() => (window as unknown as J).__info.p)
    // On along the scene in small steps until the stem is in, then on a while more: one stem a visit.
    for (let k = 0; k < 300 && (await kept())[where] === from; k++) { p += 0.002; await page.evaluate(async (q) => { await (window as unknown as J).__api.scrub(q) }, p); await page.waitForTimeout(60) }
    expect((await kept())[where], `${where}'s haystack after he passes`).toBe(from + 1)
    for (let k = 0; k < 10; k++) { p += 0.002; await page.evaluate(async (q) => { await (window as unknown as J).__api.scrub(q) }, p); await page.waitForTimeout(60) }
    expect((await kept())[where], `${where}'s haystack takes one stem a visit`).toBe(from + 1)
    if (scene === 'approach') expect((await kept()).larches, 'the larch basin\'s count is its own').toBe(6)
  }
  // The heap grows with its stems, and tossed it differs from still.
  const sizes = await page.evaluate(async () => {
    const f = (await import(new URL('./fauna.js', location.origin).href)) as { haystack: (n: number, s?: boolean) => { w: number; h: number; d: Uint8Array } }
    const a = f.haystack(0), b = f.haystack(24), s = f.haystack(12), t = f.haystack(12, true)
    let diff = 0; for (let i = 0; i < s.d.length; i++) if (s.d[i] !== t.d[i]) diff++
    return { small: a.w * a.h, big: b.w * b.h, diff }
  })
  expect(sizes.big).toBeGreaterThan(sizes.small * 2)
  expect(sizes.diff).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

// Round 9, G6: now and then the West Ridge's raven rolls onto its back and rights itself while it hangs on the
// updraft. The start button's raven always does, three seconds in: level as it comes in, then rolling unasked.
test('the West Ridge raven rolls on its own while it hangs', async ({ page }) => {
  test.setTimeout(60_000)
  type Rv = { __api: { trigger: (n: string) => boolean }; __animals: () => { k: string; st: string }[] }
  const problems = await open(page, '/?route=stack&p=0.3')
  await clear(page)
  await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('wall')
  await page.waitForTimeout(1000)
  expect(await page.evaluate(() => (window as unknown as Rv).__api.trigger('raven'))).toBe(true)
  const raven = () => page.evaluate(() => (window as unknown as Rv).__animals().find((a) => a.k === 'raven')?.st ?? null)
  await raven()
  await page.waitForTimeout(1500)
  expect(await raven(), 'the raven comes in level').toBe('')
  await expect.poll(raven, { timeout: 5_000, intervals: [100], message: 'the raven rolls unasked' }).toBe('roll')
  await expect.poll(raven, { timeout: 5_000, intervals: [100], message: 'and rights itself' }).toBe('')
  expect(problems).toEqual([])
})

// What the West Ridge drew in its last frame (window.__ridge): the rows clear of the page's panels, where the view
// rests the one it follows, how far ahead of them it is looking, each of the three in the view's pixels (their
// feet), and the pixel size it was drawn at beside the window's own.
type Ridge = { __api: { start: () => void; stop: () => void; scene: () => string }; __ridge: () => { tau: number; rows: [number, number]; S: number; S0: number; mid: [number, number]; lead: [number, number]; who: Record<'tj' | 'lead' | 'red', { x: number; y: number; pose: string; moving: boolean }> } | null }
type RidgeFrame = NonNullable<ReturnType<Ridge['__ridge']>>
// Every frame the ridge draws over so many seconds, read in the page so none is missed on a busy machine.
const ridgeFrames = (page: Page, secs: number) => page.evaluate((ms) => new Promise<RidgeFrame[]>((done) => {
  const out: RidgeFrame[] = [], t0 = performance.now()
  const frame = () => { const d = (window as unknown as Ridge).__ridge(); if (d) out.push(d); if (performance.now() - t0 > ms) done(out); else requestAnimationFrame(frame) }
  requestAnimationFrame(frame)
}), secs * 1000)

// Round 10, H3: on the West Ridge the view looks a little ahead of whoever it follows, so what they are coming to
// is in the picture before they reach it. Up the first pitch's crack the leader is drawn under the spot the view
// rests him on, the view being ahead of him, where it used to trail him; it is never more than 40 pixels ahead, and
// it takes neither of the two at the foot under the route bar. Stopped, it comes back to him without a jump. A
// visitor who asked for reduced motion gets none of it: there the view sits on him, as it did.
test('on the West Ridge the view looks ahead of the leader as he climbs, and comes back to him when he is stopped', async ({ page, browser }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?route=stack&p=0.205')
  await expect.poll(() => page.evaluate(() => (window as unknown as Ridge).__api.scene()), { timeout: 15_000 }).toBe('wall')
  await page.evaluate(() => (window as unknown as Ridge).__api.start())
  const far = (f: RidgeFrame) => Math.hypot(f.lead[0], f.lead[1])
  const up = (await ridgeFrames(page, 2.6)).filter((f) => f.who.lead.pose === 'lead' && f.who.lead.moving)
  expect(up.length, 'frames of the leader climbing').toBeGreaterThan(20)
  expect(Math.max(...up.map(far)), 'never more than 40 pixels ahead').toBeLessThanOrEqual(40.01)
  expect(Math.max(...up.map((f) => f.lead[1])), 'looking up the crack').toBeGreaterThan(25)
  const ahead = up.filter((f) => f.lead[1] > 20)
  expect(ahead.length, 'frames with the view well ahead of him').toBeGreaterThan(10)
  expect(Math.min(...ahead.slice(Math.floor(ahead.length / 2)).map((f) => f.who.lead.y - f.mid[1])), 'the leader is drawn behind where the view is looking').toBeGreaterThan(5)
  for (const f of up) for (const w of ['tj', 'red'] as const) expect(f.who[w].y, `${w} stays over the route bar`).toBeLessThanOrEqual(f.rows[1])
  await page.evaluate(() => (window as unknown as Ridge).__api.stop())
  const still = await ridgeFrames(page, 2.6)
  expect(far(still[still.length - 1]!), 'back on him once he has stood a while').toBeLessThan(1)
  expect(Math.max(...still.slice(1).map((f, k) => Math.abs(far(f) - far(still[k]!)))), 'and it eases there').toBeLessThan(14)
  expect(problems).toEqual([])
  const calm = await browser.newPage({ reducedMotion: 'reduce' })
  const calmProblems = await open(calm, '/?route=stack&p=0.205')
  await expect.poll(() => calm.evaluate(() => (window as unknown as Ridge).__api.scene()), { timeout: 15_000 }).toBe('wall')
  await calm.evaluate(() => (window as unknown as Ridge).__api.start())
  const none = await ridgeFrames(calm, 1.5)
  expect(none.some((f) => f.who.lead.moving), 'the leader climbs under reduced motion too').toBe(true)
  expect(Math.max(...none.map(far)), 'with nothing looked ahead').toBe(0)
  expect(calmProblems).toEqual([])
  await calm.close()
})

// Round 10, H4: for the haul the view holds all three in one frame, him on the rope and the two hauling above,
// with a figure's height of room between them and the page's panels. On a desktop there is the room for that at
// the window's own pixel size, and the view only moves down to make it (the leader's head used to sit 13 pixels
// under the top bar). A phone held sideways has not the height, so there the view pulls back to smaller pixels
// while he hangs and closes in again once he is at the anchor. A visitor who asked for reduced motion keeps the
// size, a change of which would be a cut, and still has all three clear of the panels.
test('for the haul the view holds all three clear of the panels, and pulls back where there is not the room', async ({ page, browser }) => {
  test.setTimeout(240_000)
  const FIG = 26, HAUL = ['rig', 'pull', 'heave']
  // From just before he comes off to the three of them on the summit, and of those frames the ones of the haul.
  const play = async (pg: Page) => {
    const problems = await open(pg, '/?route=stack&p=0.6515')
    await expect.poll(() => pg.evaluate(() => (window as unknown as Ridge).__api.scene()), { timeout: 15_000 }).toBe('wall')
    await pg.evaluate(() => (window as unknown as Ridge).__api.start())
    // Every frame until the three have been on the summit a few seconds of the climb's own clock, however long a busy
    // machine takes over it.
    const all = await pg.evaluate(() => new Promise<RidgeFrame[]>((done) => {
      const out: RidgeFrame[] = [], t0 = performance.now()
      const frame = () => { const d = (window as unknown as Ridge).__ridge(); if (d) out.push(d); if ((d && d.tau > 97.8) || performance.now() - t0 > 60_000) done(out); else requestAnimationFrame(frame) }
      requestAnimationFrame(frame)
    }))
    const haul = all.filter((f) => HAUL.includes(f.who.lead.pose))
    expect(haul.length, 'frames of the haul').toBeGreaterThan(40)
    expect(problems).toEqual([])
    return { all, haul }
  }
  const over = (f: RidgeFrame) => Math.min(f.who.lead.y, f.who.red.y) - FIG - f.rows[0], under = (f: RidgeFrame) => f.rows[1] - f.who.tj.y
  const desk = await play(page)
  expect(Math.min(...desk.haul.map(over)), 'room over the heads of the two hauling, on a desktop').toBeGreaterThanOrEqual(FIG - 3)
  expect(Math.min(...desk.haul.map(under)), 'room under his feet, on a desktop').toBeGreaterThanOrEqual(FIG - 3)
  expect(new Set(desk.haul.map((f) => f.S)).size, 'and the pixels stay the size they were').toBe(1)
  const side = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 })
  const flat = await play(side)
  expect(Math.max(...flat.haul.map((f) => f.S)), 'on a phone held sideways the view has pulled back').toBeLessThan(flat.haul[0]!.S0)
  expect(Math.min(...flat.haul.map(over)), 'room over the heads of the two hauling, pulled back').toBeGreaterThanOrEqual(FIG - 3)
  expect(Math.min(...flat.haul.map(under)), 'room under his feet, pulled back').toBeGreaterThanOrEqual(FIG - 3)
  const end = flat.all[flat.all.length - 1]!
  expect(end.who.tj.pose, 'the film runs on to the summit').toBe('summit')
  expect(end.S, 'and it has closed in again').toBe(end.S0)
  await side.close()
  const calm = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, reducedMotion: 'reduce' })
  const still = await play(calm)
  expect(new Set(still.haul.map((f) => f.S)).size, 'under reduced motion the pixels stay the size they were').toBe(1)
  expect(Math.min(...still.haul.map(over)), 'with the two hauling under the top bar').toBeGreaterThanOrEqual(0)
  expect(Math.min(...still.haul.map(under)), 'and him over the route bar').toBeGreaterThanOrEqual(0)
  await calm.close()
})

// Round 10, H2: where the West Ridge is windy and cold, whoever is belaying is drawn hunched and shivers. Cold is
// where the hoods are up (from the third belay on) or while the squall's snow is on the ridge. window.__ridge gives
// each of the three as drawn: how tall the drawing stands, whether it is the cold one, whether a shiver is going
// through it and which of the shiver's two frames it is. Low on the first pitch on a clear day the woman belays
// upright and never shivers. At the third belay she is hunched (four pixels shorter, and still about 22 tall, which
// is the size it has to read at), a shiver comes and goes, and in it she trembles several times a second. Under
// reduced motion the tremble is slow. And low down the squall chills her too.
test('a belayer on the West Ridge is hunched and shivers where it is cold, and not where it is not', async ({ page, browser }) => {
  test.setTimeout(150_000)
  type Cold = { tall: number; cold: boolean; shiver: boolean; shake: number; pose: string }
  type Held = { __api: { scene: () => string; trigger: (n: string) => boolean }; __ridge: () => { who: { red: Cold } } | null }
  // The woman as drawn in every frame over so many seconds, with the scene held where it was opened.
  const watch = (pg: Page, secs: number) => pg.evaluate((ms) => new Promise<(Cold & { t: number })[]>((done) => {
    const out: (Cold & { t: number })[] = [], t0 = performance.now()
    const frame = () => { const d = (window as unknown as Held).__ridge(), t = performance.now() - t0; if (d) out.push({ ...d.who.red, t }); if (t > ms) done(out); else requestAnimationFrame(frame) }
    requestAnimationFrame(frame)
  }), secs * 1000)
  const at = async (pg: Page, p: number) => {
    const problems = await open(pg, `/?route=stack&p=${p}`)
    await expect.poll(() => pg.evaluate(() => (window as unknown as Held).__api.scene()), { timeout: 15_000 }).toBe('wall')
    await expect.poll(() => pg.evaluate(() => (window as unknown as Held).__ridge()?.who.red.pose), { timeout: 15_000 }).toBe('belay')
    return problems
  }
  // The shortest time, in ms, between one change of the shiver's frame and the next: how fast she trembles. Read as
  // time and not as a count, so a busy machine that draws few frames reads the same.
  const quickest = (fs: (Cold & { t: number })[]) => {
    const at = fs.slice(1).filter((f, k) => f.shiver && fs[k]!.shiver && f.shake !== fs[k]!.shake).map((f) => f.t)
    return Math.min(Infinity, ...at.slice(1).map((t, k) => t - at[k]!))
  }
  const problems = await at(page, 0.205)
  const low = await watch(page, 3.2)
  expect(low.every((f) => !f.cold && !f.shiver), 'low on a clear day she is not cold').toBe(true)
  const upright = low[0]!.tall
  // The squall's snow reaches the ridge a few seconds after it starts, and then she is cold there too.
  expect(await page.evaluate(() => (window as unknown as Held).__api.trigger('squall'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Held).__ridge()!.who.red.cold), { timeout: 45_000, message: 'cold in the squall' }).toBe(true)
  expect(problems).toEqual([])
  const high = await browser.newPage()
  const highProblems = await at(high, 0.4452)
  const up = await watch(high, 6)
  expect(up.every((f) => f.cold), 'at the third belay she is cold').toBe(true)
  expect(Math.max(...up.map((f) => f.tall)), 'and drawn hunched').toBeLessThanOrEqual(upright - 3)
  expect(Math.min(...up.map((f) => f.tall)), 'at a size that still reads').toBeGreaterThanOrEqual(20)
  expect(up.some((f) => f.shiver), 'a shiver goes through her').toBe(true)
  expect(up.some((f) => !f.shiver), 'and passes').toBe(true)
  expect(quickest(up), 'in it she trembles several times a second').toBeLessThan(300)
  expect(highProblems).toEqual([])
  await high.close()
  const calm = await browser.newPage({ reducedMotion: 'reduce' })
  const calmProblems = await at(calm, 0.4452)
  const slow = await watch(calm, 6)
  expect(slow.some((f) => f.shiver), 'under reduced motion she shivers too').toBe(true)
  expect(quickest(slow), 'slowly').toBeGreaterThan(400)
  expect(calmProblems).toEqual([])
  await calm.close()
})

// Round 9, H1: his work history along the larch approach. A sign stands by the basin's trail for each place he
// has worked, with a plaque of its name and, under it, the title and the years, and he passes them oldest first:
// stepping along the walk, each plaque comes nearest the middle of the view in the order of the list.
test('the larch basin has a sign for each place he has worked, passed oldest first', async ({ page }) => {
  type Walk = { __api: { scrub: (p: number) => void, scene: () => string } }
  const problems = await open(page, '/?route=stack&p=0.07')
  await expect.poll(() => page.evaluate(() => (window as unknown as Walk).__api.scene()), { timeout: 15_000 }).toBe('larches')
  const work = await page.evaluate(async () => ((await import(new URL('./words.js', location.origin).href)) as { W: { WORK: { name: string, title: string, years: string }[] } }).W.WORK)
  expect(work.length, 'the work history').toBeGreaterThan(1)
  const best = new Map<string, [number, number]>(), subs = new Map<string, string>()
  for (let k = 0; k <= 25; k++) {
    const p = 0.06 + k * 0.004
    await page.evaluate((q) => (window as unknown as Walk).__api.scrub(q), p)
    await page.waitForTimeout(250)
    const tags = await page.evaluate(() => [...document.querySelectorAll('#names .name')].filter((e) => e.querySelector('small')).map((e) => { const r = e.getBoundingClientRect(); return [e.querySelector('span')?.textContent ?? '', e.querySelector('small')?.textContent ?? '', Math.abs(r.x + r.width / 2 - innerWidth / 2)] as [string, string, number] }))
    for (const [name, sub, off] of tags) { subs.set(name, sub); const b = best.get(name); if (!b || off < b[1]) best.set(name, [p, off]) }
  }
  expect([...best.keys()].sort(), 'a plaque for each place').toEqual(work.map((w) => w.name).sort())
  for (const w of work) expect(subs.get(w.name), w.name).toBe(`${w.title}, ${w.years}`)
  const order = [...best.entries()].sort((a, b) => a[1][0] - b[1][0]).map(([name]) => name)
  expect(order, 'passed oldest first').toEqual(work.map((w) => w.name))
  expect(problems).toEqual([])
})

// Round 10, H1: he comes through the larch basin and in to the packs on the West Ridge in his trail cap, and from
// the foot of the climb he wears his green helmet. The helmet's green and the cap's orange are counted in a box
// round his head, read off the canvas by Day. Nothing else of his is in either colour, and nobody else is near him
// in the basin or as he walks in; at the foot of the climb only the helmet's green is asked for, since the woman's
// hair is the cap's orange.
test('he keeps his trail cap on through the larches and changes it for his helmet at the packs', async ({ page }) => {
  type Hat = { __api: { scrub: (p: number) => void; scene: () => string; stops: () => { id: string; at: number }[]; setTheme: (t: string) => void } }
  const problems = await open(page, '/?route=stack&p=0.09&seed=3')
  await page.evaluate(() => (window as unknown as Hat).__api.setTheme('light'))
  const scene = () => page.evaluate(() => (window as unknown as Hat).__api.scene())
  await expect.poll(scene, { timeout: 15_000 }).toBe('larches')
  const at = async (p: number) => {
    await page.evaluate((q) => (window as unknown as Hat).__api.scrub(q), p)
    await expect.poll(async () => Math.abs(((await info(page))?.p ?? -1) - p), { timeout: 15_000 }).toBeLessThan(0.0005)
    await atRest(page)
  }
  const hat = () => page.evaluate(async () => {
    const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][] }
    const tones = (ramp: string) => core.R[ramp]!.map((k) => core.DAY[k]!.join())
    const green = tones('kit'), orange = tones('blaze'), v = window.__info as unknown as { fx: number; fy: number }
    const copy = document.createElement('canvas'); copy.width = 18; copy.height = 16
    const g = copy.getContext('2d', { willReadFrequently: true })!
    g.drawImage(document.querySelector('#c') as HTMLCanvasElement, Math.round(v.fx) - 9, Math.round(v.fy) - 15, 18, 16, 0, 0, 18, 16)
    const d = g.getImageData(0, 0, 18, 16).data, n = { green: 0, orange: 0 }
    for (let p = 0; p < d.length; p += 4) { const c = `${d[p]},${d[p + 1]},${d[p + 2]}`; if (green.includes(c)) n.green++; else if (orange.includes(c)) n.orange++ }
    return n
  })
  await at(0.09)
  const basin = await hat()
  expect(basin.green, 'no helmet in the larch basin').toBe(0)
  expect(basin.orange, 'his cap in the larch basin').toBeGreaterThan(8)
  // The ridge begins where the basin ends: stepping back from the foot of the climb finds its first moment.
  const belay = (await page.evaluate(() => (window as unknown as Hat).__api.stops())).find((s) => s.id === 'wait:belay')!.at
  await at(belay)
  expect(await scene()).toBe('wall')
  expect((await hat()).green, 'his helmet at the foot of the climb').toBeGreaterThan(20)
  let first = belay
  for (let p = belay; p > belay - 0.04; p -= 0.002) { await at(p); if (await scene() !== 'wall') break; first = p }
  await at(first)
  const walkIn = await hat()
  expect(walkIn.green, 'no helmet as he walks in to the packs').toBe(0)
  expect(walkIn.orange, 'his cap as he walks in to the packs').toBeGreaterThan(8)
  expect(problems).toEqual([])
})

// Round 10, H1: a card on the West Ridge opens at the very end of a pitch, which is the very start of the next, and
// the picture held there is the one it has always been, however long the script before it is: at the first two belays
// everyone is at the anchor, she still holding his rope from above, and at Software Engineering's the leader is
// setting off on her belay. (The change of hat made the script 1.3 seconds longer, and all three changed sides.)
for (const [card, lead, red] of [['platform-engineering', 'stand', 'tbelay'], ['site-reliability-engineering', 'stand', 'tbelay'], ['software-engineering', 'lead', 'belay']] as [string, string, string][]) {
  test(`the West Ridge holds its own picture at the card for ${card}`, async ({ page }) => {
    const problems = await open(page, `/?arrive=0#proficiency-peak/${card}`)
    await expect.poll(() => page.evaluate(() => (window as unknown as Ridge).__api.scene()), { timeout: 15_000 }).toBe('wall')
    await expect(page.locator('#card')).toBeVisible()
    const who = () => page.evaluate(() => { const d = (window as unknown as Ridge).__ridge(); return d ? [d.who.lead.pose, d.who.red.pose] : null })
    await expect.poll(who, { timeout: 15_000 }).toEqual([lead, red])
    await page.waitForTimeout(1500)
    expect(await who(), 'and it stays').toEqual([lead, red])
    expect(problems).toEqual([])
  })
}

// Round 10, H10: the pot at camp boils, and its lid rattles now and then: by itself within a few seconds of his
// coming into camp (the first is 4 to 7 seconds in), and at once when the debug panel's button asks. The rattle asks
// for its sound, which is what is read here (window.__sfx). Under reduced motion the lid stays shut and makes no
// sound, asked for or not.
for (const calm of [false, true]) {
  test(`the pot's lid at camp ${calm ? 'stays shut under reduced motion' : 'rattles by itself and when asked'}`, async ({ browser }) => {
    test.setTimeout(60_000)
    type Pot = { __sfx: string[]; __sfxAt: ([number, number] | null)[]; __api: { trigger: (n: string) => boolean } }
    const page = await browser.newPage({ reducedMotion: calm ? 'reduce' : 'no-preference' })
    const problems = await openAt(page, 'spires', 0.999, 'camp')
    const rattles = () => page.evaluate(() => (window as unknown as Pot).__sfx.filter((n) => n === 'lid').length)
    if (calm) {
      await page.waitForTimeout(8_000)
      expect(await page.evaluate(() => (window as unknown as Pot).__api.trigger('lid'))).toBe(true)
      await page.waitForTimeout(1_000)
      expect(await rattles()).toBe(0)
    } else {
      await expect.poll(rattles, { timeout: 12_000, message: 'a rattle by itself' }).toBeGreaterThan(0)
      const had = await rattles()
      expect(await page.evaluate(() => (window as unknown as Pot).__api.trigger('lid'))).toBe(true)
      await expect.poll(rattles, { timeout: 2_000, message: 'a rattle when asked' }).toBe(had + 1)
      // It is heard from where the pot stands: in the view, in its lower half, where the island is (__sfxAt has shares
      // of the view, across and down).
      const at = await page.evaluate(() => { const w = window as unknown as Pot; return w.__sfxAt[w.__sfx.lastIndexOf('lid')] ?? null })
      expect(at, 'the rattle\'s place').not.toBeNull()
      expect(at![0]).toBeGreaterThan(0)
      expect(at![0]).toBeLessThan(1)
      expect(at![1]).toBeGreaterThan(0.5)
      expect(at![1]).toBeLessThan(1)
    }
    expect(problems).toEqual([])
    await page.close()
  })
}

// Round 10, H9: on the walk to camp he stops where the moraine meets the ice and kneels to put his crampons on, for
// about a second of the walk, and from there his steps crunch. Kneeling, the top of his helmet is lower by a few
// pixels, which is what is read: the route is stepped through until he is found kneeling, and then the two ends of
// the stop are found a thousandth of the route at a time. Walked on from its far end to camp, every step is G3's crunch
// (window.__steps) and nothing sounds beside it; put back before the stop and walked, none is, since which boots he
// has on comes from where he is on the timeline and not from what he did last.
test('he kneels for about a second at the ice\'s edge to put his crampons on, and crunches from there', async ({ page }) => {
  test.setTimeout(120_000)
  type Ice = { __sfx: string[]; __steps: string[]; __api: { scrub: (p: number) => void; scene: () => string; start: () => void; routeTime: (r: string) => Promise<number>; setTheme: (t: string) => void } }
  const problems = await open(page, '/?route=spires&p=0.5&seed=3&arrive=0')
  await page.evaluate(() => (window as unknown as Ice).__api.setTheme('light'))
  const at = async (p: number) => {
    await page.evaluate((q) => (window as unknown as Ice).__api.scrub(q), p)
    await expect.poll(async () => Math.abs(((await info(page))?.p ?? -1) - p), { timeout: 15_000 }).toBeLessThan(0.0005)
    await atRest(page)
  }
  // How far the top of his helmet is above his feet, in the scene's pixels; 0 off the walk to camp.
  const tall = async (p: number) => {
    await at(p)
    return page.evaluate(async () => {
      if ((window as unknown as Ice).__api.scene() !== 'approach') return 0
      const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][] }
      const green = core.R.kit!.map((k) => core.DAY[k]!.join()), v = window.__info as unknown as { fx: number; fy: number }
      const w = 24, h = 44, copy = document.createElement('canvas'); copy.width = w; copy.height = h
      const g = copy.getContext('2d', { willReadFrequently: true })!
      g.drawImage(document.querySelector('#c') as HTMLCanvasElement, Math.round(v.fx) - 12, Math.round(v.fy) - 30, w, h, 0, 0, w, h)
      const d = g.getImageData(0, 0, w, h).data
      for (let o = 0; o < d.length; o += 4) if (green.includes(`${d[o]},${d[o + 1]},${d[o + 2]}`)) return h - Math.floor(o / 4 / w)
      return 0
    })
  }
  const STEP = 0.012
  let stood = 0, mid = 0
  for (let p = 0.5; p < 0.99 && !mid; p += STEP) { const t = await tall(p); if (t && !stood) stood = t; if (stood && t && t <= stood - 3) mid = p }
  expect(stood, 'he is found on the walk to camp').toBeGreaterThan(0)
  expect(mid, 'he is found kneeling').toBeGreaterThan(0)
  // Each end lies between a spot where he kneels and one where he stands: halved until they are a thousandth apart.
  const edge = async (kneels: number, stands: number) => { while (Math.abs(stands - kneels) > 0.001) { const p = (kneels + stands) / 2, t = await tall(p); if (t && t <= stood - 3) kneels = p; else stands = p } return kneels }
  const from = await edge(mid, mid - STEP), to = await edge(mid, mid + 0.08)
  const secs = (to - from + 0.001) * await page.evaluate(() => (window as unknown as Ice).__api.routeTime('spires'))
  expect(secs, 'how long he kneels').toBeGreaterThan(0.8)
  expect(secs).toBeLessThan(1.6)
  // Walked on from p for so many seconds, or to the scene's end: his steps, and any other sound of the scene's with them.
  const walk = async (p: number, s: number) => {
    await at(p)
    return page.evaluate((most) => new Promise<{ steps: string[]; crunch: string[] }>((done) => {
      const w = window as unknown as Ice, t0 = performance.now(); let steps: string[] = []
      w.__steps.length = 0; w.__sfx.length = 0; w.__api.start()
      const look = () => {
        if (w.__api.scene() === 'approach') steps = w.__steps.slice()
        if (w.__api.scene() !== 'approach' || performance.now() - t0 > most * 1000) done({ steps, crunch: w.__sfx.filter((n) => /crunch|step/.test(n)) })
        else requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }), s)
  }
  // Two steps at least on a busy machine, and every one of them a crunch, the last ones on the island's gravel too.
  const iced = await walk(to + 0.002, 20)
  expect(iced.steps.length, 'steps on the ice').toBeGreaterThan(1)
  expect(new Set(iced.steps), 'steps from the ice\'s edge to camp').toEqual(new Set(['stepSnow']))
  expect(iced.crunch, 'a second sound for a step').toEqual([])
  const back = await walk(from - 0.05, 1.5)
  expect(back.steps.length, 'steps on the moraine, put back there').toBeGreaterThan(1)
  expect(back.steps, 'steps on the moraine, put back there').not.toContain('stepSnow')
  expect(problems).toEqual([])
})

// Round 9, G8: as the drizzle ends with the sun out, a faint rainbow stands over the lakeside's far shore for a
// few seconds, in the map's rainbow's colours. A few of those colours are in the view at any time (his kit, the
// flowers), so the upper half is counted as the deck rolls in and again as the drizzle ends. rain= moves the
// weather's clock on: 20 opens the page as the deck rolls in, 75 as the drizzle ends.
test('a faint rainbow stands over the far shore by the lake as the drizzle ends', async ({ page }) => {
  const bow = async (rain: number) => {
    const problems = await open(page, `/?route=lake&p=0.85&rain=${rain}`)
    await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('lakeside')
    const rgb = await page.evaluate(async () => {
      const core = (await import(new URL('./core.js', location.origin).href)) as { DAY: number[][] }
      const life = (await import(new URL('./life.js', location.origin).href)) as { BOW: number[] }
      return life.BOW.map((c) => core.DAY[c]!)
    })
    return { problems, n: () => count(page, rgb, [0, 0, 1, 0.5]) }
  }
  const early = await bow(20)
  await page.waitForTimeout(2000)
  const before = await early.n()
  expect(early.problems).toEqual([])
  const lifting = await bow(75)
  await expect.poll(lifting.n, { timeout: 10_000, message: "the bow's colours over the far shore" }).toBeGreaterThan(before + 60)
  expect(lifting.problems).toEqual([])
})

// Round 10, D6: a tap on Mount Monolith from the lake names its cap, its crater and its tooth, each on a plaque with a
// line under the name, for eight seconds or until the mountain is tapped again. It is no find. The plaques are held to
// where the features are: each one's pointer ends on its feature's top or just under it, the three points lie on the
// mountain's own skyline from the west (the scene answers a tap just under each and none just over it), the crater's
// is the highest and the tooth's the lowest, and no plaque covers a feature, another plaque, the top bar or the
// window's edge. A phone on its side leaves no room over the summit, so there a plaque hangs under its feature.
type Peak = { __api: { labels: () => { x: number; y: number; deep: number }[]; pickAt: (x: number, y: number) => string | null } }
const plaques = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#names .name')].map((e) => {
  const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'), top = r.top + e.clientTop + parseFloat(a.top)
  return { words: [...e.children].map((c) => c.textContent ?? ''), l: r.left, r: r.right, t: r.top, b: r.bottom, tip: [r.left + e.clientLeft + parseFloat(a.left) + parseFloat(a.marginLeft) + parseFloat(a.width) / 2, top < r.top ? top : top + parseFloat(a.height)] as [number, number] }
}))
for (const [what, width, height] of [['a desktop', 1440, 900], ['a phone', 390, 844], ['a phone on its side', 844, 390], ['a small phone on its side', 568, 320]] as [string, number, number][]) {
  test(`on ${what}, a tap on Mount Monolith from the lake names three of its features, and a second tap takes the names away`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/#reflection-lake/in-the-mountains')
    await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
    await page.locator('#card-x').click()
    await atRest(page)
    const names = await page.evaluate(async () => ((await import(new URL('./words.js', location.origin).href)) as { W: { NAMES: { lakeside: { mountain: Record<string, [string, string]> } } } }).W.NAMES.lakeside.mountain)
    const found = () => page.evaluate(() => localStorage.getItem('trailhead.found'))
    const before = await found(), tags = page.locator('#names .name')
    await expect(tags).toHaveCount(0)
    const at = await spotOf(page, 'mountain')
    expect(at, 'the mountain answers a tap').not.toBeNull()
    await page.mouse.click(at![0], at![1])
    await expect(tags).toHaveCount(3)
    const got = await plaques(page)
    expect(got.map((p) => p.words)).toEqual([names.cap, names.crater, names.tooth])
    // The view's pixel in the page's, and where the scene says the three are, with what answers a tap under and over each.
    const { k, w, top, bar, pts } = await page.evaluate(() => {
      const a = (window as unknown as Peak).__api, k = (window.__info as unknown as { S: number }).S / devicePixelRatio
      return { k, w: innerWidth, top: document.querySelector('#top')!.getBoundingClientRect().bottom, bar: document.querySelector('#bar')!.getBoundingClientRect().top, pts: a.labels().map((l) => ({ ...l, under: a.pickAt(l.x, l.y + 7 * k), over: a.pickAt(l.x, l.y - 4 * k) })) }
    })
    expect(pts.map((p) => [p.under, p.over]), 'each point is on the skyline').toEqual([['mountain', null], ['mountain', null], ['mountain', null]])
    expect(pts[0]!.x < pts[1]!.x && pts[1]!.x < pts[2]!.x, 'from the west').toBe(true)
    expect(pts[1]!.y < pts[0]!.y && pts[0]!.y < pts[2]!.y, 'the crater highest and the tooth lowest').toBe(true)
    got.forEach((p, i) => {
      const f = pts[i]!
      expect(Math.abs(p.tip[0] - f.x), `${p.words[0]}: its pointer is in its feature's column`).toBeLessThanOrEqual(1.5)
      expect(p.tip[1], `${p.words[0]}: its pointer ends on its feature`).toBeGreaterThanOrEqual(f.y - 1)
      expect(p.tip[1], `${p.words[0]}: its pointer ends on its feature`).toBeLessThanOrEqual(f.y + f.deep + 1)
      expect(p.l >= 0 && p.r <= w && p.t >= top && p.b <= bar, `${p.words[0]}: whole in the window, clear of the bars`).toBe(true)
      for (const q of pts) expect(q.x > p.l && q.x < p.r && q.y + 2 * k > p.t && q.y + 2 * k < p.b, `${p.words[0]} covers a feature`).toBe(false)
      for (const q of got.slice(i + 1)) expect(p.r <= q.l || q.r <= p.l || p.b <= q.t || q.b <= p.t, `${p.words[0]} and ${q.words[0]} lie apart`).toBe(true)
    })
    // A second tap takes them away, a third brings them back, and left alone they go after eight seconds.
    await page.mouse.click(at![0], at![1])
    await expect(tags).toHaveCount(0)
    await page.mouse.click(at![0], at![1])
    await expect(tags).toHaveCount(3)
    if (width === 1440) {
      await page.waitForTimeout(3000)
      await expect(tags).toHaveCount(3)
      await expect(tags).toHaveCount(0, { timeout: 15_000 })
    }
    expect(await found(), 'no find').toBe(before)
    await expect(page.locator('#toast')).toBeHidden()
    expect(problems).toEqual([])
  })
}

// Round 10, D3: from the top of each climb the other five summits stand in the order camp has them (SPIRES in camp.js),
// the ones west of his to his left and the ones east of it to his right, and all five are in the window, on a
// desktop and on a phone held upright.
type Others = { __others: () => { me: number; tops: { id: string; x: number; y: number }[] } | null; __api: { view: () => [number, number] } }
for (const [what, width, height] of [['a desktop', 1440, 900], ['a phone', 390, 844]] as [string, number, number][]) {
  test(`on ${what}, each summit shows the other five in camp's order on their own sides of him`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/?arrive=0')
    const order = await page.evaluate(async () => ((await import(new URL('./camp.js', location.origin).href)) as { SPIRES: { id: string }[] }).SPIRES.map((s) => s.id))
    expect(order).toHaveLength(6)
    for (const id of order) {
      await page.evaluate(async (r) => { const a = (window as unknown as Go).__api; await a.setRoute(r); (a as unknown as { goto: (n: string) => boolean }).goto(r.slice(6)) }, 'spire:' + id)
      await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('climb')
      await atRest(page)
      const [seen, [w, h]] = await page.evaluate(() => [(window as unknown as Others).__others()!, (window as unknown as Others).__api.view()] as const)
      const tops = seen.tops, mine = order.indexOf(id)
      expect(tops.map((s) => s.id), `the order from ${id}`).toEqual(order.filter((s) => s !== id))
      expect([...tops].sort((a, b) => a.x - b.x).map((s) => s.id), `west to east from ${id}`).toEqual(tops.map((s) => s.id))
      expect(tops.filter((s) => s.x < seen.me).map((s) => s.id), `on his left on ${id}`).toEqual(order.slice(0, mine))
      for (const s of tops) expect(s.x > 0 && s.x < w && s.y > 0 && s.y < h, `${s.id} in the window from ${id}: ${s.x}, ${s.y} of ${w} by ${h}`).toBe(true)
    }
    expect(problems).toEqual([])
  })
}

// Round 10, D4: each of the other five carries the thing on its top. Read from Kubernetes-Manifests, whose view of
// them nothing stands in front of: right above each top there are pixels of the dark outline every one of them has,
// where the towers have none, and what is drawn there differs from one summit to the next.
test('each of the other summits has its own thing on its top', async ({ page }) => {
  const problems = await openAt(page, 'spire:kubernetes-manifests', 0.75, 'climb')
  await page.evaluate(() => (window as unknown as { __api: { goto: (n: string) => boolean } }).__api.goto('kubernetes-manifests'))
  await atRest(page)
  const tops = await page.evaluate(async () => {
    const core = (await import(new URL('./core.js', location.origin).href)) as { INK: number; DAY: number[][] }
    const [W, H] = (window as unknown as Others).__api.view(), copy = document.createElement('canvas'); copy.width = W; copy.height = H
    const g = copy.getContext('2d', { willReadFrequently: true })!
    g.drawImage(document.querySelector('#c') as HTMLCanvasElement, 0, 0, W, H, 0, 0, W, H)
    return (window as unknown as Others).__others()!.tops.map(({ id, x, y }) => {
      const d = g.getImageData(x - 8, y - 11, 17, 11).data, px = Array.from({ length: d.length / 4 }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]].join())
      return { id, ink: px.filter((c) => c === core.DAY[core.INK]!.join()).length, shape: px.map((c) => (c === core.DAY[core.INK]!.join() ? 1 : 0)).join('') }
    })
  })
  for (const t of tops) expect(t.ink, `outline over ${t.id}`).toBeGreaterThan(8)
  expect(new Set(tops.map((t) => t.shape)).size, 'five different things').toBe(5)
  expect(problems).toEqual([])
})

// Round 10, D5: a summit held at camp has its climb's line drawn up the wall, dotted, and he has not set off; let go,
// he still has not, and a plain click afterwards sends him. The line is held to the climb itself: each point of it is
// where the climb puts him. Held with the mouse on the wall, with a finger, with the mouse on the summit's name, and
// with Space on its plank in the card, the keyboard's way.
type Traced = { __trace: () => { id: string; dots: [number, number][] } | null; __api: { route: () => string; view: () => [number, number]; labels: () => { id: string; x: number; y: number }[]; trace: (id: string | null) => boolean } }
const tracedNow = (page: Page) => page.evaluate(() => (window as unknown as Traced).__trace())
const routeNow = (page: Page) => page.evaluate(() => (window as unknown as Traced).__api.route())
// Whether the line is up: whole, from the foot of the tower to its top, in the line's own colour on the canvas.
const wholeLine = async (page: Page, id: string) => {
  await expect.poll(async () => (await tracedNow(page))?.id, { timeout: 10_000 }).toBe(id)
  await page.waitForTimeout(1500)
  const line = await page.evaluate(async () => {
    const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][] }
    const w = window as unknown as Traced, [W, H] = w.__api.view(), t = w.__trace()!, copy = document.createElement('canvas'); copy.width = W; copy.height = H
    const g = copy.getContext('2d', { willReadFrequently: true })!
    g.drawImage(document.querySelector('#c') as HTMLCanvasElement, 0, 0, W, H, 0, 0, W, H)
    const shown = t.dots.filter(([x, y]) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)].join() === core.DAY[core.R.yellow![1]!]!.join())
    return { dots: t.dots, shown: shown.length }
  })
  expect(line.dots.length, 'dots up the wall').toBeGreaterThan(20)
  expect(line.shown, 'dots seen on the canvas').toBeGreaterThan(line.dots.length * 0.9)
  const [, foot] = line.dots[0]!, [, top] = line.dots[line.dots.length - 1]!
  expect(foot - top, 'how far up the wall it goes').toBeGreaterThan(40)
}
test('a summit held at camp shows its climb up the wall, and a click still sets off', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openAt(page, 'spires', 0.999, 'camp')
  let spot: [number, number] | null = null
  await expect.poll(async () => (spot = await spotOf(page, 'spire:')), { timeout: 10_000 }).not.toBeNull()
  const id = (await page.evaluate(([x, y]) => (window as unknown as { __api: { pickAt: (x: number, y: number) => string } }).__api.pickAt(x, y), spot!)).slice(6)
  await page.mouse.move(...spot!)
  await page.mouse.down()
  await wholeLine(page, id)
  expect(await routeNow(page), 'still at camp while it is held').toBe('spires')
  await page.mouse.up()
  await page.waitForTimeout(500)
  expect(await routeNow(page), 'letting go is no click').toBe('spires')
  // The line goes by itself a while after.
  await expect.poll(() => tracedNow(page), { timeout: 10_000 }).toBeNull()
  // The summit's name, held.
  const tag = page.locator(`#names [data-spire="${id}"]`), box = (await tag.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await wholeLine(page, id)
  await page.mouse.up()
  await page.waitForTimeout(500)
  expect(await routeNow(page), 'nor is letting go of the name').toBe('spires')
  // A click is a click.
  await page.mouse.click(...spot!)
  await expect.poll(() => routeNow(page), { timeout: 5_000 }).toBe(`spire:${id}`)
  expect(problems).toEqual([])
})
test('Space held on a summit\'s plank traces its climb, and pressed it sets off', async ({ page }) => {
  const problems = await open(page, '/?arrive=0#sideproject-spires')
  const plank = page.locator('#card-menu [data-spire="yggdrasil"]')
  await expect(plank).toBeVisible({ timeout: 15_000 })
  await atRest(page)
  await plank.focus()
  await page.keyboard.down('Space')
  await wholeLine(page, 'yggdrasil')
  await page.keyboard.up('Space')
  await page.waitForTimeout(500)
  expect(await routeNow(page), 'letting go of Space is no click').toBe('spires')
  await expect(plank, 'the focus stays for the next press').toBeFocused()
  await page.keyboard.press('Space')
  await expect.poll(() => routeNow(page), { timeout: 5_000 }).toBe('spire:yggdrasil')
  expect(problems).toEqual([])
})
test.describe('by touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('a finger held on a summit traces its climb, and a tap sets off', async ({ page }) => {
    const problems = await openAt(page, 'spires', 0.999, 'camp')
    let spot: [number, number] | null = null
    await expect.poll(async () => (spot = await spotOf(page, 'spire:')), { timeout: 10_000 }).not.toBeNull()
    const [x, y] = spot!, id = (await page.evaluate(([a, b]) => (window as unknown as { __api: { pickAt: (x: number, y: number) => string } }).__api.pickAt(a, b), spot!)).slice(6)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await wholeLine(page, id)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(500)
    expect(await routeNow(page), 'lifting the finger is no tap').toBe('spires')
    await page.touchscreen.tap(x, y)
    await expect.poll(() => routeNow(page), { timeout: 5_000 }).toBe(`spire:${id}`)
    expect(problems).toEqual([])
  })
})
test('a traced climb is the way the climb goes, and is there whole at once under reduced motion', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })
  const problems = await openAt(page, 'spires', 0.999, 'camp')
  const order = await page.evaluate(async () => ((await import(new URL('./camp.js', location.origin).href)) as { SPIRES: { id: string }[] }).SPIRES.map((s) => s.id))
  for (const id of order) {
    // The first frame that draws it draws all of it, and every dot is on the climb: how high it is there against how
    // high the climb has him that far along (elev and dur, which the timeline and the walk themselves use).
    const off = await page.evaluate(async (id) => {
      const w = window as unknown as Traced, climb = ((await import(new URL('./climb.js', location.origin).href)) as { makeClimb: () => { line: (a: { id: string }) => [number, number][]; elev: (a: { id: string }, q: number) => number; stops: (a: { id: string }) => { at: number }[] } }).makeClimb()
      w.__api.trace(id)
      let t = w.__trace()
      for (let i = 0; i < 300 && !(t && t.id === id && t.dots.length); i++) { await new Promise((r) => { requestAnimationFrame(r) }); t = w.__trace() }
      const first = t!.dots.length
      await new Promise((r) => { setTimeout(r, 400) })
      const dots = w.__trace()!.dots, x0 = dots[0]![0], x1 = dots[dots.length - 1]![0], y0 = dots[0]![1], y1 = dots[dots.length - 1]![1]
      // The climb's own way, as a cloud of points laid on the same stretch of wall.
      const at = climb.stops({ id })[0]!.at, high = climb.elev({ id }, at), way = climb.line({ id })
      const heights = Array.from({ length: 400 }, (_, i) => climb.elev({ id }, at * i / 399) / high)
      const lineOff = Math.max(...way.map(([, v]) => Math.min(...heights.map((h) => Math.abs(h - v)))))
      const dotOff = Math.max(...dots.map(([x, y]) => Math.min(...way.slice(1).map(([u, v], i) => { const [a, b] = way[i]!, px = (k: number, m: number) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * m], [ax, ay] = px(a, b), [bx, by] = px(u, v), l = (bx! - ax!) ** 2 + (by! - ay!) ** 2, q = l ? Math.max(0, Math.min(1, ((x - ax!) * (bx! - ax!) + (y - ay!) * (by! - ay!)) / l)) : 0; return Math.hypot(ax! + (bx! - ax!) * q - x, ay! + (by! - ay!) * q - y) }))))
      return { first, all: dots.length, lineOff, dotOff }
    }, id)
    expect(off.first, `${id} whole in its first frame`).toBe(off.all)
    expect(off.lineOff, `${id}'s line against the climb's heights`).toBeLessThan(0.02)
    expect(off.dotOff, `${id}'s dots off its line, in pixels`).toBeLessThan(3)
  }
  expect(problems).toEqual([])
  await page.close()
})

// Round 10, C2: for a visitor who asked for reduced motion, neither of the climbs' two white screens fills the
// picture: the snow that closes over him in the maze on Kubernetes-Manifests, and the burst he pushes off in at the
// top of a glissade. Each stretch is run through at half speed with every frame read: how much of the view its two
// commonest colours take at the most. Without the setting that is all but a few flakes, which shows that the reading
// catches it. from is where he starts running, and the readings go from there to `to`, both along the climb.
const fullest = (page: Page, from: number, to: number) => page.evaluate(async ([from, to]) => {
  type Run = { __api: { scrub: (p: number) => void; key: (code: string) => void; view: () => [number, number]; running: () => boolean }; __info: { p: number } }
  const w = window as unknown as Run, c = document.querySelector('#c') as HTMLCanvasElement, copy = document.createElement('canvas'), g = copy.getContext('2d', { willReadFrequently: true })!
  const frame = () => new Promise((r) => { requestAnimationFrame(r) })
  w.__api.scrub(from!)
  for (let i = 0; i < 60; i++) await frame()
  if (!w.__api.running()) w.__api.key('Space')
  let most = 0, frames = 0
  for (const end = performance.now() + 30_000; w.__info.p < to! && performance.now() < end; await frame()) {
    const [W, H] = w.__api.view(); if (copy.width !== W || copy.height !== H) { copy.width = W; copy.height = H }
    g.drawImage(c, 0, 0, W, H, 0, 0, W, H)
    const seen = new Map<number, number>()
    for (const v of new Uint32Array(g.getImageData(0, 0, W, H).data.buffer)) seen.set(v, (seen.get(v) ?? 0) + 1)
    const [a = 0, b = 0] = [...seen.values()].sort((x, y) => y - x)
    most = Math.max(most, (a + b) / (W * H)); frames++
  }
  return { most, frames, p: w.__info.p }
}, [from, to])
for (const [what, from, to] of [['the whiteout on Kubernetes-Manifests', 0.36, 0.42], ["the glissade's burst of snow", 0.885, 0.92]] as [string, number, number][]) {
  test(`${what} fades instead of filling the screen under reduced motion`, async ({ browser }) => {
    const most: Record<string, number> = {}
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      const page = await browser.newPage({ reducedMotion, viewport: { width: 1280, height: 720 } })
      const problems = await open(page, '/?route=spire:kubernetes-manifests&speed=0.5&time=30')
      await expect.poll(() => page.evaluate(() => (window as unknown as Scenes).__api.scene()), { timeout: 15_000 }).toBe('climb')
      const run = await fullest(page, from, to)
      expect(run.p, 'he ran the whole stretch').toBeGreaterThanOrEqual(to)
      most[reducedMotion] = run.most
      expect(problems).toEqual([])
      await page.close()
    }
    expect(most['no-preference']).toBeGreaterThan(0.95)
    // Four fifths in the storm, whose cloud is two tones over a slope that stays in sight.
    expect(most.reduce).toBeLessThan(0.9)
  })
}

// Round 10, H11: on the knife-edge of the trailhead project's climb, while he shuffles astride it, a stone goes from
// under his leading hand and falls a long way into the haze: down all the way, never up, and then it is gone. Its
// clatter comes up late, well after it went and after it is out of sight, and once (window.__sfx keeps the effects
// asked for, with the sound on or off). window.__knife gives how he was going in the last frame and where he and
// the stone were drawn, in the view's pixels.
type Seen = { mode: string; bank?: boolean; me: [number, number]; stone: [number, number] | null }
type Knife = { __sfx: string[]; __api: { start: () => void; scene: () => string; view: () => [number, number] }; __knife: () => Seen | null }
type Fall = Seen & { t: number; heard: number }
// Sets him going from where the page was opened and reads every frame until the clatter has been heard and a moment
// more, or for seven seconds: the frame as __knife gives it, when it was, and how many clatters had been asked for.
const stoneFall = (page: Page) => page.evaluate(() => new Promise<Fall[]>((done) => {
  const w = window as unknown as Knife, out: Fall[] = [], t0 = performance.now()
  w.__sfx.length = 0
  w.__api.start()
  const frame = () => {
    const k = w.__knife(), t = performance.now() - t0
    if (k) out.push({ ...k, t, heard: w.__sfx.filter((n) => n === 'clatter').length })
    if (t > 7000 || (out.length && out[out.length - 1]!.heard && t - out.find((f) => f.heard)!.t > 800)) done(out); else requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}))
test('a stone goes from under his hand on the knife-edge and falls into the haze, with a late clatter', async ({ page }) => {
  test.setTimeout(60_000)
  // seed=7 is a visit with the haze under the knife-edge; one with the bank of cloud is in the test after this one.
  const problems = await open(page, '/?route=spire:trailhead&p=0.47&seed=7')
  await expect.poll(() => page.evaluate(() => (window as unknown as Knife).__api.scene()), { timeout: 15_000 }).toBe('climb')
  const seen = await stoneFall(page)
  const first = seen.findIndex((f) => f.stone), fall = seen.filter((f) => f.stone), last = seen.length - 1 - [...seen].reverse().findIndex((f) => f.stone)
  expect(fall.length, 'frames with the stone in them').toBeGreaterThan(20)
  expect(seen[first]!.mode, 'it goes while he is astride').toBe('astride')
  expect(seen.slice(0, first).some((f) => f.mode === 'astride'), 'and not as he sits down').toBe(true)
  const from = seen[first]!, drop = fall.map((f) => f.stone![1] - f.me[1])
  expect(from.stone![0] - from.me[0], 'from in front of him, where his hand is').toBeGreaterThan(3)
  expect(from.stone![0] - from.me[0]).toBeLessThan(16)
  expect(Math.abs(drop[0]!), 'off the crest').toBeLessThan(5)
  expect(Math.min(...drop.slice(1).map((d, k) => d - drop[k]!)), 'it never rises').toBeGreaterThanOrEqual(-1)
  expect(Math.max(...drop), 'a long way down').toBeGreaterThan(200)
  expect(seen.slice(first, last + 1).every((f) => f.stone), 'it is there all the way down').toBe(true)
  const heard = seen.find((f) => f.heard)
  expect(heard, 'the clatter comes').toBeTruthy()
  expect(heard!.t - from.t, 'late').toBeGreaterThan(1500)
  expect(heard!.t, 'after the stone is out of sight').toBeGreaterThan(seen[last]!.t)
  expect(seen[seen.length - 1]!.heard, 'and once').toBe(1)
  // Round 10, G1: it is heard from the column it fell down, which he has shuffled on past by then, and as from the
  // middle of the view's height. Where it was last seen it was `gone` ahead of him, and it drifts no more than 25 on.
  const at = await page.evaluate(() => { const w = window as unknown as Knife & { __sfxAt: ([number, number] | null)[] }; return { at: w.__sfxAt[w.__sfx.lastIndexOf('clatter')] ?? null, wide: w.__api.view()[0] } })
  expect(at.at, 'the clatter has a place in the view').not.toBeNull()
  const col = ((at.at?.[0] ?? -9) + 1) / 2 * at.wide, gone = seen[last]!.stone![0] - seen[last]!.me[0]
  expect(Math.abs(col - heard!.me[0]), 'near him, not across the view').toBeLessThan(100)
  expect(col - heard!.me[0], 'and no further ahead than it fell').toBeLessThan(gone + 25)
  expect(at.at?.[1], 'and not from below').toBe(0)
  expect(problems).toEqual([])
})

// Round 10, H12: on some visits a bank of cloud lies under the knife-edge in place of the haze, its top level with
// the far ridges. The visit's dice decide, so a seed in the address repeats it: seed=3 is a visit with the bank and
// seed=7 one with the haze. On a phone, which sees that far down, a band of the view well under his feet is read
// from the canvas: with the bank most of it is as pale as cloud, with the haze none of it is. The bank is painted
// once and does not move (so it is the same for a visitor who asked for reduced motion): read again a second later
// it is the same pixels. And the stone he knocks off falls into it and is gone at its top, no deeper, with its
// clatter still to come.
test('on some visits a bank of cloud lies still under the knife-edge, and takes the stone', async ({ browser }) => {
  test.setTimeout(150_000)
  const band = (page: Page) => page.evaluate(async () => {
    const w = window as unknown as Knife & { __info: { VW: number } }, c = document.querySelector('#c') as HTMLCanvasElement, copy = document.createElement('canvas'), g = copy.getContext('2d', { willReadFrequently: true })!
    const read = () => {
      const [W, H] = w.__api.view(), S = W / w.__info.VW, k = w.__knife()!, y = Math.round((k.me[1] + 165) * S), h = Math.round(40 * S)
      if (y + h > H) throw new Error(`the band at ${y} is off the foot of a view ${H} tall`)
      copy.width = W; copy.height = H; g.drawImage(c, 0, 0, W, H, 0, 0, W, H)
      return g.getImageData(0, y, W, h).data
    }
    // The view comes to rest on him first: on a busy machine that takes a while, and until then he is drawn elsewhere.
    for (let was = -1, same = 0, n = 0; same < 4 && n < 100; n++) { const y = w.__knife()!.me[1]; same = y === was ? same + 1 : 0; was = y; await new Promise((r) => { setTimeout(r, 150) }) }
    const a = read()
    await new Promise((r) => { setTimeout(r, 1200) })
    const b = read()
    let pale = 0, moved = 0
    for (let i = 0; i < a.length; i += 4) { if (a[i]! > 200) pale++; if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) moved++ }
    return { pale: pale / (a.length / 4), moved: moved / (a.length / 4), bank: w.__knife()!.bank }
  })
  const seen: Record<string, { pale: number; moved: number; bank: boolean | undefined }> = {}
  for (const [name, seed, reducedMotion] of [['haze', 7, 'no-preference'], ['bank', 3, 'no-preference'], ['again', 3, 'no-preference'], ['calm', 3, 'reduce']] as [string, number, 'reduce' | 'no-preference'][]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion })
    const problems = await open(page, `/?route=spire:trailhead&p=0.5&seed=${seed}`)
    await expect.poll(() => page.evaluate(() => (window as unknown as Knife).__api.scene()), { timeout: 15_000 }).toBe('climb')
    await expect.poll(() => page.evaluate(() => (window as unknown as Knife).__knife()?.mode), { timeout: 15_000 }).toBe('astride')
    seen[name] = await band(page)
    expect(problems).toEqual([])
    await page.close()
  }
  expect(seen.haze!.bank, 'seed 7 has the haze').toBe(false)
  expect(seen.haze!.pale, 'and no cloud under his feet').toBeLessThan(0.05)
  for (const name of ['bank', 'again', 'calm']) {
    expect(seen[name]!.bank, `seed 3 has the bank (${name})`).toBe(true)
    expect(seen[name]!.pale, `cloud across the view under his feet (${name})`).toBeGreaterThan(0.5)
    expect(seen[name]!.moved, `and it does not move (${name})`).toBeLessThan(0.005)
  }
  expect(seen.again!.pale, 'the same visit twice').toBe(seen.bank!.pale)
  const page = await browser.newPage()
  const problems = await open(page, '/?route=spire:trailhead&p=0.47&seed=3')
  await expect.poll(() => page.evaluate(() => (window as unknown as Knife).__api.scene()), { timeout: 15_000 }).toBe('climb')
  const fall = await stoneFall(page), drop = fall.filter((f) => f.stone).map((f) => f.stone![1] - f.me[1])
  expect(drop.length, 'frames with the stone in them').toBeGreaterThan(15)
  expect(Math.max(...drop), 'it falls as far as the cloud').toBeGreaterThan(120)
  expect(Math.max(...drop), 'and no further').toBeLessThan(175)
  expect(fall[fall.length - 1]!.heard, 'its clatter comes up all the same, once').toBe(1)
  expect(problems).toEqual([])
  await page.close()
})

// Round 10: the storm's cloud on a climb takes its noise a row at a time (noiseRow in core.js), which must be
// the same noise vnoise gives pixel by pixel.
test('noise worked out a row at a time is the noise asked for pixel by pixel', async ({ page }) => {
  await open(page, '/')
  expect(await page.evaluate(async () => {
    type Core = { vnoise: (x: number, y: number, s: number) => number; noiseRow: (out: Float64Array, n: number, step: number, shift: number, div: number, y: number, s: number) => void }
    const { vnoise, noiseRow } = (await import(new URL('./core.js', location.origin).href)) as Core, out = new Float64Array(400), off: number[][] = []
    for (const [step, shift, div, y, s] of [[2, 0, 46, 0, 256], [2, 1234.567, 23, 17.3, 253], [2, -80.25, 30, 99.75, 258], [1, 5e4 + 0.1, 12, 3, 320]] as const) {
      noiseRow(out, 400, step, shift, div, y, s)
      out.forEach((v, i) => { if (v !== vnoise((i * step + shift) / div, y, s)) off.push([step, shift, i]) })
    }
    return off
  })).toEqual([])
})
