// The sky (round 8, K1): the clock's Auto, the weather in every scene, the ice that drifts with
// a gust, rain on the lake and the lakeside, and the squall that comes round while the map is not on screen.
import { expect, test } from '@playwright/test'
import { origin, open, watch, atRest } from './support.ts'

// A visitor who asked for reduced motion: AUTO holds Day even at an hour that would be Dusk (round 5, K1).
// 330 s into the 390 s cycle is Dusk since round 6 (note 32), when the day became three quarters of it.
test('reduced motion holds AUTO at Day', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?time=330')
  await watch(page)
  const clock = await page.evaluate(() => (window as unknown as { __api: { clock: () => { mode: string; mix: number } } }).__api.clock())
  expect(clock).toMatchObject({ mode: 'auto', mix: 0 })
  expect(problems).toEqual([])
  await page.close()
})

// The clock's button shows the sky it is now: the sun by day, the moon at Dusk (round 6, note 30).
test('AUTO shows the sun by day and the moon at Dusk', async ({ page }) => {
  const problems = await open(page, '/?time=100')
  await expect(page.locator('#b-dusk .sky')).toHaveClass(/sun/)
  await page.goto(`${origin}/?time=330`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await expect(page.locator('#b-dusk .sky')).toHaveClass(/moon/, { timeout: 10_000 })
  await expect(page.locator('#b-dusk')).toContainText('Auto')
  expect(problems).toEqual([])
})

test('the marine layer can be started from inside the forest, where it rains', async ({ page }) => {
  const problems = await open(page, '/?route=lake&trail=creek&q=0.4')
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('elk')), { timeout: 10_000 }).not.toBeNull()
  // Once the scene has come in (no button works while one scene gives way to the next).
  await expect.poll(() => page.evaluate(() => window.__api.trigger('shower')), { timeout: 5_000 }).toBe(true)
  await page.waitForTimeout(1500)
  expect(problems).toEqual([])
})

// Round 8, E1: every side scene shows the world's weather, and the debug panel's weather buttons work in each.
test('every side scene shows the weather and takes the weather buttons', async ({ page }) => {
  type Sky = { __sky?: Record<string, unknown> | undefined; __api: { scene: () => string; trigger: (name: string) => boolean; jumpTo: (n: string) => Promise<boolean> } }
  const problems = await open(page, '/')
  for (const scene of ['lakeside', 'larches', 'wall', 'approach', 'camp', 'climb']) {
    await page.evaluate((n) => (window as unknown as Sky).__api.jumpTo(n), scene)
    await expect.poll(() => page.evaluate(() => (window as unknown as Sky).__api.scene()), { timeout: 15_000 }).toBe(scene)
    // Once the scene has come in (no button works while one scene gives way to the next).
    await expect.poll(() => page.evaluate(() => (window as unknown as Sky).__api.trigger('gustnow')), { timeout: 5_000 }).toBe(true)
    for (const name of ['shower', 'squall', 'shade', 'clear']) expect(await page.evaluate((n) => (window as unknown as Sky).__api.trigger(n), name), `${name} in ${scene}`).toBe(true)
    // Everything at once, at full strength: rain, fog, snow, the banner, a gust and a cloud's shadow.
    await page.evaluate(() => { (window as unknown as Sky).__sky = { rain: 1, deck: 1, fog: 1, snow: 1, banner: 1, gust: () => [1.2, 7, 1], shade: () => 0 } })
    await page.waitForTimeout(400)
    await page.evaluate(() => { (window as unknown as Sky).__sky = undefined })
  }
  expect(problems).toEqual([])
})

// Round 8, H5: ice that moves. The bergs in the glacier's lake and the floes on the upper tarns are things:
// a gust pushes them a little way east, and they never leave their water.
test('the bergs and floes drift with a gust and stay on their water', async ({ page }) => {
  const problems = await open(page, '/?homes=0')
  type Berg = { x: number; y: number; w: number; home: number; floe: boolean; wet: boolean }
  type Ice = { __life: { bergs: () => Berg[] }; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean } }
  const ice = () => page.evaluate(() => (window as unknown as Ice).__life.bergs())
  const still = await ice()
  expect(still.filter((b) => !b.floe).length).toBeGreaterThanOrEqual(6)
  expect(still.filter((b) => b.floe).length).toBeGreaterThanOrEqual(2)
  expect(still.every((b) => b.wet)).toBe(true)
  // A gust is sent over the lake. Within a few seconds some of the bergs have moved east of where they lie.
  await page.evaluate(() => { const w = window as unknown as Ice; w.__api.showEvent('calve'); w.__api.trigger('gustnow') })
  let moved = 0
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(500)
    const now = await ice()
    expect(now.every((b) => b.wet), `every berg on water at step ${k}`).toBe(true)
    moved = Math.max(moved, now.filter((b) => b.x > b.home).length)
  }
  expect(moved).toBeGreaterThan(2)
  expect(problems).toEqual([])
})

