// The events and the debug panel (round 8, K1): the start buttons, the alpenglow with the light,
// the view sent to where an event happens, and the panel's rings, animal acts and line on the sky.
import { type Page, expect, test } from '@playwright/test'
import { open, info, axe, found, atRest } from './support.ts'

// Round 8, E2: life at every place. Each of the eleven events TJ kept (the sunbreak went on 25 November) for the Spires, the Peak, Reflection
// Lake and the rainforest has a start button in the debug panel, happens where the view is sent, and counts
// as seen for the conditions board.
test('the events at the Spires, the Peak, the lake and the rainforest start from the debug panel', async ({ page }) => {
  const problems = await open(page, '/')
  type Life = { __api: { saw: () => Set<string>, trigger: (id: string) => boolean, showEvent: (id: string) => number } }
  const saw = (name: string) => page.evaluate((n) => (window as unknown as Life).__api.saw().has(n), name)
  const start = (name: string) => page.evaluate((n) => { const a = (window as unknown as Life).__api; a.showEvent(n); return a.trigger(n) }, name)
  await expect.poll(() => saw('cats'), { timeout: 15_000 }).toBe(true)
  // By Day nine of them can happen. The alpenglow and the owl's call wait for Dusk, and their buttons say no.
  for (const id of ['rockfall', 'calve', 'pair', 'talus', 'band', 'calm', 'ducks', 'treefall']) expect(await start(id), id).toBe(true)
  for (const id of ['alpenglow', 'hoot']) expect(await start(id), id).toBe(false)
  expect(await saw('rainbow')).toBe(false)
  expect(await start('rainbow')).toBe(true)
  await expect.poll(() => saw('rainbow'), { timeout: 20_000 }).toBe(true)
  // One button for each place, its events in the list under it.
  await page.locator('#b-debug').click()
  for (const place of ['Sideproject Spires', 'Proficiency Peak', 'Reflection Lake', 'Rainforest']) await expect(page.locator('#debug .split-row .plank').filter({ hasText: place })).toHaveCount(1)
  for (const name of ['Rockfall off a tower', 'Glacier calves', 'Ravens ride the updraft', 'Rocks down the talus', 'Goats cross the talus', 'Dead calm', 'Ducks land', 'Tree falls', 'Rainbow (Day)', 'Owl calls (Dusk)']) await expect(page.locator('#debug .split-list .plank').filter({ hasText: name })).toHaveCount(1)
  await page.evaluate(() => { location.hash = 'kiosk' })
  const seen = page.locator('#sheet .board .seen'), told = page.locator('#sheet .board .told')
  await expect(seen.locator('li').filter({ hasText: /rainbow/i })).toHaveCount(1)
  await expect(told.locator('li').filter({ hasText: /rainbow/i })).toHaveCount(0)
  await expect(told.locator('li').filter({ hasText: /an owl calling in the rainforest/i })).toHaveCount(1)
  expect(problems).toEqual([])
})

// Round 9, G7: ice calves into Mount Monolith's moraine lakes as it does into the Spires' lake, where the wall of
// ice (G1) meets the water. It has a start button among Monolith's, and counts as seen for the conditions board.
test('ice calves into the moraine lakes below Mount Monolith, from its start button too', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  type Calve = { __api: { saw: () => Set<string>, trigger: (id: string) => boolean, showEvent: (id: string) => number }, __life: { where: (id: string) => number[] | null } }
  await expect.poll(() => page.evaluate(() => !!(window as unknown as Calve).__life), { timeout: 15_000 }).toBe(true)
  // Where it happens: water painted into the mountain's picture, with the blue of the ice wall just above it.
  const spot = await page.evaluate(async () => {
    const p = (window as unknown as Calve).__life.where('tarncalve'); if (!p) return null
    const land = (await import(new URL('./land.js', location.origin).href)) as { NW: number; LAND: { g: Uint8Array; painted: Uint8Array } }
    const core = (await import(new URL('./core.js', location.origin).href)) as { RAMP_OF: Record<number, string> }
    const at = (x: number, y: number) => y * land.NW + x, [x, y] = p as [number, number]
    return { painted: land.LAND.painted[at(x, y)] === 1, water: core.RAMP_OF[land.LAND.g[at(x, y)]!], above: core.RAMP_OF[land.LAND.g[at(x, y - 1)]!] }
  })
  expect(spot, 'a place for it').not.toBeNull()
  expect(spot).toEqual({ painted: true, water: 'tarn', above: 'serac' })
  const saw = () => page.evaluate(() => (window as unknown as Calve).__api.saw().has('tarncalve'))
  expect(await saw()).toBe(false)
  expect(await page.evaluate(() => { const a = (window as unknown as Calve).__api; a.showEvent('tarncalve'); return a.trigger('tarncalve') })).toBe(true)
  await expect.poll(saw, { timeout: 15_000 }).toBe(true)
  await page.locator('#b-debug').click()
  await expect(page.locator('#debug .plank').filter({ hasText: 'Ice calves into a moraine lake' })).toHaveCount(1)
  expect(problems).toEqual([])
})

