// Phones (round 8, K1): the Debug button in the top bar, the scenes painted to the bottom of a
// tall window, and every card, sheet and menu fitting with what can be tapped big enough.
import { type Page, expect, test } from '@playwright/test'
import { type Point, origin, fresh, jump, open, info, axe, found, atRest, unfonted, fingers, between } from './support.ts'

// On a phone the Debug button stays in the top bar and opens its panel (round 8, note 23). The bar's planks
// all fit across the screen at the widths phones come in.
for (const width of [390, 360, 320]) {
  test(`a phone ${width} wide keeps the Debug button, and it opens the panel`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    const problems = await open(page, '/')
    for (const id of ['b-map', 'b-track', 'b-dusk', 'b-debug', 'b-page']) {
      const box = await page.locator(`#${id}`).boundingBox()
      expect(box, id).not.toBeNull()
      expect(box!.x, id).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width, id).toBeLessThanOrEqual(width)
    }
    await expect(page.locator('#b-help')).toBeHidden()
    await page.locator('#b-debug').click()
    await expect(page.locator('#debug')).toBeVisible()
    expect(problems).toEqual([])
  })
}

// How many rows at the foot of the view, counted up from the bottom, are all the colour of the bottom row. The canvas
// stays as large as the largest view so far, and a frame draws its top-left corner (core.js), so only the view is
// read, through a copy made for reading (Chromium warns when the game's own canvas is read many times).
type Phone = { __api: { scene: () => string; view: () => [number, number]; jumpTo: (n: string) => Promise<boolean>; setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> | void; spires: () => string[] } }
const flatRows = (page: Page) => page.evaluate(() => {
  const [w, h] = (window as unknown as Phone).__api.view(), copy = document.createElement('canvas')
  copy.width = w; copy.height = h
  const g = copy.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
  g.drawImage(document.querySelector('#c') as HTMLCanvasElement, 0, 0, w, h, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data, last = (h - 1) * w * 4
  const same = (a: number, b: number) => d[a] === d[b] && d[a + 1] === d[b + 1] && d[a + 2] === d[b + 2]
  let n = 0
  for (let y = h - 1; y >= 0; y--, n++) {
    const o = y * w * 4
    let flat = same(o, last)
    for (let x = 3; x < w && flat; x += 3) flat = same(o, o + x * 4)
    if (!flat) break
  }
  return n
})
const sceneOf = (page: Page) => page.evaluate(() => (window as unknown as Phone).__api.scene())
// Puts him half way up a Spires summit's own climb and reads the foot of the view there.
const climbRows = async (page: Page, id: string) => {
  await page.evaluate(async (r) => { const a = (window as unknown as Phone).__api; await a.setRoute(r); await a.scrub(0.5) }, 'spire:' + id)
  await expect.poll(async () => [await sceneOf(page), (await info(page))?.route], { timeout: 15_000 }).toEqual(['climb', 'spire:' + id])
  await atRest(page)
  return flatRows(page)
}

// Round 10, I3 and I8: the forest is eight trails on five pictures, and each is held to it.
test('on a phone every trail of the forest is painted to the bottom of the window', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const trail of ['in', 'creek', 'happy', 'rim', 'falls', 'branches', 'logs', 'loop']) {
    const problems = await open(page, `/?route=lake&trail=${trail}&q=0.5`)
    await expect.poll(async () => (await info(page))?.trail, { timeout: 15_000 }).toBe(trail)
    await atRest(page)
    expect(await flatRows(page), trail).toBeLessThan(12)
    expect(problems).toEqual([])
  }
})

test('on a phone every side scene and every kind of climb is painted to the bottom of the window', async ({ page }) => {
  test.setTimeout(120_000)
  // Round 8, I1: each of the forest, the lakeside and the West Ridge stopped painting its ground above the bottom of
  // a tall, narrow window, which showed as a band of one flat colour under the scene.
  // Round 8, K5: the larches, the walk to camp, base camp and the climbs, one of each kind, are held to it too (the
  // knife-edge in the test below).
  await page.setViewportSize({ width: 390, height: 844 })
  // The forest's trails have the test above this one.
  const places: [string, string][] = [['/?route=lake&p=0.72', 'lakeside'], ['/?route=stack&p=0.25', 'wall']]
  for (const [address, name] of places) {
    const problems = await open(page, address)
    await expect.poll(() => sceneOf(page), { timeout: 15_000 }).toBe(name)
    await atRest(page)
    expect(await flatRows(page), name).toBeLessThan(12)
    expect(problems).toEqual([])
  }
  // The rest on one page, each reached as the debug panel reaches it.
  const problems = await open(page, '/?arrive=0')
  for (const name of ['larches', 'approach', 'camp']) {
    await page.evaluate((n) => (window as unknown as Phone).__api.jumpTo(n), name)
    await expect.poll(() => sceneOf(page), { timeout: 15_000 }).toBe(name)
    await atRest(page)
    expect(await flatRows(page), name).toBeLessThan(12)
  }
  const ids = await page.evaluate(() => (window as unknown as Phone).__api.spires())
  expect(ids).toContain('trailhead')
  for (const id of ids.filter((s) => s !== 'trailhead')) expect(await climbRows(page, id), `the climb of ${id}`).toBeLessThan(12)
  expect(problems).toEqual([])
})

