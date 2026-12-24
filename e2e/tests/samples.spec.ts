// The samples (round 10, D1 and D2): what a project's own app would show, on the card in the summit's place. They are made up and
// written in content/game/sideproject-spires.yaml, so each is held here to what it says it is. That each fits a phone is in
// phones.spec.ts, and the accessibility checker and the keyboard's way are in keyboard.spec.ts.
import { type Page, expect, test } from '@playwright/test'
import { atRest, jump, open, spotOf } from './support.ts'

type Sample = { from: string; title: string; facts: [string, string][]; head: string[]; rows: string[][]; note: string; hours?: number[]; best?: [number, number] }
const sampleOf = (page: Page, id: string) => page.evaluate(async (k) => ((await import(new URL('./words.js', location.origin).href)) as { W: { PROJECTS: Record<string, { name: string; sample: Sample }> } }).W.PROJECTS[k]!, id)
const summit = async (page: Page, id: string) => { await jump(page, `sideproject-spires/${id}`); await expect(page.locator('#card-links button')).toBeVisible({ timeout: 20_000 }); await atRest(page) }
const finds = (page: Page) => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('trailhead.found') ?? '{}') as object))
// The card shows the whole of a sample, as words the page holds.
const shows = async (page: Page, s: Sample, timeout = 5_000) => {
  await expect(page.locator('#card-title')).toHaveText(s.title, { timeout })
  await expect(page.locator('#card-from')).toHaveText(s.from)
  await expect(page.locator('#card-body dt')).toHaveText(s.facts.map(([k]) => k))
  await expect(page.locator('#card-body dd')).toHaveText(s.facts.map(([, v]) => v))
  await expect(page.locator('#card thead th')).toHaveText(s.head)
  await expect(page.locator('#card tbody :is(th, td)')).toHaveText(s.rows.flat())
  await expect(page.locator('#card-read')).toHaveText(s.note)
}

// He does his set on the bench, the workout goes over to the watch in the notice over his head, and the page shows it.
// The set is still the only find, and the notice opens the workout again for as long as it is up.
test('a set on the bench shows the climb as a workout, and so does a tap on the watch', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/')
  const { name, sample } = await sampleOf(page, 'hevy-garmin-sync')
  await summit(page, 'hevy-garmin-sync')
  await expect(async () => {
    const bench = await spotOf(page, 'egg')
    if (!bench) throw new Error('nothing in view answers to the bench')
    await page.mouse.click(bench[0], bench[1])
    await expect.poll(() => finds(page), { timeout: 1_500 }).toEqual(['egg:hevy-garmin-sync'])
    // Not before the notice has ticked: the summit's own card is still up while he does the set.
    await expect(page.locator('#card-title')).toHaveText(name)
    await shows(page, sample, 9_000)
    // Its button gives the summit's card back, and a tap on the watch opens the workout again.
    await page.locator('#card-go').click()
    await expect(page.locator('#card-title')).toHaveText(name)
    await expect(page.locator('#card table')).toHaveCount(0)
    const watch = await spotOf(page, 'sample')
    if (!watch) throw new Error('the notice has gone')
    await page.mouse.click(watch[0], watch[1])
    await shows(page, sample, 700)
  }).toPass({ timeout: 60_000 })
  // The square gives the summit's card back too, and there it closes the card, as on every other.
  await page.locator('#card-x').click()
  await expect(page.locator('#card-title')).toHaveText(name)
  await expect(page.locator('#card-links button')).toBeVisible()
  await page.locator('#card-x').click()
  await expect(page.locator('#card')).toBeHidden()
  expect(await finds(page)).toEqual(['egg:hevy-garmin-sync'])
  expect(problems).toEqual([])
})

