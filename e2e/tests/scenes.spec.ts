// The scenes' part of round 8 (L8 to L13): the map's alpenglow at camp, on the walk to camp and in the larch
// basin, Mount Monolith over the forest's rim, the rainbow in the fall's spray, the glacier lilies, the ice
// axes and rope at camp, and the climbers on the wall.
import { type Page, expect, test } from '@playwright/test'
import { open, info } from './support.ts'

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
const GLOW: Record<string, { cols: [string, number][]; rows: number }> = {
  camp: { cols: [['lamp', 0], ['ochre', 3]], rows: 0.5 },
  approach: { cols: [['snow', 1], ['snow', 2], ['snow', 3]], rows: 0.3 },
  larches: { cols: [['lamp', 0], ['snow', 1], ['snow', 2], ['snow', 3]], rows: 0.2 },
}
// How many pixels of that part of the view are in those colours, as the light is now.
const glowPixels = (page: Page, scene: string) => page.evaluate(async ({ cols: want, rows }) => {
  const core = (await import(new URL('./core.js', location.href).href)) as { R: Record<string, number[]>; DAY: number[][]; DUSK: number[][] }
  const mix = (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix
  const cols = want.map(([ramp, step]) => core.R[ramp]?.[step] ?? 0).map((i) => [0, 1, 2].map((k) => { const a = core.DAY[i]?.[k] ?? 0; return Math.round(a + ((core.DUSK[i]?.[k] ?? 0) - a) * mix) }))
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }, h = Math.floor(v.VH * rows)
  const copy = document.createElement('canvas'); copy.width = v.VW; copy.height = h
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, v.VW, h, 0, 0, v.VW, h)
  const d = g.getImageData(0, 0, v.VW, h).data
  let n = 0
  for (let o = 0; o < d.length; o += 4) if (cols.some((k) => d[o] === k[0] && d[o + 1] === k[1] && d[o + 2] === k[2])) n++
  return n
}, GLOW[scene] ?? { cols: [], rows: 0 })

// Round 8, L8: the light turning to Dusk with one of these scenes on screen starts the map's alpenglow, and the
// scene lights its summits with it, so the board has it as observed. By Day nothing glows. The glow is counted in
// its colours too, since the board's flag is set before the glow is painted (K6).
for (const scene of ['camp', 'approach', 'larches']) {
  test(`the alpenglow lights the summits in ${scene} as the light turns`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await open(page, '/?arrive=0')
    await goTo(page, scene)
    await page.waitForTimeout(1500)
    expect(await sawGlow(page)).toBe(false)
    expect(await mixNow(page)).toBe(0)
    expect(await glowPixels(page, scene), 'pixels in the glow\'s colours by Day').toBe(0)
    await page.evaluate(() => (window as unknown as Scenes).__api.setTheme('dark'))
    await expect.poll(() => sawGlow(page), { timeout: 15_000 }).toBe(true)
    // Once the light is wholly Dusk's, so the colours are known to the last bit, the glow is on the summits.
    await expect.poll(() => mixNow(page), { timeout: 15_000 }).toBe(1)
    await expect.poll(() => glowPixels(page, scene), { timeout: 15_000, message: 'pixels in the glow\'s colours at Dusk' }).toBeGreaterThan(400)
    expect(await page.evaluate(() => (window as unknown as Scenes).__api.scene())).toBe(scene)
    expect(problems).toEqual([])
  })
}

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
  await page.waitForTimeout(2500)
  return problems
}

// Round 8, L9: on the forest's last steps Mount Monolith's snow stands over the far shore (its snow's shades, which
// nothing else in the forest's sky has), and in the thick of the forest it does not.
const SNOW = [[162, 180, 216], [202, 216, 238], [238, 244, 252]]
test('Mount Monolith rises over the rim at the forest\'s end', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openAt(page, 'lake', 0.585, 'forest')
  expect(await count(page, SNOW, [0, 0, 1, 0.45])).toBeGreaterThan(300)
  expect(problems).toEqual([])
})
test('Mount Monolith does not show in the thick of the forest', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openAt(page, 'lake', 0.3, 'forest')
  expect(await count(page, SNOW, [0, 0, 1, 0.45])).toBe(0)
  expect(problems).toEqual([])
})

