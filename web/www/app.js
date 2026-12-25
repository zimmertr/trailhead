// @ts-check
// The page around the world: the junction sign, the cards, the route along the bottom, and the
// sheets that open over it (trail map, kiosk, register, keys, plain page).
import { mount, fetchAhead, HOLD } from './pixel.js';
import { makeAudio } from './audio.js';
import { LINKS, INTRO, DESTINATIONS, CARDS, PROJECTS, SPIRE_ORDER, LABELS, ENDS, REGISTER, HELP, CONSOLE, FINDS, UI, NAMES, DEST_NAMES, TRACK_NAMES, SET_NAMES, ago } from './content.js';
import { HANDS, INKS, shortDate } from './kiosk.js';
import { OX, OY, BAKE } from './land.js';
import { DEBUG, playEarly } from './core.js';
import { TRICKS } from './cats.js';
import { plainPage } from './page.js';
import { ADDRESSES, pageTitle, slugOf } from './addresses.js';
import { dice } from './dice.js';

const $ = id => document.getElementById(id);
// The type check cannot know that these are HTML elements, so each says so once.
const canvasOf = id => /** @type {HTMLCanvasElement} */ ($(id));
const kidsOf = n => /** @type {HTMLCollectionOf<HTMLElement>} */ (n.children);
const allIn = (n, q) => /** @type {NodeListOf<HTMLElement>} */ (n.querySelectorAll(q));
const pressed = e => /** @type {HTMLElement} */ (e.currentTarget);
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const k in attrs) { if (k === 'class') n.className = attrs[k]; else if (k === 'text') n.textContent = attrs[k]; else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]); else if (k === 'style') n.style.cssText = attrs[k]; else n.setAttribute(k, attrs[k]); } n.append(...kids.filter(k => k != null)); return n; };
const status = $('status'), fork = $('fork'), card = $('card'), line = $('line'), sheet = $('sheet'), plain = $('plain'), tip = $('tip'), toast = $('toast'), tab = $('tab');
// Hides a panel, and if the focus is on something in it, takes it off at once (round 8, N4). The browser moves it only
// when it next draws, and a key pressed before then went to the hidden button, which the key handler leaves to the
// button, so Space did nothing: after a card went, he walked on. The focus goes nowhere, as after a click
// (ENGINE.md, Keyboard); a closer that gives it back somewhere does so after this.
const hide = n => { const a = /** @type {HTMLElement} */ (document.activeElement); if (n.contains(a)) a.blur(); n.hidden = true; };
const audio = makeAudio();
let /** @type {import('../types.ts').Api} */ api, shown = null, profile = [], toastT = 0, tipT = 0;
// A scene may hold him at a spot with no card (a stop whose id starts with 'wait:'), until Space or Start: one line says so.
// Another line that takes the toast while he is held (a find) gives it back when it goes (round 9, B1).
let waiting = false, waitLine = '';
const isWait = id => String(id).startsWith('wait:');
// A sign of the forest is a stop too, with no card: he stands at it until an arm is chosen (record 0014).
const isSign = id => String(id).startsWith('sign:');
// So is a place he stops at for the view (the beach): Space or Start carries him on.
const isView = id => String(id).startsWith('view:');
const noCard = id => isWait(id) || isSign(id) || isView(id);
// The junction sign and a card can each be closed with the square in their corner. A small tab is left to open them again.
let forkShut = false, cardShut = false, tabText = '';
// Set when the world cannot be drawn at all and the page of text has taken its place for good.
let worldDown = false;

const linkLi = key => { const [name, href] = LINKS[key]; return el('li', {}, el('a', { href, target: '_blank', rel: 'noopener', text: name })); };
const projectOf = id => PROJECTS[id];
// Live stars and releases from the site's API, which web's build names in a meta tag. Without it (the
// artifact, the tools) or when the API can't be reached, the numbers in content/game/sideproject-spires.yaml stand.
// Asked once, when a project card first opens, so a visit that never reaches the Spires asks nothing.
/** @type {HTMLMetaElement} */
const liveFrom = document.querySelector('meta[name="trailhead:stars"]');
let liveAsked = null;
const liveNumbers = () => liveAsked || (liveAsked = !liveFrom ? Promise.resolve() : fetch(liveFrom.content).then(r => (r.ok ? r.json() : null)).then(d => {
  for (const live of (d && d.projects) || []) {
    const p = Object.values(PROJECTS).find(x => x.repo.toLowerCase() === String(live.repo).toLowerCase());
    if (!p) continue;
    if (Number.isInteger(live.stars)) p.stars = live.stars;
    if (live.release) { p.release = live.release.tag; p.released = live.release.publishedAt.slice(0, 10); }
    // Only when the API has read this one: a project it holds no numbers for keeps the game's own, and their date.
    if (live.fetchedAt) Object.assign(p, { read: live.fetchedAt });
  }
}).catch(() => {}));

// ------------------------------------------------------------------ cards