// The workout's numbers are the climb's own, read off the climb: change how long the couloir takes and the card is wrong.
test('the workout has the climb\'s own numbers', async ({ page }) => {
  await open(page, '/')
  const { sample } = await sampleOf(page, 'hevy-garmin-sync')
  const climb = await page.evaluate(async () => {
    const c = ((await import(new URL('./climb.js', location.origin).href)) as { makeClimb: () => { dur: (a: { id: string }) => number; stops: (a: { id: string }) => { at: number }[]; cues: (a: { id: string }) => { at: number; name: string }[] } }).makeClimb(), a = { id: 'hevy-garmin-sync' }
    const D = c.dur(a), top = c.stops(a)[0]!.at * D, kicks = c.cues(a).filter((q) => q.name === 'step' && q.at * D < top).map((q) => q.at * D)
    return { top, kicks: kicks.length, first: kicks[0]!, last: kicks[kicks.length - 1]! }
  })
  const clock = (s: number) => `0:${String(Math.round(s)).padStart(2, '0')}`
  const [walk, kick] = sample.rows
  expect(walk![2], 'the walk in, to the first step kicked').toBe(clock(climb.first))
  expect(kick![2], 'the steps kicked').toBe(`${climb.kicks} Reps`)
  expect(kick![3], 'the rest after them, on the flat to the bench').toBe(clock(climb.top - climb.last))
  // His set on the bench runs 4.2 s from the click (climb.js), which nothing outside the scene can read.
  expect(sample.facts[0]![1], 'from camp to the end of the set').toBe(clock(climb.top + 4.2))
  expect(sample.facts[1]![1], 'a set for each row').toBe(String(sample.rows.length))
})

// The weather station shows the forecast at every tap. The first is the find, as before, and the bird comes; a tap while
// it is still about is not a second find and sends no second bird, but shows the forecast again.
test('a tap on the weather station shows the forecast, at every tap', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await open(page, '/')
  const { name, sample } = await sampleOf(page, 'bluebird')
  await summit(page, 'bluebird')
  const tap = async () => { const at = await spotOf(page, 'egg'); expect(at, 'the station answers').not.toBeNull(); await page.mouse.click(at![0], at![1]) }
  expect(await finds(page)).toEqual([])
  await tap()
  await shows(page, sample)
  expect(await finds(page)).toEqual(['egg:bluebird'])
  await page.locator('#card-go').click()
  await expect(page.locator('#card-title')).toHaveText(name)
  await expect(page.locator('#card .hours')).toHaveCount(0)
  await tap()
  await shows(page, sample)
  expect(await finds(page)).toEqual(['egg:bluebird'])
  // Closed, the summit's card stays closed until the station is tapped again.
  await page.locator('#card-x').click()
  await page.locator('#card-x').click()
  await expect(page.locator('#card')).toBeHidden()
  await tap()
  await shows(page, sample)
  expect(problems).toEqual([])
})

// The forecast agrees with itself: the score is the mean of the best stretch's hours, which are the ones drawn bright and
// as many as the best window has, no other stretch as long scores higher, and what it lacks of 100 is what the wind took.
test('the forecast\'s bars, score and best window agree', async ({ page }) => {
  await open(page, '/')
  const { sample } = await sampleOf(page, 'bluebird')
  await summit(page, 'bluebird')
  await page.locator('#card-links button').click()
  const bars = page.locator('#card .hours i'), hours = sample.hours!, [a, b] = sample.best!, long = b - a + 1
  await expect(bars).toHaveCount(hours.length)
  expect(await bars.evaluateAll((es) => es.map((e) => (e.className === 'on' ? 1 : 0)))).toEqual(hours.map((_, i) => (i >= a && i <= b ? 1 : 0)))
  const tall = await bars.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height / e.parentElement!.getBoundingClientRect().height * 100))
  tall.forEach((h, i) => expect(Math.abs(h - hours[i]!), `how tall bar ${i} is`).toBeLessThan(3))
  const mean = (from: number) => hours.slice(from, from + long).reduce((s, h) => s + h, 0) / long, facts = sample.facts.map(([, v]) => v)
  expect(Math.round(mean(a))).toBe(Number(facts[0]))
  for (let i = 0; i + long <= hours.length; i++) expect(mean(i), `the stretch from bar ${i}`).toBeLessThanOrEqual(mean(a))
  const [, from, to] = /(\d+) AM to (\d+) PM/.exec(facts[1]!)!
  expect(Number(to) + 12 - Number(from)).toBe(long)
  expect(100 - Number(/-(\d+)/.exec(facts[2]!)![1])).toBe(Number(facts[0]))
})
