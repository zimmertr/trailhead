// The keyboard and the accessibility checker (round 8, K1): every card, sheet and menu under
// axe by Day and at Dusk and tabbed through, and a whole visit by keyboard.
import AxeBuilder from '@axe-core/playwright'
import { type Page, expect, test } from '@playwright/test'
import { origin, fresh, open, info, axe, found } from './support.ts'

// Tabs through the page from its start and says what the keyboard cannot do among the given parts of it:
// something a pointer can press that Tab never reaches, a thing that takes the focus without showing it,
// and, while `inside` is open over the page, the focus leaving it for what lies behind.
const tabWalk = async (page: Page, parts: string[], inside: string | null) => {
  const out: string[] = []
  // The walk starts from a mark at the top of the page. Blurring what has the focus would start it there
  // instead in Firefox, and in a sheet whose Close is all it holds, Tab would leave the page at once; headless
  // Firefox has no address bar to come back from (round 8, I7). The mark itself never takes a Tab.
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); for (const e of document.querySelectorAll('[data-kbd]')) e.removeAttribute('data-kbd'); const m = document.createElement('span'); m.id = 'tab-start'; m.tabIndex = -1; document.body.prepend(m); m.focus() })
  let away = 0
  for (let i = 0; i < 300; i++) {
    await page.keyboard.press('Tab')
    const at = await page.evaluate((box) => {
      const e = document.activeElement as HTMLElement | null
      if (!e || e === document.body) return { name: '', again: false, ring: true, left: false }
      const name = `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`
      const again = e.dataset.kbd === '1'; e.dataset.kbd = '1'
      const s = getComputedStyle(e), ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
      return { name, again, ring, left: !!box && !e.closest(box) }
    }, inside)
    if (at.again) break
    // Out of the page and not back: in a browser with an address bar the next Tab would come round again.
    if (!at.name && ++away >= 3) break
    if (at.name) away = 0
    if (at.name && !at.ring) out.push(`takes the focus without showing it: ${at.name}`)
    if (at.left) out.push(`the focus leaves ${inside}: ${at.name}`)
  }
  await page.evaluate(() => document.getElementById('tab-start')?.remove())
  for (const m of await page.evaluate((sels) => {
    const miss: string[] = []
    for (const sel of sels) for (const root of document.querySelectorAll(sel)) for (const e of root.querySelectorAll<HTMLElement>('button, a[href], select, input, textarea, summary, [role=menuitem], [role=menuitemradio], [role=slider], [tabindex="0"]')) {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || e.closest('[hidden]') || (e as HTMLButtonElement).disabled) continue
      if (e.dataset.kbd !== '1') miss.push(`Tab never reaches: ${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`)
    }
    return miss
  }, parts)) out.push(m)
  return out
}

