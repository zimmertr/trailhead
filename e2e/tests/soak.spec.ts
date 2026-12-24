// Round 8, K4: the soak in CI. An hour of game time on the map and on the crowded map (every animal put on every
// home it has), against the built image, with the checks and limits of tools/pixel/soak.sh, which runs the same
// module (tools/pixel/lib/soak.mjs) against www/. Chromium only: the heap is read through its DevTools protocol.
import { expect, test } from '@playwright/test'
import { CASES, soak } from '../../tools/pixel/lib/soak.mjs'
import { origin, LIVE, ENGINE_NOTES } from './support.ts'

for (const name of ['map', 'crowd']) {
  test(`an hour of the ${name === 'map' ? 'map' : 'crowded map'} keeps every animal moving, apart and on its ground`, async ({ page }) => {
    await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
    const r = await soak(page, origin, name, 60, { ignore: ENGINE_NOTES })
    expect(r.minutes).toBe(60)
    expect(r.found).toEqual([])
    expect(r.errors).toEqual([])
    // The checks passed over something (round 8, K6): animals at every check, the rules asked at every one, and on
    // the crowded map more animals than the map had before the crowd was put on it.
    expect(r.most, 'the most animals one check saw').toBeGreaterThan(0)
    expect(r.rules, 'the checks that asked the map\'s rules').toBe(60)
    // And every kind with young was measured against its mother (round 10, E2).
    expect(Object.keys(r.young ?? {}).sort(), 'the kinds with young').toEqual(['bear', 'goat', 'moose'])
    if (name === 'crowd') {
      expect(r.before, 'the animals on the map before the crowd').toBeGreaterThan(0)
      expect(r.most, 'the animals on the crowded map').toBeGreaterThan(r.before ?? Infinity)
    }
  })
}

// Round 8, K5: each side scene and the off-route page left running for a quarter of an hour of game time, with the
// soak's own checks and limits (animals stuck, on top of each other or off their ground, the scene still the one
// asked for, nothing on the console, the heap). web/ENGINE.md says the soak checks every scene; in CI it ran only the
// map. A quarter of an hour keeps the eight inside the lab job's time.
for (const name of CASES.filter((c) => c !== 'map' && c !== 'crowd')) {
  test(`a quarter of an hour of the ${name === 'offroute' ? 'off-route page' : name === 'climb' ? 'first climb' : name} keeps its animals moving, apart and on their ground`, async ({ page }) => {
    await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
    const r = await soak(page, origin, name, 15, { ignore: ENGINE_NOTES })
    expect(r.minutes).toBe(15)
    expect(r.found).toEqual([])
    expect(r.errors).toEqual([])
    // The soak stands where the scene starts. The West Ridge's goat and raven, and the first climb's bird, are not in
    // that first view, and the off-route page has no animals, so those three are not asked for any.
    if (['forest', 'lakeside', 'larches', 'approach', 'camp'].includes(name)) expect(r.most, 'the most animals one check saw').toBeGreaterThan(0)
  })
}
