// The page round the canvas (round 8, L23 to L27): the card's button, the stop labels on a phone, the clock's
// button, photo mode and the release on the conditions board.
import { type Page, expect, test } from '@playwright/test'
import { atRest, info, jump, open, origin, unfonted } from './support.ts'

type Clock = { mode: string; t: number; speed: number }
const setClock = (page: Page, c: Partial<Clock>) => page.evaluate((c) => (window as unknown as { __api: { setClock: (c: Partial<Clock>) => void } }).__api.setClock(c), c)
// The clock's picture as the button shows it: sun or moon, how many pixels it has sunk, and the horizon.
const sky = (page: Page) => page.locator('#b-dusk .sky').evaluate((e) => ({ moon: e.classList.contains('moon'), sink: +(e as HTMLElement).style.getPropertyValue('--sink'), low: e.classList.contains('low') }))

// Round 8, L25: through the sunset the sun sinks under a horizon and the moon rises after it, the other way at
// sunrise. Held at Day or Dusk the button shows the whole picture, and under reduced motion it only ever jumps.
test('the clock button\'s sun sets and its moon rises with the world\'s clock, and is whole when held', async ({ page }) => {
  const problems = await open(page, '/?time=100')
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  // A fifth of the way into the 20 second sunset, then four fifths: half sunk, then the moon half up. The clock
  // all but stands still meanwhile, so a slow engine reads the same picture.
  await setClock(page, { t: 289, speed: 0.001 })
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 3, low: true })
  await setClock(page, { t: 301 })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 3, low: true })
  await setClock(page, { t: 330 })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  // Day held in the middle of the sunset: the whole sun. Dusk held: the whole moon.
  await setClock(page, { t: 293, mode: 'day' })
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(unfonted(problems)).toEqual([])
})

test('under reduced motion the clock button jumps between the whole sun and the whole moon', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?time=293')
  await page.waitForTimeout(500)
  expect(await sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(unfonted(problems)).toEqual([])
  await page.close()
})

// Round 8, L23: on a small phone a tall card scrolls and its button stays at its foot, on a strip of the card's own
// paper, wood or watch face. One card of every kind that has a button, at the top of its scroll and at the end.
for (const [width, height] of [[320, 568], [375, 667]] as [number, number][]) {
  test(`on a phone ${width} by ${height} every kind of card keeps its button in view`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/')
    const kinds = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.origin).href) as { W: { CARDS: Record<string, { slug: string; title: string; kind: string; go?: string | null }>; PROJECTS: Record<string, { name: string }> } }
      const one: Record<string, [string, string]> = {}
      for (const c of Object.values(W.CARDS)) if (c.slug && c.go && !one[c.kind]) one[c.kind] = [c.slug, c.title]
      for (const [id, p] of Object.entries(W.PROJECTS).slice(0, 1)) one.project = ['sideproject-spires/' + id, p.name]
      return one
    })
    expect(Object.keys(kinds).sort()).toEqual(['guide', 'journal', 'map', 'project', 'rack', 'sign', 'summit', 'watch'])
    const misses: string[] = []
    for (const [kind, [slug, title]] of Object.entries(kinds)) {
      await jump(page, slug)
      await expect(page.locator('#card-title')).toHaveText(title, { timeout: 20_000 })
      await page.waitForTimeout(300)
      for (const end of [false, true]) {
        // In view: inside the window and the card's own box, and nothing else on top of its middle.
        const miss = await page.evaluate((end) => {
          const card = document.getElementById('card') as HTMLElement, go = document.getElementById('card-go') as HTMLElement
          card.scrollTop = end ? card.scrollHeight : 0
          const c = card.getBoundingClientRect(), b = go.getBoundingClientRect()
          if (b.top < Math.max(0, c.top) || b.bottom > Math.min(innerHeight, c.bottom) || b.left < c.left || b.right > c.right) return `out of view (${Math.round(b.top)} to ${Math.round(b.bottom)} in a card from ${Math.round(c.top)} to ${Math.round(c.bottom)})`
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
          return top && go.contains(top) ? '' : `covered by ${top ? top.tagName : 'nothing'}`
        }, end)
        if (miss) misses.push(`${kind} ${end ? 'scrolled to the end' : 'at the top'}: ${miss}`)
      }
    }
    expect(misses).toEqual([])
    expect(unfonted(problems)).toEqual([])
  })
}