// Round 8, H6: rain shows on the map's lake as rings, with no fish jumping, and at the lakeside the boulders
// and the trail are dark while they are wet and dry from the top down.
test('rain rings the lake and no fish jumps, and the lakeside boulders dry from the top down', async ({ page }) => {
  type Wet = { rings: number; fish: boolean; rock: number; crown: number; trail: number }
  type Rain = { __wet: Wet; __weather?: Drawn; __sky?: Record<string, unknown> | undefined; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; scene: () => string; jumpTo: (n: string) => Promise<boolean> } }
  // The boulders' wet stone is counted with the weather helpers', which are not loaded on the map.
  const wet = () => page.evaluate(() => { const w = window as unknown as Rain; return { ...w.__wet, rock: w.__weather?.wet ?? 0, crown: w.__weather?.crown ?? 0 } })
  // Half a minute into the marine layer the drizzle is at its hardest, and it carries to Reflection Lake.
  const problems = await open(page, '/?rain=40')
  await page.evaluate(() => (window as unknown as Rain).__api.showEvent('calm'))
  await expect.poll(async () => (await wet()).rings, { timeout: 10_000 }).toBeGreaterThan(0)
  expect((await wet()).fish).toBe(false)
  // The sky clears: no rings, and the fish may jump again.
  await page.evaluate(() => (window as unknown as Rain).__api.trigger('clear'))
  await expect.poll(async () => (await wet()).rings, { timeout: 5_000 }).toBe(0)
  expect((await wet()).fish).toBe(true)
  // At the lakeside, soaked: every boulder is dark to its crown, and the trail is dark.
  await page.evaluate(() => (window as unknown as Rain).__api.jumpTo('lakeside'))
  await expect.poll(() => page.evaluate(() => (window as unknown as Rain).__api.scene()), { timeout: 15_000 }).toBe('lakeside')
  await page.evaluate(() => { (window as unknown as Rain).__sky = { wet: 1, s: 70 } })
  await expect.poll(async () => (await wet()).crown, { timeout: 5_000 }).toBeGreaterThan(0)
  const soaked = await wet()
  expect(soaked.trail).toBeGreaterThan(0)
  // Half dry: the crowns are dry and the feet still dark, and less of the trail is dark.
  await page.evaluate(() => { (window as unknown as Rain).__sky = { wet: 0.4, s: 105 } })
  await expect.poll(async () => (await wet()).crown, { timeout: 5_000 }).toBe(0)
  const half = await wet()
  expect(half.rock).toBeGreaterThan(0)
  expect(half.rock).toBeLessThan(soaked.rock)
  expect(half.trail).toBeLessThan(soaked.trail)
  // Dry again.
  await page.evaluate(() => { (window as unknown as Rain).__sky = { wet: 0, s: 130 } })
  await expect.poll(async () => { const w = await wet(); return w.rock + w.trail }, { timeout: 5_000 }).toBe(0)
  await page.evaluate(() => { (window as unknown as Rain).__sky = undefined })
  expect(problems).toEqual([])
})

