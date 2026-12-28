/**
 * What shines: the kinds of lights, which pictures of effects shine by themselves, how strong, and the
 * light that they throw. All looks load this file, so it has nothing of Three.js.
 */

/** The lights of one kind: how far they reach in camera units, and their colour in linear light. */
export interface Lamp {
  reach: number
  colour: readonly [red: number, green: number, blue: number]
  /** So much of its light comes and goes, 0 to 1. */
  flicker: number
  /** They come in swarms. All in a square of this side, in units of the map, are one light. */
  swarms?: number
}

const FIRE = [1, 0.36, 0.07] as const
const scaled = ([red, green, blue]: readonly [number, number, number], by: number) =>
  [red * by, green * by, blue * by] as const

/** The kinds. */
export const LAMP = {
  /** A Firewarrior's shot and other small fire that flies. */
  shot: { reach: 520, colour: scaled(FIRE, 5), flicker: 0.2 },
  /** One of many behind a shot. */
  spark: { reach: 230, colour: scaled(FIRE, 0.5), flicker: 0.5, swarms: 512 },
  /** Fire on the ground, a torch. */
  flame: { reach: 560, colour: scaled(FIRE, 3), flicker: 0.25 },
  /** A building that burns. */
  blaze: { reach: 900, colour: scaled(FIRE, 4), flicker: 0.2 },
  blast: { reach: 1100, colour: scaled(FIRE, 7), flicker: 0.1 },
  /** Lava, for a square of 4 x 4 cells. */
  lava: { reach: 1100, colour: [1.7, 0.36, 0.05], flicker: 0.1 },
  bolt: { reach: 1500, colour: [2.2, 2.7, 5], flicker: 0.4 },
  /** Sparkles and lights of spells. */
  magic: { reach: 380, colour: [1.1, 1, 0.75], flicker: 0.05, swarms: 1024 },
} satisfies Record<string, Lamp>

interface Shine {
  strength: number
  lamp?: Lamp
}
/**
 * First and last picture of whole animations, or what shows them would blink. All others are smoke, dust,
 * water: they are lit like the land.
 */
const SHINING: [first: number, last: number, strength: number, lamp?: Lamp][] = [
  // Sparks, white and gold
  [314, 321, 1.5],
  [322, 329, 2],
  // Fire: large, small, two explosions, the smoke over lava
  [1112, 1117, 1.8, LAMP.flame],
  [1120, 1131, 2, LAMP.spark],
  [1180, 1199, 1.8, LAMP.blast],
  [1280, 1287, 1.6, LAMP.flame],
  // Stars, sparkles and the flash of a spell
  [1276, 1279, 2.4, LAMP.magic],
  [1288, 1303, 2, LAMP.magic],
  [1361, 1368, 2.2, LAMP.bolt],
  // The ring of a spell, lights around people
  [1466, 1477, 1.8],
  [1478, 1500, 2],
  [1553, 1563, 1.6],
]

const known = new Map<number, Shine>()
for (const [first, last, strength, lamp] of SHINING) {
  const shine = lamp ? { strength, lamp } : { strength }
  for (let picture = first; picture <= last; picture++) known.set(picture, shine)
}

/** Nothing for a picture that does not shine. */
export const shineOf = (picture: number): Shine | undefined => known.get(picture)
