// What every file of the browser suite shares: the address, the page's stand-in for the API, opening a page and
// listening to what it complains about, and the small helpers the tests use (round 8, K1).
import AxeBuilder from '@axe-core/playwright'
import { type APIRequestContext, type Page, expect } from '@playwright/test'

// The suite runs against the built web image (`make browser`), on localhost, because only there
// does the page warn that ground.png is older than the map it was baked from. That warning fails
// a test like any other.
export const origin = process.env.BASE_URL ?? 'http://localhost:8080'

// The image's files are named by their content (core.1a2b3c4d.js, web/build.mjs), so a test speaks of one by its name
// in web/www. A module's plain name answers too, and hands on the module the page itself runs, so importing /core.js
// in the page reaches the page's own state (round 10, B4).
const HASH = /\.[0-9a-f]{8}(?=\.\w+$)/
export const isHashed = (path: string) => HASH.test(path)
export const plainName = (path: string) => path.replace(HASH, '')
// The text of a module, found through its plain name, or of a stylesheet, found through the page.
export async function textOf(request: APIRequestContext, name: string): Promise<string> {
  const [stem, kind] = name.split('.')
  const naming = await (await request.get(`${origin}/${kind === 'js' ? name : ''}`)).text()
  const file = new RegExp(`${stem}\\.[0-9a-f]{8}\\.${kind}`).exec(naming)?.[0]
  if (!file) throw new Error(`nothing names ${name}`)
  return (await request.get(`${origin}/${file}`)).text()
}

// What the API answers for the projects, as the game reads it. The image has no API beside it in
// the suite, so the page's request is answered here.
export const LIVE = { projects: [{ slug: 'bluebird', name: 'Bluebird Forecast', repo: 'zimmertr/bluebird', url: 'https://github.com/zimmertr/bluebird', stars: 4242, language: 'TypeScript', license: 'NOASSERTION', release: { tag: 'v9.9.9', publishedAt: '2026-11-20T00:00:00Z' }, fetchedAt: '2026-11-21T00:00:00Z' }] }

export type Info = { p: number; route: string | null; running: boolean; scene: string; trail: string | null; baked: boolean; bakeNote: string; o: { x: number; y: number }; fy: number; pose: string | null }
declare global {
  interface Window {
    __ready?: boolean
    __info?: Info
    __api: { hitAt: (act: string) => [number, number] | null; showEvent: (name: string) => number; trigger: (name: string) => boolean; trailAt: (path: string, s: number) => [number, number]; onTrail: () => { i: number; s: number } | null; running: () => boolean; toTrail: (name: string, u: number) => Promise<boolean> }
    __rules?: () => string[]
    __sound: () => boolean
  }
}

// Waits until the page says the view has come to rest (round 9, A2): no hand-off, glide, pan or drag under way, him
// still, and the same view for a third of a second. A fixed wait for the view was missed on a busy machine.
export const atRest = (page: Page, timeout = 15_000) => expect.poll(() => page.evaluate(() => (window as unknown as { __atRest?: () => Promise<boolean> }).__atRest?.() ?? false), { timeout }).toBe(true)