// Round 8, K5: half way up the knife-edge (the climb of the trailhead summit) a phone held upright showed about 93 rows
// of one flat pale blue under the fin of rock, where the haze under its far ridges stopped changing colour. Since TJ's
// pick after round 8, the air below the ridges grades on down in the sky's own steps with a band of haze across it
// (`hazeAt()` in climb.js), so the window ends in no band of one colour. It is held at the phone it was found on and
// at two taller ones, where the picture sits lower and shows more of the air.
test('on a phone the knife-edge is painted to the bottom of the window', async ({ page }) => {
  test.setTimeout(150_000)
  // Round 10, H12: under it there is haze on most visits and a bank of cloud on some, by the visit's dice. Both are
  // held to it: seed=7 is a visit with the haze and seed=3 one with the bank.
  for (const seed of [7, 3]) {
    await page.setViewportSize({ width: 390, height: 844 })
    const problems = await open(page, `/?arrive=0&seed=${seed}`)
    for (const [width, height] of [[390, 844], [430, 932], [360, 900]] as [number, number][]) {
      await page.setViewportSize({ width, height })
      expect(await climbRows(page, 'trailhead'), `${width} by ${height}, seed ${seed}`).toBeLessThan(12)
    }
    expect(problems).toEqual([])
  }
})

