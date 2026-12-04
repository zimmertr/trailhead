// The page of text and the project cards (round 8, K1): the page and its old address, the
// keyboard, the cards' numbers with the API up or down, axe, and the way back from a broken world.
import { type Route, expect, test } from '@playwright/test'
import { origin, LIVE, open, axe, found, watch } from './support.ts'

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

// When the API is down, the card keeps the numbers baked into the game (Bluebird Forecast's release in
// content/game/sideproject-spires.yaml) and nothing throws (round 6, K4). The browser's own line about a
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
