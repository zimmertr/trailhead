// What answers on the map (round 8, L18 to L22): the outline round whatever answers a click, the ring where a
// line of the board sends the view, the walk on the register's map, the towers named from afar, and the
// junction's plank lit by the look round.
import { type Page, expect, test } from '@playwright/test'
import { open, info, unfonted, atRest } from './support.ts'

type Lit = { __lit: () => { key: string; lit: number; drawn: boolean; lifted: number[]; signs: [number, number][]; lookout: [number, number] | null; pool: [number, number] | null } }
type Herd = { __crit: { items: { x: number; y: number; walker?: boolean; gone?: boolean }[] } }
type Api = { setSpeed: (k: number) => void; showPlace: (keys: string[]) => boolean; showActor: (i: number) => number; pickAt: (x: number, y: number) => string | null; look: (x: number, y: number) => void }
const lit = (page: Page) => page.evaluate(() => (window as unknown as Lit).__lit())
const speed = (page: Page, k: number) => page.evaluate((v) => (window.__api as unknown as Api).setSpeed(v), k)
// How many CSS pixels one pixel of the map takes now.
const scale = async (page: Page) => page.evaluate(() => (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1))

// Round 8, L18: the register's white outline goes round anything on the map that answers a click while the
// pointer is on it, and the tide pool, which is ground, takes a ring.
test('the pointer on a sign or an animal lights an outline round it', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  // The view eases to its rest once the sign is closed.
  await page.waitForTimeout(1500)
  const k = await scale(page), { VW, VH } = (await info(page)) as unknown as { VW: number; VH: number }
  // A sign well inside the view, clear of the bars along the top and the bottom.
  const signs = (await lit(page)).signs
  const i = signs.findIndex(([x, y]) => x > 20 && x < VW - 20 && y > 40 && y < VH - 60)
  expect(i, 'a sign in the opening view').toBeGreaterThanOrEqual(0)
  const [sx, sy] = signs[i] as [number, number]
  await page.mouse.move(sx * k, sy * k)
  await expect.poll(async () => { const l = await lit(page); return l.key === 'sign:' + i && l.drawn && l.lit > 0.9 }, { timeout: 10_000 }).toBe(true)
  // Off the map (onto the top bar), it goes out.
  await page.mouse.move(4, 4)
  await expect.poll(async () => (await lit(page)).lit, { timeout: 10_000 }).toBeLessThan(0.1)
  // An animal, held still by the paused clock so that it stays under the pointer, once the view has come to it.
  await speed(page, 0)
  const who = await page.evaluate(() => (window as unknown as Herd).__crit.items.findIndex((a) => !!a.walker && !a.gone))
  await page.evaluate((n) => (window.__api as unknown as Api).showActor(n), who)
  const where = () => page.evaluate((n) => {
    const v = window.__info as unknown as { S: number; VW: number; VH: number; o: { x: number; y: number } }, s = v.S / (window.devicePixelRatio || 1)
    const a = (window as unknown as Herd).__crit.items[n]
    if (!a) return null
    const x = a.x - v.o.x, y = a.y - 4 - v.o.y
    return x > 30 && x < v.VW - 30 && y > 50 && y < v.VH - 70 ? [x * s, y * s] : null
  }, who)
  await expect.poll(where, { timeout: 20_000 }).not.toBeNull()
  await page.waitForTimeout(1500)
  const at = (await where()) as [number, number]
  await page.mouse.move(at[0], at[1])
  await expect.poll(async () => { const l = await lit(page); return /^animal:/.test(l.key) && l.drawn && l.lit > 0.9 }, { timeout: 10_000 }).toBe(true)
  expect(problems).toEqual([])
})

