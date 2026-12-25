// The forest's trails on the route bar and on the trail map (round 10, I6), and the two names lettered on that map (I12).
import { type Page, expect, test } from '@playwright/test'
import { open, toTrail, unfonted } from './support.ts'

type Sign = { left: { trail: string }; right: { trail: string } }
type Map6 = {
  __api: {
    network: () => { name: string; ran: boolean; line: [number, number][] }[]; mapDots: () => Promise<{ id: string; x: number; y: number }[]>; mapFrame: () => { x: number; y: number; w: number; h: number }
    toTrail: (name: string, u: number) => Promise<boolean>; sign: () => Sign | null; choose: (side: string) => boolean; stretch: () => { trail: string; from: number; to: number } | null; stops: () => { id: string; at: number }[]; progress: () => number; setClock: (c: { mode: string }) => void
  }
}
const trailNames = (page: Page) => page.evaluate(async (path) => ((await import(path)) as { NAMES: { forest: { trails: Record<string, string> } } }).NAMES.forest.trails, '/content.js')
const openMap = async (page: Page) => { await page.keyboard.press('KeyM'); await expect(page.locator('#sheet .mapbox .dot').first()).toBeVisible() }
const shutMap = async (page: Page) => { await page.keyboard.press('Escape'); await expect(page.locator('#sheet')).toBeHidden() }

// The rows the network is drawn from (WAYS in pixel.js) follow the trails themselves: each trail has a line, it ends
// where the trails on its sign's two arms begin (or comes back onto the Trail In), and one with no sign ends at the lake.
test('the trail map has a line for every trail of the forest, joined as the signs join them', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  const names = Object.keys(await trailNames(page))
  const got = await page.evaluate(async (names) => {
    const a = (window as unknown as Map6).__api, off: string[] = [], line = Object.fromEntries(a.network().map((n) => [n.name, n.line]))
    const far = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]), end = (n: string) => line[n]![line[n]!.length - 1]!, ends = (n: string) => [line[n]![0]!, end(n)]
    // The lake's end of the network: of all the ends, the one nearest the first dot on the shore.
    const shore =(await a.mapDots()).find((d) => d.id === 'mountains')!, lake = Object.values(line).map((l) => l[l.length - 1]!).sort((p, q) => far(p, [shore.x, shore.y]) - far(q, [shore.x, shore.y]))[0]!
    for (const name of names) {
      if (!line[name]) { off.push(`${name} has no line`); continue }
      if (!await a.toTrail(name, 1)) { off.push(`${name} cannot be reached`); continue }
      // The window closes on the last trail before he is on this one.
      while (a.stretch()?.trail !== name) await new Promise((r) => { requestAnimationFrame(r) })
      const s = a.sign()
      // A trail with more to it than its first leg does not end at the sign: Infinite Loop comes back onto the Trail In
      // short of it, and a spur is out and back.
      if (a.stretch()!.to > a.progress() + 1e-6) { if (name === 'loop' && Math.min(...line.in!.map((p) => far(p, end(name)))) > 3) off.push(`${name} does not come back onto the Trail In`) }
      else if (!s) { if (far(end(name), lake) > 2) off.push(`${name} does not end at the lake`) }
      // A trail may be met from either of its ends, so it is enough that the two lines have an end in common.
      else for (const t of [s.left.trail, s.right.trail]) if (!ends(name).some((p) => ends(t).some((q) => far(p, q) < 2))) off.push(`${t} does not meet ${name} at its sign`)
    }
    const who = (await a.mapDots()).find((d) => d.id === 'who')!
    return { off, extra: a.network().filter((n) => !names.includes(n.name)).length, who: Math.min(...line.in!.map((p) => far(p, [who.x, who.y]))) }
  }, names)
  expect(got.off).toEqual([])
  expect(got.extra).toBe(0)
  expect(got.who, 'the About TJ dot is on the Trail In').toBeLessThan(2)
  expect(unfonted(problems)).toEqual([])
})

