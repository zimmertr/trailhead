// What a shared link to each address shows: its title, a sentence, a picture and the picture's description. build.mjs
// writes them into the address's document, and tools/pixel/previews.sh makes the pictures in previews/. The words are
// the game's own, from content/game/: nothing here is written for the preview alone.
import { ADDRESSES } from './www/addresses.js'
import { CARDS, DESTINATIONS, DEST_NAMES, PROJECTS, UI } from './www/content.js'

// X shows no more of a description than this many characters, and the others about as much.
const LONGEST = 200
// As many whole sentences of a card's first paragraph as fit.
function opening(id, text) {
  let said = ''
  for (const s of text.split(/(?<=[.!?])\s+/)) { const more = said ? `${said} ${s}` : s; if (more.length > LONGEST) break; said = more }
  if (!said) throw new Error(`the first sentence of ${id} is longer than the ${LONGEST} characters a link preview shows`)
  return said
}
const place = route => { const d = DESTINATIONS.find(d => d.route === route); return `${d.sign} ${d.about}` }
const LINES = { kiosk: UI.kiosk.sub, map: UI.map.sub, keys: UI.keys.note }
// The board stands over the register, so they share its picture, and the map, the keys and the page of text are about
// the whole site, so they have the site's.
const SHARED = { kiosk: 'previews/register.png', map: 'preview.png', keys: 'preview.png', page: 'preview.png' }

// sentence and alt are null where the site's own say it: the register and the page of text have no line of theirs.
export function previewOf(slug) {
  const { title, id, route, panel } = ADDRESSES.get(slug), project = PROJECTS[id], card = CARDS[id]
  return {
    title,
    sentence: project || card ? opening(id, (project || card).body[0]) : route ? place(route) : LINES[panel] ?? null,
    picture: SHARED[panel] ?? `previews/${slug}.png`,
    alt: project ? UI.card.summit(project.top) : route ? DEST_NAMES[route] : SHARED[panel] === 'preview.png' ? null : title
  }
}