// TJ, 25 November: the alpenglow lights every mountain, so it is a button of its own and not one of the
// Spires'; it comes with the light, not on a clock of its own; and a start button whose event cannot happen
// at this time of day is greyed out, and comes back when the light turns.
type Glow = { __api: { saw: () => Set<string>, zoom: (d: number) => boolean, setTheme: (t: string) => void } }
const sawGlow = (page: Page) => page.evaluate(() => (window as unknown as Glow).__api.saw().has('alpenglow'))
const zoomOut = (page: Page) => page.evaluate(() => { for (let i = 0; i < 6; i++) (window as unknown as Glow).__api.zoom(-1) })
test('the alpenglow comes as the light turns to Dusk, and a start button that cannot happen now is greyed out', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  await zoomOut(page)
  await page.locator('#b-debug').click()
  const button = (name: string) => page.locator('#debug > .plank').filter({ hasText: name })
  await expect(page.locator('#debug .split-list .plank').filter({ hasText: 'Alpenglow' })).toHaveCount(0)
  for (const name of ['Alpenglow (Dusk)', 'Shooting star (Dusk)']) await expect(button(name)).toHaveAttribute('aria-disabled', 'true')
  await expect(button('Tumbleweed')).not.toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('#debug .split-list .plank').filter({ hasText: 'Rainbow (Day)' })).not.toHaveAttribute('aria-disabled', 'true')
  // Greyed out, it does nothing.
  await button('Alpenglow (Dusk)').click({ force: true })
  await page.waitForTimeout(1500)
  expect(await sawGlow(page)).toBe(false)
  // The light turns: the buttons change places and the peaks glow, with nothing pressed.
  await page.evaluate(() => (window as unknown as Glow).__api.setTheme('dark'))
  await expect(button('Alpenglow (Dusk)')).not.toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('#debug .split-list .plank').filter({ hasText: 'Rainbow (Day)' })).toHaveAttribute('aria-disabled', 'true')
  await expect.poll(() => sawGlow(page), { timeout: 15_000 }).toBe(true)
  expect(problems).toEqual([])
})

