// The opening and the routes (round 8, K1): he runs in as the page opens, every route draws,
// the lake's scenes load as he needs them, he carries on up the Spires' trail when sent on, and the off-route page.
import { type Page, expect, test } from '@playwright/test'
import { origin, LIVE, jump, open, info, plainName, scrub, watch, spotOf, unfonted } from './support.ts'

// The words the tests compare against, read from the game's own tables in the page (round 8, K5): each card's
// title by its id, each summit's name, the route bar's home button on the map and on a climb, the lines a scene
// that holds him shows, and the words of base camp's menu and the board.
type Said = { cards: Record<string, string>; projects: Record<string, string>; order: string[]; home: string[]; wait: Record<string, string>; climbed: string; walkOut: string; broken: string; breakScene: string; dest: Record<string, string>; board: Record<string, string> }
const said = (page: Page) => page.evaluate(async (path) => {
  type Words = { CARDS: Record<string, { title: string }>; PROJECTS: Record<string, { name: string }>; SPIRE_ORDER: string[]; DEST_NAMES: Record<string, string>; UI: { home: string[]; wait: Record<string, string>; broken: string; debug: { breakScene: string }; card: { climbed: string; walkOut: string }; map: { lake: [string]; stack: [string]; spires: [string] }; kiosk: { lakeDone: string; stackDone: string; summits: (n: number) => string } } }
  const W = (await import(path)) as Words
  const titles = (o: Record<string, { title?: string; name?: string }>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.title ?? v.name ?? '']))
  return { cards: titles(W.CARDS), projects: titles(W.PROJECTS), order: W.SPIRE_ORDER, home: W.UI.home, wait: W.UI.wait, climbed: W.UI.card.climbed, walkOut: W.UI.card.walkOut, broken: W.UI.broken, breakScene: W.UI.debug.breakScene, dest: W.DEST_NAMES,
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
// the test. The six climbs are the Spires' summits in pixel.js (SPIRES), which take no words. Opened straight into the
// route, Firefox may note the junction sign's fonts unused (unfonted).
const SUMMITS = ['bluebird', 'tks', 'hevy-garmin-sync', 'trailhead', 'yggdrasil', 'kubernetes-manifests']
for (const route of ['lake', 'stack', 'spires', ...SUMMITS.map((id) => `spire:${id}`)]) {
  test(`the ${route} route draws at every tenth of the way`, async ({ page }) => {
    const problems = await open(page, `/?route=${route}`)
    for (let k = 0; k < 10; k++) {
      // A click on the lake's bar stops at the forest's first sign (record 0014), so its tenths are opened by name, by
      // the arm that names the lake at each sign. forest.spec.ts draws every trail.
      if (route === 'lake') await page.evaluate((f) => (window as unknown as { __api: { jump: (f: number) => Promise<void> | undefined } }).__api.jump(f), 0.05 + k / 10)
      else await scrub(page, 0.05 + k / 10)
      // A few frames of the scene there, so one that throws while it draws is caught.
      await page.waitForTimeout(400)
      expect((await info(page))?.route, `at ${5 + k * 10}%`).toBe(route)
    }
    expect(unfonted(problems)).toEqual([])
  })
}

// A scene's code loads when a route needs it (the art pass): the junction signs time the peak's and the
// Spires' routes from the lengths in pixel.js, and those lengths are the scenes' own once they load.
test('the Trailhead times every route without loading the scenes it does not need yet', async ({ page }) => {
  const loaded: string[] = []
  page.on('request', (request) => loaded.push(plainName(new URL(request.url()).pathname)))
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
  page.on('request', (request) => loaded.push(plainName(new URL(request.url()).pathname)))
  const problems = await open(page, '/')
  type Facts = { later: boolean; dur: number; stops: { id: string; at: number }[]; cues: { name: string; at: number }[]; elev: number[] }
  type Teller = { __api: { facts: (n: string, k?: number, arg?: { trail: string }) => Facts; jumpTo: (n: string) => Promise<boolean>; setRoute: (r: string) => Promise<void> } }
  // Of the forest, the three trails the lake's arms give: the Trail In, and Happy Path and Edge Case Rim, which the
  // junction sign's time counts.
  const SCENES = { forest: ['forest', { trail: 'in' }], happy: ['forest', { trail: 'happy' }], rim: ['forest', { trail: 'rim' }], lakeside: ['lakeside', undefined] } as const
  const facts = (n: keyof typeof SCENES) => page.evaluate(([name, arg]) => (window as unknown as Teller).__api.facts(name, 25, arg), SCENES[n])
  const before = { forest: await facts('forest'), happy: await facts('happy'), rim: await facts('rim'), lakeside: await facts('lakeside') }
  expect(before.forest.later).toBe(true)
  expect(before.lakeside.later).toBe(true)
  await page.locator('#run').click()
  await expect.poll(() => loaded.includes('/forest.js') && loaded.includes('/lakeside.js'), { timeout: 5_000 }).toBe(true)
  await expect.poll(async () => (await facts('lakeside')).later, { timeout: 10_000 }).toBe(false)
  for (const name of ['forest', 'happy', 'rim', 'lakeside'] as const) {
    const now = await facts(name), was = before[name]
    expect(now.later, name).toBe(false)
    expect(now.dur, name).toBeCloseTo(was.dur, 1)
    expect(now.stops.map((x) => x.id), name).toEqual(was.stops.map((x) => x.id))
    now.stops.forEach((x, i) => expect(x.at, `${name} ${x.id}`).toBeCloseTo(was.stops[i]!.at, 3))
    expect(now.cues.map((x) => x.name), name).toEqual(was.cues.map((x) => x.name))
    now.cues.forEach((x, i) => expect(x.at, `${name} ${x.name}`).toBeCloseTo(was.cues[i]!.at, 3))
    // Happy Path and Edge Case Rim stand in with their lengths alone: the bar draws no trail before it is chosen or asked for.
    if (name !== 'happy' && name !== 'rim') now.elev.forEach((h, i) => expect(Math.abs(h - was.elev[i]!), `${name} height ${i}`).toBeLessThan(0.1))
  }
  expect(problems).toEqual([])
})

// The lake's two scenes have their code fetched at the junction once the visitor first moves the pointer, before any
// route is chosen, and not run: they still stand in, and weather.js (window.__weather) has made nothing. Setting off
// then asks the server for no script at all, so a module the scenes import that AHEAD in pixel.js does not name fails
// here (round 10, B7). With no input at all nothing is fetched, nor is it on a page opened on another route.
const LAKE_CODE = ['/forest.js', '/lakeside.js', '/side.js', '/weather.js']
test('with no input the lake\'s code is not fetched', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => scripts.push(plainName(new URL(request.url()).pathname)))
  const problems = await open(page, '/')
  // The fetch would follow within half a second (whenIdle's timeout in core.js).
  await page.waitForTimeout(3000)
  expect(scripts.filter((s) => LAKE_CODE.includes(s))).toEqual([])
  expect(problems).toEqual([])
})
test('the lake\'s code is fetched once the pointer moves, and nothing is left to fetch when he sets off', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => { const { pathname } = new URL(request.url()); if (pathname.endsWith('.js')) scripts.push(pathname) })
  const problems = await open(page, '/')
  await page.mouse.move(700, 300)
  const arrived = () => page.evaluate(() => ['forest', 'lakeside', 'side', 'weather'].filter((n) => performance.getEntriesByType('resource').some((r) => new RegExp(`/${n}\\.[0-9a-f]{8}\\.js$`).test(r.name) && (r as PerformanceResourceTiming).responseEnd > 0)))
  await expect.poll(arrived, { timeout: 10_000 }).toEqual(['forest', 'lakeside', 'side', 'weather'])
  type Teller = { __api: { facts: (n: string) => { later: boolean } }; __weather?: object }
  const state = () => page.evaluate(() => { const w = window as unknown as Teller; return { forest: w.__api.facts('forest').later, lakeside: w.__api.facts('lakeside').later, run: w.__weather !== undefined } })
  await watch(page)
  expect(await state()).toEqual({ forest: true, lakeside: true, run: false })
  const before = scripts.length
  await page.locator('#run').click()
  await expect.poll(state, { timeout: 10_000 }).toEqual({ forest: false, lakeside: false, run: true })
  expect(scripts.slice(before)).toEqual([])
  expect(problems).toEqual([])
})
test('a page opened on the peak\'s route does not fetch the lake\'s code', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => scripts.push(plainName(new URL(request.url()).pathname)))
  const problems = await open(page, '/?route=stack')
  await page.mouse.move(700, 300)
  await watch(page)
  for (const scene of ['forest', 'lakeside']) expect(scripts).not.toContain(`/${scene}.js`)
  expect(unfonted(problems)).toEqual([])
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

