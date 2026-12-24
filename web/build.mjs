// Writes dist/, what the web image serves: the game in www/ as it is, with the page given the
// document head a served page needs (the artifact and the tools add their own), the API named
// for live stars, the link preview, the page of text written out, a document for every address,
// and the fonts' licences as third-party-licenses.txt. The tools' own pages stay out.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const here = import.meta.dirname
const www = join(here, 'www')
const dist = join(here, 'dist')
// Pages and modules only the render tools load (tools/pixel/).
const TOOLS_ONLY = new Set(['bake.html', 'relief.html', 'relief.js'])

const { INTRO } = await import(join(www, 'content.js'))
const { plainPage } = await import(join(www, 'page.js'))
const { ADDRESSES } = await import(join(www, 'addresses.js'))
// The site's own address, for the link preview: a crawler wants its picture at an absolute address. The web
// Dockerfile's SITE_URL build argument is the one place it is set.
const site = (process.env.SITE_URL || '').replace(/\/+$/, '')
if (!/^https?:\/\/[^/]+$/.test(site)) throw new Error(`SITE_URL must be the site's address, such as https://example.com, not "${site}"`)

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist)
cpSync(www, dist, { recursive: true, filter: (src) => !TOOLS_ONLY.has(src.slice(www.length + 1)) })

// The stylesheets are served without their comments, and without the lines the comments leave empty: Lighthouse
// counts every byte sent against the stylesheet's budget (docs/LIMITS.md), and the reasons belong in the repo, not
// in a visitor's download. A quoted string is matched first and kept, so a comment's marks inside one are left alone.
for (const name of ['style.css', 'noscript.css']) {
  const css = readFileSync(join(www, name), 'utf8').replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\/\*[\s\S]*?\*\//g, (_, quoted) => quoted ?? '').replace(/^\s*\n/gm, '')
  if (!css.includes('{')) throw new Error(`www/${name} has no rule left once its comments are out`)
  writeFileSync(join(dist, name), css)
}

const page = readFileSync(join(www, 'index.html'), 'utf8')
const body = page.indexOf('<canvas id="c"')
if (body < 0) throw new Error('www/index.html has no <canvas id="c"> to start the body at')
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// What page.js asks for to make one element, here as a string of HTML.
const html = (tag, attrs = {}, ...kids) => {
  let a = '', text = ''
  for (const k in attrs) if (k === 'text') text = esc(attrs[k]); else a += ` ${k}="${esc(attrs[k])}"`
  return `<${tag}${a}>${text}${kids.filter(k => k != null).join('')}</${tag}>`
}
// The page is served at every address, /reflection-lake/who as well as /, so the files it names hang from the root. In
// www/ they are named beside the page, as a plain folder needs. A <base> would do the same, but the policy refuses it.
const rooted = s => s.replace(/\b(href|src)="(?![a-z]+:|[/#])(?:\.\/)?/g, '$1="/')
const grab = (re, what) => { const m = re.exec(page); if (!m) throw new Error(`www/index.html has no ${what}`); return m[1] }
// The link preview's words are the page's own: its title, its description, and the canvas's description of the
// opening view, which is what the picture shows (tools/pixel/preview.sh makes it). The canvas is the world's landmark,
// so its description is the text inside it (round 9, F4).
const title = 'TJ Zimmerman', description = esc(`TJ Zimmerman ${INTRO}`), alt = grab(/<canvas id="c"[^>]*><p>([^<]*)<\/p><\/canvas>/, 'description on its canvas')
const head = [
  '<!doctype html>',
  '<html lang="en">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  `<meta name="description" content="${description}">`,
  '<meta name="trailhead:stars" content="/api/v1/projects">',
  // The server knows every address, so the page may write paths and not #names (app.js).
  '<meta name="trailhead:paths" content="/">',
  '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
  '<meta property="og:type" content="website">',
  `<meta property="og:url" content="${site}/">`,
  `<meta property="og:title" content="${title}">`,
  `<meta property="og:description" content="${description}">`,
  `<meta property="og:image" content="${site}/preview.png">`,
  '<meta property="og:image:type" content="image/png">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  `<meta property="og:image:alt" content="${alt}">`,
  // X reads the og: tags too, all but the picture's description.
  '<meta name="twitter:card" content="summary_large_image">',
  `<meta name="twitter:image:alt" content="${alt}">`,
].join('\n')
// The artifact's title names the round; the site's names TJ.
const top = rooted(page.slice(0, body)).replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
// The page of text, written out from the same words and the same code the browser fills it with. It stays
// hidden while the game runs, which builds it afresh when it opens; noscript.css shows it when there is no script.
const empty = '<main id="plain" tabindex="-1" hidden></main>'
if (!page.includes(empty)) throw new Error(`www/index.html has no ${empty} to write the page of text into`)
// A release is given by its date, not by how long ago it was: this page is served until the next build (page.js).
const text = plainPage(html, { draft: grab(/<p class="draft" id="card-draft">([^<]*)<\/p>/, 'draft mark on its card'), when: day => day }).join('')
const written = `${head}\n${top}</head>\n<body>\n${rooted(page.slice(body)).replace(empty, () => empty.replace('></main>', `>${text}</main>`))}</body>\n</html>\n`
writeFileSync(join(dist, 'index.html'), written)
// A document for every other address, in pages/. nginx serves the one an address names, so these files are its list of
// the addresses there are (nginx.conf, record 0013).
for (const slug of ADDRESSES.keys()) {
  const file = join(dist, 'pages', `${slug}.html`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, written)
}
writeFileSync(join(dist, 'third-party-licenses.txt'), readFileSync(join(www, 'fonts', 'LICENSE.txt')))
