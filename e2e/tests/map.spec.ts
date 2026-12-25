// The map, its places and its rules (round 8, K1): the engine rules on every home an animal can
// take, the names on the trail map, the driftwood and the streamside plants, and animals that answer a click.
import { expect, test } from '@playwright/test'
import { origin, open, atRest } from './support.ts'

// Round 8, C10: the places TJ named stand on the map as signs, and the trail map's legend lists every sign's
// name, so the five new names are there and the woods' old name is gone.
test('the trail map lists the places named in round 8', async ({ page }) => {
  const problems = await open(page, '/')
  await page.locator('#b-map').click()
  const sheet = page.locator('#sheet')
  await expect(sheet).toBeVisible()
  for (const name of ['Git Blame Grove', 'Rolling Release Hills', 'Wildcard Meadow', 'Old Growth Backlog', 'Feature Creep Lake']) await expect(sheet).toContainText(name)
  await expect(sheet).not.toContainText('Monorepo Woods')
  expect(problems).toEqual([])
})

// Round 9, C2: every name in the legend is a button. A sign's name closes the trail map and brings that sign to the
// middle of the view; a name from inside a side scene, the Spires' crevasse, takes the view up to the Spires.
test('a name in the trail map\'s legend moves the view to its place', async ({ page }) => {
  type Lit = { __lit: () => { signs: number[][] } }
  type View = { o: { x: number; y: number }; VW: number; VH: number }
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const names = page.locator('#sheet .legend.names'), sheet = page.locator('#sheet')
  const view = () => page.evaluate(() => window.__info as unknown as View)
  await atRest(page)
  const before = await view()
  await page.locator('#b-map').click()
  await expect(sheet).toBeVisible()
  expect(await names.locator('button').count(), 'every name is a button').toBe((await names.textContent())!.split(/, | and /).length)
  // The last of the map's signs (the list starts with them), so far from where the visit starts.
  const signs = await page.evaluate(async () => Object.values(((await import(new URL('./content.js', location.origin).href)) as { SIGNS: Record<string, string> }).SIGNS).filter((n) => !n.includes(',')))
  await names.locator('button', { hasText: signs.at(-1) ?? '' }).click()
  await expect(sheet).toBeHidden()
  await atRest(page)
  const v = await view()
  const near = await page.evaluate(({ w, h }) => Math.min(...(window as unknown as Lit).__lit().signs.map(([x, y]) => Math.hypot((x ?? 0) - w / 2, (y ?? 0) - h / 2))), { w: v.VW, h: v.VH })
  expect(near, 'a sign at the middle of the view').toBeLessThan(Math.min(v.VW, v.VH) * 0.2)
  // The crevasse lives inside the Spires' climb: the view goes up the map to the Spires.
  await page.locator('#b-map').click()
  await names.locator('button', { hasText: 'Tech Debt Crevasse' }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(async () => before.o.y - (await view()).o.y, { timeout: 10_000 }).toBeGreaterThan(100)
  expect(problems).toEqual([])
})

// Round 8, K5: the trail map sheet by pointer. Close and a click on the dark round it shut it; a dot on the map opens
// its card; its planks open the page of text, the trail conditions, the register and the Keys sheet; its six links go
// where the game's table says; and the faint debug sign at its foot opens the debug panel. The keyboard test reaches
// most of these with Tab and Enter; nothing pressed them with a pointer, which is how most visitors come.
test('the trail map sheet\'s Close, backdrop, dots, planks, links and debug sign each do what they say', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0')
  type Words = { LINKS: Record<string, [string, string]>; UI: { map: { plain: string }; kiosk: { title: string }; register: { link: string }; keys: { title: string } } }
  const w = await page.evaluate(async () => {
    const { LINKS, UI } = (await import(new URL('./content.js', location.origin).href)) as Words
    return { links: ['resume', 'linkedin', 'github', 'strava', 'peakbagger', 'mountainproject'].map((k) => LINKS[k]), page: UI.map.plain, board: UI.kiosk.title, register: UI.register.link, keys: UI.keys.title }
  })
  const sheet = page.locator('#sheet'), plank = (name: string) => page.locator('#sheet .side .plank', { hasText: name })
  const openMap = async () => { await page.locator('#b-map').click(); await expect(sheet).toBeVisible(); await expect(page.locator('#sheet h2').first()).toBeVisible() }
  await openMap()
  expect(await page.locator('#sheet .side .links a').evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute('href')]))).toEqual(w.links)
  await page.locator('#close').click()
  await expect(sheet).toBeHidden()
  // The dark round the sheet: a corner of the window, where nothing but the sheet itself is.
  await openMap()
  expect(await page.evaluate(() => document.elementFromPoint(5, 5)?.id)).toBe('sheet')
  await page.mouse.click(5, 5)
  await expect(sheet).toBeHidden()
  await openMap()
  await plank(w.keys).click()
  await expect(page.locator('#sheet h2')).toHaveText(w.keys)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await openMap()
  await plank(w.page).click()
  await expect(page.locator('#plain')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#plain')).toBeHidden()
  await openMap()
  await page.locator('#sheet .debug-sign').click()
  await expect(sheet).toBeHidden()
  await expect(page.locator('#debug')).toBeVisible()
  await page.keyboard.press('Backquote')
  await expect(page.locator('#debug')).toBeHidden()
  // A dot on the map: the first one that names a milestone opens that milestone's card.
  await openMap()
  const dot = page.locator('.mapbox .dot:not(.big)').first()
  await expect(dot).toBeVisible({ timeout: 15_000 })
  const name = (await dot.getAttribute('aria-label')) ?? ''
  await dot.click()
  await expect(sheet).toBeHidden()
  await expect(page.locator('#card-title')).toHaveText(name, { timeout: 20_000 })
  await page.goto(`${origin}/?arrive=0&x=1`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await openMap()
  await plank(w.register).click()
  await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 15_000 })
  await expect(sheet).toBeHidden()
  await openMap()
  await plank(w.board).click()
  await expect(page.locator('#sheet .board')).toBeVisible({ timeout: 15_000 })
  expect(problems).toEqual([])
})