// What an engine says about itself rather than about the page, passed over by name (round 8, I7).
export const ENGINE_NOTES = [
  // Firefox says this whenever a DecompressionStream is read, as land.js reads ground.png, and the bytes
  // come out right all the same.
  /^\[JavaScript Warning: "The execution of microtasks on this page was reordered to avoid unsafe execution\."/,
  // WebKit says this on the second page a tab loads with Cross-Origin-Opener-Policy: same-origin, a blank
  // page as much as the game, and never on the first. The game needs no SharedArrayBuffer.
  /^This document is not cross-origin isolated because the Cross-Origin-Embedder-Policy header is missing/,
]

// Headless Firefox in a container has no sound out, and its audio never leaves "suspended" whatever its settings
// (round 8, I7). So in Firefox a test can check everything about the music but that it is heard; sound.sh
// renders every set's sound offline, and Chromium runs these tests whole.
export const heard = (browserName: string) => browserName !== 'firefox'

// Opens the page afresh at #hash. The kiosk's sheet stands over the register and leaves #register in the address,
// and going to the address the page already has reloads it in Chromium but is only a jump within the page in
// Firefox and WebKit, as the standard says (round 8, I7). So a test that wants the page new says so.
export async function fresh(page: Page, hash: string): Promise<void> {
  await page.goto(`${origin}/`)
  await page.goto(`${origin}/#${hash}`)
}

// Takes the open page to another address without loading it again, as a link within it would. The page puts each place's
// path in the address, so going to /#slug from there would load the page afresh, and with it the light a test set.
export const jump = (page: Page, slug: string) => page.evaluate((s) => { location.hash = s }, slug)

// Everything the page complains about from here on: a thrown error, a console error or warning, a file that isn't
// there. For a test that goes to the address itself, because it has something to do while the page opens.
export async function heed(page: Page): Promise<string[]> {
  const problems: string[] = []
  page.on('console', (message) => {
    if ((message.type() === 'error' || message.type() === 'warning') && !ENGINE_NOTES.some((note) => note.test(message.text()))) problems.push(`console ${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`page: ${error.message}`))
  // The page loads nothing from anywhere else (round 5, J3): its fonts are its own files.
  page.on('request', (request) => {
    if (!request.url().startsWith(origin) && !/^(data|blob):/.test(request.url())) problems.push(`elsewhere: ${request.url()}`)
  })
  await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${new URL(response.url()).pathname}`)
  })
  return problems
}

// Opens an address of the game and returns everything the page complained about.
export async function open(page: Page, address: string): Promise<string[]> {
  const problems = await heed(page)
  await page.goto(origin + address)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  return problems
}

export const info = (page: Page) => page.evaluate(() => window.__info)

export const axe = (page: Page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
// Each violation with the elements it was found on, so a red run says where.
export const found = (results: Awaited<ReturnType<typeof axe>>) => results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)

// Axe with the trail map sheet open (round 10, C1). Its dots stand where the places are, some closer together than 24
// pixels, so no size of dot could pass the checker's target size there. WCAG lets a small target pass where another
// control on the page does the same and is big enough, which the names under the map are. So a dot is passed over for
// that one rule only while its place has a name there of 24 by 24 or more; a crowded dot without one still fails.
export async function axeMap(page: Page) {
  await expect(page.locator('.mapbox .dot').first()).toBeVisible()
  // The sheet fades in as it drops, and text half faded in is counted as low contrast.
  await page.locator('#sheet > section').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)))
  const named = await page.evaluate(async () => {
    const { W } = await import(new URL('./words.js', location.origin).href) as { W: { CARDS: Record<string, { title: string }>; PROJECTS: Record<string, { name: string }>; UI: { map: { dots: Record<string, string> } } } }
    const big = new Set([...document.querySelectorAll('.key button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 }).map((e) => e.textContent))
    const names = [...Object.entries(W.CARDS).map(([id, c]) => [id, c.title]), ...Object.entries(W.PROJECTS).map(([id, p]) => [id, p.name])] as [string, string][]
    return names.filter(([, name]) => big.has(name)).map(([id, name]) => W.UI.map.dots[id] ?? name)
  })
  const results = await axe(page)
  for (const v of results.violations) if (v.id === 'target-size') {
    const excused = await Promise.all(v.nodes.map((n) => page.locator(n.target.join(' ')).evaluate((e, names) => e.matches('.mapbox .dot') && names.includes(e.getAttribute('aria-label') ?? ''), named)))
    v.nodes = v.nodes.filter((_, i) => !excused[i])
  }
  results.violations = results.violations.filter((v) => v.nodes.length > 0)
  return results
}

// Puts him at a point along the route the way a visitor does: a click on the timeline.
export async function scrub(page: Page, p: number) {
  const box = await page.locator('#line').boundingBox()
  if (!box) throw new Error('the timeline is not on the page')
  await page.mouse.click(box.x + box.width * p, box.y + box.height / 2)
  await expect.poll(async () => Math.abs(((await info(page))?.p ?? -1) - p), { timeout: 15_000 }).toBeLessThan(0.03)
}

// Puts him a share of the way along one of the forest's trails (in, creek, happy, rim, falls, branches, logs, loop, and
// with a - after its name one run from its far end), by the arms that lead there. A point of the lake's route by its
// number reaches only the trails the lake's arms give (record 0014).
export const toTrail = (page: Page, name: string, u: number) => page.evaluate(([n, q]) => window.__api.toTrail(n, q), [name, u] as const)

// Round 10, C3: fingers, as the browser's own touch input, so it scrolls, cancels and clicks as it would for a visitor.
// Each finger is a list of the points it passes through; a finger set down while another is moving gives null first.
export type Point = [number, number]
export const fingers = async (page: Page, paths: (Point | null)[][], ms = 16) => {
  const cdp = await page.context().newCDPSession(page)
  let was = 0
  for (let i = 0; i < paths[0]!.length; i++) {
    const touchPoints = paths.flatMap((path, id) => (path[i] ? [{ x: path[i]![0], y: path[i]![1], id }] : []))
    await cdp.send('Input.dispatchTouchEvent', { type: touchPoints.length > was ? 'touchStart' : 'touchMove', touchPoints })
    was = touchPoints.length
    await page.waitForTimeout(ms)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}
export const between = (a: Point, b: Point, n = 10): Point[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])

// A second of frames, so a scene that throws while it draws is caught.
export const watch = (page: Page) => page.waitForTimeout(1000)

// Where a click lands on what the scene draws for act (a prefix will do), in CSS pixels, or null (round 8, K5).
// hitAt answers the first point the scene draws for it, which can lie under a panel, a name tag or the sign;
// this answers only a point where the canvas itself takes the click, near the middle of the thing found first,
// so a visitor's click there reaches it.
export const spotOf = (page: Page, act: string) => page.evaluate((a) => {
  const c = document.getElementById('c'), api = window.__api as unknown as { pickAt: (x: number, y: number) => string | null }
  const on = (x: number, y: number) => { const h = api.pickAt(x, y); return !!h && h.startsWith(a) && document.elementFromPoint(x, y) === c }
  const hits: [number, number][] = []
  for (let y = 0; y < innerHeight; y += 4) for (let x = 0; x < innerWidth; x += 4) if (on(x, y)) hits.push([x, y])
  if (!hits.length) return null
  const [x0, y0] = hits[0]!, near = hits.filter(([x, y]) => Math.abs(x - x0) < 24 && Math.abs(y - y0) < 24)
  const mid: [number, number] = [Math.round(near.reduce((s, h) => s + h[0], 0) / near.length), Math.round(near.reduce((s, h) => s + h[1], 0) / near.length)]
  return on(mid[0], mid[1]) ? mid : hits[0]!
}, act)

// Firefox warns that the fonts preloaded for the first view, the junction sign, went unused for a few seconds when
// the page opens straight into a route with no card or toast up. Preloading fewer cannot quiet it: the sign is drawn
// in all four (site.spec.ts holds that; round 10, B6), and the page does not know the address when it names them. A
// test that opens there passes over that one note; everything else the page says counts (round 8, K5).
export const unfonted = (problems: string[]) => problems.filter((p) => !/preloaded with link preload was not used/.test(p))
