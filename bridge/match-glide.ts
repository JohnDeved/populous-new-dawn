import type { Game } from './game.ts'

/** The state, and in it the objects. In one of them: class with model, tribe, and place. */
const [STATE, OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178, 0x432b0, 179, 1840]
const [KIND, TRIBE, PLACE] = [0x2a, 0x2f, 0x3d]
/** Whoever is in a boat glides with it. */
const [PERSON, VEHICLE] = [1, 4]
/** This part of a mistake is left after a turn. A small one is over, and a larger one is no way to go. */
const [LEFT, SMALL, LARGE] = [0.75, 8, 2500]

export type Way = [x: number, y: number, height: number]

/**
 * A match goes back and finds somebody in another place. He does not jump there: he is drawn where he was
 * seen, and glides to his place in the next turns.
 */
export class Glide {
  /** Where people and vehicles are drawn, by their number, seen from their place in the game. */
  readonly off = new Map<number, Way>()
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
  }

  /** One turn later. */
  turn(): void {
    for (const [id, [x, y, height]] of this.off) this.put(id, [x * LEFT, y * LEFT, height * LEFT])
  }

  /** Another state of the match is in memory, and `old` is the one that the player has seen. */
  correct(old: Uint8Array): void {
    const before = new DataView(old.buffer, old.byteOffset)
    const { data } = this.game.engine
    for (let id = 1; id < SHORT_LIVED; id++) {
      const at = OBJECTS + id * OBJECT
      const kind = before.getUint16(at + KIND, true)
      if ((kind & 255) !== PERSON && (kind & 255) !== VEHICLE) continue
      // A number can belong to somebody else now
      if (kind !== data.getUint16(STATE + at + KIND, true)) continue
      if (before.getUint8(at + TRIBE) !== data.getUint8(STATE + at + TRIBE)) continue
      const way = (part: number) => {
        const place = at + PLACE + 2 * part
        const far = before.getInt16(place, true) - data.getInt16(STATE + place, true)
        return ((far << 16) >> 16) + (this.off.get(id)?.[part] ?? 0)
      }
      this.put(id, [way(0), way(1), way(2)])
    }
  }

  private put(id: number, way: Way): void {
    const far = Math.hypot(...way)
    if (far < SMALL || far > LARGE) this.off.delete(id)
    else this.off.set(id, way)
  }
}