// Round 8, H15: the mountain's clock runs in every scene, so the summit squall comes round while the map is
// not on screen and a high scene is snowed on. And the lakeside sounds of rain while it drizzles there.
test('the squall comes round off the map, and the lakeside sounds of rain when it drizzles', async ({ page }) => {
  type High = { __sky?: Record<string, unknown> | undefined; __rain: () => number; __api: { skyNow: () => string[]; scene: () => string; trigger: (name: string) => boolean; jumpTo: (n: string) => Promise<boolean>; setSpeed: (k: number) => void; speeds: number[] } }
  const problems = await open(page, '/')
  // Every face of Mount Monolith slides, which makes the squall due 60 to 120 seconds later. He goes to base
  // camp at once, and time runs at its fastest.
  for (const face of ['ava0', 'ava1', 'ava2']) expect(await page.evaluate((f) => (window as unknown as High).__api.trigger(f), face), face).toBe(true)
  expect(await page.evaluate(() => (window as unknown as High).__api.jumpTo('camp'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as High).__api.scene()), { timeout: 15_000 }).toBe('camp')
  expect(await page.evaluate(() => (window as unknown as High).__api.skyNow())).not.toContain('squall')
  await page.evaluate(() => { const a = (window as unknown as High).__api; a.setSpeed(Math.max(...a.speeds)) })
  await expect.poll(() => page.evaluate(() => (window as unknown as High).__api.skyNow().includes('squall')), { timeout: 45_000 }).toBe(true)
  expect(await page.evaluate(() => (window as unknown as High).__api.scene())).toBe('camp')
  await page.evaluate(() => (window as unknown as High).__api.setSpeed(1))
  // Rain is heard at the lakeside and nowhere else, as loud as it is heavy, and it stops with the rain.
  const rain = (k: number) => page.evaluate((v) => { (window as unknown as High).__sky = { rain: v } }, k)
  const heard = () => page.evaluate(() => (window as unknown as High).__rain())
  await rain(1)
  await page.waitForTimeout(500)
  expect(await heard()).toBe(0)
  expect(await page.evaluate(() => (window as unknown as High).__api.jumpTo('lakeside'))).toBe(true)
  await expect.poll(heard, { timeout: 15_000 }).toBe(1)
  await rain(0.4)
  await expect.poll(heard, { timeout: 5_000 }).toBeCloseTo(0.4, 1)
  await rain(0)
  await expect.poll(heard, { timeout: 5_000 }).toBe(0)
  await page.evaluate(() => { (window as unknown as High).__sky = undefined })
  expect(problems).toEqual([])
})

// Round 10, G4: the map sounds of the shower in the west while it is in view: whole with the rain in the middle of the
// view, less with the rain toward the view's edge, nothing once the view has left it, and nothing once the sky clears.
// rain=45 opens the page with the drizzle at its heaviest and some 25 seconds of it left.
test('the map sounds of the shower while it is in view, less the farther off it falls', async ({ page }) => {
  type Hears = { __beds: () => Record<string, number>; __info: { o: { x: number; y: number }; VW: number; VH: number }; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; look: (x: number, y: number) => void } }
  const problems = await open(page, '/?arrive=0&rain=45')
  const heard = () => page.evaluate(() => (window as unknown as Hears).__beds())
  const view = () => page.evaluate(() => { const { o, VW, VH } = (window as unknown as Hears).__info; return { o, VW, VH } })
  // The view with nothing looked at, as the page opens at the junction: what look() counts from.
  await page.evaluate(() => (window as unknown as Hears).__api.look(0, 0))
  await atRest(page)
  const rest = await view()
  // The shower's own button looks to where its front comes to rest. The view is read once it has come to rest there
  // and not after a fixed wait: on a machine that draws few frames the pan is still under way then, and goes on pulling
  // the view back from wherever the test looks next.
  const ms = await page.evaluate(() => (window as unknown as Hears).__api.showEvent('shower'))
  await page.waitForTimeout(ms)
  await atRest(page)
  const there = await view(), front = there.o.x + there.VW / 2
  // The view's middle so many views' widths east of there.
  const from = async (east: number) => {
    await page.evaluate(([x, y]) => (window as unknown as Hears).__api.look(x ?? 0, y ?? 0), [front + (east - 0.5) * rest.VW - rest.o.x, there.o.y - rest.o.y])
    await atRest(page)
    return (await heard()).shower ?? -1
  }
  const inIt = await from(-0.35), near = await from(0.15), far = await from(0.35), gone = await from(0.85)
  expect(inIt).toBeGreaterThan(0.9)
  expect(near).toBeLessThan(inIt)
  expect(far).toBeLessThan(near)
  expect(far).toBeGreaterThan(0)
  expect(gone).toBe(0)
  // Back over the rain it is heard again, until the sky clears. (By half, and not by nine tenths as above: the drizzle
  // thins from 29 seconds in, and a slow machine may be that far on.) The lake's own rain is the lakeside's and not heard here.
  expect(await from(-0.35)).toBeGreaterThan(0.5)
  expect((await heard()).rain).toBe(0)
  expect(await page.evaluate(() => (window as unknown as Hears).__api.trigger('clear'))).toBe(true)
  await expect.poll(async () => (await heard()).shower, { timeout: 5_000 }).toBe(0)
  expect(problems).toEqual([])
})

