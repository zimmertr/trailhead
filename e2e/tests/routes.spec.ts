// The opening and the routes (round 8, K1): he runs in as the page opens, every route draws,
// the lake's scenes load as he needs them, he carries on up the Spires' trail when sent on, and the off-route page.
import { type Page, expect, test } from '@playwright/test'
import { open, info, scrub, watch, spotOf } from './support.ts'

// The words the tests compare against, read from the game's own tables in the page (round 8, K5): each card's
// title by its id, each summit's name, the route bar's home button on the map and on a climb, the lines a scene
// that holds him shows, and the words of base camp's menu and the board.
type Said = { cards: Record<string, string>; projects: Record<string, string>; order: string[]; home: string[]; wait: Record<string, string>; climbed: string; walkOut: string; broken: string; dest: Record<string, string>; board: Record<string, string> }
const said = (page: Page) => page.evaluate(async (path) => {
  type Words = { CARDS: Record<string, { title: string }>; PROJECTS: Record<string, { name: string }>; SPIRE_ORDER: string[]; DEST_NAMES: Record<string, string>; UI: { home: string[]; wait: Record<string, string>; broken: string; card: { climbed: string; walkOut: string }; map: { lake: [string]; stack: [string]; spires: [string] }; kiosk: { lakeDone: string; stackDone: string; summits: (n: number) => string } } }
  const W = (await import(path)) as Words
  const titles = (o: Record<string, { title?: string; name?: string }>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.title ?? v.name ?? '']))
  return { cards: titles(W.CARDS), projects: titles(W.PROJECTS), order: W.SPIRE_ORDER, home: W.UI.home, wait: W.UI.wait, climbed: W.UI.card.climbed, walkOut: W.UI.card.walkOut, broken: W.UI.broken, dest: W.DEST_NAMES,
    board: { lake: W.UI.kiosk.lakeDone, stack: W.UI.kiosk.stackDone, spires: W.UI.kiosk.summits(1), lakeName: W.UI.map.lake[0], stackName: W.UI.map.stack[0], spiresName: W.UI.map.spires[0] } }
}, '/content.js') as Promise<Said>
// Where he is, in one value a poll can compare.
const where = async (page: Page) => { const i = await info(page); return { route: i?.route, p: i?.p, scene: i?.scene } }

test('the Trailhead draws the map', async ({ page }) => {
  const problems = await open(page, '/')
  await watch(page)
  const { scene, baked, bakeNote } = (await info(page)) ?? {}
  expect(scene).toBe('world')
  // The map came from ground.png, not from a second of working it out. The note says why when it did not.
  expect({ baked, bakeNote }).toEqual({ baked: true, bakeNote: '' })
  expect(problems).toEqual([])
})

// Every route draws all the way along, at every tenth from 5% to 95% (round 8, K5): the lake loop, the peak (the
// West Ridge up, and down the map again), the walk to base camp, and each of the six climbs up to its summit and
// back down to camp. A scene that throws while it draws puts him on the off-route page, and what it logs fails
// the test. The six climbs are the Spires' summits in pixel.js (SPIRES), which take no words.
const SUMMITS = ['bluebird', 'tks', 'hevy-garmin-sync', 'trailhead', 'yggdrasil', 'kubernetes-manifests']
for (const route of ['lake', 'stack', 'spires', ...SUMMITS.map((id) => `spire:${id}`)]) {
  test(`the ${route} route draws at every tenth of the way`, async ({ page }) => {
    const problems = await open(page, `/?route=${route}`)
    for (let k = 0; k < 10; k++) {
      await scrub(page, 0.05 + k / 10)
      // A few frames of the scene there, so one that throws while it draws is caught.
      await page.waitForTimeout(400)
      expect((await info(page))?.route, `at ${5 + k * 10}%`).toBe(route)
    }
    expect(problems).toEqual([])
  })
}

// A scene's code loads when a route needs it (the art pass): the junction signs time the peak's and the
// Spires' routes from the lengths in pixel.js, and those lengths are the scenes' own once they load.
test('the Trailhead times every route without loading the scenes it does not need yet', async ({ page }) => {
  const loaded: string[] = []
  page.on('request', (request) => loaded.push(new URL(request.url()).pathname))
  const problems = await open(page, '/')
  await expect(page.locator('#signs button[data-route="stack"] small br')).toHaveCount(1)
  await watch(page)
  for (const scene of ['ridge', 'approach', 'larches', 'camp', 'climb', 'forest', 'lakeside', 'side']) expect(loaded).not.toContain(`/${scene}.js`)
  type Timer = { __api: { routeTime: (r: string) => Promise<number>; setRoute: (r: string) => Promise<void> } }
  for (const route of ['lake', 'stack', 'spires']) {
    const before = await page.evaluate((r) => (window as unknown as Timer).__api.routeTime(r), route)
    await page.evaluate((r) => (window as unknown as Timer).__api.setRoute(r), route)
    const after = await page.evaluate((r) => (window as unknown as Timer).__api.routeTime(r), route)
    expect(after).toBeCloseTo(before, 0)
  }
  expect(problems).toEqual([])
})