// What does not fit a window, among everything inside the given parts of the page that shows: something
// that runs off a side or off the bottom, text cut off by its box, a thing to tap smaller than 24 by 24
// (WCAG 2.2's minimum; a link in a line of text is exempt, as there), and the page scrolling sideways.
const misfits = (page: Page, parts: string[]) => page.evaluate((sels) => {
  const out: string[] = [], W = innerWidth, H = innerHeight
  const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''} "${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`
  const shows = (e: Element) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') }
  // A box that scrolls may hold more than it shows: what is inside one is judged against that box, not the window.
  const scroller = (e: Element) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY) || /auto|scroll/.test(s.overflowX)) return p } return null }
  if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth} wide)`)
  for (const sel of sels) for (const root of document.querySelectorAll(sel)) {
    if (!shows(root)) continue
    const rr = root.getBoundingClientRect()
    if (rr.top < -1 || rr.bottom > H + 1) out.push(`${sel} runs off the ${rr.top < -1 ? 'top' : 'bottom'} (${Math.round(rr.top)} to ${Math.round(rr.bottom)} of ${H})`)
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!shows(e)) continue
      const r = e.getBoundingClientRect(), s = getComputedStyle(e), box = scroller(e)
      if (!box && (r.left < -1 || r.right > W + 1)) out.push(`off the side (${Math.round(r.left)} to ${Math.round(r.right)}): ${name(e)}`)
      if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(s.overflowX)) out.push(`cut off sideways (${e.scrollWidth} in ${e.clientWidth}): ${name(e)}`)
      if (e.clientHeight > 0 && e.scrollHeight > e.clientHeight + 1 && /hidden|clip/.test(s.overflowY)) out.push(`cut off below (${e.scrollHeight} in ${e.clientHeight}): ${name(e)}`)
      const inLine = e.matches('a') && getComputedStyle(e).display === 'inline' && !!e.parentElement && [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')
      // What answers a tap can be wider than what shows: a ::before laid out past the element's own box counts.
      const b = getComputedStyle(e, '::before'), past = (v: string) => (b.content !== 'none' && b.position === 'absolute' ? Math.max(0, -parseFloat(v) || 0) : 0)
      const tw = r.width + past(b.left) + past(b.right), th = r.height + past(b.top) + past(b.bottom)
      if (e.matches('button, a[href], select, input, summary, [role=menuitem], [role=menuitemradio], [role=slider]') && !inLine && (tw < 24 || th < 24)) out.push(`small to tap (${Math.round(tw)} by ${Math.round(th)}): ${name(e)}`)
    }
  }
  return out
}, parts)

// Round 8, I2: every card, sheet and menu, on three phones held upright and two on their sides. Before the pass a
// tall card squeezed its button to a sliver, the debug panel and a toast lay over the top bar, the register's
// notice and pages cut their last lines through, and much of what can be tapped was 10 to 23 pixels tall.
for (const [width, height] of [[320, 568], [360, 740], [390, 844], [844, 390], [568, 320]] as [number, number][]) {
  test(`on a phone ${width} by ${height} every card, sheet and menu fits, and what can be tapped is big enough`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width, height })
    const all: string[] = []
    const note = async (what: string, parts: string[]) => { await page.waitForTimeout(400); for (const m of await misfits(page, [...parts, '#top', '#bar'])) all.push(`${what}: ${m}`) }
    const problems = await open(page, '/')
    const slugs = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.origin).href) as { W: { CARDS: Record<string, { slug: string; title: string }>; PROJECTS: Record<string, { name: string }> } }
      return [...Object.values(W.CARDS).filter((c) => c.slug).map((c) => [c.slug, c.title]), ...Object.entries(W.PROJECTS).map(([id, p]) => ['sideproject-spires/' + id, p.name])] as [string, string][]
    })
    expect(slugs.length).toBeGreaterThan(10)
    await note('the junction', ['#fork'])
    let samples = 0
    for (const [slug, title] of slugs) { await jump(page, slug); await expect(page.locator('#card-title')).toHaveText(title, { timeout: 20_000 }); await expect(page.locator('#card')).toBeVisible(); await note('card ' + slug, ['#card', '#tab'])
      // A project's sample (round 10, D1 and D2) takes the summit card's place, and the card's button gives it back.
      const show = page.locator('#card-links button')
      if (await show.isVisible()) { await show.click(); await expect(page.locator('#card table')).toBeVisible(); samples++; await note('the sample at ' + slug, ['#card', '#tab']); await page.locator('#card-go').click(); await expect(page.locator('#card-title')).toHaveText(title) } }
    expect(samples, 'how many projects show a sample').toBe(2)
    // A sign in the forest (round 10, I2): its two arms and the line under them.
    await page.evaluate(() => (window as unknown as { __api: { toTrail: (name: string, u: number) => Promise<boolean> } }).__api.toTrail('creek', 1)); await expect(page.locator('#arms')).toBeVisible({ timeout: 20_000 }); await note('a forest sign', ['#arms'])
    await jump(page, 'nowhere-at-all'); await expect(page.locator('#toast')).toBeVisible({ timeout: 20_000 }); await note('off route', ['#card', '#tab', '#toast'])
    for (const sheet of ['map', 'keys', 'kiosk']) { await jump(page, sheet); await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 }); await note('sheet ' + sheet, ['#sheet']) }
    await fresh(page, 'register'); await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 20_000 }); await note('the register box', ['#book', '#book-x'])
    await page.locator('#book .spot.open').click(); await expect(page.locator('#book .page.right')).toBeVisible(); await note('the register book', ['#book', '#book-x'])
    // On the smallest phone the hand needs more rows than a page has: the page scrolls, and takes the keyboard.
    if (width === 320) { await expect(page.locator('#book .page.long[tabindex="0"]')).toHaveCount(2); expect(await axe(page).then(found)).toEqual([]) }
    await page.goto(`${origin}/#page`); await expect(page.locator('#plain')).toBeVisible(); await note('the page of text', ['#plain'])
    await page.goto(`${origin}/`); await page.locator('#b-debug').click(); await expect(page.locator('#debug')).toBeVisible(); await note('the debug panel', ['#debug'])
    await page.locator('#debug .plank', { hasText: 'Close' }).first().click(); await page.locator('#b-track').click(); if (await page.locator('#music').isHidden()) await page.locator('#b-track').click()
    await expect(page.locator('#music')).toBeVisible(); await note('the music menu', ['#music'])
    expect(all).toEqual([])
    expect(problems).toEqual([])
  })
}