// Round 8, I3: every card, sheet and menu under the accessibility checker by Day and at Dusk, and tabbed through
// by Day. Before the pass Tab walked out of an open sheet into the top bar and the card behind it, the two
// buttons in the register's box took the focus without showing it, and three things were too faint to read:
// two small lines on the watch-face card and the ticked entry in the music menu.
test('every card, sheet and menu passes the accessibility checker by Day and at Dusk, and Tab reaches all of it', async ({ page }) => {
  test.setTimeout(600_000)
  const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
  const all: string[] = []
  await open(page, '/')
  const slugs = await page.evaluate(async () => {
    const { W } = await import(new URL('./words.js', location.href).href) as { W: { CARDS: Record<string, { slug: string; title: string }>; PROJECTS: Record<string, { name: string }> } }
    return [...Object.values(W.CARDS).filter((c) => c.slug).map((c) => [c.slug, c.title]), ...Object.entries(W.PROJECTS).map(([id, p]) => ['sideproject-spires/' + id, p.name])] as [string, string][]
  })
  for (const theme of ['light', 'dark']) {
    const home = async () => { await page.goto(`${origin}/?x=${theme}${Math.random()}`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 }); await page.evaluate((t) => (window as unknown as { __api: { setTheme: (t: string) => void } }).__api.setTheme(t), theme) }
    await home()
    const note = async (what: string, parts: string[], inside: string | null = null) => {
      await page.waitForTimeout(500)
      // The trail map's dots stand where the places are, some closer together than 24 pixels, which the checker
      // counts against them. WCAG lets that pass where another control on the page does the same and is big
      // enough: the names under the map are those controls. So the dots skip that one rule and no other.
      const seen = what === 'sheet map'
        ? [...found(await new AxeBuilder({ page }).withTags(TAGS).exclude('.mapbox .dot').analyze()), ...found(await new AxeBuilder({ page }).withTags(TAGS).include('.mapbox').disableRules(['target-size']).analyze())]
        : found(await axe(page))
      for (const m of seen) all.push(`${theme} ${what}: axe ${m}`)
      if (theme === 'light') for (const m of await tabWalk(page, parts, inside)) all.push(`${what}: ${m}`)
    }
    await note('the junction', ['#fork', '#top', '#bar'])
    for (const [slug, title] of slugs) { await page.goto(`${origin}/#${slug}`); await expect(page.locator('#card-title')).toHaveText(title, { timeout: 20_000 }); await note('card ' + slug, ['#card', '#top', '#bar']) }
    await page.goto(`${origin}/#nowhere-at-all`); await expect(page.locator('#card-title')).toHaveText(/off route/i, { timeout: 20_000 }); await note('off route', ['#card', '#top', '#bar'])
    for (const sheet of ['map', 'keys', 'kiosk']) { await page.goto(`${origin}/#${sheet}`); await expect(page.locator('#sheet')).toBeVisible({ timeout: 20_000 }); await expect(page.locator('#sheet')).toHaveAccessibleName(/\S/); await note('sheet ' + sheet, ['#sheet'], '#sheet'); await page.keyboard.press('Escape'); if (await page.locator('#sheet').isVisible()) all.push(`sheet ${sheet}: Escape does not close it`) }
    await fresh(page, 'register'); await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 20_000 }); await note('the register box', ['#book', '#book-x'])
    await page.locator('#book .spot.open').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#book .page.right')).toBeVisible(); await note('the register book', ['#book', '#book-x'])
    await page.keyboard.press('Escape'); await page.waitForTimeout(1500); if (await page.locator('#book').isVisible()) all.push('the register book: Escape does not close the register')
    await page.goto(`${origin}/#page`); await expect(page.locator('#plain')).toBeVisible(); await note('the page of text', ['#plain'], '#plain')
    // Its headings go down one level at a time.
    for (const m of found(await new AxeBuilder({ page }).withRules(['heading-order']).analyze())) all.push(`${theme} the page of text: axe ${m}`)
    await home(); await page.keyboard.press('Backquote'); await expect(page.locator('#debug')).toBeVisible(); await note('the debug panel', ['#debug'])
    await page.keyboard.press('Backquote'); await page.locator('#b-track').focus(); await page.keyboard.press('Enter'); if (await page.locator('#music').isHidden()) await page.keyboard.press('Enter')
    await expect(page.locator('#music')).toBeVisible(); for (const m of found(await axe(page))) all.push(`${theme} the music menu: axe ${m}`)
    await page.keyboard.press('Escape')
  }
  expect(all).toEqual([])
})