// Round 10, G5: at camp, on the ridge and on a climb the wind has risen before the squall's first flake is drawn, by some
// three seconds of the scene's clock (asked here for two, for a machine that shows few frames). The walk to camp, which is
// neither, does not sound of it.
test('the wind rises at camp and on a climb before the squall\'s first flakes', async ({ page }) => {
  test.setTimeout(120_000)
  type Windy = { __beds: () => Record<string, number>; __weather: { snow: number }; __api: { trigger: (n: string) => boolean; jumpTo: (n: string) => Promise<boolean>; scene: () => string; now: () => number; setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> } }
  const problems = await open(page, '/?arrive=0')
  for (const scene of ['camp', 'wall', 'climb', 'approach']) {
    if (scene === 'climb') await page.evaluate(async () => { const a = (window as unknown as Windy).__api; await a.setRoute('spire:tks'); await a.scrub(0.1) })
    else expect(await page.evaluate((n) => (window as unknown as Windy).__api.jumpTo(n), scene), scene).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Windy).__api.scene()), { timeout: 15_000 }).toBe(scene)
    // A clear sky first, so that nothing is left of the scene before's squall.
    await expect.poll(() => page.evaluate(() => (window as unknown as Windy).__api.trigger('clear')), { timeout: 5_000 }).toBe(true)
    await expect.poll(() => page.evaluate(() => { const w = window as unknown as Windy; return w.__beds().squall === 0 && w.__weather.snow === 0 }), { timeout: 5_000 }).toBe(true)
    const [wind, snow, level] = await page.evaluate(async () => {
      const w = window as unknown as Windy, first = { wind: -1, snow: -1, level: -1 }
      w.__api.trigger('squall')
      const from = w.__api.now()
      while (first.snow < 0 && w.__api.now() - from < 12) {
        await new Promise((r) => requestAnimationFrame(r))
        const t = w.__api.now() - from, k = w.__beds().squall ?? 0
        if (first.wind < 0 && k > 0) first.wind = t
        if (w.__weather.snow > 0) { first.snow = t; first.level = k }
      }
      return [first.wind, first.snow, first.level] as const
    })
    expect(snow, `flakes in ${scene}`).toBeGreaterThan(2)
    if (scene === 'approach') { expect(wind, 'no wind on the walk to camp').toBe(-1); continue }
    expect(wind, `wind in ${scene}`).toBeGreaterThanOrEqual(0)
    expect(snow - wind, `seconds from the wind to the first flakes in ${scene}`).toBeGreaterThan(2)
    expect(level, `how far it has risen by then in ${scene}`).toBeGreaterThan(0.6)
  }
  // It dies with the squall.
  expect(await page.evaluate(() => (window as unknown as Windy).__api.jumpTo('camp'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Windy).__beds().squall), { timeout: 15_000 }).toBeGreaterThan(0)
  await expect.poll(() => page.evaluate(() => (window as unknown as Windy).__api.trigger('clear')), { timeout: 5_000 }).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Windy).__beds().squall), { timeout: 5_000 }).toBe(0)
  expect(problems).toEqual([])
})

// Round 8, K5: each side scene draws the weather it is given (ENGINE.md, Weather: every side scene reads the sky
// from env.sky and shows it, the forest its own rain and fog). window.__weather counts what the helpers in
// weather.js (and the forest's own) drew in the last frame. Each scene is given a clear sky and then one kind of
// weather at full strength: that kind is drawn, and with it gone nothing of it is. Which kinds each scene shows is
// in its own code: the walk to camp and camp have the Spires' snow banner and cloud shadows, the wall the squall's
// snow, the lakes the marine layer. Rock is wet wherever there is rock beside his way (round 10, F4).
type Drawn = { rain: number; fog: number; snow: number; banner: number; shade: number; wet: number; crown: number; dust: number }
type Given = { __weather: Drawn; __sky?: Record<string, unknown> | undefined; __api: { jumpTo: (n: string) => Promise<boolean>; scene: () => string; setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> } }
const SHOWS: [string, (keyof Drawn)[]][] = [
  ['forest', ['rain', 'fog']],
  ['lakeside', ['rain', 'fog', 'shade', 'wet']],
  ['larches', ['shade', 'wet']],
  ['wall', ['snow', 'wet']],
  ['approach', ['fog', 'snow', 'banner', 'shade', 'wet']],
  ['camp', ['snow', 'banner', 'shade']],
  ['climb', ['snow', 'banner']],
]
// The climb is spire:tks, low down: Bluebird's starts in a storm of its own, and a climb's own weather keeps the
// world's away while it lasts.
test('each side scene draws the weather it is given, and none when the sky is clear', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?arrive=0')
  const give = (kind: string) => page.evaluate((k) => {
    // A clear sky with no gust and no cloud's shadow, and the one kind asked for at full strength.
    const sky: Record<string, unknown> = { rain: 0, deck: 0, fog: 0, wet: 0, snow: 0, banner: 0, gust: () => null, shade: () => null }
    if (k === 'fog') { sky.deck = 1; sky.fog = 1 } else if (k === 'shade') sky.shade = () => 0; else if (k !== 'none') sky[k] = 1
    ;(window as unknown as Given).__sky = sky
  }, kind)
  const drawn = (kind: keyof Drawn) => page.evaluate((k) => (window as unknown as Given).__weather[k], kind)
  for (const [scene, kinds] of SHOWS) {
    if (scene === 'climb') await page.evaluate(async () => { const a = (window as unknown as Given).__api; await a.setRoute('spire:tks'); await a.scrub(0.1) })
    else expect(await page.evaluate((n) => (window as unknown as Given).__api.jumpTo(n), scene), scene).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Given).__api.scene()), { timeout: 15_000 }).toBe(scene)
    for (const kind of kinds) {
      await give(kind)
      await expect.poll(() => drawn(kind), { timeout: 5_000, message: `${kind} in ${scene}` }).toBeGreaterThan(0)
      await give('none')
      await expect.poll(() => drawn(kind), { timeout: 5_000, message: `no ${kind} in ${scene} under a clear sky` }).toBe(0)
    }
  }
  await page.evaluate(() => { (window as unknown as Given).__sky = undefined })
  expect(problems).toEqual([])
})

