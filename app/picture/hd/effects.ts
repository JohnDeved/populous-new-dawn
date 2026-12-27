/** Which pictures of effects shine by themselves, how strong, and the light that they throw. */
import { LAMP, type Lamp } from './lamps.ts'

interface Shine {
  strength: number
  lamp?: Lamp
}
/** First and last picture. All others are smoke, dust, water: they are lit like the land. */
const SHINING: [first: number, last: number, strength: number, lamp?: Lamp][] = [
  // Sparks, white and gold
  [314, 317, 1.5],
  [322, 325, 2],
  // Fire: large, small, two explosions, the smoke over lava
  [1112, 1117, 2.1, LAMP.flame],
  [1120, 1131, 3.4, LAMP.spark],
  [1180, 1199, 3, LAMP.blast],
  [1280, 1287, 1.6, LAMP.flame],
  // Stars, sparkles and the flash of a spell
  [1276, 1279, 2.4, LAMP.magic],
  [1288, 1294, 2, LAMP.magic],
  [1361, 1368, 2.2, LAMP.bolt],
  // The ring of a spell, lights around people
  [1466, 1477, 1.8],
  [1478, 1500, 2],
  [1553, 1560, 1.6],
]

const known = new Map<number, Shine>()
for (const [first, last, strength, lamp] of SHINING) {
  const shine = lamp ? { strength, lamp } : { strength }
  for (let picture = first; picture <= last; picture++) known.set(picture, shine)
}

/** Nothing for a picture that does not shine. */
export const shineOf = (picture: number): Shine | undefined => known.get(picture)