// Round 9, F2: the route's slider, the register's Close and the links on a card answer a tap anywhere in a 44 by 44
// square (WCAG 2.2's enhanced size), though each is drawn as before: round a link's middle, and for the two at the
// foot of the screen standing on their own foot, since the screen ends below them. What is under each of the square's
// corners and edges is asked of the page itself, so something laid over a target counts against it.
const missed = (page: Page, sel: string, foot = false) => page.locator(sel).evaluateAll((es, foot) => es.flatMap((e) => {
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = foot ? r.bottom - 22 : r.top + r.height / 2
  if (r.width === 0) return []
  const near = [-21, 0, 21].flatMap((dx) => [-21, 0, 21].map((dy) => [dx, dy] as [number, number]))
  return near.flatMap(([dx, dy]) => {
    const h = document.elementFromPoint(x + dx, y + dy)
    return h && (h === e || e.contains(h)) ? [] : [`${(e.textContent ?? '').trim().slice(0, 20) || e.id} at ${dx},${dy} (${h ? `${h.tagName.toLowerCase()}#${h.id}.${String(h.className)}` : 'off the screen'})`]
  })
}), foot)
for (const [width, height] of [[390, 844], [844, 390], [1280, 720]] as [number, number][]) {
  test(`at ${width} by ${height} the route's slider, the register's Close and a card's links are 44 pixel targets`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/')
    const all: string[] = []
    await expect(page.locator('#bar')).toBeVisible()
    // With the junction sign shut: on a phone the sign's lowest rows are its own, so over them the slider answers no
    // higher than its line (round 10, the test after this one).
    await page.locator('#fork-x').click()
    await expect(page.locator('#fork')).toBeHidden()
    all.push(...await missed(page, '#thumb', true))
    const slug = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.origin).href) as { W: { CARDS: Record<string, { slug: string; links: string[] }> } }
      return Object.values(W.CARDS).find((c) => c.slug && c.links.length)?.slug ?? ''
    })
    await page.goto(`${origin}/#${slug}`)
    await expect(page.locator('#card .links a').first()).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(600)
    all.push(...await missed(page, '#card .links a'))
    await fresh(page, 'register')
    await expect(page.locator('#book-x')).toBeVisible({ timeout: 20_000 })
    all.push(...await missed(page, '#book-x', true))
    expect(all).toEqual([])
    expect(problems).toEqual([])
  })
}

