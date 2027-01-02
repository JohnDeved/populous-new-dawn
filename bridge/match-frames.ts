import { Copy } from './copy.ts'
import type { Game, Image } from './game.ts'

/** Turns from one to the next at first, and so many are kept. A copy is a megabyte. */
const [EVERY, MOST] = [60, 120]

export interface Frame {
  turn: number
  image: Image
  out: readonly boolean[]
}

/**
 * A match as it was after some of its turns. Who watches one from a file goes back to the last of them before a turn, and
 * the few turns from there take no time that one notices. In a long match they are farther apart.
 */
export class Frames {
  private every = EVERY
  private readonly all: Frame[] = []
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
  }

  /** The certain game is in memory, after this turn. */
  keep(turn: number, out: readonly boolean[]): void {
    const { all, every, game } = this
    // After a way back they are there already
    if (turn % every || turn <= (all.at(-1)?.turn ?? -1)) return
    const copy = new Copy(game)
    copy.take()
    all.push({ turn, image: copy.image, out: [...out] })
    if (all.length < MOST) return
    this.every *= 2
    const left = all.filter(one => one.turn % this.every === 0)
    all.splice(0, all.length, ...left)
  }

  /** The last one that is not after this turn. */
  before(turn: number): Frame | undefined {
    return this.all.findLast(one => one.turn <= turn)
  }
}
