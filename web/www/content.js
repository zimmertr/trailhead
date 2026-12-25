// Everything the page says lives in content/game/*.yaml, which `npm run words` copies into words.js.
// This file only shapes those words for the game: it fills the {braces} in a template with the numbers
// a caller passes, and works out the few lines that are built from other words.
import { W } from './words.js';

const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

export const { LINKS, INTRO, DESTINATIONS, CARDS, WORK, PROJECTS, LABELS, ENDS, REGISTER, FINDS, HELP, CONSOLE, DEST_NAMES, SIGNS, NAMES, TRACK_NAMES, SET_NAMES } = W;
// Base camp lists the summits in the order content/game/sideproject-spires.yaml gives them.
export const SPIRE_ORDER = Object.keys(PROJECTS);

// How long ago a date was, in plain words.
export function ago(iso, now = new Date()) {
  if (!iso) return '';
  const d = Math.max(0, Math.round((now - new Date(iso + 'T12:00:00Z')) / 86400000));
  const A = W.AGO;
  return d === 0 ? A.today : d === 1 ? A.yesterday : fill(d < 60 ? A.days : d < 730 ? A.months : A.years, { n: d < 60 ? d : d < 730 ? Math.round(d / 30) : Math.round(d / 365) });
}

// When a project's numbers were read (round 10, B10). Live ones carry the moment the fetcher read them (read, which
// app.js takes from the API), and that is counted in hours by the visitor's clock, then in whole days. The ones
// written into the game are given by their date, never by a count: the page of text is built with them and served
// for weeks (page.js).
const readWhen = (read, now) => {
  const A = W.AGO; if (!read) return fill(A.on, { date: W.NUMBERS_READ });
  const h = Math.floor(Math.max(0, now - new Date(read)) / 3600000);
  return h < 1 ? A.recent : h < 2 ? A.hour : h < 48 ? fill(A.hours, { n: h }) : fill(A.days, { n: Math.floor(h / 24) });
};

// Every joke place name, for the legend on the trail map, with where the map's view goes for it (round 9, C2): a
// sign on the map to that sign, the lookout to the lookout, and a name inside a side scene to that scene's place.
const PLACES = [...Object.entries(SIGNS).filter(([, n]) => !n.includes(',')).map(([k, n]) => [n, 'sign:' + k]),
  [NAMES.forest.sign, 'scene:forest'], [NAMES.forest.creek, 'scene:forest'], [NAMES.lakeside.sign, 'scene:lakeside'], [NAMES.wall.ledge, 'scene:wall'],
  [NAMES.wall.roof, 'scene:wall'], [NAMES.climb.crevasse, 'scene:climb'], [NAMES.climb.ridge, 'scene:climb'], [NAMES.lookout, 'lookout']].filter(([n], i, a) => a.findIndex(p => p[0] === n) === i);

const U = W.UI, M = U.map, K = U.kiosk;
export const UI = {
  ...U,
  auto: name => fill(U.auto, { name }),
  found: (name, n, of) => fill(U.found, { name, n, of }),
  // A forest sign's arm (round 10, I2): how far its trail goes, or to the lake by it.
  sign: { ...U.sign, far: (km, lake) => fill(lake ? U.sign.to : U.sign.far, { km, place: DEST_NAMES.lake }) },
  card: { ...U.card, summit: top => fill(U.card.summit, { top: top.toLowerCase() }), read: (p, now = new Date()) => fill(U.card.read, { when: readWhen(p.read, now) }) },
  map: {
    ...M,
    title: DEST_NAMES.trailhead,
    lake: [DEST_NAMES.lake, km => fill(M.lake, { km })], stack: [DEST_NAMES.stack, km => fill(M.stack, { km })], spires: [DEST_NAMES.spires, km => fill(M.spires, { km })],
    plank: { lake: km => fill(M.plank.lake, { km }), stack: km => fill(M.plank.stack, { km }), spires: km => fill(M.plank.spires, { km }) },
    takes: s => fill(M.takes, { n: Math.max(1, Math.round(s / 60)) }),
    // The legend in its parts: the words before the names, and each name with its place and what comes after it
    // (a comma, "and", or for the last the words after the names), so the two can be kept on one line.
    legend: (() => { const [before, after] = M.legend.split('{names}'), n = PLACES.length;
      return { before, places: PLACES.map(([name, key], i) => ({ name, key, then: i < n - 2 ? ', ' : i === n - 2 ? ' ' + M.and + ' ' : after })) }; })()
  },
  kiosk: {
    ...K,
    up: s => s < 90 ? fill(s === 1 ? K.up.second : K.up.seconds, { n: s }) : s < 5400 ? fill(K.up.minutes, { n: Math.round(s / 60) }) : s < 172800 ? fill(K.up.hours, { n: Math.round(s / 3600) }) : fill(K.up.days, { n: Math.round(s / 86400) }),
    // The running version and its commit's first seven letters; a local build's two are both dev, said once.
    release: (version, commit) => commit === version ? version : fill(K.release, { version, commit: commit.slice(0, 7) }),
    summits: n => fill(K.summits, { n }),
    // The sky now (round 9, C1), by the names world.js's skyNow() gives.
    weather: keys => fill(K.weather.line, { what: keys.map(k => K.weather[k]).join(K.weather.join) }),
    // The board's two lists (round 8, F2): what has been on the screen this visit, and the rest. Each place
    // gives a line to either list, made of those of its own that belong there: "A, b and c where".
    // Also answers, for each line of the second list, which things it names (round 8, H9: a tap on the line looks for them).
    sightings: saw => { const out = [[], [], []], line = (S, ids) => { const n = ids.map(k => S.who[k]), s = [S.lead, n.length > 1 ? n.slice(0, -1).join(', ') + ' ' + M.and + ' ' + n[n.length - 1] : n[0], S.where].filter(Boolean).join(' '); return s[0].toUpperCase() + s.slice(1); };
      for (const S of K.sightings) { const ids = Object.keys(S.who), a = ids.filter(k => saw.has(k)), b = ids.filter(k => !saw.has(k)); if (a.length) out[0].push(line(S, a)); if (b.length) { out[1].push(line(S, b)); out[2].push(b); } }
      return out; },
    checklist: (n, of) => fill(K.checklist, { n, of }),
    // How much of the board has been observed (round 8, H11): every name under `sightings` is one thing.
    count: saw => { const ids = K.sightings.flatMap(S => Object.keys(S.who)); return fill(K.count, { n: ids.filter(k => saw.has(k)).length, of: ids.length }); }
  },
  // The debug panel's line on the sky (round 8, H13): the things going on, by their names in world.js.
  debug: { ...U.debug, skyLine: keys => fill(U.debug.sky.line, { what: keys.map(k => U.debug.sky[k]).join(U.debug.sky.join) }) },
  register: { ...U.register, todo: { ...U.register.todo, spires: name => fill(U.register.todo.spires, { name }) } },
  plain: {
    ...U.plain,
    facts: (stars, release, language, license) => fill(U.plain.facts, { stars, release, language, license }),
    released: (version, when) => fill(U.plain.released, { version, when })
  }
};
delete UI.map.and;
