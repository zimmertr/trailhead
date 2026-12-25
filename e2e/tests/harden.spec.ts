// Round 8, part K: the review's open findings (K2), each held by a test of what the page does.
import { type Page, expect, test } from '@playwright/test'
import { open, info, watch, scrub } from './support.ts'

type Field = { VW: number; VH: number; rows: number; inFrame: number } | null
type Beast = { critter: string; x: number; y: number; fx: number; fy: number; walker?: boolean; ok?: unknown; mum?: Beast; places?: Record<string, { to: [number, number] } | null> }
type Crit = { __crit: { items: Beast[] }; __api: { look: (x: number, y: number) => void; saw: () => Set<string>; clock: () => { hour: string } } }
const crit = (page: Page) => page.evaluate(() => (window as unknown as Crit).__crit.items.length)

// K2.1: the off-route page's snow is carved while the browser is idle, before the page is shown, so its first
// frame makes none of it.
test('the off-route page has its snow carved before its first frame', async ({ page }) => {
  const problems = await open(page, '/')
  const made = () => page.evaluate(async () => { const m = (await import(new URL('./offroute.js', location.origin).href)) as { fieldMade: () => Field }; return m.fieldMade() })
  // The module arrives as the off-route page is asked for; the map is still on screen while the idle time carves.
  await expect.poll(async () => { const f = await made(); return f ? f.rows === f.VH && f.inFrame === 0 : false }, { timeout: 10_000 }).toBe(true)
  expect((await info(page))?.scene).toBe('world')
  await page.evaluate(() => { location.hash = 'no-such-trail' })
  await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe('offroute')
  await watch(page)
  const f = await made(), i = (await page.evaluate(() => window.__info)) as unknown as { VW: number; VH: number }
  expect(f).toEqual({ VW: i.VW, VH: i.VH, rows: i.VH, inFrame: 0 })
  expect(problems).toEqual([])
})

// K2.2: the debug panel's Shade button brings a cloud's shadow over him wherever he stands on the map. Up the
// Spires' trail he is far from the row the first cloud keeps, which it never reached before.
test('the Shade button brings a cloud shadow over him on the map', async ({ page }) => {
  test.setTimeout(90_000)
  // Opened at the Trailhead and put on the Spires' route from there: an address that opens on that route leaves the
  // page's preloaded fonts unused, which Firefox warns about after a few seconds.
  const problems = await open(page, '/?arrive=0')
  await page.evaluate(() => (window as unknown as { __api: { setRoute: (r: string) => Promise<void> } }).__api.setRoute('spires'))
  await scrub(page, 0.2)
  await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe('world')
  // How bright the ground round him is: a copy of the frame, read from a canvas of its own.
  const light = () => page.evaluate(() => {
    const src = document.querySelector('canvas'), i = window.__info as unknown as { fx: number; fy: number }
    if (!src || !i) return 0
    const c = document.createElement('canvas'); c.width = 60; c.height = 30
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return 0
    g.drawImage(src, Math.round(i.fx) - 30, Math.round(i.fy) - 5, 60, 30, 0, 0, 60, 30)
    const d = g.getImageData(0, 0, 60, 30).data
    let s = 0
    for (let j = 0; j < d.length; j += 4) s += (d[j] ?? 0) + (d[j + 1] ?? 0) + (d[j + 2] ?? 0)
    return s / (d.length / 4)
  })
  // The view settles to its size for the trail first (the hand-off from the opening's zoom), with him in it.
  const view = () => page.evaluate(() => { const i = window.__info as unknown as { S: number; fx: number; fy: number }; return [i.S, Math.round(i.fx), Math.round(i.fy)].join(' ') })
  await expect.poll(async () => { const a = await view(); await page.waitForTimeout(1000); const b = await view(); return a === b && Number(b.split(' ')[2]) > 20 }, { timeout: 30_000 }).toBe(true)
  const before = await light()
  expect(await page.evaluate(() => window.__api.trigger('shade'))).toBe(true)
  let least = before
  for (let k = 0; k < 20 && least > before * 0.93; k++) { await page.waitForTimeout(1000); least = Math.min(least, await light()) }
  expect(least, 'the ground round him a step darker under the shadow').toBeLessThan(before * 0.93)
  expect(problems).toEqual([])
})

