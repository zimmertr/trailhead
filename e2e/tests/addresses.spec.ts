// The site's addresses (round 10, B1; record 0013): a path for every place, the #names of earlier rounds, Back and
// Forward, an address that goes nowhere, and the game in a plain folder, where only a #name reaches it.
import { fileURLToPath } from 'node:url'
import { type Page, expect, test } from '@playwright/test'
import { origin, info, jump, open, plainName } from './support.ts'

const address = (page: Page) => page.evaluate(() => location.pathname + location.hash)
const title = (page: Page) => page.locator('#card-title')
const route = async (page: Page) => (await info(page))?.route
// The table the game and the build both read, from the game itself.
type To = { route?: string; id?: string; panel?: string }
const table = (page: Page) => page.evaluate(async (path) => [...((await import(path)) as { ADDRESSES: Map<string, To> }).ADDRESSES], '/addresses.js')

// Two folders down from the root, where a file named beside the page would not be there: the fonts, the pointer, the
// modules and the bake come with the page, and the board's version.json when it opens.
test('a place opens from its path, with every file the page needs', async ({ page }) => {
  const problems = await open(page, '/reflection-lake/who')
  await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
  await expect(title(page)).toHaveText('Who TJ is')
  expect(await address(page)).toBe('/reflection-lake/who')
  expect((await info(page))?.baked, 'the map came from the bake').toBe(true)
  await page.evaluate(() => document.fonts.ready)
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet .board dd').first()).toContainText('0.0.0-ci', { timeout: 20_000 })
  expect(problems).toEqual([])
})

// The lake's code is fetched ahead by its file names (AHEAD in pixel.js), from whatever address he has got to by then.
test('the code fetched ahead is found from a place two folders down', async ({ page }) => {
  const problems = await open(page, '/')
  await jump(page, 'proficiency-peak/summit')
  await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
  expect(await address(page)).toBe('/proficiency-peak/summit')
  await page.mouse.move(700, 300)
  await expect.poll(async () => (await page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname))).map(plainName), { timeout: 10_000 }).toEqual(expect.arrayContaining(['/forest.js', '/lakeside.js']))
  expect(problems).toEqual([])
})

test('every address in the table is served, and its document nowhere else', async ({ page, request }) => {
  await open(page, '/')
  const all = (await table(page)).map(([slug]) => slug)
  // Each card and summit, the three places (the Spires' is base camp's card too), and the five panels.
  for (const slug of ['reflection-lake', 'reflection-lake/a-personal-note', 'proficiency-peak/summit', 'sideproject-spires', 'sideproject-spires/kubernetes-manifests', 'register', 'kiosk', 'map', 'keys', 'page']) expect(all).toContain(slug)
  for (const slug of all) {
    expect((await request.get(`${origin}/${slug}`)).status(), slug).toBe(200)
    expect((await request.get(`${origin}/pages/${slug}.html`)).status(), `pages/${slug}.html`).toBe(404)
  }
})

// Every #name works for good. The path takes its place in the history, so one Back leaves it.
test('a #name opens its place on the site, and the address shows the path in its place', async ({ page }) => {
  await page.goto(`${origin}/version.json`)
  const problems = await open(page, '/#sideproject-spires/bluebird')
  await expect(title(page)).toHaveText('Bluebird Forecast', { timeout: 20_000 })
  expect(await address(page)).toBe('/sideproject-spires/bluebird')
  await page.goBack()
  expect(new URL(page.url()).pathname).toBe('/version.json')
  // Round 3's name for it, from a page that already has a path.
  await page.goForward()
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await jump(page, 'the-stack/summit')
  await expect(title(page)).toHaveText('The top of Proficiency Peak', { timeout: 20_000 })
  expect(await address(page)).toBe('/proficiency-peak/summit')
  expect(problems).toEqual([])
})

test('Back and Forward go between the places he was sent to', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  const pick = async (name: string) => { await page.keyboard.press('KeyM'); await page.locator('#sheet .key button', { hasText: name }).click(); await expect(title(page)).toHaveText(name, { timeout: 20_000 }) }
  await pick('Who TJ is')
  expect(await address(page)).toBe('/reflection-lake/who')
  await pick('Bluebird Forecast')
  expect(await address(page)).toBe('/sideproject-spires/bluebird')
  await page.goBack()
  await expect(title(page)).toHaveText('Who TJ is', { timeout: 20_000 })
  expect(await address(page)).toBe('/reflection-lake/who')
  await page.goForward()
  await expect(title(page)).toHaveText('Bluebird Forecast', { timeout: 20_000 })
  expect(await address(page)).toBe('/sideproject-spires/bluebird')
  // The tab's title goes with him (round 10, B2), since each address's document has its own.
  await expect(page).toHaveTitle('Bluebird Forecast | TJ Zimmerman')
  await page.goBack()
  await expect(page).toHaveTitle('Who TJ is | TJ Zimmerman')
  await page.goBack()
  await expect(page.locator('#card')).toBeHidden()
  await expect.poll(() => route(page), { timeout: 20_000 }).toBe('lake')
  expect(await address(page)).toBe('/')
  await expect(page).toHaveTitle('TJ Zimmerman')
  expect(problems).toEqual([])
})