// Round 8, I3: a whole visit with the keyboard alone, as a visitor who asked for reduced motion.
test('a whole visit by keyboard with reduced motion on: a route, a milestone, the trail map, the page of text, the register', async ({ browser }) => {
  test.setTimeout(240_000)
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/')
  const tabTo = async (sel: string, max = 60) => { for (let i = 0; i < max; i++) { if (await page.locator(sel).evaluate((e) => e === document.activeElement)) return true; await page.keyboard.press('Tab') } return false }
  // The junction: Tab to the first sign, Enter sets him off for the lake.
  expect(await tabTo('#signs [data-route="lake"]'), 'Tab reaches the lake sign').toBe(true)
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await info(page))?.route, { timeout: 10_000 }).toBe('lake')
  // Right arrow goes to the next milestone, where its card comes up.
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('#card-title')).toHaveText('Who TJ is')
  await expect.poll(async () => (await info(page))?.scene, { timeout: 20_000 }).toBe('forest')
  // The card's own button takes him on: Tab reaches it, Enter presses it.
  expect(await tabTo('#card-go'), 'Tab reaches the card button').toBe(true)
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await info(page))?.running, { timeout: 10_000 }).toBe(true)
  // The card goes once he has left the stop. Until then the focus is on its button, and Space on a button
  // presses the button, as it does anywhere; so Space stops him once the card has gone (round 8, I7).
  await expect(page.locator('#card')).toBeHidden({ timeout: 20_000 })
  await page.keyboard.press('Space')
  await expect.poll(async () => (await info(page))?.running, { timeout: 10_000 }).toBe(false)
  // M opens the trail map with the focus on Close; a name in it goes to that milestone.
  await page.keyboard.press('KeyM')
  await expect(page.locator('#sheet')).toBeVisible()
  await expect(page.locator('#close')).toBeFocused()
  expect(await tabTo('.key button >> nth=4'), 'Tab reaches a name under the map').toBe(true)
  const name = await page.locator('.key button').nth(4).innerText()
  await page.keyboard.press('Enter')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(page.locator('#card-title')).toHaveText(name, { timeout: 20_000 })
  // Escape opens the map when nothing is open and closes it again, and the focus goes back where it was.
  await page.locator('#b-map').focus(); await page.keyboard.press('Enter')
  await expect(page.locator('#sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(page.locator('#b-map')).toBeFocused()
  // P opens the page of text; everything on it is words and links; Escape comes back.
  await page.keyboard.press('KeyP')
  await expect(page.locator('#plain')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#plain')).toBeHidden()
  // R opens the register, Enter on the book opens it, Escape closes the register.
  await page.keyboard.press('KeyR')
  await expect(page.locator('#book .spot.open')).toBeVisible({ timeout: 20_000 })
  expect(await tabTo('#book .spot.open'), 'Tab reaches the book').toBe(true)
  await page.keyboard.press('Enter')
  await expect(page.locator('#book .page.right')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#book')).toBeHidden({ timeout: 10_000 })
  expect(problems).toEqual([])
  await page.close()
})

// Round 8, K5: a visitor who asked for reduced motion gets no look round the map when they leave it alone (tour=1
// starts it after a second for everyone else), and a change of scene is a cut: the scene is the new one by the next
// frame or the one after, where the round window would take a quarter of a second to close and open.
test('under reduced motion the view does not tour the map, and a scene changes with no closing window', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?arrive=0&tour=1')
  type Api = { __api: { touring: () => boolean; jumpTo: (name: string) => Promise<boolean> } }
  // Left alone for four seconds, read every quarter of one.
  const toured = await page.evaluate(() => new Promise<boolean>((done) => { let any = false, n = 0; const t = setInterval(() => { any ||= (window as unknown as Api).__api.touring(); if (++n >= 16) { clearInterval(t); done(any) } }, 250) }))
  expect(toured).toBe(false)
  const frames = await page.evaluate(async () => {
    await (window as unknown as Api).__api.jumpTo('larches')
    let n = 0
    while (window.__info?.scene !== 'larches' && n < 60) { await new Promise((r) => requestAnimationFrame(r)); n++ }
    return n
  })
  expect(frames, 'frames from the jump to the larches').toBeLessThanOrEqual(2)
  expect(problems).toEqual([])
  await page.close()
})

// How fast he goes along the route, in the share of it a second, read by the page over most of a second.
const pace = (page: Page) => page.evaluate(() => new Promise<number>((done) => {
  const a = window.__api as unknown as { progress: () => number }, p0 = a.progress(), t0 = performance.now()
  setTimeout(() => done((a.progress() - p0) / ((performance.now() - t0) / 1000)), 800)
}))

// Round 8, K5: every key the Keys sheet lists does what the sheet says. Space does nothing until a destination is
// picked, then starts and stops him, and held it doubles his pace; the arrows and A and D jump between milestones,
// Up and Down and W and S start and stop him; M or Escape is the trail map; T steps the clock through Auto, Day and
// Dusk; N opens the music; + and - zoom the map; Escape also closes the debug panel. Each button in the top bar names
// its key in its title. The whole visit by keyboard used only some of these.
test('each key on the Keys sheet does what it says', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?arrive=0')
  type Api = { __api: { stops: () => { id: string; at: number }[] } }
  const now = async () => (await info(page)) as unknown as { p: number; running: boolean; S: number }
  const theme = await page.evaluate(async () => ((await import(new URL('./content.js', location.href).href)) as { UI: { theme: Record<string, string> } }).UI.theme)
  // Nothing picked yet: Space does not set him off.
  await page.keyboard.press('Space')
  await page.waitForTimeout(400)
  expect((await now()).running, 'Space before a destination is picked').toBe(false)
  for (const [id, key] of [['b-map', 'M'], ['b-track', 'N'], ['b-dusk', 'T'], ['b-help', 'K'], ['b-debug', '`'], ['b-page', 'P']]) expect(await page.locator(`#${id}`).getAttribute('title'), id).toContain(`(${key})`)
  const clock = page.locator('#b-dusk span')
  await expect(clock).toHaveText(theme.auto ?? '')
  for (const mode of ['day', 'dusk', 'auto']) { await page.keyboard.press('KeyT'); await expect(clock).toHaveText(theme[mode] ?? '') }
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await page.keyboard.press('Backquote')
  await expect(page.locator('#debug')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#debug')).toBeHidden()
  await expect(page.locator('#sheet'), 'Escape that closed the debug panel opens nothing').toBeHidden()
  const S = (await now()).S
  await page.keyboard.press('Equal')
  await expect.poll(async () => (await now()).S, { timeout: 10_000 }).toBeGreaterThan(S)
  const bigger = (await now()).S
  await page.keyboard.press('Minus')
  await expect.poll(async () => (await now()).S, { timeout: 10_000 }).toBeLessThan(bigger)
  // The first key asks for the sound; where the browser has not started it yet, N's first press is that ask.
  await page.keyboard.press('KeyN')
  if (await page.locator('#music').isHidden()) await page.keyboard.press('KeyN')
  await expect(page.locator('#music')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#music')).toBeHidden()
  // On a route.
  await page.goto(`${origin}/?route=lake&arrive=0`)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  for (const [go, halt] of [['KeyW', 'KeyS'], ['ArrowUp', 'ArrowDown']] as [string, string][]) {
    await page.keyboard.press(go)
    await expect.poll(async () => (await now()).running, { message: go }).toBe(true)
    await page.keyboard.press(halt)
    await expect.poll(async () => (await now()).running, { message: halt }).toBe(false)
  }
  await page.keyboard.press('Space')
  await expect.poll(async () => (await now()).running).toBe(true)
  const tapped = await pace(page)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await now()).running).toBe(false)
  await page.keyboard.down('Space')
  await page.waitForTimeout(500)
  const held = await pace(page)
  await page.keyboard.up('Space')
  expect(held / tapped, `his pace with Space held (${held.toFixed(4)}) against tapped (${tapped.toFixed(4)})`).toBeGreaterThan(1.5)
  expect((await now()).running, 'let go, he carries on').toBe(true)
  await page.keyboard.press('KeyS')
  await expect.poll(async () => (await now()).running).toBe(false)
  // The milestones, forward and back.
  const at = (await page.evaluate(() => (window as unknown as Api).__api.stops())).map((s) => s.at)
  expect(at.length).toBeGreaterThanOrEqual(3)
  for (const [key, want] of [['KeyD', at[0]], ['ArrowRight', at[1]], ['KeyA', at[0]], ['ArrowRight', at[1]], ['ArrowLeft', at[0]]] as [string, number][]) {
    await page.keyboard.press(key)
    await expect.poll(async () => (await now()).p, { timeout: 20_000, message: key }).toBeCloseTo(want, 6)
  }
  expect(problems).toEqual([])
})