test('the pointer on the tide pool at low water lights a ring round it', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.evaluate(() => window.__api.trigger('tide'))
  await speed(page, 8)
  await page.evaluate(() => (window.__api as unknown as Api).showPlace(['tide']))
  await atRest(page)
  // The clock held at low water, on a frame with nothing over the pool. The eagle's flight crosses it on some visits
  // and an animal answers before the ground does, so a clock stopped with her there kept the pool from ever lighting.
  await page.waitForFunction(() => {
    const api = window.__api as unknown as Api, at = (window as unknown as Lit).__lit().pool, k = (window.__info as unknown as { S: number }).S / (window.devicePixelRatio || 1)
    if (!at || api.pickAt(at[0] * k, at[1] * k) !== 'pool') return false
    api.setSpeed(0)
    return true
  }, undefined, { timeout: 40_000 })
  const k = await scale(page), pool = (await lit(page)).pool as [number, number]
  await page.mouse.move(pool[0] * k, pool[1] * k)
  await expect.poll(async () => { const l = await lit(page); return l.key === 'pool' && l.lit > 0.9 }, { timeout: 10_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, K6: the outline asks every frame what is under the mouse (L18). A zoom changes the size of the view's
// pixels under a mouse that has not moved, so the point it asks about is worked out again every frame from where
// the mouse is. The destination's lift (D12a) asks the same point.
// The opening view with the junction sign put away, so the map is open under the mouse.
async function openMap(page: Page) {
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await page.waitForTimeout(1500)
  return problems
}
const view = async (page: Page) => (await info(page)) as unknown as { S: number; VW: number; VH: number }
const pickAt = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => (window.__api as unknown as Api).pickAt(a ?? 0, b ?? 0), [x, y])
// A sign well inside the view, in CSS pixels, and its number.
async function signOnScreen(page: Page): Promise<[number, number, number]> {
  const v = await view(page), k = await scale(page), signs = (await lit(page)).signs
  const i = signs.findIndex(([x, y]) => x > 60 && x < v.VW - 60 && y > 60 && y < v.VH - 80)
  expect(i).toBeGreaterThanOrEqual(0)
  const [x, y] = signs[i] as [number, number]
  return [x * k, y * k, i]
}

test('the outline stays on a sign through a wheel zoom with the mouse still', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).lit).toBeGreaterThan(0.9)
  expect((await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  // The wheel zooms in about the mouse, so the sign stays under it; the mouse itself does not move again.
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  expect((await view(page)).S).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe('sign:' + i)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(after.drawn).toBe(true)
  expect(problems).toEqual([])
})

test('the outline follows what is under the mouse through a zoom by the + key', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await openMap(page)
  // A sign brought to the middle of the view, where the key zooms about, so it is still under the mouse after.
  const v = await view(page), sign = (await lit(page)).signs.find(([sx, sy]) => sx > 60 && sx < v.VW - 60 && sy > 60 && sy < v.VH - 80) as [number, number]
  await page.evaluate(([dx, dy]) => (window.__api as unknown as Api).look(dx ?? 0, dy ?? 0), [sign[0] - v.VW / 2, sign[1] - v.VH / 2])
  await page.waitForTimeout(1500)
  const [x, y, i] = await signOnScreen(page)
  await page.mouse.move(x, y)
  await expect.poll(async () => (await lit(page)).key).toBe('sign:' + i)
  const S0 = (await view(page)).S
  await page.keyboard.press('Equal')
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  // Where the point kept from before the zoom would now fall is somewhere else, so the test can tell the two apart.
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe('sign:' + i)
  const under = await pickAt(page, x, y)
  expect(under).toBe('sign:' + i)
  const after = await lit(page)
  expect(after.key).toBe(under)
  expect(after.lit).toBeGreaterThan(0.9)
  expect(problems).toEqual([])
})

