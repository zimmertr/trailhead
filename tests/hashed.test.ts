import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { ROOT } from './repo.ts'

// How the build names the game's files by their content (web/hashed.mjs). The browser suite sees the names it gave; what
// it refuses, and which names move when a file changes, is seen here.
type Files = Map<string, string | Buffer>
type Named = { names: Map<string, string>; out: Files }
type Tools = {
  nameByContent: (files: Files, options?: { plain?: Set<string>; bakes?: Record<string, string> }) => Named
  inPage: (name: string, text: string, to: (file: string) => string, files: Files, plain: Set<string>) => string
  signature: (from: string, text: (file: string) => string) => string
  signedAgain: (png: Buffer, was: string, now: string) => Buffer | null
}
const { nameByContent, inPage, signature, signedAgain } = (await import(join(ROOT, 'web/hashed.mjs'))) as Tools

const GAME = {
  'app.js': "import { mount } from './pixel.js';\nfetch(new URL('version.json', import.meta.url));\nlet /** @type {import('../types.ts').Api} */ api;",
  'pixel.js': "import { R } from './core.js';\nconst scenes = { lake: () => import('./lake.js') };\nconst AHEAD = ['two words', './lake.js'];",
  'lake.js': "import { R } from './core.js';\nconst res = fetch(new URL('./ground.png', import.meta.url));",
  'core.js': "export const R = {}; // core.js's own, and its photo\nexport const PHOTO = 'trailhead.png';",
  'ground.png': 'the ground',
  'style.css': "@font-face { src: url(fonts/a-b.woff2) format('woff2'); }\nbody { cursor: url('cursor.png') 1 1, auto; }",
  'cursor.png': 'an arrow',
  'fonts/a-b.woff2': 'letters',
}
const name = (changes: Record<string, string> = {}, options = {}) => nameByContent(new Map(Object.entries({ ...GAME, ...changes })), options)
const text = ({ names, out }: Named, file: string) => String(out.get(names.get(file) ?? ''))
const moved = (changes: Record<string, string>) => { const a = name().names, b = name(changes).names; return [...a.keys()].filter((f) => a.get(f) !== b.get(f)).toSorted() }