function showCard(id, sound = id === 'summit' ? 'summit' : projectOf(id) ? 'flag' : 'stop') {
  const c = CARDS[id], pr = projectOf(id); if (!c && !pr) return;
  shown = id; cardShut = sampled = false;
  card.dataset.kind = pr ? 'project' : c.kind;
  $('card-from').textContent = pr ? UI.card.summit(pr.top) : c.from;
  $('card-title').textContent = pr ? pr.name : c.title;
  const body = $('card-body'); body.replaceChildren(...(pr ? pr.body : c.body).map(t => el('p', { text: t })));
  if (c && c.aside) body.append(el('p', { class: 'aside', text: c.aside }));
  const facts = $('card-facts'); facts.replaceChildren(); facts.hidden = !pr;
  const read = $('card-read'); read.hidden = !pr;
  const fillFacts = () => { read.textContent = UI.card.read(pr); facts.replaceChildren(); for (const [k, v] of [[UI.card.facts[0], String(pr.stars)], [UI.card.facts[1], pr.release ? pr.release + ', ' + ago(pr.released) : UI.card.noRelease], [UI.card.facts[2], pr.language], [UI.card.facts[3], pr.license]]) facts.append(el('dt', { text: k }), el('dd', { text: v })); };
  if (pr) { fillFacts(); liveNumbers().then(() => { if (shown === id && !sampled) fillFacts(); }); }
  const gauges = $('card-gauges'); gauges.replaceChildren(); gauges.hidden = !(c && c.kind === 'watch');
  if (c && c.kind === 'watch') for (const [k, w, v] of UI.card.pitches) gauges.append(el('span', { text: k }), el('i', { style: 'width:' + w + '%' }), el('span', { text: v }));
  const tools = $('card-tools'); tools.replaceChildren(...((c && c.tools) || []).map(t => el('li', { text: t }))); tools.hidden = !(c && c.tools);
  const links = $('card-links'); links.replaceChildren();
  if (pr) { links.append(el('li', {}, el('a', { href: 'https://github.com/' + pr.repo, target: '_blank', rel: 'noopener', text: UI.card.github }))); if (pr.site) links.append(el('li', {}, el('a', { href: pr.site, target: '_blank', rel: 'noopener', text: pr.site.replace('https://', '') }))); for (const [n, h] of pr.extra || []) links.append(el('li', {}, el('a', { href: h, target: '_blank', rel: 'noopener', text: n }))); if (pr.sample) links.append(el('li', {}, el('button', { text: pr.sample.show, onclick: () => showSample('open') }))); }
  else for (const k of c.links) links.append(linkLi(k));
  links.hidden = !links.children.length;
  // Base camp is a menu: one plank per summit, and the way out.
  const menu = $('card-menu'); menu.replaceChildren(); menu.hidden = id !== 'base-camp';
  if (id === 'base-camp') {
    const done = api.done();
    for (const s of SPIRE_ORDER) menu.append(el('li', {}, el('button', { class: 'plank choice', 'data-spire': s, onclick: () => climb(s) }, el('i', { class: 'arrow up' }), el('span', { text: PROJECTS[s].name }), el('small', { text: done['spire:' + s] ? UI.card.climbed : '' }))));
    menu.append(el('li', {}, el('button', { class: 'plank choice', onclick: walkOut }, el('i', { class: 'arrow left' }), el('span', { text: UI.card.walkOut }))));
  }
  $('card-egg').hidden = !pr; if (pr) $('card-egg').textContent = pr.clue;
  $('card-draft').hidden = !((c && c.draft) || (pr && false));
  const go = $('card-go'); go.hidden = go.parentElement.hidden = id === 'base-camp'; go.querySelector('span').textContent = pr ? UI.card.glissade : c.go || '';
  card.hidden = false; card.scrollTop = 0; audio.focus(1);
  // The off-route card has no address of its own: the one that led nowhere stays, so Back from it goes on to where he
  // came from. Put at the Trailhead's instead, as it was before round 10, Back only ever led to the card again.
  if (slugOf(id)) setAddress(slugOf(id));
  audio.sfx(sound);
}
// What a project's own app would show (round 10, D1 and D2), on the same card in the summit's place, in the app's material. The
// thing on the summit opens it, and so does a button among the card's links, which is the keyboard's way. Its button and
// its square bring the summit's card back. From the keyboard the focus goes along each way; after a click it goes
// nowhere, so Space still starts him.
let sampled = false;
const onKeys = () => { const a = document.activeElement; return card.contains(a) && a.matches(':focus-visible'); };
function showSample(sound) {
  const pr = projectOf(shown), s = pr && pr.sample; if (!s || sampled) return;
  const keys = onKeys(), row = (cells, head) => el('tr', {}, ...cells.map((text, i) => head || !i ? el('th', { scope: head ? 'col' : 'row', text }) : el('td', { text })));
  hide(card); sampled = true; cardShut = false; card.dataset.kind = s.kind;
  $('card-from').textContent = s.from; $('card-title').textContent = s.title; $('card-read').textContent = s.note;
  $('card-body').replaceChildren(el('dl', { class: 'facts' }, ...s.facts.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
    // The bars are a picture of the score and the best window beside them, so a screen reader is not read each one.
    ...(s.hours ? [el('div', { class: 'hours', 'aria-hidden': 'true' }, ...s.hours.map((n, i) => el('i', { style: 'height:' + n + '%', class: i >= s.best[0] && i <= s.best[1] ? 'on' : '' })))] : []),
    el('table', {}, el('thead', {}, row(s.head, true)), el('tbody', {}, ...s.rows.map(r => row(r, false)))));
  for (const part of ['facts', 'links', 'egg']) $('card-' + part).hidden = true;
  $('card-go').querySelector('span').textContent = UI.card.back;
  card.hidden = false; card.scrollTop = 0; audio.focus(1);
  if (keys) $('card-go').focus();
  if (sound) audio.sfx(sound);
}
function leaveSample() {
  const keys = onKeys(); hide(card); showCard(shown, 'close');
  if (keys) /** @type {HTMLElement} */ (card.querySelector('.links button')).focus();
}
function hideCard() { shown = null; cardShut = sampled = false; hide(card); audio.focus(0); }
// Leaving the off-route page, he walks back in up the trail from the foot of the map (round 8, J13).
async function home() { const lost = api.route() === 'off-route'; inBook(false); hideCard(); await api.setRoute('lake'); if (lost) api.arrive('walk'); audio.place('world'); lastScene = 'world'; buildMarks(); setAddress(''); checkRegister(); }
async function travel(route) { audio.start(); audio.sfx('select'); await api.setRoute(route); buildMarks(); api.start(); }
async function climb(id) { audio.sfx('select'); hideCard(); await api.setRoute('spire:' + id); buildMarks(); api.start(); }
// The register (L2): one click on the box and the scene changes to the book (no walk since round 5 B2).
// The trail register and the trail conditions are one place (round 6, note 23): the close-up of the box,
// with the board pinned on its back wall. The kiosk opens it with the board already up.
async function openKiosk(board) { if (book.hidden && !document.documentElement.classList.contains('in-book')) await openBook(); if (board) openSheet('kiosk'); }
async function openBook() { audio.start(); audio.sfx('select'); hideCard(); closeSheet(); tip.hidden = true; handsReady(); document.documentElement.classList.add('in-book'); setAddress('register'); await api.setRoute('register'); buildMarks(); api.start(); }
// Closing the book (L6): the round window opens back on the map with him at the junction, the Trailhead as he
// left it.
async function closeBook() { inBook(false); audio.sfx('close'); setAddress(''); await api.setRoute('register-back'); buildMarks(); api.start(); }
// The book's way out shows once it is open; the map's tags and the route bar go as he sets off for it.
let pageOpen = false;
function inBook(on) { if (!on) pageOpen = false; document.documentElement.classList.toggle('in-book', on); for (const n of [$('book-x'), book]) if (on) n.hidden = false; else hide(n); if (on) { fillBook(); handsReady().then(() => { if (!book.hidden) fillBook(); }); } }
// The book's pages (L3): the words laid over the pages the close-up draws, on its printed rules. Every
// entry is written in its own hand and ink (blue pen, black pen, pencil), taken in turn down the page so
// no two neighbours match; its slight tilt comes from its name. The rules are about 24 CSS pixels apart on any screen.
const book = $('book');
// The hands are fetched as he sets off for the box; the page is laid out again once they are in, since
// how many lines an entry takes depends on its hand.
let hands = null;
const handsReady = () => hands || (hands = document.fonts && document.fonts.load ? Promise.all(HANDS.map(([f]) => document.fonts.load('24px "' + f + '"').catch(() => null))) : Promise.resolve());
// The box seen from a step back (B01) comes first: the book, the map and the notice on it answer a click,
// as buttons laid over the picture. The book zooms into the page view, and Close the book zooms back out.
function openPage() { if (pageOpen) return; pageOpen = true; audio.sfx('open'); book.replaceChildren(); setTimeout(() => { if (pageOpen && !book.hidden) { fillBook(); $('book-x').focus({ preventScroll: true }); } }, api.regView('page') + 40); }
function closePage() { pageOpen = false; audio.sfx('close'); book.replaceChildren(); setTimeout(() => { if (!pageOpen && !book.hidden) fillBook(); }, api.regView('kiosk') + 40); }
// The trail conditions notice pinned on the back wall: what the board says first, and a click opens all of it.
function noticeAt(B, k) {
  if (!B || B.w * k < 96 || B.h * k < 40) return [];
  const ids = Object.keys(FINDS), found = api.found();
  return [el('button', { class: 'notice', style: 'left:' + B.x * k + 'px;top:' + B.y * k + 'px;width:' + B.w * k + 'px;height:' + B.h * k + 'px', onclick: () => openSheet('kiosk') },
    el('b', { text: UI.kiosk.title }), el('span', { text: UI.kiosk.status[1] }), el('span', { text: UI.kiosk.checklist(ids.filter(i => found[i]).length, ids.length) }), el('span', { text: UI.kiosk.count(api.saw()) }))];
}
// The notice shows the lines its paper holds: on a small screen the last ones go, whole, and the board has them all.
function fitNotice() { for (const n of book.querySelectorAll('.notice')) while (n.scrollHeight > n.clientHeight + 1 && n.children.length > 2) n.lastElementChild.remove(); }
// The book's heads and handwritten lines are set to a page as narrow as a phone's, and Firefox sets their fonts a
// few pixels wider than Chromium, which ran a line past the page's edge (round 8, I7). A line that does not fit
// is written a pixel smaller until it does, as it is put on the page and before the next line is placed under it.
function fitLine(h, p) { for (let s = parseFloat(getComputedStyle(h).fontSize), n = 0; n < 4 && h.offsetLeft + Math.max(h.offsetWidth, h.scrollWidth) > p.clientWidth; n++) h.style.fontSize = --s + 'px'; }
function fillKiosk(P) {
  const k = api.scale(), at = g => 'left:' + g.x * k + 'px;top:' + g.y * k + 'px;width:' + g.w * k + 'px;height:' + g.h * k + 'px;';
  const d = api.done(), B = P.book, mapName = $('b-map').textContent.trim();
  const clip = 'clip-path:polygon(' + (B.top[0] / B.w * 100).toFixed(1) + '% 0,' + (B.top[1] / B.w * 100).toFixed(1) + '% 0,100% 100%,0 100%);';
  book.replaceChildren(
    el('button', { class: 'spot map', style: at(P.map), 'aria-label': mapName, title: mapName, onclick: () => openSheet('map') }),
    el('button', { class: 'spot open', style: at(B) + clip, 'aria-label': UI.register.link + ', ' + (d.lake && d.stack && d.spires ? UI.register.canSign : UI.register.canRead), title: UI.register.link, onclick: openPage }),
    ...noticeAt(P.notice, k));
  fitNotice();
}
function fillBook() {
  const P = api.pages(); if (!P) { book.replaceChildren(); return; }
  const label = $('book-x').querySelector('span'); if (label) label.textContent = P.kiosk ? $('close').textContent : UI.register.close;
  if (P.kiosk) { fillKiosk(P); return; }
  const k = api.scale(), pitch = P.pitch * k, top = P.top * k, R = P.right, col = Math.round(R.w * 0.24) * k;
  const page = (g, cls) => el('div', { class: 'page ' + cls, style: 'left:' + g.x * k + 'px;top:' + g.y * k + 'px;width:' + g.w * k + 'px;height:' + g.h * k + 'px' });
  const right = page(R, 'right');
  right.append(el('span', { class: 'head', style: 'left:' + 3 * k + 'px;height:' + (top - 3 * k) + 'px', text: UI.register.book.date }), el('span', { class: 'head', style: 'left:' + (col + 3 * k) + 'px;height:' + (top - 3 * k) + 'px', text: UI.register.book.who }));
  const left = page(P.left, 'left');
  book.replaceChildren(left, right); for (const h of right.querySelectorAll('.head')) fitLine(h, right);
  book.append(...noticeAt(P.board, k)); fitNotice();
  // The left-hand page (L4): until the lake, the peak and one Spires summit are done, TJ's note of what is
  // still to do, ticked off as each is done. After that it is blank, and the close-up lays the pencil on it.
  const done = api.done(), T = UI.register.todo;
  let mine = []; try { mine = JSON.parse(localStorage.getItem('trailhead.register') || '[]'); } catch { mine = []; }
  const row = n => top + n * pitch, drop = '--tilt:0deg;--drop:' + (pitch * 0.14).toFixed(1) + 'px;';
  if (done.lake && done.stack && done.spires) {
    // Signing (L5): once all three are done the visitor writes on the left-hand page, in pencil, in a hand
    // of their own. The entry is kept in this browser only and waits for TJ (the real register is issue 56).
    const pen = "font-family:'Patrick Hand',cursive;font-size:" + (pitch * 0.9 * 0.92).toFixed(1) + 'px;line-height:' + pitch + 'px;color:#5f5f6a;left:' + 14 * k + 'px;right:' + 6 * k + 'px;' + drop;
    if (mine.length) {
      const st = "font-family:'Caveat',cursive;font-size:" + (pitch * 0.95).toFixed(1) + 'px;line-height:' + pitch + 'px;color:#1c1a24;left:' + 14 * k + 'px;right:' + 6 * k + 'px;' + drop;
      const p = el('p', { class: 'hand', style: st + 'top:' + row(0) + 'px', text: UI.register.thanks }); left.append(p);
      left.append(el('p', { class: 'hand sig', style: st + 'top:' + row(Math.round(p.offsetHeight / pitch)) + 'px', text: UI.register.todo.sig }));
    } else {
      const name = el('input', { class: 'field', maxlength: 40, required: '', autocomplete: 'off', 'aria-label': UI.register.yourName, placeholder: UI.register.yourName, style: pen + 'top:' + row(0) + 'px;height:' + pitch + 'px' });
      const note = el('textarea', { class: 'field', maxlength: 240, required: '', 'aria-label': UI.register.yourNote, placeholder: UI.register.notePh, style: pen + 'top:' + row(1) + 'px;height:' + 5 * pitch + 'px' });
      const form = el('form', { onsubmit: ev => { ev.preventDefault(); const n = name.value.trim(), t = note.value.trim(); if (!n || !t) return; mine.push({ name: n, note: t, date: new Date().toISOString().slice(0, 10) }); try { localStorage.setItem('trailhead.register', JSON.stringify(mine)); } catch { /* private window */ } audio.sfx('flag'); say(UI.register.signed); fillBook(); } },
        name, note, el('button', { class: 'plank sign', type: 'submit', style: 'top:' + row(6.3) + 'px;right:' + 6 * k + 'px;' + (P.left.w * k < 300 ? 'left:' + 14 * k + 'px;justify-content:center;' : '') }, el('span', { text: UI.register.sign })));
      left.append(form);
    }
    left.append(el('p', { class: 'legend', style: 'left:' + 14 * k + 'px;bottom:' + 4 * k + 'px', text: UI.register.mock }));
  } else {
    const st = "font-family:'Caveat',cursive;font-size:" + (pitch * 0.95).toFixed(1) + 'px;line-height:' + pitch + 'px;color:#1c1a24;--tilt:-0.4deg;--drop:' + (pitch * 0.14).toFixed(1) + 'px;left:' + 14 * k + 'px;right:' + 6 * k + 'px;';
    let r = 0;
    const line = (kids, cls = '') => { const p = el('p', { class: 'hand ' + cls, style: st + 'top:' + (top + r * pitch) + 'px' }, ...kids); left.append(p); fitLine(p, left); r += Math.max(1, Math.round(p.offsetHeight / pitch)); };
    line([T.hi]); line([T.need]);
    for (const [id, name] of [['lake', DEST_NAMES.lake], ['stack', DEST_NAMES.stack], ['spires', T.spires(DEST_NAMES.spires)]]) line([el('span', { class: 'box' }), name], 'todo' + (done[id] ? ' done' : ''));
    r++; line([T.after]); line([T.sig], 'sig');
  }
  let at = 0;
  [...REGISTER, ...mine.map(e => ({ ...e, pending: true }))].forEach((e, i) => {
    const h = [...String(e.name)].reduce((a, c) => a + c.charCodeAt(0), 0), [font, fz] = /** @type {[string, number]} */ (e.pending ? ['Patrick Hand', 0.92] : HANDS[(i + 1) % HANDS.length]), ink = e.pending ? INKS[2] : INKS[(i * 2 + 1) % INKS.length];
    const st = "font-family:'" + font + "',cursive;font-size:" + (pitch * 0.9 * fz).toFixed(1) + 'px;line-height:' + pitch + 'px;color:' + ink + ';top:' + (top + at * pitch) + 'px;--tilt:' + ((h % 7) - 3) * 0.25 + 'deg;--drop:' + (pitch * 0.14).toFixed(1) + 'px;';
    const t = el('p', { class: 'hand', style: st + 'left:' + (col + 3 * k) + 'px;right:' + 4 * k + 'px' }, el('span', { class: 'who', text: e.name }), ' ' + e.note);
    if (e.pending) t.append(el('span', { class: 'pending', text: UI.register.pending }));
    // A date is kept to its column: on a phone the column is narrow, so the date is written smaller.
    right.append(el('span', { class: 'hand', style: st + 'white-space:nowrap;font-size:' + Math.min(pitch * 0.9 * fz, (col - 5 * k) / 2.7).toFixed(1) + 'px;left:' + 3 * k + 'px;width:' + (col - 5 * k) + 'px', text: shortDate(e.date) }), t);
    fitLine(t, right); at += Math.max(1, Math.round(t.offsetHeight / pitch));
  });
  // A page with more written on it than it holds scrolls (style.css), a paragraph at a time, and takes the keyboard.
  // What shows of it ends on a rule, so no line is cut through.
  for (const pg of [left, right]) if (pg.scrollHeight > pg.clientHeight + 1) { pg.classList.add('long'); pg.tabIndex = 0; pg.style.scrollPaddingTop = top + 'px'; pg.style.clipPath = 'inset(0 0 ' + (((pg.clientHeight - top - pitch * 0.14) % pitch + pitch) % pitch).toFixed(1) + 'px 0)'; }
}
addEventListener('resize', () => setTimeout(() => { if (!book.hidden) fillBook(); }, 60));
async function walkOut() { audio.sfx('select'); hideCard(); await api.setRoute('spires-home'); buildMarks(); api.start(); }
// A name on the map sends him there from wherever he is on it.
async function send(dest) { audio.start(); const how = await api.go(dest); if (how === 'start') return travel(dest); if (how === 'home') forkShut = false; if (how) { audio.sfx('select'); if (how === 'turn') buildMarks(); } }
async function toCamp() { await api.setRoute('spires'); buildMarks(); api.goto('base-camp'); }
// The forest's sign (round 10, I2; record 0014). While he stands at one its two arms are two buttons, the left arm
// first, with a line under them, and Start is marked as doing nothing. Asked every frame, since a sign is come to
// and left by a run, a scrub, a key, an address and a choice undone, and changed only when the answer does.
const arms = $('arms');
let armsNow = '';
// Each arm's arrow is a picture named Left or Right and comes first, so a screen reader says the side and then the
// arm's own words; the stylesheet puts the right arm's arrow at its far end.
for (const side of ['left', 'right']) arms.append(el('button', { class: 'plank choice', 'data-side': side, onclick: e => { pressed(e).blur(); audio.start(); api.choose(side); } }, el('i', { class: 'arrow ' + side, role: 'img', 'aria-label': UI.sign[side] }), el('span', {}, el('span'), el('span', { class: 'where' }))));
arms.append(el('p', { text: UI.sign.pick }));
arms.setAttribute('aria-label', UI.sign.label);
function syncArms() {
  const s = api.sign(), now = s ? s.n + s.left.trail + s.right.trail : '';
  if (now === armsNow) return; armsNow = now;
  const run = $('run'); if (s) run.setAttribute('aria-disabled', 'true'); else run.removeAttribute('aria-disabled');
  if (!s) { hide(arms); return; }
  for (const b of arms.querySelectorAll('button')) { const a = s[b.dataset.side], name = NAMES.forest.trails[a.trail], far = UI.sign.far(a.km, a.lake), [top, under] = b.querySelectorAll('span > span');
    top.textContent = name; under.textContent = far; }
  arms.hidden = false;
}
function say(text, ms = 4200) { toast.textContent = text; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { if (waiting && text !== waitLine) say(waitLine, 600000); else toast.hidden = true; }, ms); }

// ------------------------------------------------------------------ the route along the bottom