test('the destination under a still mouse stays lifted through a zoom', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openMap(page)
  const v = await view(page), k = await scale(page)
  // A spot on a destination whose point, were it kept from before the zoom (in view pixels, which grow by half
  // from a size of 2 to 3), would fall off that destination after it.
  let at: [number, number] | null = null, act: string | null = null
  for (let gy = 0.25; gy < 0.7 && !at; gy += 0.05) for (let gx = 0.1; gx < 0.72 && !at; gx += 0.04) {
    const x = Math.round(v.VW * gx * k), y = Math.round(v.VH * gy * k), here = await pickAt(page, x, y)
    if (!here || !here.startsWith('dest:')) continue
    const there = await pickAt(page, Math.round(x * 4 / 3), Math.round(y * 4 / 3))
    if (there !== here) { at = [x, y]; act = here }
  }
  expect(at).not.toBeNull()
  const [x, y] = at as [number, number]
  await page.mouse.move(x, y)
  await expect.poll(async () => Math.max(...(await lit(page)).lifted)).toBeGreaterThan(0.9)
  const up = (await lit(page)).lifted.findIndex((l) => l > 0.9)
  const S0 = v.S
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(3000)
  const S1 = (await view(page)).S
  expect(S1).toBeGreaterThan(S0)
  expect(await pickAt(page, x, y)).toBe(act)
  expect(await pickAt(page, x * S1 / S0, y * S1 / S0)).not.toBe(act)
  const after = (await lit(page)).lifted
  expect(after[up]).toBeGreaterThan(0.9)
  expect(after.filter((l, n) => n !== up).every((l) => l < 0.1)).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, L19: a tap on a line of the conditions board sends the view to an animal, and once the view has
// come to it a ring closes on it and follows it for a second. Nothing rings without the tap, and with reduced
// motion the ring does not close: it stands round the animal at its own size.
type Sent = { __sent: () => { state: string; rung: number; widest: number } }
const sent = (page: Page) => page.evaluate(() => (window as unknown as Sent).__sent())
for (const calm of [false, true]) {
  test(`a line of the board sends the view to an animal and a ring closes on it${calm ? ', standing still with reduced motion' : ''}`, async ({ page }) => {
    test.setTimeout(60_000)
    if (calm) await page.emulateMedia({ reducedMotion: 'reduce' })
    const problems = await open(page, '/?arrive=0')
    await page.locator('#fork-x').click()
    await page.waitForTimeout(1000)
    expect((await sent(page)).rung, 'no ring before a tap, whatever has come into view').toBe(0)
    // The board, as a visitor opens it: over the register's own scene.
    await page.evaluate(() => { location.hash = '#kiosk' })
    await expect.poll(async () => (await info(page))?.scene, { timeout: 20_000 }).toBe('register')
    // A reported line for animals that live away from the opening view.
    const line = page.locator('#sheet button', { hasText: /moose|goats/ }).first()
    await expect(line).toBeVisible()
    await line.click()
    // The line takes him home from the register first, then the view goes.
    await expect.poll(async () => (await info(page))?.scene, { timeout: 20_000 }).toBe('world')
    await expect.poll(async () => (await sent(page)).rung, { timeout: 15_000 }).toBe(1)
    // It goes after about a second. It opened wide and closed, or with reduced motion stood at its own size.
    await expect.poll(async () => (await sent(page)).state, { timeout: 5_000 }).toBe('none')
    const { widest } = await sent(page)
    if (calm) expect(widest).toBe(1)
    else expect(widest).toBeGreaterThan(1.5)
    expect(problems).toEqual([])
  })
}

// Round 9, C4: the whale, the orcas and the osprey are drawn each frame rather than kept as animals of the map, so a
// tap on their lines sent the view and rang nothing, or the whale where the orcas' line sent it to the whale's water.
// Each is started from the debug panel's clock and its line tapped again whenever the last ring gave up (the pod may
// still be coming onto the map, the osprey flying in), until a click in the ring's middle finds that animal.
type Ring = { trigger: (id: string) => boolean; showPlace: (keys: string[]) => boolean }
type At = { __sent: () => { state: string; at: [number, number] | null } }
for (const [key, event, act] of [['whale', 'blow', /^whale$/], ['orca', 'orcas', /^orca:/], ['osprey', 'osprey', /^air:osprey$/]] as const) {
  test(`a line of the board rings the ${key} too`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = await open(page, '/?arrive=0')
    await page.locator('#fork-x').click()
    await expect.poll(() => page.evaluate((e) => (window.__api as unknown as Ring).trigger(e), event), { timeout: 5_000 }).toBe(true)
    await expect.poll(async () => {
      const s = await page.evaluate(() => (window as unknown as At).__sent())
      if (s.state === 'none') await page.evaluate((k) => (window.__api as unknown as Ring).showPlace([k]), key)
      if (s.state !== 'ringing' || !s.at) return null
      const k = await scale(page)
      return pickAt(page, s.at[0] * k, s.at[1] * k)
    }, { timeout: 60_000, intervals: [250] }).toMatch(act)
    expect(problems).toEqual([])
  })
}

