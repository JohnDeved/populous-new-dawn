import type { Engine } from './engine.ts'

const STATE = 0x89d178
const [TRIBES, CELLS, OBJECTS] = [STATE + 80, STATE + 0x326c, STATE + 0x432b0]
const [TRIBE, CELL, OBJECT] = [3173, 16, 179]
/** Objects from here on only show something, such as smoke. Each player has others. */
export const SHOWS = 1840
const [PERSON, BUILDING, VEHICLE] = [1, 2, 4]

/**
 * A number for what the engine has decided: people, buildings, mana and land. It leaves out what belongs to
 * the picture and to one player, so it is the same for all players of a match in the same turn.
 */
export function sumOf({ data }: Engine): number {
  let sum = data.getUint32(STATE, true) | 0 // the random number
  const mix = (value: number) => {
    sum = Math.imul(sum ^ value, 0x01000193)
    sum ^= sum >>> 15
  }
  for (let id = 1; id < SHOWS; id++) {
    const at = OBJECTS + id * OBJECT
    const kind = data.getUint8(at + 0x2a)
    if (!kind) continue
    mix(id)
    // Class, model, state, substate. How far somebody is with praying follows his picture
    mix(data.getUint32(at + 0x2a, true) & (kind === PERSON ? 0xffffff : -1))
    mix(data.getUint8(at + 0x2f)) // tribe
    mix(data.getUint32(at + 0x3d, true)) // x and y
    mix(data.getUint16(at + 0x41, true)) // height
    if (kind === PERSON || kind === VEHICLE) {
      mix(data.getUint32(at + 0x4f, true)) // goal
      mix(data.getUint32(at + 0x5d, true)) // heading and speed
    }
    if (kind === PERSON) {
      mix(data.getUint32(at + 0x6c, true)) // life
      mix(data.getUint8(at + 0xaf)) // task
    } else if (kind === BUILDING) {
      mix(data.getUint8(at + 0x78))
      mix(data.getUint32(at + 0x9e, true))
      mix(data.getUint32(at + 0x98, true))
      for (let i = 0; i < 6; i++) mix(data.getUint16(at + 0x86 + 2 * i, true)) // people in it
    } else if (kind === VEHICLE) {
      mix(data.getUint16(at + 0x98, true))
      mix(data.getUint8(at + 0x9e))
    }
  }
  for (let tribe = 0; tribe < 4; tribe++) {
    const at = TRIBES + tribe * TRIBE
    mix(data.getInt32(at + 0x94d, true)) // mana
    mix(data.getUint32(at + 0x91d, true)) // people
    mix(data.getUint32(at + 0x925, true)) // buildings
    mix(data.getUint8(at + 0xc20)) // still in the match
    mix(data.getUint8(at + 0xc5b)) // lives of the Shaman
    for (let i = 0; i < 32; i++) mix(data.getInt32(at + 0x969 + 4 * i, true)) // spells that charge
  }
  for (let cell = 0; cell < 16384; cell++) {
    const at = CELLS + cell * CELL
    mix(data.getInt16(at + 4, true) | (data.getUint8(at + 15) << 16)) // height and whose land
  }
  return sum >>> 0
}