test('the animals on the map and in the forest answer a click without counting as a find', async ({ page }) => {
  // The elk and the slug are on Cache Creek, and the owl in the hollow of Infinite Loop (round 10, I3).
  const problems = await open(page, '/?route=lake&trail=creek&q=0.4')
  const finds = () => page.evaluate(() => JSON.stringify(localStorage))
  const before = await finds()
  for (const act of ['elk', 'slug', 'owl']) {
    if (act === 'owl') await page.evaluate(() => window.__api.toTrail('loop', 0.45))
    await expect.poll(() => page.evaluate((a) => window.__api.hitAt(a), act), { timeout: 10_000 }).not.toBeNull()
    const at = await page.evaluate((a) => window.__api.hitAt(a), act)
    if (!at) throw new Error(`nothing in the forest answers to ${act}`)
    await page.mouse.click(at[0], at[1])
  }
  await page.goto(new URL('/', page.url()).href)
  await page.locator('#fork-x').click()
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('animal:')), { timeout: 15_000 }).not.toBeNull()
  const at = await page.evaluate(() => window.__api.hitAt('animal:'))
  if (!at) throw new Error('no animal on the map answers a click')
  await page.mouse.click(at[0], at[1])
  await page.waitForTimeout(500)
  expect(await finds()).toBe(before)
  expect(problems).toEqual([])
})

// Round 8, K5: the map by pointer. A drag far past any edge keeps the view on the map (it may go past the map's foot
// only by the route bar's height) and, let go, has not set him walking as a click on open ground would. Two fingers
// apart zoom in. The wheel zooms in steps the picture glides through, and comes to rest on whole pixels, never past
// the sizes the map allows. A destination clicked once rises; clicked again, he sets off for it. Each finger of the
// pinch is a pointer event sent by hand, since Firefox and WebKit make no second finger for a test.
// Round 8, K5: the view may go past the map's foot by what the route bar covers, so the foot can come up above it
// (web/ENGINE.md, the land and its trails). The bar is measured in CSS pixels and the view is in its own, which are
// as many CSS pixels as the map's pixel size over the screen's pixel ratio; at a ratio of 2 the allowance was half
// the bar, and the map's foot stayed under it. Held as far down as it goes, the view stops past the foot by the bar's
// height in view pixels, the most it may (half of it before).
test('at a pixel ratio of 2 the view goes past the map\'s foot by the whole route bar', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  type View = { o: { x: number; y: number }; VH: number; S: number }
  const WH = await page.evaluate(async (path) => ((await import(path)) as { NH: number }).NH, `${new URL('/land.js', page.url()).href}`)
  expect(await page.evaluate(() => window.devicePixelRatio)).toBe(2)
  await atRest(page)
  const past = async () => { const v = (await page.evaluate(() => window.__info)) as unknown as View; return v.o.y + v.VH - WH }
  const bar = await page.evaluate(() => (innerHeight - (document.getElementById('bar') as HTMLElement).offsetTop) * window.devicePixelRatio / (window.__info as unknown as View).S)
  expect(bar, 'the bar in view pixels').toBeGreaterThan(30)
  // Held as far down as it goes, as a drag holds it: let go, it eases back up by the drag's push-back margin
  // (round 9, A2 found this test reading the view on its way back, the page now says when it is at rest).
  const push = () => page.evaluate(() => (window.__api as unknown as { look: (x: number, y: number) => void }).look(0, 1e5))
  await expect.poll(async () => { await push(); return past() }, { timeout: 10_000 }).toBeGreaterThanOrEqual(bar - 1.5)
  await push()
  const went = await past()
  expect(went, `past the foot by ${went} with a bar of ${bar.toFixed(1)}`).toBeGreaterThanOrEqual(bar - 1.5)
  expect(went).toBeLessThanOrEqual(bar + 1)
  expect(problems).toEqual([])
  await context.close()
})

