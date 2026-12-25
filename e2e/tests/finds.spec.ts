// The finds (round 8, K5): the kiosk's checklist, the site's own game. Each find is found the way a visitor finds
// it, and each says so in a toast with its name and the count, is kept in the browser, and is ticked on the board's
// checklist. The finds are TJ's (FINDS in content/game), so the names and the count are read from the game's table.
import { type Page, expect, test } from '@playwright/test'
import { open, info, spotOf, unfonted } from './support.ts'

type Api = { jumpTo: (n: string) => Promise<boolean>; scrub: (f: number) => void; scene: () => string; trigger: (n: string) => boolean; showPlace: (keys: string[]) => boolean; saw: () => Set<string>; found: () => Record<string, number> }
// The finds kept in the browser, by id.
const kept = async (page: Page) => Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('trailhead.found') ?? '{}')) as object)
// The toast for the nth find, in the game's own words.
const line = (page: Page, id: string, n: number) => page.evaluate(async ([path, k, m]) => {
  const { FINDS, UI } = (await import(path)) as { FINDS: Record<string, [string, string]>; UI: { found: (name: string, n: number, of: number) => string } }
  return UI.found(FINDS[k]![0], m, Object.keys(FINDS).length)
}, ['/content.js', id, n] as [string, string, number])
// The board's checklist ticks every find kept, by its name, in the table's order.
const ticked = async (page: Page) => page.evaluate(async ([path, ids]) => {
  const { FINDS } = (await import(path)) as { FINDS: Record<string, [string, string]> }
  return Object.keys(FINDS).filter((k) => ids.includes(k)).map((k) => FINDS[k]![0])
}, ['/content.js', await kept(page)] as [string, string[]])
// The find has just been found: its toast says so with the count, and it is kept.
async function toasted(page: Page, id: string, n: number) {
  await expect(page.locator('#toast')).toHaveText(await line(page, id, n), { timeout: 15_000 })
  expect(await kept(page)).toContain(id)
}
// Clicks what the scene draws for act until the find is kept: an animal that is moving, hiding or diving does not
// take the click, and a visitor tries again.
async function clickFor(page: Page, act: string, id: string, timeout = 20_000) {
  await expect(async () => {
    const spot = await spotOf(page, act)
    if (!spot) throw new Error(`nothing in view answers to ${act}`)
    await page.mouse.click(spot[0], spot[1])
    await expect.poll(async () => (await kept(page)).includes(id), { timeout: 1_500 }).toBe(true)
  }).toPass({ timeout })
}
// C opens the board, whose checklist ticks each find kept (C itself finds the kiosk).
async function checklist(page: Page) {
  await page.keyboard.press('KeyC')
  await expect(page.locator('#sheet .checks')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#sheet .checks li.got b')).toHaveText(await ticked(page))
}
const jump = async (page: Page, scene: string) => {
  expect(await page.evaluate((n) => (window.__api as unknown as Api).jumpTo(n), scene)).toBe(true)
  await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe(scene)
}
// Moves him along the scene he is in, a step at a time, until something there answers to act.
async function seek(page: Page, act: string) {
  const from = (await info(page))?.p ?? 0, scene = (await info(page))?.scene
  for (let k = 0; k < 60; k++) {
    await page.evaluate((f) => (window.__api as unknown as Api).scrub(f), from + k * 0.004)
    await page.waitForTimeout(150)
    if ((await info(page))?.scene !== scene) break
    if (await spotOf(page, act)) return
  }
  throw new Error(`nothing in the ${scene} answers to ${act}`)
}

// At the Trailhead: the two cats (Peevers bolts at the first click, and that click counts), the kiosk, the Dusk sky
// and an address that goes nowhere. The kiosk is found by opening the board and says nothing. Then the page opens
// again: the finds are kept, and what has been observed is not, since the board keeps that in memory only. The page
// opens again with the page of text up, which covers the view from the first frame, so nothing can be observed
// before the check. Round 8, K5.
test('the finds at the Trailhead: the cats, the kiosk, the Dusk sky and off route, kept across a visit', async ({ page }) => {
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await clickFor(page, 'cat:tortie', 'doot')
  await toasted(page, 'doot', 1)
  await clickFor(page, 'cat:nebel', 'peevers')
  await toasted(page, 'peevers', 2)
  await checklist(page)
  expect(await kept(page)).toContain('kiosk')
  await expect(page.locator('#toast')).not.toHaveText(await line(page, 'kiosk', 3))
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  // T goes from AUTO to Day, then to Dusk, and the sky's find comes once the light has turned.
  await page.keyboard.press('KeyT')
  await page.keyboard.press('KeyT')
  await toasted(page, 'dusk', 4)
  await page.evaluate(() => { location.hash = 'no-such-trail' })
  await toasted(page, 'offroute', 5)
  const before = (await kept(page)).sort()
  expect(await page.evaluate(() => (window.__api as unknown as Api).saw().size)).toBeGreaterThan(0)
  await page.goto('/?speed=1#page')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  expect((await kept(page)).sort()).toEqual(before)
  expect(Object.keys(await page.evaluate(() => (window.__api as unknown as Api).found())).sort()).toEqual(before)
  expect([...(await page.evaluate(() => [...(window.__api as unknown as Api).saw()]))]).toEqual([])
  expect(problems).toEqual([])
})

// The lake loop's lakeside: the marmot answers a click with its whistle, the water sends him out to the island when
// it is in view and BACK brings him in, and standing still for a minute of the scene's clock is a snack break.
// Round 8, K5.
test('the finds at the lakeside: the marmot, the swim to the island and a snack break', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?speed=8&route=lake')
  await jump(page, 'lakeside')
  await seek(page, 'marmot')
  await clickFor(page, 'marmot', 'marmot')
  await toasted(page, 'marmot', 1)
  await seek(page, 'swim')
  await clickFor(page, 'swim', 'swim')
  await toasted(page, 'swim', 2)
  await clickFor(page, 'back', 'swim')
  // A minute of the scene's clock is under eight seconds at eight times; he has to be back on the trail first.
  await expect.poll(async () => (await kept(page)).includes('snack'), { timeout: 30_000 }).toBe(true)
  await toasted(page, 'snack', 3)
  await checklist(page)
  expect(unfonted(problems)).toEqual([])
})

