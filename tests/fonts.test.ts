import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { ROOT, read } from './repo.ts'

// The pixel fonts are cut down to the letters the site can show (tools/fonts/subset.sh). A word in
// content/game/ with a letter they lack would be drawn in a fallback face, so this fails until the
// script is run again.
const PIXEL_FONTS = ['jersey-10', 'jersey-15', 'tiny5', 'silkscreen']

// Reads a WOFF2 file's character map: every code point it draws. WOFF2 keeps its tables in one
// Brotli stream, one after the other, and never transforms the cmap.
function codePoints(path: string): Set<number> {
  const file = readFileSync(path)
  const numTables = file.readUInt16BE(12)
  let at = 48
  const base128 = () => {
    let value = 0
    for (let i = 0; i < 5; i++) {
      const byte = file.readUInt8(at++)
      value = value * 128 + (byte & 0x7f)
      if (!(byte & 0x80)) return value
    }
    throw new Error(`${path}: a length runs past five bytes`)
  }
  // The WOFF2 specification's known tags: the directory names a table by its index in this list.
  const KNOWN = 'cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG_ sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.split(' ').map((t) => t.replace('_', ' '))
  const tables: { tag: string; length: number }[] = []
  for (let i = 0; i < numTables; i++) {
    const flags = file.readUInt8(at++)
    let tag = KNOWN[flags & 0x3f] ?? ''
    if ((flags & 0x3f) === 63) { tag = file.toString('latin1', at, at + 4); at += 4 }
    const version = flags >> 6
    const original = base128()
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0
    tables.push({ tag, length: transformed ? base128() : original })
  }
  const data = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20)))
  let offset = 0
  for (const table of tables) {
    if (table.tag === 'cmap') break
    offset += table.length
  }
  const cmap = data.subarray(offset)
  const found = new Set<number>()
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const sub = cmap.subarray(cmap.readUInt32BE(4 + i * 8 + 4))
    const format = sub.readUInt16BE(0)
    if (format === 4) {
      const segments = sub.readUInt16BE(6) / 2
      const ends = 14, starts = ends + segments * 2 + 2, deltas = starts + segments * 2, ranges = deltas + segments * 2
      for (let s = 0; s < segments; s++) {
        const end = sub.readUInt16BE(ends + s * 2), start = sub.readUInt16BE(starts + s * 2), delta = sub.readUInt16BE(deltas + s * 2), range = sub.readUInt16BE(ranges + s * 2)
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const held = range === 0 ? c : sub.readUInt16BE(ranges + s * 2 + range + (c - start) * 2)
          const glyph = range !== 0 && held === 0 ? 0 : (held + delta) & 0xffff
          if (glyph !== 0) found.add(c)
        }
      }
    } else if (format === 12) {
      for (let g = 0; g < sub.readUInt32BE(12); g++) {
        const group = 16 + g * 12
        for (let c = sub.readUInt32BE(group); c <= sub.readUInt32BE(group + 4); c++) found.add(c)
      }
    }
  }
  if (found.size === 0) throw new Error(`${path}: no character map read`)
  return found
}

describe('the pixel fonts', () => {
  const words = read('web/www/words.js') + read('web/www/index.html')
  const own = [...new Set([...words].filter((c) => c.codePointAt(0)! >= 0x20))]

  it.each(PIXEL_FONTS)("%s draws every letter of the site's words", (name) => {
    const has = codePoints(join(ROOT, 'web/www/fonts', `${name}.woff2`))
    expect(own.filter((c) => !has.has(c.codePointAt(0)!)).map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')} ${c}`)).toEqual([])
  })

  // Release tags, star counts and the clock come from elsewhere, so whatever they hold of basic Latin is drawn.
  it.each(PIXEL_FONTS)('%s keeps the whole of basic Latin', (name) => {
    const has = codePoints(join(ROOT, 'web/www/fonts', `${name}.woff2`))
    for (let c = 0x20; c < 0x7f; c++) expect(has.has(c), `U+${c.toString(16).toUpperCase()}`).toBe(true)
  })

  it('reads more in a full font than in its subset', () => {
    const full = codePoints(join(ROOT, 'tools/fonts/full/jersey-10.woff2')), cut = codePoints(join(ROOT, 'web/www/fonts/jersey-10.woff2'))
    expect([...cut].every((c) => full.has(c))).toBe(true)
    expect(full.size).toBeGreaterThan(cut.size)
    expect(full.has(0xe9)).toBe(true)
  })
})