test('the map by pointer: a drag stays on the map, a pinch and the wheel zoom, a destination clicked twice sets off', async ({ page }) => {
  test.setTimeout(90_000)
  type View = { o: { x: number; y: number }; VW: number; VH: number; S: number; route: string; running: boolean; scene: string }
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  const view = () => page.evaluate(() => window.__info as unknown as View)
  const [WW, WH] = await page.evaluate(async (path) => { const m = (await import(path)) as { NW: number; NH: number }; return [m.NW, m.NH] }, `${new URL('/land.js', page.url()).href}`)
  // The route bar and the gap under it, in the view's pixels: the most the view may show past the map's foot.
  const bar = async () => page.evaluate(() => (innerHeight - (document.getElementById('bar') as HTMLElement).offsetTop) * (window.devicePixelRatio || 1) / (window.__info as unknown as View).S)
  const offMap = async (v: View) => { const b = await bar(); return v.o.x < -1 || v.o.y < -1 || v.o.x + v.VW > WW + 1 || v.o.y + v.VH > WH + b + 1 ? `the view at ${Math.round(v.o.x)}, ${Math.round(v.o.y)} (${v.VW} by ${v.VH}) leaves the map of ${WW} by ${WH}` : '' }
  // A point near (x, y) where the map itself takes the press: not a panel, a name tag or anything that answers a click.
  const ground = (x: number, y: number) => page.evaluate(([x, y]) => {
    for (const [dx, dy] of [[0, 0], [-60, 0], [60, 0], [0, -60], [0, 60], [-120, -60], [120, 60], [-120, 60], [120, -60]]) {
      const px = x + (dx ?? 0), py = y + (dy ?? 0)
      if (document.elementFromPoint(px, py)?.id === 'c' && !(window.__api as unknown as { pickAt: (x: number, y: number) => unknown }).pickAt(px, py)) return [px, py] as [number, number]
    }
    return null
  }, [x, y] as [number, number])
  const misses: string[] = []
  // Far past the map's right and foot, then past its left and top: eight strokes each way, each pressed and let go
  // inside the window (Firefox sends nothing for a pointer outside it).
  for (const s of [-1, 1]) {
    const was = await view()
    for (let n = 0; n < 8; n++) {
      const g = await ground(720 - s * 175, 450 - s * 125)
      expect(g, 'a point of open ground').not.toBeNull()
      const [gx, gy] = g as [number, number]
      await page.mouse.move(gx, gy)
      await page.mouse.down()
      for (let k = 1; k <= 10; k++) await page.mouse.move(gx + s * 35 * k, gy + s * 25 * k)
      // Still held, where the view is pushed furthest past where it rests.
      const m = await offMap(await view()); if (m) misses.push(`dragging: ${m}`)
      await page.mouse.up()
    }
    await page.waitForTimeout(600)
    const now = await view(), m = await offMap(now)
    if (m) misses.push(`let go: ${m}`)
    expect(Math.abs(now.o.x - was.o.x), 'how far the drag moved the view').toBeGreaterThan(50)
    // It went as far as the map lets it.
    expect(s < 0 ? WW - now.o.x - now.VW : now.o.x, 'the view against the side of the map').toBeLessThan(60)
    if (s > 0) expect(now.o.y, 'the view against the top of the map').toBeLessThan(60)
    expect(now.route, 'a drag sets him walking nowhere').toBe('lake')
    expect(now.running).toBe(false)
  }
  expect(misses).toEqual([])
  const [gx, gy] = (await ground(720, 450)) ?? [720, 450]
  // Two fingers moving apart.
  const S0 = (await view()).S
  await page.evaluate(([x, y]) => {
    const c = document.getElementById('c') as HTMLCanvasElement
    const fire = (type: string, id: number, px: number) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: px, clientY: y, bubbles: true, cancelable: true }))
    fire('pointerdown', 11, x - 60); fire('pointerdown', 12, x + 60)
    for (let k = 1; k <= 8; k++) { fire('pointermove', 11, x - 60 - k * 20); fire('pointermove', 12, x + 60 + k * 20) }
    fire('pointerup', 11, x - 220); fire('pointerup', 12, x + 220)
  }, [gx, gy] as [number, number])
  await expect.poll(async () => (await view()).S, { timeout: 10_000, message: 'the pinch zooms in' }).toBeGreaterThan(S0)
  // The wheel, recorded every frame: three steps out, then many in.
  const [lo, hi] = await page.evaluate(async (path) => {
    const { NW, NH } = (await import(path)) as { NW: number; NH: number }, dpr = window.devicePixelRatio || 1, S0 = (window.__api as unknown as { scale: () => number }).scale() * dpr
    return [Math.min(S0, Math.max(innerWidth * dpr / NW, innerHeight * dpr / NH)), S0 * 2]
  }, `${new URL('/land.js', page.url()).href}`)
  const record = () => page.evaluate(() => { const w = window as unknown as { sizes: number[] }; w.sizes = []; const f = () => { w.sizes.push((window.__info as unknown as View).S); if (w.sizes.length < 600) requestAnimationFrame(f) }; requestAnimationFrame(f) })
  const sizes = () => page.evaluate(() => (window as unknown as { sizes: number[] }).sizes)
  const settled = async () => { await expect.poll(async () => { const a = (await view()).S; await page.waitForTimeout(400); return a === (await view()).S && Number.isInteger(a) }, { timeout: 10_000 }).toBe(true); return (await view()).S }
  const pinched = await settled()
  await page.mouse.move(gx, gy)
  await record()
  for (let k = 0; k < 3; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60) }
  const out = await settled(), went = await sizes()
  expect(out, 'the wheel zooms out').toBeLessThan(pinched)
  expect(went.some((s) => !Number.isInteger(s)), 'the picture glides between sizes').toBe(true)
  expect(Math.min(...went)).toBeGreaterThanOrEqual(lo - 1e-6)
  await record()
  for (let k = 0; k < 15; k++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(40) }
  expect(await settled()).toBe(hi)
  expect(Math.max(...(await sizes()))).toBeLessThanOrEqual(hi + 1e-6)
  // A press on the trail itself, dragged and let go: the map under the pointer is still the trail when it is let go,
  // so only the drag keeps it from being a click that sets him walking there. A click on the same spot does.
  await page.goto(`${origin}/?arrive=0&x=1`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.locator('#fork-x').click()
  const onTrail = await page.evaluate(() => {
    const a = window.__api as unknown as { trailAt: (p: string, s: number) => [number, number]; pickAt: (x: number, y: number) => unknown }
    for (const s of [0.04, 0.07, 0.1, 0.14, 0.18, 0.22]) { const [x, y] = a.trailAt('lake', s).map(Math.round) as [number, number]; if (x > 200 && x < innerWidth - 200 && y > 150 && y < innerHeight - 200 && document.elementFromPoint(x, y)?.id === 'c' && !a.pickAt(x, y)) return [x, y] }
    return null
  })
  expect(onTrail, 'a point of the trail in the open').not.toBeNull()
  const [tx, ty] = onTrail as [number, number]
  await page.mouse.move(tx, ty)
  await page.mouse.down()
  for (let k = 1; k <= 10; k++) await page.mouse.move(tx + k * 12, ty + k * 6)
  await page.mouse.up()
  await page.waitForTimeout(500)
  expect((await view()).route, 'a drag that starts on the trail sets him walking nowhere').toBe('lake')
  await page.mouse.click(tx + 120, ty + 60)
  await expect.poll(async () => (await view()).route, { timeout: 5_000, message: 'a click on the same spot of the trail sets him walking' }).toBe('walk')
  // A destination on a page of its own, at the opening's size.
  await page.goto(`${origin}/?arrive=0&x=2`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.locator('#fork-x').click()
  await expect.poll(() => page.evaluate(() => window.__api.hitAt('dest:')), { timeout: 15_000 }).not.toBeNull()
  const at = (await page.evaluate(() => window.__api.hitAt('dest:'))) as [number, number]
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, at), 'the destination is not under a panel').toBe('c')
  const dest = (await page.evaluate(([x, y]) => (window.__api as unknown as { pickAt: (x: number, y: number) => string }).pickAt(x, y), at)).slice(5)
  await page.mouse.click(at[0], at[1])
  await page.waitForTimeout(300)
  expect((await view()).route, 'one click only raises it').toBe('lake')
  await expect.poll(() => page.evaluate(() => Math.max(...(window as unknown as { __lit: () => { lifted: number[] } }).__lit().lifted)), { timeout: 10_000 }).toBeGreaterThan(0.5)
  await page.mouse.click(at[0], at[1])
  await expect.poll(async () => { const v = await view(); return [v.route, v.running] }, { timeout: 10_000 }).toEqual([dest, true])
  expect(problems).toEqual([])
})