// The lake loop's forest: Sasquatch, started from the debug panel's button, is found once he has been in view for a
// moment, and standing still among the trees for a minute of the scene's clock is a snack break there too.
// Round 8, K5.
test('the finds in the forest: Sasquatch and a snack break', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?speed=8&route=lake')
  await jump(page, 'forest')
  // The button answers no while the window is still opening on the scene.
  await expect.poll(() => page.evaluate(() => (window.__api as unknown as Api).trigger('sasquatch')), { timeout: 5_000 }).toBe(true)
  await expect.poll(async () => (await kept(page)).includes('sasquatch'), { timeout: 15_000 }).toBe(true)
  await toasted(page, 'sasquatch', 1)
  await expect.poll(async () => (await kept(page)).includes('snack'), { timeout: 30_000 }).toBe(true)
  await toasted(page, 'snack', 2)
  await checklist(page)
  expect(unfonted(problems)).toEqual([])
})

// The pika in the larch basin's talus answers a click, and so does the tide pool on the beach at low water: tide=40
// starts the sea's clock just before low water, and the board's line for the tide takes the view there. Round 8, K5.
test('the finds of the pika and the tide pool', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?route=stack')
  await jump(page, 'larches')
  await seek(page, 'pika')
  await clickFor(page, 'pika', 'pika')
  await toasted(page, 'pika', 1)
  await page.goto('/?tide=40&arrive=0')
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 })
  await page.locator('#fork-x').click()
  expect(await page.evaluate(() => (window.__api as unknown as Api).showPlace(['tide']))).toBe(true)
  await clickFor(page, 'pool', 'tidepool', 30_000)
  await toasted(page, 'tidepool', 2)
  await checklist(page)
  expect(unfonted(problems)).toEqual([])
})