// Round 10: on a phone the slider's 44 pixel target stood up over the lowest rows of whatever stands just above the bar,
// a card and its button, the junction sign's last plank, a card's tab. On a phone on its side a tap on the lower half
// of a card's button moved him along the route and pressed nothing. Those rows are theirs now: the slider answers in
// none of them, its target is whole beside them, and under them its line still answers.
const barOver = (page: Page, sel: string) => page.locator(sel).evaluate((e) => {
  const r = e.getBoundingClientRect(), out: string[] = []
  for (let y = Math.floor(r.bottom) - 1; y > r.bottom - 24 && y > r.top; y--) {
    const xs = Array.from({ length: Math.floor(r.width / 6) }, (_, i) => r.left + 3 + i * 6).filter((x) => document.elementFromPoint(x, y)?.closest('#bar'))
    if (xs.length) out.push(`row ${y}: the bar answers from ${Math.round(xs[0]!)} to ${Math.round(xs[xs.length - 1]!)} across`)
  }
  return out
})
for (const [width, height] of [[844, 390], [568, 320], [390, 844]] as [number, number][]) {
  test(`on a phone ${width} by ${height} the route's slider leaves a card, both signs and a card's tab their lowest rows`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/')
    await expect(page.locator('#fork')).toBeVisible()
    await page.waitForTimeout(600)
    // Each of the three is asked softly, so a run that fails says everything the slider took.
    expect.soft(await barOver(page, '#fork'), 'the junction sign').toEqual([])
    const go = page.locator('#card-go'), show = page.locator('#card-links button'), table = page.locator('#card table')
    await jump(page, 'sideproject-spires/hevy-garmin-sync'); await expect(show).toBeVisible({ timeout: 20_000 }); await atRest(page)
    expect.soft(await barOver(page, '#card'), 'the card').toEqual([])
    // The sample's button gives the summit's card back and he stays where he is. A tap the slider took put him elsewhere.
    const title = await page.locator('#card-title').innerText(), p0 = (await info(page))!.p
    for (const row of ['middle', 'lowest row']) {
      await show.click(); await expect(table).toBeVisible()
      const b = (await go.boundingBox())!
      await page.mouse.click(b.x + b.width / 2, row === 'middle' ? b.y + b.height / 2 : Math.floor(b.y + b.height) - 1)
      await expect(table, `the sample, after a tap on the ${row} of its button`).toHaveCount(0)
      await expect(page.locator('#card-title')).toHaveText(title)
      expect((await info(page))!.p, `where he is after a tap on the ${row}`).toBeCloseTo(p0, 6)
    }
    // The summit's own button sets him off down the glissade from where he stands.
    const b = (await go.boundingBox())!
    await page.mouse.click(b.x + b.width / 2, Math.floor(b.y + b.height) - 1)
    await expect.poll(async () => (await info(page))!.running, 'he is set off').toBe(true)
    // A card's tab, and beside it the whole of the slider's target, as nothing covers it there.
    await jump(page, 'reflection-lake/who'); await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 }); await atRest(page)
    await page.locator('#card-x').click(); await expect(page.locator('#tab')).toBeVisible(); await page.waitForTimeout(300)
    expect.soft(await barOver(page, '#tab'), 'the tab').toEqual([])
    expect(await missed(page, '#thumb', true), 'the slider, beside the tab').toEqual([])
    // A card up again: the slider's line under it, and on a phone on its side its whole target beside it, where a tap
    // 43 pixels above its foot still takes him there.
    await page.locator('#tab').click(); await expect(page.locator('#card')).toBeVisible(); await page.waitForTimeout(600)
    const s = await page.evaluate(() => {
      const t = document.getElementById('thumb')!.getBoundingClientRect(), r = document.getElementById('card')!.getBoundingClientRect()
      const at = (x: number, up: number) => document.elementFromPoint(x, t.bottom - up)?.id || 'nothing of the bar'
      const clear = Array.from({ length: Math.floor(t.width / 6) }, (_, i) => t.left + 3 + i * 6).filter((x) => x < r.left - 1 || x > r.right + 1)
      return { clear: clear.length, missed: clear.flatMap((x) => [1, 22, 43].filter((up) => at(x, up) !== 'thumb').map((up) => `${at(x, up)} at ${Math.round(x)}, ${up} up`)), under: at(Math.max(t.left + 3, Math.min(t.right - 3, r.left + r.width / 2)), t.height / 2), x: clear[clear.length - 1] ?? 0, y: t.bottom - 43, left: t.left, width: t.width }
    })
    expect(s.under, 'the line under the card').toBe('thumb')
    expect(s.missed, 'the slider beside the card').toEqual([])
    if (width > height) {
      expect(s.clear * 6, 'how much of the slider stands clear of the card').toBeGreaterThanOrEqual(44)
      await page.mouse.click(s.x, s.y)
      // As far as the forest's first sign, which only a choice takes him past (record 0014).
      const sign = await page.evaluate(() => (window as unknown as { __api: { stops: () => { id: string; at: number }[] } }).__api.stops().find((x) => x.id === 'sign:1')!.at)
      await expect.poll(async () => Math.abs((await info(page))!.p - Math.min(sign, (s.x - s.left) / s.width)), { timeout: 15_000 }).toBeLessThan(0.03)
    }
    // A sign in the forest, whose two arms stand above the bar in a card's place.
    await page.evaluate(() => (window as unknown as { __api: { toTrail: (name: string, u: number) => Promise<boolean> } }).__api.toTrail('creek', 1))
    await expect(page.locator('#arms')).toBeVisible({ timeout: 20_000 }); await atRest(page)
    expect(await barOver(page, '#arms'), 'a forest sign').toEqual([])
    // Each arm says how far, whichever way the phone is held: the junction sign drops its planks' second line on its side.
    for (const far of await page.locator('#arms .where').all()) await expect(far).toBeVisible()
    expect(problems).toEqual([])
  })
}

