// The whole site as one page of text, for reading or for anything that cannot draw the world. app.js builds it
// out of the page's own elements when it opens; web's build writes the same thing into index.html as HTML, so a
// visitor without script, a search engine and a link preview read it too. One function for both, so they cannot
// drift apart.
import { LINKS, INTRO, CARDS, PROJECTS, SPIRE_ORDER, UI, ago } from './content.js';

// h(tag, attrs, ...kids) makes one element: a node in the browser, a string of HTML in the build. `back` goes
// beside the heading at the top (the way back to the world), `between` after the introduction (the line saying
// the world is down, the picture of the map), and `draft` is what a draft card's mark says. `when` says when a
// release was: how long ago by the reader's own clock in the browser, and the date itself in the build (round 8,
// N4), since the page the build writes is served for weeks and a count of days in it is wrong from the next day.
export function plainPage(h, { back = null, between = [], draft, when = ago }) {
  const link = (name, href) => h('li', {}, h('a', { href, target: '_blank', rel: 'noopener', text: name }));
  // Its headings go down a level at a time for a screen reader: the name, a route, a milestone (round 8, I3).
  const sec = (title, ...kids) => [h('h2', { text: title }), ...kids];
  const para = t => h('p', { text: t });
  const cardOut = id => { const c = CARDS[id]; return [h('h3', { text: c.title }), ...c.body.map(para), c.aside ? h('p', { class: 'aside', text: c.aside }) : null, c.tools ? h('ul', { class: 'tools' }, ...c.tools.map(t => h('li', { text: t }))) : null, c.links.length ? h('ul', { class: 'links' }, ...c.links.map(k => link(...LINKS[k]))) : null, c.draft ? h('p', { class: 'draft', text: draft }) : null]; };
  const project = id => { const p = PROJECTS[id]; return [h('h3', { text: p.name }), ...p.body.map(para), h('p', { class: 'legend', text: UI.plain.facts(p.stars, p.release ? UI.plain.released(p.release, when(p.released)) : UI.plain.noRelease, p.language, p.license) }), h('p', { class: 'legend', text: UI.card.read(p) }), h('ul', { class: 'links' }, link('github.com/' + p.repo, 'https://github.com/' + p.repo), p.site ? link(p.site.replace('https://', ''), p.site) : null, ...(p.extra || []).map(([n, href]) => link(n, href)))]; };
  return [h('div', { class: 'band' }, h('h2', { text: UI.map.title }), back),
    h('div', { class: 'wrap' }, h('h1', { text: UI.name }), para(UI.name + ' ' + INTRO), ...between,
      ...sec(UI.map.lake[0], ...['who', 'mountains', 'note'].flatMap(cardOut)), ...sec(UI.map.stack[0], ...['platform-engineering', 'site-reliability-engineering', 'software-engineering', 'summit'].flatMap(cardOut)),
      ...sec(UI.map.spires[0], ...CARDS['base-camp'].body.map(para), ...SPIRE_ORDER.flatMap(project)))];
}