// web/ENGINE.md: every plant sways, only rocks, snags, logs, driftwood, sea stacks and ferns stand still,
// every solid thing is known to collide.js, and every animal has two drawings and asks collide.js.
test('the map keeps the engine rules', async ({ page }) => {
  const problems = await open(page, '/')
  expect(await page.evaluate(() => window.__rules?.() ?? ['the map did not report its rules'])).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, K5: the checker above trips on each of its rules. It is handed a clean map in miniature, then that map
// with one thing that breaks one rule, and names that rule once each time. Only the young rule had been seen to
// trip, so every rules test would have passed whatever the map did had a rule stopped checking.
test('the engine-rules checker names each rule a thing breaks, and nothing on a clean map', async ({ page }) => {
  type Thing = Record<string, unknown>
  type Rules = { checkRules: (things: Thing[], items: Thing[], col: { solid: (x: number, y: number) => boolean; canBe: (kind: string, x: number, y: number, r: number) => boolean }) => string[] }
  const problems = await open(page, '/')
  const got = await page.evaluate(async (path) => {
    const { checkRules } = (await import(path)) as Rules
    // The ground west of x = 100 is open and known to collide.js; east of it is water, and nothing solid is known there.
    const col = { solid: (x: number) => x < 100, canBe: (_: string, x: number) => x < 100 }
    const two = () => ({ walk: [{ d: [1], w: 1 }, { d: [2], w: 1 }] })
    const mum = { critter: 'goat', col: 'land', f: two(), x: 50, y: 50, away: true }
    const things: Thing[] = [{ x: 10, y: 10, tree: { parts: [{ sway: 0 }, { sway: 1 }] } }, { x: 20, y: 10, bm: { what: 'rock', solid: true } }, { x: 30, y: 10, bm: { what: 'fern' }, fern: true }]
    const items: Thing[] = [mum, { critter: 'goat', col: 'land', f: two(), x: 60, y: 50, mum }, { critter: 'whale', col: 'whale', f: two(), x: 500, y: 50 }]
    const broken: [string, Thing[], Thing[]][] = [
      ['a plant that does not sway', [{ x: 10, y: 20, tree: { parts: [{ sway: 0 }] } }], []],
      ['a still drawing that is not', [{ x: 10, y: 20, bm: { what: 'bush' } }], []],
      ['a fern that does not sway', [{ x: 10, y: 20, bm: { what: 'fern' } }], []],
      ['a solid thing that collide.js does not know', [{ x: 300, y: 20, bm: { what: 'log', solid: true } }], []],
      ['a elk that does not say which mover it is', [], [{ critter: 'elk', col: 'walker', f: two(), x: 40, y: 40 }]],
      ['a elk with fewer than two drawings', [], [{ critter: 'elk', col: 'land', f: { walk: [{ d: [1], w: 1 }] }, x: 40, y: 40 }]],
      ['a elk standing where no land animal may', [], [{ critter: 'elk', col: 'land', f: two(), x: 300, y: 40 }]],
      ['a young goat left far from its mother', [], [{ critter: 'goat', col: 'land', f: two(), x: 50, y: 50 + 80, mum }]],
    ]
    return { clean: checkRules(things, items, col), each: broken.map(([rule, t, i]) => [rule, checkRules([...things, ...t], [...items, ...i], col)] as [string, string[]]) }
  }, `${new URL('/rules.js', page.url()).href}`)
  expect(got.clean).toEqual([])
  for (const [rule, said] of got.each) {
    expect(said, rule).toHaveLength(1)
    expect((said[0] ?? '').slice(0, rule.length + 4), rule).toBe(`1 x ${rule}`)
  }
  expect(problems).toEqual([])
})

// Round 10, A7: the same for the rules that read the land. They are handed the real land and one plant or one sign at
// a time, set down where it may not be.
test('the engine-rules checker names a plant and a sign on ground they may not stand on', async ({ page }) => {
  type Land = { g: Uint8Array; depth: Float32Array; hg: Float32Array; matAt: (x: number, v: number) => string; slope: (x: number, v: number) => number }
  type Mod = { LAND: Land; NW: number; NH: number; VD: number; SY: number; RAMP_OF: string[]; R: Record<string, number[]>; buildTerrain: () => Promise<{ spots: { signs: [number, number, string][] } }>; checkRules: (things: unknown[], items: unknown[], col: unknown, land?: Land, signs?: [number, number, string][]) => string[] }
  const problems = await open(page, '/')
  const got = await page.evaluate(async (paths) => {
    const [{ checkRules }, { LAND, NW, VD, buildTerrain }, { RAMP_OF }] = (await Promise.all(paths.map((p) => import(p)))) as [Mod, Mod, Mod]
    const plantOn = (ok: (ramp: string | undefined, x: number, v: number) => boolean) => {
      for (let i = NW; i < LAND.g.length; i++) {
        const x = i % NW, v = LAND.depth[i] ?? 1e9
        if (x && x < NW - 1 && v < VD && [i - 1, i, i + 1].every((j) => ok(RAMP_OF[LAND.g[j] ?? 0], x, v))) return [{ x, y: (i - x) / NW, v, tree: { parts: [{ sway: 1 }] } }]
      }
      return []
    }
    const ask = (things: unknown[], signs: [number, number, string][] = []) => checkRules(things, [], null, LAND, signs)
    const signs = (await buildTerrain()).spots.signs, yak = signs.find((s) => s[2] === 'yak-shave') ?? [0, 0, '']
    return {
      signs: ask([], signs),
      meadow: ask(plantOn((r, x, v) => r === 'grass' && LAND.slope(x, v) < 0.3)),
      snow: ask(plantOn((r) => r === 'snow')),
      wall: ask(plantOn((r, x, v) => r === 'rock' && LAND.matAt(x, v) === 'land' && LAND.slope(x, v) > 2)),
      wrong: ask([], [[yak[0], yak[1], 'hotfix']]),
      unknown: ask([], [[yak[0], yak[1], 'nowhere']]),
    }
  }, ['/rules.js', '/land.js', '/core.js'].map((p) => new URL(p, page.url()).href))
  expect(got.signs, 'every sign stands on the ground it names').toEqual([])
  expect(got.meadow).toEqual([])
  expect(got.snow).toEqual([expect.stringMatching(/^1 x a plant on snow or ice/)])
  expect(got.wall).toEqual([expect.stringMatching(/^1 x a plant on sheer rock/)])
  expect(got.wrong).toEqual([expect.stringMatching(/^1 x a sign \(hotfix\) on ground its name does not match/)])
  expect(got.unknown).toEqual([expect.stringMatching(/^1 x a sign \(nowhere\) with no row/)])
  expect(problems).toEqual([])
})

// Round 10, A8: a level meadow is clean, a wall 12 high and 40 rows long up the middle of it is named row by row, the
// same rise spread over 24 pixels is a slope, and the wall beside a stream is the stream's own notch.
test('the engine-rules checker finds a wall in the meadow and lets a slope be', async ({ page }) => {
  type Land = Record<'g' | 'mg' | 'water' | 'depth' | 'hg', Uint8Array | Float32Array>
  type Mod = { LAND: Land; NW: number; NH: number; VD: number; SY: number; R: { grass: number[] }; checkRules: (things: unknown[], items: unknown[], col: unknown, land: Land) => string[] }
  const problems = await open(page, '/')
  const got = await page.evaluate(async (paths) => {
    const [{ checkRules }, { LAND, NW, NH, VD, SY }, { R }] = (await Promise.all(paths.map((p) => import(p)))) as [Mod, Mod, Mod]
    const meadow = (rise: (u: number) => number, stream = -1) => {
      const g = new Uint8Array(NW * NH).fill(R.grass[2] ?? 0), mg = new Uint8Array(NW * VD), water = new Uint8Array(NW * VD), hg = new Float32Array(NW * VD), depth = new Float32Array(NW * NH).fill(1e9)
      for (let v = 60; v < VD; v++) for (let u = 0; u < NW; u++) {
        const h = 10 + (v >= 300 && v < 340 ? rise(u) : 0), y = Math.round(SY - v - h)
        hg[v * NW + u] = h
        if (u === stream) water[v * NW + u] = 2
        if ((depth[y * NW + u] ?? 0) > v) depth[y * NW + u] = v
      }
      return checkRules([], [], null, { ...LAND, g, mg, water, hg, depth })
    }
    const wall = (u: number) => (u < 900 ? 0 : 12)
    return { level: meadow(() => 0), wall: meadow((u) => (u < 1000 ? wall(u) : 0) * Math.min(1, Math.max(0, (1000 - u) / 60))), slope: meadow((u) => Math.min(12, Math.max(0, (u - 900) / 2)) * Math.min(1, Math.max(0, (1000 - u) / 60))), notch: meadow((u) => wall(u) * Math.min(1, Math.max(0, (1000 - u) / 60)), 890) }
  }, ['/rules.js', '/land.js', '/core.js'].map((p) => new URL(p, page.url()).href))
  expect(got.level).toEqual([])
  expect(got.wall).toEqual([expect.stringMatching(/^\d+ x a drop in the meadow with no slope \(the first at 89\d, /)])
  expect(got.slope).toEqual([])
  expect(got.notch).toEqual([])
  expect(problems).toEqual([])
})

test('every home a map animal can take keeps the engine rules', async ({ page }) => {
  // homes=0 puts every animal on its first home; the debug panel's spawn list then names every home there is.
  type Homes = { __api: { spawnList: () => { kind: string; homes: string[] }[]; spawn: (kind: string, i: number) => boolean } }
  const problems = await open(page, '/?homes=0')
  const kinds = await page.evaluate(() => (window as unknown as Homes).__api.spawnList().map((k): [string, number] => [k.kind, k.homes.length]))
  expect(kinds.length).toBeGreaterThanOrEqual(9)
  for (const [kind, n] of kinds) {
    expect(n, `the homes of ${kind}`).toBeGreaterThanOrEqual(3)
    for (let i = 0; i < n; i++) {
      expect(await page.evaluate(([k, j]) => (window as unknown as Homes).__api.spawn(k as string, j as number), [kind, i]), `${kind} to home ${i}`).toBe(true)
      await page.waitForTimeout(100)
      expect(await page.evaluate(() => window.__rules?.()), `${kind} at home ${i}`).toEqual([])
    }
  }
  expect(problems).toEqual([])
})

// TJ's notes of 25 November: "everywhere it lives" makes a group on every home that has none.
test('"everywhere it lives" puts a group of animals on every home, and a second press adds none', async ({ page }) => {
  type Animal = { critter: string; home?: number }
  type Homes = { __api: { spawnList: () => { kind: string; homes: string[] }[]; spawn: (kind: string, i: number | 'all') => boolean }; __crit: { items: Animal[] } }
  const problems = await open(page, '/?homes=0')
  const kinds = await page.evaluate(() => (window as unknown as Homes).__api.spawnList().map((k): [string, number] => [k.kind, k.homes.length]))
  const count = (kind: string) => page.evaluate((k): [number, number] => { const all = (window as unknown as Homes).__crit.items.filter((a) => a.critter === k); return [all.length, new Set(all.filter((a) => a.home != null).map((a) => a.home)).size] }, kind)
  // The birds are not walkers with groups: the eagle, the osprey and the bluebird move to a home, and the shorebirds of
  // the low-tide flats are drawn with the sea (animals.spec.ts checks their spawn).
  for (const [kind, n] of kinds.filter(([k]) => !['eagle', 'osprey', 'bluebird', 'shore'].includes(k))) {
    const [before] = await count(kind)
    expect(await page.evaluate((k) => (window as unknown as Homes).__api.spawn(k, 'all'), kind), `${kind} everywhere`).toBe(true)
    const [after, homes] = await count(kind)
    expect(homes, `the homes of ${kind} that have a group`).toBe(n)
    expect(after, `more ${kind} than before`).toBeGreaterThan(before)
    expect(await page.evaluate((k) => (window as unknown as Homes).__api.spawn(k, 'all'), kind), `${kind} everywhere, again`).toBe(true)
    expect((await count(kind))[0], `${kind} after a second press`).toBe(after)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.__rules?.()), `${kind} on every home`).toEqual([])
  }
  expect(problems).toEqual([])
})

// Round 8, D2: every animal of the map has five things to do, and a click steps through them in order.
test('every map animal has five things to do and keeps the engine rules through them', async ({ page }) => {
  type Animal = { critter: string; walker?: boolean; does?: string[]; x: number; y: number }
  type Crit = { __crit: { items: Animal[]; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number } }
  for (const homes of [0, 5]) {
    const problems = await open(page, `/?homes=${homes}`)
    const lists = await page.evaluate(() => (window as unknown as Crit).__crit.items.filter((a) => a.walker).map((a): [string, number] => [a.critter, (a.does ?? []).length]))
    expect(lists.length, `walkers at homes=${homes}`).toBeGreaterThanOrEqual(10)
    for (const [kind, n] of lists) expect(n, `the things a ${kind} does`).toBeGreaterThanOrEqual(5)
    const broken = new Set<string>()
    for (let round = 0; round < 8; round++) {
      await page.evaluate(() => {
        const w = window as unknown as Crit, t = w.__api.now()
        w.__crit.items.forEach((a, i) => w.__crit.click(`animal:${i}`, a.x, a.y - 4, t))
        for (const id of ['whale', 'orca:0', 'orca:1', 'air:osprey', 'air:eagle']) w.__crit.click(id, 0, 0, t)
      })
      for (let k = 0; k < 2; k++) {
        await page.waitForTimeout(300)
        for (const rule of await page.evaluate(() => window.__rules?.() ?? ['the map did not report its rules'])) broken.add(rule)
      }
    }
    expect([...broken], `homes=${homes}`).toEqual([])
    expect(problems).toEqual([])
  }
})

// Round 10, A2: seed=<n> in the address fixes the dice a visit throws once (which homes the animals take, whether the
// bears are out at the forest's edge, which shores have their birds), so that frames.sh can film the same visit twice
// and compare the pixels. An animal away at its place for the hour is counted at the home it left.
test('a seed in the address gives the same visit twice, and other seeds other visits', async ({ page }) => {
  type Crit = { __crit: { items: { critter: string; hx: number; hy: number; away?: { home: [number, number] } | null }[] } }
  const visit = async (seed: number) => {
    const problems = await open(page, `/?seed=${seed}&arrive=0`)
    const homes = await page.evaluate(() => (window as unknown as Crit).__crit.items.map((a) => { const [x, y] = a.away ? a.away.home : [a.hx, a.hy]; return `${a.critter} ${Math.round(x)},${Math.round(y)}` }))
    expect(problems).toEqual([])
    return homes
  }
  const first = await visit(7)
  expect(first.length).toBeGreaterThan(10)
  expect(await visit(7)).toEqual(first)
  const others = [await visit(8), await visit(9), await visit(10)]
  expect(others.filter((o) => o.join() !== first.join()).length).toBeGreaterThan(0)
})

// Round 8, K5: web/ENGINE.md's order: a click steps a walker to the next of its five things, and after the last
// comes the first again. An elk cow, whose five can be done anywhere in her meadow, is clicked six times with the
// game's clock stopped (speed=0), so nothing she takes up by herself comes between, and what she is doing after
// each click is read off her: grazing, looking up (as she does to bark), lying down, or walking off at a trot.
test('a click steps a walker through its five things in order, and round to the first again', async ({ page }) => {
  type Animal = { critter: string; walker?: boolean; does?: string[]; mum?: unknown; turn?: number; st: string; act?: string; x: number; y: number }
  type Crit = { __crit: { items: Animal[]; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number } }
  const problems = await open(page, '/?homes=0&speed=0&arrive=0')
  const i = await page.evaluate(() => (window as unknown as Crit).__crit.items.findIndex((a) => a.critter === 'elk' && !!a.does?.includes('bark')))
  expect(i, 'an elk cow on the map').toBeGreaterThanOrEqual(0)
  const does = await page.evaluate((n) => (window as unknown as Crit).__crit.items[n]?.does ?? [], i)
  expect(does).toEqual(['graze', 'look', 'bed', 'bark', 'trot'])
  const shows: Record<string, string> = { graze: 'graze', look: 'look', bark: 'look', bed: 'act:bed', trot: 'walk' }
  const seen: [string, string][] = []
  for (let k = 0; k < 6; k++) {
    seen.push(await page.evaluate((n) => {
      const w = window as unknown as Crit, a = w.__crit.items[n] as Animal
      w.__crit.click(`animal:${n}`, a.x, a.y - 4, w.__api.now())
      return [a.does?.[a.turn ?? -1] ?? '', a.st === 'act' ? `act:${a.act}` : a.st]
    }, i))
    await page.waitForTimeout(200)
  }
  const first = does.indexOf(seen[0]?.[0] ?? '')
  expect(first).toBeGreaterThanOrEqual(0)
  expect(seen).toEqual(Array.from({ length: 6 }, (_, k) => { const name = does[(first + k) % 5] as string; return [name, shows[name]] }))
  // Her trot is never passed over where she has room. The dice that pick where she trots to missed every one of their
  // tries about one click in fifty at this spot, and the click went on to her grazing: a hundred more rounds of clicks,
  // each of which must come to the trot in its turn.
  const passed = await page.evaluate((n) => {
    const w = window as unknown as Crit, a = w.__crit.items[n] as Animal
    let over = 0
    for (let k = 0; k < 500; k++) {
      const due = a.does?.[((a.turn ?? -1) + 1) % 5]
      w.__crit.click(`animal:${n}`, a.x, a.y - 4, w.__api.now())
      if (due === 'trot' && a.does?.[a.turn ?? -1] !== 'trot') over++
    }
    return over
  }, i)
  expect(passed, 'trots passed over in a hundred rounds').toBe(0)
  expect(problems).toEqual([])
})

test('the homes the dice draw keep the engine rules and leave an animal to click', async ({ page }) => {
  for (const seed of [1, 2, 3, 4]) {
    const problems = await open(page, `/?homes=${seed}`)
    expect(await page.evaluate(() => window.__rules?.() ?? ['the map did not report its rules']), `homes=${seed}`).toEqual([])
    await page.locator('#fork-x').click()
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('animal:')), { timeout: 15_000 }).not.toBeNull()
    expect(problems).toEqual([])
  }
})