const middle = async (page: Page, sel: string): Promise<Point> => { const b = (await page.locator(sel).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] }

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const at = async (page: Page) => (await info(page))!.p
  const lineWidth = (page: Page) => page.locator('#line').evaluate((e) => e.clientWidth)

  // On the peak's route, which has no sign to stop a swipe (the lake's is the test after this one).
  test('a swipe along the bar scrubs from anywhere on it, and presses neither button', async ({ page }) => {
    const problems = await open(page, '/?route=stack&p=0.3&arrive=0')
    const w = await lineWidth(page), p0 = await at(page)
    // From Start: he goes along by as far as the finger did, stands there, and has not been set off.
    const start = await middle(page, '#run')
    await fingers(page, [between(start, [start[0] + 60, start[1] - 4])])
    await expect.poll(async () => Math.abs(await at(page) - (p0 + 60 / w))).toBeLessThan(0.01)
    expect((await info(page))!.running).toBe(false)
    // Back again from Trailhead, which would have taken him home.
    const home = await middle(page, '#home'), p1 = await at(page)
    await fingers(page, [between(home, [home[0] - 50, home[1]])])
    await expect.poll(async () => Math.abs(await at(page) - (p1 - 50 / w))).toBeLessThan(0.01)
    expect((await info(page))!.route).toBe('stack')
    // On the line itself he is under the finger, as before.
    const box = (await page.locator('#line').boundingBox())!, y = box.y + box.height / 2
    await fingers(page, [between([box.x + box.width * 0.2, y], [box.x + box.width * 0.5, y])])
    await expect.poll(async () => Math.abs(await at(page) - 0.5)).toBeLessThan(0.02)
    // A finger that goes up from the bar, and one of a pinch, move him nowhere.
    const p2 = await at(page)
    await fingers(page, [between(home, [home[0] - 20, home[1] - 90])])
    await fingers(page, [between(home, [home[0] - 60, home[1]]), [null, ...between([200, 400], [260, 400], 9)]])
    expect(await at(page)).toBeCloseTo(p2, 6)
    // A tap still presses: Start sets him off, and he is stopped by the next.
    await page.touchscreen.tap(...start)
    await expect.poll(async () => (await info(page))!.running).toBe(true)
    expect(unfonted(problems)).toEqual([])
  })

  // Round 10, I1 (record 0014): a swipe forward stops at a sign of the forest he has not chosen at, and one back over a
  // sign he chose at stops there, with the choice undone, however far the finger goes on.
  test('a swipe along the bar stops at a sign of the forest, forward and back', async ({ page }) => {
    type Forest = { __api: { toTrail: (n: string, u: number) => Promise<boolean>; sign: () => { n: number } | null; stops: () => { id: string; at: number }[] } }
    const problems = await open(page, '/?route=lake&arrive=0')
    const signAt = () => page.evaluate(() => (window as unknown as Forest).__api.stops().find((s) => s.id === 'sign:1')!.at)
    const sign = () => page.evaluate(() => (window as unknown as Forest).__api.sign()?.n ?? 0)
    await page.evaluate(() => (window as unknown as Forest).__api.toTrail('in', 0.3))
    const start = await middle(page, '#run'), home = await middle(page, '#home')
    await fingers(page, [between(start, [start[0] + 200, start[1] - 4], 20)])
    await expect.poll(sign).toBe(1)
    expect(await at(page)).toBeCloseTo(await signAt(), 6)
    await page.evaluate(() => (window as unknown as Forest).__api.toTrail('happy', 0.5))
    await fingers(page, [between(home, [home[0] - 250, home[1]], 25)])
    await expect.poll(sign).toBe(1)
    expect(await at(page)).toBeCloseTo(await signAt(), 6)
    expect(unfonted(problems)).toEqual([])
  })

  // Round 10, I2: a tap on an arm of a forest sign takes that arm.
  test('a tap on an arm of a forest sign takes it', async ({ page }) => {
    type Forest = { __api: { toTrail: (n: string, u: number) => Promise<boolean>; trail: () => string | null } }
    const problems = await open(page, '/?route=lake&arrive=0')
    await page.evaluate(() => (window as unknown as Forest).__api.toTrail('creek', 1))
    await expect(page.locator('#arms')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(600)
    await page.locator('#arms button[data-side="right"]').tap()
    await expect.poll(() => page.evaluate(() => (window as unknown as Forest).__api.trail()), { timeout: 15_000 }).toBe('falls')
    await expect(page.locator('#arms')).toBeHidden()
    expect(unfonted(problems)).toEqual([])
  })

  test('a swipe up on a card closes it once it has no more to scroll, and never before', async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: 360, height: 568 })
    const problems = await open(page, '/#sideproject-spires/bluebird')
    const card = page.locator('#card')
    await expect(card).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(400)
    const left = () => card.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop), [x, y] = await middle(page, '#card')
    const long = await left()
    expect(long, 'this card holds more than it shows').toBeGreaterThan(20)
    // The first swipe, as quick as the one that closes it below, scrolls it and leaves it open.
    await fingers(page, [between([x, y + 60], [x, y - 60], 5)])
    await expect.poll(left).toBeLessThan(long)
    await expect(card).toBeVisible()
    await card.evaluate((e) => { e.scrollTop = e.scrollHeight })
    await expect.poll(left).toBeLessThanOrEqual(2)
    await expect(card).toBeVisible()
    // At its end: sideways, down, held first, or with two fingers, it stays.
    await fingers(page, [between([x - 80, y + 30], [x + 80, y - 30], 5)])
    await fingers(page, [between([x, y - 60], [x, y - 20])])
    await card.evaluate((e) => { e.scrollTop = e.scrollHeight })
    await fingers(page, [between([x, y + 60], [x, y - 60])], 80)
    await fingers(page, [between([x, y + 60], [x, y - 60], 5), [null, ...between([x + 60, y + 60], [x + 60, y - 60], 4)]])
    await expect(card).toBeVisible()
    expect(await left()).toBeLessThanOrEqual(2)
    // A quick swipe up closes it, and its tab brings it back.
    await fingers(page, [between([x, y + 60], [x, y - 60], 5)])
    await expect(card).toBeHidden()
    await page.locator('#tab').tap()
    await expect(card).toBeVisible()
    expect(unfonted(problems)).toEqual([])
  })

  test('the page of text still scrolls under a finger', async ({ page }) => {
    const problems = await open(page, '/#page')
    const plain = page.locator('#plain')
    await expect(plain).toBeVisible()
    await fingers(page, [between([200, 700], [200, 300])])
    await expect.poll(() => plain.evaluate((e) => e.scrollTop)).toBeGreaterThan(200)
    await expect(plain).toBeVisible()
    expect(unfonted(problems)).toEqual([])
  })
})