// Round 8, L24: on a phone each stop of the route bar is a small post, and the next stop he has not passed shows
// its name in full, between the Start and Trailhead buttons even near either end. While a card is up, none does.
const stops = (page: Page) => page.evaluate(() => {
  const line = (document.getElementById('line') as HTMLElement).getBoundingClientRect()
  return [...document.querySelectorAll<HTMLElement>('#marks .mark')].map((m) => { const r = m.getBoundingClientRect(); return { at: +(m.dataset.at ?? 0), next: m.classList.contains('next'), text: m.textContent, size: getComputedStyle(m).fontSize, w: r.width, inside: r.left >= line.left - 0.5 && r.right <= line.right + 0.5 } })
})
for (const [width, height] of [[320, 568], [390, 844]] as [number, number][]) {
  test(`on a phone ${width} by ${height} the route bar has a post at each stop and names the next one`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/?route=stack&p=0.3&arrive=0')
    for (const [route, p] of [['stack', 0.3], ['lake', 0.97], ['spires', 0.02]] as [string, number][]) {
      if (route !== 'stack') { await page.goto(`${origin}/?route=${route}&p=${p}&arrive=0`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 }) }
      await expect.poll(async () => (await stops(page)).filter((s) => s.next).length, { message: `${route}: one stop named` }).toBe(1)
      const all = await stops(page), next = all.find((s) => s.next)!, at = (await info(page))!.p
      expect(next.at, `${route}: the first stop ahead of him`).toBe(Math.min(...all.filter((s) => s.at > at + 0.001).map((s) => s.at)))
      expect(next, `${route}: named in full, between the buttons`).toMatchObject({ size: '15px', inside: true })
      for (const s of all.filter((s) => !s.next)) expect(s, `${route}: a post`).toMatchObject({ size: '0px', inside: true })
      expect(Math.max(...all.filter((s) => !s.next).map((s) => s.w))).toBeLessThanOrEqual(8)
    }
    // At a stop the card stands just above the bar, and no name shows over it.
    await page.goto(`${origin}/#proficiency-peak/summit`)
    await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
    await expect.poll(async () => (await stops(page)).filter((s) => s.next).length, { timeout: 15_000 }).toBe(0)
    expect(unfonted(problems)).toEqual([])
  })
}

// Round 10, C6: on a phone every climb names its summit above the bar, all the way up to it: the project's own name,
// whole, and clear of the buttons, the profile and anything else on the page; at the summit it gives way to the card.
for (const width of [320, 360, 390, 430]) {
  test(`on a phone ${width} wide each climb names its summit above the bar`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 740 })
    const problems = await open(page, '/?arrive=0')
    type Climb = { spires: () => string[]; setRoute: (r: string) => Promise<void>; scrub: (p: number) => unknown; stops: () => { at: number }[] }
    const names = await page.evaluate(async () => { const { W } = await import(new URL('./words.js', location.origin).href) as { W: { PROJECTS: Record<string, { name: string }> } }; return Object.fromEntries(Object.entries(W.PROJECTS).map(([id, p]) => [id, p.name])) })
    const ids = await page.evaluate(() => (window.__api as unknown as Climb).spires())
    expect(ids).toHaveLength(6)
    for (const id of ids) {
      await page.goto(`${origin}/?route=spire:${id}&arrive=0`)
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
      const top = await page.evaluate(() => (window.__api as unknown as Climb).stops()[0]!.at)
      for (const part of [0.02, 0.5, 0.95]) {
        await page.evaluate((p) => (window.__api as unknown as Climb).scrub(p), top * part)
        await expect(page.locator('.mark.next'), `${id} at ${part}`).toHaveText(names[id]!)
        const over = await page.locator('.mark.next').evaluate((e) => {
          const r = e.getBoundingClientRect(), hits = ['#run', '#home', '#line', '#card', '#top', '#toast'].filter((s) => { const n = document.querySelector(s), q = n?.getBoundingClientRect(); return !!q && q.width > 0 && r.left < q.right && r.right > q.left && r.top < q.bottom - 0.5 && r.bottom > q.top + 0.5 })
          return [...hits, ...(r.left < 0 || r.right > innerWidth ? ['off the side'] : []), ...(e.scrollWidth > e.clientWidth ? ['cut off'] : [])]
        })
        expect(over, `${id} at ${part}`).toEqual([])
      }
      await page.evaluate((p) => (window.__api as unknown as Climb).scrub(p), top)
      await expect(page.locator('#card')).toBeVisible()
      await expect(page.locator('.mark.next')).toHaveCount(0)
    }
    expect(unfonted(problems)).toEqual([])
  })
}

