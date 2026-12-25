import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, files } from './repo.ts'

// What a shared link to each address shows (web/previews.mjs), checked where it is written: the build and the browser
// suite see it only once the image is built.
type Preview = { title: string; sentence: string | null; picture: string; alt: string | null }
const { ADDRESSES } = (await import(join(ROOT, 'web/www/addresses.js'))) as { ADDRESSES: Map<string, unknown> }
const { previewOf } = (await import(join(ROOT, 'web/previews.mjs'))) as { previewOf: (slug: string) => Preview }
const all = [...ADDRESSES.keys()].map((slug) => ({ slug, ...previewOf(slug) }))
// The site's own picture is among the game's files, and the rest are beside the build.
const file = (picture: string) => (picture.startsWith('previews/') ? `web/${picture}` : `web/www/${picture}`)

describe('the link previews', () => {
  it('have every place, milestone, summit and panel, each with a title of its own', () => {
    expect(all.length).toBeGreaterThan(20)
    expect(new Set(all.map((p) => p.title)).size).toBe(all.length)
    for (const p of all) expect(p.title, p.slug).toBeTruthy()
  })

  it('say no more than a preview shows', () => {
    for (const p of all) if (p.sentence !== null) {
      expect(p.sentence.length, p.slug).toBeGreaterThan(5)
      expect(p.sentence.length, p.slug).toBeLessThanOrEqual(200)
    }
    // The two with no line of their own in content/game/, which say the site's.
    expect(all.filter((p) => p.sentence === null).map((p) => p.slug)).toEqual(['register', 'page'])
  })

  it('each have a picture of 1200 by 630 under 300,000 bytes, and none is left over', () => {
    for (const p of all) {
      const path = join(ROOT, file(p.picture))
      expect(existsSync(path), `/${p.slug} has no picture: run tools/pixel/previews.sh`).toBe(true)
      const png = readFileSync(path)
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], p.picture).toEqual([1200, 630])
      expect(png.length, p.picture).toBeLessThan(300_000)
    }
    const used = new Set(all.map((p) => file(p.picture)))
    expect(files(/^web\/previews\/.*\.png$/).filter((path) => !used.has(path))).toEqual([])
  })
})