// Round 10, H13: through the binoculars, plus and minus, or two fingers moved apart and together, bring the view
// twice as close and back. Twice as close, each pixel of the map is drawn as a block of four, which is what is read
// here: in a box of the round view just above its BACK button, the blocks of four that are not all one colour (the
// least of the four ways the blocks can lie). The map behind keeps its size, and the key is taken, so nothing
// else answers it. Each finger of the pinch is a pointer event sent by hand, as on the map.
for (const how of ['the keys', 'a pinch']) {
  test(`the binoculars' view comes twice as close and back by ${how}`, async ({ page }) => {
    const problems = await open(page, '/#sideproject-spires/trailhead')
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('egg')), { timeout: 15_000 }).not.toBeNull()
    const spot = await page.evaluate(() => window.__api.hitAt('egg'))
    if (!spot) throw new Error('the binoculars are not on the page')
    await page.mouse.click(spot[0], spot[1])
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('back')), { timeout: 5_000 }).not.toBeNull()
    const mixed = () => page.evaluate(() => {
      const back = window.__api.hitAt('back'), k = (window.devicePixelRatio || 1) / (window.__info as unknown as { S: number }).S
      if (!back) return -1
      const w = 60, h = 40, copy = document.createElement('canvas'); copy.width = w; copy.height = h
      const g = copy.getContext('2d', { willReadFrequently: true })!
      g.drawImage(document.querySelector('#c') as HTMLCanvasElement, Math.round(back[0] * k) - 12, Math.round(back[1] * k) - 60, w, h, 0, 0, w, h)
      const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer)
      let least = w * h
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]) {
        let n = 0
        for (let y = oy; y + 1 < h; y += 2) for (let x = ox; x + 1 < w; x += 2) { const c = d[y * w + x]; if (d[y * w + x + 1] !== c || d[(y + 1) * w + x] !== c || d[(y + 1) * w + x + 1] !== c) n++ }
        least = Math.min(least, n)
      }
      return least
    })
    const fingers = (from: number, to: number) => page.evaluate(([from, to]) => {
      const c = document.getElementById('c') as HTMLCanvasElement, back = window.__api.hitAt('back') ?? [innerWidth / 2, innerHeight / 2], x = back[0] + 30, y = back[1] - 120
      const fire = (type: string, id: number, px: number) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: px, clientY: y, bubbles: true, cancelable: true }))
      fire('pointerdown', 11, x - from); fire('pointerdown', 12, x + from)
      for (let n = 1; n <= 8; n++) { const at = from + (to - from) * n / 8; fire('pointermove', 11, x - at); fire('pointermove', 12, x + at) }
      fire('pointerup', 11, x - to); fire('pointerup', 12, x + to)
    }, [from, to] as [number, number])
    const drawnAt = () => page.evaluate(() => (window.__info as unknown as { S: number }).S)
    const size = await drawnAt()
    expect(await mixed(), 'the view as it opens is not drawn in blocks of four').toBeGreaterThan(40)
    if (how === 'the keys') {
      // The key is taken: the page's own answer to it (the map's zoom) does not hear it.
      expect(await page.evaluate(() => { const e = new KeyboardEvent('keydown', { code: 'Equal', key: '=', bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented })).toBe(true)
    } else await fingers(40, 160)
    await expect.poll(mixed, { timeout: 5_000, message: 'twice as close, every pixel is a block of four' }).toBe(0)
    if (how === 'the keys') await page.keyboard.press('Minus'); else await fingers(160, 40)
    await expect.poll(mixed, { timeout: 5_000, message: 'and back' }).toBeGreaterThan(40)
    expect(await drawnAt(), 'the size the scene is drawn at').toBe(size)
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('back'))).not.toBeNull()
    expect(problems).toEqual([])
  })
}