// Round 10, F4: the rock in the high scenes is dark while the drizzle has it wet, and dries from the top down, by the
// lakeside's own helper. window.__weather counts the pixels of wet stone (wet) and those of them in the upper half of
// their rock (crown).
for (const scene of ['larches', 'wall', 'approach']) {
  test(`the rock in ${scene} dries from the top down`, async ({ page }) => {
    const problems = await open(page, '/?arrive=0')
    expect(await page.evaluate((n) => (window as unknown as Given).__api.jumpTo(n), scene)).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Given).__api.scene()), { timeout: 15_000 }).toBe(scene)
    // How wet the ground is, s seconds into the marine layer's round, and what a frame drawn under that sky counted:
    // the second frame after the sky is given, so the count is never an earlier sky's on a slow runner.
    const under = (wet: number, s: number) => page.evaluate(async ([k, at]) => {
      (window as unknown as Given).__sky = { wet: k, s: at }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const w = (window as unknown as Given).__weather
      return { wet: w.wet, crown: w.crown }
    }, [wet, s] as [number, number])
    const soaked = await under(1, 70)
    expect(soaked.crown, 'the tops are wet too').toBeGreaterThan(0)
    const half = await under(0.35, 105)
    expect(half.wet, 'some is still wet').toBeGreaterThan(0)
    expect(half.wet, 'less than when it was soaked').toBeLessThan(soaked.wet)
    expect(half.crown / soaked.crown, 'the tops have dried further than the rest').toBeLessThan(0.5 * (half.wet - half.crown) / (soaked.wet - soaked.crown))
    expect((await under(0, 130)).wet, 'and it dries out').toBe(0)
    await page.evaluate(() => { (window as unknown as Given).__sky = undefined })
    expect(problems).toEqual([])
  })
}
// The Bluebird Forecast climb has a drizzle of its own: its slabs are wet at the foot and dry as he climbs, by how far
// he has gone and not by the clock, so a climb scrubbed back is wet again.
test('the slabs of the Bluebird Forecast climb dry as he climbs', async ({ page }) => {
  const problems = await open(page, '/?arrive=0&debug=-clouds')
  await page.evaluate(() => (window as unknown as Given).__api.setRoute('spire:bluebird'))
  const at = async (p: number) => {
    await page.evaluate((q) => (window as unknown as Given).__api.scrub(q), p)
    await page.waitForTimeout(1500)
    return page.evaluate(() => (window as unknown as Given).__weather.wet)
  }
  const foot = await at(0.05), part = await at(0.55), high = await at(0.84)
  expect(foot).toBeGreaterThan(10_000)
  expect(part).toBeGreaterThan(0)
  expect(part).toBeLessThan(foot * 0.8)
  expect(high).toBe(0)
  expect(await at(0.05)).toBeGreaterThan(10_000)
  expect(problems).toEqual([])
})

