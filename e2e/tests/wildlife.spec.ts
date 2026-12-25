// What the animals do (round 8, K1): life by the hour, the mallards, the cubs and the sow, the
// goat on the ledge, and the bull's answer and the orca's follower.
import { type Page, expect, test } from '@playwright/test'
import { info, open, origin, spotOf } from './support.ts'

// Round 8, H1: life by the hour. What an animal does leans on the part of the day, by one table in the
// animals' own system: at Dusk the elk go down to the water and the marmots go to ground, and with the
// morning they are back.
test('the animals live by the hour: the herd goes to water at Dusk and the marmots go to ground', async ({ page }) => {
  // A visit starts in the afternoon (round 8, L1), so the morning is asked for.
  const problems = await open(page, '/?homes=0&time=2')
  type Beast = { critter: string; x: number; y: number; hx: number; hy: number; gone?: boolean; away?: unknown; homing?: boolean }
  type Hours = { __crit: { items: Beast[] }; __api: { clock: () => { hour: string }; setClock: (c: { t: number }) => void } }
  const state = () => page.evaluate(() => {
    const w = window as unknown as Hours, elk = w.__crit.items.filter((a) => a.critter === 'elk'), marmots = w.__crit.items.filter((a) => a.critter === 'marmot')
    return { hour: w.__api.clock().hour, away: elk.filter((a) => a.away).length, there: elk.filter((a) => !a.homing && Math.hypot(a.x - a.hx, a.y - a.hy) < 45).length, elk: elk.length, home: elk.slice(0, 1).flatMap((a) => [a.hx, a.hy]), gone: marmots.filter((a) => a.gone).length, marmots: marmots.length }
  })
  const day = await state()
  expect(day.hour).toBe('morning')
  expect(day.away).toBe(0)
  expect(day.elk).toBeGreaterThan(1)
  expect(day.marmots).toBeGreaterThan(0)
  // Dusk: the herd's home moves to a bank, most of the herd has a place there and walks to it, and every marmot goes down.
  await page.evaluate(() => (window as unknown as Hours).__api.setClock({ t: 312 }))
  await expect.poll(async () => (await state()).hour, { timeout: 10_000 }).toBe('dusk')
  const dusk = await state()
  expect(dusk.away).toBeGreaterThan(dusk.elk / 2)
  expect(dusk.home).not.toEqual(day.home)
  await expect.poll(async () => { const s = await state(); return s.there === s.elk && s.gone === s.marmots }, { timeout: 60_000 }).toBe(true)
  // Morning: the home is the day's again, the herd walks back and the marmots are up.
  await page.evaluate(() => (window as unknown as Hours).__api.setClock({ t: 2 }))
  await expect.poll(async () => (await state()).hour, { timeout: 10_000 }).toBe('morning')
  await expect.poll(async () => { const s = await state(); return s.away === 0 && s.there === s.elk && s.gone === 0 && s.home[0] === day.home[0] && s.home[1] === day.home[1] }, { timeout: 60_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 9, B7: on the crowded map (every animal put on every home it has, as the debug panel does) each group's
// place for Dusk keeps off where another group lives, so two herds do not mingle at one's home. A group is the
// animals of one kind living within 90 pixels of each other.
test('on the crowded map a place for the hour keeps off another group\'s home', async ({ page }) => {
  test.setTimeout(90_000)
  type Beast = { critter: string; walker?: boolean; mum?: unknown; hx: number; hy: number; r: number; r0?: number | null; away?: { home: number[] } | null }
  type Crowd = { __crit: { items: Beast[] }; __api: { clock: () => { hour: string }; setClock: (c: { t: number }) => void; spawnList: () => { kind: string }[]; spawn: (kind: string, i: number | 'all') => boolean } }
  const problems = await open(page, '/?time=2&arrive=0')
  await page.evaluate(() => { const a = (window as unknown as Crowd).__api; for (const k of new Set(a.spawnList().map((s) => s.kind))) a.spawn(k, 'all') })
  await page.evaluate(() => (window as unknown as Crowd).__api.setClock({ t: 312 }))
  await expect.poll(() => page.evaluate(() => (window as unknown as Crowd).__api.clock().hour), { timeout: 10_000 }).toBe('dusk')
  const clash = () => page.evaluate(() => {
    const all = (window as unknown as Crowd).__crit.items.filter((a) => a.walker && !a.mum), home = (a: Beast) => (a.away ? a.away.home : [a.hx, a.hy]) as [number, number]
    const out: string[] = []
    let moved = 0
    for (const a of all) {
      if (!a.away) continue
      moved++
      const [ax, ay] = home(a)
      for (const b of all) {
        const [bx, by] = home(b)
        if (b === a || (b.critter === a.critter && Math.hypot(bx - ax, by - ay) < 90)) continue
        if (Math.hypot(a.hx - bx, (a.hy - by) / 0.6) <= (b.r0 ?? b.r)) out.push(`${a.critter} at ${Math.round(a.hx)}, ${Math.round(a.hy)} in the home of ${b.critter} at ${Math.round(bx)}, ${Math.round(by)}`)
      }
    }
    return { moved, out: [...new Set(out)] }
  })
  await expect.poll(async () => (await clash()).moved, { timeout: 20_000 }).toBeGreaterThan(2)
  expect((await clash()).out).toEqual([])
  expect(problems).toEqual([])
})

// TJ's notes of 25 November: the mallards live on Reflection Lake, apart from each other and on open water,
// and a click on one sends both up, round the lake and down again.
test('the mallards live on Reflection Lake, and a click sends both round the lake and back', async ({ page }) => {
  type Duck = { st: string; x: number; y: number; wet: boolean }
  type Lake = { __life: { ducks: () => Duck[]; click: (t: number) => string }; __api: { showEvent: (id: string) => number; now: () => number } }
  const problems = await open(page, '/')
  const ducks = () => page.evaluate(() => (window as unknown as Lake).__life.ducks())
  await page.evaluate(() => (window as unknown as Lake).__api.showEvent('ducks'))
  await page.waitForTimeout(1500)
  const first = await ducks()
  expect(first.map((d) => d.wet)).toEqual([true, true])
  expect(first.filter((d) => d.st === 'fly')).toEqual([])
  expect(Math.abs((first[0]?.x ?? 0) - (first[1]?.x ?? 0))).toBeGreaterThanOrEqual(17)
  expect(await page.evaluate(() => { const w = window as unknown as Lake; return w.__life.click(w.__api.now()) })).toBe('quack')
  await expect.poll(async () => (await ducks()).every((d) => d.st === 'fly')).toBe(true)
  await expect.poll(async () => (await ducks()).every((d) => d.st !== 'fly' && d.wet), { timeout: 25_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 8, H2: the cubs copy her. They dig beside the sow while she digs, and one after the other tries the
// trunk she has just rubbed.
test('the cubs copy the sow: they dig when she digs and try the trunk she rubbed', async ({ page }) => {
  // Its own waits add up to more than the 30 seconds a test is given, and on a busy machine it ran out (round 8, K1).
  test.setTimeout(180_000)
  const problems = await open(page, '/?homes=0&bear=0')
  type Bear = { critter: string; sow?: boolean; roamer?: boolean; cub?: boolean; mum?: Bear; st: string; act?: string }
  type Den = { __crit: { items: Bear[]; doAct: (i: number, name: string, t: number) => boolean }; __api: { now: () => number } }
  const begin = (name: string) => page.evaluate((n) => { const w = window as unknown as Den, i = w.__crit.items.findIndex((a) => a.sow && !a.roamer); return i >= 0 && w.__crit.doAct(i, n, w.__api.now()) }, name)
  const cubs = (st: string) => page.evaluate((s) => (window as unknown as Den).__crit.items.filter((a) => a.cub && a.mum && a.mum.sow && !a.mum.roamer && a.st === s).length, st)
  // A cub that is up a trunk when she starts does not come down for it, so she digs until one has joined her.
  await expect.poll(async () => { if ((await cubs('dig')) > 0) return true; await begin('dig'); return false }, { timeout: 60_000, intervals: [1500] }).toBe(true)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  // She walks to the nearest trunk and rubs. When she is done a cub is up against it.
  await expect.poll(async () => { if ((await cubs('lean')) > 0) return true; const sow = await page.evaluate(() => { const s = (window as unknown as Den).__crit.items.find((a) => a.sow && !a.roamer); return s ? s.st + ':' + (s.act ?? '') : '' }); if (sow !== 'walk:rub' && sow !== 'act:rub' && !sow.startsWith('walk')) await begin('rub'); return false }, { timeout: 90_000, intervals: [1000] }).toBe(true)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 8, H3: one goat lives on the grassy ledge halfway up the larch basin's wall, keeps to it whatever
// it does, and breaks no engine rule there (the ledge is ground a land animal may stand on).
test('a goat lives on the ledge of the larch basin wall and keeps to it', async ({ page }) => {
  const problems = await open(page, '/?homes=0')
  type Billy = { critter: string; x: number; y: number; spots?: [number, number][] }
  type Wall = { __crit: { items: Billy[]; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number } }
  const billy = () => page.evaluate(() => {
    const w = window as unknown as Wall, i = w.__crit.items.findIndex((a) => a.spots), a = w.__crit.items[i]
    if (!a || !a.spots) return null
    w.__crit.click(`animal:${i}`, a.x, a.y - 4, w.__api.now())
    return { kind: a.critter, x: a.x, on: a.spots.some(([x, y]) => Math.abs(x - a.x) <= 1 && Math.abs(y - a.y) <= 2), long: a.spots.length }
  })
  const first = await billy()
  expect(first).not.toBeNull()
  expect(first?.kind).toBe('goat')
  expect(first?.long).toBeGreaterThanOrEqual(30)
  // A click steps him through what he does, and one of those is to trot off: along the ledge, never off it.
  const seen = new Set<number>()
  for (let k = 0; k < 12; k++) {
    await page.waitForTimeout(700)
    const now = await billy()
    expect(now?.on, `on the ledge at step ${k}`).toBe(true)
    if (now) seen.add(now.x)
    expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  }
  expect(seen.size, 'places along the ledge he has stood').toBeGreaterThan(1)
  expect(problems).toEqual([])
})

// Round 10, E3: the walls' other long ledges are homes too. The dice put him on one of them (homes=<n> throws the same
// dice every time), and the debug panel's list of the goats' homes ends with every ledge: sent to each, he is on it and
// stays on it, and no pair of goats goes with him.
test('the goat of the ledges takes one by lot, and the debug panel sends him to each', async ({ page }) => {
  test.setTimeout(90_000)
  type Goat = { critter: string; x: number; y: number; mum?: unknown; spots?: [number, number][] }
  type Walls = { __crit: { items: Goat[]; homes: () => { kind: string; homes: [number, number][] }[]; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number; spawn: (kind: string, i: number) => boolean; spawnList: () => { kind: string; homes: string[] }[] } }
  const problems = await open(page, '/?homes=0&arrive=0')
  const all = await page.evaluate(() => { const w = window as unknown as Walls; return { homes: w.__crit.homes().find((k) => k.kind === 'goat')?.homes ?? [], names: w.__api.spawnList().find((k) => k.kind === 'goat')?.homes.length } })
  const billy = () => page.evaluate(() => { const all = (window as unknown as Walls).__crit.items.filter((a) => a.spots), a = all[0]; return a?.spots ? { n: all.length, mid: a.spots[a.spots.length >> 1], on: a.spots.some(([x, y]) => Math.abs(x - a.x) <= 1 && Math.abs(y - a.y) <= 2) } : null })
  // homes=0 keeps him on the first ledge, the one nearest Proficiency Peak.
  const at0 = await billy(), first = all.homes.findIndex((h) => String(h) === String(at0?.mid))
  expect(first, 'the pairs\' homes come before his').toBeGreaterThan(0)
  expect(all.homes.length - first, 'ledges').toBeGreaterThanOrEqual(4)
  expect(all.names).toBe(all.homes.length)
  for (let i = first; i < all.homes.length; i++) {
    expect(await page.evaluate((i) => (window as unknown as Walls).__api.spawn('goat', i), i)).toBe(true)
    for (let k = 0; k < 6; k++) {
      expect(await billy(), `at ledge ${i - first}, look ${k}`).toEqual({ n: 1, mid: all.homes[i], on: true })
      await page.evaluate(() => { const w = window as unknown as Walls, i = w.__crit.items.findIndex((a) => a.spots), a = w.__crit.items[i] as Goat; w.__crit.click(`animal:${i}`, a.x, a.y - 4, w.__api.now()) })
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => window.__rules?.())).toEqual([])
    }
  }
  const drawn = new Set<string>()
  for (let n = 1; n <= 6; n++) { await page.goto(`${origin}/?homes=${n}&arrive=0`); await page.waitForFunction(() => window.__ready === true); drawn.add(String((await billy())?.mid)) }
  expect(drawn.size, `the ledges drawn: ${[...drawn].join(' | ')}`).toBeGreaterThan(1)
  expect(problems).toEqual([])
})

// Round 9, D4: with the runner on the trail below the ledge, the billy stops and watches him, turned his way. A
// click sets him to something else, which he does, and then he watches again. With the runner above the ledge
// (just down from the wall) he goes about his day.
test('the goat on the ledge watches the runner on the trail below', async ({ page }) => {
  type Billy = { x: number; y: number; st: string; faces: number; flip: boolean; watch?: boolean; spots?: unknown }
  type Wall = { __crit: { items: Billy[]; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number }; __info: { fx: number; fy: number; o: { x: number; y: number } } }
  const look = () => page.evaluate(() => {
    const w = window as unknown as Wall, a = w.__crit.items.find((b) => b.spots), i = w.__info
    return a ? { st: a.st, watch: !!a.watch, dir: a.faces * (a.flip ? -1 : 1), dx: i.fx + i.o.x - a.x, dy: i.fy + i.o.y + 14 - a.y } : null
  })
  const problems = await open(page, '/?homes=0&arrive=0&route=stack&p=0.042')
  const first = await look()
  expect(first?.dy, 'he is below the ledge').toBeGreaterThan(10)
  const watching = { st: 'look', watch: true, dir: Math.sign(first?.dx ?? 0) }
  for (let k = 0; k < 8; k++) {
    expect(await look(), `at look ${k}`).toMatchObject(watching)
    await page.waitForTimeout(500)
  }
  await page.evaluate(() => { const w = window as unknown as Wall, i = w.__crit.items.findIndex((b) => b.spots), a = w.__crit.items[i]; if (a) w.__crit.click(`animal:${i}`, a.x, a.y - 4, w.__api.now()) })
  await page.waitForTimeout(300)
  expect((await look())?.watch, 'doing what the click asked').toBe(false)
  await expect.poll(async () => (await look())?.watch, { timeout: 25_000 }).toBe(true)
  expect(await look()).toMatchObject(watching)
  // Above the ledge he is not watched.
  await open(page, '/?homes=0&arrive=0&route=stack&p=0.935')
  const above = await look()
  expect(above?.dy).toBeLessThan(0)
  expect(above?.watch).toBe(false)
  expect(problems).toEqual([])
})

// Round 8, H4: answers and followers. A second bull answers a bugle from off the map and the herd turns to
// listen, and when one orca spyhops the one behind it follows a second later.
test('a far bull answers the bugle and the orca behind follows a spyhop', async ({ page }) => {
  // Its own waits add up to 66 seconds (round 8, K1).
  test.setTimeout(90_000)
  const problems = await open(page, '/?homes=0')
  type Elk = { critter: string; walker?: boolean; does?: string[]; st: string; far?: number; flip?: boolean; faces?: number }
  type Sea = { __crit: { items: Elk[]; doAct: (i: number, name: string, t: number) => boolean; click: (id: string, x: number, y: number, t: number) => unknown; podDoes: () => (string | null)[] }; __api: { now: () => number; showEvent: (id: string) => number; trigger: (id: string) => boolean } }
  // He bugles, and the elk that are free look up (they are the ones looking once he has begun).
  const up = await page.evaluate(() => { const w = window as unknown as Sea, i = w.__crit.items.findIndex((a) => a.critter === 'elk' && (a.does ?? []).includes('bugle')); if (i < 0 || !w.__crit.doAct(i, 'bugle', w.__api.now())) return null
    return { bull: i, cows: w.__crit.items.flatMap((a, k) => (a.critter === 'elk' && k !== i && a.st === 'look' ? [k] : [])) } })
  expect(up, 'he bugles').not.toBeNull()
  // The answer comes three to five seconds after he starts, and the cows that are free look up, all turned one way.
  await expect.poll(() => page.evaluate(() => (window as unknown as Sea).__crit.items.some((a) => a.critter === 'elk' && a.far != null)), { timeout: 12_000 }).toBe(true)
  // He and those that looked up at his bugle are still listening when it comes. Their look at the bugle was four
  // seconds and the answer can come later, by which time all of them could be bedded down or walking off with none to
  // hear it (after round 8, CI).
  const listening = await page.evaluate(({ bull, cows }) => [bull, ...cows].map((k) => { const a = (window as unknown as Sea).__crit.items[k]; return a ? a.st : 'none' }), up as { bull: number; cows: number[] })
  expect(listening, 'the bull and the cows that looked up at the bugle, when the answer comes').toEqual(listening.map(() => 'look'))
  const heads = await page.evaluate(() => (window as unknown as Sea).__crit.items.filter((a) => a.critter === 'elk' && a.st === 'look').map((a) => (a.faces ?? 1) * (a.flip ? -1 : 1)))
  expect(heads.length).toBeGreaterThan(0)
  expect(new Set(heads).size).toBe(1)
  // The pod comes through. The first orca is clicked until it spyhops, and the second is up a second after it.
  // How long the second takes to swim into the view the orcas button gives depends on the tide when the pass
  // begins: 15 to 18 seconds near high water, up to 25.5 as it goes out, when the pod keeps west of the view
  // longer (round 8, N5). The elk above take a different time each run, so the tide is set going out as the pass
  // begins, the same every run: the second is in view 18 seconds on.
  await page.evaluate(() => { const w = window as unknown as Sea; w.__api.showEvent('orcas'); w.__api.trigger('tide'); w.__api.trigger('orcas') })
  await expect.poll(() => page.evaluate(() => (window as unknown as Sea).__crit.podDoes().length), { timeout: 30_000 }).toBeGreaterThan(1)
  await expect.poll(async () => page.evaluate(() => { const w = window as unknown as Sea; if (w.__crit.podDoes()[0] === 'spyhop') return true; w.__crit.click('orca:0', 0, 0, w.__api.now()); return w.__crit.podDoes()[0] === 'spyhop' }), { timeout: 20_000, intervals: [400] }).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as Sea).__crit.podDoes()[1]), { timeout: 4_000, intervals: [100] }).toBe('spyhop')
  expect(problems).toEqual([])
})

// Round 10, E13: as the light goes the bull answers the far bull back, two or three calls in all, and in the morning he
// still calls once. The start button has him call three times at any hour.
test('the bull trades two or three calls with the far bull in the evening, and calls once in the morning', async ({ page }) => {
  test.setTimeout(90_000)
  type Elk = { critter: string; does?: string[]; st: string; act?: string; bugle?: number; calls?: number; answerAt?: number | null; replyAt?: number | null }
  type Herd = { __crit: { items: Elk[]; weights: (i: number) => { hour: string }; doAct: (i: number, name: string, t: number) => boolean }; __api: { now: () => number; setClock: (c: { t: number }) => void; trigger: (id: string) => boolean } }
  const problems = await open(page, '/?homes=0&arrive=0&time=2')
  // How many times he bugles before he has no more to say, counted by when each began.
  const calls = async (start: 'act' | 'button') => {
    const began = await page.evaluate((how) => { const w = window as unknown as Herd, i = w.__crit.items.findIndex((a) => a.critter === 'elk' && (a.does ?? []).includes('bugle')); return how === 'button' ? w.__api.trigger('bugles') : w.__crit.doAct(i, 'bugle', w.__api.now()) }, start)
    expect(began, 'he bugles').toBe(true)
    const at = new Set<number>()
    await expect.poll(async () => { const s = await page.evaluate(() => { const a = (window as unknown as Herd).__crit.items.find((e) => e.critter === 'elk' && (e.does ?? []).includes('bugle')); return a ? { t: a.bugle ?? -1, more: a.answerAt != null || a.replyAt != null } : null }); if (s) at.add(s.t); return s?.more }, { timeout: 40_000, intervals: [250] }).toBe(false)
    return at.size
  }
  expect(await calls('act'), 'in the morning').toBe(1)
  expect(await calls('button'), 'the start button').toBe(3)
  await page.evaluate(() => (window as unknown as Herd).__api.setClock({ t: 200 }))
  await expect.poll(() => page.evaluate(() => (window as unknown as Herd).__crit.weights(0).hour), { timeout: 10_000 }).toBe('evening')
  const evening = await calls('act')
  expect(evening).toBeGreaterThanOrEqual(2)
  expect(evening).toBeLessThanOrEqual(3)
  expect(problems).toEqual([])
})

// Round 8, K5: the rest of HOURS (ENGINE.md, Animals: an entry can make some acts come up more often, more, and all
// of them, often, and widen or narrow an animal's range, roam). __crit.weights(i) says what the animal's next choice
// would be by the hour it is now: its chance of each act, and its range. A bull elk beds more at midday and bugles
// more in the evening; a sow bear keeps closer at midday and roams wider in the evening.
test('the hour leans on what an animal does and how far it strays', async ({ page }) => {
  type Weights = { hour: string; acts: Record<string, number>; range: number }
  type Lean = { __crit: { items: { critter: string; sow?: boolean; does?: string[] }[]; weights: (i: number) => Weights | null }; __api: { setClock: (c: { t: number }) => void } }
  const problems = await open(page, '/?homes=0&time=2')
  const [elk, bear] = await page.evaluate(() => { const c = (window as unknown as Lean).__crit; return [c.items.findIndex((a) => a.critter === 'elk' && (a.does ?? []).includes('bugle')), c.items.findIndex((a) => a.sow)] })
  expect(elk, 'a bull elk').toBeGreaterThanOrEqual(0)
  expect(bear, 'a sow bear').toBeGreaterThanOrEqual(0)
  const at = async (t: number, hour: string) => {
    await page.evaluate((s) => (window as unknown as Lean).__api.setClock({ t: s }), t)
    await expect.poll(() => page.evaluate((i) => (window as unknown as Lean).__crit.weights(i)?.hour, elk), { timeout: 10_000 }).toBe(hour)
    return page.evaluate(([e, b]) => { const c = (window as unknown as Lean).__crit; return { elk: c.weights(e as number) as Weights, bear: c.weights(b as number) as Weights } }, [elk, bear])
  }
  const sum = (w: Weights) => Object.values(w.acts).reduce((s, v) => s + v, 0)
  const morning = await at(2, 'morning'), midday = await at(120, 'midday'), evening = await at(230, 'evening')
  // more: the bull beds more at midday, and bugles more in the evening, than in the morning.
  expect(midday.elk.acts.bed).toBeGreaterThan((morning.elk.acts.bed ?? 0) * 2)
  expect(evening.elk.acts.bugle).toBeGreaterThan((morning.elk.acts.bugle ?? 0) * 2)
  // often: at midday and in the evening he takes up an act more often at all.
  expect(sum(midday.elk)).toBeGreaterThan(sum(morning.elk) * 1.3)
  expect(sum(evening.elk)).toBeGreaterThan(sum(morning.elk) * 1.3)
  // roam: the sow's range is narrower at midday and wider in the evening.
  expect(midday.bear.range).toBeLessThan(morning.bear.range * 0.8)
  expect(evening.bear.range).toBeGreaterThan(morning.bear.range * 1.3)
  expect(problems).toEqual([])
})

// Round 10, E9: the rows of HOURS for the animals that are not walkers. The squirrels bury more in the evening, the
// osprey fishes most in the morning, the whale lifts its flukes most while the tide comes in, and the eagle roosts at
// Dusk: no flight sets out until its start button asks for one.
test('the squirrels, the osprey, the whale and the eagle live by the hour too', async ({ page }) => {
  type Weights = { hour: string; acts: Record<string, number> }
  type Birds = { __crit: { weights: (i: string, tide?: boolean) => Weights; birds: (t: number) => { eagle: { roosts: boolean; up: boolean; s: number } } }; __api: { now: () => number; trigger: (id: string) => boolean; setClock: (c: { t: number }) => void } }
  const problems = await open(page, '/?homes=0&arrive=0&time=2')
  const at = async (t: number, hour: string) => {
    await page.evaluate((s) => (window as unknown as Birds).__api.setClock({ t: s }), t)
    await expect.poll(() => page.evaluate(() => (window as unknown as Birds).__crit.weights('squirrel').hour), { timeout: 10_000 }).toBe(hour)
    return page.evaluate(() => { const c = (window as unknown as Birds).__crit; return { squirrel: c.weights('squirrel').acts, osprey: c.weights('osprey').acts, slack: c.weights('whale').acts, flood: c.weights('whale', true).acts } })
  }
  const morning = await at(2, 'morning'), midday = await at(120, 'midday'), evening = await at(230, 'evening')
  expect(evening.squirrel.bury).toBeGreaterThan((midday.squirrel.bury ?? 1) * 2)
  expect(morning.osprey.stick).toBeLessThan((midday.osprey.stick ?? 0) / 2)
  expect(midday.flood.fluke).toBeGreaterThan((midday.slack.fluke ?? 1) * 2)
  // The eagle: whatever it was at, it is on its perch asleep before long, and stays there past the time of its next flight.
  const eagle = () => page.evaluate(() => { const w = window as unknown as Birds; return w.__crit.birds(w.__api.now()).eagle })
  await at(312, 'dusk')
  await expect.poll(async () => (await eagle()).roosts, { timeout: 30_000 }).toBe(true)
  // Asked, it flies.
  expect(await page.evaluate(() => (window as unknown as Birds).__api.trigger('eagle'))).toBe(true)
  await expect.poll(async () => (await eagle()).up, { timeout: 5_000 }).toBe(true)
  await expect.poll(async () => { const e = await eagle(); return !e.up }, { timeout: 30_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 10, E10: more kinds of place. A nanny and her kid stand on high ground in the morning, the herd and the bears
// lie in the shade of the trees at midday, and at Dusk the herd drinks first and then goes to its bed ground, all of
// it together, and sleeps there. The table holds each: an animal goes where its row says, or stays at home.
test('goats stand on a ridge in the morning, elk and bears lie in the shade at midday, and the herd beds down after it has drunk', async ({ page }) => {
  test.setTimeout(120_000)
  type Beast = { critter: string; walker?: boolean; sow?: boolean; mum?: unknown; spots?: unknown; x: number; y: number; hx: number; hy: number; st: string; act?: string; homing?: boolean; away?: { at: string; home: number[] } | null }
  type Places = { __crit: { items: Beast[]; weights: (i: number) => { hour: string; acts: Record<string, number> } }; __api: { setClock: (c: { mode?: string; t?: number }) => void } }
  const problems = await open(page, '/?homes=0&arrive=0&time=2&bear=0&speed=4')
  const at = (kind: string) => page.evaluate((k) => (window as unknown as Places).__crit.items.flatMap((a, i) => (a.critter === k && a.walker && !a.mum && !a.spots ? [{ i, at: a.away?.at ?? 'home', there: !a.homing && Math.hypot(a.x - a.hx, a.y - a.hy) < 60 }] : [])), kind)
  const hour = async (t: number, name: string) => {
    await page.evaluate((s) => (window as unknown as Places).__api.setClock({ t: s }), t)
    // The hour the animals have been told, a frame after the clock's.
    await expect.poll(() => page.evaluate(() => (window as unknown as Places).__crit.weights(0).hour), { timeout: 10_000 }).toBe(name)
  }
  await hour(2, 'morning')
  expect((await at('goat')).map((a) => a.at)).toContain('ridge')
  await hour(100, 'midday')
  expect((await at('goat')).map((a) => a.at)).not.toContain('ridge')
  expect((await at('elk')).filter((a) => a.at === 'shade').length).toBeGreaterThan(2)
  expect((await at('bear')).map((a) => a.at)).toEqual(['shade'])
  // Dusk, held: to the water, and once they have all been there a while, on to the bed ground, none before the others.
  await page.evaluate(() => (window as unknown as Places).__api.setClock({ mode: 'dusk' }))
  await expect.poll(async () => (await at('elk')).every((a) => a.at === 'water' && a.there), { timeout: 40_000, intervals: [100] }).toBe(true)
  await expect.poll(async () => (await at('elk')).filter((a) => a.at === 'bedground' && a.there).length, { timeout: 40_000 }).toBeGreaterThan(2)
  expect((await at('elk')).filter((a) => a.at === 'water'), 'none is left at the water').toEqual([])
  const [bull] = await at('elk')
  expect(await page.evaluate((i) => (window as unknown as Places).__crit.weights(i).acts.bed, bull?.i ?? 0), 'it sleeps there').toBeGreaterThan(0.5)
  expect(problems).toEqual([])
})

// Round 10, E14: at the water at Dusk each elk of the herd stands at a bank, turned to it, and drinks. One of those that
// have come always has its head up, and it is not always the same one. On a stopped clock, looked at four times a second.
test('the herd lines the bank at Dusk and drinks, one always looking up', async ({ page }) => {
  test.setTimeout(150_000)
  type Elk = { critter: string; st: string; x: number; y: number; faces: number; flip: boolean; bm: unknown; f: { drink: unknown[] }; homing?: boolean; away?: { at: string } | null; bank?: number[] | null }
  type Water = { __crit: { items: Elk[] }; __api: { setClock: (c: { mode: string }) => void } }
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=230')
  await page.evaluate(() => (window as unknown as Water).__api.setClock({ mode: 'dusk' }))
  const herd = () => page.evaluate(() => (window as unknown as Water).__crit.items.filter((a) => a.critter === 'elk').map((a) => ({ here: a.away?.at === 'water' && !a.homing && a.st !== 'walk', down: a.st === 'graze', drinks: a.f.drink.includes(a.bm), bank: !!a.bank && a.x === a.bank[0] && a.y === a.bank[1], turned: !!a.bank && a.faces * (a.flip ? -1 : 1) === a.bank[2] })))
  const looked = new Set<number>(), drank = new Set<number>(), bad: string[] = []
  for (let k = 0; k < 160 && (looked.size < 2 || drank.size < 3); k++) {
    await page.clock.runFor(250)
    const all = await herd(), here = all.filter((a) => a.here)
    if (here.length < 3) continue
    if (here.every((a) => a.down)) bad.push(`at ${k / 4} s all ${here.length} have their heads down`)
    for (const [i, a] of all.entries()) if (a.here && a.bank) { if (!a.turned) bad.push(`at ${k / 4} s elk ${i} is not turned to the water`); if (a.drinks) drank.add(i); else if (!a.down) looked.add(i) }
  }
  expect(bad).toEqual([])
  expect(drank.size, 'how many drink').toBeGreaterThanOrEqual(3)
  expect(looked.size, 'how many take a turn to look up').toBeGreaterThanOrEqual(2)
  expect(problems).toEqual([])
})

// Round 10, E12: at Dusk one ram of a band walks to the lip of its bench and stands there with its head up, and in the
// morning it is back with the others. Every band's home is in use here, since a bench with no such corner has none.
test('at Dusk one sheep of a band stands on the lip of its bench, and the others keep to their home', async ({ page }) => {
  test.setTimeout(90_000)
  type Beast = { critter: string; x: number; y: number; hx: number; hy: number; st: string; bm: unknown; f: { proud?: unknown }; homing?: boolean; away?: { at: string } | null }
  type Bands = { __crit: { items: Beast[]; weights: (i: number) => { hour: string } }; __api: { setClock: (c: { mode?: string; t?: number }) => void; spawn: (kind: string, n: string) => void } }
  const problems = await open(page, '/?homes=0&arrive=0&time=230&speed=4')
  await page.evaluate(() => (window as unknown as Bands).__api.spawn('sheep', 'all'))
  const sheep = () => page.evaluate(() => (window as unknown as Bands).__crit.items.filter((a) => a.critter === 'sheep').map((a) => ({ at: a.away?.at ?? 'home', on: !a.homing && a.x === a.hx && a.y === a.hy, st: a.st, proud: !!a.f.proud && a.bm === a.f.proud })))
  await page.evaluate(() => (window as unknown as Bands).__api.setClock({ mode: 'dusk' }))
  await expect.poll(async () => { const lip = (await sheep()).filter((a) => a.at === 'lip'); return lip.length > 0 && lip.every((a) => a.on && a.st === 'look' && a.proud) }, { timeout: 60_000 }).toBe(true)
  const all = await sheep(), lips = all.filter((a) => a.at === 'lip').length
  expect(all.length, 'most of each band stays at home').toBeGreaterThanOrEqual(lips * 2)
  await page.evaluate(() => (window as unknown as Bands).__api.setClock({ mode: 'auto', t: 2 }))
  await expect.poll(async () => (await sheep()).every((a) => a.at === 'home' && !a.proud), { timeout: 10_000 }).toBe(true)
  expect(problems).toEqual([])
})

// Round 10, E11: the animals of the side scenes read the same table. At midday the larch basin's goats lie down for a
// part of the time, and its pika goes for flowers less often than in the evening. At Dusk the marmots of the lakeside and
// of the walk to camp are down their burrows, and a tap on the lakeside's rock still brings its marmot up.
test('the animals of the side scenes live by the hour as the map\'s do', async ({ page }) => {
  test.setTimeout(90_000)
  type Note = { k: string; st: string; x: number }
  type Scene = { __animals: () => Note[]; __api: { jumpTo: (n: string) => Promise<boolean>; setClock: (c: { mode?: string; t?: number }) => void; clock: () => { hour: string }; hitAt: (act: string) => number[] | null } }
  const problems = await open(page, '/?arrive=0&time=100&speed=2')
  const into = async (scene: string) => {
    expect(await page.evaluate((n) => (window as unknown as Scene).__api.jumpTo(n), scene)).toBe(true)
    await expect.poll(async () => (await info(page))?.scene, { timeout: 15_000 }).toBe(scene)
    await page.evaluate(() => (window as unknown as Scene).__animals())
  }
  const hour = async (c: { mode?: string; t?: number }, name: string) => {
    await page.evaluate((v) => (window as unknown as Scene).__api.setClock(v), c)
    await expect.poll(() => page.evaluate(() => (window as unknown as Scene).__api.clock().hour), { timeout: 10_000 }).toBe(name)
    await page.waitForTimeout(300)
  }
  const marmots = () => page.evaluate(() => (window as unknown as Scene).__animals().filter((a) => a.k === 'marmot').length)
  // Over 12 seconds: how many looks found a goat lying down, and how often the pika set off across to its other rock.
  const watch = () => page.evaluate(async () => {
    const w = window as unknown as Scene
    let lying = 0, trips = 0, was: number | null = null, at = 0
    for (let k = 0; k < 120; k++) {
      const all = w.__animals(), pika = all.find((a) => a.k === 'pika')
      if (all.some((a) => a.k === 'goat' && a.st === 'bed')) lying++
      if (pika) { if (was != null && was - at < 11 && pika.x - at >= 11) trips++; at = Math.min(at || pika.x, pika.x); was = pika.x }
      await new Promise((r) => setTimeout(r, 100))
    }
    return { lying, trips }
  })
  await into('larches')
  await hour({ t: 100 }, 'midday')
  const midday = await watch()
  await hour({ t: 200 }, 'evening')
  const evening = await watch()
  expect(midday.lying).toBeGreaterThan(0)
  expect(evening.lying).toBe(0)
  expect(evening.trips).toBeGreaterThan(midday.trips)
  await into('lakeside')
  expect(await marmots()).toBe(1)
  await hour({ mode: 'dusk' }, 'dusk')
  await expect.poll(marmots, { timeout: 5_000 }).toBe(0)
  // Still there to be found: a tap on its rock brings it up.
  const from = (await info(page))?.p ?? 0
  let spot = await spotOf(page, 'marmot')
  for (let k = 1; k < 40 && !spot; k++) {
    await page.evaluate((f) => (window.__api as unknown as { scrub: (f: number) => void }).scrub(f), from + k * 0.004)
    await page.waitForTimeout(150)
    spot = await spotOf(page, 'marmot')
  }
  expect(spot, 'its rock in the view').not.toBeNull()
  expect(await marmots()).toBe(0)
  await page.mouse.click(spot![0], spot![1])
  await expect.poll(marmots, { timeout: 2_000, intervals: [50] }).toBe(1)
  await expect.poll(marmots, { timeout: 5_000 }).toBe(0)
  await into('approach')
  await expect.poll(marmots, { timeout: 5_000 }).toBe(0)
  await hour({ mode: 'day', t: 200 }, 'evening')
  await expect.poll(marmots, { timeout: 5_000 }).toBe(2)
  expect(problems).toEqual([])
})

// After round 8: CI's soak found two elk bedded down on top of each other a minute apart. A walk can end short of
// where it was going (a bugle stops the herd to listen, a step it may not take, a click), and one that ended on top of
// another stayed there: its acts and its grazing begin in place. Now it steps aside before it does anything in place.
// A cow is left where such a walk leaves one, on top of another as she beds at midday, three times over; each time the
// two are apart by the soak's own rule (half the narrower one's width across, or two pixels deep) within a few seconds.
test('a walker left on top of another steps aside before it does anything in place', async ({ page }) => {
  type Elk = { critter: string; walker?: boolean; does?: string[]; x: number; y: number; fx: number; fy: number; tx: number; ty: number; st: string; act?: string; until: number; goal: unknown; path: unknown; homing: boolean; file?: unknown; bm?: { w: number } }
  type Herd = { __crit: { items: Elk[]; doAct: (i: number, name: string, t: number) => boolean; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { now: () => number } }
  const problems = await open(page, '/?homes=0&time=120')
  const cows = await page.evaluate(() => (window as unknown as Herd).__crit.items.flatMap((a, i) => (a.critter === 'elk' && a.walker && !(a.does ?? []).includes('bugle') ? [i] : [])))
  expect(cows.length, 'two cows').toBeGreaterThan(1)
  const [lying, left] = cows as [number, number]
  const apart = () => page.evaluate(([i, j]) => { const c = (window as unknown as Herd).__crit, a = c.items[i as number] as Elk, b = c.items[j as number] as Elk
    return Math.abs(a.x - b.x) >= Math.min(a.bm?.w ?? 0, b.bm?.w ?? 0) / 2 || Math.abs(a.y - b.y) >= 2 }, [lying, left])
  for (let round = 0; round < 3; round++) {
    const put = await page.evaluate(([i, j]) => {
      const w = window as unknown as Herd, c = w.__crit, t = w.__api.now(), a = c.items[i as number] as Elk, b = c.items[j as number] as Elk
      // On a slow page the herd is on its way to the trail by now (round 10, E5). Both are taken out of that first, as the
      // game's own move does (put() in critters.js), or the one first in line would stand and wait for him where she is put.
      a.file = b.file = null
      if (!c.doAct(i as number, 'bed', t)) return false
      // Four pixels to one side of her, on ground a land animal may stand on, looking about as the bugle left it.
      const x = [a.fx + 4, a.fx - 4].find((v) => c.collide.canBe('land', Math.round(v), Math.round(a.fy), 0))
      if (x == null) return false
      Object.assign(b, { fx: x, x: Math.round(x), tx: x, fy: a.fy, y: Math.round(a.fy), ty: a.fy, st: 'look', until: t + 0.5, goal: null, path: null, homing: false })
      return true
    }, [lying, left])
    expect(put, `round ${round + 1}: one bedded and the other on top of her`).toBe(true)
    expect(await apart()).toBe(false)
    await expect.poll(apart, { timeout: 8_000, message: `round ${round + 1}: the two are apart` }).toBe(true)
    expect(await page.evaluate((i) => (window as unknown as Herd).__crit.items[i]?.st, lying), 'she is still bedded').toBe('act')
  }
  expect(problems).toEqual([])
})

// After round 8: CI's soak found the sow in a walk at the same pixel minute after minute. Her own cubs, beside her as
// they keep, made the spot she came to taken, so she stepped five pixels aside, and they made that one taken too, so
// she stepped back, once a second for ever. A walk that ends beside her cubs now leaves her where it ends, as her
// mother, her young and her twin leave any animal that only asks whether it may stay where it is. Three times over.
test('the sow is not walked off her spot by her own cubs', async ({ page }) => {
  type Bear = { sow?: boolean; roamer?: boolean; cub?: boolean; mum?: Bear; x: number; y: number; fx: number; fy: number; tx: number; ty: number; st: string; until: number; goal: unknown; path: unknown; homing: boolean }
  type Den = { __crit: { items: Bear[] }; __api: { now: () => number } }
  const problems = await open(page, '/?homes=0&bear=0')
  for (let round = 0; round < 3; round++) {
    // She is a step from where she is going, and her cubs are two pixels to either side of it, looking about.
    const at = await page.evaluate(() => {
      const w = window as unknown as Den, t = w.__api.now(), s = w.__crit.items.find((a) => a.sow && !a.roamer)
      if (!s) return null
      const cubs = w.__crit.items.filter((b) => b.cub && b.mum === s)
      cubs.forEach((b, n) => { const x = s.fx + (n ? 2 : -2); Object.assign(b, { fx: x, x: Math.round(x), tx: x, fy: s.fy, y: Math.round(s.fy), ty: s.fy, st: 'look', until: t + 0.5, goal: null, path: null, homing: false }) })
      Object.assign(s, { st: 'walk', tx: s.fx, ty: s.fy, goal: null, path: null, homing: false })
      return cubs.length === 2 ? [s.fx, s.fy] : null
    })
    expect(at, `round ${round + 1}: the sow and her two cubs`).not.toBeNull()
    await expect.poll(() => page.evaluate(() => (window as unknown as Den).__crit.items.find((a) => a.sow && !a.roamer)?.st), { timeout: 5_000, message: `round ${round + 1}: she has come to where she was going` }).not.toBe('walk')
    expect(await page.evaluate(() => { const s = (window as unknown as Den).__crit.items.find((a) => a.sow && !a.roamer); return s && [s.fx, s.fy] }), `round ${round + 1}: she is where her walk ended`).toEqual(at)
  }
  expect(problems).toEqual([])
})

// A walker that has stepped aside, and finds the spot it came to taken as well, tries the next spot and not the one
// it has just left, which may be free again a second later and taken again a second after that. A cow is left on top
// of another bedded down at midday and steps aside five pixels; before she gets there the bedded one is put on the
// spot she is making for and a third bedded five pixels beyond it, so the first free spot from there is the one she left.
test('a walker that steps aside does not step back to where it was', async ({ page }) => {
  type Elk = { critter: string; walker?: boolean; does?: string[]; x: number; y: number; fx: number; fy: number; tx: number; ty: number; st: string; until: number; goal: unknown; path: unknown; homing: boolean }
  type Herd = { __crit: { items: Elk[]; doAct: (i: number, name: string, t: number) => boolean; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { now: () => number } }
  type Three = { lying: number; mover: number; third: number }
  const problems = await open(page, '/?homes=0&time=120')
  const cows = await page.evaluate(() => (window as unknown as Herd).__crit.items.flatMap((a, i) => (a.critter === 'elk' && a.walker && !(a.does ?? []).includes('bugle') ? [i] : [])))
  expect(cows.length, 'three cows').toBeGreaterThan(2)
  const [lying, mover, third] = cows as [number, number, number], who: Three = { lying, mover, third }
  // The first cow beds near where she is, on a spot with ground for twelve pixels down from it and nobody else near,
  // and the second is put on top of her.
  const from = await page.evaluate(({ lying, mover, third }: Three) => {
    const w = window as unknown as Herd, c = w.__crit, t = w.__api.now(), a = c.items[lying] as Elk, b = c.items[mover] as Elk, d = c.items[third] as Elk
    const land = (x: number, y: number) => c.collide.canBe('land', Math.round(x), Math.round(y), 0), others = c.items.filter((e) => e !== a && e !== b && e !== d)
    let p: [number, number] | undefined
    for (let r = 0; r < 60 && !p; r += 2) for (const [ox, oy] of [[r, 0], [-r, 0], [0, r], [0, -r]] as [number, number][]) { const x = Math.round(a.fx) + ox, y = Math.round(a.fy) + oy
      if (Array.from({ length: 20 }, (_, n) => n - 7).every((dy) => land(x, y + dy)) && others.every((e) => Math.abs(e.x - x) > 24 || Math.abs(e.y - y) > 16)) { p = [x, y]; break } }
    if (!p || !c.doAct(lying, 'bed', t) || !c.doAct(third, 'bed', t)) return null
    const [x, y] = p
    Object.assign(a, { fx: x, x, tx: x, fy: y, y, ty: y })
    // The third is bedded well away until she is wanted.
    Object.assign(d, { fx: x, x, fy: y - 40, y: y - 40 })
    Object.assign(b, { fx: x, x, tx: x, fy: y, y, ty: y, st: 'look', until: t + 0.3, goal: null, path: null, homing: false })
    return p
  }, who)
  expect(from, 'one bedded on ground with room below her, and another on top of her').not.toBeNull()
  const [px, py] = from as [number, number]
  // She sets off five pixels down, and on her way there the spot is taken and the one beyond it too.
  const moved = await (async () => {
    for (let k = 0; k < 100; k++) {
      const done = await page.evaluate(({ lying, mover, third, x, y }: Three & { x: number; y: number }) => {
        const c = (window as unknown as Herd).__crit, a = c.items[lying] as Elk, b = c.items[mover] as Elk, d = c.items[third] as Elk
        if (b.st !== 'walk') return null
        if (Math.abs(b.tx - x) > 0.01 || Math.abs(b.ty - (y + 5)) > 0.01 || Math.hypot(b.tx - b.fx, b.ty - b.fy) < 1.5) return false
        Object.assign(a, { fy: y + 5, y: Math.round(y + 5) }); Object.assign(d, { fx: x, x: Math.round(x), fy: y + 10, y: Math.round(y + 10) })
        return true
      }, { ...who, x: px, y: py })
      if (done !== null) return done
      await page.waitForTimeout(50)
    }
    return null
  })()
  expect(moved, 'she stepped five pixels down and the two were put in her way before she got there').toBe(true)
  // Once there, she makes for somewhere else, or stays.
  const next = () => page.evaluate((j) => { const b = (window as unknown as Herd).__crit.items[j] as Elk; return { st: b.st, tx: b.tx, ty: b.ty } }, mover)
  await expect.poll(async () => { const n = await next(); return n.st !== 'walk' || Math.abs(n.ty - (py + 5)) > 0.01 }, { timeout: 5_000 }).toBe(true)
  const n = await next()
  expect(n.st === 'walk' && Math.abs(n.tx - px) < 1.5 && Math.abs(n.ty - py) < 1.5, `she makes for ${n.tx.toFixed(1)},${n.ty.toFixed(1)} (${n.st}), not back to ${px.toFixed(1)},${py.toFixed(1)}`).toBe(false)
  expect(problems).toEqual([])
})

// Round 10, E2: young that find their way. On the crowded map, where every kind stands on every home it has, each young
// animal starts where its mother could walk straight to it: the kid of one of the goats' homes started across a stream.
type Young = { critter: string; cub?: boolean; mum?: Young | null; roamer?: boolean; x: number; y: number; fx: number; fy: number }
type Nursery = { __crit: { items: Young[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { spawnList: () => { kind: string }[]; spawn: (kind: string, i: number | 'all') => boolean } }
test('every young animal starts on ground its mother can walk straight to', async ({ page }) => {
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=100')
  const young = await page.evaluate(() => {
    const w = window as unknown as Nursery, out: { kind: string; at: string; dry: boolean; far: number }[] = []
    for (const k of new Set(w.__api.spawnList().map((s) => s.kind))) w.__api.spawn(k, 'all')
    for (const a of w.__crit.items) {
      const m = a.mum
      if (!m) continue
      const n = 400, dry = Array.from({ length: n + 1 }, (_, k) => k / n).every((s) => w.__crit.collide.canBe('land', Math.round(m.x + (a.x - m.x) * s), Math.round(m.y + (a.y - m.y) * s), 0))
      out.push({ kind: a.critter, at: `${a.x}, ${a.y}`, dry, far: Math.round(Math.hypot(a.x - m.x, (a.y - m.y) / 0.6)) })
    }
    return out
  })
  expect([...new Set(young.map((y) => y.kind))].sort()).toEqual(['bear', 'goat', 'moose'])
  expect(young.filter((y) => !y.dry || y.far > 40)).toEqual([])
  expect(problems).toEqual([])
})

// A kid, a calf and a cub, each put where one was left behind in the soaks and its mother where she was, with no
// straight way between them. She stays where she is, and it is beside her within half a minute.
test('a kid, a calf and a cub left behind each find a way back to the mother', async ({ page }) => {
  test.setTimeout(90_000)
  // In the evening, when the hour sends none of the three away from its home (at midday the sow keeps to the shade).
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=200')
  const rows: [string, [number, number], [number, number]][] = [['goat', [1781, 460], [1665, 454]], ['moose', [1504, 742], [1463, 807]], ['bear', [764, 1061], [700, 965]]]
  await page.evaluate((all) => {
    for (const [kind, at, hers] of all) {
      const a = (window as unknown as Nursery).__crit.items.find((b) => b.critter === kind && b.mum) as Young
      for (const [b, [x, y]] of [[a.mum as Young, hers], [a, at]] as [Young, [number, number]][]) Object.assign(b, { fx: x, fy: y, x, y, tx: x, ty: y, st: b.cub ? 'idle' : 'look', until: 1e9, goal: null, path: null, homing: false })
    }
  }, rows)
  const far = () => page.evaluate((kinds) => kinds.map((k) => { const a = (window as unknown as Nursery).__crit.items.find((b) => b.critter === k && b.mum) as Young, m = a.mum as Young; return Math.round(Math.hypot(a.fx - m.fx, (a.fy - m.fy) / 0.6)) }), rows.map((r) => r[0]))
  for (const d of await far()) expect(d, 'left behind').toBeGreaterThan(100)
  for (let s = 0; s < 60 && (await far()).some((d) => d > 35); s++) await page.clock.runFor(500)
  for (const [i, d] of (await far()).entries()) expect(d, `how far the ${rows[i]?.[0]}'s young is from its mother`).toBeLessThanOrEqual(35)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, E15: now and then a climbing cub loses its hold just above the ground. The start button has one do it: it
// comes down on its rump beside the trunk, on ground it may stand on, shakes itself and gets on with its day.
test('a cub falls off its trunk, sits down hard and shakes itself', async ({ page }) => {
  type Cub = { cub?: boolean; sow?: boolean; st: string; x: number; y: number; hop: number; bm: unknown; f: { slip: unknown; rump: unknown[]; shake: unknown[] } }
  type Wood = { __crit: { items: Cub[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { trigger: (id: string) => boolean } }
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=200')
  expect(await page.evaluate(() => (window as unknown as Wood).__api.trigger('cubfall')), 'the start button').toBe(true)
  const seen: string[] = []
  for (let k = 0; k < 240 && !(seen.includes('shake') && seen.at(-1) === 'up'); k++) {
    await page.clock.runFor(100)
    const now = await page.evaluate(() => { const w = window as unknown as Wood, a = w.__crit.items.find((c) => c.cub && c.st === 'fall'); return a ? { at: a.bm === a.f.slip ? 'slip' : a.f.rump.includes(a.bm) ? 'rump' : a.f.shake.includes(a.bm) ? 'shake' : 'other', land: w.__crit.collide.canBe('land', a.x, a.y, 0), hop: a.hop } : { at: w.__crit.items.some((c) => c.cub && c.st === 'climb') ? 'climb' : 'up', land: true, hop: 0 } })
    expect(now.land, `where it is at ${now.at}`).toBe(true)
    if (now.at === 'rump' || now.at === 'shake') expect(now.hop).toBe(0)
    if (seen.at(-1) !== now.at) seen.push(now.at)
  }
  expect(seen.slice(seen.indexOf('climb'))).toEqual(['climb', 'slip', 'rump', 'shake', 'up'])
  expect(problems).toEqual([])
})

// Round 10, E15: a cub asked to climb takes a trunk whose foot is ground it may stand on, since that is where it is set.
// The sow and her cubs are put beside every trunk of the map that has its foot in water or in a rock, and asked each time.
test('a cub climbs no trunk whose foot is in the water or a rock', async ({ page }) => {
  test.setTimeout(90_000)
  type Cub = { cub?: boolean; sow?: boolean; mum?: Cub; st: string; goal: string | null; trunk?: { x: number; y: number } }
  type Wood = { __crit: { items: Cub[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { trigger: (id: string) => boolean } }
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=200')
  const got = await page.evaluate(async (path) => {
    const w = window as unknown as Wood, { LAND } = (await import(path)) as { LAND: { things: { x: number; y: number; tree?: { low?: boolean; h: number } }[] } }
    const land = (x: number, y: number) => w.__crit.collide.canBe('land', x, y, 0), sow = w.__crit.items.find((a) => a.sow) as Cub, cubs = w.__crit.items.filter((a) => a.mum === sow)
    const bad: string[] = []
    let tried = 0
    for (const T of LAND.things) {
      if (!T.tree || T.tree.low || T.tree.h < 18 || land(T.x, T.y + 1)) continue
      tried++
      for (const a of [sow, ...cubs]) Object.assign(a, { fx: T.x + 3, fy: T.y + 2, x: T.x + 3, y: T.y + 2, st: a.cub ? 'idle' : 'look', goal: null })
      if (!w.__api.trigger('cubclimb')) continue
      for (const c of cubs) if (c.goal === 'trunk' && c.trunk && !land(c.trunk.x, c.trunk.y + 1)) bad.push(`${c.trunk.x}, ${c.trunk.y}`)
    }
    return { tried, bad }
  }, new URL('/land.js', page.url()).href)
  expect(got.tried, 'trunks with no ground at the foot').toBeGreaterThan(0)
  expect(got.bad, 'trunks chosen that a cub may not stand at').toEqual([])
  expect(problems).toEqual([])
})

// Round 9, D6: now and then the osprey comes to Reflection Lake and takes the trout that has just jumped. A click
// on it steps through its kinds of visit, and the fourth is the trout's: it hangs high a moment, then, where a
// fishing visit would still be hovering, it is down at the water a little way on, where it takes the trout.
test('the osprey stoops on a trout that has jumped and takes it', async ({ page }) => {
  type Osp = { dive: [number, number]; s: number; inn: number; kind: string; take: number }
  type Lake = { __crit: { birds: (t: number) => { osprey: Osp | null }; click: (id: string, x: number, y: number, t: number) => unknown; now: (key: string) => number[] | null }; __api: { now: () => number; showEvent: (id: string) => number } }
  const problems = await open(page, '/?homes=0&arrive=0&speed=0.5')
  await page.evaluate(() => { const w = window as unknown as Lake; w.__api.showEvent('osprey'); for (let k = 0; k < 4; k++) w.__crit.click('air:osprey', 0, 0, w.__api.now()) })
  const look = () => page.evaluate(() => { const w = window as unknown as Lake, o = w.__crit.birds(w.__api.now()).osprey; return o && { ...o, a: o.s - o.inn, at: w.__crit.now('osprey') } })
  expect((await look())?.kind).toBe('trout')
  const log: { a: number; x: number; y: number }[] = []
  let take = 0, dive: [number, number] = [0, 0]
  await expect.poll(async () => { const o = await look(); if (!o) return 9; take = o.take; dive = o.dive; if (o.at) log.push({ a: o.a, x: o.at[0] ?? 0, y: o.at[1] ?? 0 }); return o.a }, { timeout: 60_000, intervals: [50] }).toBeGreaterThan(2)
  const hang = log.filter((p) => p.a >= 0 && p.a < 0.45), strike = log.filter((p) => p.a > take + 0.05 && p.a < take + 0.45)
  expect(hang.length, 'seen while it hangs').toBeGreaterThan(0)
  expect(strike.length, 'seen at the strike').toBeGreaterThan(0)
  // It hangs 18 rows over the dive point. The strike is at most 7 over the water, but the water it strikes may lie up
  // to 4 rows above the dive point, where the ducks leave room (troutTake() in critters.js), so up to 11 over it.
  for (const p of hang) expect(dive[1] - p.y, `high over the water at ${p.a.toFixed(2)}`).toBeGreaterThan(15)
  for (const p of strike) {
    expect(dive[1] - p.y, `down at the water at ${p.a.toFixed(2)}`).toBeLessThan(13)
    expect(Math.abs(p.x - dive[0]), `a little way on at ${p.a.toFixed(2)}`).toBeGreaterThan(7)
  }
  expect(problems).toEqual([])
})

// The page on a clock that only the test moves, with the visit's own dice fixed: what an animal does is the same on every run.
async function stopped(page: Page, address: string): Promise<string[]> {
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  const problems = await open(page, address)
  await page.clock.runFor(200)
  return problems
}

// After the crowded map's soak in round 10: an elk on its way to water at Dusk was stopped by the first step of its walk
// from 636, 780 toward 556, 724, at every Dusk. The line it had looked along cuts the corner of one pixel no animal may
// stand on, a quarter of a pixel long, and the look passed over it. A walk is stopped nowhere on that way now.
test('an elk is not stopped by a corner its line crosses', async ({ page }) => {
  test.setTimeout(90_000)
  type Elk = { critter: string; walker?: boolean; fx: number; fy: number; balks?: number }
  type Herd = { __crit: { items: Elk[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } } }
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=100')
  const [n, start, corner] = await page.evaluate(() => {
    const c = (window as unknown as Herd).__crit, i = c.items.findIndex((a) => a.critter === 'elk' && a.walker)
    Object.assign(c.items[i] as Elk, { fx: 636, fy: 780, x: 636, y: 780, tx: 636, ty: 780, hx: 532, hy: 700, st: 'look', until: 0, away: null, homing: true, path: [[628, 772], [620, 764], [612, 756], [604, 748], [596, 740], [588, 732], [572, 732], [556, 724], [548, 716], [540, 708], [532, 700]], tries: 0, wait: 0, balks: 0 })
    return [i, c.collide.canBe('land', 636, 780, 0), c.collide.canBe('land', 635, 780, 0)] as const
  })
  expect(start, 'it stands on ground').toBe(true)
  expect(corner, 'the corner is no ground').toBe(false)
  const elk = () => page.evaluate((i) => { const a = (window as unknown as Herd).__crit.items[i] as Elk; return { left: Math.round(Math.hypot(a.fx - 532, a.fy - 700)), balks: a.balks } }, n)
  for (let s = 0; s < 60 && (await elk()).left > 25; s++) await page.clock.runFor(1000)
  expect(await elk()).toMatchObject({ balks: 0 })
  expect((await elk()).left, 'how far it still is from the end of its way').toBeLessThanOrEqual(25)
  expect(problems).toEqual([])
})

// Round 10, E4: an animal whose way crosses the trail lets him by. One of every kind that walks, and a cub, is put nine
// pixels above the trail that runs east from the junction, each on its way straight down over it. While he runs
// toward them none sets foot on the trail, and each goes on once he has passed. When he stops short of them instead,
// they go on while he stands there, so that none waits for ever.
type Crosser = { critter: string; walker?: boolean; cub?: boolean; sow?: boolean; mum?: unknown; spots?: unknown; fx: number; fy: number; st: string }
type Lane = { __crit: { items: Crosser[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { trailAt: (path: string, s: number) => [number, number]; setRoute: (r: string) => Promise<void>; start: () => void; stop: () => void }; __info: { S: number; fx: number; o: { x: number; y: number } } }
test('every animal on its way over the trail lets him by, and goes on when he has passed or stops', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=100')
  await page.evaluate(() => (window as unknown as Lane).__api.setRoute('stack'))
  // Each at a column of its own, with ground all the way down it. Answers each one's number and the trail's row there.
  const put = () => page.evaluate(() => {
    const w = window as unknown as Lane, c = w.__crit, i = w.__info, k = 1 / i.S, taken: number[] = []
    const trail = Array.from({ length: 200 }, (_, n) => w.__api.trailAt('stack', n / 400)).map(([x, y]) => [Math.round(x * k + i.o.x), Math.round(y * k + i.o.y)] as [number, number])
    const kinds: ((a: Crosser) => boolean)[] = [(a) => a.critter === 'elk', (a) => a.critter === 'goat' && !a.mum && !a.spots, (a) => a.critter === 'sheep', (a) => a.critter === 'moose' && !a.mum, (a) => a.critter === 'bear' && !!a.walker, (a) => !!a.cub]
    return kinds.map((is) => {
      const n = c.items.findIndex(is), at = trail.find(([x, y]) => x > 1230 && x < 1370 && taken.every((t) => Math.abs(t - x) >= 14) && Array.from({ length: 40 }, (_, d) => y - 14 + d).every((q) => c.collide.canBe('land', x, q, 0)))
      if (n < 0 || !at) return null
      const [x, y] = at
      taken.push(x)
      Object.assign(c.items[n] as Crosser, { fx: x, fy: y - 9, x, y: y - 9, tx: x, ty: y + 22, st: 'walk', goal: null, path: null, legs: null, homing: false, fast: 0 })
      // The sow has had her look at him already (E6, below): one that stood up to look now would leave her walk at that.
      if ((c.items[n] as Crosser).sow) Object.assign(c.items[n] as Crosser, { passed: true, lastNear: 1e9 })
      return { n, x, y }
    })
  })
  type Spot = { n: number; x: number; y: number }
  // How far each is above (under 0) or below the middle of the trail, and how far he still has to run to it.
  const look = (who: Spot[]) => page.evaluate((all) => { const w = window as unknown as Lane, i = w.__info; return all.map(({ n, x, y }) => ({ kind: (w.__crit.items[n] as Crosser).critter, off: (w.__crit.items[n] as Crosser).fy - y, left: x - (i.fx + i.o.x) })) }, who)
  const who = (await put()).filter((p): p is Spot => !!p)
  expect(who.length, 'an elk, a goat, a sheep, a moose, a bear and a cub').toBe(6)
  await page.evaluate(() => (window as unknown as Lane).__api.start())
  const early = new Set<string>()
  for (let f = 0; f < 60; f++) {
    await page.clock.runFor(64)
    for (const a of await look(who)) if (a.left > 4 && a.off > -3) early.add(a.kind)
  }
  expect((await look(who)).every((a) => a.left < 0), 'he has passed them all').toBe(true)
  expect([...early], 'on the trail while he was still coming').toEqual([])
  // He runs on, and is stopped 120 pixels past the last of them: half a second after the slowest is over he would be off
  // the map, where the map's animals stand still until he is back.
  for (let s = 0; s < 24; s++) {
    const now = await look(who)
    if (now.every((a) => a.off >= 8)) break
    if (now.every((a) => a.left < -120)) await page.evaluate(() => (window as unknown as Lane).__api.stop())
    await page.clock.runFor(500)
  }
  for (const a of await look(who)) expect(a.off, `how far past the trail the ${a.kind} is once he has gone`).toBeGreaterThanOrEqual(8)
  // Again, and he stops when he is still short of the first of them.
  await page.evaluate(() => (window as unknown as Lane).__api.setRoute('stack'))
  await page.clock.runFor(200)
  const again = (await put()).filter((p): p is Spot => !!p)
  await page.evaluate(() => (window as unknown as Lane).__api.start())
  await page.clock.runFor(800)
  await page.evaluate(() => (window as unknown as Lane).__api.stop())
  expect(Math.min(...(await look(again)).map((a) => a.left)), 'he is short of them all').toBeGreaterThan(20)
  for (let s = 0; s < 24 && (await look(again)).some((a) => a.off < 8); s++) await page.clock.runFor(500)
  for (const a of await look(again)) expect(a.off, `how far past the trail the ${a.kind} is while he stands on it`).toBeGreaterThanOrEqual(8)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, E6: as he runs by the bears' clearing the sow stands up to look at him and her cubs bolt up the nearest
// trunks, until he has gone. Not on every pass, and not for ever where he stops beside her. Any order of her dice will
// do: the passes go on until she has stood at one and not at another. Seed 3 is the visit here because she stands at the
// first, not at the second and at the third, which is 37 seconds of the game's time (seed 1 takes six passes and 65).
type Bears = { __crit: { items: { sow?: boolean; cub?: boolean; st: string; act?: string; fx: number; fy: number; lift: number; flip: boolean; faces: number }[] }; __api: { start: () => void; stop: () => void; scrub: (f: number) => void; setRoute: (r: string) => Promise<void> }; __info: { p: number; fx: number; o: { x: number } } }
test('the sow stands up as he passes and her cubs bolt up the nearest trunks until he has gone', async ({ page }) => {
  test.setTimeout(180_000)
  // The morning, from its first seconds: at midday she keeps to the shade, off from the trail (E10).
  const problems = await stopped(page, '/?homes=0&bear=0&seed=3&arrive=0&time=372')
  const look = () => page.evaluate(() => { const w = window as unknown as Bears, it = w.__crit.items, sow = it.find((a) => a.sow)!, him = w.__info.fx + w.__info.o.x; return { p: w.__info.p, up: sow.st === 'act' && sow.act === 'upright', atHim: (sow.flip ? -sow.faces : sow.faces) === (him > sow.fx ? 1 : -1), cubs: it.filter((a) => a.cub).map((a) => (a.st === 'climb' ? a.lift : 0)) } })
  await page.evaluate(() => (window as unknown as Bears).__api.setRoute('spires'))
  // From a little short of the clearing.
  const setOff = async () => { await page.evaluate(() => (window as unknown as Bears).__api.scrub(0.09)); await page.clock.runFor(300); await page.evaluate(() => (window as unknown as Bears).__api.start()) }
  const stop = () => page.evaluate(() => (window as unknown as Bears).__api.stop())
  // One pass, stopped on the far side of the clearing before he leaves the map. Whether she stood as he was nearest.
  const pass = async () => {
    await setOff()
    let nearest = await look()
    let now = nearest
    for (let k = 0; k < 45 && now.p < 0.212; k++) { await page.clock.runFor(200); now = await look(); if (now.p < 0.17) nearest = now }
    await stop()
    return { nearest, gone: now }
  }
  const stood: boolean[] = []
  for (let n = 0; n < 8 && !(stood.includes(true) && stood.includes(false)); n++) {
    const { nearest, gone } = await pass()
    stood.push(nearest.up)
    if (nearest.up && stood.filter((s) => s).length === 1) {
      expect(nearest.atHim, 'she is turned to him').toBe(true)
      expect(Math.min(...gone.cubs), 'how high the lower cub is, in pixels').toBeGreaterThan(8)
      // Once he has gone she comes down, and so do they. Standing up is also one of her five things, and her cubs climb
      // when she does it by herself, so each is looked for a few times and not at one moment.
      let down = false
      for (let k = 0; k < 13 && !down; k++) { await page.clock.runFor(200); down = !(await look()).up }
      expect(down, 'she is down within two and a half seconds of his going').toBe(true)
      await page.clock.runFor(4500)
      let both = false
      for (let k = 0; k < 12 && !both; k++) { await page.clock.runFor(500); both = (await look()).cubs.every((h) => h === 0) }
      expect(both, 'the cubs are down again').toBe(true)
    } else await page.clock.runFor(5500)
  }
  expect(stood, 'passes at which she stood').toContain(true)
  expect(stood, 'and at which she did not').toContain(false)
  // He stops beside her while she stands: she comes down in the end all the same.
  let up = false
  for (let n = 0; n < 12 && !up; n++) {
    await setOff()
    for (let k = 0; k < 45 && (await look()).p < 0.15; k++) await page.clock.runFor(200)
    await stop()
    up = (await look()).up
    if (up) await page.clock.runFor(5000)
    else { await page.evaluate(() => (window as unknown as Bears).__api.scrub(0)); await page.clock.runFor(5500) }
  }
  expect(up, 'she stood at one of twelve passes').toBe(true)
  expect((await look()).up, 'she watches him while he stands there').toBe(true)
  // She stood a second or so before he stopped, and has had enough twelve seconds after that. She may stand again by
  // herself a second later, so she is looked at every fifth of a second round that moment.
  await page.clock.runFor(4500)
  let enough = false
  for (let k = 0; k < 16 && !enough; k++) { await page.clock.runFor(200); enough = !(await look()).up }
  expect(enough, 'and has had enough after twelve seconds').toBe(true)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})
// On a trail herself she walks off it and does not stop there to stand up at him. She is put on the trail east of the
// junction, on her way down over it, as he sets off toward her. Her dice are thrown again every fifteenth of a second
// (passed), so that she would stand at once if she could, and she does as soon as she is off it.
test('a sow on the trail as he comes walks off it before she stands up to look', async ({ page }) => {
  type Step = { sow?: boolean; st: string; act?: string; fx: number; fy: number; passed?: boolean }
  type On = { __crit: { items: Step[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __api: { trailAt: (path: string, s: number) => [number, number]; setRoute: (r: string) => Promise<void>; start: () => void }; __info: { S: number; o: { x: number; y: number } } }
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=100')
  await page.evaluate(() => (window as unknown as On).__api.setRoute('stack'))
  const row = await page.evaluate(() => {
    const w = window as unknown as On, i = w.__info, k = 1 / i.S, sow = w.__crit.items.find((a) => a.sow)
    const at = Array.from({ length: 200 }, (_, n) => w.__api.trailAt('stack', n / 400)).map(([x, y]) => [Math.round(x * k + i.o.x), Math.round(y * k + i.o.y)] as const).find(([x, y]) => x > 1250 && x < 1370 && Array.from({ length: 40 }, (_, d) => y - 14 + d).every((q) => w.__crit.collide.canBe('land', x, q, 0)))
    if (!sow || !at) return null
    const [x, y] = at
    Object.assign(sow, { fx: x, fy: y - 1, x, y: y - 1, tx: x, ty: y + 22, st: 'walk', goal: null, path: null, legs: null, homing: false, fast: 0 })
    return y
  })
  expect(row, 'a sow, and ground for her over the trail').not.toBeNull()
  await page.evaluate(() => (window as unknown as On).__api.start())
  let on = 0, up: number | null = null
  for (let f = 0; f < 60 && up == null; f++) {
    const now = await page.evaluate((y) => { const a = (window as unknown as On).__crit.items.find((b) => b.sow)!; a.passed = false; return { off: a.fy - y, up: a.st === 'act' && a.act === 'upright' } }, row!)
    if (now.up) up = now.off
    else if (Math.abs(now.off) < 3) on++
    await page.clock.runFor(64)
  }
  expect(on, 'looks at her while she was on the trail').toBeGreaterThan(5)
  expect(up, 'how far past the trail she was when she stood').toBeGreaterThanOrEqual(3)
  expect(problems).toEqual([])
})

// Round 10, E7 and E8: a marmot that whistles at him drops flat for a moment and sits up again, and its whistle sends
// every squirrel within 80 pixels of it running away from him. One farther off stays where it is.
type Alarm = { __sfx: string[]; __sfxAt: ([number, number] | null)[]; __api: { trigger: (n: string) => boolean; mapImage: (x: number, y: number, w: number, h: number) => unknown }; __crit: { items: { critter: string; dart?: boolean; fx: number; fy: number; st: string; bm: { w: number; h: number; oy: number; d: ArrayLike<number> } }[]; collide: { canBe: (k: string, x: number, y: number, t: number) => boolean } }; __info: { VW: number; fx: number; fy: number; o: { x: number; y: number } } }
const whistler = async (page: Page) => {
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=100')
  // Off by him first, so that the marmot has not seen him, then near him. Two squirrels: one 72 from it, one 88.
  await page.clock.runFor(200)
  const put = () => page.evaluate(() => {
    const w = window as unknown as Alarm, i = w.__info, X = Math.round(i.fx + i.o.x), Y = Math.round(i.fy + i.o.y + 14), it = w.__crit.items
    const on = (x: number, y: number) => w.__crit.collide.canBe('land', x, y, 0)
    // The marmot goes on the first ground 45 from him that has ground for them 72 and 88 farther out on the same line.
    for (let k = 0; k < 48; k++) {
      const an = (k / 48) * 2 * Math.PI, at = (r: number) => [Math.round(X + Math.cos(an) * r), Math.round(Y + Math.sin(an) * r)] as const
      if (![45, 117, 133].every((r) => on(...at(r)))) continue
      const m = it.find((a) => a.critter === 'marmot'), [near, far] = it.filter((a) => a.dart)
      if (!m || !near || !far) return null
      const set = (a: object, [x, y]: readonly [number, number], more: object) => Object.assign(a, { fx: x, fy: y, x, y, tx: x, ty: y, hx: x, hy: y }, more)
      set(m, at(45), { st: 'sun', until: 1e9, perch: 0, lift: 0 })
      set(near, at(117), { st: 'sit', until: 1e9 })
      set(far, at(133), { st: 'sit', until: 1e9 })
      return { m: it.indexOf(m), near: it.indexOf(near), far: it.indexOf(far), X, Y }
    }
    return null
  })
  return { problems, put }
}
// Whether it was sunning when he came near or sitting up already (every marmot sits up and whistles by itself now and
// then, and at the start button), the whistle at him is one more, and it ducks after that one.
for (const already of [false, true]) test(already ? 'a marmot sitting up already when he comes near whistles at him and drops flat all the same' : 'a marmot that whistles at him drops flat for a moment and sits up again', async ({ page }) => {
  const { problems, put } = await whistler(page)
  // Every marmot sits up for the first seconds of a visit: that is waited out, or it is sent up again with the button.
  if (already) expect(await page.evaluate(() => (window as unknown as Alarm).__api.trigger('marmot')), 'the marmots\' start button').toBe(true)
  await page.clock.runFor(already ? 300 : 3000)
  // The whistles heard so far. Another marmot in the view may whistle too, so it is counted as at least one more.
  const whistles = () => page.evaluate(() => (window as unknown as Alarm).__sfx.filter((n) => n === 'whistle').length)
  // How tall a marmot is drawn, in pixels.
  const tallOf = (n: number) => page.evaluate((k) => { const b = (window as unknown as Alarm).__crit.items[k]?.bm; if (!b) return 0; let top = b.h; for (let j = 0; j < b.d.length; j++) if (b.d[j]) { top = Math.floor(j / b.w); break } return b.oy + 1 - top }, n)
  const was = await tallOf(await page.evaluate(() => (window as unknown as Alarm).__crit.items.findIndex((a) => a.critter === 'marmot')))
  const before = await whistles(), at = await put()
  expect(at, 'ground for the marmot near him').not.toBeNull()
  // Every tenth of a second from when he is near it.
  const tall: number[] = []
  for (let k = 0; k < 45; k++) {
    await page.clock.runFor(100)
    tall.push(await tallOf(at!.m))
    if (k !== 5) continue
    expect((await whistles()) - before, 'whistles since he came near').toBeGreaterThanOrEqual(1)
    // One of them is heard from where the marmot is in the view: across it, -1 to 1 from the middle.
    const from = await page.evaluate(({ n, m }) => { const w = window as unknown as Alarm, i = w.__info; return { side: (2 * ((w.__crit.items[m]?.fx ?? 0) - i.o.x)) / i.VW - 1, heard: w.__sfxAt.filter((_, j) => w.__sfx[j] === 'whistle').slice(n).map((s) => s?.[0] ?? null) } }, { n: before, m: at!.m })
    expect(from.heard.some((x) => x != null && Math.abs(x - from.side) < 0.02), `a whistle from ${from.side} across, of ${JSON.stringify(from.heard)}`).toBe(true)
  }
  const up = Math.max(...tall), flat = Math.min(...tall), i = tall.indexOf(flat)
  expect(was === up, 'it was sitting up before he came').toBe(already)
  expect(up, 'sitting up').toBeGreaterThan(11)
  expect(flat, 'dropped flat').toBeLessThan(6)
  expect(i, 'it whistles first, sitting up').toBeGreaterThan(5)
  expect(tall.slice(0, i).every((h) => h === up)).toBe(true)
  expect(tall.filter((h) => h === flat).length, 'tenths of a second it lies flat').toBeGreaterThan(9)
  expect(tall.slice(-10).every((h) => h === up), 'it sits up again').toBe(true)
  // The picture of the map for the trail map's sheet is drawn without him. It has not lost sight of him over that, so it
  // stays up and does not drop flat a second time.
  await page.evaluate(() => { (window as unknown as Alarm).__api.mapImage(0, 0, 60, 40) })
  for (let k = 0; k < 20; k++) { await page.clock.runFor(100); expect(await tallOf(at!.m), 'sitting up after the map\'s picture was drawn').toBe(up) }
  expect(problems).toEqual([])
})
test('a marmot that whistles at him sends the squirrels near it running from him', async ({ page }) => {
  const { problems, put } = await whistler(page), at = await put()
  expect(at, 'ground for the marmot and two squirrels near him').not.toBeNull()
  await page.clock.runFor(100)
  const look = () => page.evaluate(({ near, far, X, Y }) => { const it = (window as unknown as Alarm).__crit.items; return [near, far].map((n) => { const a = it[n]; return { st: a?.st, off: a ? Math.hypot(a.fx - X, a.fy - Y) : 0 } }) }, at!)
  const first = await look()
  expect(first.map((a) => a.st), 'the one that hears it runs, the one that does not sits').toEqual(['run', 'sit'])
  await page.clock.runFor(1500)
  const then = await look()
  expect(then[0]?.off ?? 0, 'how far from him it is').toBeGreaterThan((first[0]?.off ?? 0) + 10)
  expect(then[1]).toEqual(first[1])
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, E5: now and then the herd crosses the bottom trail in single file ahead of him, and he stops to let them
// pass. The route's one progress number stands still meanwhile and goes on from there, no card opens, and Stop, Start,
// Space and the timeline do what they always do. More than one elk goes, each steps onto the trail at the same spot a
// second or more after the one before it, and all of them are over it when he runs on.
type Herd = { __crit: { items: { critter: string; fx: number; fy: number; homing?: boolean; file?: unknown }[]; holds: () => boolean; where: (n: string) => [number, number] | null }; __api: { trigger: (n: string) => boolean; start: () => void; stop: () => void; scrub: (f: number) => void; setRoute: (r: string) => Promise<void>; trailAt: (path: string, s: number) => [number, number]; trailMarks: () => { lakeIn: number } }; __info: { p: number; running: boolean; S: number; fx: number; fy: number; o: { x: number; y: number } } }
test('the herd crosses the bottom trail ahead of him, and he stops until they are over', async ({ page }) => {
  test.setTimeout(150_000)
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=100')
  const look = () => page.evaluate(() => { const w = window as unknown as Herd, i = w.__info; return { p: i.p, running: i.running, holds: w.__crit.holds?.() ?? false, near: Math.min(...w.__crit.items.filter((a) => a.critter === 'elk').map((a) => Math.hypot(a.fx - i.fx - i.o.x, a.fy - i.fy - i.o.y - 14))) } })
  // Runs the clock on until he waits, for at most twelve seconds. each: what to do after every tenth of a second.
  const untilHeld = async (each = async () => {}) => { for (let k = 0; k < 120 && !(await look()).holds; k++) { await page.clock.runFor(100); await each() } return (await look()).holds }
  expect(await page.evaluate(() => (window as unknown as Herd).__api.trigger('herd')), 'the start button').toBe(true)
  // Where they cross, on the map, and which way the trail runs there (tx, ty). off: how far that spot is from the trail he runs.
  const lane = await page.evaluate(() => {
    const w = window as unknown as Herd, i = w.__info, k = 1 / i.S, [ax, ay] = w.__crit.where('herd') ?? [0, 0], last = w.__api.trailMarks().lakeIn
    const trail = Array.from({ length: 1500 }, (_, n) => w.__api.trailAt('lake', (last * n) / 1499)).map(([x, y]) => [x * k + i.o.x, y * k + i.o.y] as const)
    const off = (n: number) => Math.hypot((trail[n]?.[0] ?? 0) - ax, (trail[n]?.[1] ?? 0) - ay)
    let m = 0
    for (let n = 1; n < trail.length; n++) if (off(n) < off(m)) m = n
    const [x0, y0] = trail[Math.max(0, m - 5)] ?? [0, 0], [x1, y1] = trail[Math.min(trail.length - 1, m + 5)] ?? [0, 0], l = Math.hypot(x1 - x0, y1 - y0) || 1
    return { ax, ay, tx: (x1 - x0) / l, ty: (y1 - y0) / l, off: off(m) }
  })
  expect(lane.off, 'how far the crossing is from the bottom trail').toBeLessThan(3)
  // Each elk: which side of the trail it is on there (under 0 or over), how far along the trail from the crossing, and whether it is in the file.
  const elk = () => page.evaluate(({ ax, ay, tx, ty }) => (window as unknown as Herd).__crit.items.filter((a) => a.critter === 'elk').map((a) => ({ side: (a.fy - ay) * tx - (a.fx - ax) * ty, along: (a.fx - ax) * tx + (a.fy - ay) * ty, file: !!a.file })), lane)
  // went: the elk that joined the file. over: each of them as it is first seen on the other side of the trail, and when.
  const home = await elk(), went = new Set<number>(), over: { n: number; tick: number; along: number }[] = []
  let tick = 0
  const note = async () => {
    tick++
    const now = await elk()
    now.forEach((a, n) => {
      if (a.file) went.add(n)
      if (went.has(n) && a.side * (home[n]?.side ?? 0) < 0 && !over.some((o) => o.n === n)) over.push({ n, tick, along: a.along })
    })
  }
  await page.evaluate(() => (window as unknown as Herd).__api.start())
  expect(await untilHeld(note), 'he stops for them').toBe(true)
  // He stands short of them and still counts as running, and goes on by himself when they are over.
  const at = await look()
  let waited = 0
  for (; waited < 170; waited++) {
    const now = await look()
    if (!now.holds) break
    expect(now.p, 'how far along his route he is while he waits').toBe(at.p)
    expect(now.running, 'he counts as running while he waits').toBe(true)
    expect(now.near, 'how near an elk comes to him').toBeGreaterThan(25)
    await page.clock.runFor(100)
    await note()
  }
  expect(waited, 'tenths of a second he waited').toBeGreaterThan(10)
  expect(waited, 'tenths of a second he waited').toBeLessThan(165)
  // In single file: more than one, all of them over, one after another at one spot of the trail.
  expect(went.size, 'elk that set off').toBeGreaterThan(1)
  expect(over.map((o) => o.n).sort(), 'the elk that are over the trail when he runs on').toEqual([...went].sort())
  for (const [k, o] of over.entries()) {
    if (!k) continue
    expect(o.tick - (over[k - 1]?.tick ?? 0), 'tenths of a second between one elk over the trail and the next').toBeGreaterThanOrEqual(10)
    expect(Math.abs(o.along - (over[0]?.along ?? 0)), 'how far along the trail from where the first went over').toBeLessThan(5)
  }
  await expect(page.locator('#sheet')).toBeHidden()
  await page.clock.runFor(1500)
  expect((await look()).p, 'he goes on by himself').toBeGreaterThan(at.p)
  await expect(page.locator('#sheet')).toBeHidden()
  // They go home by themselves.
  await page.evaluate(() => (window as unknown as Herd).__api.stop())
  for (let s = 0; s < 40 && (await page.evaluate(() => (window as unknown as Herd).__crit.items.some((a) => a.critter === 'elk' && a.homing))); s++) await page.clock.runFor(3000)
  expect(await page.evaluate(() => (window as unknown as Herd).__crit.items.some((a) => a.critter === 'elk' && a.homing)), 'an elk still on its way home').toBe(false)
  // Again: Space stops him there and sets him off again, and he waits on for them.
  await page.evaluate(() => (window as unknown as Herd).__api.setRoute('lake'))
  await page.clock.runFor(200)
  expect(await page.evaluate(() => (window as unknown as Herd).__api.trigger('herd'))).toBe(true)
  await page.evaluate(() => (window as unknown as Herd).__api.start())
  expect(await untilHeld()).toBe(true)
  const held = await look()
  await page.keyboard.press('Space')
  await page.clock.runFor(200)
  expect(await look()).toMatchObject({ p: held.p, running: false, holds: false })
  await page.keyboard.press('Space')
  await page.clock.runFor(200)
  expect(await look()).toMatchObject({ running: true, holds: true })
  expect((await look()).p, 'he sets off and waits again within a step').toBeCloseTo(held.p, 2)
  // The timeline takes him anywhere at once, past them too.
  await page.evaluate(() => (window as unknown as Herd).__api.scrub(0.2))
  await page.clock.runFor(400)
  expect(await look()).toMatchObject({ p: 0.2, running: false, holds: false })
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, E5: the elk that look up at a bugle listen until the far bull has answered, whether the herd was about to set
// off for the trail or was on its way there. Then they go.
for (const under of [false, true]) test(under ? 'a bugle stops the herd on its way to the trail until the far bull has answered' : 'the herd does not set off for the trail between a bugle and its answer', async ({ page }) => {
  type Elk = { critter: string; does?: string[]; st: string; far?: number; file?: unknown }
  type Bugle = { __crit: { items: Elk[]; doAct: (i: number, name: string, t: number) => boolean }; __api: { trigger: (n: string) => boolean; now: () => number } }
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=120')
  const setOff = async () => { expect(await page.evaluate(() => (window as unknown as Bugle).__api.trigger('herd')), 'the start button').toBe(true) }
  const inFile = () => page.evaluate(() => (window as unknown as Bugle).__crit.items.filter((a) => a.critter === 'elk' && a.file).length)
  if (under) { await setOff(); await page.clock.runFor(1000); expect(await inFile(), 'elk on their way').toBeGreaterThan(1) }
  const cows = await page.evaluate(() => { const w = window as unknown as Bugle, it = w.__crit.items, i = it.findIndex((a) => a.critter === 'elk' && (a.does ?? []).includes('bugle')); return w.__crit.doAct(i, 'bugle', w.__api.now()) ? it.flatMap((a, k) => (a.critter === 'elk' && k !== i && a.st === 'look' ? [k] : [])) : null })
  expect(cows?.length ?? 0, 'cows that look up at the bugle').toBeGreaterThan(1)
  if (!under) await setOff()
  let answered = false
  for (let k = 0; k < 60 && !answered; k++) {
    await page.clock.runFor(100)
    const now = await page.evaluate((c) => { const it = (window as unknown as Bugle).__crit.items; return { far: it.some((a) => a.critter === 'elk' && a.far != null), cows: c.map((n) => it[n]?.st) } }, cows ?? [])
    answered = now.far
    expect(now.cows, `the cows, ${k / 10} seconds after the bugle`).toEqual(now.cows.map(() => 'look'))
  }
  expect(answered, 'the far bull answers').toBe(true)
  await page.clock.runFor(4500)
  expect(await inFile(), 'elk on their way once it is over').toBeGreaterThan(1)
  expect(problems).toEqual([])
})

// Round 10, E5: no button is pressed here. The herd sets off by itself early in a visit and stands at the trail's edge one
// behind another until he comes. The start button does not show that, since what it starts does not wait for him.
test('the herd sets off by itself, waits at the trail one behind another, and crosses when he comes', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=2')
  const file = () => page.evaluate(() => (window as unknown as Herd).__crit.items.filter((a) => a.critter === 'elk' && a.file).map((a) => [a.fx, a.fy] as [number, number]))
  // Until more than one is on its way and none has moved for a second.
  let was = '', now = await file(), still = 0
  for (let k = 0; k < 90 && still < 2; k++) {
    await page.clock.runFor(500)
    now = await file()
    still = now.length > 1 && JSON.stringify(now) === was ? still + 1 : 0
    was = JSON.stringify(now)
  }
  expect(still, 'they stand and wait').toBe(2)
  const gaps = now.flatMap((a, i) => now.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))
  expect(Math.min(...gaps), 'pixels between the two that stand nearest each other').toBeGreaterThan(18)
  await page.evaluate(() => (window as unknown as Herd).__api.setRoute('lake'))
  await page.evaluate(() => (window as unknown as Herd).__api.start())
  const holds = () => page.evaluate(() => (window as unknown as Herd).__crit.holds())
  for (let k = 0; k < 120 && !(await holds()); k++) await page.clock.runFor(100)
  expect(await holds(), 'he stops for them').toBe(true)
  expect(JSON.stringify(await file()), 'and they are crossing').not.toBe(was)
  expect(problems).toEqual([])
})

// Round 10, E5: the hour comes first. When Dusk moves the herd's home while it is at the crossing, the elk still short of
// the trail turn back and those that are over do not stay to graze, and the same when the morning comes. So the herd is at
// the water and home again within half a minute, as on a day it crossed nothing (it was two minutes and more).
// after: how many seconds into the crossing the hour turns: on their way to the trail, and over it.
type Hourly = { __crit: { items: { critter: string; fx: number; fy: number; hx: number; hy: number; homing?: boolean; file?: unknown; over?: boolean }[] }; __api: { trigger: (n: string) => boolean; setClock: (c: { t: number }) => void; clock: () => { hour: string } } }
for (const after of [3, 13]) test(`the hour takes the herd from its crossing, ${after} seconds into it`, async ({ page }) => {
  test.setTimeout(150_000)
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=2')
  const state = () => page.evaluate(() => { const w = window as unknown as Hourly, elk = w.__crit.items.filter((a) => a.critter === 'elk'); return { hour: w.__api.clock().hour, elk: elk.length, busy: elk.filter((a) => a.file || a.over).length, there: elk.filter((a) => !a.homing && Math.hypot(a.fx - a.hx, a.fy - a.hy) < 45).length } })
  // Runs the clock on until it is that hour and every elk is at the herd's home, and says how many tenths of a second it took.
  const until = async (hour: string) => { let k = 0; for (; k < 1200; k++) { const s = await state(); if (s.hour === hour && s.there === s.elk) break; await page.clock.runFor(100) } return k }
  expect(await page.evaluate(() => (window as unknown as Hourly).__api.trigger('herd')), 'the start button').toBe(true)
  await page.clock.runFor(after * 1000)
  expect((await state()).busy, 'elk at the crossing when the hour turns').toBeGreaterThan(1)
  await page.evaluate(() => (window as unknown as Hourly).__api.setClock({ t: 312 }))
  expect(await until('dusk'), 'tenths of a second until the herd is at the water').toBeLessThan(300)
  await page.evaluate(() => (window as unknown as Hourly).__api.setClock({ t: 2 }))
  expect(await until('morning'), 'tenths of a second until the herd is home').toBeLessThan(300)
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

// Round 10, E5: what was asked of an elk comes before the crossing. A cow bedded through the debug panel's hook, as a
// click would bed her, stays bedded when the herd sets off, and the others go without her. She is the first cow, one of
// the two of this herd that have a way to the trail.
test('an elk doing what was asked of it is left at home when the herd crosses', async ({ page }) => {
  type Asked = { __crit: { items: { critter: string; walker?: boolean; does?: string[]; st: string; act?: string; file?: unknown }[]; doAct: (i: number, name: string, t: number) => boolean }; __api: { trigger: (n: string) => boolean; now: () => number } }
  const problems = await stopped(page, '/?homes=0&seed=1&arrive=0&time=120')
  const cow = await page.evaluate(() => (window as unknown as Asked).__crit.items.findIndex((a) => a.critter === 'elk' && !!a.walker && !(a.does ?? []).includes('bugle')))
  expect(await page.evaluate((i) => { const w = window as unknown as Asked; return w.__crit.doAct(i, 'bed', w.__api.now()) }, cow), 'she beds').toBe(true)
  expect(await page.evaluate(() => (window as unknown as Asked).__api.trigger('herd')), 'the start button').toBe(true)
  await page.clock.runFor(3000)
  const now = await page.evaluate((i) => { const it = (window as unknown as Asked).__crit.items, a = it[i]; return { st: a?.st, act: a?.act, file: !!a?.file, others: it.filter((b) => b.critter === 'elk' && b.file).length } }, cow)
  expect(now, 'she is still bedded, and not in the file').toMatchObject({ st: 'act', act: 'bed', file: false })
  expect(now.others, 'elk that set off without her').toBeGreaterThan(0)
  expect(problems).toEqual([])
})

// Round 10, E1: an animal with something in its way goes round it. Each is put where every straight line it could take
// is blocked (found by asking the whole country round it), and the page's clock moves only when the test moves it.
type Rounder = { critter: string; walker?: boolean; sow?: boolean; does?: string[]; turn?: number; fx: number; fy: number; st: string; act?: string; goal?: string | null }
type Round = { __crit: { items: Rounder[]; doAct: (i: number, name: string, t: number) => boolean; click: (id: string, x: number, y: number, t: number) => unknown }; __api: { now: () => number } }
const putAt = (page: Page, i: number, x: number, y: number) => page.evaluate(([i, x, y]) => Object.assign((window as unknown as Round).__crit.items[i as number] as Rounder, { fx: x, fy: y, x, y, tx: x, ty: y, st: 'look', until: 1e9, goal: null, path: null, homing: false }), [i, x, y])
const beast = (page: Page, i: number) => page.evaluate((i) => { const { fx, fy, st, act, goal } = (window as unknown as Round).__crit.items[i] as Rounder; return { x: fx, y: fy, st, act, goal } }, i)

test('the sow goes round what stands between her and a trunk, and rubs against it', async ({ page }) => {
  test.setTimeout(90_000)
  // In the evening, when she lives in her clearing and her cubs with her (at midday they are off in the shade, E10).
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=200')
  const sow = await page.evaluate(() => (window as unknown as Round).__crit.items.findIndex((a) => a.sow))
  await putAt(page, sow, 999, 879)
  expect(await page.evaluate((i) => { const w = window as unknown as Round; return w.__crit.doAct(i, 'rub', w.__api.now()) }, sow), 'she sets off').toBe(true)
  for (let s = 0; s < 30 && (await beast(page, sow)).st === 'walk'; s++) await page.clock.runFor(500)
  expect(await beast(page, sow)).toMatchObject({ st: 'act', act: 'rub' })
  expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  expect(problems).toEqual([])
})

test('an elk and a squirrel flee round what is in their way, off from the click', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await stopped(page, '/?homes=0&bear=0&seed=1&arrive=0&time=100')
  // Each: which animal, where it is put, where the click comes from (beside it), and the act before the one it flees by.
  const rows: [string, number, number, number, number, string][] = [['elk', 990, 590, 8, 0, 'bed'], ['squirrel', 814, 774, 0, 8, '']]
  for (const [kind, x, y, dx, dy, before] of rows) {
    const i = await page.evaluate((k) => (window as unknown as Round).__crit.items.findIndex((a) => a.critter === k && !(a.does ?? []).includes('bugle')), kind)
    await putAt(page, i, x, y)
    await page.evaluate(([i, x, y, before]) => { const w = window as unknown as Round, a = w.__crit.items[i] as Rounder
      // A squirrel's five are eat, scold, dash, climb and bury, and a dash is its flight.
      a.turn = before ? (a.does ?? []).indexOf('trot') - 1 : 1
      w.__crit.click(`animal:${i}`, x, y, w.__api.now()) }, [i, x + dx, y + dy, before] as [number, number, number, string])
    expect((await beast(page, i)).st, `the ${kind} sets off`).toMatch(/walk|run/)
    for (let s = 0; s < 40 && /walk|run/.test((await beast(page, i)).st); s++) await page.clock.runFor(400)
    const at = await beast(page, i), off = Math.hypot(at.x - x, (at.y - y) / 0.6)
    expect(off, `how far the ${kind} is from where it was`).toBeGreaterThan(14)
    // Away: within 70 degrees or so of straight away from the click.
    expect(-((at.x - x) * dx + ((at.y - y) / 0.6) * dy) / (off * Math.hypot(dx, dy)), `the ${kind} went off from the click, to ${at.x}, ${at.y}`).toBeGreaterThan(0.3)
    expect(await page.evaluate(() => window.__rules?.())).toEqual([])
  }
  expect(problems).toEqual([])
})
