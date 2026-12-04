// Round 8, K4: the soak in CI. An hour of game time on the map and on the crowded map (every animal put on every
// home it has), against the built image, with the checks and limits of tools/pixel/soak.sh, which runs the same
// module (tools/pixel/lib/soak.mjs) against www/. Chromium only: the heap is read through its DevTools protocol.
import { expect, test } from '@playwright/test'
import { soak } from '../../tools/pixel/lib/soak.mjs'
import { origin, LIVE, ENGINE_NOTES } from './support.ts'

for (const name of ['map', 'crowd']) {
  test(`an hour of the ${name === 'map' ? 'map' : 'crowded map'} keeps every animal moving, apart and on its ground`, async ({ page }) => {
    await page.route(`${origin}/api/v1/projects`, (route) => route.fulfill({ json: LIVE }))
    const r = await soak(page, origin, name, 60, { ignore: ENGINE_NOTES })
    expect(r.minutes).toBe(60)
    expect(r.found).toEqual([])
    expect(r.errors).toEqual([])
  })
}