// Round 8, L26: F hides the panels and offers the view as a picture; F again or Escape brings them back. A key held
// with Command, Control or Alt stays the browser's. The canvas keeps its words for a screen reader.
const photoOn = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('photo'))
// Saves the view with the first plank and reads the picture where the page made it (the page keeps the blob, below):
// its size, the window's in device pixels, the pixel size the view is drawn at, and the share of its last column and
// last row that is pure black, as the canvas beyond the view is.
type Kept = { kept?: Blob }
type Shot = { type: string; w: number; h: number; win: [number, number]; S: number; col: number; row: number }
const shoot = async (page: Page): Promise<Shot> => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#snap .plank').first().click()])
  expect(download.suggestedFilename()).toBe('trailhead.png')
  return page.evaluate(async () => {
    const b = (window as unknown as Kept).kept as Blob, i = await createImageBitmap(b), c = document.createElement('canvas')
    c.width = i.width; c.height = i.height
    const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    g.drawImage(i, 0, 0)
    const black = (d: Uint8ClampedArray) => { let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] === 0 && d[j + 1] === 0 && d[j + 2] === 0) n++; return n / (d.length / 4) }
    return { type: b.type, w: i.width, h: i.height, win: [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)] as [number, number], S: (window.__info as unknown as { S: number }).S,
      col: black(g.getImageData(i.width - 1, 0, 1, i.height).data), row: black(g.getImageData(0, i.height - 1, i.width, 1).data) }
  })
}
// The picture is the window, each pixel of the view a square of the size the window shows it at: as wide and as
// high as the window, or up to one pixel of the view more where the window is not a whole number of them. Its edges
// are the view's, not black.
const isTheWindow = (s: Shot, where: string) => {
  expect(s.type).toBe('image/png')
  expect(Number.isInteger(s.S), `${where}: the view has whole pixels (${s.S})`).toBe(true)
  for (const [got, win] of [[s.w, s.win[0]], [s.h, s.win[1]]]) {
    expect(got, `${where}: the picture is ${s.w} by ${s.h} for a window of ${s.win.join(' by ')}`).toBeGreaterThanOrEqual(win as number)
    expect(got, `${where}: the picture is ${s.w} by ${s.h} for a window of ${s.win.join(' by ')}`).toBeLessThan((win as number) + s.S)
  }
  expect(s.col, `${where}: the last column is black`).toBeLessThan(0.5)
  expect(s.row, `${where}: the last row is black`).toBeLessThan(0.5)
}
// Whether the canvas is larger than the view it shows, as it stays after the view's pixels grow.
const canvasBigger = (page: Page) => page.evaluate(() => { const c = document.getElementById('c') as HTMLCanvasElement, i = window.__info as unknown as { VW: number; VH: number }; return c.width > i.VW && c.height > i.VH })
test('F hides the panels and saves the view as a picture, and F or Escape brings them back', async ({ page }) => {
  test.setTimeout(180_000)
  const problems = await open(page, '/?arrive=0')
  await expect(page.locator('#fork')).toBeVisible()
  await page.keyboard.press('Control+KeyF')
  await page.keyboard.press('Alt+KeyF')
  expect(await photoOn(page)).toBe(false)
  await page.keyboard.press('KeyF')
  expect(await photoOn(page)).toBe(true)
  for (const panel of ['#top', '#bar', '#fork']) await expect(page.locator(panel), `${panel} is hidden`).toBeHidden()
  await expect(page.locator('#c')).toBeVisible()
  await expect(page.locator('#c')).toContainText('mountain world')
  await page.evaluate(() => { const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (b: Blob) => { (window as unknown as Kept).kept = b; return make(b) } })
  isTheWindow(await shoot(page), 'the opening map')
  await page.keyboard.press('KeyF')
  expect(await photoOn(page)).toBe(false)
  await expect(page.locator('#top')).toBeVisible()
  await expect(page.locator('#snap')).toBeHidden()
  // After a zoom in on the map: the canvas keeps the size it had, and the view is its top-left corner.
  const S = (await page.evaluate(() => (window.__info as unknown as { S: number }).S))
  await page.keyboard.press('Equal')
  await expect.poll(() => page.evaluate(() => (window.__info as unknown as { S: number }).S), { timeout: 15_000 }).toBe(S + 1)
  expect(await canvasBigger(page)).toBe(true)
  await page.keyboard.press('KeyF')
  isTheWindow(await shoot(page), 'the map zoomed in')
  await page.keyboard.press('KeyF')
  // In a side scene after the map, whose pixels are bigger than the map's.
  await page.evaluate(async () => { const a = (window as unknown as { __api: { setRoute: (r: string) => Promise<void>; scrub: (p: number) => Promise<void> } }).__api; await a.setRoute('lake'); await a.scrub(0.5) })
  await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe('forest')
  await page.waitForTimeout(1500)
  expect(await canvasBigger(page)).toBe(true)
  await page.keyboard.press('KeyF')
  isTheWindow(await shoot(page), 'the forest after the map')
  await page.keyboard.press('KeyF')
  expect(await photoOn(page)).toBe(false)
  // In a side scene too, and Escape brings the panels back rather than opening the trail map.
  await page.goto(`${origin}/?route=lake&p=0.5&arrive=0`)
  // The keys are the page's once the scene it opens in has come in and the route is set, after the first frame.
  await page.waitForFunction(() => window.__ready === true && window.__info?.scene !== 'world', null, { timeout: 60_000 })
  await page.waitForTimeout(1500)
  await page.keyboard.press('KeyF')
  expect(await photoOn(page)).toBe(true)
  await page.keyboard.press('Escape')
  expect(await photoOn(page)).toBe(false)
  await page.waitForTimeout(300)
  await expect(page.locator('#sheet')).toBeHidden()
  expect(unfonted(problems)).toEqual([])
})