describe('the names the build gives the files', () => {
  it('carry eight digits of a hash before the ending, the shape nginx keeps for good', () => {
    const shape = /location ~ "(.*)" \{/.exec(readFileSync(join(ROOT, 'web/nginx.conf'), 'utf8'))?.[1] ?? 'no such location'
    for (const [file, hashed] of name().names) {
      expect(hashed.replace(/\.[0-9a-f]{8}(?=\.\w+$)/, '')).toBe(file)
      expect(`/${hashed}`).toMatch(new RegExp(shape))
      expect(`/${file}`).not.toMatch(new RegExp(shape))
    }
  })

  it('take the place of the plain ones in an import, an import(), a list, a new URL and a url()', () => {
    const game = name(), to = (file: string) => game.names.get(file)
    expect(text(game, 'app.js')).toContain(`from './${to('pixel.js')}'`)
    expect(text(game, 'pixel.js')).toContain(`import('./${to('lake.js')}')`)
    expect(text(game, 'pixel.js')).toContain(`['two words', './${to('lake.js')}']`)
    expect(text(game, 'lake.js')).toContain(`new URL('./${to('ground.png')}', import.meta.url)`)
    expect(text(game, 'style.css')).toContain(`url(${to('fonts/a-b.woff2')})`)
    expect(text(game, 'style.css')).toContain(`url(${to('cursor.png')}) 1 1, auto`)
  })

  it('leave everything but the names as it was written', () => {
    const game = name()
    for (const file of Object.keys(GAME)) {
      let back = text(game, file)
      for (const [plain, hashed] of game.names) back = back.replaceAll(hashed, plain)
      expect(back.replaceAll("'cursor.png'", 'cursor.png')).toBe(GAME[file as keyof typeof GAME].replaceAll("'cursor.png'", 'cursor.png'))
    }
  })

  it('change with a file and with everything above it, and no further', () => {
    expect(moved({})).toEqual([])
    expect(moved({ 'core.js': 'export const R = 1;' })).toEqual(['app.js', 'core.js', 'lake.js', 'pixel.js'])
    expect(moved({ 'ground.png': 'another ground' })).toEqual(['app.js', 'ground.png', 'lake.js', 'pixel.js'])
    expect(moved({ 'fonts/a-b.woff2': 'more letters' })).toEqual(['fonts/a-b.woff2', 'style.css'])
  })

  it('are refused where a file is named in a way that cannot be rewritten', () => {
    for (const line of [
      "import './gone.js';", "import { a } from 'core.js';", "import { a } from '/core.js';", "import { a } from '../core.js';", 'import(file);', 'import(`./${n}.js`);', "import('./' + n + '.js');",
      "fetch('ground.png');", "fetch('/ground.png');", 'fetch(`${a + b}.png`);', "const at = './' + n;", "const at = './gone.png';", "const at = 'fonts/a-b.woff2';",
    ]) expect(() => name({ 'pixel.js': line }), line).toThrow(/cannot rewrite/)
    for (const rule of ['a { cursor: url(gone.png); }', 'a { cursor: url(data:image/png;base64,AA); }', '@import "style.css";', 'a { background: image-set("cursor.png" 1x); }']) expect(() => name({ 'style.css': rule }), rule).toThrow(/cannot rewrite/)
  })

  it('are refused for files that name each other in a circle, and given to one that names itself', () => {
    expect(() => name({ 'core.js': "import './lake.js';" })).toThrow(/in a circle.*core\.js/)
    const game = name({ 'core.js': "const queue = ['./core.js'];" })
    expect(text(game, 'core.js')).toBe(`const queue = ['./${game.names.get('core.js')}'];`)
  })

  it('leave a file that keeps its name alone, and hang the page\'s files from the root', () => {
    const plain = new Set(['favicon.svg', 'fonts/LICENSE.txt']), files = new Map(Object.entries(GAME))
    const page = (html: string) => inPage('index.html', html, (file) => file.replace('.', '.0123abcd.'), files, plain)
    expect(page('<link href="style.css"><script src="./app.js"></script><link href="favicon.svg">')).toBe('<link href="/style.0123abcd.css"><script src="/app.0123abcd.js"></script><link href="/favicon.svg">')
    expect(page('<a href="https://example.com/x">x</a><a href="#page">y</a>')).toContain('href="https://example.com/x"')
    expect(() => page('<link href="gone.css">')).toThrow(/cannot rewrite/)
    expect(() => page('<img srcset="cursor.png 2x">')).toThrow(/cannot rewrite/)
  })
})

describe('the bake, which carries the signature of the source it was made from', () => {
  const chunk = (type: string, body: string) => { const data = Buffer.from(type + body, 'latin1'), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(body.length); sum.writeUInt32BE(crc32(data)); return Buffer.concat([size, data, sum]) }
  const png = (sig: string) => Buffer.concat([Buffer.from('start'), chunk('tEXt', `sig\0${sig}`), chunk('IDAT', 'ground')])

  it('is signed again only when it matched its source', () => {
    expect(signedAgain(png('1234abcd'), '1234abcd', 'fedc')).toEqual(png('fedc'))
    expect(signedAgain(png('1234abcd'), '1234abc', 'fedc')).toBeNull()
    expect(signedAgain(png('1234abcd'), '5678', 'fedc')).toBeNull()
  })

  it('matches the game\'s own source by the build\'s sum, as it does by the page\'s', () => {
    const www = join(ROOT, 'web/www')
    const sum = signature('land.js', (file) => readFileSync(join(www, file), 'utf8'))
    expect(signedAgain(readFileSync(join(www, 'ground.png')), sum, sum), 'ground.png is older than the map: run tools/pixel/bake.sh').not.toBeNull()
  })

  it('is named after its source as well, since the signature it is given follows from it', () => {
    const bakes = { 'ground.png': 'lake.js' }
    const a = name({}, { bakes }), b = name({ 'lake.js': `${GAME['lake.js']}\n// changed` }, { bakes })
    expect(a.names.get('ground.png')).not.toBe(b.names.get('ground.png'))
    expect(text(a, 'lake.js')).toContain(`./${a.names.get('ground.png')}`)
    // Another file that needs the bake waits for its source.
    expect(() => name({ 'core.js': "fetch(new URL('./ground.png', import.meta.url))" }, { bakes })).toThrow(/in a circle/)
  })
})
