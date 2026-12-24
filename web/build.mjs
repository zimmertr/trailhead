// Writes dist/, what the web image serves: the game in www/ with each file named by its content
// (hashed.mjs), and the page given the document head a served page needs (the artifact and the
// tools add their own), the API named for live stars, the link preview, the page of text written
// out, a document for every address, and the fonts' licences as third-party-licenses.txt. The
// tools' own pages stay out.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { inPage, nameByContent, signature, signedAgain } from './hashed.mjs'

const here = import.meta.dirname
const www = join(here, 'www')
const dist = join(here, 'dist')
// Pages and modules only the render tools load (tools/pixel/).
const TOOLS_ONLY = new Set(['bake.html', 'relief.html', 'relief.js'])

const { INTRO, UI } = await import(join(www, 'content.js'))
const { plainPage } = await import(join(www, 'page.js'))
const { ADDRESSES, pageTitle } = await import(join(www, 'addresses.js'))
const { previewOf } = await import(join(here, 'previews.mjs'))
// The site's own address, for the link preview: a crawler wants its picture at an absolute address. The web
// Dockerfile's SITE_URL build argument is the one place it is set.
const site = (process.env.SITE_URL || '').replace(/\/+$/, '')
if (!/^https?:\/\/[^/]+$/.test(site)) throw new Error(`SITE_URL must be the site's address, such as https://example.com, not "${site}"`)

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist)
// The addresses' own pictures, which only a crawler asks for, so they stay out of www/ and the artifact.
cpSync(join(here, 'previews'), join(dist, 'previews'), { recursive: true })
const write = (name, body) => { const file = join(dist, name); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, body) }

// The stylesheets are served without their comments, and without the lines the comments leave empty: Lighthouse
// counts every byte sent against the stylesheet's budget (docs/LIMITS.md), and the reasons belong in the repo, not
// in a visitor's download. A quoted string is matched first and kept, so a comment's marks inside one are left alone.
const uncommented = (name, text) => {
  const css = text.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\/\*[\s\S]*?\*\//g, (_, quoted) => quoted ?? '').replace(/^\s*\n/gm, '')
  if (!css.includes('{')) throw new Error(`www/${name} has no rule left once its comments are out`)
  return css
}

// Every module, stylesheet, picture and font is named by its content, and nginx has the browser keep it for good. These
// keep their names: what the site is known by outside itself (the link previews, which an old post still asks for, and
// the icon, which a search engine wants at one address), and anything of another kind. index.html is written below.
const KEPT = new Set(['preview.png', 'favicon.svg'])
const files = new Map(), plain = new Set()
for (const entry of readdirSync(www, { recursive: true, withFileTypes: true })) if (entry.isFile()) {
  const path = join(entry.parentPath, entry.name), name = path.slice(www.length + 1)
  if (TOOLS_ONLY.has(name) || name === 'index.html') continue
  if (KEPT.has(name) || !/\.(js|css|png|woff2)$/.test(name)) { plain.add(name); write(name, readFileSync(path)) }
  else files.set(name, name.endsWith('.css') ? uncommented(name, readFileSync(path, 'utf8')) : readFileSync(path))
}
const { names, out } = nameByContent(files, { plain, bakes: { 'ground.png': 'land.js' } })
// The page uses the bake only when it carries the signature of the source the page runs (sourceSig in land.js), and new
// names are new source. So the bake is signed again, but only if it matched www/ to begin with: one that is out of date
// goes out as it is, and the page warns of it and the browser suite fails, as before.
const bake = signedAgain(files.get('ground.png'), signature('land.js', f => String(files.get(f))), signature(names.get('land.js'), f => String(out.get(f))))
if (bake) out.set(names.get('ground.png'), bake); else console.warn('ground.png is older than the map it was baked from: run tools/pixel/bake.sh')
for (const [name, body] of out) write(name, body)
// A module still answers at its plain name, for the browser tests, the sound lab and anyone's link: it hands on the
// module of the page itself. A second copy of the code there would be a second copy of the game's state in the page.
for (const [name, hashed] of names) if (name.endsWith('.js')) write(name, `export * from './${hashed}'\n`)