// Round 8, K6: a key held down repeats. The repeats of F, and of the Escape that ends photo mode, do nothing and go
// nowhere else: held F used to turn the panels off and on with every repeat, and Escape's repeats opened the trail map.
test('holding F or Escape does not flicker photo mode or open the trail map', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  await expect(page.locator('#fork')).toBeVisible()
  // Each repeat as the page's own listener left it: whether it was taken, and photo mode after it.
  await page.evaluate(() => { const w = window as unknown as { seen: [boolean, boolean][] }; w.seen = []; addEventListener('keydown', (e) => { if (e.repeat) w.seen.push([e.defaultPrevented, document.documentElement.classList.contains('photo')]) }) })
  const seen = () => page.evaluate(() => { const w = window as unknown as { seen: [boolean, boolean][] }, s = w.seen; w.seen = []; return s })
  await page.keyboard.down('KeyF')
  for (let k = 0; k < 5; k++) await page.keyboard.down('KeyF')
  await page.keyboard.up('KeyF')
  expect(await seen()).toEqual(Array(5).fill([true, true]))
  expect(await photoOn(page)).toBe(true)
  await page.keyboard.down('Escape')
  for (let k = 0; k < 5; k++) await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  expect(await seen()).toEqual(Array(5).fill([true, false]))
  expect(await photoOn(page)).toBe(false)
  await page.waitForTimeout(300)
  await expect(page.locator('#sheet')).toBeHidden()
  // A new press of Escape is the page's again: it opens the trail map.
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeVisible()
  expect(unfonted(problems)).toEqual([])
})