// Round 10, H14: the binoculars name the place they are over. The view opens on the Trailhead and says so, on a
// plaque like the names at camp (a line of text in the page, so a screen reader reads it as it reads those), with
// its foot on the foot of the round view, above the BACK button, and whole in the window. Moved out from there in
// widening rings, the view comes over a place a sign names and the plaque says that instead; over open ground it
// says nothing. Closed, the plaque goes. On a phone held upright the round view is at its smallest.
for (const [width, height] of [[1440, 900], [390, 844]] as [number, number][]) {
  test(`at ${width} by ${height} the binoculars name the place they are over`, async ({ browser }) => {
    test.setTimeout(90_000)
    const page = await browser.newPage({ viewport: { width, height } })
    const problems = await open(page, '/#sideproject-spires/trailhead')
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('egg')), { timeout: 15_000 }).not.toBeNull()
    const spot = await page.evaluate(() => window.__api.hitAt('egg'))
    if (!spot) throw new Error('the binoculars are not on the page')
    await page.mouse.click(spot[0], spot[1])
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('back')), { timeout: 5_000 }).not.toBeNull()
    type Words = { DEST_NAMES: Record<string, string>; SIGNS: Record<string, string> }
    const words = await page.evaluate(async () => { const { W } = (await import(new URL('./words.js', location.origin).href)) as { W: Words }; return { trailhead: W.DEST_NAMES.trailhead ?? '', signs: Object.values(W.SIGNS) } })
    const plaque = page.locator('#names .name')
    await expect(plaque).toHaveText(words.trailhead)
    const placed = () => page.evaluate(() => {
      const b = (document.querySelector('#names .name') as HTMLElement).getBoundingClientRect(), back = window.__api.hitAt('back') ?? [0, 0]
      const stem = getComputedStyle(document.querySelector('#names .name') as HTMLElement, '::after').display
      return { tag: (document.querySelector('#names .name') as HTMLElement).tagName, left: b.left, right: innerWidth - b.right, overBack: back[1] - b.bottom, pastCorner: (b.left + b.right) / 2 - back[0], stem }
    })
    const first = await placed()
    expect(first.tag, 'a line of text, not a button').toBe('DIV')
    expect(first.stem, 'no pointer under it').toBe('none')
    expect(first.left).toBeGreaterThanOrEqual(0)
    expect(first.right).toBeGreaterThanOrEqual(0)
    expect(first.overBack, 'its foot above the BACK button').toBeGreaterThanOrEqual(-1)
    expect(first.overBack, 'and close above it').toBeLessThan(16)
    // Its middle is over the button, which starts at the corner hitAt() finds and is under 120 CSS pixels wide.
    expect(first.pastCorner).toBeGreaterThan(0)
    expect(first.pastCorner).toBeLessThan(120)
    // Out from the Trailhead in rings 40 pixels apart, three frames a spot, until a sign's name comes up; the names
    // and the gaps passed on the way are kept, and every plaque must be whole in the window.
    const seen = await page.evaluate(async (signs) => {
      const api = window.__api as unknown as { look: (x: number, y: number) => void }, frames = (n: number) => new Promise<void>((done) => { const f = () => { if (--n > 0) requestAnimationFrame(f); else done() }; requestAnimationFrame(f) })
      const spots: [number, number][] = []
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) spots.push([i * 40, j * 40])
      spots.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
      const names: string[] = []; let gaps = 0, off = ''
      for (const [x, y] of spots) {
        api.look(x, y); await frames(3)
        const el = document.querySelector<HTMLElement>('#names .name')
        if (!el) { gaps++; continue }
        const b = el.getBoundingClientRect(), name = el.textContent ?? ''
        if (b.left < 0 || b.right > innerWidth) off ||= name
        if (!names.includes(name)) names.push(name)
        if (signs.includes(name)) break
      }
      return { names, gaps, off }
    }, words.signs)
    expect(seen.names.some((n) => words.signs.includes(n)), `a sign's name among ${seen.names.join(', ')}`).toBe(true)
    expect(seen.gaps, 'spots over open ground with no name').toBeGreaterThan(0)
    expect(seen.off, 'a plaque past the window\'s edge').toBe('')
    await page.keyboard.press('Space')
    await expect(plaque).toHaveCount(0)
    expect(problems).toEqual([])
    await page.close()
  })
}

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
  expect(unfonted(problems)).toEqual([])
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

