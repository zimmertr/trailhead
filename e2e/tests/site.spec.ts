// What the site gives before the game runs, and what it costs: the link preview, the page of text written into
// index.html by the build, and the pixel fonts cut down to the letters the site uses.
import { type Page, expect, test } from '@playwright/test'
import { origin, open } from './support.ts'

const meta = (html: string, key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`).exec(html)?.[1]

test("the link preview names a picture of 1200 by 630 that is served, and the page's own words", async ({ request }) => {
  const html = await (await request.get(`${origin}/`)).text()
  const description = meta(html, 'description')
  expect(description).toMatch(/^TJ Zimmerman is /)
  expect(meta(html, 'og:title')).toBe('TJ Zimmerman')
  expect(meta(html, 'og:description')).toBe(description)
  expect(meta(html, 'twitter:card')).toBe('summary_large_image')
  // The picture's description is the canvas's, since the picture is the opening view: the text inside the canvas,
  // which is the world's landmark (round 9, F4).
  const alt = /<canvas id="c"[^>]*><p>([^<]+)<\/p><\/canvas>/.exec(html)?.[1]
  expect(alt).toMatch(/mountain world/)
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

// Every address names itself (round 10, B2): a crawler that asks for a place gets that place's title, sentence and
// picture, with the game and the page of text under them as at /. The words are the cards' own.
const PLACES = [
  { path: '/reflection-lake/who', title: 'Who TJ is', starts: 'TJ Zimmerman is a principal platform engineer', alt: 'Reflection Lake', picture: '/previews/reflection-lake/who.png' },
  { path: '/proficiency-peak', title: 'Proficiency Peak', starts: 'Climb Proficiency Peak', alt: 'Proficiency Peak', picture: '/previews/proficiency-peak.png' },
  { path: '/sideproject-spires/bluebird', title: 'Bluebird Forecast', starts: 'The weather window finder.', alt: 'On the summit: a weather station', picture: '/previews/sideproject-spires/bluebird.png' },
  { path: '/page', title: 'Read as a page', starts: 'TJ Zimmerman is a principal platform engineer', alt: /mountain world/, picture: '/preview.png' },
]
for (const { path, title, starts, alt, picture } of PLACES) {
  test(`the link preview of ${path} is that address's own`, async ({ request }) => {
    const html = await (await request.get(origin + path)).text()
    expect(/<title>([^<]*)<\/title>/.exec(html)?.[1]).toBe(`${title} | TJ Zimmerman`)
    expect(meta(html, 'og:title')).toBe(title)
    expect(meta(html, 'og:site_name')).toBe('TJ Zimmerman')
    expect(meta(html, 'og:description')).toMatch(new RegExp(`^${starts}`))
    expect(meta(html, 'description')).toBe(meta(html, 'og:description'))
    for (const key of ['og:image:alt', 'twitter:image:alt']) if (typeof alt === 'string') expect(meta(html, key)).toBe(alt); else expect(meta(html, key)).toMatch(alt)
    const url = new URL(meta(html, 'og:url') ?? '')
    expect(url.pathname).toBe(path)
    expect(/<link rel="canonical" href="([^"]*)">/.exec(html)?.[1]).toBe(url.href)
    expect(meta(html, 'og:image')).toBe(url.origin + picture)
    const png = await request.get(origin + picture)
    expect([png.status(), png.headers()['content-type']]).toEqual([200, 'image/png'])
    // Under its own head it is the page every address has.
    const home = await (await request.get(`${origin}/`)).text()
    expect(html.slice(html.indexOf('</head>'))).toBe(home.slice(home.indexOf('</head>')))
  })
}

