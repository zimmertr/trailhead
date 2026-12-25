// The page of text and the project cards (round 8, K1): the page and its old address, the
// keyboard, the cards' numbers with the API up or down, axe, and the way back from a broken world.
import { type Page, type Route, expect, test } from '@playwright/test'
import { origin, LIVE, jump, open, axe, found, textOf, watch } from './support.ts'

test('the page shows the picture of the map and every card', async ({ page }) => {
  const problems = await open(page, '/#page')
  await watch(page)
  await expect(page.locator('#plain canvas[role="img"]')).toBeVisible()
  for (const heading of ['Who TJ is', 'A personal note', 'Platform Engineering', 'Bluebird Forecast', 'Kubernetes-Manifests'])
    await expect(page.locator('#plain h3', { hasText: heading })).toBeVisible()
  expect(problems).toEqual([])
})

// Round 4's address for it, which links may still carry.
test('the old address still opens the page', async ({ page }) => {
  const problems = await open(page, '/#plain')
  await expect(page.locator('#plain')).toBeVisible()
  expect(problems).toEqual([])
})

test('the Page button opens it by keyboard and Escape closes it', async ({ page }) => {
  const problems = await open(page, '/')
  await page.locator('#b-page').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#plain')).toBeVisible()
  await expect(page.locator('#plain .band button')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#plain')).toBeHidden()
  await expect(page.locator('#b-page')).toBeFocused()
  expect(problems).toEqual([])
})

test('a project card shows the stars and release the API answers', async ({ page }) => {
  const problems = await open(page, '/#sideproject-spires/bluebird')
  await expect(page.locator('#card-facts')).toContainText('4242')
  await expect(page.locator('#card-facts')).toContainText('v9.9.9')
  expect(problems).toEqual([])
})

// Round 10, B10: under the numbers the card says when they were read. The moment the API gives is counted by the
// visitor's clock, which is held still here, on the page of text as well once the numbers are in. A project the API
// says nothing about keeps the date written into the game.
test('a project card says how long ago the API read its numbers', async ({ page }) => {
  const read = LIVE.projects[0]!.fetchedAt, day = await readOn(page)
  await page.clock.setFixedTime(Date.parse(read) + 3 * 3_600_000 + 60_000)
  const problems = await open(page, '/#sideproject-spires/bluebird')
  await expect(page.locator('#card-read')).toHaveText('Read from GitHub 3 hours ago')
  expect(found(await axe(page))).toEqual([])
  await page.locator('#b-page').click()
  const lines = page.locator('#plain .legend', { hasText: 'Read from GitHub' })
  await expect(lines).toHaveCount(6)
  await expect(lines.first()).toHaveText('Read from GitHub 3 hours ago')
  await expect(lines.nth(1)).toHaveText(day)
  await jump(page, 'sideproject-spires/tks')
  await expect(page.locator('#card-title')).toHaveText('TJs-Kubernetes-Service')
  await expect(page.locator('#card-read')).toHaveText(day)
  expect(problems).toEqual([])
})

// What the card says of the numbers written into the game: the date in words.js.
const readOn = async (page: Page) => `Read from GitHub on ${/"NUMBERS_READ": "(\d{4}-\d\d-\d\d)"/.exec(await textOf(page.request, 'words.js'))?.[1] ?? 'no date'}`

// When the API is down, the card keeps the numbers baked into the game (Bluebird Forecast's release in
// content/game/sideproject-spires.yaml), says the date they were read, and nothing throws (round 6, K4). The browser's own line about a
// request that failed is expected here, so only thrown errors are collected.
const DOWN: [string, (route: Route) => Promise<void>][] = [
  ['cannot be reached', (route) => route.abort('connectionrefused')],
  ['answers an error', (route) => route.fulfill({ status: 503, body: 'down' })],
  ['answers something that is not its JSON', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"projects": [{"repo": "zimmertr/bluebird"' })],
]
for (const [how, answer] of DOWN) {
  test(`a project card keeps its own numbers when the API ${how}`, async ({ page }) => {
    const thrown: string[] = []
    page.on('pageerror', (error) => thrown.push(error.message))
    let asked = false
    await page.route(`${origin}/api/v1/projects`, (route) => { asked = true; return answer(route) })
    await page.goto(origin + '/#sideproject-spires/bluebird')
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
    await expect(page.locator('#card-facts')).toContainText('v0.141.8')
    await expect.poll(() => asked, { timeout: 10_000 }).toBe(true)
    await watch(page)
    await expect(page.locator('#card-facts')).toContainText('v0.141.8')
    await expect(page.locator('#card-read')).toHaveText(await readOn(page))
    expect(thrown).toEqual([])
  })
}

test('the world and the page of text pass axe', async ({ page }) => {
  const problems = await open(page, '/')
  await watch(page)
  expect(found(await axe(page))).toEqual([])
  await page.locator('#b-page').click()
  await expect(page.locator('#plain')).toBeVisible()
  expect(found(await axe(page))).toEqual([])
  expect(problems).toEqual([])
})

// The renderer is broken on purpose, so the console error it logs is expected and not collected.
test('a broken world leaves the page of text with a way back to the Trailhead', async ({ page }) => {
  await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
  await page.goto(origin + '/?break=renderer')
  const back = page.locator('#plain .band button')
  await expect(back).toBeVisible({ timeout: 30_000 })
  await expect(back).toHaveText('Back to the Trailhead')
  await back.click()
  // The broken page is __ready too, so wait for the address to change first: WebKit can still be on the
  // broken page when the click returns (round 8, I7).
  await page.waitForURL((url) => url.search === '', { timeout: 30_000 })
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  expect(new URL(page.url()).search).toBe('')
  await expect(page.locator('#plain')).toBeHidden()
})

// What a card is made of in the game's own tables (content.js shapes words.js), and how the page shows a card.
type Card = { slug: string; title: string; kind: string; from: string; body: string[]; aside?: string; links: string[]; tools?: string[]; draft?: boolean; go?: string | null }
type Project = { name: string; top: string; clue: string; repo: string; site?: string; body: string[]; extra?: [string, string][] }
type Tables = { CARDS: Record<string, Card>; PROJECTS: Record<string, Project>; LINKS: Record<string, [string, string]>; UI: { card: { github: string; glissade: string; walkOut: string; pitches: unknown[]; summit: (top: string) => string } } }

// Round 8, K5: every card shows every part it has, from its table: the line above the title, each line of its body
// and its aside, its links by name and address, its tools, the gauges on the watch face and on no other, the draft
// mark where the words are still a draft, the project's four facts, the clue and its GitHub link, and the words on
// its button (base camp's menu has a plank for each summit and the way out instead). A card that opened with its
// title and nothing under it passed every test before: the checker passes an empty card, and the loops read the title.
test('every card shows every part of it its table holds', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/')
  const slugs = await page.evaluate(async () => {
    const { CARDS, PROJECTS } = (await import(new URL('./content.js', location.origin).href)) as Tables
    return [...Object.entries(CARDS).map(([id, c]): [string, string] => [id, c.slug || 'nowhere-at-all']), ...Object.keys(PROJECTS).map((id): [string, string] => [id, 'sideproject-spires/' + id])]
  })
  expect(slugs.length).toBeGreaterThan(14)
  const misses: string[] = []
  for (const [id, slug] of slugs) {
    await jump(page, slug)
    await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
    await expect.poll(() => page.evaluate(async (k) => {
      const { CARDS, PROJECTS } = (await import(new URL('./content.js', location.origin).href)) as Tables
      return document.getElementById('card-title')?.textContent === (CARDS[k]?.title ?? PROJECTS[k]?.name)
    }, id), { timeout: 20_000, message: `the card ${id} opens at #${slug}` }).toBe(true)
    for (const m of await page.evaluate(async (k) => {
      const { CARDS, PROJECTS, LINKS, UI } = (await import(new URL('./content.js', location.origin).href)) as Tables
      const c = CARDS[k], p = PROJECTS[k], out: string[] = []
      const $ = (id: string) => document.getElementById(id) as HTMLElement, shows = (id: string) => !$(id).hidden && $(id).checkVisibility()
      const texts = (sel: string) => [...document.querySelectorAll(sel)].map((e) => e.textContent ?? '')
      const same = (what: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) out.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`) }
      const links = c ? c.links.map((l) => LINKS[l] ?? [l, '']) : p ? [[UI.card.github, 'https://github.com/' + p.repo], ...(p.site ? [[p.site.replace('https://', ''), p.site]] : []), ...(p.extra ?? [])] : []
      same('the line above', $('card-from').textContent, p ? UI.card.summit(p.top) : c?.from)
      same('the body', texts('#card-body p'), [...(p ?? c)!.body, ...(c?.aside ? [c.aside] : [])])
      same('the links', [...document.querySelectorAll<HTMLAnchorElement>('#card-links a')].map((a) => [a.textContent, a.getAttribute('href')]), links)
      same('the links show', shows('card-links'), links.length > 0)
      same('the tools', shows('card-tools') ? texts('#card-tools li') : null, c?.tools ?? null)
      same('the gauges', shows('card-gauges') ? $('card-gauges').querySelectorAll('i').length : 0, c?.kind === 'watch' ? UI.card.pitches.length : 0)
      same('the draft mark', shows('card-draft'), !!c?.draft)
      same('the facts', shows('card-facts') ? $('card-facts').querySelectorAll('dt').length : 0, p ? 4 : 0)
      same('when they were read', shows('card-read'), !!p)
      same('the clue', shows('card-egg') ? $('card-egg').textContent : null, p ? p.clue : null)
      if (k === 'base-camp') {
        same('the button', shows('card-go'), false)
        same('the menu', texts('#card-menu .plank span'), [...Object.values(PROJECTS).map((q) => q.name), UI.card.walkOut])
      } else same('the button', shows('card-go') ? $('card-go').textContent?.trim() : null, p ? UI.card.glissade : c?.go)
      return out
    }, id)) misses.push(`${id}: ${m}`)
  }
  expect(misses).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, K5: the page of text holds every card's words: each milestone's title, every line of its body and aside,
// its tools and links, base camp's words, and each project's name, words and links. It is the site for anything that
// cannot draw the world, so a card left out of it is lost to that visitor.
test('the page of text holds every card\'s words and links', async ({ page }) => {
  const problems = await open(page, '/#page')
  await expect(page.locator('#plain')).toBeVisible()
  const misses = await page.evaluate(async () => {
    const { CARDS, PROJECTS, LINKS } = (await import(new URL('./content.js', location.origin).href)) as Tables
    const plain = document.getElementById('plain') as HTMLElement, out: string[] = []
    const h3 = new Set([...plain.querySelectorAll('h3')].map((h) => h.textContent)), lines = new Set([...plain.querySelectorAll('p, li')].map((e) => e.textContent))
    const hrefs = new Set([...plain.querySelectorAll('a')].map((a) => a.getAttribute('href')))
    const want = (what: string, ok: boolean) => { if (!ok) out.push(what) }
    for (const [id, c] of Object.entries(CARDS)) {
      if (id === 'off-route') continue
      if (id !== 'base-camp') want(`${id}: the title "${c.title}"`, h3.has(c.title))
      for (const t of [...c.body, ...(c.aside ? [c.aside] : []), ...(c.tools ?? [])]) want(`${id}: the line "${t.slice(0, 40)}"`, lines.has(t))
      for (const l of c.links) want(`${id}: the link to ${l}`, hrefs.has(LINKS[l]?.[1] ?? l) && lines.has(LINKS[l]?.[0] ?? l))
    }
    for (const [id, p] of Object.entries(PROJECTS)) {
      want(`${id}: the name "${p.name}"`, h3.has(p.name))
      for (const t of p.body) want(`${id}: the line "${t.slice(0, 40)}"`, lines.has(t))
      for (const h of ['https://github.com/' + p.repo, ...(p.site ? [p.site] : []), ...(p.extra ?? []).map((e) => e[1])]) want(`${id}: the link to ${h}`, hrefs.has(h))
    }
    return out
  })
  expect(misses).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, K5: a browser may refuse the page its storage (a private window, cookies blocked), and then even asking for
// localStorage throws. The game keeps its finds, flags and music in it, each read and write in a try, so it still
// plays: a cat clicked is still found and says so, and Clear my flags still clears.
test('a page whose storage is refused still plays, finds and clears', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError') } }))
  const problems = await open(page, '/?arrive=0')
  const w = await page.evaluate(async () => {
    const { FINDS, UI } = (await import(new URL('./content.js', location.origin).href)) as { FINDS: Record<string, [string, string]>; UI: { map: { clear: string; cleared: string } } }
    return { cats: [FINDS.doot?.[0] ?? 'doot', FINDS.peevers?.[0] ?? 'peevers'], clear: UI.map.clear, cleared: UI.map.cleared }
  })
  expect(await page.evaluate(() => { try { return typeof localStorage } catch (e) { return (e as DOMException).name } })).toBe('SecurityError')
  await page.locator('#fork-x').click()
  // The cats walk about, and one that stalks, dashes or jumps takes no click, which two at play can do for longer than
  // this test waits. So both are sat down first, and the click is tried again until one lands.
  const toast = page.locator('#toast')
  for (let k = 0; k < 8 && !(await toast.isVisible()); k++) {
    await page.evaluate(() => { const w = window as unknown as { __cats: { force: (id: string, st: string, t: number, o: { dur: number }) => void }; __api: { now: () => number } }; for (const id of ['tortie', 'nebel']) w.__cats.force(id, 'sit', w.__api.now(), { dur: 8 }) })
    await expect.poll(() => page.evaluate(() => window.__api.hitAt('cat:')), { timeout: 15_000 }).not.toBeNull()
    const at = await page.evaluate(() => window.__api.hitAt('cat:'))
    if (at) await page.mouse.click(at[0], at[1])
    await page.waitForTimeout(400)
  }
  await expect(toast).toContainText(new RegExp(w.cats.join('|')))
  await page.locator('#b-map').click()
  await page.locator('#sheet .side .plank', { hasText: w.clear }).click()
  await expect(toast).toHaveText(w.cleared)
  await page.waitForTimeout(500)
  expect(problems).toEqual([])
})