// Walks him on to the end of the route he is on, as a visitor does (round 8, K5): each card's button sends him
// on, where a scene holds him with no card, Space does, as its line says, and at a sign of the forest an arm does. Answers what he met on the way, in
// order: a card by its title, a hold by its line and a sign as 'sign'. over says when the walk has ended.
async function walkOn(page: Page, words: Said, over: () => Promise<boolean>): Promise<string[]> {
  const met: string[] = [], lines = Object.values(words.wait)
  for (let n = 0; n < 40; n++) {
    let now = ''
    await expect.poll(async () => (now = await page.evaluate((holds) => {
      if (window.__api.running()) return ''
      const card = document.getElementById('card'), go = document.getElementById('card-go'), toast = document.getElementById('toast')
      if (card && !card.hidden && go && !go.hidden) return 'card'
      if (!document.getElementById('arms')!.hidden) return 'sign'
      return toast && !toast.hidden && holds.includes(toast.textContent ?? '') ? 'hold' : ''
    }, lines)) || ((await over()) ? (now = 'over') : ''), { timeout: 30_000 }).not.toBe('')
    if (now === 'over') return met
    // A sign of the forest (record 0014): its right arm, which at every sign of the forest's floor names the lake.
    if (now === 'sign') { met.push('sign'); await page.locator('#arms button[data-side="right"]').click() }
    else if (now === 'card') { met.push(await page.locator('#card-title').innerText()); await page.locator('#card-go').click() }
    else {
      met.push(await page.locator('#toast').innerText())
      // Space on a button presses the button, so the focus the last click left is let go first, as a visitor's next click would.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press('Space')
    }
  }
  throw new Error(`the walk did not end: ${JSON.stringify(met)}`)
}
// What each of the route's stops shows him, in order: a card's title, the line of a scene that holds him, or a sign.
const shows = async (page: Page, words: Said) => (await page.evaluate(() => (window.__api as unknown as { stops: () => { id: string }[] }).stops()))
  .map(({ id }) => (id.startsWith('sign:') ? 'sign' : id.startsWith('wait:') ? words.wait[id.slice(5)] : words.cards[id] ?? words.projects[id]) ?? id)
const doneKept = async (page: Page) => Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('trailhead.done') ?? '{}')) as object).sort()
// The board's cell for a place: what it says beside the place's name.
const boardSays = (page: Page, name: string) => page.locator('#sheet .board div').filter({ has: page.getByText(name, { exact: true }) }).locator('dd')
// The flag sound (window.__sfx keeps the last 50 effects asked for, with the sound on or off): played is how many
// times it has been asked for since unheard() last emptied the list.
type Heard = { __sfx: string[] }
const unheard = (page: Page) => page.evaluate(() => { (window as unknown as Heard).__sfx.length = 0 })
const flags = (page: Page) => page.evaluate(() => (window as unknown as Heard).__sfx.filter((n) => n === 'flag').length)