// Round 10, C7: a card that holds more than it shows fades out at its foot, in the card's own background, and stops
// once it is scrolled to its end; a card that fits never does. One card of each kind, on a phone and in a
// low desktop window, and once on the phone with reduced motion and the system's own colours forced.
const fade = (page: Page) => page.locator('#card').evaluate((e) => {
  const f = getComputedStyle(e, '::before'), c = getComputedStyle(e)
  return { left: e.scrollHeight - e.clientHeight - e.scrollTop, on: f.content !== 'none', own: f.backgroundColor === c.backgroundColor && f.backgroundImage === c.backgroundImage, still: f.animationName === 'none' && f.transitionDuration === '0s' }
})
for (const [width, height, forced] of [[360, 568, false], [360, 568, true], [1000, 490, false]] as [number, number, boolean][]) {
  test(`at ${width} by ${height}${forced ? ' with forced colours' : ''} a card fades at its foot only while there is more of it`, async ({ browser }) => {
    test.setTimeout(180_000)
    const page = await browser.newPage({ viewport: { width, height }, ...(forced ? { reducedMotion: 'reduce' as const, forcedColors: 'active' as const } : {}) })
    const problems = await open(page, '/?arrive=0')
    const cards = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.origin).href) as { W: { CARDS: Record<string, { slug: string; title: string; kind: string }>; PROJECTS: Record<string, { name: string }> } }
      return [...new Map(Object.values(W.CARDS).filter((c) => c.slug).map((c) => [c.kind, [c.slug, c.title]])).values(), ...Object.entries(W.PROJECTS).slice(0, 1).map(([id, p]) => ['sideproject-spires/' + id, p.name])] as [string, string][]
    })
    expect(cards.length).toBeGreaterThan(7)
    let long = 0
    for (const [slug, title] of cards) {
      await jump(page, slug)
      await expect(page.locator('#card-title')).toHaveText(title, { timeout: 20_000 })
      await expect(page.locator('#card')).toBeVisible()
      await page.waitForTimeout(300)
      if (width > 760) {
        // Every card there is fits a desktop's window, so none fades until it is given more to say.
        expect(await fade(page), slug).toMatchObject({ left: 0, on: false })
        await page.locator('#card-body').evaluate((e) => { for (let i = 0; i < 20; i++) { const p = document.createElement('p'); p.textContent = 'More'; e.append(p) } })
        await expect.poll(async () => (await fade(page)).on, { message: slug }).toBe(true)
      }
      const top = await fade(page)
      expect(top.on, slug).toBe(top.left > 2)
      if (!top.on) continue
      long++
      expect(top, slug).toMatchObject({ own: true, still: true })
      await page.locator('#card').evaluate((e) => { e.scrollTop = e.scrollHeight })
      await expect.poll(async () => (await fade(page)).on, { message: `${slug} at its end` }).toBe(false)
      expect((await fade(page)).left, slug).toBeLessThanOrEqual(2)
      await page.locator('#card').evaluate((e) => { e.scrollTop = 0 })
      await expect.poll(() => fade(page), { message: `${slug} back at its top` }).toEqual(top)
    }
    expect(long, 'cards that hold more than they show').toBeGreaterThan(1)
    expect(unfonted(problems)).toEqual([])
    await page.close()
  })
}

