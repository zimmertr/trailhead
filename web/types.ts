// The shapes pixel.js and app.js agree on, for the type check alone (record 0001). Both name them from JSDoc
// comments, and nothing else reads this file: it stays out of www/ so that no visitor downloads it.

// What mount() tells the page through onEvent.
export type GameEvent =
  | { type: 'broken'; scene: string; fatal: boolean }
  | { type: 'stop'; id: string }
  | { type: 'leave' }
  | { type: 'walk' }
  // The legs of his route have changed: a trail chosen at a sign, given up, or taken for him (record 0014).
  | { type: 'way' }
  | { type: 'end'; route: string; next: string | null }
  // k: how loud, 1 when it is left out. at: where in the view it happened, across and down from the middle, -1 to 1
  // each (round 10, G1); null or left out when it has no place.
  | { type: 'sfx'; name: string; k?: number; at?: [number, number] | null }
  | { type: 'theme'; dark: boolean }
  | { type: 'scene'; name: string }
  | { type: 'found'; id: string }
  // Where the name goes in CSS pixels. tap: a finger asked, so it goes again by itself.
  | { type: 'hover'; label: string | null; x: number; y: number; tap?: boolean }
  | { type: 'act'; id: string }

// What a leg asks of its scene: the map a trail and the part of it, a climb its project, a side scene which way he runs,
// the forest which of its trails (from how far along it, for the one he comes back onto, and back when he runs it from its end).
export interface LegArg { path?: string; from?: number; to?: number; secs?: number; id?: string; dir?: number; trail?: string; back?: boolean }

// How a trail of the forest ends at a sign: the sign's number, the trail on each arm (a key of TRAILS in pixel.js, a
// trail run from its far end with a - after its name), and the arm that names the lake.
export interface Ends { sign: number; left: string; right: string; to: 'left' | 'right' }

// An arm of the sign he stands at: its trail, how far it goes (to the lake, on the arm that names it), and whether it is that arm.
export interface Arm { trail: string; km: number; lake: boolean }

// What answers a tap or a hover, and where its name goes in the view's pixels.
export interface Hit { x: number; y: number; label?: string; act?: string; what?: string; named?: boolean }

// lean and deep: a mountain's feature, which side its plaque hangs to and how far below its top a plaque may hang instead.
// flat: a plaque with no pointer, where the page is given the place to put it and not the thing it names.
export interface Tag { id: string; name: string; x: number; y: number; sub?: string; tag?: boolean; flat?: boolean; lift?: number; lean?: number; deep?: number }

interface Box { x: number; y: number; w: number; h: number }

// Where the page lays its words and buttons over the register, in the scene's pixels. kiosk: the box from a step
// back, with its book, map and notice; without it, the open book's two pages, their rules and the board's notice.
export interface Pages {
  kiosk?: boolean
  book?: Box & { top: number[] }
  map?: Box
  notice?: Box
  left?: Box
  right?: Box
  pitch?: number
  top?: number
  board?: Box | null
}

// What the scene manager asks of a scene. Everything with a question mark is asked only of a scene that has it.
// env is left open: each scene reads its own part of it.
export interface Scene {
  name?: string
  // A stand-in for a scene whose code has not arrived (LATER in pixel.js).
  later?: boolean
  dur(arg: LegArg): number
  stops(arg: LegArg): { id: string; at: number }[]
  elev?(arg: LegArg, q: number): number
  cues?(arg: LegArg): { name: string; at: number }[]
  enter?(scr: object, arg: LegArg, q: number): void
  focus?(): { x: number; y: number; face?: number }
  draw?(scr: object, env: object, arg: LegArg, q: number): void
  warm?(): void
  scale?(scr: object): number
  hold?(env: object): boolean
  skip?(): number
  go?(env: object): void
  key?(code: string, down: boolean, env: object): boolean
  // Two fingers moved apart (1) or together (-1) on a scene that has a closer look of its own (the binoculars).
  closer?(way: number, env: object): void
  pick?(x: number, y: number): Hit | null
  // x, y: the spot of the view that was clicked, where what it sets off is heard from.
  act?(id: string, env: object, x: number, y: number): boolean
  can?(name: string): boolean
  trigger?(name: string, t: number, place?: string): boolean
  labels?(): Tag[]
  animals?(): unknown[]
  // Camp's: draws a climb's line up its tower, or lets go of it (null). A climb's: that line, foot to summit.
  trace?(id: string | null, line?: number[][]): void
  line?(arg: LegArg): number[][]
  // The forest's: whether two of its legs are painted on one strip, so that no window closes between them.
  joins?(a: LegArg, b: LegArg): boolean
  pages?(): Pages | null
  view?(v: string): number
  // The map's alone.
  where?(name: string): number[] | null
  whereIs?(key: string): number[] | null
  lookFor?(x: number, y: number): number[]
  moving?(key: string, t: number): number[] | null
  ringOn?(key: string): void
}