// Round 8, H7: the beach's driftwood lies in jams at the creek mouths and against the headlands, and the
// sand between them is clean.
test('the driftwood lies in heaps at the creek mouths and headlands, with clean sand between', async ({ page }) => {
  type Jams = { __jams: { spots: [number, number, string, number][]; logs: [number, number][] } }
  const problems = await open(page, '/')
  const { spots, logs } = await page.evaluate(() => (window as unknown as Jams).__jams)
  expect(spots.filter((s) => s[2] === 'mouth').length).toBeGreaterThanOrEqual(2)
  expect(spots.filter((s) => s[2] === 'head').length).toBeGreaterThanOrEqual(1)
  // Ten logs in all (B4), every one of them showing, and two or more in each jam.
  expect(logs.length).toBe(10)
  expect(spots.reduce((n, s) => n + s[3], 0)).toBe(10)
  expect(spots.every((s) => s[3] >= 2)).toBe(true)
  // Every log lies at a jam and beside another log; none lies alone on the open sand.
  for (const [x, y] of logs) {
    expect(Math.min(...spots.map(([a, b]) => Math.hypot(a - x, b - y))), `the log at ${x}, ${y} from its jam`).toBeLessThan(50)
    expect(logs.filter(([a, b]) => Math.hypot(a - x, b - y) < 26).length, `logs round the one at ${x}, ${y}`).toBeGreaterThanOrEqual(2)
  }
  expect(problems).toEqual([])
})