// The lake's two scenes stand in on the timeline until he sets off (round 8, A6). What stands in for each
// (its length, stops, sounds and heights, the table LATER in pixel.js) is the scene's own once it has loaded,
// and it loads when he starts to run, well before he reaches it.
test('the lake\'s scenes stand in on the timeline until he sets off, and match once they load', async ({ page }) => {
  const loaded: string[] = []
  page.on('request', (request) => loaded.push(new URL(request.url()).pathname))
  const problems = await open(page, '/')
  type Facts = { later: boolean; dur: number; stops: { id: string; at: number }[]; cues: { name: string; at: number }[]; elev: number[] }
  type Teller = { __api: { facts: (n: string) => Facts; jumpTo: (n: string) => Promise<boolean>; setRoute: (r: string) => Promise<void> } }
  const facts = (n: string) => page.evaluate((name) => (window as unknown as Teller).__api.facts(name), n)
  const before = { forest: await facts('forest'), lakeside: await facts('lakeside') }
  expect(before.forest.later).toBe(true)
  expect(before.lakeside.later).toBe(true)
  await page.locator('#run').click()
  await expect.poll(() => loaded.includes('/forest.js') && loaded.includes('/lakeside.js'), { timeout: 5_000 }).toBe(true)
  await expect.poll(async () => (await facts('lakeside')).later, { timeout: 10_000 }).toBe(false)
  for (const name of ['forest', 'lakeside'] as const) {
    const now = await facts(name), was = before[name]
    expect(now.later, name).toBe(false)
    expect(now.dur, name).toBeCloseTo(was.dur, 1)
    expect(now.stops.map((x) => x.id), name).toEqual(was.stops.map((x) => x.id))
    now.stops.forEach((x, i) => expect(x.at, `${name} ${x.id}`).toBeCloseTo(was.stops[i]!.at, 3))
    expect(now.cues.map((x) => x.name), name).toEqual(was.cues.map((x) => x.name))
    now.cues.forEach((x, i) => expect(x.at, `${name} ${x.name}`).toBeCloseTo(was.cues[i]!.at, 3))
    now.elev.forEach((h, i) => expect(Math.abs(h - was.elev[i]!), `${name} height ${i}`).toBeLessThan(0.1))
  }
  expect(problems).toEqual([])
})

// A stop inside a scene that has not loaded opens from its address all the same: the scene is fetched first.
test('an address inside the lake\'s scenes opens before they have loaded', async ({ page }) => {
  const problems = await open(page, '/#reflection-lake/who')
  await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe('forest')
  await expect(page.locator('#card')).toBeVisible()
  expect(problems).toEqual([])
})

test('Glissade to camp sets off at once from inside the binoculars', async ({ page }) => {
  const problems = await open(page, '/#sideproject-spires/trailhead')
  await expect(page.locator('#card-go')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('egg')), { timeout: 15_000 }).not.toBeNull()
  const spot = await page.evaluate(() => window.__api.hitAt('egg'))
  if (!spot) throw new Error('the binoculars are not on the page')
  await page.mouse.click(spot[0], spot[1])
  // The view is up once only its BACK button answers a click.
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('back')), { timeout: 5_000 }).not.toBeNull()
  const before = (await info(page))?.p ?? 0
  await page.locator('#card-go').click()
  await expect.poll(async () => ((await info(page))?.p ?? 0) - before, { timeout: 1_500 }).toBeGreaterThan(0.01)
  expect(problems).toEqual([])
})

// The route bar's Trailhead button is the way home that is always on screen (PRD, requirement 7). Part way up the
// peak it takes him back to the junction; on a climb it says Camp and takes him back to base camp, with the camp's
// menu of summits up. Round 8, K5.
test('the Trailhead button takes him home from part way up a route, and to camp from a climb', async ({ page }) => {
  const problems = await open(page, '/?route=stack&p=0.5&arrive=0')
  const words = await said(page)
  await expect.poll(async () => (await where(page)).scene, { timeout: 15_000 }).not.toBe('world')
  await expect(page.locator('#home')).toHaveText(words.home[0]!)
  await page.locator('#home').click()
  await expect.poll(() => where(page), { timeout: 15_000 }).toEqual({ route: 'lake', p: 0, scene: 'world' })
  await page.evaluate(() => { location.hash = 'sideproject-spires/bluebird' })
  await expect(page.locator('#card-title')).toHaveText(words.projects.bluebird!, { timeout: 15_000 })
  await expect(page.locator('#home')).toHaveText(words.home[1]!)
  await page.locator('#home').click()
  await expect.poll(async () => (await where(page)).route, { timeout: 15_000 }).toBe('spires')
  await expect(page.locator('#card-title')).toHaveText(words.cards['base-camp']!)
  await expect(page.locator('#card-menu .plank')).toHaveCount(words.order.length + 1)
  await expect.poll(async () => (await where(page)).scene, { timeout: 15_000 }).toBe('camp')
  await expect(page.locator('#home')).toHaveText(words.home[0]!)
  expect(problems).toEqual([])
})