// Every route walked end to end at eight times the pace (PRD, the routes): each stop's card comes up as he reaches
// it and its button sends him on, the West Ridge holds him at the belay until Space, and the route finishes: he is
// home at the junction, the route is kept as done, its tag on the map is marked and the board says the flag is
// flying, and the flag sound plays once. The clock is held at Day first, so the find that comes with the Dusk sky cannot take the toast that says
// to press Space. Nothing else in the suite finishes a route. Round 8, K5.
for (const route of ['lake', 'stack'] as const) {
  test(`the ${route} route walked end to end: each stop's card as he reaches it, and home with the flag up`, async ({ page }) => {
    test.setTimeout(120_000)
    const problems = await open(page, '/?speed=8&arrive=0')
    const words = await said(page)
    await page.locator('#b-dusk').click()
    await expect.poll(() => page.evaluate(() => (window.__api as unknown as { clock: () => { mode: string } }).clock().mode)).toBe('day')
    await unheard(page)
    await page.locator(`#signs [data-route="${route}"]`).click()
    await expect.poll(async () => (await info(page))?.running, { timeout: 10_000 }).toBe(true)
    expect((await info(page))?.route).toBe(route)
    const stops = await shows(page, words)
    expect(stops.length, 'the route has its stops').toBeGreaterThan(2)
    if (route === 'stack') expect(stops).toContain(words.wait.belay)
    const met = await walkOn(page, words, async () => (await doneKept(page)).includes(route) && JSON.stringify(await where(page)) === JSON.stringify({ route: 'lake', p: 0, scene: 'world' }))
    // Sign 3 joins the route once Happy Path is taken at sign 1 (record 0014), so it is not among the stops he sets off with.
    if (route === 'lake') stops.splice(stops.indexOf('sign'), 0, 'sign')
    expect(met).toEqual(stops)
    expect(await doneKept(page)).toEqual([route])
    expect(await flags(page), 'the flag sound').toBe(1)
    await expect(page.locator('#names .name.done')).toHaveText([words.dest[route]!])
    await page.keyboard.press('KeyC')
    await expect(boardSays(page, words.board[`${route}Name`]!)).toHaveText(words.board[route]!)
    expect(problems).toEqual([])
  })
}

// Round 9, B1: a find made while the West Ridge holds him at the belay takes the toast for its few seconds, and the
// line that says how to go on comes back after it. It used to be gone for good, and he stood there with no word.
test('the belay\'s line comes back after a find\'s toast', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  const words = await said(page)
  type Hold = { setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> | void; stops: () => { id: string; at: number }[]; find: (id: string) => void }
  await page.evaluate(async () => { const a = window.__api as unknown as Hold; await a.setRoute('stack'); const s = a.stops().find((x) => x.id === 'wait:belay'); if (s) await a.scrub(s.at) })
  const toast = page.locator('#toast')
  await expect(toast).toHaveText(words.wait.belay!, { timeout: 15_000 })
  await page.evaluate(() => (window.__api as unknown as Hold).find('offroute'))
  await expect(toast).not.toHaveText(words.wait.belay!)
  await expect(toast).toBeVisible()
  await expect(toast).toHaveText(words.wait.belay!, { timeout: 10_000 })
  expect(problems).toEqual([])
})