// Round 8, L10: a bow in the fall's spray by Day while the sun is out over the forest, in the map's rainbow's
// colours, and none under the marine layer or at Dusk.
const BOW = [[255, 138, 72], [92, 188, 104], [92, 156, 232], [133, 102, 224]]
test('a rainbow stands in the spray while the sun is out', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openAt(page, 'lake', 0.5, 'forest')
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
const answer = async (page: Page, act: string, sound: string | null) => {
  await page.evaluate(() => { (window as unknown as Walk).__sfx.length = 0 })
  if (!sound) {
    const at = await hit(page, act)
    if (at) await page.mouse.click(at[0], at[1])
    return
  }
  await expect.poll(async () => { const at = await hit(page, act); if (at) await page.mouse.click(at[0], at[1]); return page.evaluate(() => (window as unknown as Walk).__sfx) }, { timeout: 10_000, intervals: [800], message: `${act}'s sound` }).toContain(sound)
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
  await answer(page, 'jay', 'chirp')
  await page.evaluate(() => (window as unknown as Walk).__api.setTheme('dark'))
  await expect.poll(() => page.evaluate(() => (window as unknown as Walk).__api.can('eyeshine')), { timeout: 15_000 }).toBe(true)
  let p = (await info(page))?.p ?? 0
  const eyes = async () => { await page.evaluate(() => (window as unknown as Walk).__api.trigger('eyeshine')); await page.waitForTimeout(200); return hit(page, 'deer') }
  while (!(await eyes())) {
    p += 0.004
    expect(p, 'the deer in the forest').toBeLessThan(1)
    await page.evaluate((q) => (window as unknown as Walk).__api.scrub(q), p)
    expect(await page.evaluate(() => (window as unknown as Walk).__api.scene()), 'the deer before the forest ends').toBe('forest')
  }
  await answer(page, 'deer', 'snort')
  expect(problems).toEqual([])
})

// Round 8, K5: the view stays on the painted strip (ENGINE.md, Side scenes: a scene whose strip does not wrap clamps
// its camera between 0 and the strip's width less the window's). At both ends of the West Ridge and of two climbs, the
// first and the last 12 columns of the picture are each read from a copy of the frame, and neither may be a band of one
// colour from top to bottom. This sees a picture that stops short of the window's edge; it cannot see a camera past
// the strip's end, which shows the strip's other end (the strips are drawn round and round), and only the wall's
// start brings the camera to its clamp at 1440 by 900.
const flatEdges = (page: Page) => page.evaluate(() => {
  const c = document.querySelector('#c') as HTMLCanvasElement, v = window.__info as unknown as { VW: number; VH: number }
  const copy = document.createElement('canvas'); copy.width = v.VW; copy.height = v.VH
  const g = copy.getContext('2d') as CanvasRenderingContext2D
  g.drawImage(c, 0, 0, v.VW, v.VH, 0, 0, v.VW, v.VH)
  const d = g.getImageData(0, 0, v.VW, v.VH).data
  const flat = (x0: number) => { const o0 = x0 * 4; for (let y = 0; y < v.VH; y++) for (let x = x0; x < x0 + 12; x++) { const o = (y * v.VW + x) * 4; if (d[o] !== d[o0] || d[o + 1] !== d[o0 + 1] || d[o + 2] !== d[o0 + 2]) return false } return true }
  return { left: flat(0), right: flat(v.VW - 12) }
})
type Ends = { __api: { scrub: (p: number) => Promise<void>; scene: () => string } }
const scrubTo = async (page: Page, p: number, scene: string) => {
  await page.evaluate((q) => (window as unknown as Ends).__api.scrub(q), p)
  await expect.poll(() => page.evaluate(() => (window as unknown as Ends).__api.scene()), { timeout: 15_000 }).toBe(scene)
  await page.waitForTimeout(800)
}
test('the view stays on the painted strip at both ends of the West Ridge', async ({ page }) => {
  test.setTimeout(90_000)
  // Where the wall's stretch of the route starts and ends: jumpTo puts him 3% into it, and the end is found by halving.
  const problems = await open(page, '/?arrive=0')
  await clear(page)
  await goTo(page, 'wall')
  const a = (await info(page))?.p ?? 0
  const end = await page.evaluate(async (from) => {
    const api = (window as unknown as Ends).__api
    let lo = from, hi = 1
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; await api.scrub(mid); if (api.scene() === 'wall') lo = mid; else hi = mid }
    return lo
  }, a)
  const start = (a - 0.03 * end) / 0.97, span = end - start
  for (const p of [start + 0.01 * span, end - 0.01 * span]) {
    await scrubTo(page, p, 'wall')
    expect(await flatEdges(page), `the wall at ${p.toFixed(3)}`).toEqual({ left: false, right: false })
  }
  expect(problems).toEqual([])
})
for (const id of ['bluebird', 'kubernetes-manifests']) {
  test(`the view stays on the painted strip at both ends of the climb of ${id}`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await openAt(page, `spire:${id}`, 0.01, 'climb')
    expect(await flatEdges(page), 'its foot').toEqual({ left: false, right: false })
    await scrubTo(page, 0.99, 'climb')
    expect(await flatEdges(page), 'its top').toEqual({ left: false, right: false })
    expect(problems).toEqual([])
  })
}
