// The samples (round 10, D1): what a project's own app would show, on the card in the summit's place. They are made up and
// written in content/game/sideproject-spires.yaml, so each is held here to what it says it is. That each fits a phone is in
// phones.spec.ts, and the accessibility checker and the keyboard's way are in keyboard.spec.ts.
import { type Page, expect, test } from '@playwright/test'
import { atRest, jump, open, spotOf } from './support.ts'

type Sample = { from: string; title: string; facts: [string, string][]; head: string[]; rows: string[][]; note: string }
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