// The ferry on the sea (round 10, E16): its button sends the view along with it, a click on it sounds its horn, and that
// is the find. A second click sounds it again and finds nothing more.
test('the find of the ferry, whose horn sounds at a click', async ({ page }) => {
  const problems = await open(page, '/?homes=0&arrive=0')
  await page.locator('#fork-x').click()
  const ms = await page.evaluate(() => (window.__api as unknown as { showEvent: (id: string) => number }).showEvent('ferry'))
  await page.waitForTimeout(ms)
  const horns = () => page.evaluate(() => (window as unknown as { __sfx: string[] }).__sfx.filter((n) => n === 'horn').length)
  // It also sounds by itself as it passes the flats, so the click is told by the horn that comes with the find.
  expect(await kept(page)).not.toContain('ferry')
  await clickFor(page, 'ferry', 'ferry')
  const once = await horns()
  expect(once).toBeGreaterThan(0)
  await toasted(page, 'ferry', 1)
  await page.waitForTimeout(2000)
  const spot = await spotOf(page, 'ferry')
  if (!spot) throw new Error('the ferry is not in view')
  await page.mouse.click(spot[0], spot[1])
  await expect.poll(horns, { timeout: 3_000 }).toBeGreaterThan(once)
  expect((await kept(page)).filter((k) => k === 'ferry')).toHaveLength(1)
  await checklist(page)
  expect(problems).toEqual([])
})

// The six summits each have something on top that answers a click once he stands there with its card up: the
// binoculars, the bird and the rest. The cairn on Kubernetes-Manifests takes one stone a visit: its count, kept
// in the browser, goes up by one at the first click and not at the second, and by one again on the next visit.
// Round 8, K5.
test('the finds on the six summits, and the cairn that takes a stone a visit', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?speed=8')
  const order = await page.evaluate(async (path) => ((await import(path)) as { SPIRE_ORDER: string[] }).SPIRE_ORDER, '/content.js')
  const cairn = () => page.evaluate(() => localStorage.getItem('trailhead.cairn'))
  const summit = async (id: string) => {
    await page.evaluate((s) => { location.hash = `sideproject-spires/${s}` }, id)
    await expect.poll(async () => (await info(page))?.route, { timeout: 15_000 }).toBe(`spire:${id}`)
    await expect(page.locator('#card')).toBeVisible({ timeout: 15_000 })
  }
  let n = 0
  for (const id of order) {
    await summit(id)
    if (id === 'kubernetes-manifests') expect(await cairn()).toBeNull()
    await clickFor(page, 'egg', `egg:${id}`)
    await toasted(page, `egg:${id}`, ++n)
    if (id !== 'kubernetes-manifests') continue
    // The cairn: one stone at the first click of the visit. Once the stone is set (2.4 s of the scene's clock,
    // which the page does not report, so the test waits it out) a second click pats the cairn and adds none.
    expect(await cairn()).toBe('1')
    await page.waitForTimeout(1000)
    const spot = await spotOf(page, 'egg')
    expect(spot).not.toBeNull()
    await page.mouse.click(spot![0], spot![1])
    await page.waitForTimeout(500)
    expect(await cairn()).toBe('1')
  }
  // The next visit to that summit sets another stone.
  await summit(order.find((id) => id !== 'kubernetes-manifests')!)
  await summit('kubernetes-manifests')
  await expect(async () => {
    const spot = await spotOf(page, 'egg')
    if (!spot) throw new Error('nothing in view answers to egg')
    await page.mouse.click(spot[0], spot[1])
    await expect.poll(cairn, { timeout: 1_500 }).toBe('2')
  }).toPass({ timeout: 20_000 })
  await checklist(page)
  expect(problems).toEqual([])
})