// The address stays as it was asked for, so a visitor can see what was wrong with it and Back goes on to where he came
// from. The page used to put him at the Trailhead's address over it, and Back only ever came to the off-route card
// again. The second address is not an encoded letter, which once stopped the whole page.
for (const path of ['/nowhere/at-all', '/#%']) {
  test(`${path} is off route, and Back leaves it`, async ({ page }) => {
    await page.goto(`${origin}/version.json`)
    const problems = await open(page, path)
    await expect(title(page)).toHaveText('Off route', { timeout: 20_000 })
    expect(await route(page)).toBe('off-route')
    expect(await address(page)).toBe(path)
    // The server says so too, and the page around that answer is whole.
    expect(problems.filter((p) => !p.includes('404'))).toEqual([])
    expect(problems.some((p) => p === `404: ${path}`)).toBe(!path.includes('#'))
    await page.locator('#card-go').click()
    await expect.poll(() => route(page), { timeout: 20_000 }).toBe('lake')
    expect(await address(page)).toBe('/')
    await page.goBack()
    await expect(title(page)).toHaveText('Off route', { timeout: 20_000 })
    await page.goBack()
    expect(new URL(page.url()).pathname).toBe('/version.json')
  })
}

// Round 10, B3: the page of text has one address, and its Back returns to where he was however it was come to. Before,
// #/page left the page of text and the address stayed at #/page, and #page asked for at a card, or come to again with
// the browser's Forward, left him at the Trailhead with the card gone.
for (const form of ['page', '/page', 'plain']) {
  test(`#${form} is the page of text at /page, and Back returns to where he was`, async ({ page }) => {
    const problems = await open(page, '/reflection-lake/who')
    const plain = page.locator('#plain'), back = page.locator('#plain .band button')
    const atTheCard = async () => {
      await expect(plain).toBeHidden()
      await expect(title(page)).toHaveText('Who TJ is')
      await expect(page.locator('#card')).toBeVisible()
      expect(await route(page)).toBe('lake')
      expect(await address(page)).toBe('/reflection-lake/who')
    }
    await expect(page.locator('#card')).toBeVisible({ timeout: 20_000 })
    await jump(page, form)
    await expect(plain).toBeVisible()
    expect(await address(page)).toBe('/page')
    await back.click()
    await atTheCard()
    // The browser's Back goes over the page of text again and then to the card, and its Forward to the page of text.
    await page.goBack()
    await expect(plain).toBeVisible()
    await page.goBack()
    await atTheCard()
    await page.goForward()
    await expect(plain).toBeVisible()
    expect(await address(page)).toBe('/page')
    await back.click()
    await atTheCard()
    // A visit that starts on it was nowhere before, so its Back goes to the Trailhead.
    await page.goto(`${origin}/version.json`)
    await page.goto(`${origin}/#${form}`)
    await expect(plain).toBeVisible({ timeout: 20_000 })
    expect(await address(page)).toBe('/page')
    await back.click()
    await expect(plain).toBeHidden()
    await expect.poll(() => address(page)).toBe('/')
    expect(await route(page)).toBe('lake')
    await expect(page.locator('#card')).toBeHidden()
    expect(problems).toEqual([])
  })
}

// The artifact and the render tools serve web/www as it is written, from a folder whose address the game cannot know,
// and only a #name reaches it there. This serves those files, not the image's, the same way.
test('in a plain folder the game opens and writes #names', async ({ page }) => {
  const www = fileURLToPath(new URL('../../web/www/', import.meta.url)), folder = '/some/folder/'
  await page.route(`${origin}${folder}**`, (r) => {
    const file = new URL(r.request().url()).pathname.slice(folder.length)
    return file === 'version.json' ? r.fulfill({ status: 200, json: {} }) : r.fulfill({ path: www + (file || 'index.html') })
  })
  const problems = await open(page, `${folder}#reflection-lake/who`)
  await expect(title(page)).toHaveText('Who TJ is', { timeout: 20_000 })
  expect(await address(page)).toBe(`${folder}#reflection-lake/who`)
  await page.keyboard.press('KeyM')
  await page.locator('#sheet .key button', { hasText: 'Bluebird Forecast' }).click()
  await expect(title(page)).toHaveText('Bluebird Forecast', { timeout: 20_000 })
  expect(await address(page)).toBe(`${folder}#sideproject-spires/bluebird`)
  await page.goBack()
  await expect(title(page)).toHaveText('Who TJ is', { timeout: 20_000 })
  await jump(page, 'about-lake/who')
  await expect.poll(() => address(page)).toBe(`${folder}#reflection-lake/who`)
  await jump(page, 'no-such-trail')
  await expect(title(page)).toHaveText('Off route', { timeout: 20_000 })
  await page.locator('#card-go').click()
  await expect.poll(() => address(page), { timeout: 20_000 }).toBe(folder)
  expect(problems).toEqual([])
})