// The Spires walked end to end: up the trail to base camp, whose card is the end of the walk, then the last of
// the summits on its menu climbed and the glissade back down, which finishes it: he is at camp, the summit and the
// Spires are kept as done, the flag sound plays once (the summit's card has its own before it), the summit's
// tag at camp is marked and the board counts one summit. Round 8, K5.
test('the Spires walked end to end: to base camp, a summit climbed, and back at camp with the flag up', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?speed=8&arrive=0')
  const words = await said(page), last = words.order[words.order.length - 1]!
  await page.locator('#b-dusk').click()
  await page.locator('#signs [data-route="spires"]').click()
  await expect.poll(async () => (await info(page))?.running, { timeout: 10_000 }).toBe(true)
  expect(await shows(page, words)).toEqual([words.cards['base-camp']])
  const camp = async () => (await page.locator('#card').isVisible()) && (await page.locator('#card-title').innerText()) === words.cards['base-camp']
  expect(await walkOn(page, words, camp)).toEqual([])
  await page.locator('#card-menu .plank', { hasText: words.projects[last]! }).click()
  await expect.poll(async () => (await where(page)).route, { timeout: 10_000 }).toBe(`spire:${last}`)
  expect(await shows(page, words)).toEqual([words.projects[last]])
  await expect(page.locator('#card-title')).toHaveText(words.projects[last]!, { timeout: 60_000 })
  await expect(page.locator('#card-go')).toBeVisible()
  await unheard(page)
  expect(await walkOn(page, words, async () => (await camp()) && (await doneKept(page)).length > 0)).toEqual([words.projects[last]])
  expect(await doneKept(page)).toEqual([`spire:${last}`, 'spires'])
  expect(await flags(page), 'the flag sound').toBe(1)
  await expect.poll(async () => (await where(page)).scene, { timeout: 10_000 }).toBe('camp')
  await expect(page.locator('#names .name.done')).toHaveText([words.projects[last]!])
  await page.keyboard.press('KeyC')
  await expect(boardSays(page, words.board.spiresName!)).toHaveText(words.board.spires!)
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

// Round 10, H6: sent from the peak's trail to the Spires', he goes to where the two part and never turns back on
// himself. Since round 8 moved the peak's trail to leave the Trailhead due east, the two share nothing but the
// Trailhead, so where they part is the junction, where a send already takes him. Both halves are held here. The
// trails run together (within the 3 pixels the walk's own rule counts as one trail) for only a few pixels. And
// stood on the peak's trail and sent to the Spires, he goes back down it to the junction, never up it and never
// out along another trail, and from the junction only ever away up the Spires' trail. A change to the land that
// brings a shared stretch back fails the first half, and the walk then needs a rule for that stretch.
const PEAK = 2
test('sent from the peak\'s trail to the Spires\', he turns where the two part and never back on himself', async ({ page }) => {
  const problems = await open(page, '/')
  if (await page.locator('#fork').isVisible()) await page.locator('#fork-x').click()
  // How far from the Trailhead the peak's trail still runs within 3 map pixels of the Spires' trail.
  const together = await page.evaluate(() => {
    const k = ((window.__info as unknown as { S?: number } | undefined)?.S ?? 1) / (window.devicePixelRatio || 1), at = (path: string, s: number) => window.__api.trailAt(path, s).map((v) => v / k) as [number, number]
    const spires = Array.from({ length: 801 }, (_, n) => at('spires', n / 4000)), home = at('stack', 0)
    let far = 0
    for (let n = 0; n <= 800; n++) { const q = at('stack', n / 4000); if (Math.min(...spires.map((r) => Math.hypot(r[0] - q[0], r[1] - q[1]))) > 3) break; far = Math.hypot(q[0] - home[0], q[1] - home[1]) }
    return far
  })
  expect(together, 'the two trails part at the Trailhead').toBeLessThan(8)
  // A point a little way along the peak's trail, clear of the kiosk and well inside the window.
  const size = page.viewportSize() ?? { width: 1280, height: 720 }
  let spot: [number, number] | null = null
  for (let k = 30; k >= 8 && !spot; k--) { const q = await page.evaluate((f) => window.__api.trailAt('stack', f), k / 100); if (q[0] > 80 && q[0] < size.width - 80 && q[1] > 100 && q[1] < size.height - 140) spot = q }
  if (!spot) throw new Error('no point of the peak\'s trail is in the window')
  await page.mouse.click(spot[0], spot[1])
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 2_000 }).toBe(true)
  await expect.poll(() => page.evaluate(() => window.__api.running()), { timeout: 20_000 }).toBe(false)
  const at = await page.evaluate(() => window.__api.onTrail())
  if (!at || at.i !== PEAK || at.s < 0.05) throw new Error(`not stopped out on the peak's trail: ${JSON.stringify(at)}`)
  // Where he is at every frame from the send until he is well up the Spires' trail, read in the page itself: asked
  // for from here, a busy machine answers too seldom to see him pass the junction.
  const watching = page.evaluate(() => new Promise<({ i: number; s: number } | null)[]>((done) => {
    const seen: ({ i: number; s: number } | null)[] = [], t0 = performance.now()
    const frame = () => { const now = window.__api.onTrail(); seen.push(now); if (!now || (now.i === 3 && now.s >= 0.04) || performance.now() - t0 > 25_000) done(seen); else requestAnimationFrame(frame) }
    requestAnimationFrame(frame)
  }))
  await page.locator('#names button', { hasText: 'Sideproject Spires' }).click()
  // Down the peak's trail to the junction, then up the Spires' trail: one turn, at the place where they part.
  let down = at.s, up = -1
  for (const now of await watching) {
    if (!now) throw new Error('he left the map')
    const home = now.s < 0.001 || (now.i === 1 && now.s > 0.999)
    if (now.i === PEAK && up < 0) { expect(now.s, 'never back up the peak\'s trail').toBeLessThanOrEqual(down + 0.0005); down = now.s }
    else if (now.i === SPIRES) {
      if (up < 0) { expect(down, 'down the peak\'s trail to where they part').toBeLessThan(0.03); expect(now.s, 'and out from there, not across to the Spires\' trail').toBeLessThan(0.03) }
      expect(now.s, 'never back down the Spires\' trail').toBeGreaterThanOrEqual(up - 0.0005); up = now.s
    }
    else expect(home, `off both trails at ${JSON.stringify(now)}`).toBe(true)
  }
  expect(up, 'gone on up the Spires\' trail').toBeGreaterThanOrEqual(0.04)
  expect(problems).toEqual([])
})

// A scene that fails puts him in the fog (PRD): he is put on the off-route page, and a toast says the stretch has
// washed out. It is not the off-route find, which is for an address that goes nowhere. Three ways a scene fails:
// it throws as it draws (break=forest), its code cannot be loaded (break=load:forest), and the debug panel's
// Break this scene. The scene's error is logged on purpose, so only thrown errors are collected, as in the other
// broken-page tests. Round 8, K5.
async function washedOut(page: Page, words: Said, thrown: string[]) {
  await expect.poll(() => where(page), { timeout: 15_000 }).toMatchObject({ route: 'off-route', scene: 'offroute' })
  await expect(page.locator('#toast')).toHaveText(words.broken)
  expect(Object.keys(await page.evaluate(() => (window.__api as unknown as { found: () => object }).found()))).not.toContain('offroute')
  expect(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('trailhead.found') ?? '{}')) as object)).not.toContain('offroute')
  expect(thrown).toEqual([])
}
const openBroken = async (page: Page, address: string) => {
  const thrown: string[] = []
  page.on('pageerror', (error) => thrown.push(error.message))
  await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
  await page.goto(origin + address)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  return thrown
}
for (const [how, address] of [['throws as it draws', '/?route=lake&break=forest'], ['cannot be loaded', '/?route=lake&break=load:forest']]) {
  test(`a scene that ${how} puts him on the off-route page and says why, and is not the off-route find`, async ({ page }) => {
    const thrown = await openBroken(page, address!)
    const words = await said(page)
    // On to the lake's first milestone, in the forest.
    await page.keyboard.press('ArrowRight')
    await washedOut(page, words, thrown)
  })
}
test('the debug panel\'s Break this scene puts him on the off-route page and says why', async ({ page }) => {
  const thrown = await openBroken(page, '/?route=stack')
  const words = await said(page)
  expect(await page.evaluate(() => (window.__api as unknown as { jumpTo: (n: string) => Promise<boolean> }).jumpTo('larches'))).toBe(true)
  await expect.poll(async () => (await where(page)).scene, { timeout: 15_000 }).toBe('larches')
  await page.locator('#b-debug').click()
  await page.locator('#debug button', { hasText: words.breakScene }).click()
  await washedOut(page, words, thrown)
})

