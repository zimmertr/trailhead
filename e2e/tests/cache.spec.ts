// The game kept by the browser for good (round 10, B4): every file the page loads is named by its content
// (web/build.mjs), and a visit after the first fetches the page alone.
import { type Page, expect, test } from '@playwright/test'
import { origin, isHashed, open, plainName } from './support.ts'

// What the page asked this site for, but for what is meant to keep its name: the document, the API, the release's
// version and the tab's icon.
const KEEPS = ['/api/v1/projects', '/version.json', '/favicon.svg']
const filesOf = (page: Page) => page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname)).then((all) => all.filter((path) => !KEEPS.includes(path)))

for (const address of ['/', '/reflection-lake/who']) {
  test(`every file the page loads at ${address} is named by its content`, async ({ page }) => {
    const asked: string[] = []
    page.on('request', (request) => asked.push(new URL(request.url()).pathname))
    const problems = await open(page, address)
    // The pointer brings the two cursors and, from the Trailhead, the code fetched ahead (AHEAD in pixel.js).
    await page.mouse.move(700, 300)
    await page.locator('#b-map').hover()
    await expect.poll(async () => (await filesOf(page)).map(plainName), { timeout: 20_000 }).toEqual(expect.arrayContaining(['/forest.js', '/lakeside.js', '/side.js', '/weather.js']))
    const files = [...new Set([...(await filesOf(page)), ...asked.filter((path) => path !== address && !KEEPS.includes(path))])]
    expect(files.map(plainName)).toEqual(expect.arrayContaining(['/app.js', '/land.js', '/words.js', '/style.css', '/ground.png', '/fonts/jersey-10.woff2']))
    expect(files.filter((path) => !isHashed(path))).toEqual([])
    expect(problems).toEqual([])
  })
}

// A test that answers a request itself (page.route, as open() does for the API) has its browser's cache switched off, so
// this one opens the page by hand. The image has no API, and the page keeps its own numbers.
test('a second visit fetches no file of the game again', async ({ page }) => {
  const visit = async () => {
    await page.goto(`${origin}/`)
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
    await page.evaluate(() => document.fonts.ready)
    // What came over the network: a file the browser had is counted at no bytes, and one it asked after at a few hundred.
    return page.evaluate(() => (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).map((r) => ({ path: new URL(r.name).pathname, sent: r.transferSize })))
  }
  const of = (all: { path: string; sent: number }[]) => all.filter((r) => isHashed(r.path))
  const first = of(await visit())
  expect(first.filter((r) => r.sent > 0).map((r) => plainName(r.path))).toEqual(expect.arrayContaining(['/app.js', '/land.js', '/style.css', '/ground.png', '/fonts/jersey-10.woff2']))
  await page.goto('about:blank')
  const second = of(await visit())
  expect(second.length).toBeGreaterThan(30)
  expect(second.filter((r) => r.sent > 0)).toEqual([])
})

// The plain name of a module hands on the page's own module. The tests of the whole suite lean on this: a second copy
// would have flags and a map of its own, and a test that set one would change nothing on the screen.
test('a module asked for by its plain name is the one the page runs', async ({ page }) => {
  const problems = await open(page, '/')
  const hashed = (await filesOf(page)).find((path) => plainName(path) === '/core.js')
  expect(await page.evaluate(async ([plain, own]) => {
    type Core = { DEBUG: object }
    const a = (await import(plain!)) as Core, b = (await import(own!)) as Core
    return a.DEBUG === b.DEBUG
  }, ['/core.js', hashed])).toBe(true)
  expect(problems).toEqual([])
})