// K2.3: the herd's places at the water are worked out while the browser is idle, before Dusk, and they are the
// places the change of hour finds itself: a page opened at Dusk works them out in its first frame, and the herd
// stands where it stands after a day that turned to Dusk.
test('the herd\'s places at the water are found ahead, and are the ones the hour would find', async ({ page }) => {
  test.setTimeout(90_000)
  const places = () => page.evaluate(() => (window as unknown as Crit).__crit.items.filter((a) => a.critter === 'elk' && a.walker && a.ok && !a.mum).map((a) => (a.places && 'water' in a.places ? (a.places.water ? a.places.water.to.map(Math.round).join(',') : 'none') : null)))
  let problems = await open(page, '/?homes=0&time=2')
  expect(await crit(page)).toBeGreaterThan(0)
  await expect.poll(async () => (await places()).every((p) => p !== null), { timeout: 30_000 }).toBe(true)
  expect(await page.evaluate(() => (window as unknown as Crit).__api.clock().hour)).not.toBe('dusk')
  const ahead = await places()
  expect(ahead.length).toBeGreaterThan(1)
  expect(problems).toEqual([])
  problems = await open(page, '/?homes=0&dusk=1')
  await watch(page)
  expect(await places()).toEqual(ahead)
  expect(problems).toEqual([])
})

// K2.4: low tide counts as observed only when the flat it bares is in the view, never from off screen.
test('low tide counts as observed only when its flat is in the view', async ({ page }) => {
  test.setTimeout(150_000)
  type Sea = { __crit: { where: (name: string) => [number, number] | null; findPool: (t: number) => unknown }; __api: { now: () => number; trigger: (name: string) => boolean } }
  const problems = await open(page, '/?arrive=0')
  const at = await page.evaluate(() => (window as unknown as Sea).__crit.where('tide'))
  const VH = (await page.evaluate(() => (window.__info as unknown as { VH: number }).VH))
  expect(at).not.toBeNull()
  if (!at) return
  const [px, py] = at
  const seen = () => page.evaluate(() => (window as unknown as Crit).__api.saw().has('tide'))
  const low = () => page.evaluate(() => { const w = window as unknown as Sea; return !!w.__crit.findPool(w.__api.now()) })
  // The view is moved by the look the debug panel's drag uses, a few times over until it sits where it was asked.
  const look = { x: 0, y: 0 }
  const put = async (x: number | null, y: number) => { for (let n = 0; n < 4; n++) { const o = (await page.evaluate(() => window.__info?.o)) ?? { x: 0, y: 0 }; look.x += (x ?? o.x) - o.x; look.y += y - o.y; await page.evaluate(([a, b]) => (window as unknown as Crit).__api.look(a ?? 0, b ?? 0), [look.x, look.y]); await page.waitForTimeout(300) } return (await page.evaluate(() => window.__info?.o)) ?? { x: 0, y: 0 } }
  // The big pool just below the bottom edge (down first, then across, so it never passes through the view): its
  // flat is out of sight, but within the 60 pixels that used to count.
  await put(null, py - VH - 30)
  const o = await put(0, py - VH - 30)
  const below = py - o.y - VH
  expect(below, 'the pool\'s middle below the view').toBeGreaterThan(16)
  expect(below).toBeLessThan(60)
  expect(px - o.x).toBeGreaterThan(20)
  // Then the tide goes out (the debug panel's button), and stays out a while unseen.
  expect(await page.evaluate(() => (window as unknown as Sea).__api.trigger('tide'))).toBe(true)
  await expect.poll(low, { timeout: 90_000 }).toBe(true)
  await page.waitForTimeout(2500)
  expect(await low()).toBe(true)
  expect(await seen()).toBe(false)
  await put(0, py - VH / 2)
  await expect.poll(seen, { timeout: 8_000 }).toBe(true)
  expect(problems).toEqual([])
})