// On a phone there are no keys: the trail map leads to the Keys sheet, whose button starts photo mode, and the two
// planks it shows are in view and big enough to tap.
test('on a phone photo mode starts from the Keys sheet and its planks fit', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 568 })
  const problems = await open(page, '/?arrive=0')
  await page.locator('#b-map').click()
  await page.locator('#sheet .side .plank', { hasText: 'Keys' }).click()
  await expect(page.locator('#sheet h2')).toHaveText('Keys')
  await page.locator('#sheet .plank', { hasText: 'Photo mode' }).click()
  await expect(page.locator('#sheet')).toBeHidden()
  expect(await photoOn(page)).toBe(true)
  for (const b of await page.locator('#snap .plank').all()) {
    const r = (await b.boundingBox())!
    expect(r.x >= 0 && r.x + r.width <= 320 && r.y >= 0 && r.y + r.height <= 568, 'in view').toBe(true)
    expect(r.height).toBeGreaterThanOrEqual(24)
  }
  await page.locator('#snap .plank').last().click()
  expect(await photoOn(page)).toBe(false)
  await expect(page.locator('#top')).toBeVisible()
  expect(unfonted(problems)).toEqual([])
})

// Round 9, B5: the view may go past the map's foot by what the panels cover, and on a phone at the junction that is
// a third of the view. Photo mode takes the panels away, so the view eases up until the map's dark edge is out of it.
test('on a phone photo mode eases the view up off the map\'s edge', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const problems = await open(page, '/?arrive=0')
  type View = { o: { x: number; y: number }; VH: number }
  const WH = await page.evaluate(async (path) => ((await import(path)) as { NH: number }).NH, `${new URL('/land.js', page.url()).href}`)
  const past = async () => { const v = (await page.evaluate(() => window.__info)) as unknown as View; return v.o.y + v.VH - WH }
  await page.evaluate(() => (window.__api as unknown as { look: (x: number, y: number) => void }).look(0, 1e5))
  await atRest(page)
  expect(await past(), 'with the panels up the view goes past the foot').toBeGreaterThan(20)
  await page.keyboard.press('KeyF')
  expect(await photoOn(page)).toBe(true)
  await atRest(page)
  expect(await past(), 'in photo mode the view stops at the foot').toBeLessThanOrEqual(0.5)
  expect(unfonted(problems)).toEqual([])
})

// Round 8, K6: started from the Keys sheet with the keyboard, photo mode puts the focus on "Show the panels", as a
// dialog would (it was left on the Keys button the panels' going hid, and the next Space started him walking). When
// the panels come back, by that plank or by Escape, the focus goes back to the Keys button that opened the sheet.
// Round 9, B3: F does the same, and gives the focus back to the button it was on.
test('photo mode started from the keyboard takes the focus and gives it back', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  type Run = { __api: { running: () => boolean } }
  for (const end of ['Space', 'Escape']) {
    await page.locator('#b-help').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#sheet h2')).toHaveText('Keys')
    await page.locator('#sheet .plank', { hasText: 'Photo mode' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#sheet')).toBeHidden()
    expect(await photoOn(page)).toBe(true)
    await expect(page.locator('#snap .plank', { hasText: 'Show the panels' })).toBeFocused()
    await page.keyboard.press(end)
    expect(await photoOn(page), `${end} brings the panels back`).toBe(false)
    await expect(page.locator('#b-help')).toBeFocused()
    expect(await page.evaluate(() => (window as unknown as Run).__api.running()), `${end} does not start him walking`).toBe(false)
  }
  for (const end of ['KeyF', 'Escape', 'Space']) {
    await page.locator('#b-map').focus()
    await page.keyboard.press('KeyF')
    expect(await photoOn(page)).toBe(true)
    await expect(page.locator('#snap .plank', { hasText: 'Show the panels' }), `F then ${end}`).toBeFocused()
    await page.keyboard.press(end)
    expect(await photoOn(page), `${end} brings the panels back`).toBe(false)
    await expect(page.locator('#b-map')).toBeFocused()
    expect(await page.evaluate(() => (window as unknown as Run).__api.running()), `${end} does not start him walking`).toBe(false)
  }
  expect(unfonted(problems)).toEqual([])
})

// Round 8, L27: the conditions board shows the release that is really running, from the web image's version.json:
// the version and its commit, when it was built, and how long since. It reads the file each time it opens.
const board = (page: Page) => page.locator('#sheet .board > div').evaluateAll((cells) => cells.slice(0, 3).map((c) => [c.querySelector('dt')?.textContent, c.querySelector('dd')?.textContent]))
test('the conditions board shows the release the image serves', async ({ page }) => {
  const problems = await open(page, '/#kiosk')
  await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 })
  const v = await page.evaluate(() => fetch('/version.json').then((r) => r.json() as Promise<{ version: string; commit: string; builtAt: string }>))
  // The suite's image is built as make image builds it: version 0.0.0-ci, the commit, and a build time of 1970.
  expect(v.builtAt).toBe('1970-01-01T00:00:00Z')
  await expect.poll(() => board(page)).toEqual([['Running version', `${v.version}, commit ${v.commit.slice(0, 7)}`], ['Deployed', expect.stringContaining('1970')], ['Uptime', expect.stringMatching(/^\d+ days$/)]])
  expect(unfonted(problems)).toEqual([])
})

