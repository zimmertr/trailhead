// What the site gives before the game runs, and what it costs: the link preview, the page of text written into
// index.html by the build, and the pixel fonts cut down to the letters the site uses.
import { expect, test } from '@playwright/test'
import { origin } from './support.ts'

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
