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
  /**
   * Who listens to a Preacher takes no orders. Who is stuck finds no way to where he was sent: he stands there stiff,
   * and dies after about half a minute if he gets no other order.
   */
  does: 'stands' | 'stuck' | 'walks' | 'works' | 'fights' | 'listens' | 'casts' | 'flies' | 'dies'
  /**
   * Numbers of groups, of own people. They stand over all who are in the picture when a group is stored, sent or
   * looked at, so of the others he knows what he has seen then.
   */
  groups?: readonly number[]
}
export interface Thing extends Known {
  what: 'house' | 'plan' | 'tree' | 'wood' | 'head' | 'gift' | 'shot' | 'fire' | 'swamp'
  house?: House
  state?: 'rises' | 'whole' | 'broken' | 'burns'
}
/** The minimap: no names, enemies only where the game shows them, and one dot for all who stand on the same pixel. */
export interface Dot extends Place {
  what: 'people' | 'shaman' | 'house' | 'gift' | 'fight'
  tribe: number
}
/** What the panel shows of his own tribe. */
export interface Panel {
  people: number
  room: number
  kinds: Partial<Record<Model, number>>
  /** They show only in the tab of the spells. `look('spells')` opens it, and so do `cast` and `pause`. */
  shots: Partial<Record<Spell, number>>
  shotsAt: number
  shaman?: { life: number }
  /** Braves without work, and those who sit in houses. Only `look('idle')` brings it up to date. */
  idle: { at: number; braves: number; housed: number }
}
/**
 * Everything that he knows now. The eyes keep it. A new picture comes 6 times a second, and he knows of it after his
 * time to react. After a `look` he knows what was there when he began to look.
 */
export interface Seen {
  now: number
  camera: Place
  people: ReadonlyMap<number, Someone>
  things: ReadonlyMap<number, Thing>
  dots: readonly Dot[]
  panel: Panel
  /**
   * When he has last learned that the Shaman of a tribe is dead: his panel shows it if she was killed, and else he has
   * seen or heard her die. She is back 39 s after her death.
   */
  deaths: ReadonlyMap<number, number>
}
/** What a player knows who has looked at the map before the match. */
export interface World {
  readonly me: number
  readonly home: Readonly<Place>
  readonly others: readonly {
    readonly tribe: number
    readonly friend: boolean
    readonly home: Readonly<Place>
  }[]
  /** 128 x 128 corners of cells, 0 is water. */
  readonly heights: Int16Array
  /**
   * Whether his people find the way home from there. They walk around cliffs and water, but not around all of them: who
   * is converted on a wrong strip of a shore gets stuck. It is about the land as it was at first.
   */
  leadsHome(from: Place): boolean
  readonly houses: readonly House[]
  readonly spells: readonly Spell[]
  /** The same numbers again for the same match. */
  readonly chance: () => number
}

/** Something that takes time. Each `yield` waits so many ms. What it gives back: did he see it work? */
export type Deed<What = boolean> = Generator<number, What, void>
export type Who =
  | 'shaman'
  /** All fighters, and also those in Towers. So a guard is in a group, or a Brave. The same is so for `all` of a kind. */
  | 'army'
  | { group: number }
  | { ids: readonly number[] }
  /** `from`: only those without work, or those who sit in houses. */
  | { kind: Model; count: 1 | 2 | 5 | 'all'; from?: 'idle' | 'housed' }
/** They stay there and fight who comes near, or go to and fro between there and the other place. */
export type How = 'guard' | { patrol: Place }
/**
 * His eyes and his hands. The hand finds the quickest way itself. It does one deed after the other, with `yield*`: who
 * steps through a deed in another way gets an error.
 */
export interface Me {
  readonly world: World
  readonly seen: Seen
  /** What he is about, in a few words, for `why`. */
  says: string
  wait(ms: number): Deed<void>
  /**
   * Brings the camera there, or to a group, or opens the tab with the Braves who have no work, or the one with the
   * spells. Whether his people have gone where he has sent them he sees only so: who finds no way stands.
   */
  look(at: Place | 'idle' | 'spells' | { group: number }): Deed
  /**
   * Onto a person or a house if he knows one there, else onto the ground. Those of a kind come from near the goal. An
   * own Tower takes who is sent there. Several goals, 8 at most, are done one after the other: a tree and then a plan, or
   * a school and then the place where the new soldiers gather. Who is in the school before the last order comes leaves
   * it, so send people from farther away. `how` is for the last one.
   */
  send(who: Who, to: Place | Known | readonly (Place | Known)[], how?: How): Deed
  /** One comes out of this Tower or house. */
  leave(house: Known): Deed
  /** Keeps them under a number from 1 to 6, for `{ group }`. */
  store(who: Who, group: number): Deed
  cast(spell: Spell, to: Place | Known): Deed
  /** On the nearest free ground. He tries places and quarter turns with the plan in his hand. The crew comes at once. */
  build(house: House, near: Place, crew?: Who): Deed
  pause(spell: Spell, isPaused: boolean): Deed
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
/** The short way around the map. */
export const short = (way: number) => (way << 16) >> 16
export const apart = (a: Place, b: Place) => Math.hypot(short(a.x - b.x), short(a.y - b.y))
export const nearest = <Any extends Place>(all: Iterable<Any>, to: Place): Any[] =>
  [...all].toSorted((a, b) => apart(a, to) - apart(b, to))
