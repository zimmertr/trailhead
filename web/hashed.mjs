// Names the game's files by what is in them, for build.mjs: core.js becomes core.1a2b3c4d.js, and every reference to it is
// written with that name, so a browser may keep each file for good (nginx.conf). Only names change: no code is bundled,
// shortened or transformed. A file's hash covers the names it asks for, so a change to one file renames every file above
// it, up to the page. A reference this does not understand stops the build, since the name it would leave behind either
// answers nothing or is the plain name that a browser must ask after every time.
import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'

const hash = (...parts) => { const h = createHash('sha256'); for (const p of parts) h.update(p).update('\0'); return h.digest('hex').slice(0, 8) }
const withHash = (name, h) => name.replace(/\.\w+$/, ext => `.${h}${ext}`)
const refuse = (name, what) => { throw new Error(`www/${name} names a file in a way the build cannot rewrite: ${what}`) }

// A quoted string, with no space in it, that starts like a file beside the module or ends like a file of the game.
const LITERAL = /(['"`])(\.\.?\/[^\s'"`]*|[^\s'"`]*\.(?:js|mjs|css|png|woff2?|svg))\1/g
// In a module every file is a whole string, './name.js', whoever reads it: an import, an import(), a new URL, a fetch or
// a list of names (AHEAD in pixel.js). `to` answers a file's name, and `plain` holds the files that keep theirs.
function inModule(name, text, to, files, plain) {
  // The types of a comment (`{import('../types.ts').Api}`) are no file of the page's.
  const typesOnly = s => /^\.\.\/[\w./]+\.ts$/.test(s)
  for (const [all, arg] of text.matchAll(/\bimport\s*\(\s*([^)]*)\)/g)) if (!/^(['"`])\.[^'"`]*\1$/.test(arg.trim())) refuse(name, all)
  for (const [all, , from] of text.matchAll(/\bfrom\s*(['"])([\w@./:-]+)\1/g)) if (!typesOnly(from) && !(from.startsWith('./') && files.has(from.slice(2)))) refuse(name, all)
  const joined = /\$\{[^`]*?\}[\w.-]*\.(?:js|mjs|css|png|woff2?|svg)\b/.exec(text)
  if (joined) refuse(name, joined[0])
  return text.replace(LITERAL, (all, quote, s) => {
    const file = s.replace(/^\.\//, '')
    if (s.startsWith('./') && files.has(file)) return `${quote}./${to(file)}${quote}`
    if (typesOnly(s) || /^https?:\/\//.test(s) || (s.startsWith('./') && plain.has(file))) return all
    // A bare name of no file of the game's is a word: the photo's file name, trailhead.png.
    if (/^\w[\w.-]*$/.test(s) && !files.has(s)) return all
    return refuse(name, all)
  })
}
// A name left as it was, for the two kinds of file with nothing but references in them.
const none = (name, text, files) => { for (const f of files.keys()) if (text.includes(f)) refuse(name, f); return text }
// A stylesheet must come without its comments, which may speak of a file.
const inStyle = (name, text, to, files, plain) => none(name, text.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/g, (all, _, s) => {
  const file = s.replace(/^\.\//, '')
  return files.has(file) ? `url(${to(file)})` : plain.has(file) ? all : refuse(name, all)
}), files)
// The page is served at every address, /reflection-lake/who as well as /, so the files it names hang from the root. In
// www/ they are named beside the page, as a plain folder needs. A <base> would do the same, but the policy refuses it.
export const inPage = (name, text, to, files, plain) => none(name, text.replace(/\b(href|src)="(?![a-z]+:|[/#])(?:\.\/)?([^"]*)"/g, (all, attr, file) =>
  files.has(file) ? `${attr}="/${to(file)}"` : plain.has(file) ? `${attr}="/${file}"` : refuse(name, all)), files)

const rewrite = (name, body, to, files, plain) => name.endsWith('.js') ? inModule(name, String(body), to, files, plain) : name.endsWith('.css') ? inStyle(name, String(body), to, files, plain) : body

// files: each file's content by its name in www/. Answers each one's new name, and each new name's content, with what it
// names named first. A file that names itself is hashed with its own plain name in it, since a hash cannot hold itself,
// and is given the name afterwards. bakes: a file made from a module's source that carries that source's signature
// (ground.png, from land.js). The module names it and it must follow the module, so its hash covers the module's text
// as well, with the names of the two still plain. Any other circle of names has no first file, and stops the build.
export function nameByContent(files, { plain = new Set(), bakes = {} } = {}) {
  const names = new Map(), out = new Map(), open = []
  const visit = name => {
    if (names.has(name)) return names.get(name)
    if (open.includes(name) || open.includes(bakes[name])) throw new Error(`these files name each other in a circle, so none can be named first: ${[...open, name].join(', ')}`)
    if (bakes[name]) { visit(bakes[name]); return names.get(name) }
    open.push(name)
    const body = files.get(name), write = to => rewrite(name, body, to, files, plain), baked = Object.keys(bakes).filter(f => bakes[f] === name)
    if (baked.length) {
      const source = write(f => f === name || baked.includes(f) ? f : visit(f))
      for (const f of baked) { names.set(f, withHash(f, hash(files.get(f), source))); out.set(names.get(f), files.get(f)) }
    }
    names.set(name, withHash(name, hash(write(f => f === name ? f : visit(f)))))
    out.set(names.get(name), write(visit))
    open.pop()
    return names.get(name)
  }
  for (const name of files.keys()) visit(name)
  return { names, out }
}

// What sourceSig() in land.js works out in the page: one number from the text of a module and of all it imports. Were the
// two to differ, no bake would match its source here, and the build would leave it unsigned and say so.
export function signature(from, text) {
  const seen = new Set(), queue = [from]; let h = 2166136261
  while (queue.length) {
    const f = queue.shift(); if (seen.has(f)) continue; seen.add(f)
    const t = text(f)
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0
    for (const m of t.matchAll(/from '\.\/([\w.]+\.js)'/g)) queue.push(m[1])
  }
  return h.toString(16)
}
// The bake with the signature `was` in it changed to `now`, or null when it carries another: a bake older than its
// source is not made to look new. The signature is a text chunk of the PNG (tools/pixel/bake.mjs).
export function signedAgain(png, was, now) {
  const old = Buffer.from(`tEXtsig\0${was}`, 'latin1'), at = png.indexOf(old)
  if (at < 0 || png.readUInt32BE(at - 4) !== old.length - 4) return null
  const next = Buffer.from(`tEXtsig\0${now}`, 'latin1'), size = Buffer.alloc(4), sum = Buffer.alloc(4)
  size.writeUInt32BE(next.length - 4); sum.writeUInt32BE(crc32(next))
  return Buffer.concat([png.subarray(0, at - 4), size, next, sum, png.subarray(at + old.length + 4)])
}
