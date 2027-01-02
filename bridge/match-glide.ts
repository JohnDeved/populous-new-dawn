import type { Aside, Game } from './game.ts'

/** The state, and in it the objects. In one of them: class with model, tribe, and place. */
const [STATE, OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178, 0x432b0, 179, 1840]
const [KIND, TRIBE, PLACE] = [0x2a, 0x2f, 0x3d]
/** Whoever is in a boat glides with it. */
const [PERSON, VEHICLE] = [1, 4]
const glides = (kind: number) => kind === PERSON || kind === VEHICLE
/**
 * A mistake goes in about so many turns. On a longer way to the server and back mistakes are larger, and he would sprint.
 * So there it takes one turn more for each so many milliseconds above the second number, up to the last one. Longer does
 * not help, and he is drawn far from his place. Shorter does not either: nobody sees so small a mistake, but a jerk.
 */
const [TURNS, SHORT, MORE, LONGEST] = [6, 180, 45, 10]
/** This part of a mistake is left after a turn. `trip`: the way to the server and back. */
export const leftOf = (trip: number): number =>
  1 - 1 / Math.min(TURNS + Math.max(trip - SHORT, 0) / MORE, LONGEST)
/** A small mistake is over. And nobody glides farther in a turn, 512 is a cell. */
const [SMALL, FASTEST] = [8, 400]
/**
 * A larger mistake is no way to go: something has put him there, such as a Teleport. But in each turn that was only a
 * guess he can have gone so far one way, and in truth the other.
 */
const [LARGE, WALKS] = [2500, 2 * 112]
/** Not so far above or below the ground is on it. */
const ON_GROUND = 8

/**
 * A match goes back and finds somebody in another place. He does not jump there: he is drawn where he was
 * seen, and glides to his place in the next turns. The picture finds that in `game.asides`.
 */
export class Glide {
  private readonly asides = new Map<number, Aside>()
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
    game.asides = this.asides
  }

  /** One turn later. */
  turn(trip: number): void {
    const { data } = this.game.engine
    const usual = leftOf(trip)
    for (const [id, old] of this.asides) {
      // He is gone, and an effect can have his number already
      if (!glides(data.getUint8(STATE + OBJECTS + id * OBJECT + KIND))) {
        this.asides.delete(id)
        continue
      }
      const left = Math.max(usual, 1 - FASTEST / Math.hypot(old.x, old.y, old.height))
      const now = this.put(id, old.x * left, old.y * left, old.height * left)
      if (now) now.way = { x: now.x - old.x, y: now.y - old.y, height: now.height - old.height }
    }
  }

  /**
   * Another state of the match is in memory, and `old` is the one that the player has seen. `guessed`: so many of its
   * turns may have been wrong.
   */
  correct(old: Uint8Array, guessed: number): void {
    const before = new DataView(old.buffer, old.byteOffset)
    const { data } = this.game.engine
    for (let id = 1; id < SHORT_LIVED; id++) {
      const at = OBJECTS + id * OBJECT
      const kind = before.getUint16(at + KIND, true)
      if (!glides(kind & 255)) continue
      const { x, y, height } = this.asides.get(id) ?? NOWHERE
      this.asides.delete(id)
      // A number can belong to somebody else now
      if (kind !== data.getUint16(STATE + at + KIND, true)) continue
      if (before.getUint8(at + TRIBE) !== data.getUint8(STATE + at + TRIBE)) continue
      const far = (part: number) => {
        const place = at + PLACE + 2 * part
        const way = before.getInt16(place, true) - data.getInt16(STATE + place, true)
        return (way << 16) >> 16
      }
      const [wayX, wayY, wayUp] = [far(0), far(1), far(2)] as const
      // Only the new mistake: what is left of an older one was no Teleport then
      if (Math.hypot(wayX, wayY, wayUp) > Math.max(LARGE, WALKS * guessed)) continue
      this.put(id, wayX + x, wayY + y, wayUp + height)
    }
  }

  /** All are where they are. */
  end(): void {
    this.asides.clear()
  }

  private put(id: number, x: number, y: number, height: number): Aside | undefined {
    const far = Math.hypot(x, y, height)
    if (far < SMALL) return void this.asides.delete(id)
    const aside = { x, y, height: this.onGround(id, x, y) ?? height, way: NOWHERE }
    this.asides.set(id, aside)
    return aside
  }

  /** Who stands on the ground does so on his way too, uphill and downhill. */
  private onGround(id: number, x: number, y: number): number | undefined {
    const { data } = this.game.engine
    const at = STATE + OBJECTS + id * OBJECT + PLACE
    const [placeX, placeY] = [data.getUint16(at, true), data.getUint16(at + 2, true)]
    const height = data.getInt16(at + 4, true)
    const ground = (toX: number, toY: number) =>
      this.game.engine.call('calc_point_height', toX & 0xffff, toY & 0xffff)
    if (Math.abs(height - ground(placeX, placeY)) > ON_GROUND) return
    return ground(placeX + x, placeY + y) - height
  }
}

const NOWHERE = { x: 0, y: 0, height: 0 }