// Round 8, H8: monkeyflower and marsh marigold along the meadow's streams and devil's club along the
// forest's, planted by the rule that plants skunk cabbage: on the bank, two to seven from running water.
test('monkeyflower, marsh marigold and devil\'s club stand on the stream banks', async ({ page }) => {
  type Plants = { __plants: () => [string, number, number, number][] }
  const problems = await open(page, '/')
  const plants = await page.evaluate(() => (window as unknown as Plants).__plants())
  const of = (kind: string) => plants.filter((p) => p[0] === kind)
  expect(of('monkeyflower').length).toBeGreaterThanOrEqual(40)
  expect(of('marigold').length).toBeGreaterThanOrEqual(40)
  expect(of('club').length).toBeGreaterThanOrEqual(20)
  // The skunk cabbage is where it was (C3 and C8).
  expect(of('cabbage').length).toBe(56)
  // Every new plant is on a bank, and no two stand on the same spot.
  for (const [kind, x, y, near] of plants.filter((p) => p[0] !== 'cabbage')) {
    expect(near, `${kind} at ${x}, ${y} from the water`).toBeGreaterThanOrEqual(2)
    expect(near, `${kind} at ${x}, ${y} from the water`).toBeLessThanOrEqual(7)
    expect(plants.filter(([, a, b]) => Math.abs(a - x) < 2 && Math.abs(b - y) < 2).length, `plants at ${x}, ${y}`).toBe(1)
  }
  // Devil's club keeps to the forest in the west, and the two meadow plants to the open ground east of it.
  expect(Math.max(...of('club').map((p) => p[1]))).toBeLessThan(900)
  expect(problems).toEqual([])
})