// The addresses a link can carry (round 8, K5): a place's own address sets him on its route with no card up, the
// Spires' opens base camp, round 3's addresses for the lake and the peak open the same cards as the new ones and
// the address is rewritten to the new one, and a leading slash is let pass. The page of text opened from a card
// goes back to that card with its own Back button, and the browser's Back from a card goes to the Trailhead. Since
// round 10 the address shows a path however it was asked for (addresses.spec.ts has the rest).
test('addresses that name a place, old addresses, and Back from the page of text and from a card', async ({ page }) => {
  const problems = await open(page, '/#proficiency-peak')
  const words = await said(page)
  const go = (slug: string) => jump(page, slug)
  const card = page.locator('#card'), title = page.locator('#card-title'), address = () => page.evaluate(() => location.pathname + location.hash)
  await expect.poll(address).toBe('/proficiency-peak')
  await expect.poll(() => where(page)).toEqual({ route: 'stack', p: 0, scene: 'world' })
  await expect(card).toBeHidden()
  await go('reflection-lake')
  await expect.poll(() => where(page), { timeout: 10_000 }).toEqual({ route: 'lake', p: 0, scene: 'world' })
  await expect(card).toBeHidden()
  await go('sideproject-spires')
  await expect(title).toHaveText(words.cards['base-camp']!, { timeout: 15_000 })
  await expect(card).toBeVisible()
  // The card comes up a frame or two before the page says which route it is on.
  await expect.poll(async () => (await where(page)).route, { timeout: 10_000 }).toBe('spires')
  for (const [old, now, id] of [['about-lake/who', 'reflection-lake/who', 'who'], ['the-stack/summit', 'proficiency-peak/summit', 'summit']] as const) {
    await go(old)
    await expect(title).toHaveText(words.cards[id]!, { timeout: 15_000 })
    await expect(card).toBeVisible()
    await expect.poll(address).toBe(`/${now}`)
  }
  await go('/page')
  await expect(page.locator('#plain')).toBeVisible()
  // From a card, P opens the page of text and its Back button goes back to the card, at its address.
  await go('reflection-lake/who')
  await expect(page.locator('#plain')).toBeHidden()
  await expect(title).toHaveText(words.cards.who!, { timeout: 15_000 })
  await page.keyboard.press('KeyP')
  await expect(page.locator('#plain')).toBeVisible()
  await expect.poll(address).toBe('/page')
  await page.locator('#plain .band button').click()
  await expect(page.locator('#plain')).toBeHidden()
  await expect(card).toBeVisible()
  await expect(title).toHaveText(words.cards.who!)
  await expect.poll(address).toBe('/reflection-lake/who')
  // The browser's Back from a card opened at the Trailhead goes back to the Trailhead, with no card up.
  await page.goto('/?arrive=0')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await go('proficiency-peak/summit')
  await expect(title).toHaveText(words.cards.summit!, { timeout: 15_000 })
  await expect(card).toBeVisible()
  await page.goBack()
  await expect.poll(() => where(page), { timeout: 15_000 }).toEqual({ route: 'lake', p: 0, scene: 'world' })
  await expect(card).toBeHidden()
  expect(await address()).toBe('/')
  expect(problems).toEqual([])
})