// What Tab reaches on a card is scrolled clear of the fade, and of the strip its button stands on.
test('on a phone the keyboard brings each summit of base camp clear of the fade', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 568 })
  const problems = await open(page, '/#sideproject-spires')
  await expect(page.locator('#card-menu button').first()).toBeVisible({ timeout: 20_000 })
  await page.locator('#card-x').focus()
  for (let i = 0, n = await page.locator('#card-menu button').count(); i < n; i++) {
    await page.keyboard.press('Tab')
    await expect(page.locator('#card-menu button').nth(i)).toBeFocused()
    await expect.poll(() => page.locator('#card').evaluate((e) => { const gap = e.getBoundingClientRect().bottom - document.activeElement!.getBoundingClientRect().bottom; return gap >= (e.classList.contains('more') ? 36 : 0) }), { message: `button ${i}` }).toBe(true)
  }
  expect(unfonted(problems)).toEqual([])
})

// Round 9, F5: words drawn in a scene (BANG!, the forecast on his phone, the binoculars' Back, the sync notice)
// are drawn twice the size on a small screen: a phone held upright, as before, and now also wherever a scene
// pixel is under one and a half of the page's pixels, as on a phone on its side. __info().small is that rule.
for (const [width, height, scale, small] of [[844, 390, 1, true], [844, 390, 3, true], [390, 844, 3, true], [1280, 720, 1, false], [1280, 720, 2, false]] as [number, number, number, boolean][]) {
  test(`at ${width} by ${height}, ${scale} device pixels a pixel, scene words are ${small ? 'twice the size' : 'one dot a pixel'}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
    const problems = await open(page, '/?arrive=0')
    expect(await page.evaluate(() => (window.__info as unknown as { small: boolean }).small)).toBe(small)
    expect(problems).toEqual([])
    await page.close()
  })
}

// Round 9, F6: on the West Ridge the camera holds on whoever is on the live end of the rope, and on a phone held
// upright that left TJ, at his stance a pitch away, off the left edge for seconds at a time (by over a hundred
// pixels at the widest). Walked through the climb at two phones, he is always in the picture, and on the
// narrower view (a phone's own three device pixels a pixel) the pixels get smaller where the two cannot both fit,
// and back to their usual size once they can.
for (const scale of [1, 3]) {
  test(`on a phone held upright, ${scale} device pixels a pixel, TJ stays in the picture all the way up the West Ridge`, async ({ browser }) => {
    test.setTimeout(120_000)
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, deviceScaleFactor: scale })
    const problems = await open(page, '/?arrive=0')
    await page.evaluate(async () => { await (window as unknown as Phone).__api.setRoute('stack') })
    type At = { scene: string; fx: number; fy: number; VW: number; VH: number; S: number }
    const off: string[] = [], sizes = new Set<number>()
    let seen = 0, usual = 0
    for (let p = 0.26; p <= 0.56; p += 0.004) {
      await page.evaluate(async (q) => { await (window as unknown as Phone).__api.scrub(q) }, p)
      await page.waitForTimeout(150)
      const i = await info(page) as unknown as At
      if (i.scene !== 'wall') continue
      seen++; sizes.add(i.S); usual ||= i.S
      if (i.fx < 5 || i.fx > i.VW - 5 || i.fy < 0 || i.fy > i.VH - 14) off.push(`at ${p.toFixed(3)} of the route he is at ${i.fx}, ${i.fy} in a view ${i.VW} by ${i.VH}`)
    }
    expect(seen, 'frames on the West Ridge').toBeGreaterThan(40)
    expect(off).toEqual([])
    if (scale === 3) expect([...sizes].sort(), 'pixel sizes').toEqual([usual - 1, usual])
    await page.evaluate(async () => { await (window as unknown as Phone).__api.scrub(0.27) })
    await expect.poll(async () => (await info(page) as unknown as At).S).toBe(usual)
    expect(problems).toEqual([])
    await page.close()
  })
}
