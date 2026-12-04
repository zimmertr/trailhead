import { defineConfig } from '@playwright/test'

const LAB = /(soak|sound)\.spec\.ts$/

// The browser suite runs against a built web image (`make browser`), never a
// dev server, so it checks what ships: nginx's headers and policy included.
export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // The game in the three engines visitors use: Chrome and Edge (Chromium), Firefox, and Safari
  // (WebKit, the engine of every browser on an iPhone). PROJECT picks one, as CI's matrix does.
  // The lab (round 8, K4) is the soak and the sound lab of tools/pixel/, which take minutes each: Chromium only,
  // in a project and a CI job of their own, at the soak's own window size. make browser PROJECT=lab runs it.
  projects: [
    { name: 'chromium', testIgnore: LAB, use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', testIgnore: LAB, use: { browserName: 'firefox', viewport: { width: 1440, height: 900 } } },
    { name: 'webkit', testIgnore: LAB, use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } } },
    { name: 'lab', testMatch: LAB, timeout: 18 * 60_000, use: { browserName: 'chromium', viewport: { width: 960, height: 600 }, trace: 'off' } },
  ],
})