test('the stylesheets are served without their comments', async ({ request }) => {
  // web/build.mjs takes them out, so a comment in web/www/style.css costs the stylesheet's budget nothing (round 10, A1).
  for (const name of ['style.css', 'noscript.css']) {
    const css = await (await request.get(`${origin}/${name}`)).text()
    expect(css, name).not.toContain('/*')
    expect(css, name).not.toMatch(/\n\s*\n/)
    expect(css, name).toContain('{')
  }
  // What a comment must not take with it: the first rule after the file's opening comment, and a quoted string.
  const css = await (await request.get(`${origin}/style.css`)).text()
  expect(css).toMatch(/^@font-face \{ font-family: 'Jersey 10';/)
  expect(css).toContain('canvas#c[style*="pointer"]')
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

test('with script the page of text waits until it is asked for, and then says what the HTML says, each release counted by the visitor\'s clock', async ({ page }) => {
  // The HTML is built once and served until the next build, so it gives each release by its date, and the browser
  // says how long ago that was by its own clock (round 8, N4). This test once failed when its run crossed midnight
  // UTC, with the build's count a day behind the browser's; now the clock is set on purpose to two seconds before a
  // midnight ten days after the newest release, and moved across it. The clock is held there, not left to run: on a
  // slow runner the page took more than two seconds to open, and a running clock had crossed midnight by the first read.
  const words = await (await page.request.get(`${origin}/words.js`)).text()
  const newest = [...words.matchAll(/"released": "(\d{4}-\d\d-\d\d)"/g)].map((m) => m[1]).sort().at(-1)
  expect(newest, 'a project with a release').toBeTruthy()
  const midnight = Date.parse(`${newest}T00:00:00Z`) + 11 * 86_400_000
  await page.clock.setFixedTime(midnight - 2000)
  const problems = await open(page, '/')
  await expect(page.locator('#plain')).toBeHidden()
  await expect(page.locator('canvas#c')).toBeVisible()
  // The build and the browser write it with the same code, so the two match but for what only the browser has:
  // the way back to the world, the picture of the map, and how long ago each release was, where the HTML has its date.
  const read = async () => {
    await page.locator('#b-page').click()
    await expect(page.locator('#plain')).toBeVisible()
    await expect(page.locator('#plain .band button')).toBeFocused()
    const seen = await page.evaluate(async () => {
      const doc = new DOMParser().parseFromString(await (await fetch('/')).text(), 'text/html')
      const strip = (from: Element | null) => { const copy = from?.cloneNode(true) as Element; copy.querySelectorAll('.band button, canvas').forEach((n) => n.remove()); return copy.innerHTML }
      return { built: strip(doc.getElementById('plain')), shown: strip(document.getElementById('plain')) }
    })
    await page.keyboard.press('Escape')
    await expect(page.locator('#plain')).toBeHidden()
    return seen
  }
  const { built, shown: before } = await read()
  expect(built.length).toBeGreaterThan(5000)
  // The newest release counted to the day; any older one only said as a count, which is ago()'s own test to hold.
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const counted = (n: number) => new RegExp(`^${built.split(/released (\d{4}-\d\d-\d\d)/).map((part, i) => (i % 2 === 0 ? esc(part) : part === newest ? `released ${n} days ago` : 'released (?:today|yesterday|[^,<]+ ago)')).join('')}$`)
  expect(before).toMatch(counted(10))
  await page.clock.setFixedTime(midnight + 2000)
  const { shown: after } = await read()
  expect(after).toMatch(counted(11))
  expect(built).not.toMatch(/released (today|yesterday|\d+ \w+ ago)/)
  expect(built).toContain(`released ${newest}`)
  // And it gives the numbers it was built with by the date they were read (round 10, B10).
  expect(built.match(/Read from GitHub on \d{4}-\d\d-\d\d</g)).toHaveLength(6)
  expect(built.match(/Read from GitHub/g)).toHaveLength(6)
  expect(problems).toEqual([])
})

// Each pixel font and a line the page sets in it.
const FONTS = [
  { family: 'Jersey 10', line: '#intro' },
  { family: 'Jersey 15', line: '#fork h1' },
  { family: 'Tiny5', line: '#signs .plank small' },
  { family: 'Silkscreen', line: '#signs .plank > span > span:not(.where)' },
]

// How `text` measures in `family` with two different faces behind it, and in a fallback alone. A letter the
// font lacks is drawn by the face behind it, so the first two match only when the font draws every letter, and
// the third differs when the font has loaded at all. The faces behind are the register's handwriting, which the
// site serves whole and which differ from each other in every letter (the engines' own generic faces do not).
const widths = (page: Page, family: string, texts: string[]) => page.evaluate(async ({ family, texts }) => {
  await Promise.all(['Caveat', 'Patrick Hand'].map((f) => document.fonts.load(`20px "${f}"`, texts.join(''))))
  const g = document.createElement('canvas').getContext('2d')
  const width = (font: string, text: string) => { if (!g) return NaN; g.font = font; return g.measureText(text).width }
  return texts.map((text) => [width(`20px "${family}", "Caveat"`, text), width(`20px "${family}", "Patrick Hand"`, text), width('20px monospace', text)])
}, { family, texts })

for (const { family, line } of FONTS) {
  test(`${family} loads and the page's line in it is drawn in it`, async ({ page, browserName }) => {
    const problems = await open(page, '/')
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate((family) => Array.from(document.fonts).some((f) => f.family.replace(/"/g, '') === family && f.status === 'loaded'), family)).toBe(true)
    const el = page.locator(line).first()
    await expect(el).toBeVisible()
    expect(await el.evaluate((n) => getComputedStyle(n).fontFamily.split(',')[0]?.replace(/["']/g, '').trim())).toBe(family)
    const [[oneBehind, otherBehind, fallback] = []] = await widths(page, family, [await el.innerText()])
    expect(oneBehind).toBe(otherBehind)
    expect(oneBehind).not.toBe(fallback)
    // Chromium can say which face drew each glyph of a node, which settles it.
    if (browserName === 'chromium') {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
      const { root } = await cdp.send('DOM.getDocument')
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: line })
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
      expect(fonts.map((f) => f.familyName)).toEqual([family])
    }
    expect(problems).toEqual([])
  })
}

// A font the first view uses and the page does not preload is asked for only once the sign is laid out: on a slow
// connection the sign stood in the fallback face for most of a second. One it preloads and does not use holds the
// others up. So the page preloads the faces of the first view's own text (the top bar, the junction sign and the
// route bar) and no others (round 10, B6).
test("the page preloads the fonts of the first view's text, and no others", async ({ page }) => {
  const problems = await open(page, '/')
  const { preloaded, used } = await page.evaluate(() => {
    const family = (s: string) => s.split(',')[0]!.replace(/["']/g, '').trim()
    const files = new Map<string, string>()
    for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) if (rule instanceof CSSFontFaceRule) files.set(/fonts\/[\w-]+\.woff2/.exec(rule.cssText)?.[0] ?? '', family(rule.style.getPropertyValue('font-family')))
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]')].map((l) => files.get(/fonts\/[\w-]+\.woff2/.exec(l.href)?.[0] ?? '') ?? `no face for ${l.getAttribute('href')}`)
    const drawn = [...document.querySelectorAll('#top *, #fork *, #bar *')].filter((n) => n.getClientRects().length > 0 && [...n.childNodes].some((c) => c.nodeType === Node.TEXT_NODE && c.textContent?.trim()))
    return { preloaded: links.sort(), used: [...new Set(drawn.map((n) => family(getComputedStyle(n).fontFamily)))].sort() }
  })
  expect(used.length).toBeGreaterThan(0)
  expect(preloaded).toEqual(used)
  expect(problems).toEqual([])
})

test("every letter of the site's words is drawn by each pixel font", async ({ page }) => {
  const problems = await open(page, '/')
  await page.evaluate(() => document.fonts.ready)
  const letters = await page.evaluate(async () => {
    const words = '/words.js'
    const { W } = await import(words) as { W: unknown }
    const all = new Set<string>()
    const walk = (v: unknown): void => { if (typeof v === 'string') for (const c of v) all.add(c); else if (v && typeof v === 'object') Object.values(v).forEach(walk) }
    walk(W)
    return [...all].filter((c) => c.codePointAt(0)! >= 0x20).join('')
  })
  expect(letters.length).toBeGreaterThan(80)
  for (const { family } of FONTS) {
    await page.evaluate(({ family, letters }) => document.fonts.load(`20px "${family}"`, letters), { family, letters })
    const each = await widths(page, family, [...letters])
    expect([...letters].filter((_, i) => each[i]?.[0] !== each[i]?.[1]), `${family} lacks these`).toEqual([])
  }
  expect(problems).toEqual([])
})