// How much of each trail's line on the open sheet is in the lake's ink, and how much in the dashes' colour. The light is
// held at Day so the colours are exact.
const inked = (page: Page) => page.evaluate(async () => {
  const { DAY, R } = (await import(new URL('./core.js', location.origin).href)) as { DAY: number[][]; R: Record<string, number[]> }
  const a = (window as unknown as Map6).__api, F = a.mapFrame(), map = document.querySelector('#sheet .mapbox canvas') as HTMLCanvasElement
  // Read through a copy made for reading, as phones.spec.ts does.
  const copy = Object.assign(document.createElement('canvas'), { width: map.width, height: map.height }), g = copy.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
  g.drawImage(map, 0, 0)
  const share = (line: [number, number][], c: number[]) => line.filter(([x, y]) => [...g.getImageData(Math.round(x - F.x), Math.round(y - F.y), 1, 1).data.slice(0, 3)].join() === c.join()).length / line.length
  return Object.fromEntries(a.network().map((n) => [n.name, { ink: share(n.line, DAY[R.red![1]!]!), dash: share(n.line, DAY[R.dirt![4]!]!) }]))
})
test('the trail map draws the forest as dashed trails and inks the ones run this visit', async ({ page }) => {
  const problems = await open(page, '/?arrive=0'), names = await trailNames(page)
  await page.evaluate(() => { (window as unknown as Map6).__api.setClock({ mode: 'day' }) })
  await openMap(page)
  for (const [name, { ink, dash }] of Object.entries(await inked(page))) { expect(ink, name).toBeLessThan(0.02); expect(dash, name).toBeGreaterThan(0.5) }
  const listed = () => page.locator('.key .trails li').evaluateAll((ls) => ls.map((l) => [l.querySelector('span')!.textContent, l.querySelector('small') !== null]))
  const first = await listed()
  expect(first.map(([n]) => n).sort()).toEqual(Object.values(names).sort())
  expect(first.filter(([, ran]) => ran)).toEqual([])
  await shutMap(page)
  // He runs the Trail In and then Cache Creek.
  await toTrail(page, 'in', 1)
  await expect(page.locator('#arms')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#trail')).toHaveText(names.creek!)
  await openMap(page)
  const now = await inked(page)
  for (const name of ['in', 'creek']) expect(now[name]!.ink, name).toBeGreaterThan(0.95)
  for (const name of ['happy', 'falls', 'loop']) { expect(now[name]!.ink, name).toBeLessThan(0.1); expect(now[name]!.dash, name).toBeGreaterThan(0.4) }
  expect((await listed()).filter(([, ran]) => ran).map(([n]) => n).sort()).toEqual([names.creek, names.in].sort())
  expect(unfonted(problems)).toEqual([])
})

// The bar names the trail he is on under its own stretch, whole, inside the bar and clear of the stops' names, at every
// size of window, with the longest name a trail has been given as well. Off the forest it names none.
const crowded = (page: Page) => page.evaluate(() => {
  const box = (e: Element) => e.getBoundingClientRect(), t = document.getElementById('trail')!, r = box(t), L = box(document.getElementById('line')!)
  const hits = [...document.querySelectorAll('.mark, #run, #home, #card, #arms, #tab')].filter((e) => { const q = box(e); return q.width > 0 && r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top })
  return [...hits.map((e) => e.id || e.textContent), ...(r.left < L.left || r.right > L.right || r.top < L.top || r.bottom > L.bottom ? ['out of the bar'] : []), ...(r.height < 8 ? ['not shown'] : [])]
})
for (const [width, height] of [[1440, 900], [1000, 700], [761, 700], [390, 844], [360, 740], [320, 568], [844, 390], [568, 320]] as [number, number][]) {
  test(`at ${width} by ${height} the route bar names the trail he is on, clear of the stops' names`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/?arrive=0'), names = await trailNames(page), all: string[] = []
    await expect(page.locator('#trail')).toBeHidden()
    for (const long of [false, true]) {
      if (long) await page.evaluate(async (path) => { const t = ((await import(path)) as { NAMES: { forest: { trails: Record<string, string> } } }).NAMES.forest.trails; for (const k in t) t[k] = 'Long-Lived Branches' }, '/content.js')
      for (const name of Object.keys(names)) for (const u of [0.05, 0.95]) {
        await toTrail(page, name, u)
        await expect(page.locator('#trail')).toHaveText(long ? 'Long-Lived Branches' : names[name]!)
        // It goes while the window closes on one trail and opens on the next.
        await expect.poll(() => page.evaluate(() => (window as unknown as Map6).__api.stretch()?.trail)).toBe(name)
        await expect(page.locator('#trail')).toBeVisible()
        for (const m of await crowded(page)) all.push(`${name} at ${u}: ${m}`)
      }
    }
    expect(all).toEqual([])
    expect(unfonted(problems)).toEqual([])
  })
}

