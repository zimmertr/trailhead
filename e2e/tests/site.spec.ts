// What the site gives before the game runs, and what it costs: the link preview, the page of text written into
// index.html by the build, and the pixel fonts cut down to the letters the site uses.
import { expect, test } from '@playwright/test'
import { origin, open } from './support.ts'

const meta = (html: string, key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`).exec(html)?.[1]

test("the link preview names a picture of 1200 by 630 that is served, and the page's own words", async ({ request }) => {
  const html = await (await request.get(`${origin}/`)).text()
  const description = meta(html, 'description')
  expect(description).toMatch(/^TJ Zimmerman is /)
  expect(meta(html, 'og:title')).toBe('TJ Zimmerman')
  expect(meta(html, 'og:description')).toBe(description)
  expect(meta(html, 'twitter:card')).toBe('summary_large_image')
  // The picture's description is the canvas's, since the picture is the opening view.
  const alt = /<canvas id="c" aria-label="([^"]+)"/.exec(html)?.[1]
  expect(meta(html, 'og:image:alt')).toBe(alt)
  expect(meta(html, 'twitter:image:alt')).toBe(alt)
  // A crawler wants absolute addresses. The image's are the site's own (SITE_URL), so the path is fetched here.
  const image = new URL(meta(html, 'og:image') ?? '')
  expect(image.protocol).toBe('https:')
  expect(meta(html, 'og:url')).toBe(`${image.origin}/`)
  const png = await request.get(origin + image.pathname)
  expect(png.status()).toBe(200)
  expect(png.headers()['content-type']).toBe('image/png')
  const body = await png.body()
  expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([1200, 630])
  expect([meta(html, 'og:image:width'), meta(html, 'og:image:height')]).toEqual(['1200', '630'])
  expect(body.length).toBeLessThan(300_000)
})

test('the page of text is in the HTML before any script runs', async ({ request }) => {
  const html = await (await request.get(`${origin}/`)).text()
  const plain = /<main id="plain" tabindex="-1" hidden>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? ''
  expect(plain).toContain('<h1>TJ Zimmerman</h1>')
  for (const heading of ['Who TJ is', 'A personal note', 'Platform Engineering', 'Bluebird Forecast', 'Kubernetes-Manifests']) expect(plain).toContain(`<h3>${heading}</h3>`)
  expect(plain).toContain('href="https://github.com/zimmertr/bluebird"')
})

test('without script the page of text is the page', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(`${origin}/`)
  await expect(page.locator('#plain')).toBeVisible()
  await expect(page.locator('#plain h1')).toHaveText('TJ Zimmerman')
  await expect(page.locator('#plain h3', { hasText: 'Bluebird Forecast' })).toBeVisible()
  // Nothing that needs the game is left on the screen: not the canvas, not the line that says it is drawing.
  await expect(page.locator('canvas#c')).toBeHidden()
  await expect(page.locator('#status')).toBeHidden()
  await expect(page.locator('#top')).toBeHidden()
  await context.close()
})

test('with script the page of text waits until it is asked for, and then says what the HTML says', async ({ page }) => {
  const problems = await open(page, '/')
  await expect(page.locator('#plain')).toBeHidden()
  await expect(page.locator('canvas#c')).toBeVisible()
  await page.locator('#b-page').click()
  await expect(page.locator('#plain')).toBeVisible()
  await expect(page.locator('#plain .band button')).toBeFocused()
  // The build and the browser write it with the same code, so the two match but for what only the browser has:
  // the way back to the world and the picture of the map.
  const [built, shown] = await page.evaluate(async () => {
    const doc = new DOMParser().parseFromString(await (await fetch('/')).text(), 'text/html')
    const strip = (from: Element | null) => { const copy = from?.cloneNode(true) as Element; copy.querySelectorAll('.band button, canvas').forEach((n) => n.remove()); return copy.innerHTML }
    return [strip(doc.getElementById('plain')), strip(document.getElementById('plain'))]
  })
  expect(built.length).toBeGreaterThan(5000)
  expect(shown).toBe(built)
  expect(problems).toEqual([])
})