// A place picked on the trail map while the register is open takes him there and leaves the register: its book,
// the notice on its wall and its Close button go, and the route bar comes back. Until round 8 (K5) they stayed up
// over the forest, with no route bar under them.
test('a place picked on the trail map from inside the register leaves the register', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const words = await said(page)
  await page.keyboard.press('KeyR')
  await expect(page.locator('#book .spot.map')).toBeVisible({ timeout: 15_000 })
  await page.locator('#book .spot.map').click()
  await page.locator('#sheet .key button', { hasText: words.cards.who! }).click()
  await expect(page.locator('#card-title')).toHaveText(words.cards.who!, { timeout: 15_000 })
  await expect.poll(async () => (await where(page)).scene, { timeout: 15_000 }).toBe('forest')
  for (const id of ['#book', '#book-x']) await expect(page.locator(id)).toBeHidden()
  await expect(page.locator('#bar')).toBeVisible()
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

// Round 9, F9: the run is eight frames from the side and six from the front and the back, in every kit, where it was
// six and four. From the side each frame changes about as much as the next: in v0.8.3 a frame that moved only the legs
// (about 100 pixels) came between two that moved the whole body (about 200), which read as a stutter. And a frame is
// still an eighth of the same stride, so he covers the ground at the same pace.
test('the run is eight frames from the side and six from the front and back, evenly', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const runs = await page.evaluate(async () => {
    type BM = { d: Uint8Array }
    const tj = (await import(new URL('./tj.js', location.origin).href)) as { makeRunner: (k: string) => Record<string, BM[]>; cycle?: (set: BM[], k: number) => BM; SIDE_STRIDE?: number }
    const out: Record<string, { n: number; changes: number[]; byStride: number[] }> = {}
    for (const kit of ['trail', 'wall', 'plunge', 'alpine']) for (const set of ['side', 'down', 'up']) {
      const f = tj.makeRunner(kit)[set] ?? []
      const changes = f.map((a, i) => { const b = f[(i + 1) % f.length]!; let n = 0; for (let k = 0; k < a.d.length; k++) if (a.d[k] !== b.d[k]) n++; return n })
      // The frame drawn at each eighth of a stride, by its place in the set.
      const byStride = set === 'side' && tj.cycle && tj.SIDE_STRIDE ? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => f.indexOf(tj.cycle!(f, k / 8))) : []
      out[`${kit} ${set}`] = { n: f.length, changes, byStride }
    }
    return out
  })
  for (const [name, r] of Object.entries(runs)) {
    expect(r.n, name).toBe(name.endsWith('side') ? 8 : 6)
    expect(Math.min(...r.changes), `${name}: every frame differs from the next`).toBeGreaterThan(0)
    if (name.endsWith('side')) {
      expect(Math.max(...r.changes) / Math.min(...r.changes), `${name}: the most a frame changes against the least`).toBeLessThan(1.4)
      expect(r.byStride, `${name}: one frame for each eighth of a stride`).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    }
  }
  expect(problems).toEqual([])
})

// Round 9, F8: once the Spires walk is done, TJ and Kayti sit by their tent on the glacier island on the map. The view
// is aimed at the tent, and Kayti's purple puffy is counted in a box round it: no flowers grow on the island, so
// before the walk is done there is none.
type Aim = { look: (x: number, y: number) => void; setClock: (c: object) => void }
const purpleByTent = async (page: Page) => {
  const tent = await page.evaluate(async () => { const m = (await import(new URL('./land.js', location.origin).href)) as { LAND: { C: { isle: number[] }; toY: (u: number, v: number) => number } }; const c = m.LAND.C.isle; return [c[0]! - 3, m.LAND.toY(c[0]! - 3, c[1]! - 2)] as [number, number] })
  await page.evaluate(() => (window.__api as unknown as Aim).setClock({ mode: 'day' }))
  // look() is from where the view rests, so the aim is corrected by where the view ends up.
  let lx = 0, ly = 0
  for (let k = 0; k < 3; k++) {
    await page.evaluate(([x, y]) => (window.__api as unknown as Aim).look(x!, y!), [lx, ly])
    await page.waitForTimeout(800)
    const i = (await info(page)) as unknown as { o: { x: number; y: number }; VW: number; VH: number }
    lx += Math.round(tent[0] - i.VW / 2 - i.o.x); ly += Math.round(tent[1] - i.VH / 2 - i.o.y)
  }
  return page.evaluate(async ([tx, ty]) => {
    const core = (await import(new URL('./core.js', location.origin).href)) as { R: Record<string, number[]>; DAY: number[][] }
    const want = (core.R.lupine ?? []).map((k) => (core.DAY[k] ?? []).join())
    const i = window.__info as unknown as { o: { x: number; y: number }; VW: number; VH: number }, x0 = tx - i.o.x - 4, y0 = ty - i.o.y - 14
    const copy = document.createElement('canvas'); copy.width = 32; copy.height = 20
    const g = copy.getContext('2d') as CanvasRenderingContext2D
    g.drawImage(document.querySelector('#c') as HTMLCanvasElement, x0, y0, 32, 20, 0, 0, 32, 20)
    const d = g.getImageData(0, 0, 32, 20).data
    let n = 0
    for (let p = 0; p < d.length; p += 4) if (want.includes(`${d[p]},${d[p + 1]},${d[p + 2]}`)) n++
    return n
  }, tent)
}
test('once the Spires walk is done, TJ and Kayti sit by their tent on the map', async ({ browser }) => {
  test.setTimeout(60_000)
  for (const done of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
    if (done) await page.addInitScript(() => { localStorage.setItem('trailhead.done', JSON.stringify({ spires: true })) })
    const problems = await open(page, '/?arrive=0')
    const n = await purpleByTent(page)
    if (done) expect(n, 'her purple by the tent once the walk is done').toBeGreaterThan(4)
    else expect(n, 'purple by the tent before the walk is done').toBe(0)
    expect(problems).toEqual([])
    await page.close()
  }
})
