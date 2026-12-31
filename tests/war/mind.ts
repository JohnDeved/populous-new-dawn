/**
 * What a mind is, and small helpers for it. A mind is one file with `numbers` and `mind`, and imports this file and
 * nothing else (wall.ts looks).
 *
 * Places are units of the map, 0 to 65535, and the map goes around. A cell has 512. Times are ms since the match began.
 */
export interface Place {
  x: number
  y: number
}
export type Model =
  | 'wild'
  | 'brave'
  | 'warrior'
  | 'preacher'
  | 'spy'
  | 'firewarrior'
  | 'shaman'
  | 'angel'
export type House =
  | 'hut'
  | 'tower'
  | 'temple'
  | 'spyHut'
  | 'warriorHut'
  | 'firewarriorHut'
  | 'boatHut'
  | 'airHut'
export type Spell =
  | 'convert'
  | 'blast'
  | 'lightning'
  | 'swarm'
  | 'invisibility'
  | 'shield'
  | 'landBridge'
  | 'tornado'
  | 'ghosts'
  | 'swamp'
  | 'flatten'
  | 'hypnotise'
  | 'erode'
  | 'firestorm'
  | 'earthquake'
  | 'angel'
  | 'volcano'

/** Somebody or something as he has last seen it. `at` is when. What should be in the picture and is not, is gone. */
export interface Known extends Place {
  id: number
  at: number
  /** -1 for Wildmen and nature. A Spy has the colour that he wears. */
  tribe: number
}
export interface Someone extends Known {
  model: Model
  does: 'stands' | 'walks' | 'works' | 'fights' | 'prays' | 'casts' | 'flies' | 'dies'
}
export interface Thing extends Known {
  what: 'house' | 'plan' | 'tree' | 'wood' | 'head' | 'gift' | 'shot' | 'fire' | 'swamp'
  house?: House
  state?: 'rises' | 'whole' | 'broken' | 'burns'
}
/** The minimap: no names, and enemies only where the game shows them. */
export interface Dot extends Place {
  what: 'people' | 'shaman' | 'house' | 'gift' | 'fight'
  tribe: number
}
/** What the panel always shows of his own tribe. */
export interface Panel {
  people: number
  room: number
  kinds: Partial<Record<Model, number>>
  shots: Partial<Record<Spell, number>>
  shaman?: { life: number }
  /** Braves without work. Only `look('idle')` brings it up to date. */
  idle: { at: number; braves: number }
}
/** Everything that he knows now. The eyes keep it, a new picture comes 6 times a second. */
export interface Seen {
  now: number
  camera: Place
  people: ReadonlyMap<number, Someone>
  things: ReadonlyMap<number, Thing>
  dots: readonly Dot[]
  panel: Panel
  /** Spells, horns and fights that he has heard in the last seconds. */
  heard: readonly { at: number; what: string; side: number; loud: number }[]
}
/** What a player knows who has looked at the map before the match. */
export interface World {
  me: number
  home: Place
  others: readonly { tribe: number; friend: boolean; home: Place }[]
  /** 128 x 128 corners of cells, 0 is water. */
  heights: Int16Array
  houses: readonly House[]
  spells: readonly Spell[]
  /** The same numbers again for the same match. */
  chance: () => number
}

/** Something that takes time. Each `yield` waits so many ms. What it gives back: did he see it work? */
export type Deed<What = boolean> = Generator<number, What, void>
export type Who =
  | 'shaman'
  | 'army'
  | { group: number }
  | { ids: readonly number[] }
  | { kind: Model; count: 1 | 2 | 5 | 'all' }
/** His eyes and his hands. The hand finds the quickest way itself. */
export interface Me {
  readonly world: World
  readonly seen: Seen
  /** What he is about, in a few words, for `why`. */
  says: string
  wait(ms: number): Deed<void>
  look(at: Place | 'idle'): Deed
  send(who: Who, to: Place | Known, how?: 'guard' | 'patrol'): Deed
  store(who: Who, group: number): Deed
  cast(spell: Spell, to: Place | Known): Deed
  /** On the nearest free ground. He tries places and quarter turns with the plan in his hand. */
  build(house: House, near: Place): Deed
  pause(spell: Spell, isPaused: boolean): Deed
  /** The duel head has the Shaman, the camera and both hands until one of the two is dead or away. */
  duel(her: Known): Deed
}
export interface Mind {
  /** Asked at each picture. A text cuts what the hand is doing: keys go up, the hand gets empty, `live` starts again. */
  alarm?(): string | undefined
  /** The whole match, a loop. What it must keep after a cut stands outside of it. */
  live(): Deed<void>
}
/** Each number of a mind: what it is, and the least and most that the tuner may try. */
export type Numbers = Record<string, readonly [now: number, least: number, most: number]>
export type Values<Any extends Numbers> = { readonly [Name in keyof Any]: number }
export interface Champion<Any extends Numbers = Numbers> {
  numbers: Any
  mind: (me: Me, numbers: Values<Any>) => Mind
}

export const CELL = 512
const short = (way: number) => (way << 16) >> 16
export const apart = (a: Place, b: Place) => Math.hypot(short(a.x - b.x), short(a.y - b.y))
export const nearest = <Any extends Place>(all: Iterable<Any>, to: Place): Any[] =>
  [...all].sort((a, b) => apart(a, to) - apart(b, to))