// Base camp is the Spires' one choice: its card is a menu of the six summits and the way out. A summit's plank sets
// off up it, and the glissade from the top lands him back at camp, where the plank says climbed, the summit's tag
// is marked done and the climb is kept in the browser. A summit's name tag and the summit drawn at camp start a
// climb too, and Walk out takes him down the trail to the Trailhead. Round 8, K5.
test('base camp: its menu climbs a summit, the glissade lands back at camp marked climbed, and Walk out goes home', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?speed=8&arrive=0#sideproject-spires')
  const words = await said(page), [first, second] = words.order as [string, string]
  const name = (id: string) => words.projects[id]!
  const title = page.locator('#card-title'), menu = page.locator('#card-menu .plank'), route = async () => (await where(page)).route
  const atCamp = async () => { await expect(page.locator('#card')).toBeVisible({ timeout: 30_000 }); await expect(title).toHaveText(words.cards['base-camp']!, { timeout: 30_000 }); await expect.poll(async () => (await where(page)).scene, { timeout: 15_000 }).toBe('camp') }
  await atCamp()
  await expect(menu).toHaveText([...words.order.map(name), words.walkOut])
  await menu.filter({ hasText: name(first) }).click()
  await expect.poll(route, { timeout: 5_000 }).toBe(`spire:${first}`)
  await expect(title).toHaveText(name(first), { timeout: 60_000 })
  await page.locator('#card-go').click()
  await atCamp()
  await expect(menu.filter({ hasText: name(first) }).locator('small')).toHaveText(words.climbed)
  await expect(menu.filter({ hasText: name(second) }).locator('small')).toHaveText('')
  expect(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('trailhead.done') ?? '{}')) as object).sort()).toEqual([`spire:${first}`, 'spires'])
  await expect(page.locator('#names .name.done')).toHaveText([name(first)])
  // The next summit's name tag sets off up it; the route bar's Camp button brings him back.
  await page.locator('#names .name', { hasText: name(second) }).click()
  await expect.poll(route, { timeout: 5_000 }).toBe(`spire:${second}`)
  await page.locator('#home').click()
  await atCamp()
  // A summit drawn at camp answers a click by setting off up it.
  let spot: [number, number] | null = null
  await expect.poll(async () => (spot = await spotOf(page, 'spire:')), { timeout: 10_000 }).not.toBeNull()
  await page.mouse.click(spot![0], spot![1])
  await expect.poll(route, { timeout: 5_000 }).toMatch(/^spire:/)
  await page.locator('#home').click()
  await atCamp()
  await menu.filter({ hasText: words.walkOut }).click()
  await expect.poll(route, { timeout: 5_000 }).toBe('spires-home')
  await expect.poll(() => where(page), { timeout: 30_000 }).toEqual({ route: 'lake', p: 0, scene: 'world' })
  expect(problems).toEqual([])
})

// Round 6, G2 (TJ): on the way toward Sideproject Spires, stopped part way and sent on to the Spires again,
// he carries on up the Spires' trail. He used to turn round and walk back toward the Trailhead first. Two
// ways of stopping: walking to a point on the trail and standing there, and the Stop button on the way.
const SPIRES = 3
async function sentOn(page: Page) {
  const at = await page.evaluate(() => window.__api.onTrail())
  if (!at || at.i !== SPIRES) throw new Error(`not stopped on the Spires' trail: ${JSON.stringify(at)}`)
  await page.locator('#names button', { hasText: 'Sideproject Spires' }).click()
  // For two seconds he never goes back toward the Trailhead, and by the end he has gone on up the trail.
  let last = at
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(100)
    const now = await page.evaluate(() => window.__api.onTrail())
    if (!now) break
    expect(now.i, 'still on the Spires\' trail').toBe(SPIRES)
    expect(now.s, 'never back toward the Trailhead').toBeGreaterThanOrEqual(at.s - 0.002)
    last = now
  }
  expect(last.s - at.s, 'gone on up the trail').toBeGreaterThan(0.005)
}