function buildMarks() {
  const marks = $('marks'); marks.replaceChildren();
  const r = api.route(), stops = api.stops();
  const all = [{ at: 0, label: r === 'back' ? '' : r.startsWith('spire:') || r === 'spires-home' ? UI.marks.camp : UI.marks.trailhead }, ...stops.filter(s => s.at < 0.995 && !noCard(s.id)).map(s => ({ at: s.at, label: LABELS[s.id] || (PROJECTS[s.id] ? PROJECTS[s.id].name : s.id) })), { at: 1, label: r.startsWith('spire:') ? UI.marks.camp : ENDS[r] || UI.marks.trailhead }];
  for (const m of all) if (m.label) marks.append(el('span', { class: 'mark' + (m.at === 0 ? ' first' : m.at === 1 ? ' last' : ''), style: 'left:' + (m.at * 100) + '%', 'data-at': m.at, text: m.label }));
  profile = api.profile(160);
  nudgeMarks();
  $('home').textContent = UI.home[r.startsWith('spire:') ? 1 : 0];
}
// Labels of milestones that sit close together are pushed apart, left to right.
function nudgeMarks() {
  const marks = [...kidsOf($('marks'))]; if (!marks.length) return;
  // On a phone the stops are posts (round 8, L24), which stand where their stops are.
  if (POSTS.matches) { for (const m of marks) m.style.marginLeft = '0px'; return; }
  let edge = -1e9;
  for (const m of marks) { m.style.marginLeft = '0px'; const r = m.getBoundingClientRect(); if (r.left < edge + 4 && !m.classList.contains('last')) m.style.marginLeft = (edge + 4 - r.left) + 'px'; edge = m.getBoundingClientRect().right; }
  for (let i = marks.length - 1; i > 0; i--) { const a = marks[i - 1].getBoundingClientRect(), b = marks[i].getBoundingClientRect(); if (a.right > b.left - 4) marks[i - 1].style.marginLeft = (parseFloat(marks[i - 1].style.marginLeft) - (a.right - b.left + 4)) + 'px'; }
}
// On a phone (style.css's media query) each stop is a small post, and the next stop he has not passed gives its
// name in full (round 8, L24), moved along so that it stays between the Start and Trailhead buttons. A card, the
// junction sign or the tab of a closed one stands just above the bar, so while one is up no name shows. The bar
// is measured only when the name changes or the window does.
const POSTS = window.matchMedia ? matchMedia('(max-width: 760px), (max-height: 480px)') : { matches: false };
let nextAt = null, nextKey = '';
function nextMark(p) {
  let m = null;
  if (POSTS.matches && [card, fork, arms, tab].every(e => e.hidden)) for (const d of kidsOf($('marks'))) if (+d.dataset.at > p + 0.001) { m = d; break; }
  const key = m ? m.dataset.at + m.textContent + innerWidth + 'x' + innerHeight : '';
  if (m === nextAt && key === nextKey) return;
  if (nextAt) { nextAt.classList.remove('next'); nextAt.style.translate = ''; }
  nextAt = m; nextKey = key; if (!m) return;
  m.classList.add('next');
  const r = m.getBoundingClientRect(), L = line.getBoundingClientRect();
  m.style.translate = (r.left < L.left ? L.left - r.left : r.right > L.right ? L.right - r.right : 0) + 'px 0';
}
// The trail of the forest he is on is named in the bar itself, in the ground under its own stretch (round 10, I6), so
// it shares no row with the stops' names above the bar. It is kept whole within the bar, and measured only when the
// trail, its stretch or the window changes.
let trailKey = '';
function syncTrail() {
  const s = api.stretch(), t = $('trail'), key = s ? [s.trail, s.from, s.to, line.clientWidth].join() : '';
  if (key === trailKey) return; trailKey = key; t.hidden = !s; if (!s) return;
  t.textContent = NAMES.forest.trails[s.trail]; t.style.fontSize = '';
  // The longest names are wider than the bar of the narrowest phones, and are lettered smaller there.
  const w = line.clientWidth; let half = t.offsetWidth / 2 + 3;
  if (half * 2 > w) { t.style.fontSize = Math.floor(15 * (w - 6) / t.offsetWidth) + 'px'; half = t.offsetWidth / 2 + 3; }
  t.style.left = Math.max(half, Math.min(w - half, (s.from + s.to) / 2 * w)) + 'px';
}
function drawProfile(p) {
  const c = canvasOf('prof'), k = api.scale(), w = Math.max(40, Math.round(line.clientWidth / k)), h = Math.max(8, Math.round(line.clientHeight / k));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  const lo = Math.min(...profile), hi = Math.max(...profile, lo + 1), yOf = i => { const f = i / (w - 1) * (profile.length - 1), a = Math.floor(f), b = Math.min(profile.length - 1, a + 1), v = profile[a] + (profile[b] - profile[a]) * (f - a); return Math.round(h - 3 - (v - lo) / Math.max(hi - lo, 60) * (h - 9)); };
  for (let x = 0; x < w; x++) {
    const y = yOf(x), passed = x / (w - 1) <= p;
    g.fillStyle = passed ? '#a8804e' : '#5c3a20'; g.fillRect(x, y + 1, 1, h - y - 1);
    g.fillStyle = passed ? '#c8a266' : '#6e462c'; for (let yy = y + 2 + ((x * 7) % 3); yy < h; yy += 3) if ((x + yy) % 2 === 0) g.fillRect(x, yy, 1, 1);
    g.fillStyle = passed ? '#f4d048' : '#f8ebb8'; g.fillRect(x, y, 1, 1);
  }
  for (const s of [{ at: 0 }, ...api.stops().filter(q => !noCard(q.id)), { at: 1 }]) { const x = Math.round(s.at * (w - 1)), y = yOf(x), on = s.at <= p + 0.001; g.fillStyle = '#d2a472'; g.fillRect(x, y - 5, 1, 5); g.fillStyle = on ? '#e05824' : '#f7f1dc'; g.fillRect(x + (s.at === 1 ? -3 : 1), y - 5, 3, 2); }
  // A sign of the forest is a small signboard, where one trail ends and the next begins.
  for (const s of api.stops().filter(q => isSign(q.id))) { const x = Math.round(s.at * (w - 1)), y = yOf(x); g.fillStyle = '#94645a'; g.fillRect(x, y - 5, 1, 5); g.fillStyle = '#d2a472'; g.fillRect(x - 2, y - 5, 5, 2); }
  const mx = Math.round(p * (w - 1)), my = yOf(mx);
  g.fillStyle = '#1a1424'; g.fillRect(mx - 2, my - 5, 5, 6); g.fillStyle = '#f4d048'; g.fillRect(mx - 1, my - 4, 3, 4); g.fillStyle = '#e05824'; g.fillRect(mx - 1, my - 4, 3, 1);
}

// ------------------------------------------------------------------ addresses

// An address is a path (/reflection-lake/who) where the server knows them all, which web's build says in a meta tag
// whose content is the root they hang from. Without it (the artifact, the tools, any plain folder) only what follows
// a # reaches the page, so there it is a #name. A #name opens its place on the site too: it was the only form until
// round 10, and links still carry it (record 0013).
/** @type {HTMLMetaElement} */
const pathsFrom = document.querySelector('meta[name="trailhead:paths"]');
const ROOT = pathsFrom ? pathsFrom.content : null;
// The #names of earlier rounds. Round 3's lake and peak were About Lake and The Stack (L7), and round 4's page of text
// was plain; round 5 (J2) calls it the page, as its top-bar button does.
const OLD_SLUGS = [['about-lake', 'reflection-lake'], ['the-stack', 'proficiency-peak'], ['plain', 'page']];
// A stray % is not an encoded letter: such an address goes nowhere, and must not stop the page.
const decoded = s => { try { return decodeURIComponent(s); } catch { return s; } };
// The slug the address names now, however it is written, and '' at the Trailhead.
function slugNow() {
  const name = decoded(location.hash.replace(/^#\/?/, ''));
  for (const [was, now] of OLD_SLUGS) if (name === was || name.startsWith(was + '/')) return now + name.slice(was.length);
  if (name || ROOT === null || !location.pathname.startsWith(ROOT)) return name;
  const path = decoded(location.pathname.slice(ROOT.length));
  return path === 'index.html' ? '' : path;
}
const addressOf = slug => ROOT !== null ? ROOT + slug + location.search : slug ? '#' + slug : location.pathname + location.search;
// The last address he was at that is not the page of text's, for its way back (openPlain), or null in a visit that has
// had no other. The address itself cannot say: when the page of text is come to by its address, by a link or by
// Forward, that is already the page's own.
let at = slugNow() === 'page' ? null : slugNow();
// The tab's title follows the address on the site, whose documents each have their own (round 10, B2). Elsewhere it is
// the artifact's, which names the round.
const nameTab = slug => { if (ROOT !== null) document.title = pageTitle(slug); };
function setAddress(slug) { if (slug !== 'page') at = slug; try { if (slugNow() !== slug) history.pushState(null, '', addressOf(slug)); } catch { /* sandboxed frames may refuse */ } nameTab(slug); }
async function navigate(slug) {
  if (worldDown) return;
  const to = ADDRESSES.get(slug);
  // A place come to by another form of its address shows the one form, put in its place so that Back does not stop at
  // both. An address that goes nowhere is left as it was asked for.
  if (to || !slug) try { const one = new URL(addressOf(slug), location.href).href; if (slugNow() === slug && location.href !== one) history.replaceState(null, '', one); } catch { /* sandboxed */ }
  nameTab(slug);
  // Back in history from the page to where it was opened: the world is as he left it.
  if (!plain.hidden && plainWas !== null && slug === plainWas) return closePlain();
  closeSheet(); closePlain();
  if (slug !== 'page') at = slug;
  if (!slug) return home();
  if (to && to.panel === 'register') return openBook();
  if (to && to.panel === 'kiosk') return openKiosk(true);
  if (to && to.panel === 'page') return openPlain();
  if (to && to.panel) return openSheet(to.panel);
  // Anywhere else is away from the register, whose book, notice and Close button go with it (round 8, K5: they stayed
  // up over the forest, with no route bar, when a place was picked on the trail map from inside the register).
  inBook(false);
  if (!to) { await api.setRoute('off-route'); buildMarks(); api.goto('off-route'); api.find('offroute'); return; }
  await api.setRoute(to.route); buildMarks();
  if (to.id) api.goto(to.id); else hideCard();
}

// ------------------------------------------------------------------ sheets

// A sheet is a dialog over the page: while it is open nothing behind it takes the focus or a click (inert), and
// when it closes the focus goes back to what opened it, if the keyboard opened it (round 8, I3: Tab used to walk
// out of an open sheet into the top bar and the card behind it). A sheet opened with the pointer gives the focus
// back to nothing, so that Space still starts and stops him.
let sheetFrom = null;
function openSheet(name, from = null) {
  if (sheet.hidden) { const a = document.activeElement; sheetFrom = from || (a && a !== document.body && a.matches(':focus-visible') ? a : null); }
  const body = $('sheet-body'); body.replaceChildren();
  if (name === 'map') body.append(...trailMap());
  else if (name === 'kiosk') body.append(...kiosk());
  else body.append(el('div', { class: 'band' }, el('h2', { text: UI.keys.title }), el('p', { text: UI.keys.note })), el('dl', { class: 'keys' }, ...HELP.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])));
  // The dialog is named by its own heading.
  // Pressed from the keyboard (a click with no detail), photo mode takes the focus as a dialog would (photo, below).
  if (name === 'keys') body.append(el('button', { class: 'plank', onclick: e => { const back = sheetFrom; closeSheet(); photo(true, !e.detail, back); } }, el('span', { text: UI.photo.open })));
  const title = body.querySelector('h2'); if (title) { title.id = 'sheet-title'; sheet.setAttribute('aria-labelledby', 'sheet-title'); }
  sheet.hidden = false; for (const e of kidsOf(document.body)) if (e !== sheet && e.tagName !== 'SCRIPT') e.inert = true;
  // The game hears of the panels four times a second, which a scene being made can hold up for longer than that, so a
  // sheet tells it at once that nothing behind it counts (after round 8: a party at camp counted as observed behind one).
  if (api && api.cover) api.cover([], true);
  audio.sfx('open'); audio.focus(2); $('close').focus();
}
function closeSheet() {
  if (sheet.hidden) return;
  hide(sheet); for (const e of kidsOf(document.body)) e.inert = false;
  audio.sfx('close'); audio.focus(shown ? 1 : 0);
  const back = sheetFrom; sheetFrom = null;
  if (back && back.isConnected && back !== document.body && (!back.checkVisibility || back.checkVisibility())) back.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ photo mode

// Photo mode (round 8, L26): the panels go (the class on the page, style.css), so only the view is left, and two
// planks in the corner save it or bring them back; F or Escape does too. The picture is the view, each of its pixels
// a square as big as the window shows it, with no smoothing, and it is saved from a blob address, since the site's
// policy allows no data: address. The canvas keeps its words for a screen reader all the while.
// Started from the keyboard (keys: F, or the Keys sheet's plank pressed with Enter or Space), the focus goes to "Show
// the panels", as it would in a dialog: it was left on a button the panels' going hid, and the next Space started him
// walking (round 8, K6). When the panels come back it returns to where the keyboard was before the sheet (back), as
// closeSheet() does, and it never stays on a plank that is hidden again.
let snap = null, photoBack = null;
function photo(on, keys = false, back = null) {
  const root = document.documentElement; if (on === root.classList.contains('photo')) return;
  if (!snap) {
    snap = el('div', { id: 'snap', hidden: '' }, el('button', { class: 'plank', onclick: savePhoto }, el('span', { text: UI.photo.save })), el('button', { class: 'plank', onclick: e => { e.currentTarget.blur(); photo(false); } }, el('span', { text: UI.photo.done })));
    document.body.append(snap);
  }
  root.classList.toggle('photo', on); if (on) snap.hidden = false; else hide(snap); audio.sfx(on ? 'open' : 'close');
  if (on) { photoBack = keys ? back : null; if (keys) snap.lastChild.focus({ preventScroll: true }); return; }
  const to = photoBack; photoBack = null;
  if (to && to.isConnected && to !== document.body && (!to.checkVisibility || to.checkVisibility())) to.focus({ preventScroll: true });
}
function savePhoto() {
  // Only the view: the canvas stays at the largest size any frame has asked for (core.js), and a frame draws its
  // top-left corner, so after a zoom in, or in a scene with bigger pixels than the map's, the rest is black.
  const c = canvasOf('c'), [w, h] = api.view(), k = Math.max(1, Math.round(c.getBoundingClientRect().width * (window.devicePixelRatio || 1) / c.width));
  const big = document.createElement('canvas'); big.width = w * k; big.height = h * k;
  const g = big.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, w, h, 0, 0, big.width, big.height);
  big.toBlob(b => {
    if (!b) return;
    const url = URL.createObjectURL(b), a = el('a', { href: url, download: UI.photo.file }); snap.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000); audio.sfx('select');
  }, 'image/png');
}
// F, and Escape while the panels are away. A key held with Command, Control or Alt belongs to the browser, and
// while a sheet or the page of text is open the keys are theirs. A key held down repeats, and its repeats do
// nothing: a held F turned the panels off and on with every repeat, and the repeats of an Escape that ended photo
// mode went on to open the trail map. photoHeld is the key that last started or ended it, until it comes up.
let photoHeld = '';
function photoKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || !sheet.hidden || !plain.hidden) return false;
  const on = document.documentElement.classList.contains('photo');
  if (e.repeat && (e.code === 'KeyF' || e.code === photoHeld)) { e.preventDefault(); return true; }
  if (e.code !== 'KeyF' && !(on && e.code === 'Escape')) return false;
  photo(!on, !on, document.activeElement); photoHeld = e.code; e.preventDefault(); return true;
}

