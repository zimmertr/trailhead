// Round 8, K4: the audio lab in CI. Every tune through every set, every effect, every bed and the pile-up,
// rendered from the built image's audio.js and held to the balance tools/pixel/sound.sh holds it to, from the
// same module (tools/pixel/lib/sound.mjs). Chromium only, as the lab.
import { expect, test } from '@playwright/test'
import { PAGE, measure, balance } from '../../tools/pixel/lib/sound.mjs'
import { origin, ENGINE_NOTES } from './support.ts'

test('the sound is in balance: every tune at one loudness, every effect heard, every bed in its range, nothing clips', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENGINE_NOTES.some((n) => n.test(m.text()))) errors.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  // The lab's own empty page, on the image's origin, for audio.js to be imported into.
  await page.route(`${origin}${PAGE.path}`, (route) => route.fulfill({ contentType: 'text/html', body: PAGE.body }))
  const out = await measure(page, origin)
  expect(out.music.length).toBeGreaterThan(0)
  expect(balance(out).bad).toEqual([])
  expect(errors).toEqual([])
})