test('stopped at a point on the way to the Spires, he carries on to them', async ({ page }) => {
  const problems = await open(page, '/')
  if (await page.locator('#fork').isVisible()) await page.locator('#fork-x').click()
  // A point a little way up the trail, clear of the kiosk and well inside the window.
  const size = page.viewportSize() ?? { width: 1280, height: 720 }
  let spot: [number, number] | null = null
  for (let k = 30; k >= 12 && !spot; k--) { const q = await page.evaluate((f) => window.__api.trailAt('spires', f), k / 100); if (q[0] > 80 && q[0] < size.width - 80 && q[1] > 100 && q[1] < size.height - 140) spot = q }
  if (!spot) throw new Error('no point of the Spires\' trail is in the window')
  await page.mouse.click(spot[0], spot[1])
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 2_000 }).toBe(true)
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 20_000 }).toBe(false)
  await sentOn(page)
  expect(problems).toEqual([])
})

test('stopped with the Stop button on the way to the Spires, he carries on to them', async ({ page }) => {
  const problems = await open(page, '/')
  if (await page.locator('#fork').isVisible()) await page.locator('#fork-x').click()
  await page.locator('#names button', { hasText: 'Sideproject Spires' }).click()
  await expect.poll(async () => (await page.evaluate(() => window.__api.onTrail()))?.s ?? 0, { timeout: 10_000 }).toBeGreaterThan(0.03)
  await page.locator('#run').click()
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 2_000 }).toBe(false)
  await sentOn(page)
  expect(problems).toEqual([])
})

test('an address that is off route still draws', async ({ page }) => {
  const problems = await open(page, '/#no-such-trail')
  await watch(page)
  expect((await info(page))?.route).toBe('off-route')
  expect(problems).toEqual([])
})

// The sign on the off-route page names itself, and a click on it takes him back to the Trailhead, as the
// card's button does (TJ, round 6: it answered nothing before).
test('the sign on the off-route page names itself and leads back to the Trailhead', async ({ page }) => {
  const problems = await open(page, '/#no-such-trail')
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('home')), { timeout: 10_000 }).not.toBeNull()
  const at = await page.evaluate(() => window.__api.hitAt('home'))
  if (!at) throw new Error('the sign does not answer')
  await page.mouse.move(at[0], at[1])
  await expect(page.locator('#tip')).toHaveText('Back the way you came')
  await page.mouse.click(at[0], at[1])
  await expect.poll(async () => (await info(page))?.route, { timeout: 10_000 }).toBe('lake')
  await expect.poll(async () => (await info(page))?.scene, { timeout: 10_000 }).toBe('world')
  expect(problems).toEqual([])
})

// Round 8, J13: he comes from somewhere. A visit that opens at the Trailhead opens on him running up the trail
// from the foot of the map, with the sign already up; a route asked for before he is in sets off once he is;
// and under reduced motion he is stood at the junction from the first frame.
test('he runs in from the foot of the map as the page opens, and a route asked for meanwhile waits for him', async ({ page, browser }) => {
  const calm = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
  const calmProblems = await open(calm, '/')
  const rest = (await info(calm))?.fy ?? 0
  expect((await info(calm))?.pose).toBe('down')
  expect(calmProblems).toEqual([])
  await calm.close()

  const problems = await open(page, '/?speed=0.5')
  await expect(page.locator('#fork')).toBeVisible()
  expect((await info(page))?.fy ?? 0).toBeGreaterThan(rest + 40)
  await page.locator('#run').click()
  const held = await info(page)
  expect(held?.p).toBe(0)
  expect(held?.fy ?? 0).toBeGreaterThan(rest + 20)
  await expect.poll(async () => (await info(page))?.p ?? 0, { timeout: 20_000 }).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

// And he walks in the same way when he leaves the off-route page (TJ, round 8), ending stood at the junction.
test('he walks back in from the foot of the map when he leaves the off-route page', async ({ page, browser }) => {
  const calm = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
  await open(calm, '/')
  const rest = (await info(calm))?.fy ?? 0
  await calm.close()

  const problems = await open(page, '/#no-such-trail')
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('home')), { timeout: 10_000 }).not.toBeNull()
  await page.locator('#card-go').click()
  await expect.poll(async () => (await info(page))?.scene, { timeout: 10_000 }).toBe('world')
  await expect.poll(async () => (await info(page))?.fy ?? 0, { timeout: 5_000 }).toBeGreaterThan(rest + 40)
  await expect.poll(async () => { const i = await info(page); return i?.pose === 'down' && i.fy === rest }, { timeout: 20_000 }).toBe(true)
  expect(problems).toEqual([])
})
