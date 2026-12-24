// Every address the site has (record 0013), from the slugs in content/game/. The page opens them (navigate() in
// app.js) and web's build writes a document for each, which is how nginx knows them. One table for both, so a new
// card has its address with nothing else to edit.
import { CARDS, DESTINATIONS, PROJECTS } from './content.js';

// The address of a milestone or a summit by its id, and nothing for one that has none (the off-route card).
export const slugOf = id => CARDS[id] ? CARDS[id].slug : PROJECTS[id] ? CARDS['base-camp'].slug + '/' + id : '';

// What each opens: a place's own address its route with no card up, a milestone's or a summit's its card, and the
// rest a part of the page round the world. Sideproject Spires is a place and base camp's card at one address, and
// the card, which comes later in the list, is what opens.
/** @type {Map<string, { route?: string, id?: string, panel?: string }>} */
export const ADDRESSES = new Map([
  ...DESTINATIONS.map(d => [d.slug, { route: d.route }]),
  ...Object.keys(CARDS).filter(slugOf).map(id => [slugOf(id), { id, route: CARDS[id].route }]),
  ...Object.keys(PROJECTS).map(id => [slugOf(id), { id, route: 'spire:' + id }]),
  ...['register', 'kiosk', 'map', 'keys', 'page'].map(panel => [panel, { panel }])
]);