const page = inPage('index.html', readFileSync(join(www, 'index.html'), 'utf8'), f => names.get(f), files, plain)
const body = page.indexOf('<canvas id="c"')
if (body < 0) throw new Error('www/index.html has no <canvas id="c"> to start the body at')
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// What page.js asks for to make one element, here as a string of HTML.
const html = (tag, attrs = {}, ...kids) => {
  let a = '', text = ''
  for (const k in attrs) if (k === 'text') text = esc(attrs[k]); else a += ` ${k}="${esc(attrs[k])}"`
  return `<${tag}${a}>${text}${kids.filter(k => k != null).join('')}</${tag}>`
}
const grab = (re, what) => { const m = re.exec(page); if (!m) throw new Error(`www/index.html has no ${what}`); return m[1] }
// The site's own link preview, and what an address's falls back on (previews.mjs). Its words are the page's: its title,
// its description, and the canvas's description of the opening view, which is what the picture shows
// (tools/pixel/preview.sh makes it). The canvas is the world's landmark, so its description is the text inside it
// (round 9, F4).
const HOME = { title: UI.name, sentence: `${UI.name} ${INTRO}`, picture: 'preview.png', alt: grab(/<canvas id="c"[^>]*><p>([^<]*)<\/p><\/canvas>/, 'description on its canvas') }
// The head of one address's document. Each names itself as the one to list in a search, so that a query in a link does
// not make a second page of it.
const head = (slug, preview) => {
  const { title, picture } = preview, sentence = esc(preview.sentence ?? HOME.sentence), alt = esc(preview.alt ?? HOME.alt)
  if (!existsSync(join(dist, picture))) throw new Error(`/${slug} has no picture for its link preview (${picture}): run tools/pixel/previews.sh`)
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<meta name="description" content="${sentence}">`,
    '<meta name="trailhead:stars" content="/api/v1/projects">',
    // The server knows every address, so the page may write paths and not #names (app.js).
    '<meta name="trailhead:paths" content="/">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    `<link rel="canonical" href="${site}/${slug}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${esc(UI.name)}">`,
    `<meta property="og:url" content="${site}/${slug}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${sentence}">`,
    `<meta property="og:image" content="${site}/${picture}">`,
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${alt}">`,
    // X reads the og: tags too, all but the picture's description.
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image:alt" content="${alt}">`,
    // The artifact's title names the round; the site's names the place and TJ.
    page.slice(0, body).replace(/<title>[^<]*<\/title>/, () => `<title>${esc(pageTitle(slug))}</title>`)
  ].join('\n')
}
// The page of text, written out from the same words and the same code the browser fills it with. It stays
// hidden while the game runs, which builds it afresh when it opens; noscript.css shows it when there is no script.
const empty = '<main id="plain" tabindex="-1" hidden></main>'
if (!page.includes(empty)) throw new Error(`www/index.html has no ${empty} to write the page of text into`)
// A release is given by its date, not by how long ago it was: this page is served until the next build (page.js).
const text = plainPage(html, { draft: grab(/<p class="draft" id="card-draft">([^<]*)<\/p>/, 'draft mark on its card'), when: day => day }).join('')
const rest = `</head>\n<body>\n${page.slice(body).replace(empty, () => empty.replace('></main>', `>${text}</main>`))}</body>\n</html>\n`
writeFileSync(join(dist, 'index.html'), head('', HOME) + rest)
// A document for every other address, in pages/: the same page under a head of its own. nginx serves the one an address
// names, so these files are its list of the addresses there are (nginx.conf, record 0013).
for (const slug of ADDRESSES.keys()) {
  const file = join(dist, 'pages', `${slug}.html`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, head(slug, previewOf(slug)) + rest)
}
writeFileSync(join(dist, 'third-party-licenses.txt'), readFileSync(join(www, 'fonts', 'LICENSE.txt')))
