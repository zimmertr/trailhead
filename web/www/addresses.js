// Every address the site has (record 0013), from the slugs in content/game/. The page opens them (navigate() in
// app.js) and web's build writes a document for each, which is how nginx knows them. One table for both, so a new
// card has its address with nothing else to edit.
import { CARDS, DESTINATIONS, DEST_NAMES, NAMES, PROJECTS, UI } from './content.js';

// The address of a milestone or a summit by its id, and nothing for one that has none (the off-route card).
export const slugOf = id => CARDS[id] ? CARDS[id].slug : PROJECTS[id] ? CARDS['base-camp'].slug + '/' + id : '';

// What each opens: a place's own address its route with no card up, a milestone's or a summit's its card, and the
// rest a part of the page round the world. Sideproject Spires is a place and base camp's card at one address, and
// the card, which comes later in the list, is what opens.
/** @type {Map<string, { title: string, route?: string, id?: string, panel?: string }>} */
export const ADDRESSES = new Map([
  ...DESTINATIONS.map(d => [d.slug, { title: DEST_NAMES[d.route], route: d.route }]),
  ...Object.keys(CARDS).filter(slugOf).map(id => [slugOf(id), { title: CARDS[id].title, id, route: CARDS[id].route }]),
  ...Object.keys(PROJECTS).map(id => [slugOf(id), { title: PROJECTS[id].name, id, route: 'spire:' + id }]),
  ...Object.entries({ register: NAMES.register, kiosk: UI.kiosk.title, map: UI.map.title, keys: UI.keys.title, page: UI.map.plain }).map(([panel, title]) => [panel, { title, panel }])
]);

// The title of the browser's tab at an address: its own name and the site's, and the site's alone at the Trailhead
// and off route.
export const pageTitle = slug => { const to = ADDRESSES.get(slug); return (to ? to.title + ' | ' : '') + UI.name; };