// K2.5: young go with their mother when the hour moves her. No kind with young has a place for the hour yet, so a
// page opened at Dusk keeps the rule, and the rule catches what a place for one would do without its young: the
// nanny moved by the hour (her day home kept, as the hour keeps it) and her kid left where it stood.
test('a young animal is never left behind when the hour moves its mother', async ({ page }) => {
  const problems = await open(page, '/?dusk=1')
  await watch(page)
  expect(await page.evaluate(() => window.__rules?.() ?? ['the map did not report its rules'])).toEqual([])
  const broken = await page.evaluate(() => {
    const kid = (window as unknown as Crit).__crit.items.find((a) => a.mum)
    if (!kid || !kid.mum) return ['no young on the map']
    const mum = kid.mum as Beast & { away?: unknown }
    mum.away = { home: [mum.x, mum.y], route: [] }
    kid.x = kid.fx = mum.x + 200
    const out = window.__rules?.() ?? []
    mum.away = null
    return out
  })
  expect(broken.some((r) => /young .* left far from its mother/.test(r))).toBe(true)
  expect(problems).toEqual([])
})

// K3: every side scene says where its animals are, in the shape the map's window.__animals gives, so the soak can
// check them as it checks the map's. Each scene below has these in its first view.
test('each side scene says where its animals are, for the soak', async ({ page }) => {
  test.setTimeout(120_000)
  type Zoo = { __api: { jumpTo: (s: string) => Promise<void> }; __animals: () => { k: string; col: string; x: number; y: number; w: number; st: string; mum: number; ground?: boolean }[] }
  const problems = await open(page, '/?arrive=0')
  const want: Record<string, string[]> = { forest: ['elk', 'slug'], lakeside: ['chick', 'loon', 'marmot'], larches: ['goat', 'pika'], approach: ['marmot'], camp: ['goat'] }
  let first = true
  for (const [scene, kinds] of Object.entries(want)) {
    await page.evaluate((s) => (window as unknown as Zoo).__api.jumpTo(s), scene)
    await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe(scene)
    // K6: a scene notes its animals only once it has been asked for them, so the first answer is empty; after a
    // frame the list is there.
    if (first) expect(await page.evaluate(() => (window as unknown as Zoo).__animals()), 'nothing noted before the first ask').toEqual([])
    first = false
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await expect.poll(() => page.evaluate(() => [...new Set((window as unknown as Zoo).__animals().map((a) => a.k))].sort()), { timeout: 10_000, message: scene }).toEqual(expect.arrayContaining(kinds))
    const all = await page.evaluate(() => (window as unknown as Zoo).__animals())
    for (const a of all) expect(typeof a.x === 'number' && typeof a.y === 'number' && a.w >= 0 && ['land', 'swimmer', 'flyer', 'perch'].includes(a.col), `${scene}: ${JSON.stringify(a)}`).toBe(true)
    // An animal whose scene knows its ground stands on it: the larch basin's nanny and kid on their slab.
    for (const a of all) expect(a.ground, `${scene}: ${JSON.stringify(a)} is off its ground`).not.toBe(false)
    // A young one names its mother by her place in the list: camp's kid, her nanny.
    if (scene === 'camp') expect(all.some((a) => a.mum >= 0 && all[a.mum]?.k === 'goat'), `${scene}: the kid has its mother`).toBe(true)
  }
  // The forest's owl sits in the hollow of Infinite Loop, a picture of its own (round 10, I3), and is noted there.
  await page.evaluate(() => window.__api.toTrail('loop', 0.4))
  await expect.poll(() => page.evaluate(() => (window as unknown as Zoo).__animals().map((a) => a.k)), { timeout: 10_000, message: 'Infinite Loop' }).toContain('owl')
  expect(problems).toEqual([])
})
