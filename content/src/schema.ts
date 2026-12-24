import { z } from 'zod'

const text = z.string().trim().min(1)
const texts = z.array(text).min(1)
const day = z.iso.date()
// Any shape of words: the interface's many small strings, nested as the game
// reads them. Text in {braces} is filled in by web/www/content.js.
type Words = string | number | boolean | null | Words[] | { [key: string]: Words }
const words: z.ZodType<Words> = z.lazy(() => z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(words), z.record(z.string(), words)]))
const table = z.record(z.string(), text)

// Strict throughout, so a misspelt field fails the build instead of vanishing.
const card = z.strictObject({
  route: text,
  // The card's address, after the site's / (record 0013). Empty for the off-route card, which has none.
  slug: z.string().regex(/^([a-z0-9-]+(\/[a-z0-9-]+)?)?$/, 'a place, or a place and a stop, in lowercase words joined by hyphens'),
  kind: text,
  from: text,
  title: text,
  draft: z.boolean().optional(),
  home: z.boolean().optional(),
  body: texts,
  aside: text.optional(),
  links: z.array(text).optional(),
  tools: texts.optional(),
  // The button that sends him on. Null on base camp, whose card is a menu.
  go: text.nullable().optional(),
})

// What a project's own app would show, as a card that takes the summit card's place: a made-up sample, never live data.
const sample = z.strictObject({
  // The button on the summit's card that opens it.
  show: text,
  // What it is drawn as (style.css).
  kind: z.enum(['watch', 'phone']),
  from: text,
  title: text,
  facts: z.array(z.tuple([text, text])).min(1),
  // A score out of 100 for each hour, drawn as bars, and the first and last of the best stretch of them.
  hours: z.array(z.number().min(0).max(100)).optional(),
  best: z.tuple([z.int(), z.int()]).optional(),
  // A table: the headings, and a row for each line, its first cell the row's own heading.
  head: texts,
  rows: z.array(texts).min(1),
  note: text,
})
  .refine((s) => s.rows.every((row) => row.length === s.head.length), 'every row has a cell under each heading')
  .refine((s) => (s.hours ? !!s.best && s.best[0] >= 0 && s.best[0] <= s.best[1] && s.best[1] < s.hours.length : !s.best), 'the best stretch is a run of the hours, and comes with them')

// A project is one summit at Sideproject Spires, and one repo whose numbers
// the fetcher reads and the API serves. The numbers here are what the game
// shows when the API cannot be reached.
const project = z.strictObject({
  name: text,
  top: text,
  clue: text,
  repo: z.string().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, 'owner/name'),
  site: z.url({ protocol: /^https$/ }).optional(),
  stars: z.number().int().min(0),
  release: text.nullable(),
  released: day.nullable(),
  language: text,
  license: text,
  body: texts,
  extra: z.array(z.tuple([text, z.url({ protocol: /^https$/ })])).optional(),
  sample: sample.optional(),
})

// Everything the game says, merged from content/game/*.yaml.
export const gameWords = z.strictObject({
  INTRO: text,
  DESTINATIONS: z.array(z.strictObject({ route: text, sign: text, about: text, dir: z.enum(['left', 'up', 'right']), slug: text })).min(1),
  LINKS: z.record(z.string(), z.tuple([text, z.url({ protocol: /^https$/ })])),
  REGISTER: z.array(z.strictObject({ name: text, date: day, note: text })),
  FINDS: z.record(z.string(), z.tuple([text, text])),
  CARDS: z.record(z.string(), card),
  // The work history, oldest first: a sign each along the larch approach (round 9, H1).
  WORK: z.array(z.strictObject({ name: text, title: text, years: text })).min(1),
  // The day the numbers in PROJECTS were last read from GitHub.
  NUMBERS_READ: day,
  PROJECTS: z.record(z.string(), project),
  LABELS: table,
  ENDS: table,
  DEST_NAMES: table,
  SIGNS: table,
  NAMES: z.record(z.string(), words),
  TRACK_NAMES: texts,
  SET_NAMES: texts,
  UI: z.record(z.string(), words),
  HELP: z.array(z.tuple([text, text])),
  CONSOLE: z.array(z.string()),
  AGO: z.strictObject({ recent: text, hour: text, hours: text, on: text, today: text, yesterday: text, days: text, months: text, years: text }),
})

export type GameWords = z.infer<typeof gameWords>

export type Project = { slug: string; name: string; repo: string; order: number }

// The one data file the API and the fetcher read.
export type Content = { projects: Project[] }