// Round 9, C3: the trail map's sheet shows the trails walked this visit too, drawn as the register's map draws them.
// Its picture is counted for the Spires trail's own colour, held at Day so the colour is exact, before and after
// that trail is walked (the map has pink flowers of its own, so the count goes up rather than from nothing).
test('the trail map shows the trail walked this visit', async ({ page }) => {
  test.setTimeout(120_000)
  type Walk = Pages & { setClock: (c: { mode: string }) => void }
  const problems = await open(page, '/?arrive=0')
  await page.evaluate(() => (window.__api as unknown as Walk).setClock({ mode: 'day' }))
  const pinks = async () => {
    await page.locator('#b-map').click()
    await expect(page.locator('#sheet .mapbox canvas')).toBeVisible()
    const n = await page.evaluate(async () => {
      const { DAY, R } = (await import(new URL('./core.js', location.origin).href)) as { DAY: number[][]; R: Record<string, number[]> }
      const [r, g, b] = DAY[R.pink?.[1] ?? 0] as number[], c = document.querySelector('#sheet .mapbox canvas') as HTMLCanvasElement
      const d = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === r && d[i + 1] === g && d[i + 2] === b) n++
      return n
    })
    await page.keyboard.press('Escape')
    await expect(page.locator('#sheet')).toBeHidden()
    return n
  }
  const before = await pinks()
  await page.evaluate(() => { const a = window.__api as unknown as Pages; return a.setRoute('spires').then(() => { a.scrub(0.995); a.start() }) })
  await expect.poll(() => page.evaluate(() => (window.__api as unknown as Pages).walked()), { timeout: 30_000 }).toEqual(['spires'])
  const after = await pinks()
  expect(after - before, `the Spires trail on the trail map (${before} pixels of its colour before, ${after} after)`).toBeGreaterThan(300)
  expect(problems).toEqual([])
})

// Round 8, L20: the map on the register's back wall fills in each trail walked this visit, with a dot where the
// last one took him. It is kept in memory only, so a second visit in the same browser starts with none.
type Pages = { pages: () => { kiosk?: boolean; map?: { x: number; y: number; w: number; h: number } } | null; walked: () => string[]; setRoute: (r: string) => Promise<void>; scrub: (f: number) => void; start: () => void }
const wallMap = async (page: Page) => {
  await page.evaluate(() => { location.hash = '#register' })
  await expect.poll(() => page.evaluate(() => !!(window.__api as unknown as Pages).pages()?.kiosk), { timeout: 20_000 }).toBe(true)
  await page.waitForTimeout(500)
  // A fingerprint of the map's pixels on the canvas.
  return page.evaluate(() => {
    const m = (window.__api as unknown as Pages).pages()?.map as { x: number; y: number; w: number; h: number }, c = document.querySelector('canvas') as HTMLCanvasElement
    // The canvas holds the scene a pixel to a pixel at its top left (it may be kept bigger than the view).
    const d = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(m.x, m.y, m.w, m.h).data
    let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + (d[i] ?? 0)) | 0
    return h
  })
}
const storage = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))
test('the register\'s map shows the trail walked this visit, and a new visit starts with none', async ({ page }) => {
  test.setTimeout(120_000)
  const problems = await open(page, '/?arrive=0')
  const kept = await storage(page)
  // To base camp, from the last few steps of the walk in.
  await page.evaluate(() => { const a = window.__api as unknown as Pages; return a.setRoute('spires').then(() => { a.scrub(0.995); a.start() }) })
  await expect.poll(() => page.evaluate(() => (window.__api as unknown as Pages).walked()), { timeout: 30_000 }).toEqual(['spires'])
  expect(await storage(page), 'nothing of the walk in the browser\'s storage').toBe(kept)
  const walked = await wallMap(page)
  // The same browser, a new visit: the map is as it was before any walk.
  const again = await page.context().newPage()
  const more = await open(again, '/?arrive=0')
  expect(await again.evaluate(() => (window.__api as unknown as Pages).walked())).toEqual([])
  const fresh = await wallMap(again)
  expect(walked, 'the walked trail is on the map').not.toBe(fresh)
  expect([...problems, ...more]).toEqual([])
})

// Round 8, L21: on the walk to camp a tap on one of the six towers names it, with the tag camp hangs on its
// summits, and the tag follows the tower as he walks on and it grows.
type Towers = { __towers: () => { at: { id: string; name: string; x: number; y: number }[]; named: string | null } }
const tower = (page: Page, id: string) => page.evaluate((t) => (window as unknown as Towers).__towers().at.find((a) => a.id === t), id)
test('on the walk to camp a tap on a tower names it, and the name follows the tower', async ({ page }) => {
  const problems = await open(page, '/?route=spires&p=0.4')
  await expect.poll(async () => (await info(page))?.scene, { timeout: 20_000 }).toBe('approach')
  await page.waitForTimeout(1000)
  const k = await scale(page), t = (await tower(page, 'trailhead')) as { name: string; x: number; y: number }
  await page.mouse.click(t.x * k, (t.y + 12) * k)
  const tag = page.locator('#names .name', { hasText: t.name })
  await expect(tag).toBeVisible()
  // A tag like camp's, but not a button: the climb starts from camp.
  expect(await tag.evaluate((e) => e.tagName)).toBe('DIV')
  await page.evaluate(() => { if (!window.__api.running()) (window.__api as unknown as Pages).start() })
  await page.waitForTimeout(600)
  const now = (await tower(page, 'trailhead')) as { x: number; y: number }, box = await tag.boundingBox()
  expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - now.x * k), 'the tag over the tower as it is now').toBeLessThan(3)
  // It goes after a couple of seconds, as a tapped name does elsewhere.
  await expect(tag).toBeHidden({ timeout: 8_000 })
  expect(unfonted(problems)).toEqual([])
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('a fingertip a little off a far tower still names it', async ({ page }) => {
    const problems = await open(page, '/?route=spires&p=0.4')
    await expect.poll(async () => (await info(page))?.scene, { timeout: 20_000 }).toBe('approach')
    await page.waitForTimeout(1000)
    const k = await scale(page), t = (await tower(page, 'yggdrasil')) as { name: string; x: number; y: number }
    await page.touchscreen.tap(t.x * k + 5, (t.y + 14) * k)
    await expect(page.locator('#names .name', { hasText: t.name })).toBeVisible()
    expect(unfonted(problems)).toEqual([])
  })
})