// Round 10, F8: the squall leaves a dusting of snow on the tent and the boulders at camp, and on the boulders along the
// walk to it, that melts over the minute after the snow stops. window.__weather counts its pixels (dust). The sky says
// how much of it lies (dusting, 0 to 1): given whole, half and none, the scene draws all of it, less of it and none.
// Under reduced motion there is no melting to watch: it is there whole while more than half is left, and then gone.
for (const scene of ['camp', 'approach']) {
  test(`a squall's dusting lies on what stands in ${scene}, and melts away`, async ({ page }) => {
    const problems = await open(page, '/?arrive=0')
    // The walk to camp is looked at from its last steps, where the tent and the island's boulders are in view.
    if (scene === 'approach') await page.evaluate(async () => { const a = (window as unknown as Given).__api; await a.setRoute('spires'); await a.scrub(0.93) })
    else expect(await page.evaluate((n) => (window as unknown as Given).__api.jumpTo(n), scene)).toBe(true)
    await expect.poll(() => page.evaluate(() => (window as unknown as Given).__api.scene()), { timeout: 15_000 }).toBe(scene)
    await atRest(page)
    const under = (dusting: number) => page.evaluate(async (k) => {
      (window as unknown as Given).__sky = { dusting: k }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      return (window as unknown as Given).__weather.dust
    }, dusting)
    expect(await under(0), 'no dusting under a sky that left none').toBe(0)
    const whole = await under(1), half = await under(0.5)
    expect(whole, 'the whole dusting').toBeGreaterThan(20)
    expect(half, 'half melted, some is left').toBeGreaterThan(0)
    expect(half, 'half melted, less than the whole').toBeLessThan(whole * 0.8)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await under(0.6), 'under reduced motion, whole while more than half is left').toBe(whole)
    expect(await under(0.4), 'under reduced motion, gone once less than half is left').toBe(0)
    await page.evaluate(() => { (window as unknown as Given).__sky = undefined })
    expect(problems).toEqual([])
  })
}
// And the sky's own clock: the squall started by its button at camp, the page's clock run fast and held at each moment.
// Nothing lies before it; with the snow just over (24 seconds in) the dusting is whole; half a minute on, less of it is
// left; and 90 seconds in it has all melted. Clear sky takes a dusting away at once.
test('the squall leaves a dusting at camp that melts over a minute', async ({ page }) => {
  test.setTimeout(120_000)
  type Squall = { __weather: Drawn; __api: { jumpTo: (n: string) => Promise<boolean>; scene: () => string; trigger: (name: string) => boolean; now: () => number; setSpeed: (k: number) => void } }
  const problems = await open(page, '/?arrive=0')
  expect(await page.evaluate(() => (window as unknown as Squall).__api.jumpTo('camp'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Squall).__api.scene()), { timeout: 15_000 }).toBe('camp')
  await atRest(page)
  const dust = () => page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return (window as unknown as Squall).__weather.dust
  })
  expect(await dust(), 'before the squall').toBe(0)
  const t0 = await page.evaluate(() => { const a = (window as unknown as Squall).__api; a.setSpeed(0); return a.trigger('squall') ? a.now() : -1 })
  expect(t0).toBeGreaterThanOrEqual(0)
  // Runs the clock four times as fast to that many seconds after the squall began, stops it there, and counts.
  const at = async (s: number) => {
    await page.evaluate(() => (window as unknown as Squall).__api.setSpeed(4))
    await page.waitForFunction(([from, secs]) => { const a = (window as unknown as Squall).__api; if (a.now() < (from ?? 0) + (secs ?? 0)) return false; a.setSpeed(0); return true }, [t0, s], { timeout: 45_000 })
    return dust()
  }
  const whole = await at(24), part = await at(55), gone = await at(90)
  expect(whole, 'with the snow just over').toBeGreaterThan(20)
  expect(part, 'half a minute on, some is left').toBeGreaterThan(0)
  expect(part, 'half a minute on, less than the whole').toBeLessThan(whole * 0.8)
  expect(gone, 'a minute and more on').toBe(0)
  // A second squall, and Clear sky as its snow stops.
  expect(await page.evaluate(() => (window as unknown as Squall).__api.trigger('squall'))).toBe(true)
  const t1 = await page.evaluate(() => (window as unknown as Squall).__api.now())
  await page.evaluate(() => (window as unknown as Squall).__api.setSpeed(4))
  await page.waitForFunction((from) => { const a = (window as unknown as Squall).__api; if (a.now() < from + 24) return false; a.setSpeed(0); return true }, t1, { timeout: 45_000 })
  expect(await dust(), 'the second squall\'s dusting').toBeGreaterThan(20)
  expect(await page.evaluate(() => (window as unknown as Squall).__api.trigger('clear'))).toBe(true)
  expect(await dust(), 'after Clear sky').toBe(0)
  expect(problems).toEqual([])
})