// ------------------------------------------------------------------ the debug panel
// Hidden: the backtick key opens and closes it, and so does the small sign at the foot of the trail map.
const debug = $('debug');
let timeSlider = null, skyLine = null;
// The debug panel's start buttons, each with its event. One that cannot happen now is greyed out (TJ, 25
// November): it stays in the Tab order and says so to a screen reader, and the page's tick keeps it right as
// the light turns.
let eventButtons = [];
function syncEvents() { for (const [b, id] of eventButtons) { const off = !api.can(id); if ((b.getAttribute('aria-disabled') === 'true') !== off) { if (off) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); b.style.opacity = off ? '.45' : ''; } } }
function openDebug(on) {
  if (!on) { hide(debug); return; }
  const D = UI.debug, onOff = k => UI.map.onOff[DEBUG[k] ? 0 : 1];
  const toggle = k => el('button', { class: 'plank', 'aria-pressed': String(DEBUG[k]), onclick: e => { DEBUG[k] = !DEBUG[k]; e.currentTarget.setAttribute('aria-pressed', String(DEBUG[k])); e.currentTarget.querySelector('small').textContent = onOff(k); document.body.classList.toggle('no-labels', !DEBUG.labels); audio.sfx('step'); } }, el('span', { text: D.toggles[k] }), el('small', { text: onOff(k) }));
  const cat = el('select', { 'aria-label': D.cats }, ...Object.keys(NAMES.cats).map(id => el('option', { value: id, text: NAMES.cats[id] })));
  const trick = el('select', { 'aria-label': D.set }, ...TRICKS.map(s => el('option', { value: s, text: s })));
  // Time (E5f): how fast the scenes' clock runs, and a button for each timed event to start it now.
  const speeds = api.speeds.map((k, n) => el('button', { class: 'plank', 'aria-pressed': String(api.speed() === k), onclick: e => { api.setSpeed(k); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); audio.sfx('step'); } }, el('span', { text: D.speeds[n] })));
  // Each press shows the next kind's no-go areas, then none.
  const noGo = (() => { const kinds = Object.keys(D.noGoKinds); return el('button', { class: 'plank', 'aria-pressed': String(!!DEBUG.collide), onclick: e => { DEBUG.collide = kinds[(kinds.indexOf(DEBUG.collide) + 1) % kinds.length]; e.currentTarget.setAttribute('aria-pressed', String(!!DEBUG.collide)); e.currentTarget.querySelector('small').textContent = D.noGoKinds[DEBUG.collide]; audio.sfx('step'); } }, el('span', { text: D.noGo }), el('small', { text: D.noGoKinds[DEBUG.collide] })); })();
  // Time of day (T76): a slider over the whole cycle (it follows the clock while the panel is open), the
  // clock's speed, and jumps to the sunset and the sunrise. Moving the slider puts the clock on AUTO.
  const C = api.clock();
  timeSlider = el('input', { type: 'range', min: 0, max: C.cycle, step: 1, value: Math.round(C.t), 'aria-label': D.time, oninput: e => { api.setClock({ mode: 'auto', t: +e.currentTarget.value }); syncTop(); } });
  const clockSpeeds = D.clockSpeeds.map(k => el('button', { class: 'plank', 'aria-pressed': String(C.speed === k), onclick: e => { api.setClock({ speed: k }); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); audio.sfx('step'); } }, el('span', { text: k + 'x' })));
  const jump = (label, t) => el('button', { class: 'plank', onclick: () => { api.setClock({ mode: 'auto', t }); syncTop(); audio.sfx('step'); } }, el('span', { text: label }));
  // Spawn an animal (C4): which animal, which of its homes (or everywhere it lives), then Spawn. The view goes
  // to the home it was put on. "Everywhere" puts a group on every home that has none, and the view stays.
  const kinds = api.spawnList(), animal = el('select', { 'aria-label': D.spawn }, ...kinds.map((k, n) => el('option', { value: n, text: k.name })));
  const place = el('select', { 'aria-label': D.spawn });
  const fillPlaces = () => { const k = kinds[+animal.value]; place.replaceChildren(...k.homes.map((h, n) => el('option', { value: n, text: h })), el('option', { value: 'all', text: D.spawnAll })); };
  animal.addEventListener('change', fillPlaces); fillPlaces();
  // Start one thing an animal does (round 8, H13): which animal, which of its five things, then Start. The
  // view goes to the animal first, as it goes to an event. Only on the map, where the animals are.
  const actors = api.scene() === 'world' ? api.actList() : [], actor = el('select', { 'aria-label': D.acts }, ...actors.map((a, n) => el('option', { value: n, text: a.name })));
  const doing = el('select', { 'aria-label': D.acts });
  const fillActs = () => { const a = actors[+actor.value]; doing.replaceChildren(...(a ? a.does : []).map(k => el('option', { value: k, text: D.act[k] || k }))); };
  actor.addEventListener('change', fillActs); fillActs();
  const startAct = () => { const a = actors[+actor.value]; if (!a) return; const ms = api.showActor(a.i); setTimeout(() => audio.sfx(api.doAct(a.i, doing.value) ? 'step' : 'close'), ms); };
  // What the sky is doing, in one line that keeps up with it while the panel is open (round 8, H13).
  skyLine = el('p', { class: 'legend skyline', role: 'status', text: UI.debug.skyLine(api.skyNow()) });
  // The timed events of the scene on screen (E5f): the map's, or the scene's own.
  const SCENE_EVENTS = { world: ['breach', 'blow', 'ferry', 'tide', 'orcas', 'eagle', 'osprey', 'cubplay', 'cubclimb', 'cubfall', 'marmot', 'herd', 'bugles', 'serac', 'avalanche', 'ava0', 'ava1', 'ava2', 'lens', 'tarncalve', 'tumble', 'devil', 'star', 'alpenglow', 'rockfall', 'calve', 'pair', 'talus', 'band', 'calm', 'ducks', 'rainbow', 'treefall', 'hoot'], forest: ['sasquatch', 'eyeshine'], larches: ['gust'], wall: ['ridgegust', 'raven'], lakeside: ['lens'], camp: ['climbers', 'lid'] };
  const here = api.scene(), events = SCENE_EVENTS[here] || [];
  // The weather (round 8, E1): the same buttons in every scene that has a sky, since every scene shows it.
  const weather = ['world', 'forest', 'lakeside', 'larches', 'wall', 'approach', 'camp', 'climb'].includes(here) ? ['shower', 'squall', 'gustnow', 'shade', 'clear'] : [];
  // On the map a start button first eases the view to where its event happens, then starts it (note 26).
  // One that cannot happen now (the alpenglow by Day) is greyed out, and says no without moving the view.
  const fire = id => { if (!api.can(id)) { audio.sfx('close'); return; } const ms = api.showEvent(id); setTimeout(() => audio.sfx(api.trigger(id) ? 'step' : 'close'), ms); };
  eventButtons = []; const timed = (b, id) => { eventButtons.push([b, id]); return b; };
  // Related events share one split button (note 27): its name starts one of them at random (the avalanche picks
  // its own face), and the arrow opens a list of each. The list stays open when one is picked (TJ, round 8), so
  // several can be started one after another; the arrow shuts it.
  const FAMILIES = { humpback: ['breach', 'blow'], cubs: ['cubplay', 'cubclimb', 'cubfall'], avalanche: ['ava0', 'ava1', 'ava2'],
    // Life at every place (round 8, E2): one button for each place, its events in the list.
    spires: ['rockfall', 'calve', 'pair'], peak: ['talus', 'band'], lake: ['calm', 'ducks', 'rainbow'], rainforest: ['treefall', 'hoot'] };
  const one = id => timed(el('button', { class: 'plank', onclick: () => fire(id) }, el('span', { text: D.events[id] })), id);
  const roll = dice(9400), split = (fam, ids) => {
    const list = el('div', { class: 'split-list', role: 'menu', hidden: '' }, ...ids.map(id => timed(el('button', { class: 'plank', role: 'menuitem', onclick: () => fire(id) }, el('span', { text: D.events[id] })), id)));
    const more = el('button', { class: 'plank more', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': D.families[fam] + ': ' + D.pick, onclick: () => { list.hidden = !list.hidden; more.setAttribute('aria-expanded', String(!list.hidden)); } }, el('i', { class: 'arrow down' }));
    const main = el('button', { class: 'plank', onclick: () => { const open = ids.filter(id => api.can(id)); fire(fam === 'avalanche' ? 'avalanche' : (open.length ? open : ids)[Math.floor(roll() * (open.length || ids.length))]); } }, el('span', { text: D.families[fam] }));
    return el('div', { class: 'split' }, el('div', { class: 'split-row' }, main, more), list);
  };
  const starts = ids => { const out = [], done = new Set();
    for (const id of ids) { if (done.has(id)) continue; const fam = Object.keys(FAMILIES).find(f => FAMILIES[f].includes(id) || (f === 'avalanche' && id === 'avalanche'));
      if (fam) { for (const k of FAMILIES[fam]) done.add(k); if (fam === 'avalanche') done.add('avalanche'); out.push(split(fam, FAMILIES[fam].filter(k => ids.includes(k)))); } else out.push(one(id)); }
    return out; };
  debug.replaceChildren(
    el('h2', {}, el('span', { text: D.title }), el('button', { class: 'plank', style: 'width:auto', onclick: () => openDebug(false) }, el('span', { text: D.close }))),
    // Whether the map came from ground.png or was worked out on this page, and why (S2c): the one place a host that
    // serves the files differently can be read from, since nothing outside the page can ask it.
    el('p', { class: 'legend', text: BAKE.used ? D.ground[0] : D.ground[1] + (BAKE.note ? ' (' + BAKE.note + ')' : '') }),
    el('h3', { text: D.time }), timeSlider, el('div', { class: 'speeds' }, ...clockSpeeds), jump(D.sunset, C.sunset - 2), jump(D.sunrise, C.sunrise - 2),
    el('h3', { text: D.layers }), ...['trees', 'clouds', 'mist', 'labels', 'animals'].map(toggle),
    el('h3', { text: D.outlines }), ...['roam', 'taps', 'trails', 'camera', 'signs', 'homes'].map(toggle), noGo,
    el('h3', { text: D.zoom }), toggle('snap'),
    el('h3', { text: D.speed }), el('div', { class: 'speeds' }, ...speeds),
    ...(weather.length ? [el('h3', { text: D.weather }), skyLine, ...weather.map(one)] : []),
    ...(events.length ? [el('h3', { text: here === 'world' ? D.mapEvents : D.inScene + ': ' + (D.scenes[here] || here) }), ...starts(events)] : []),
    el('h3', { text: D.spawn }), el('div', { class: 'row' }, animal, place, el('button', { class: 'plank', onclick: () => { const kind = kinds[+animal.value].kind, at = place.value === 'all' ? 'all' : +place.value, ok = api.spawn(kind, at); if (ok && at !== 'all') api.showSpawn(kind, at); audio.sfx(ok ? 'step' : 'close'); } }, el('span', { text: D.spawn }))),
    ...(actors.length ? [el('h3', { text: D.acts }), el('div', { class: 'row' }, actor, doing, el('button', { class: 'plank', onclick: startAct }, el('span', { text: D.actStart })))] : []),
    el('h3', { text: D.cats }), el('div', { class: 'row' }, cat, trick, el('button', { class: 'plank', onclick: () => { if (window.__cats) window.__cats.force(cat.value, trick.value, api.now(), { dur: 8 }); audio.sfx('step'); } }, el('span', { text: D.set }))),
    el('h3', { text: D.scene }), ...Object.keys(D.scenes).filter(s => s !== 'offroute').map(s => el('button', { class: 'plank', onclick: () => { hideCard(); closeSheet(); api.jumpTo(s).then(() => { buildMarks(); openDebug(true); }); audio.sfx('step'); } }, el('span', { text: D.scenes[s] }))),
    el('button', { class: 'plank', onclick: () => navigate('off-route') }, el('span', { text: D.offRoute })),
    // The sound test (P3): every effect, each part of every tune, each place's background, as named in audio.js.
    el('h3', { text: D.sounds }), el('p', { class: 'legend', text: D.effects }), el('div', { class: 'chips' }, ...audio.fxNames().map(n => el('button', { class: 'plank', onclick: () => { audio.start(); audio.sfx(n); } }, el('span', { text: n })))),
    el('p', { class: 'legend', text: D.tunesH }), ...audio.tunes().map((n, k) => el('div', { class: 'row tune' }, el('span', { text: n }), el('button', { class: 'plank', onclick: () => audio.preview(k, 'a') }, el('span', { text: 'A' })), el('button', { class: 'plank', onclick: () => audio.preview(k, 'b') }, el('span', { text: 'B' })))),
    el('button', { class: 'plank', onclick: () => audio.endPreview() }, el('span', { text: D.backToAuto })),
    el('p', { class: 'legend', text: D.places }), el('div', { class: 'chips' }, ...['world', 'forest', 'lakeside', 'larches', 'wall', 'approach', 'camp'].map(n => el('button', { class: 'plank', onclick: () => { audio.start(); audio.ambience(n, true); } }, el('span', { text: n })))),
    el('h3', { text: D.breakGroup }),
    el('button', { class: 'plank', onclick: () => api.breakScene() }, el('span', { text: D.breakScene })),
    el('p', { class: 'legend', text: D.note }));
  syncEvents();
  debug.hidden = false;
}

// Where each milestone sits on the brochure map, in world pixels.
// The trail map (L9): a picture of the new map framed round the Trailhead and the three destinations, its
// dots placed from the routes themselves (`api.mapDots()`), so they follow the map when it changes.
function trailMap() {
  const MAP = api.mapFrame(), box = el('div', { class: 'mapbox', style: `aspect-ratio:${MAP.w}/${MAP.h}` }), cv = api.mapImage(MAP.x + OX, MAP.y + OY, MAP.w, MAP.h); box.append(cv);
  // The forest and the lakeshore lettered on the land, in the open woods over the trails and over the water (round 10,
  // I12). Not for a screen reader: the legend beside the map says both names, and the list below names the trails.
  for (const [text, x, y, cls] of /** @type {[string, number, number, string][]} */ ([[UI.map.forest, 222, 505, 'place wood'], [UI.map.shore, 692, 602, 'place']])) box.append(el('span', { class: cls, 'aria-hidden': 'true', style: `left:${(x - MAP.x) / MAP.w * 100}%;bottom:${100 - (y - MAP.y) / MAP.h * 100}%`, text }));
  api.mapDots().then(dots => { for (const { id, x, y, big } of dots.filter(d => d.id === '' || UI.map.dots[d.id] || CARDS[d.id] || PROJECTS[d.id])) { const name = id === '' ? UI.map.title : UI.map.dots[id] || (CARDS[id] ? CARDS[id].title : PROJECTS[id].name); box.append(el('button', { class: 'dot' + (big ? ' big' : ''), style: `left:${(x - MAP.x) / MAP.w * 100}%;top:${(y - MAP.y) / MAP.h * 100}%`, 'aria-label': name, onclick: () => navigate(slugOf(id)) }, el('span', { text: name }))); } });
  // Under the map, the same places as words: every milestone is a link.
  const lengths = api.info().lengths, list = ids => el('ul', {}, ...ids.map(id => el('li', {}, el('button', { text: CARDS[id] ? CARDS[id].title : PROJECTS[id].name, onclick: () => navigate(slugOf(id)) }))));
  const { lake, stack, spires } = /** @type {Record<string, [string, (km: number) => string]>} */ (/** @type {unknown} */ (UI.map));
  const key = el('div', { class: 'key' },
    el('div', {}, el('h3', { text: lake[0] }), el('small', { text: lake[1](lengths.loop) }), list(['who', 'mountains', 'note']),
      // The forest's trails, each with its line as the map draws it: dashed, or inked once he has run it (round 10, I6).
      el('small', { class: 'trails', text: UI.map.trails }), el('ul', { class: 'trails' }, ...api.network().map(({ name, ran }) => el('li', { class: ran ? 'ran' : '' }, el('span', { text: NAMES.forest.trails[name] }), ran ? el('small', { text: UI.map.ran }) : null)))),
    el('div', {}, el('h3', { text: stack[0] }), el('small', { text: stack[1](lengths.stack) }), list(['platform-engineering', 'site-reliability-engineering', 'software-engineering', 'summit'])),
    el('div', {}, el('h3', { text: spires[0] }), el('small', { text: spires[1](lengths.spires) }), list(SPIRE_ORDER)));
  const done = api.done(), all = done.lake && done.stack && done.spires;
  const side = el('div', { class: 'side' },
    el('h3', { text: UI.map.elsewhere }), el('ul', { class: 'links' }, ...['resume', 'linkedin', 'github', 'strava', 'peakbagger', 'mountainproject'].map(linkLi)),
    el('h3', { text: UI.map.onMap }),
    el('button', { class: 'plank', onclick: () => navigate('page') }, el('span', { text: UI.map.plain })),
    el('button', { class: 'plank', onclick: () => navigate('kiosk') }, el('span', { text: UI.kiosk.title })),
    el('button', { class: 'plank', onclick: () => navigate('register') }, el('span', { text: UI.register.link }), el('small', { text: all ? UI.register.canSign : UI.register.canRead })),
    // The Keys sheet, which a phone has no button for in the top bar, holds photo mode's (round 8, L26).
    el('button', { class: 'plank', onclick: () => openSheet('keys') }, el('span', { text: UI.keys.title })),
    el('h3', { text: UI.map.settings }),
    // Clear my flags (L11): the finished routes and the finds, and the note that the register is open, so
    // finishing all three again says so again. A signed register entry is the visitor's own words and stays.
    el('button', { class: 'plank', onclick: () => { api.forget(); try { localStorage.removeItem('trailhead.told'); } catch { /* private window */ } buildMarks(); say(UI.map.cleared); closeSheet(); } }, el('span', { text: UI.map.clear })),
    el('p', { class: 'legend names' }, UI.map.legend.before, ...UI.map.legend.places.map(p => el('span', {}, api.hasPlace([p.key]) ? el('button', { text: p.name, onclick: () => lookFor([p.key]) }) : p.name, p.then.trimEnd())).flatMap((s, i, a) => i < a.length - 1 ? [s, ' '] : [s])),
    el('button', { class: 'plank debug-sign', onclick: () => { closeSheet(); openDebug(true); } }, el('span', { text: UI.debug.title })));
  return [el('div', { class: 'band' }, el('h2', { text: UI.map.title }), el('p', { text: UI.map.sub })), el('div', { class: 'cols' }, el('div', {}, box, key), side)];
}
// The release that is really running (round 8, L27): the web image writes version.json as it is built, with the
// version, the commit and the build time, and the board reads it each time it opens, filling in its first three
// cells when the answer comes. A local build says dev, and the board shows that as it is; so does a copy of the
// game served without the file, as the render tools serve it.
let rel = null;
function release() {
  fetch(new URL('version.json', import.meta.url), { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null).then(j => {
    rel = j && typeof j.version === 'string' ? j : { version: 'dev', commit: 'dev', builtAt: 'dev' };
    const cells = sheet.hidden ? [] : $('sheet-body').querySelectorAll('.board > div:nth-child(-n+3) dd');
    releaseLines().forEach((t, i) => { if (cells[i]) cells[i].textContent = t; });
  });
  return releaseLines();
}
// A commit that is missing or not a string shows the version alone (round 8, K6: it showed "commit undefine"), and a
// build time that is not a string leaves its two cells empty.
function releaseLines() {
  if (!rel) return ['', '', ''];
  const version = rel.version, commit = typeof rel.commit === 'string' && rel.commit ? rel.commit : version, built = typeof rel.builtAt === 'string' ? rel.builtAt : '';
  const at = Date.parse(built), known = !isNaN(at);
  return [UI.kiosk.release(version, commit), known ? new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : built,
    known ? UI.kiosk.up(Math.max(0, Math.round((Date.now() - at) / 1000))) : built];
}
// A button on a sheet that names a place (the board's lines, round 8, H9; the trail map's legend, round 9, C2):
// it closes the sheet, goes back out to the map if the sheet was up in a side scene, and the view goes there.
// Nothing is started. The view is asked again until the map has come in.
async function lookFor(keys) { closeSheet(); if (api.scene() !== 'world') await home(); let n = 0; const go = () => { if (!api.showPlace(keys) && n++ < 50) setTimeout(go, 100); }; go(); }
function kiosk() {
  api.find('kiosk');
  const done = api.done(), found = api.found(), ids = Object.keys(FINDS), [running, deployed, up] = release();
  const cell = (k, v, cls) => el('div', {}, el('dt', { text: k }), el('dd', { class: cls || '', text: v }));
  // What lives and happens here, in two lists (round 8, F2): what has been on the screen this visit, and the rest.
  // A line of the second list is a button where the map knows a place for what it names (round 8, H9; lookFor).
  const [seen, told, names] = UI.kiosk.sightings(api.saw()), /** @type {(cls: string, head: string[], lines: string[], keys?: string[][]) => HTMLElement} */ list = (cls, [head, none], lines, keys) => el('div', { class: 'wide ' + cls }, el('dt', { text: head }), el('dd', {}, lines.length ? el('ul', {}, ...lines.map((s, i) => keys && api.hasPlace(keys[i]) ? el('li', {}, el('button', { text: s, onclick: () => lookFor(keys[i]) })) : el('li', { text: s }))) : el('span', { text: none })));
  return [el('div', { class: 'band' }, el('h2', { text: UI.kiosk.title }), el('p', { text: UI.kiosk.sub }), el('p', { class: 'weather', text: UI.kiosk.weather(api.skyNow()) })),
    el('dl', { class: 'board' }, cell(UI.kiosk.version, running), cell(UI.kiosk.deployed, deployed), cell(UI.kiosk.uptime, up), cell(UI.kiosk.status[0], UI.kiosk.status[1], 'open'),
      cell(UI.map.lake[0], done.lake ? UI.kiosk.lakeDone : UI.kiosk.open), cell(UI.map.stack[0], done.stack ? UI.kiosk.stackDone : UI.kiosk.open), cell(UI.map.spires[0], UI.kiosk.summits(SPIRE_ORDER.filter(s => done['spire:' + s]).length)), list('seen', UI.kiosk.observed, seen), list('told', UI.kiosk.reported, told, names)),
    el('h3', { text: UI.kiosk.checklist(ids.filter(k => found[k]).length, ids.length) }),
    el('ul', { class: 'checks' }, ...ids.map(k => el('li', { class: found[k] ? 'got' : '' }, el('b', { text: found[k] ? FINDS[k][0] : UI.kiosk.notFound }), el('span', { text: found[k] ? UI.kiosk.got : FINDS[k][1] }))))];
}
function checkRegister() { const d = api.done(); if (d.lake && d.stack && d.spires) { let told = false; try { told = localStorage.getItem('trailhead.told') === '1'; localStorage.setItem('trailhead.told', '1'); } catch { /* private window */ } if (!told) { audio.sfx('unlock'); say(UI.allDone, 7000); } } }

// The whole site as one page of text (page.js), which web's build also writes into index.html.
function openPlain() {
  // Without the world there is no picture of the map and no way back to it, and the page says why.
  let still = null;
  if (!worldDown) try { const MAP = api.mapFrame(); still = api.mapImage(MAP.x + OX, MAP.y + OY, MAP.w, MAP.h); still.setAttribute('role', 'img'); still.setAttribute('aria-label', UI.plain.mapAlt); } catch (err) { console.error(err); still = null; }
  // Without the world, the way back loads the page again from the Trailhead (round 6, note 28): after the debug
  // panel breaks the map on purpose that is all it takes, and after a real failure it is the one thing to try.
  plain.replaceChildren(...plainPage(el, {
    back: worldDown ? el('button', { class: 'plank', onclick: () => { location.href = ROOT ?? location.pathname; } }, el('span', { text: CARDS['off-route'].go })) : el('button', { class: 'plank', onclick: leavePlain }, el('span', { text: UI.plain.back })),
    between: [worldDown ? el('p', { class: 'legend', text: UI.plain.down }) : null, still],
    draft: $('card-draft').textContent
  }));
  if (plain.hidden) { plainFrom = document.activeElement; plainWas = at; }
  if (!worldDown) setAddress('page');
  plain.hidden = false; plain.scrollTop = 0; if (api && !worldDown) api.stop();
  if (api && api.cover) api.cover([], true);
  for (const e of kidsOf(document.body)) if (e !== plain && e.tagName !== 'SCRIPT') e.inert = true;
  /** @type {HTMLElement} */ (plain.querySelector('.band button') || plain.querySelector('h1')).focus({ preventScroll: true });
}
// The world cannot be drawn: everything that belongs to it goes, and the page of text is what is left.
function plainOnly() {
  worldDown = true;
  for (const id of ['top', 'bar', 'fork', 'card', 'names', 'tip', 'toast', 'sheet', 'debug', 'status']) $(id).hidden = true;
  openPlain();
}
// A scene broke under him: he is put on the off-route page and told why. If it is worse than that, plain text.
// It does not count as finding the off-route page (M4): that find is for an address that goes nowhere, and
// its toast hid the line saying why he is there.
async function washedOut(e) {
  if (e.fatal) return plainOnly();
  hideCard(); closeSheet(); say(UI.broken, 6000);
  await api.setRoute('off-route'); buildMarks(); api.goto('off-route');
}
// plainWas: the address the page was opened from, or null when the visit started on it (then Back goes home).
let plainFrom = null, plainWas = null;
function leavePlain() { if (plainWas === null) return navigate(''); const was = plainWas; closePlain(); setAddress(was); }
function closePlain() {
  if (plain.hidden) return;
  plain.hidden = true; for (const e of kidsOf(document.body)) e.inert = false;
  // Opened from the trail map, whose sheet has closed: focus goes to the top bar's button instead.
  const back = plainFrom && plainFrom.isConnected && plainFrom !== document.body && (!plainFrom.checkVisibility || plainFrom.checkVisibility()) ? plainFrom : $('b-page');
  if (!worldDown) back.focus({ preventScroll: true }); plainFrom = null;
}

// ------------------------------------------------------------------ switches

let lastScene = 'world';
const trackName = () => { const k = audio.track(); return k.auto ? UI.auto(k.name) : k.name; };
// The time of day (T76): AUTO (the default on every visit) follows the world clock, DAY and DUSK hold that light.
/** @type {import('../types.ts').ClockMode[]} */
const CLOCK_MODES = ['auto', 'day', 'dusk'];
function toggleDusk() { const m = api.clock().mode; api.setClock({ mode: CLOCK_MODES[(CLOCK_MODES.indexOf(m) + 1) % 3] }); syncTop(); audio.sfx('select'); }
// The music button (round 6, note 29). Before the browser lets anything play it asks for the click that does;
// after that it shows the track, or Sound off, and opens a menu of the tracks, the music styles and Sound off.
const music = $('music');
let soundAsked = false;   // the visitor has clicked for sound, whether or not the browser has started it yet
function musicMenu(open) {
  const b = $('b-track');
  if (!open) { if (!music.hidden) { music.hidden = true; b.setAttribute('aria-expanded', 'false'); } return; }
  const k = audio.track(), off = audio.muted(), set = audio.set();
  const item = (text, on, act) => el('button', { class: 'plank', role: 'menuitemradio', 'aria-checked': String(!!on), onclick: () => { act(); musicMenu(false); syncTop(); b.focus(); } }, el('span', { text }));
  const play = i => () => { audio.start(); if (audio.muted()) audio.setMuted(false); audio.pick(i); };
  // A menu may hold only its items, so the sliders sit under it in the same placard, outside the menu itself.
  music.replaceChildren(el('div', { role: 'menu', 'aria-label': UI.map.music },
    // The two lists are a box of their own, which scrolls where the window is too short for the whole menu (round 10,
    // G2): Sound off and the sliders under it stay in view whatever the lists hold.
    el('div', { class: 'lists' },
      el('p', { class: 'from', text: UI.map.music }),
      item(UI.auto(audio.autoTrack()), !off && k.auto, play(-1)),
      ...TRACK_NAMES.map((n, i) => item(n, !off && !k.auto && k.index === i, play(i))),
      el('p', { class: 'from', text: UI.map.musicStyle }),
      // Auto picks the set of instruments by the place, as it picks the tune (round 8, H14).
      item(UI.auto(set.autoName), set.auto, () => { audio.start(); audio.setSet(-1); }),
      ...SET_NAMES.map((n, i) => item(n, !set.auto && set.index === i, () => { audio.start(); audio.setSet(i); audio.sfx('flag'); }))),
    el('div', { class: 'rule' }),
    item(UI.soundOff, off, () => audio.setMuted(true))),
    // How loud the music and the effects are (round 9, F1), kept between visits. Letting go of the effects' slider
    // plays one, so the level can be heard.
    el('p', { class: 'from', id: 'vol', text: UI.map.volume }),
    el('div', { role: 'group', 'aria-labelledby': 'vol' }, ...[UI.map.music, UI.map.effects].map((text, k) => el('label', { class: 'vol' }, el('span', { text }),
      el('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(audio.volume()[k] * 100), oninput: e => { audio.start(); audio.setVolume(k, e.target.value / 100); }, onchange: () => { if (k) audio.sfx('select'); } })))));
  const r = b.getBoundingClientRect();
  music.hidden = false; music.style.cssText = 'top:' + Math.round(r.bottom + 4) + 'px;left:' + Math.round(Math.max(8, Math.min(r.left, innerWidth - 8 - music.offsetWidth))) + 'px';
  music.hidden = false; b.setAttribute('aria-expanded', 'true');
  /** @type {HTMLElement} */ (music.querySelector('[aria-checked="true"]') || music.querySelector('button')).focus();
  audio.sfx('open');
}
// While the lists have more below they fade out at their foot (style.css), as a card does (C7). Asked every frame, for
// the window can change under an open menu.
function fadeMusic() { const l = music.hidden ? null : music.querySelector('.lists'); if (l) l.classList.toggle('more', l.scrollHeight - l.clientHeight - l.scrollTop > 2); }
music.addEventListener('keydown', e => {
  const items = [...allIn(music, 'button, input')], at = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { items[(at + (e.code === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); e.preventDefault(); e.stopPropagation(); }
  else if (e.code === 'Escape' || e.code === 'Tab') { musicMenu(false); $('b-track').focus(); e.preventDefault(); e.stopPropagation(); }
});
addEventListener('pointerdown', e => { const on = /** @type {Node} */ (e.target); if (!music.hidden && !music.contains(on) && !$('b-track').contains(on)) musicMenu(false); }, true);
const coarse = window.matchMedia ? matchMedia('(pointer: coarse)') : { matches: false };
// The music button's spoken name carries the track it shows, so what is read matches what is seen.
const trackLabel = $('b-track').getAttribute('aria-label');
// How tall the top bar is, for what sits under it (the debug panel, a toast, a card on a phone on its side).
function topHeight() { document.documentElement.style.setProperty('--top', $('top').offsetHeight + 'px'); }
function syncTop() {
  document.documentElement.dataset.theme = api.theme();
  const said = audio.muted() ? UI.soundOff : audio.live() || soundAsked ? trackName() : UI.soundWaits[coarse.matches ? 1 : 0];
  $('b-track').querySelector('span').textContent = said; $('b-track').setAttribute('aria-label', trackLabel + ': ' + said);
  $('b-track').dataset.state = audio.muted() ? 'off' : audio.live() || soundAsked ? 'playing' : 'waits';
  // The sun or the moon before the clock's word: what the sky is now, so AUTO says what it is for (note 30).
  const mode = api.clock().mode; audio.dusk(mode === 'dusk' || (mode === 'auto' && api.theme() === 'dark'));
  topHeight();
  skyIcon(); $('b-dusk').querySelector('span').textContent = UI.theme[mode]; $('b-dusk').setAttribute('aria-label', UI.map.dusk + ': ' + UI.theme[mode]);
}
// The sun on the clock's button keeps time with the sky (round 8, L25): through the 20 seconds of sunset it sinks
// under a line of horizon a pixel at a time, and the moon rises after it; at sunrise the moon sets and the sun
// comes up. Day or Dusk held on the button shows the whole sun or moon, and so does AUTO under reduced motion,
// where the light does not change. Asked every frame; the button is touched only when its picture changes.
const stillSky = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
let skyWas = '';
function skyIcon() {
  const k = api.clock(), fade = k.cycle - k.sunrise;
  // How far the sky is from day to dusk, 0 to 1, straight through each fade.
  const f = Math.min(1, Math.max(0, k.t < k.sunrise ? (k.t - k.sunset) / fade : 1 - (k.t - k.sunrise) / fade));
  const free = k.mode === 'auto' && !stillSky.matches, moon = free ? f > 0.5 : k.mode === 'dusk' || (k.mode === 'auto' && api.theme() === 'dark');
  // Six steps down, from the whole picture to the last row behind the horizon.
  const sink = free ? Math.ceil(Math.min(f, 1 - f) * 12) : 0, now = (moon ? 'moon' : 'sun') + (sink ? ' low' : '');
  if (now + sink === skyWas) return;
  skyWas = now + sink;
  const [i] = allIn($('b-dusk'), '.sky'); i.className = 'sky ' + now; i.style.setProperty('--sink', String(sink));
}


// ------------------------------------------------------------------ start

try {
  // ?break=forest (any scene), ?break=load:forest, ?break=renderer or ?break=mount: see what happens when it goes wrong.
  const breakAt = new URLSearchParams(location.search).get('break');
  if (breakAt === 'mount') throw new Error('Broken on purpose: the start');
  const atStart = !(new URLSearchParams(location.search).get('route') || slugNow());
  // A visit that opens at the Trailhead opens on him running in from the foot of the map (round 8, J13).
  // arrive=0 in the address has him stood at the junction from the first frame, for screenshots.
  // Every visit starts on AUTO, in the afternoon (T76, round 8 L1); dusk=1 opens at Dusk and holds it, for screenshots.
  api = await mount(canvasOf('c'), {
    theme: new URLSearchParams(location.search).get('dusk') ? 'dark' : 'light', breakAt, arrive: atStart && !/[?&](arrive=0|p=|stop=|sheet=)/.test(location.search),
    onEvent(e) {
      if (e.type === 'broken') washedOut(e);
      else if (e.type === 'stop') { if (isWait(e.id)) { waiting = true; waitLine = UI.wait[e.id.slice(5)] || UI.wait.go; say(waitLine, 600000); } else { if (waiting) { waiting = false; toast.hidden = true; } if (noCard(e.id)) hideCard(); else showCard(e.id); } }
      else if (e.type === 'way') buildMarks();
      else if (e.type === 'leave') { hideCard(); if (waiting) { waiting = false; toast.hidden = true; } }
      else if (e.type === 'end') { if (e.route === 'walk') { /* he stays where the click sent him */ } else if (e.route === 'register') inBook(true); else if (e.route.startsWith('spire:')) toCamp().then(checkRegister); else home().then(() => { if (e.next) travel(e.next); }); }
      else if (e.type === 'sfx') audio.sfx(e.name, e.k, e.at);
      else if (e.type === 'walk') { hideCard(); buildMarks(); }
      else if (e.type === 'theme') { syncTop(); if (e.dark) setTimeout(() => { if (api.theme() === 'dark') api.find('dusk'); }, 2500); }
      else if (e.type === 'scene') { if (!debug.hidden) openDebug(true); audio.ambience(e.name === 'register' ? 'world' : e.name); audio.place(e.name === 'world' && lastScene !== 'world' && lastScene !== 'register' ? 'out' : e.name); lastScene = e.name; syncTop(); }
      else if (e.type === 'found' && FINDS[e.id]) { const n = Object.keys(api ? api.found() : {}).filter(k => FINDS[k]).length; if (e.id !== 'kiosk') { say(UI.found(FINDS[e.id][0], n, Object.keys(FINDS).length), 5200); audio.sfx('egg'); } }
      else if (e.type === 'hover') { tip.hidden = !e.label; if (e.label) { tip.textContent = e.label; const hw = tip.offsetWidth / 2 + 6; tip.style.left = Math.min(Math.max(e.x, hw), innerWidth - hw) + 'px'; tip.style.top = (e.y - 4) + 'px'; if (e.tap) { clearTimeout(tipT); tipT = setTimeout(() => { tip.hidden = true; }, 2200); } } }
      else if (e.type === 'act') { if (e.id === 'kiosk') openKiosk(true); else if (e.id === 'sample') showSample(); else if (e.id === 'register') openBook(); else if (e.id === 'home') { audio.sfx('select'); home(); } else if (e.id.startsWith('spire:')) climb(e.id.slice(6)); else if (e.id.startsWith('dest:')) send(e.id.slice(5)); }
    }
  });
  // A visit that opens at the Trailhead shows the sign before the first frame, so the map's first frame is
  // already framed round it and the camera has nothing to catch up on (T1). The page's tick keeps it right after.
  // Not before mount(): the map is made in steps with the browser painting between them (round 10, B9), and a sign
  // shown then drops in behind the "Drawing the world" line, where nobody sees it, and its words are counted as the
  // page's largest paint when they come out from behind it.
  fork.hidden = !atStart;
  $('intro').textContent = INTRO; $('b-page').textContent = UI.plain.top;
  const lengths = api.info().lengths;
  for (const d of DESTINATIONS) $('signs').append(el('li', {}, el('button', { class: 'plank choice', 'data-route': d.route, onclick: e => { e.currentTarget.blur(); travel(d.route); } }, el('i', { class: 'arrow ' + d.dir }), el('span', {}, el('span', { text: d.sign }), el('span', { class: 'where', text: d.about })), el('small', { text: UI.map.plank[d.route](lengths[d.route]) }))));
  // Each sign also says how long its route takes there and back, once its scenes are loaded.
  for (const b of allIn($('signs'), '[data-route]')) api.routeTime(b.dataset.route).then(sec => { if (sec > 1) b.querySelector('small').append(document.createElement('br'), UI.map.takes(sec)); });
  for (const id of ['top', 'bar']) $(id).hidden = false;
  buildMarks(); syncTop();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(nudgeMarks);
  document.documentElement.style.setProperty('--px', api.scale() + 'px');
  addEventListener('resize', () => setTimeout(() => { document.documentElement.style.setProperty('--px', api.scale() + 'px'); nudgeMarks(); topHeight(); }, 0));
  // For screenshots: ?route=stack&p=0.5 or ?stop=1 or ?dusk=1 or ?done=lake,stack,spires or ?look=-200,150
  const q = new URLSearchParams(location.search);
  if (q.get('done')) api.mark(q.get('done').split(','));
  if (q.get('route')) { await api.setRoute(q.get('route')); buildMarks(); }
  // p: a point of the route, by the arm that names the lake at each of the forest's signs. trail and q: a trail of the
  // forest by its name (in, happy, creek, falls, loop) and how far along it, 0 to 1.
  if (q.get('p')) await api.jump(+q.get('p'));
  if (q.get('trail')) { await api.toTrail(q.get('trail'), +q.get('q') || 0); buildMarks(); }
  if (q.get('stop')) for (let i = 0; i < +q.get('stop'); i++) api.key('ArrowRight');
  // The view position is set once the opening has finished, since a scene change puts it back.
  if (q.get('look')) setTimeout(() => api.look(.../** @type {[number, number]} */ (q.get('look').split(',').map(Number))), 900);
  // ?start=avalanche,osprey starts those timed events (the debug menu's names) once the opening is done,
  // for screenshots; the clocks' own switches (sea=, tide=, serac=, lens=, rain=, bear=) still set where a clock begins.
  if (q.get('start')) setTimeout(() => { for (const id of q.get('start').split(',')) api.trigger(id.trim()); }, 900);
  syncTop();
  if (q.get('sheet')) openSheet(q.get('sheet'));
  // ?debug=roam,taps,-trees opens the panel with those outlines on and those layers off.
  // ?debug=collide:boat shows that kind's no-go areas.
  if (q.get('debug') != null) { for (const k of q.get('debug').split(',')) { const off = k.startsWith('-'), key = off ? k.slice(1) : k; if (key.startsWith('collide:')) DEBUG.collide = key.slice(8); else if (key in DEBUG) DEBUG[key] = !off; } document.body.classList.toggle('no-labels', !DEBUG.labels); openDebug(true); }
  // Back to the Trailhead's own address while the map was being made left the tab with the title of the page it opened as.
  if (!q.get('route')) { if (slugNow()) await navigate(slugNow()); else nameTab(''); }
  audio.ambience('world'); audio.onchange = syncTop;
  // Where a browser lets a page make sound unasked (Firefox says so), the music starts with the page.
  try { if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('audiocontext') === 'allowed') audio.start(); } catch { /* not every browser can say */ }
  status.hidden = true;
  // The game is told four times a second which parts of the window the page's own panels cover (round 8,
  // H10), so that a thing behind one does not count as observed: the junction's placard and signs, a card,
  // the debug panel, the music menu, the buttons along the top, the route bar and a message. While a sheet
  // or the plain page is up, nothing behind it counts.
  const PANELS = '#fork .placard, #fork .post, #card, #arms .plank, #arms p, #debug, #music, #bar, #toast, #tab, #top .plank, #snap';
  const tellCover = () => { if (!sheet.hidden || !plain.hidden) { api.cover([], true); return; } const out = []; for (const n of document.querySelectorAll(PANELS)) { const r = n.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push(r); } api.cover(out, false); };
  setInterval(tellCover, 250); tellCover();
  // For screenshot scripts: the debug panel's controls (speed, start buttons) without clicking.
  window.__api = api; window.__sound = () => audio.live(); window.__set = () => audio.set(); window.__volume = () => audio.volume();window.__beds = () => audio.weatherNow(); window.__rain = () => audio.weatherNow().rain;
  window.__ready = true;
  if (!fork.hidden) fetchAhead();
  try { console.log(...CONSOLE); } catch { /* no console */ }
} catch (err) {
  // Nothing could be drawn at all: the whole site as a page of text takes the world's place.
  try { plainOnly(); } catch { status.hidden = false; status.textContent = UI.fail; }
  throw err;
}

// The first click, tap or key of any kind starts the sound. Which of these a browser counts as a go-ahead differs (a
// finger going down does not, a finger coming up does), so every one of them asks.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(ev, () => audio.start(), { capture: true, passive: true });
// The sound plays only while the page is in front (round 8, note 24): it stops when the tab is hidden, the
// window loses focus, the page is put away or a phone's screen sleeps, and comes back when he does.
for (const [ev, gone] of /** @type {[string, boolean][]} */ ([['blur', true], ['pagehide', true], ['focus', false], ['pageshow', false]])) addEventListener(ev, () => audio.away(gone || document.hidden));
document.addEventListener('visibilitychange', () => audio.away(document.hidden || !document.hasFocus()));
addEventListener('popstate', () => navigate(slugNow()));
// Space and the Start button: a press starts or stops him. Held for more than a quarter of a second, he goes
// faster for as long as it is held, and carries on at his own pace when it is let go.
const press = { down: false, was: false, held: false, t: 0 };
// The space bar does nothing until the visitor has picked where to go (T36): a plank, a name tag, the menu,
// the timeline, a trail point, or an address that names a route. From then on it starts and stops him.
let chosen = !!(new URLSearchParams(location.search).get('route') || slugNow());
function pressDown() { if (press.down) return; press.down = true; press.held = false; press.was = api.running(); audio.start(); if (!press.was) api.start(); clearTimeout(press.t); press.t = setTimeout(() => { if (press.down) { press.held = true; api.boost(true); } }, 250); }
function pressLost() { if (press.down) { press.down = false; clearTimeout(press.t); api.boost(false); } }
function pressUp() { if (!press.down) return; press.down = false; clearTimeout(press.t); if (press.held) api.boost(false); else if (press.was) api.stop(); }
addEventListener('blur', pressLost);
{ const run = $('run');
  run.addEventListener('pointerdown', e => { if (e.button) return; try { run.setPointerCapture(e.pointerId); } catch { /* fine without */ } pressDown(); });
  run.addEventListener('pointerup', () => { pressUp(); run.blur(); }); run.addEventListener('pointercancel', pressUp);
  // Pressed from the keyboard there is no pointer: it is a plain start or stop.
  run.addEventListener('click', e => { if (e.detail === 0) { audio.start(); api.toggle(); } });
  run.addEventListener('contextmenu', e => e.preventDefault()); }
$('book-x').addEventListener('click', () => (pageOpen ? closePage() : closeBook()));
$('fork-x').addEventListener('click', () => { forkShut = true; audio.sfx('close'); });
function shutCard() { if (sampled) return leaveSample(); cardShut = true; hide(card); audio.focus(0); audio.sfx('close'); }
$('card-x').addEventListener('click', shutCard);
// A quick swipe up on a card closes it too (round 10, C3), once there is no more of it to scroll to: a swipe that
// starts with some left is the card's own scrolling, however far it goes. A second finger, a finger held first (to pick
// out words) and a page zoomed in, where a swipe moves the page, all leave the card alone.
const cardMore = () => card.scrollHeight - card.clientHeight - card.scrollTop > 2;
// While there is some left the card fades out at its foot (round 10, C7; style.css), above the strip its button stands
// on where that stays in view, which is where the stops are posts. Asked every frame: a card grows and shrinks with
// the window, its fonts and a project's live numbers as well as with what it says.
function fadeCard() {
  const more = !card.hidden && cardMore(); card.classList.toggle('more', more);
  if (more) card.style.setProperty('--foot', POSTS.matches ? $('card-go').parentElement.offsetHeight + 'px' : '0px');
}
// On a phone the slider answers a tap up to 44 pixels above the foot of its line (style.css), which is over the lowest
// rows of a card, the junction sign, a forest sign or a card's tab, standing just above the bar. Those rows are theirs (round 10): the
// slider's target is cut back to clear whichever is up, across its width and down to its foot, and is whole beside
// it. Asked every frame, as the card's fade is, and written only when it changes.
let lidWas = '';
function lidThumb() {
  const thumb = $('thumb'), t = thumb.getBoundingClientRect(), up = [fork, card, arms, tab].find(e => !e.hidden), r = t.height < 44 && up ? up.getBoundingClientRect() : null;
  const h = r ? Math.min(44 - t.height, Math.ceil(r.bottom - t.bottom + 44)) : 0, a = r ? Math.max(0, r.left - t.left) : 0, b = r ? Math.min(t.width, r.right - t.left) : 0;
  const lid = h > 0 && b > a ? a + ' ' + b + ' ' + h : '', set = (k, v) => { if (lid) thumb.style.setProperty(k, v + 'px'); else thumb.style.removeProperty(k); };
  if (lid === lidWas) return; lidWas = lid; set('--la', a); set('--lb', b); set('--lh', h);
}
let /** @type {{ x: number, y: number, t: number } | null} */ cardTouch = null;
card.addEventListener('touchstart', e => { const f = e.touches[0]; cardTouch = e.touches.length > 1 || cardMore() || (window.visualViewport && visualViewport.scale > 1.01) ? null : { x: f.clientX, y: f.clientY, t: e.timeStamp }; }, { passive: true });
card.addEventListener('touchcancel', () => { cardTouch = null; });
card.addEventListener('touchend', e => { const c = cardTouch, f = e.changedTouches[0], up = c ? c.y - f.clientY : 0; cardTouch = null; if (up > 50 && up > 2 * Math.abs(f.clientX - c.x) && e.timeStamp - c.t < 600) shutCard(); });
tab.addEventListener('click', e => { pressed(e).blur(); if (shown && cardShut) { cardShut = false; card.hidden = false; audio.focus(1); } else forkShut = false; audio.sfx('open'); });
$('home').addEventListener('click', e => { pressed(e).blur(); if (api.route().startsWith('spire:')) toCamp(); else home(); audio.sfx('select'); });
$('card-go').addEventListener('click', () => { if (sampled) return leaveSample(); const c = CARDS[shown]; audio.sfx('select'); if (c && c.home) home(); else api.start(); });
$('b-map').addEventListener('click', e => { const b = pressed(e); b.blur(); openSheet('map', e.detail ? null : b); });
function musicButton() { if (!soundAsked && !audio.live() && !audio.muted()) { soundAsked = true; audio.start(); audio.sfx('select'); syncTop(); return; } soundAsked = true; musicMenu(music.hidden); }
$('b-track').addEventListener('click', musicButton);
$('b-dusk').addEventListener('click', e => { pressed(e).blur(); toggleDusk(); });
$('b-help').addEventListener('click', e => { const b = pressed(e); b.blur(); openSheet('keys', e.detail ? null : b); });
$('b-page').addEventListener('click', () => navigate('page'));
// The debug menu is public (T9): its button sits next to Keys (not on a phone, where the trail map's foot opens it).
$('b-debug').addEventListener('click', e => { pressed(e).blur(); openDebug(debug.hidden); });
$('close').addEventListener('click', closeSheet);
sheet.addEventListener('pointerdown', e => { if (e.target === sheet) closeSheet(); });

// The arrows and W, A, S and D in the register and on the conditions board (round 10, C5). As they take him from one
// milestone to the next on a route, they take the focus from one thing to press to the next here, in the order Tab has
// them. On the board, and on a page of the book with more written on it than it holds, Up and Down are the browser's,
// which scrolls; so are the keys of an open menu or panel, and Space, which presses or scrolls what has the focus.
// None of them reaches the route while the register is up: the way in is a route too, and Left shut the box on it.
const STEPS = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, KeyS: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1, KeyW: -1 };
function boxKey(e) {
  const board = !sheet.hidden && !!sheet.querySelector('.board'), d = STEPS[e.code];
  if (!plain.hidden || !(board || sheet.hidden && document.documentElement.classList.contains('in-book')) || e.metaKey || e.ctrlKey || e.altKey || !d && e.code !== 'Space') return false;
  const on = /** @type {HTMLElement} */ (document.activeElement);
  if (!d || on.closest('#debug, #music') || /Up|Down/.test(e.code) && (board || on.matches('.long'))) return true;
  const all = board ? [...allIn(sheet, 'button')] : [...allIn(book, 'button, .long'), $('book-x')], i = all.indexOf(on);
  all[i < 0 ? (d > 0 ? 0 : all.length - 1) : (i + d + all.length) % all.length].focus();
  e.preventDefault(); return true;
}

addEventListener('keydown', e => {
  if (worldDown) return;
  const on = /** @type {Element} */ (e.target);
  if (on.closest && on.closest('input, textarea')) return;
  audio.start();
  if (photoKey(e)) return;
  if (e.code === 'Backquote' && !e.metaKey && !e.ctrlKey && !e.altKey) { openDebug(debug.hidden); e.preventDefault(); return; }
  if (e.code === 'Escape' && !book.hidden && sheet.hidden && plain.hidden) { closeBook(); e.preventDefault(); return; }
  if (e.code === 'Escape') { if (!plain.hidden) leavePlain(); else if (!sheet.hidden) closeSheet(); else if (!debug.hidden) openDebug(false); else openSheet('map'); e.preventDefault(); return; }
  if (boxKey(e)) return;
  if (!sheet.hidden || !plain.hidden) return;
  // A key held with Command, Control or Alt belongs to the browser.
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyM') { openSheet('map'); return; }
  if (e.code === 'KeyT') { toggleDusk(); return; }
  // One key for every menu (round 6, #33): the music, the trail conditions, the register, the page, the keys.
  if (e.code === 'KeyN') { musicButton(); return; }
  if (e.code === 'KeyC') { openKiosk(true); return; }
  if (e.code === 'KeyR') { openKiosk(false); return; }
  if (e.code === 'KeyP') { openPlain(); return; }
  if (e.code === 'KeyK') { openSheet('keys'); return; }
  if (api && api.grab(e.code, true)) { e.preventDefault(); return; }
  if (on.closest && on.closest('button, a') && (e.code === 'Space' || e.code === 'Enter')) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && chosen) pressDown(); return; }
  if (api.key(e.code, e.repeat)) e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === photoHeld) photoHeld = ''; if (api) api.grab(e.code, false); if (e.code === 'Space') pressUp(); });

let dragging = false;
// more: part of the drag the press began. A drag carried back over a sign of the forest stops there until the next press (record 0014).
const scrubTo = (e, more) => { const r = line.getBoundingClientRect(); api.scrub((e.clientX - r.left) / r.width, more); };
line.addEventListener('pointerdown', e => { dragging = true; line.setPointerCapture(e.pointerId); scrubTo(e, false); });
line.addEventListener('pointermove', e => { if (dragging) scrubTo(e, true); });
line.addEventListener('pointerup', () => { dragging = false; });
line.addEventListener('pointercancel', () => { dragging = false; });
// A swipe along the bar scrubs from anywhere on it (round 10, C3): the line puts him under the finger, and a finger
// that comes down beside it, on Start or Trailhead, carries him along from where he is, as far as it moves. It is a
// swipe once it has gone further than a tap may wander, so neither button is pressed by it, and Start lets go of him.
let /** @type {{ x: number, y: number, p: number, on: boolean } | null} */ swipe = null;
const bar = $('bar'), swipeEnd = () => { swipe = null; };
bar.addEventListener('pointerdown', e => { if (e.isPrimary && e.pointerType !== 'mouse' && !line.contains(/** @type {Node} */ (e.target))) swipe = { x: e.clientX, y: e.clientY, p: api.progress(), on: false }; });
bar.addEventListener('pointermove', e => {
  if (!swipe || !e.isPrimary) return;
  const d = e.clientX - swipe.x;
  if (!swipe.on && Math.abs(d) < Math.max(16, Math.abs(e.clientY - swipe.y))) return;
  const more = swipe.on;
  if (!swipe.on) { swipe.on = true; pressLost(); }
  api.scrub(swipe.p + d / line.clientWidth, more);
});
bar.addEventListener('pointerup', swipeEnd); bar.addEventListener('pointercancel', swipeEnd);
// A second finger anywhere makes it a pinch or a drag.
addEventListener('pointerdown', e => { if (!e.isPrimary) swipeEnd(); }, true);
$('thumb').addEventListener('keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { api.scrub(api.progress() + (e.code === 'ArrowRight' ? 0.02 : -0.02)); e.preventDefault(); e.stopPropagation(); } });

// The look round rests on a destination (round 8, L22): its plank on the junction sign takes the hover look
// for as long as it does. Only the look changes; the keyboard's focus stays where it is.
let litPlank = null;
function lightPlank(route) { if (route === litPlank) return; litPlank = route; for (const b of allIn($('signs'), '[data-route]')) b.classList.toggle('on', b.dataset.route === route); }
const names = $('names'); let nameKey = '', nameBox = null;
// A summit's name at camp, on the wall or in the card's menu, answers a held press as the summit does (round 10, D5):
// it traces the climb, and letting go is then no click. Space held on it is the keyboard's way; pressed, it is a
// click, as before, since a button's click comes when Space is let go.
{ let hold = 0, traced = false;
  const spireOf = e => { const b = e.target.closest('[data-spire]'); return b && b.getAttribute('data-spire'); };
  const down = e => { if (e.repeat) return; clearTimeout(hold); traced = false; const id = spireOf(e); if (id && !e.button && (e.type !== 'keydown' || e.code === 'Space')) hold = setTimeout(() => { traced = api.trace(id); }, HOLD); };
  for (const box of [names, $('card-menu')]) {
    box.addEventListener('pointerdown', down); box.addEventListener('keydown', down);
    // Taken before the button hears it. After a pointer the focus goes nowhere, as after any click.
    box.addEventListener('click', e => { if (!traced) return; traced = false; e.stopPropagation(); const on = /** @type {HTMLElement} */ (document.activeElement); if (e.detail && on) on.blur(); }, true);
    box.addEventListener('contextmenu', e => { if (traced) e.preventDefault(); });
  }
  for (const ev of ['pointerup', 'pointercancel', 'keyup', 'blur']) addEventListener(ev, () => { clearTimeout(hold); if (traced) api.trace(null); });
}
addEventListener('resize', () => { nameBox = null; });
(function tick() {
  requestAnimationFrame(tick);
  if (worldDown) return;
  const p = api.progress(), running = api.running();
  drawProfile(p);
  $('thumb').setAttribute('aria-valuenow', String(Math.round(p * 100)));
  allIn(document, '.mark').forEach(d => d.classList.toggle('passed', +d.dataset.at <= p + 0.001));
  nextMark(p); syncTrail();
  $('run').textContent = UI.run[running ? 1 : 0];
  syncArms();
  skyIcon();
  const atFork = !(running || p > 0.002 || shown != null || api.route() !== 'lake');
  if (!atFork) chosen = true;
  if (timeSlider && !debug.hidden && document.activeElement !== timeSlider) timeSlider.value = Math.round(api.clock().t);
  // The lakeside sounds of rain while it drizzles there (round 8, H15).
  audio.weather('rain', api.scene() === 'lakeside' ? api.rainNow() : 0);
  // The map sounds of the shower in the west while it is in view (round 10, G4).
  audio.weather('shower', api.scene() === 'world' ? api.showerNow() : 0);
  // At camp and on the climbs the wind rises before the squall's first flakes (round 10, G5).
  audio.weather('squall', api.windNow());
  // The forest's fall roars as he nears it (round 10, I9).
  audio.weather('fall', api.roarNow());
  if (skyLine && !debug.hidden) { const s = UI.debug.skyLine(api.skyNow()); if (skyLine.textContent !== s) skyLine.textContent = s; }
  if (!debug.hidden) syncEvents();
  if (!atFork || forkShut) hide(fork); else fork.hidden = false;
  fadeCard(); fadeMusic();
  lightPlank(fork.hidden ? null : api.resting());
  if (!book.hidden) api.lightBook(!!book.querySelector('.open:focus-visible'));
  { const text = shown && cardShut ? LABELS[shown] || (PROJECTS[shown] ? PROJECTS[shown].name : CARDS[shown].title) : atFork && forkShut ? DEST_NAMES.trailhead : '';
    if (!text || !sheet.hidden || !plain.hidden) hide(tab); else tab.hidden = false; if (text && text !== tabText) { tabText = text; tab.querySelector('span').textContent = text; } }
  lidThumb();
  // The six summits carry their names at base camp, and the four places carry theirs on the map. The tags
  // are made once and then only moved, so a press that starts on one still lands on it while the view pans.
  // On the walk to camp a tower tapped from afar carries its name for a moment (round 8, L21): the same tag,
  // but not a button, since the climb starts from camp.
  const labels = sheet.hidden && plain.hidden ? api.labels() : [], done = api.done(), key = labels.map(l => l.id + (done[l.id.startsWith('go:') ? l.id.slice(3) : 'spire:' + l.id] ? '+' : '')).join('|');
  if (key !== nameKey) { nameKey = key; nameBox = null; names.replaceChildren(...labels.map(l => { const go = l.id.startsWith('go:'); if (l.sub) return el('div', { class: 'name' }, el('span', { text: l.name }), el('small', { text: l.sub })); if (l.tag) return el('div', { class: 'name' + (done['spire:' + l.id] ? ' done' : '') + (l.flat ? ' away' : ''), text: l.name }); return el('button', { class: 'name' + (done[go ? l.id.slice(3) : 'spire:' + l.id] ? ' done' : ''), text: l.name, ...(go ? {} : { 'data-spire': l.id }), onclick: e => { e.currentTarget.blur(); if (go) send(l.id.slice(3)); else climb(l.id); } }); })); }
  if (!nameBox) { nameBox = { t: $('top').getBoundingClientRect().bottom + 4, b: $('bar').getBoundingClientRect().top - 6, w: innerWidth, px: parseFloat(getComputedStyle(names).getPropertyValue('--px')) || 1, sizes: [...kidsOf(names)].map(b => [b.offsetWidth, b.offsetHeight]) }; }
  // A place that is out of view keeps its name at the nearest edge, so he can be sent there from anywhere on the map.
  const put = [], feat = [];
  labels.forEach((l, i) => {
    const b = kidsOf(names)[i], [w, h] = nameBox.sizes[i]; let x = l.x, y = l.y;
    if (l.id.startsWith('go:')) {
      x = Math.min(nameBox.w - 8 - w / 2, Math.max(8 + w / 2, x)); y = Math.min(nameBox.b, Math.max(nameBox.t + h, y));
      for (let n = 0; n < 4 && put.some(q => Math.abs(q[1] - y) < h + 3 && Math.abs(q[0] - x) < (q[2] + w) / 2 + 4); n++) y += (y > (nameBox.t + nameBox.b) / 2 ? -1 : 1) * (h + 4);
      put.push([x, y, w]); b.classList.toggle('away', Math.abs(x - l.x) > 1 || Math.abs(y - l.y) > 1);
    } else if (l.lean != null) {
      // A mountain's feature (round 10, D6), one of several close together, named from the west. Its plaque hangs to the
      // side the scene asks for (lean: -1 west, 1 east, 0 neither) as far as its pointer allows, and moves east just far
      // enough to clear the one before it. It stands over the feature where there is room under the buttons along the
      // top, and otherwise hangs below it (deep: how far below), its pointer turned up. Wherever it goes it is whole on
      // the screen, its pointer is on the feature, and it covers no other feature that is named.
      const m = w / 2 - 8, lo = 8 + w / 2, hi = nameBox.w - 8 - w / 2, side = Math.min(hi, Math.max(lo, x + l.lean * m));
      const at = up => { const top = up ? y - h : y + (l.deep || 0) + nameBox.px * 2; let cx = side;
        for (const q of feat) if (top < q[3] + 3 && q[2] < top + h + 3 && cx - w / 2 < q[1] + 4) cx = q[1] + 4 + w / 2;
        return cx <= Math.min(hi, x + m) && top >= nameBox.t && top + h <= nameBox.b && !labels.some(o => o !== l && o.lean != null && Math.abs(o.x - cx) < w / 2 + 2 && o.y > top - 2 && o.y < top + h + 2) ? [cx, top] : null; };
      const over = at(true), p = over || at(false) || [side, Math.max(nameBox.t, y - h)];
      feat.push([p[0] - w / 2, p[0] + w / 2, p[1], p[1] + h]); b.classList.toggle('under', p[1] > y); b.style.setProperty('--off', Math.max(-m, Math.min(m, x - p[0])) + 'px'); x = p[0]; y = p[1] + h;
    } else if (l.sub) {
      // A sign's plaque near the edge stays whole on the screen, without its pointer (round 9, H1).
      x = Math.min(nameBox.w - 8 - w / 2, Math.max(8 + w / 2, x)); b.classList.toggle('away', Math.abs(x - l.x) > 1);
    }
    b.style.left = x + 'px'; b.style.top = y + 'px';
    // A place's tag rises and brightens as the place lifts (E5j).
    b.style.setProperty('--lift', ((l.lift || 0) * 5).toFixed(2));
  });
})();
playEarly();