// After round 8, N1 (the fault hunt): an animal the hour sends off heads only for a point of its way it can walk
// straight to. The way starts at the middle of the cell its home is in, and the next point was taken without a look:
// an elk that stood behind a rock, or at the end of a neck of meadow a pixel wide, walked into what stood between,
// was stopped at once, and stood on that spot for a game hour. Here an elk is put on each of two such spots on the
// map, with the points of the way it was given there, at midday, when the hour sends no herd anywhere: it gets off
// the spot and walks its way to the end.
test('an elk sent along its way from behind a rock or a bank works round onto it', async ({ page }) => {
  test.setTimeout(90_000)
  type Elk = { critter: string; walker?: boolean; mum?: unknown; fx: number; fy: number; x: number; y: number; tx: number; ty: number; hx: number; hy: number; st: string; until: number; homing?: boolean; path?: number[][] | null; tries?: number; wait?: number; away?: unknown }
  type Crit = { __crit: { items: Elk[]; collide: { canBe: (kind: string, x: number, y: number, t: number) => boolean } } }
  const problems = await open(page, '/?homes=0&speed=8&arrive=0&time=100')
  const spots: [number, number, number[][]][] = [
    [680.1, 750.4, [[684, 756], [692, 764], [700, 772]]],
    [560.2, 723.2, [[580, 724], [572, 732], [564, 732], [556, 724], [548, 716], [540, 708], [532, 700], [524, 692], [524, 684], [516, 676], [508, 676], [500, 676]]],
  ]
  for (const [x, y, path] of spots) {
    const [n, blocked] = await page.evaluate(([x, y, path]) => {
      const C = (window as unknown as Crit).__crit, n = C.items.findIndex((a) => a.critter === 'elk' && !!a.walker && !a.mum), a = C.items[n] as Elk
      const [px, py] = path[0] as number[], land = (u: number, v: number) => C.collide.canBe('land', Math.round(u), Math.round(v), 0)
      // What stands between: the straight line to the way's first point crosses ground it may not stand on.
      const blocked = land(x, y) && Array.from({ length: 40 }, (_, k) => land(x + ((px as number) - x) * (k + 1) / 40, y + ((py as number) - y) * (k + 1) / 40)).some((ok) => !ok)
      const [hx, hy] = path[path.length - 1] as number[]
      Object.assign(a, { fx: x, fy: y, tx: x, ty: y, x: Math.round(x), y: Math.round(y), hx, hy, st: 'look', until: 0, away: null, homing: true, path: path.map((p) => [...p]), tries: 0, wait: 0 })
      return [n, blocked]
    }, [x, y, path] as [number, number, number[][]])
    expect(n, 'an elk on the map').toBeGreaterThanOrEqual(0)
    expect(blocked, `a rock or a bank between ${x}, ${y} and the way`).toBe(true)
    const [ex, ey] = path[path.length - 1] as [number, number]
    await expect.poll(() => page.evaluate(([n, ex, ey]) => { const a = (window as unknown as Crit).__crit.items[n] as Elk; return Math.round(Math.hypot(a.fx - ex, a.fy - ey)) }, [n, ex, ey] as [number, number, number]), { message: `the elk put at ${x}, ${y} at the end of its way`, timeout: 40_000 }).toBeLessThan(30)
  }
  expect(problems).toEqual([])
})