// Round 8, K5: rain shows on what it falls on, and the map's ground and rock go a step darker while it is wet
// (ENGINE.md, Weather: the map's wet copy of the ground, west of where the marine layer came in). rain=95 opens the
// page some 85 seconds into the layer's round: the drizzle is over and the deck gone, and the ground is still wet.
// The fog left in the trees, the trees and the animals are switched off (the Mist, Trees and Animals layers, as the
// debug panel does it), so little but the ground can differ.
// The view is sent to where the rain comes in, and the west half of the frame is copied while wet and again once
// Clear sky has dried it: far more of its pixels are darker wet than are lighter (a tree's sway goes both ways).
test('the map\'s ground is a step darker while it is wet', async ({ page }) => {
  type Wet = { __api: { showPlace: (keys: string[]) => boolean; trigger: (id: string) => boolean; skyNow: () => string[] }; __info: { o: { x: number; y: number }; VW: number; VH: number } }
  type Held = { __wetFrame?: Uint8ClampedArray }
  const problems = await open(page, '/?arrive=0&rain=95')
  await page.evaluate(async (path) => { const { DEBUG } = (await import(path)) as { DEBUG: Record<string, unknown> }; DEBUG.mist = false; DEBUG.trees = false; DEBUG.animals = false }, `${new URL('/core.js', page.url()).href}`)
  expect(await page.evaluate(() => (window as unknown as Wet).__api.skyNow())).not.toContain('drizzle')
  expect(await page.evaluate(() => (window as unknown as Wet).__api.showPlace(['rain']))).toBe(true)
  const view = () => page.evaluate(() => JSON.stringify((window as unknown as Wet).__info.o))
  await expect.poll(async () => { const a = await view(); await page.waitForTimeout(500); return a === (await view()) }, { timeout: 10_000 }).toBe(true)
  // The west half of the frame, from a copy of it: kept in the page while wet, and compared with it once dry.
  const frame = (keep: boolean) => page.evaluate((k) => {
    const c = document.querySelector('#c') as HTMLCanvasElement, v = (window as unknown as Wet).__info, w = v.VW >> 1
    const copy = document.createElement('canvas'); copy.width = w; copy.height = v.VH
    const g = copy.getContext('2d') as CanvasRenderingContext2D
    g.drawImage(c, 0, 0, w, v.VH, 0, 0, w, v.VH)
    const d = g.getImageData(0, 0, w, v.VH).data, held = window as unknown as Held
    if (k) { held.__wetFrame = d; return { darker: 0, lighter: 0 } }
    const was = held.__wetFrame ?? d
    let darker = 0, lighter = 0
    for (let j = 0; j < d.length; j += 4) { const e = ((was[j] ?? 0) + (was[j + 1] ?? 0) + (was[j + 2] ?? 0)) - ((d[j] ?? 0) + (d[j + 1] ?? 0) + (d[j + 2] ?? 0)); if (e < -15) darker++; else if (e > 15) lighter++ }
    return { darker, lighter }
  }, keep)
  await frame(true)
  expect(await page.evaluate(() => (window as unknown as Wet).__api.trigger('clear'))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Wet).__api.skyNow()), { timeout: 5_000 }).toEqual(['clear'])
  await page.waitForTimeout(500)
  const { darker, lighter } = await frame(false)
  expect(darker, `pixels darker wet than dry (${darker}) against lighter (${lighter})`).toBeGreaterThan(Math.max(2000, lighter * 4))
  expect(problems).toEqual([])
})

// Round 10, F5: the drizzle leaves rings on the sea, as many as it is hard, and they go with it. window.__wet counts
// the pixels they took. The ferry's button sends the view to the coast.
test('rain rings the sea while it drizzles, and leaves it alone when it clears', async ({ page }) => {
  type Sea = { __wet: { sea: number }; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean; skyNow: () => string[] } }
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const problems = await open(page, '/?arrive=0&seed=1&rain=35')
  const sea = () => page.evaluate(() => (window as unknown as Sea).__wet.sea)
  await page.evaluate(() => (window as unknown as Sea).__api.showEvent('ferry'))
  await page.clock.runFor(2500)
  expect(await page.evaluate(() => (window as unknown as Sea).__api.skyNow())).toContain('drizzle')
  expect(await sea()).toBeGreaterThan(200)
  expect(await page.evaluate(() => (window as unknown as Sea).__api.trigger('clear'))).toBe(true)
  await page.clock.runFor(200)
  expect(await sea()).toBe(0)
  expect(problems).toEqual([])
})