// A page that opens at Dusk has not seen the light turn, so nothing glows; and on the clock the glow comes
// back before sunrise (time=350 is 20 seconds before it).
test('the alpenglow comes back before sunrise, and a page opened at Dusk does not start one', async ({ page, browser }) => {
  const held = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const heldProblems = await open(held, '/?arrive=0&dusk=1')
  await zoomOut(held)
  await held.waitForTimeout(4000)
  expect(await sawGlow(held)).toBe(false)
  expect(heldProblems).toEqual([])
  await held.close()

  const problems = await open(page, '/?arrive=0&time=350')
  await zoomOut(page)
  await expect.poll(() => sawGlow(page), { timeout: 20_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Until round 10 the light had to turn more than two seconds after the page opened, and once the page opened quicker
// (B9) a visitor could turn it sooner than that and see no glow.
test('the alpenglow comes when the light is turned as soon as the page is up', async ({ page }) => {
  // speed=0 holds the scenes' clock where the page opened, so the light turns no time after it however slow the machine is.
  const problems = await open(page, '/?arrive=0&speed=0')
  await page.evaluate(() => (window as unknown as { __api: { setTheme: (t: string) => void } }).__api.setTheme('dark'))
  await expect.poll(() => page.evaluate(() => (window as unknown as { __api: { clock: () => { mix: number } } }).__api.clock().mix), { timeout: 15_000 }).toBeGreaterThan(0.6)
  await page.evaluate(() => (window as unknown as { __api: { setSpeed: (k: number) => void } }).__api.setSpeed(1))
  await expect.poll(() => page.evaluate(() => { const w = window as unknown as { __api: { now: () => number }; __life: { alpenglow: (t: number) => number } }; return w.__life.alpenglow(w.__api.now()) }), { timeout: 15_000 }).toBeGreaterThan(0.2)
  expect(problems).toEqual([])
})

test('every start button with a place on the map moves the view there and keeps it on the map',async ({ page }) => {
  const problems = await open(page, '/')
  for (const name of ['tumble', 'devil', 'avalanche', 'serac', 'lens']) {
    await page.evaluate((n) => window.__api.showEvent(n), name)
    await page.waitForTimeout(400)
    const o = (await info(page))?.o
    expect(Number.isFinite(o?.x) && Number.isFinite(o?.y), `the view after showing ${name}`).toBe(true)
  }
  expect(problems).toEqual([])
})

// A debug start button on the map first moves the view to where its event happens (round 6, note 26), and
// related events share one split button whose arrow lists each (note 27).
test('the debug panel shows a map event where it happens, from a split button', async ({ page }) => {
  const problems = await open(page, '/')
  await page.keyboard.press('Backquote')
  const before = (await info(page))?.o
  const avalanche = page.locator('#debug .split', { hasText: 'Avalanche' })
  await avalanche.locator('.more').click()
  await expect(avalanche.getByRole('menuitem')).toHaveCount(3)
  await avalanche.getByRole('menuitem').first().click()
  await expect.poll(async () => { const o = (await info(page))?.o; return o && before ? Math.hypot(o.x - before.x, o.y - before.y) : 0 }, { timeout: 5_000 }).toBeGreaterThan(100)
  expect(problems).toEqual([])
})

// Round 8, H13: the debug panel rings every sign and every animal home, starts any one thing an animal does,
// and says in one line what the sky is doing.
test('the debug panel has the sign and home rings, a list of animal acts and a line on the sky', async ({ page }) => {
  type Herd = { __crit: { items: { critter: string; does?: string[]; st: string; act?: string }[] } }
  const problems = await open(page, '/?debug=signs,homes&rain=40')
  const panel = page.locator('#debug')
  await expect(panel).toBeVisible()
  // Both switches came on from the address and are drawn without a complaint.
  for (const name of ['Sign names', 'Animal homes']) await expect(panel.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
  // Forty seconds into the marine layer's round it drizzles, and Clear sky ends it.
  const sky = panel.locator('.skyline')
  await expect(sky).toHaveText('Sky: drizzle under the marine layer')
  await panel.getByRole('button', { name: 'Clear sky' }).click()
  await expect(sky).toHaveText('Sky: clear', { timeout: 5_000 })
  // The bull elk's own five things are in the list, and Start makes him bugle.
  const [who, what] = [panel.locator('select[aria-label="Animal acts"]').first(), panel.locator('select[aria-label="Animal acts"]').nth(1)]
  await who.selectOption({ label: 'Bull elk' })
  expect(await what.locator('option').allInnerTexts()).toEqual(['Graze', 'Bugle', 'Bed down', 'Thrash the brush', 'Trot off'])
  await what.selectOption({ label: 'Bugle' })
  await panel.getByRole('button', { name: 'Start', exact: true }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as Herd).__crit.items.some((a) => a.critter === 'elk' && a.st === 'act' && a.act === 'bugle')), { timeout: 8_000 }).toBe(true)
  await page.waitForTimeout(500)
  expect(await axe(page).then(found)).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, K6: a timed event asks whether it may happen (the hour, the light) once, when it is first met, and plays
// out whole or not at all (L7). The shared clock of every event table, makeClock in events.js, keeps the answer.
test('a timed event that could not happen when it started stays away, and one that could plays out whole', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  const got = await page.evaluate(async (path) => {
    type Clock = { now: (k: string, t: number) => [number, number] | null }
    const { makeClock } = (await import(path)) as { makeClock: (EV: Record<string, { slot: number; first: number; dur: number; ok: () => boolean }>) => Clock }
    const run = (ok: (i: number) => boolean) => { let i = 0; const c = makeClock({ x: { slot: 10, first: 5, dur: 4, ok: () => ok(i) } }), out: number[] = []; for (; i < 400; i++) { const e = c.now('x', i / 10); out.push(e ? e[0] : 0) } return out }
    // Where the first two happenings fall when nothing stands in their way.
    const all = run(() => true), first = all.find((n) => n > 0) ?? 0, second = all.find((n) => n > first) ?? 0
    const of = (n: number) => all.flatMap((m, i) => (m === n ? [i] : []))
    const A = of(first), B = of(second), midA = A[A.length >> 1] ?? 0, midB = B[B.length >> 1] ?? 0
    // The first may not happen as it starts, and may by its middle; the second may as it starts, and not after its middle.
    const some = run((i) => (A.includes(i) ? i >= midA : B.includes(i) ? i < midB : true))
    return { a: A.map((i) => some[i]), b: B.map((i) => some[i]), lengths: [A.length, B.length] }
  }, `${new URL('/events.js', page.url()).href}`)
  expect(got.lengths[0]).toBeGreaterThan(30)
  expect(got.lengths[1]).toBeGreaterThan(30)
  expect(got.a.every((n) => n === 0)).toBe(true)
  expect(got.b.every((n) => (n ?? 0) > 0)).toBe(true)
  expect(problems).toEqual([])
})

// Round 10, F1: some events lean on the sky and the hour: rockfall comes most after the drizzle, calving on a warm
// afternoon, the dead calm in the morning. The chance is read from the events' own table with the page's clock
// stopped, at an hour (time=) and a point of the marine layer's round (rain=) the address sets, so nothing here waits
// for one to happen.
test('rockfall leans on the rain, calving on the afternoon and the calm on the morning', async ({ page }) => {
  test.setTimeout(120_000)
  type Lean = { __life: { chance: (k: string) => number }; __api: { skyNow: () => string[]; clock: () => { hour: string }; trigger: (id: string) => boolean } }
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const EVENTS = ['rockfall', 'calve', 'tarncalve', 'calm', 'pair']
  const plain = { rockfall: 0.5, calve: 0.5, tarncalve: 0.5, calm: 0.3, pair: 1 }
  for (const [address, sky, hour, lean] of [
    ['time=120&rain=140', 'clear', 'midday', {}],
    ['time=20&rain=140', 'clear', 'morning', { calm: 1 }],
    ['time=220&rain=140', 'clear', 'evening', { calve: 1, tarncalve: 1 }],
    ['time=120&rain=50', 'drizzle', 'midday', {}],
    ['time=120&rain=95', 'fog', 'midday', { rockfall: 1 }],
    ['time=330&rain=140', 'clear', 'dusk', {}],
  ] as [string, string, string, Partial<typeof plain>][]) {
    const problems = await open(page, `/?arrive=0&seed=1&${address}`)
    await page.clock.runFor(200)
    const got = await page.evaluate((names) => { const w = window as unknown as Lean; return { sky: w.__api.skyNow(), hour: w.__api.clock().hour, odds: Object.fromEntries(names.map((n) => [n, w.__life.chance(n)])) } }, EVENTS)
    expect(got, address).toEqual({ sky: [sky], hour, odds: { ...plain, ...lean } })
    // A lean and never a lock: each starts from its button whatever the sky and the hour.
    for (const id of EVENTS) expect(await page.evaluate((n) => (window as unknown as Lean).__api.trigger(n), id), `${id} at ${address}`).toBe(true)
    expect(problems).toEqual([])
  }
})

// The clock keeps to the chance it is given: every happening at 1, none at 0, half of them at a half, the same ones on
// every visit with the same seed; and what a button starts is never thrown for.
test('an event with a chance happens that often, and always when its button starts it', async ({ page }) => {
  const problems = await open(page, '/?arrive=0&seed=1')
  const got = await page.evaluate(async (path) => {
    type Clock = { start: (k: string, t: number) => void; now: (k: string, t: number) => [number, number, boolean?] | null }
    const { makeClock } = (await import(path)) as { makeClock: (EV: Record<string, object>) => Clock }
    const make = (odds: number) => makeClock({ x: { slot: 10, first: 0, dur: 4, ok: () => true, odds: () => odds, salt: 1 } })
    const run = (odds: number) => { const c = make(odds), met = new Set<number>(); for (let t = 0; t < 4000; t += 0.5) { const e = c.now('x', t); if (e) met.add(e[0]) } return [...met] }
    const never = make(0); never.start('x', 5)
    return { all: run(1).length, none: run(0).length, half: run(0.5), again: run(0.5), started: never.now('x', 6)?.[2] ?? null }
  }, `${new URL('/events.js', page.url()).href}`)
  expect(got.all).toBe(400)
  expect(got.none).toBe(0)
  expect(got.half.length).toBeGreaterThan(170)
  expect(got.half.length).toBeLessThan(230)
  expect(got.again).toEqual(got.half)
  expect(got.started).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, K5: the map's start buttons that no other test presses. Every event has a start button that starts it
// where where() sends the view, and every event calls saw() (ENGINE.md, Events), so each is sent for and started as
// its button does it and must reach the board within 15 seconds. What has been seen is cleared before each, so
// one event is never counted for another: an animal's event is seen under its animal's name, and a bear family is
// either of the board's two. The Trailhead's sign is closed first: the humpback's blow comes up anywhere in the view,
// and under the sign it is not observed (only what is clear of the page's panels counts).
type Board = { __api: { saw: () => Set<string>; showEvent: (id: string) => number; trigger: (id: string) => boolean } }
const openMap = async (page: Page, address: string) => {
  const problems = await open(page, address)
  await page.locator('#fork-x').click()
  return problems
}
const startAndSee = async (page: Page, id: string, names: string[], wait = 15_000) => {
  await page.evaluate(() => (window as unknown as Board).__api.saw().clear())
  const ms = await page.evaluate((n) => (window as unknown as Board).__api.showEvent(n), id)
  expect(ms, `${id} has a place on the map`).toBeGreaterThan(0)
  // The button's own wait, the view's glide there (showEvent says how long it takes).
  await page.waitForTimeout(ms)
  expect(await page.evaluate((n) => (window as unknown as Board).__api.trigger(n), id), `${id} starts`).toBe(true)
  await expect.poll(() => page.evaluate((all) => all.some((n) => (window as unknown as Board).__api.saw().has(n)), names), { timeout: wait, message: `${id} is observed as ${names.join(' or ')}` }).toBe(true)
}
// At eight times the game's speed: the pod comes onto the map at the north end of its lane and swims down the coast
// past where the view is sent, about 40 seconds at the game's own speed.
test('the sea\'s and the sky\'s start buttons start their events where the view is sent, and the board sees them', async ({ page }) => {
  const problems = await openMap(page, '/?arrive=0&speed=8')
  for (const [id, names] of [['breach', ['whale']], ['blow', ['whale']], ['ferry', ['ferry']], ['orcas', ['orca']], ['eagle', ['eagle']], ['osprey', ['osprey']]] as [string, string[]][]) await startAndSee(page, id, names)
  expect(problems).toEqual([])
})
// Round 9, B4 and round 10, A5: the humpback comes up clear of every panel of the page, and a blow does not come up at
// all in a view whose sea has no room for one. Nothing here is left to chance: the whale is on its first home
// (homes=0), the page's clock moves only when the test moves it, and the sign is at its full size and at rest before
// anything is asked. Round 9's test drew the home by lot, and one of the five put all the open water in view under the sign.
test('the humpback comes up clear of the junction\'s sign, and a blow stays down where there is no room for one', async ({ page }) => {
  test.setTimeout(120_000)
  type Whale = { __crit: { now: (key: string) => number[] | null }; __api: { look: (x: number, y: number) => void; coveredAt: (x: number, y: number) => boolean } }
  type View = { VW: number; VH: number; o: { x: number; y: number } }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const problems = await open(page, '/?arrive=0&homes=0&seed=1')
  // Each of the sign's three planks gets its second line as that route's scenes arrive, and the sign drops in by an
  // animation on the browser's own clock.
  await expect(page.locator('#signs small br')).toHaveCount(3)
  await page.evaluate(async () => {
    await document.fonts.ready
    for (const a of document.querySelector('#fork')!.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish()
  })
  const view = async () => (await info(page)) as unknown as View
  const start = (id: string) => page.evaluate((n) => { const a = (window as unknown as Board).__api; a.saw().clear(); return a.trigger(n) }, id)
  const seen = () => page.evaluate(() => (window as unknown as Board).__api.saw().has('whale'))
  // Where the whale shows now, on the map, or null while it is under.
  const up = () => page.evaluate(() => (window as unknown as Whale).__crit.now('whale'))
  // How many pixels of a box of the map, by its left, top, right and bottom, lie under a panel or outside the view.
  const hidden = (box: number[]) => page.evaluate(([x0, y0, x1, y1]) => {
    const { VW, VH, o } = window.__info as unknown as View, k = innerWidth / VW
    let n = 0
    for (let y = y0!; y < y1!; y++) for (let x = x0!; x < x1!; x++) {
      const vx = x - o.x, vy = y - o.y
      if (vx < 0 || vy < 0 || vx >= VW || vy >= VH || (window as unknown as Whale).__api.coveredAt((vx + 0.5) * k, (vy + 0.5) * k)) n++
    }
    return n
  }, box)

  // Where the board sends the view, at the map's west edge with the sign up. Each breach begins a new slot of the
  // whale's clock, so each round picks its two spots afresh.
  await page.clock.runFor(1000)
  expect(await page.evaluate(() => (window as unknown as Board).__api.showEvent('blow'))).toBeGreaterThan(0)
  await page.clock.runFor(3000)
  // What is drawn of each, round the spot now() answers: the breach falls away to the left.
  for (let k = 1; k <= 4; k++) for (const [id, l, u, r, d] of [['breach', 50, 42, 26, 14], ['blow', 15, 9, 15, 6]] as const) {
    expect(await start(id), `${id} ${k} starts`).toBe(true)
    await page.clock.runFor(800)
    const at = await up()
    expect(at, `${id} ${k} is up`).not.toBeNull()
    const [x, y] = at as [number, number]
    expect(await hidden([x - l, y - u, x + r, y + d]), `${id} ${k} at ${x}, ${y} is clear of the panels`).toBe(0)
    expect(await seen(), `${id} ${k} is observed`).toBe(true)
  }

  // Further up the coast all the open water in view is behind the sign. The view's corner is put at 26, 460 on the map;
  // the same is true 30 pixels up or down from there.
  const look = (x: number, y: number) => page.evaluate(([a, b]) => (window as unknown as Whale).__api.look(a!, b!), [x, y])
  await look(0, 0)
  await page.clock.runFor(500)
  const { o } = await view()
  await look(26 - o.x, 460 - o.y)
  // The last blow asked for ends too, three seconds after it began.
  await page.clock.runFor(3000)
  const there = (await view()).o
  expect(Math.abs(there.x - 26) + Math.abs(there.y - 460), `the view is at ${there.x}, ${there.y}`).toBeLessThan(10)
  // The start button's event says no, nothing shows for as long as a blow lasts, and nothing is observed.
  expect(await start('blow'), 'a blow with no room starts').toBe(false)
  for (let k = 0; k < 16; k++) {
    await page.clock.runFor(200)
    expect(await up(), `the whale ${(k + 1) * 0.2} s after a blow with no room`).toBeNull()
  }
  expect(await seen()).toBe(false)
  // With the sign closed there is room, in the same view, and the whale is as ready to blow as it was.
  await page.locator('#fork-x').click()
  await page.clock.runFor(500)
  expect(await start('blow'), 'a blow with the sign closed starts').toBe(true)
  await page.clock.runFor(800)
  expect(await up()).not.toBeNull()
  expect(await seen()).toBe(true)
  expect(problems).toEqual([])
})
test('the mountain\'s and the land\'s start buttons start their events where the view is sent, and the board sees them', async ({ page }) => {
  test.setTimeout(150_000)
  const problems = await openMap(page, '/?arrive=0')
  const bears = ['bear', 'bear2']
  for (const [id, names] of [['cubplay', bears], ['cubclimb', bears], ['cubfall', bears], ['marmot', ['marmot']], ['bugles', ['elk']], ['serac', ['serac']], ['ava0', ['avalanche']], ['ava1', ['avalanche']], ['ava2', ['avalanche']], ['avalanche', ['avalanche']], ['lens', ['lens']], ['tumble', ['tumble']]] as [string, string[]][]) await startAndSee(page, id, names)
  expect(problems).toEqual([])
})
// The two that wait for Dusk, in a page opened at Dusk.
test('the shooting star and the owl start at Dusk where the view is sent, and the board sees them', async ({ page }) => {
  const problems = await openMap(page, '/?arrive=0&dusk=1')
  for (const [id, names] of [['star', ['star']], ['hoot', ['hoot']]] as [string, string[]][]) await startAndSee(page, id, names)
  expect(problems).toEqual([])
})

// Round 8, K5: a sound plays once per happening and only when the event is in the view (ENGINE.md, Events; sound()
// in life.js). window.__sfx keeps the effects asked for, with the sound on or off. A rockfall started while the view
// is at the Trailhead, far from the Spires, is neither heard nor seen; one started where the view was sent is heard
// once, a clack as the block lets go and a rumble as it lands, and not again for the rest of it.
test('a rockfall is heard once, and only when it is in the view', async ({ page }) => {
  type Heard = { __sfx: string[]; __api: { saw: () => Set<string>; showEvent: (id: string) => number; trigger: (id: string) => boolean } }
  const problems = await open(page, '/?arrive=0')
  const asked = () => page.evaluate(() => { const s = (window as unknown as Heard).__sfx; return { clack: s.filter((n) => n === 'clack').length, rumble: s.filter((n) => n === 'rumble').length } })
  // A serac falling on the Spires' icefall rumbles too, every 40 seconds or so: one is let fall now, out of sight, so
  // the next comes after the test.
  expect(await page.evaluate(() => (window as unknown as Heard).__api.trigger('serac'))).toBe(true)
  expect(await page.evaluate(() => (window as unknown as Heard).__api.trigger('rockfall'))).toBe(true)
  // Its six and a half seconds play out off screen.
  await page.waitForTimeout(7500)
  expect(await asked()).toEqual({ clack: 0, rumble: 0 })
  expect(await page.evaluate(() => (window as unknown as Heard).__api.saw().has('rockfall'))).toBe(false)
  const ms = await page.evaluate(() => (window as unknown as Heard).__api.showEvent('rockfall'))
  await page.waitForTimeout(ms)
  expect(await page.evaluate(() => (window as unknown as Heard).__api.trigger('rockfall'))).toBe(true)
  await expect.poll(async () => (await asked()).rumble, { timeout: 10_000 }).toBe(1)
  // The rest of it: the dust drifts and settles for a few seconds more, and neither sound comes again.
  await page.waitForTimeout(4000)
  expect(await asked()).toEqual({ clack: 1, rumble: 1 })
  expect(problems).toEqual([])
})

// Round 9, C6: an event just past the view's edge is heard before it is seen, quieter the farther off. A rockfall is
// started with the view moved so the block falls a tenth of a view's width past its right edge; on v0.8.3 it was not
// heard at all. window.__sfxLoud keeps how loud each effect in window.__sfx was asked for.
test('a rockfall just past the edge of the view is heard, quieter', async ({ page }) => {
  test.setTimeout(60_000)
  type Near = { __sfx: string[]; __sfxLoud?: number[]; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; look: (x: number, y: number) => void } }
  type View = { VW: number; VH: number; o: { x: number; y: number } }
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const view = async () => (await info(page)) as unknown as View
  const ms = await page.evaluate(() => (window as unknown as Near).__api.showEvent('rockfall'))
  await page.waitForTimeout(ms + 800)
  // The view is centred on where the block falls; then, from the view at rest, it is moved to put that spot past the right edge.
  const there = await view(), at = { x: there.o.x + there.VW / 2, y: there.o.y + there.VH / 2 }
  await page.evaluate(() => (window as unknown as Near).__api.look(0, 0))
  await page.waitForTimeout(300)
  const rest = await view()
  await page.evaluate(([x, y]) => (window as unknown as Near).__api.look(x ?? 0, y ?? 0), [at.x - 1.1 * rest.VW - rest.o.x, at.y - rest.VH / 2 - rest.o.y])
  await page.waitForTimeout(300)
  const now = await view()
  expect(at.x - now.o.x, 'the spot is past the right edge').toBeGreaterThan(now.VW)
  expect(await page.evaluate(() => (window as unknown as Near).__api.trigger('rockfall'))).toBe(true)
  const loud = () => page.evaluate(() => { const w = window as unknown as Near; return w.__sfx.map((n, i) => [n, w.__sfxLoud?.[i] ?? 1] as const).filter(([n]) => n === 'clack').map(([, k]) => k) })
  await expect.poll(loud, { timeout: 5_000 }).toHaveLength(1)
  const [k = 0] = await loud()
  // 0.36 for a tenth of a view past the edge, and since round 10 (G1) two thirds of that for being at the edge: 0.24.
  expect(k).toBeGreaterThan(0.2)
  expect(k).toBeLessThan(0.95)
  expect(problems).toEqual([])
})

// Round 10, G1: an effect is heard from where it happens. The view is moved so the block falls a tenth of the way in from
// its left edge, and then a tenth in from its right: each clack says so (window.__sfxAt, across and down from the view's
// middle, -1 to 1), and is quieter than one in the middle would be. A sound that has no place in the view gives none.
test('a rockfall is heard from the side it falls on, and quieter toward the edge', async ({ page }) => {
  test.setTimeout(60_000)
  type Placed = { __sfx: string[]; __sfxLoud: number[]; __sfxAt: ([number, number] | null)[]; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; look: (x: number, y: number) => void; jumpTo: (n: string) => Promise<boolean>; scene: () => string } }
  type View = { VW: number; VH: number; o: { x: number; y: number } }
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const view = async () => (await info(page)) as unknown as View
  // The view is read and moved on only once it has come to rest: a pan that is still under way, as it is after any
  // fixed wait on a machine that draws few frames, goes on pulling the view back from where the test looks next.
  const ms = await page.evaluate(() => (window as unknown as Placed).__api.showEvent('rockfall'))
  await page.waitForTimeout(ms)
  await atRest(page)
  const there = await view(), at = { x: there.o.x + there.VW / 2, y: there.o.y + there.VH / 2 }
  await page.evaluate(() => (window as unknown as Placed).__api.look(0, 0))
  await atRest(page)
  const rest = await view()
  const clacks = () => page.evaluate(() => { const w = window as unknown as Placed; return w.__sfx.map((n, i) => ({ n, k: w.__sfxLoud[i] ?? 1, at: w.__sfxAt[i] ?? null })).filter((s) => s.n === 'clack') })
  let heard = 0
  for (const across of [0.1, 0.9]) {
    await page.evaluate(([x, y]) => (window as unknown as Placed).__api.look(x ?? 0, y ?? 0), [at.x - across * rest.VW - rest.o.x, at.y - rest.VH / 2 - rest.o.y])
    await atRest(page)
    expect(await page.evaluate(() => (window as unknown as Placed).__api.trigger('rockfall'))).toBe(true)
    heard++
    await expect.poll(async () => (await clacks()).length, { timeout: 5_000 }).toBe(heard)
    const last = (await clacks()).at(-1)
    // A few pixels of room, for the block falls beside the spot its button looks to.
    expect(Math.abs((last?.at?.[0] ?? 9) - (2 * across - 1)), `across, ${across}`).toBeLessThan(0.08)
    expect(last?.k, `how loud, ${across}`).toBeCloseTo(1 / 1.4, 1)
  }
  // The junction's own button is a sound of the page, with no place in the view.
  await page.locator('#b-dusk').click()
  expect(await page.evaluate(() => { const w = window as unknown as Placed; return [w.__sfx.at(-1), w.__sfxAt.at(-1)] })).toEqual(['select', null])
  // So is what a scene sounds without saying where, as every effect was asked for before: the larch basin's gust has no
  // place, and is as loud as it ever was.
  expect(await page.evaluate(() => (window as unknown as Placed).__api.jumpTo('larches'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Placed).__api.scene()), { timeout: 15_000 }).toBe('larches')
  await expect.poll(() => page.evaluate(() => (window as unknown as Placed).__api.trigger('gust')), { timeout: 5_000 }).toBe(true)
  await expect.poll(() => page.evaluate(() => { const w = window as unknown as Placed, i = w.__sfx.lastIndexOf('wind'); return i < 0 ? null : [w.__sfxLoud[i], w.__sfxAt[i]] }), { timeout: 5_000 }).toEqual([1, null])
  expect(problems).toEqual([])
})

// Round 8, K5: the side scenes' own start buttons, and words on every debug button in every scene. Each scene's
// events start (the eyes in the dark wait for Dusk) and draw for a second and a half with nothing complaining, and
// no button in the panel is without a name, as one whose words are missing from interface.yaml would be. On the
// map, every act the panel lists for an animal has its words (a missing one would show its raw key).
test('the side scenes\' start buttons start their events, and every debug button in every scene has a name', async ({ page }) => {
  test.setTimeout(120_000)
  type Panel = { __api: { jumpTo: (n: string) => Promise<boolean>; scene: () => string; trigger: (id: string) => boolean; can: (id: string) => boolean; setTheme: (t: string) => void; actList: () => { does: string[] }[] } }
  const problems = await open(page, '/?arrive=0')
  const acts = await page.evaluate(async (path) => {
    const { UI } = (await import(path)) as { UI: { debug: { act: Record<string, string> } } }
    return (window as unknown as Panel).__api.actList().flatMap((a) => a.does).filter((k) => !UI.debug.act[k])
  }, `${new URL('/content.js', page.url()).href}`)
  expect(acts, 'acts with no words').toEqual([])
  const unnamed = () => page.evaluate(() => [...document.querySelectorAll('#debug button')].filter((b) => !(b.textContent ?? '').trim() && !(b.getAttribute('aria-label') ?? '').trim() || /undefined/.test(b.textContent ?? '')).map((b) => b.outerHTML.slice(0, 80)))
  await page.locator('#b-debug').click()
  await expect(page.locator('#debug')).toBeVisible()
  expect(await unnamed(), 'on the map').toEqual([])
  const start = (id: string) => page.evaluate((n) => (window as unknown as Panel).__api.trigger(n), id)
  for (const [scene, events] of [['forest', ['sasquatch']], ['lakeside', ['lens']], ['larches', ['gust']], ['wall', ['ridgegust', 'raven']], ['camp', ['climbers', 'lid']]] as [string, string[]][]) {
    expect(await page.evaluate((n) => (window as unknown as Panel).__api.jumpTo(n), scene), scene).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Panel).__api.scene()), { timeout: 15_000 }).toBe(scene)
    // The panel is made again for the scene it is in, with that scene's own events under its name.
    await expect(page.locator('#debug h3').filter({ hasText: /: / })).toHaveCount(1)
    expect(await unnamed(), scene).toEqual([])
    // Once the scene has come in (no button works while one scene gives way to the next).
    for (const id of events) {
      await expect.poll(() => start(id), { timeout: 5_000, message: `${id} in ${scene}` }).toBe(true)
      await page.waitForTimeout(1500)
    }
  }
  // The eyes in the dark of the forest wait for Dusk.
  expect(await page.evaluate(() => (window as unknown as Panel).__api.jumpTo('forest'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Panel).__api.scene()), { timeout: 15_000 }).toBe('forest')
  await page.evaluate(() => (window as unknown as Panel).__api.setTheme('dark'))
  await expect.poll(() => page.evaluate(() => (window as unknown as Panel).__api.can('eyeshine')), { timeout: 15_000 }).toBe(true)
  await expect.poll(() => start('eyeshine'), { timeout: 5_000 }).toBe(true)
  await page.waitForTimeout(1500)
  expect(problems).toEqual([])
})

// Round 9, C5: the view sent to a thing that moves follows it until it ends, then eases back to him. On v0.8.3 it
// stayed where it was sent: the middle of the ferry's crossing, or where a tumbleweed's roll began.
type Roll = { __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean } }
const where = async (page: Page) => { const i = await info(page); if (!i) throw new Error('the game gave no view'); return i.o }
test('the view sent to the ferry keeps to it as it sails', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.waitForTimeout(1500)
  // The ferry is out from the start, a little way in from the west end, at 7 map pixels a second.
  await page.evaluate(() => (window as unknown as Roll).__api.showEvent('ferry'))
  await page.waitForTimeout(3000)
  const a = await where(page)
  await page.waitForTimeout(6000)
  const b = await where(page)
  expect(Math.hypot(b.x - a.x, b.y - a.y), 'the view moves on with the ferry').toBeGreaterThan(20)
  expect(problems).toEqual([])
})
// A tumbleweed rolls for 8 seconds, toward the map's east edge, where the view is as far east as it goes.
test('the view sent to a tumbleweed comes back to him once it has gone', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.waitForTimeout(1500)
  const rest = await where(page)
  // As the debug panel's start button does: the view goes first, and the event starts once it is there.
  const wait = await page.evaluate(() => (window as unknown as Roll).__api.showEvent('tumble'))
  await page.waitForTimeout(wait + 100)
  expect(await page.evaluate(() => (window as unknown as Roll).__api.trigger('tumble'))).toBe(true)
  await page.waitForTimeout(2000)
  const away = await where(page)
  expect(Math.hypot(away.x - rest.x, away.y - rest.y), 'the view went to it').toBeGreaterThan(100)
  await expect.poll(async () => { const o = await where(page); return Math.hypot(o.x - rest.x, o.y - rest.y) }, { timeout: 20_000 }).toBeLessThan(2)
  expect(problems).toEqual([])
})