// Round 9, A2: the page says when the view has come to rest, and the tests wait for that. Sent far past the map's
// foot, the view eases back: it is not at rest while it moves, and once it says it is, it stays where it is.
test('the page says when the view has come to rest', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await atRest(page)
  const at = () => page.evaluate(() => (window.__info as unknown as { o: { x: number; y: number } }).o)
  const before = await at()
  await page.evaluate(() => (window.__api as unknown as { look: (x: number, y: number) => void }).look(0, 1e5))
  expect(await page.evaluate(() => (window as unknown as { __atRest: () => Promise<boolean> }).__atRest())).toBe(false)
  await expect.poll(async () => (await at()).y, { timeout: 5_000 }).not.toBe(before.y)
  await atRest(page)
  const rest = await at()
  await page.waitForTimeout(700)
  expect(await at()).toEqual(rest)
  expect(await page.evaluate(() => (window as unknown as { __atRest: () => Promise<boolean> }).__atRest())).toBe(true)
  expect(problems).toEqual([])
})

// Round 9, G1: where each of Mount Monolith's glaciers meets its moraine lake, the ice stands as a wall of
// blue ice. Across the middle half of each lake, most columns have the ice cliff's blue just over the water.
test('the glaciers end in a wall of blue ice at both moraine lakes', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const walls = await page.evaluate(async () => {
    const land = (await import(new URL('./land.js', location.origin).href)) as { NW: number; LAND: { g: Uint8Array; painted: Uint8Array } }
    const core = (await import(new URL('./core.js', location.origin).href)) as { RAMP_OF: Record<number, string> }
    const { g, painted } = land.LAND, NW = land.NW, kind = (x: number, y: number) => core.RAMP_OF[g[y * NW + x]!]
    // The moraine lakes are the tarn water painted into the mountain's picture; the top of each column's water.
    const top = new Map<number, number>()
    for (let i = 0; i < g.length; i++) if (painted[i] && core.RAMP_OF[g[i]!] === 'tarn') { const x = i % NW, y = Math.floor(i / NW); if (!top.has(x) || y < top.get(x)!) top.set(x, y) }
    const xs = [...top.keys()].sort((a, b) => a - b), lakes: number[][] = []
    for (const x of xs) { const l = lakes[lakes.length - 1]; if (l && x - l[l.length - 1]! < 12) l.push(x); else lakes.push([x]) }
    return lakes.filter((l) => l.length > 15).map((l) => {
      const mid = l.slice(Math.floor(l.length / 4), Math.ceil(l.length * 3 / 4))
      return mid.filter((x) => kind(x, top.get(x)! - 1) === 'serac').length / mid.length
    })
  })
  expect(walls.length, 'two moraine lakes').toBe(2)
  for (const w of walls) expect(w, 'share of the middle columns with blue ice over the water').toBeGreaterThan(0.5)
  expect(problems).toEqual([])
})

// Round 10, H5: a crest behind the Spires stood in the notch between the second and third summits and read as a seventh
// top. From the second summit to the third, whatever meets the sky is the wall itself.
test('only the Spires\' own wall meets the sky between the second summit and the third', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const got = await page.evaluate(async () => {
    const land = (await import(new URL('./land.js', location.origin).href)) as { NW: number; VD: number; LAND: { depth: Float32Array; mat: Uint8Array; MATS: string[] }; buildTerrain: () => Promise<{ spots: { spireTops: [number, number][] } }> }
    const { NW, VD, LAND } = land, tops = (await land.buildTerrain()).spots.spireTops, others: string[] = []
    for (let x = tops[1]![0]; x <= tops[2]![0]; x++) {
      let y = 0; while (LAND.depth[y * NW + x]! >= VD) y++
      const kind = LAND.MATS[LAND.mat[y * NW + x]!]!; if (kind !== 'wall') others.push(`${kind} at ${x},${y}`)
    }
    return { summits: tops.length, others }
  })
  expect(got.summits).toBe(6)
  expect(got.others).toEqual([])
  expect(problems).toEqual([])
})

// Round 9, G9: on a slow machine the game drops its costliest layers by itself, and brings them back when there
// is room. Here the processor is slowed twenty times with the map zoomed all the way out: the switch goes on.
// Zoomed back in at full speed it goes off again. Before any of that, at full speed, it stays off.
test('on a slow machine the map drops its costliest layers, and brings them back when there is room', async ({ page }) => {
  type Lite = { __api: { zoom: (d: number) => boolean }, __info: { lite: boolean } }
  const lite = () => page.evaluate(() => (window as unknown as Lite).__info.lite)
  const zoom = (d: number) => page.evaluate((k) => { for (let i = 0; i < 6; i++) (window as unknown as Lite).__api.zoom(k) }, d)
  const cdp = await page.context().newCDPSession(page)
  const problems = await open(page, '/?arrive=0')
  await page.waitForTimeout(3000)
  expect(await lite(), 'off at full speed').toBe(false)
  await zoom(-1)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 })
  await expect.poll(lite, { timeout: 30_000, message: 'on, slowed twenty times' }).toBe(true)
  await zoom(1)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await expect.poll(lite, { timeout: 30_000, message: 'off again at full speed' }).toBe(false)
  expect(problems).toEqual([])
})