// Round 10, F3: while the squall sits on the summit its shadow lies on the flower parkland below, and nowhere else: it
// comes as the cloud builds, holds, and goes as the cloud lifts off. window.__light counts the pixels it darkened.
test('the squall darkens the parkland under the summit, and the light comes back', async ({ page }) => {
  type Shade = { __light: { shade: number }; __api: { showEvent: (id: string) => number; trigger: (id: string) => boolean } }
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const problems = await open(page, '/?arrive=0&seed=1&rain=125')
  const shade = () => page.evaluate(() => (window as unknown as Shade).__light.shade)
  await page.evaluate(() => (window as unknown as Shade).__api.showEvent('calm'))
  await page.clock.runFor(2500)
  expect(await shade()).toBe(0)
  expect(await page.evaluate(() => (window as unknown as Shade).__api.trigger('squall'))).toBe(true)
  await page.clock.runFor(3000)
  const early = await shade()
  await page.clock.runFor(7000)
  const full = await shade()
  expect(early).toBeGreaterThan(0)
  expect(full, 'the parkland under the summit lies in it').toBeGreaterThan(15_000)
  expect(full).toBeGreaterThan(early * 2)
  await page.clock.runFor(16_000)
  const late = await shade()
  expect(late).toBeGreaterThan(0)
  expect(late).toBeLessThan(full * 0.8)
  await page.clock.runFor(5000)
  expect(await shade()).toBe(0)
  expect(problems).toEqual([])
})

// Round 10, F2: the lenticular cloud over the summit becomes the squall's cloud. drawLens in events.js is drawn into a
// small picture of the test's own, sixty times a second, from before the squall takes the cloud to its next round.
test('the squall takes the lenticular cloud: it thickens, sinks and is gone, with no jump on the way', async ({ page }) => {
  type Squall = { __api: { trigger: (id: string) => boolean; now: () => number } }
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const problems = await open(page, '/?arrive=0&seed=1&lens=30')
  await page.clock.runFor(200)
  const path = `${new URL('/events.js', page.url()).href}`
  // On the map: the squall starts with the cloud standing, and takes it.
  expect(await page.evaluate(async (p) => ((await import(p)) as { LENS: { took: unknown } }).LENS.took ?? null, path)).toBeNull()
  expect(await page.evaluate(() => (window as unknown as Squall).__api.trigger('squall'))).toBe(true)
  expect(await page.evaluate(async (p) => ((await import(p)) as { LENS: { took: unknown } }).LENS.took ?? null, path)).not.toBeNull()
  // from: how many seconds into the cloud's round the squall comes, while it forms, stands and thins.
  const run = (from: number) => page.evaluate(async ([p, at]) => {
    type Scr = { VW: number; VH: number; fb: Uint8Array }
    const { startLens, takeLens, drawLens } = (await import(p)) as { startLens: (t: number) => boolean; takeLens: (t: number) => boolean; drawLens: (scr: Scr, sx: number, sy: number, t: number) => void }
    const VW = 260, VH = 120, t0 = 1000, taken = t0 + at
    const look = (t: number) => { const fb = new Uint8Array(VW * VH); drawLens({ VW, VH, fb }, 130, 60, t); let n = 0, rows = 0; fb.forEach((c, i) => { if (c) { n++; rows += Math.floor(i / VW) } }); return { fb, n, row: n ? rows / n : 0 } }
    startLens(t0)
    const before = look(taken), took = takeLens(taken), again = takeLens(taken), after = look(taken)
    let was = after, jump = 0, most = 0, last = 0, low = 0
    for (let s = 1 / 60; s < 90 - at; s += 1 / 60) {
      const now = look(taken + s)
      let changed = 0; for (let i = 0; i < now.fb.length; i++) if (now.fb[i] !== was.fb[i]) changed++
      jump = Math.max(jump, changed); most = Math.max(most, now.n); if (now.n) last = s; if (s > 4.4 && s < 4.5) low = now.row
      was = now
    }
    startLens(t0 + 500)
    return { took, again, same: before.fb.every((c, i) => c === after.fb[i]), n: after.n, row: after.row, jump, most, last, low, next: look(t0 + 520).n }
  }, [path, from] as [string, number])
  for (const from of [8, 25, 52]) {
    const got = await run(from)
    expect(got.took, `taken ${from} s into its round`).toBe(true)
    expect(got.again, 'taken once').toBe(false)
    expect(got.same, 'nothing moves as it is taken').toBe(true)
    // Whole rows move as it sinks, so a frame changes some of it, and never a third.
    expect(got.jump, `the most pixels changed in a frame, of ${got.most}`).toBeLessThan(got.most / 3)
    expect(got.most, 'it thickens').toBeGreaterThan(got.n * 1.5)
    expect(got.low - got.row, 'it sinks').toBeGreaterThan(10)
    // Gone into the squall, and not back before its next round.
    expect(got.last).toBeGreaterThan(5)
    expect(got.last).toBeLessThan(6.6)
    expect(got.next, 'the next one stands as ever').toBeGreaterThan(0)
  }
  expect(problems).toEqual([])
})
