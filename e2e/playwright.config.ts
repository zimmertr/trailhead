import { defineConfig } from '@playwright/test'

const LAB = /(soak|sound)\.spec\.ts$/

// The browser suite runs against a built web image (`make browser`), never a
// dev server, so it checks what ships: nginx's headers and policy included.
export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  retries: 0,
  // Two workers (round 8, K1). Left to itself Playwright runs half as many as the machine has CPUs, which is two on
  // CI's runner (GitHub's ubuntu-latest has four for a public repo) and more on a bigger machine. The game draws
  // every frame, so each page keeps about a CPU busy: on four CPUs a third worker made every test slower and the
  // run longer (Chromium, 584 s against 539 s), and slower tests miss their time limits. So the number is written
  // down, and a run on a workstation is paced as CI's is.
  workers: 2,
  // A minute for a test (round 8, K1), where Playwright gives 30 seconds. Two pages drawing side by side make each
  // other slower: on CI's runner the same tests took four tenths longer each once they ran two at a time, and one
  // whose waits fitted in 30 seconds alone ran out. A test whose own waits add up to more than a minute sets its own.
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // The game in the three engines visitors use: Chrome and Edge (Chromium), Firefox, and Safari
  // (WebKit, the engine of every browser on an iPhone). PROJECT picks one. A PR's CI runs Chromium, in four
  // quarters (--shard); Firefox, WebKit and the lab run on demand (.github/workflows/browsers.yml).
  // The lab (round 8, K4) is the soak and the sound lab of tools/pixel/, which take minutes each: Chromium only,
  // in a project and a job of their own, at the soak's own window size. make browser PROJECT=lab runs it.
  // Every test in the engines' files opens its own page and leans on no other, so the two workers share them out
  // one test at a time (fullyParallel) and a long file does not hold one worker to the end. The lab keeps a file to
  // a worker, so its soaks run one after the other.
  projects: [
    { name: 'chromium', testIgnore: LAB, fullyParallel: true, use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', testIgnore: LAB, fullyParallel: true, use: { browserName: 'firefox', viewport: { width: 1440, height: 900 } } },
    { name: 'webkit', testIgnore: LAB, fullyParallel: true, use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } } },
    { name: 'lab', testMatch: LAB, timeout: 18 * 60_000, use: { browserName: 'chromium', viewport: { width: 960, height: 600 }, trace: 'off' } },
  ],
})