test('the conditions board reads version.json each time it opens, and shows a local build as dev', async ({ page }) => {
  let answer = { version: 'v9.9.9', commit: '0123456789abcdef', builtAt: new Date(Date.now() - (2 * 24 + 1) * 3600_000).toISOString() }
  await page.route(`${origin}/version.json`, (route) => route.fulfill({ json: answer }))
  const problems = await open(page, '/#kiosk')
  await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => board(page)).toEqual([['Running version', 'v9.9.9, commit 0123456'], ['Deployed', expect.stringMatching(/\d{4}/)], ['Uptime', '2 days']])
  answer = { version: 'dev', commit: 'dev', builtAt: 'dev' }
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => board(page)).toEqual([['Running version', 'dev'], ['Deployed', 'dev'], ['Uptime', 'dev']])
  expect(unfonted(problems)).toEqual([])
})

// Round 8, K6: a version.json whose commit is missing or not a string shows the version alone, and a build time that
// is not a string leaves its cells empty, never "undefined".
test('the conditions board shows the version alone when version.json has no commit or build time', async ({ page }) => {
  let answer: Record<string, unknown> = { version: 'v9.9.9' }
  await page.route(`${origin}/version.json`, (route) => route.fulfill({ json: answer }))
  const problems = await open(page, '/#kiosk')
  await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => board(page)).toEqual([['Running version', 'v9.9.9'], ['Deployed', ''], ['Uptime', '']])
  answer = { version: 'v9.9.9', commit: 1234567, builtAt: 0 }
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => board(page)).toEqual([['Running version', 'v9.9.9'], ['Deployed', ''], ['Uptime', '']])
  expect(unfonted(problems)).toEqual([])
})

// Round 9, C1: the board's top says what the sky is doing, from the same reading as the debug panel's Sky line.
// Opened in clear weather it says so; opened again once a shower has brought the marine layer in, it says that.
test('the conditions board says what the weather is doing', async ({ page }) => {
  type Sky = { __api: { skyNow: () => string[]; trigger: (id: string) => boolean } }
  const problems = await open(page, '/?arrive=0')
  const weather = page.locator('#sheet .band .weather')
  const sky = () => page.evaluate(() => (window as unknown as Sky).__api.skyNow()[0])
  await expect.poll(sky, { timeout: 5_000 }).toBe('clear')
  await page.keyboard.press('KeyC')
  await expect(weather).toHaveText('Weather: Clear skies')
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect.poll(() => page.evaluate(() => (window as unknown as Sky).__api.trigger('shower')), { timeout: 5_000 }).toBe(true)
  await expect.poll(sky, { timeout: 30_000 }).not.toBe('clear')
  const now = await sky()
  await page.keyboard.press('KeyC')
  await expect(weather).toHaveText(/^Weather: (Marine layer|Drizzle)/)
  expect(['rolling', 'drizzle']).toContain(now)
  expect(unfonted(problems)).toEqual([])
})

