// What every file of the browser suite shares: the address, the page's stand-in for the API, opening a page and
// listening to what it complains about, and the small helpers the tests use (round 8, K1).
import AxeBuilder from '@axe-core/playwright'
import { type Page, expect } from '@playwright/test'

// The suite runs against the built web image (`make browser`), on localhost, because only there
// does the page warn that ground.png is older than the map it was baked from. That warning fails
// a test like any other.
export const origin = process.env.BASE_URL ?? 'http://localhost:8080'

// What the API answers for the projects, as the game reads it. The image has no API beside it in
// the suite, so the page's request is answered here.
export const LIVE = { projects: [{ slug: 'bluebird', name: 'Bluebird Forecast', repo: 'zimmertr/bluebird', url: 'https://github.com/zimmertr/bluebird', stars: 4242, language: 'TypeScript', license: 'NOASSERTION', release: { tag: 'v9.9.9', publishedAt: '2026-11-20T00:00:00Z' }, fetchedAt: '2026-11-21T00:00:00Z' }] }

export type Info = { p: number; route: string | null; running: boolean; scene: string; baked: boolean; bakeNote: string; o: { x: number; y: number }; fy: number; pose: string | null }
declare global {
  interface Window {
    __ready?: boolean
    __info?: Info
    __api: { hitAt: (act: string) => [number, number] | null; showEvent: (name: string) => number; trigger: (name: string) => boolean; trailAt: (path: string, s: number) => [number, number]; onTrail: () => { i: number; s: number } | null; running: () => boolean }
    __rules?: () => string[]
    __sound: () => boolean
  }
}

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

// Opens an address of the game and returns everything the page complained
// about: a thrown error, a console error or warning, a file that isn't there.
export async function open(page: Page, address: string): Promise<string[]> {
  const problems: string[] = []
  // A module the page was still fetching when the test sent it to another address: Firefox says its load failed,
  // as a warning from the page being left (round 8, K6: the page fetches the off-route page's code once it is idle,
  // and a test that goes elsewhere within a second cut it short). Passed over only from the moment a new page is
  // asked for until it has loaded, so a module that fails on a page that stays put still counts; one that 404s is
  // caught below either way.
  let leaving = false
  page.on('request', (request) => { if (request.isNavigationRequest() && request.frame() === page.mainFrame()) leaving = true })
  page.on('load', () => { leaving = false })
  page.on('console', (message) => {
    if (leaving && message.type() === 'warning' && /^\[JavaScript Warning: "Loading failed for the module with source /.test(message.text())) return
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
  await page.goto(origin + address)
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  return problems
}

export const info = (page: Page) => page.evaluate(() => window.__info)

export const axe = (page: Page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
// Each violation with the elements it was found on, so a red run says where.
export const found = (results: Awaited<ReturnType<typeof axe>>) => results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)

// Puts him at a point along the route the way a visitor does: a click on the timeline.
export async function scrub(page: Page, p: number) {
  const box = await page.locator('#line').boundingBox()
  if (!box) throw new Error('the timeline is not on the page')
  await page.mouse.click(box.x + box.width * p, box.y + box.height / 2)
  await expect.poll(async () => Math.abs(((await info(page))?.p ?? -1) - p), { timeout: 15_000 }).toBeLessThan(0.03)
}

// A second of frames, so a scene that throws while it draws is caught.
export const watch = (page: Page) => page.waitForTimeout(1000)