// One stretch of a route: t0 and t1 are where it begins and ends on the route, 0 to 1. A leg of the forest has its
// trail's name. The last leg of a trail that ends at a sign has ends, and took once he has chosen there. chosen: the
// leg joined the route by a choice (record 0014).
export interface Leg { s: string; scene: Scene; arg: LegArg; dur: number; t0: number; t1: number; trail?: string; way?: string; ends?: Ends; took?: string | null; chosen?: boolean }

export type ClockMode = 'auto' | 'day' | 'dusk'

// What mount() answers, and window.__api. pixel.js says what each one does, beside its code.
export interface Api {
  look(x: number, y: number): void
  stops(): { id: string; at: number }[]
  route(): string
  breakScene(): void
  now(): number
  saw(): Set<string>
  speeds: number[]
  speed(): number
  setSpeed(k: number): void
  can(name: string): boolean
  trigger(name: string): boolean
  showEvent(name: string): number
  showPlace(keys: string[]): boolean
  hasPlace(keys: string[]): boolean
  cover(rects: { left: number; top: number; right: number; bottom: number }[], all: boolean): void
  coveredAt(x: number, y: number): boolean
  scene(): string | null
  spawnList(): { kind: string; name: string; homes: string[] }[]
  spawn(kind: string, i: number | 'all'): boolean
  showSpawn(kind: string, i: number): void
  actList(): { i: number; name: string; does: string[] }[]
  showActor(i: number): number
  doAct(i: number, name: string): boolean
  skyNow(): string[]
  rainNow(): number
  showerNow(): number
  windNow(): number
  roarNow(): number
  jumpTo(name: string): Promise<boolean>
  setRoute(r: string): Promise<void>
  go(dest: string): Promise<'start' | 'turn' | 'on' | 'home' | null>
  theme(): 'dark' | 'light'
  setTheme(th: string): void
  clock(): { mode: ClockMode; t: number; speed: number; mix: number; cycle: number; sunset: number; sunrise: number; hour: string }
  setClock(to?: { mode?: ClockMode; t?: number; speed?: number }): void
  start(): void
  walkTo(x: number, y: number): Promise<boolean>
  arrive(kind: 'run' | 'walk'): boolean
  stop(): void
  boost(on: boolean): void
  toggle(): void
  running(): boolean
  touring(): boolean
  resting(): string | null
  me(): number[]
  trailAt(path: string, s: number): number[]
  trailMarks(): { lakeIn: number; lakeOut: number; spiresIn: number }
  onTrail(): { i: number; s: number } | null
  progress(): number
  scrub(f: number, more?: boolean): void | Promise<void>
  sign(): { n: number; left: Arm; right: Arm } | null
  choose(side: string): boolean
  trail(): string | null
  taken(): string[]
  stretch(): { trail: string; from: number; to: number } | null
  network(): { name: string; ran: boolean; line: number[][] }[]
  toTrail(name: string, u?: number): Promise<boolean>
  jump(f: number): void | Promise<void>
  grab(code: string, down: boolean): boolean
  key(code: string, held?: boolean): boolean
  done(): Record<string, boolean>
  walked(): string[]
  forget(): void
  found(): Record<string, number>
  find(id: string): void
  hitAt(act: string): number[] | null
  pickAt(x: number, y: number): string | null
  mark(list: string[]): void
  scale(): number
  pages(): Pages | null
  regView(v: 'page' | 'kiosk'): number
  lightBook(on: boolean): void
  zoom(d: number, at?: number[]): boolean
  size(): number
  view(): number[]
  profile(n?: number): number[]
  mapDots(): Promise<{ id: string; x: number; y: number; big?: boolean }[]>
  mapFrame(): Box
  mapImage(x: number, y: number, w: number, h: number): HTMLCanvasElement
  spires(): string[]
  labels(): Tag[]
  trace(id: string | null): boolean
  goto(id: string): boolean
  info(): { lengths: { lake: number; loop: number; stack: number; spires: number } }
  facts(n: string, k?: number, arg?: LegArg): object | null
  routeTime(r: string): Promise<number>
  dispose(): void
}

// Where the last frame was, for the tools and the browser suite.
export interface Info {
  p: number
  route: string
  running: boolean
  trail: string | null
  face: number
  baked: boolean
  bakeNote: string
  scene: string
  VW: number
  VH: number
  S: number
  small: boolean
  fx: number
  fy: number
  o: { x: number; y: number } | null
  pose: unknown
  lite: boolean
  cost: number
}

declare global {
  // What the two files set on the window, or read there when another module or a tool has set it.
  interface Window {
    __api: Api
    __info: Info
    __ready: boolean
    __atRest: () => Promise<boolean>
    __animals: () => unknown[]
    __sound: () => unknown
    __set: () => unknown
    __volume: () => number[]
    __rain: () => number
    __beds: () => Record<string, number>
    __sky?: object
    __weather?: { rain: number; fog: number; snow: number; banner: number; shade: number; wet: number; crown: number; dust: number; beam: number }
    __cats?: { force(cat: string, trick: string, t: number, o: { dur: number }): void }
  }
  // Firefox's, not in the compiler's own list yet.
  interface Navigator { getAutoplayPolicy?(type: string): string }
}