// Round 8, L22: left alone at the Trailhead the view looks round at each destination in turn, and while it rests
// on one that plank of the junction sign takes the hover look. The keyboard's focus stays where it was, and
// with the sign closed there is nothing to light.
test('the look round lights the plank of the place it rests on, and moves no focus', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/?arrive=0&tour=1')
  await page.evaluate(() => (document.querySelector('#top .plank') as HTMLElement).focus())
  const focused = await page.evaluate(() => document.activeElement?.outerHTML)
  const resting = () => page.evaluate(() => (window.__api as unknown as { resting: () => string | null }).resting())
  await expect.poll(resting, { timeout: 30_000 }).not.toBeNull()
  const lit = page.locator('#signs .plank.on')
  await expect(lit).toHaveCount(1)
  expect(await lit.getAttribute('data-route')).toBe(await resting())
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).toBe(focused)
  // The sign closed: the click stops the look round, which comes round again with nothing to light.
  await page.locator('#fork-x').click()
  await expect(page.locator('#signs .plank.on')).toHaveCount(0)
  await expect.poll(resting, { timeout: 30_000 }).not.toBeNull()
  await expect(page.locator('#signs .plank.on')).toHaveCount(0)
  expect(problems).toEqual([])
})

// Round 9, B2: the name tag is placed from what is under the mouse every frame, as the outline is. A zoom about the
// pointer keeps the lookout under it while the spot its name hangs from moves, and the tag goes with it. It used to
// stay where it was put until the mouse moved.
test('the name tag stays on its thing through a zoom', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = await open(page, '/?arrive=0')
  await page.locator('#fork-x').click()
  await atRest(page)
  // The view brought round to the lookout, wherever it stands from the opening view.
  const far = (await lit(page)).lookout as [number, number], { VW, VH } = (await info(page)) as unknown as { VW: number; VH: number }
  await page.evaluate(([dx, dy]) => (window.__api as unknown as Api).look(dx as number, dy as number), [far[0] - VW / 2, far[1] - VH / 2])
  await atRest(page)
  const k0 = await scale(page), [lx, ly] = (await lit(page)).lookout as [number, number]
  expect(lx > 30 && lx < VW - 30 && ly > 50 && ly < VH - 70, `the lookout in view at ${lx}, ${ly}`).toBe(true)
  await page.mouse.move(lx * k0, (ly + 8) * k0)
  const tip = page.locator('#tip')
  await expect(tip).toBeVisible()
  const label = await tip.textContent()
  // The tag hangs from the spot pick gives for the lookout's name, 17 pixels above the point __lit reports for it.
  const foot = async () => { const b = await tip.boundingBox(); return b ? b.y + b.height : NaN }
  const before = await foot()
  await page.mouse.wheel(0, -240)
  await atRest(page)
  const k1 = await scale(page)
  expect(k1, 'zoomed in').toBeGreaterThan(k0 * 1.1)
  await expect(tip).toBeVisible()
  await expect(tip).toHaveText(label as string)
  const ny = (((await lit(page)).lookout as [number, number])[1] - 17) * k1 - 4, after = await foot()
  expect(Math.abs(after - before), 'the tag moved with the zoom').toBeGreaterThan(4)
  expect(Math.abs(after - ny), 'the tag on the lookout\'s name').toBeLessThan(6)
  expect(problems).toEqual([])
})