// Round 8, K5: the junction sign and a card each close with the square in their corner, and leave a small tab
// above the route bar to bring them back; without it a closed card was lost until the next stop. The tab names
// what it brings back, and keeps out of the way while a sheet is open.
test('the tab brings back a closed junction sign or card, and hides while a sheet is open', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const w = await page.evaluate(async () => {
    const { DEST_NAMES, LABELS, CARDS } = (await import(new URL('./content.js', location.origin).href)) as { DEST_NAMES: Record<string, string>; LABELS: Record<string, string>; CARDS: Record<string, { title: string }> }
    return { home: DEST_NAMES.trailhead ?? '', who: LABELS.who ?? CARDS.who?.title ?? '' }
  })
  const tab = page.locator('#tab')
  await expect(page.locator('#fork')).toBeVisible()
  await expect(tab).toBeHidden()
  await page.locator('#fork-x').click()
  await expect(page.locator('#fork')).toBeHidden()
  await expect(tab).toHaveText(w.home)
  await tab.click()
  await expect(page.locator('#fork')).toBeVisible()
  await expect(tab).toBeHidden()
  // A card: closed, its stop's name on the tab; the tab goes under the trail map and comes back after it.
  await page.goto(`${origin}/#reflection-lake/who`)
  await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
  await page.locator('#card-x').click()
  await expect(page.locator('#card')).toBeHidden()
  await expect(tab).toHaveText(w.who)
  await page.keyboard.press('KeyM')
  await expect(page.locator('#sheet')).toBeVisible()
  await expect(tab).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(tab).toBeVisible()
  await tab.click()
  await expect(page.locator('#card')).toBeVisible()
  await expect(page.locator('#card-title')).toHaveText(w.who)
  await expect(tab).toBeHidden()
  expect(unfonted(problems)).toEqual([])
})

// How fast he goes along the route, in the share of it a second, read by the page over most of a second.
const rate = (page: Page) => page.evaluate(() => new Promise<number>((done) => {
  const a = window.__api as unknown as { progress: () => number }, p0 = a.progress(), t0 = performance.now()
  setTimeout(() => done((a.progress() - p0) / ((performance.now() - t0) / 1000)), 800)
}))

// Round 8, K5: the route bar by pointer and by keyboard. A press on the Start button sets him off at his pace; held,
// it doubles it for as long as it is held (PRD: hold to go faster). The timeline follows a drag both ways (PRD:
// drag to scrub), and its thumb, the keyboard's way along the bar, steps a fiftieth of the route with each arrow.
// On the Peak's route, which has no sign: on the lake's a drag forward stops at the forest's first sign (record 0014),
// and forest.spec.ts has the drag there.
test('a held Start goes faster, the timeline drags both ways, and its thumb takes the arrow keys', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?route=stack&arrive=0')
  const p = async () => (await info(page))?.p ?? -1
  const run = page.locator('#run')
  await run.click()
  await expect.poll(async () => (await info(page))?.running).toBe(true)
  const tapped = await rate(page)
  await run.click()
  await expect.poll(async () => (await info(page))?.running).toBe(false)
  const r = (await run.boundingBox())!
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(500)
  const held = await rate(page)
  await page.mouse.up()
  expect(tapped, 'his pace after a press').toBeGreaterThan(0)
  expect(held / tapped, `his pace held (${held.toFixed(4)}) against pressed (${tapped.toFixed(4)})`).toBeGreaterThan(1.5)
  // Let go, he carries on at his own pace.
  expect(await page.evaluate(() => (window.__api as unknown as { running: () => boolean }).running())).toBe(true)
  await run.click()
  await expect.poll(async () => (await info(page))?.running).toBe(false)
  // Dragged along the bar to four fifths of the way, then back to two fifths.
  const box = (await page.locator('#line').boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.2, y)
  await page.mouse.down()
  await expect.poll(async () => Math.abs((await p()) - 0.2), { timeout: 15_000 }).toBeLessThan(0.01)
  await page.mouse.move(box.x + box.width * 0.8, y, { steps: 8 })
  await expect.poll(async () => Math.abs((await p()) - 0.8), { timeout: 15_000 }).toBeLessThan(0.01)
  await page.mouse.move(box.x + box.width * 0.4, y, { steps: 8 })
  await expect.poll(async () => Math.abs((await p()) - 0.4), { timeout: 15_000 }).toBeLessThan(0.01)
  await page.mouse.up()
  // The thumb: each arrow a fiftieth, and it says where it is.
  const thumb = page.locator('#thumb'), p0 = await p()
  await thumb.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(p).toBeCloseTo(p0 + 0.02, 5)
  await expect(thumb).toHaveAttribute('aria-valuenow', String(Math.round((p0 + 0.02) * 100)))
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect.poll(p).toBeCloseTo(p0 - 0.02, 5)
  await expect(thumb).toHaveAttribute('aria-valuenow', String(Math.round((p0 - 0.02) * 100)))
  expect(unfonted(problems)).toEqual([])
})