// As he picks a trail the forest's part of the bar grows to the right: what is behind him stays, the new trail takes its
// room between him and the lake, and the lake's stops move along.
test('a trail picked at a sign grows on the bar between him and the lake', async ({ page }) => {
  const problems = await open(page, '/?route=lake&arrive=0')
  await toTrail(page, 'in', 1)
  await expect(page.locator('#arms')).toBeVisible()
  const read = () => page.evaluate(() => { const a = (window as unknown as Map6).__api, at = (id: string) => a.stops().find((s) => s.id === id)!.at; return { who: at('who'), lake: at('mountains'), sign: at('sign:1'), s: a.stretch()! } })
  const before = await read()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await read()).s.trail).toBe('creek')
  const after = await read()
  expect(after.who).toBeCloseTo(before.who, 9)
  expect(after.s.from).toBeCloseTo(before.sign, 9)
  expect(after.s.to - after.s.from, 'the new trail has a stretch to be seen').toBeGreaterThan(0.03)
  expect(after.lake).toBeGreaterThan(before.lake + 0.03)
  expect(unfonted(problems)).toEqual([])
})

// I12: the forest's name and the lakeshore's on the map cover no dot, no dot's name that is always up, no trail and not
// each other, and stay on the map. A screen reader hears each once, from the legend, which lists every such name.
for (const [width, height] of [[1440, 900], [320, 568], [360, 740], [390, 844], [844, 390], [568, 320]] as [number, number][]) {
  test(`at ${width} by ${height} the names lettered on the trail map cover nothing on it`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const problems = await open(page, '/?arrive=0')
    await openMap(page)
    await page.locator('#sheet > section').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)))
    const got = await page.evaluate(async (path) => {
      type R = { left: number; right: number; top: number; bottom: number }
      const off: string[] = [], M = document.querySelector('#sheet .mapbox canvas')!.getBoundingClientRect(), a = (window as unknown as Map6).__api, F = a.mapFrame()
      const over = (p: R, q: R) => p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top
      // The words themselves, line by line, and not the box they wrap in.
      const names = [...document.querySelectorAll('.place')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { text: e.textContent, rects: [...r.getClientRects()] } })
      const u = parseFloat(getComputedStyle(document.querySelector('.dot:not(.big)')!).borderTopWidth)
      const things: [string, R][] = [...document.querySelectorAll('.mapbox .dot')].flatMap((d) => { const r = d.getBoundingClientRect(), n = d.querySelector('span')!.getBoundingClientRect(); return [[d.getAttribute('aria-label')!, { left: r.left - u, right: r.right + u, top: r.top - u, bottom: r.bottom + u }], ...(n.width ? [['the name ' + d.textContent, n]] : [])] as [string, R][] })
      const k = M.width / F.w
      for (const n of a.network()) for (const [x, y] of n.line) { const X = M.left + (x - F.x) * k, Y = M.top + (y - F.y) * k; things.push([n.name, { left: X - 3 * k, right: X + 3 * k, top: Y - 3 * k, bottom: Y + 3 * k }]) }
      names.forEach((n, i) => { for (const r of n.rects) {
        if (r.left < M.left || r.right > M.right || r.top < M.top || r.bottom > M.bottom) off.push(`${n.text} leaves the map`)
        for (const [what, q] of things) if (over(r, q)) off.push(`${n.text} covers ${what}`)
        for (const m of names.slice(i + 1)) if (m.rects.some((q) => over(r, q))) off.push(`${n.text} covers ${m.text}`)
      } })
      const W = ((await import(path)) as { NAMES: { forest: { sign: string }; lakeside: { sign: string } } }).NAMES
      return { off: [...new Set(off)], shown: names.map((n) => n.text), said: [W.forest.sign, W.lakeside.sign] }
    }, '/content.js')
    expect(got.off).toEqual([])
    expect(got.shown).toHaveLength(2)
    const heard = await page.locator('#sheet').ariaSnapshot()
    got.said.forEach((name, i) => { expect(got.shown[i]).toContain(name); expect(heard.split(name).length - 1, `${name} heard`).toBe(1) })
    expect(unfonted(problems)).toEqual([])
  })
}
