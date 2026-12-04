// The page round the canvas (round 8, L23 to L27): the card's button, the stop labels on a phone, the clock's
// button, photo mode and the release on the conditions board.
import { type Page, expect, test } from '@playwright/test'
import { open, origin } from './support.ts'

type Clock = { mode: string; t: number; speed: number }
const setClock = (page: Page, c: Partial<Clock>) => page.evaluate((c) => (window as unknown as { __api: { setClock: (c: Partial<Clock>) => void } }).__api.setClock(c), c)
// The clock's picture as the button shows it: sun or moon, how many pixels it has sunk, and the horizon.
const sky = (page: Page) => page.locator('#b-dusk .sky').evaluate((e) => ({ moon: e.classList.contains('moon'), sink: +(e as HTMLElement).style.getPropertyValue('--sink'), low: e.classList.contains('low') }))

// Round 8, L25: through the sunset the sun sinks under a horizon and the moon rises after it, the other way at
// sunrise. Held at Day or Dusk the button shows the whole picture, and under reduced motion it only ever jumps.
test('the clock button\'s sun sets and its moon rises with the world\'s clock, and is whole when held', async ({ page }) => {
  const problems = await open(page, '/?time=100')
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  // A fifth of the way into the 20 second sunset, then four fifths: half sunk, then the moon half up. The clock
  // all but stands still meanwhile, so a slow engine reads the same picture.
  await setClock(page, { t: 289, speed: 0.001 })
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 3, low: true })
  await setClock(page, { t: 301 })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 3, low: true })
  await setClock(page, { t: 330 })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  // Day held in the middle of the sunset: the whole sun. Dusk held: the whole moon.
  await setClock(page, { t: 293, mode: 'day' })
  await expect.poll(() => sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(problems).toEqual([])
})

test('under reduced motion the clock button jumps between the whole sun and the whole moon', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const problems = await open(page, '/?time=293')
  await page.waitForTimeout(500)
  expect(await sky(page)).toEqual({ moon: false, sink: 0, low: false })
  await setClock(page, { mode: 'dusk' })
  await expect.poll(() => sky(page)).toEqual({ moon: true, sink: 0, low: false })
  expect(problems).toEqual([])
  await page.close()
})

// Round 8, L23: on a small phone a tall card scrolls and its button stays at its foot, on a strip of the card's own
// paper, wood or watch face. One card of every kind that has a button, at the top of its scroll and at the end.
for (const [width, height] of [[320, 568], [375, 667]] as [number, number][]) {
  test(`on a phone ${width} by ${height} every kind of card keeps its button in view`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/')
    const kinds = await page.evaluate(async () => {
      const { W } = await import(new URL('./words.js', location.href).href) as { W: { CARDS: Record<string, { slug: string; title: string; kind: string; go?: string | null }>; PROJECTS: Record<string, { name: string }> } }
      const one: Record<string, [string, string]> = {}
      for (const c of Object.values(W.CARDS)) if (c.slug && c.go && !one[c.kind]) one[c.kind] = [c.slug, c.title]
      const [id, p] = Object.entries(W.PROJECTS)[0]
      one.project = ['sideproject-spires/' + id, p.name]
      return one
    })
    expect(Object.keys(kinds).sort()).toEqual(['guide', 'journal', 'map', 'project', 'rack', 'sign', 'summit', 'watch'])
    const misses: string[] = []
    for (const [kind, [slug, title]] of Object.entries(kinds)) {
      await page.goto(`${origin}/#${slug}`)
      await expect(page.locator('#card-title')).toHaveText(title, { timeout: 20_000 })
      await page.waitForTimeout(300)
      for (const end of [false, true]) {
        // In view: inside the window and the card's own box, and nothing else on top of its middle.
        const miss = await page.evaluate((end) => {
          const card = document.getElementById('card') as HTMLElement, go = document.getElementById('card-go') as HTMLElement
          card.scrollTop = end ? card.scrollHeight : 0
          const c = card.getBoundingClientRect(), b = go.getBoundingClientRect()
          if (b.top < Math.max(0, c.top) || b.bottom > Math.min(innerHeight, c.bottom) || b.left < c.left || b.right > c.right) return `out of view (${Math.round(b.top)} to ${Math.round(b.bottom)} in a card from ${Math.round(c.top)} to ${Math.round(c.bottom)})`
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
          return top && go.contains(top) ? '' : `covered by ${top ? top.tagName : 'nothing'}`
        }, end)
        if (miss) misses.push(`${kind} ${end ? 'scrolled to the end' : 'at the top'}: ${miss}`)
      }
    }
    expect(misses).toEqual([])
    expect(problems).toEqual([])
  })
}
