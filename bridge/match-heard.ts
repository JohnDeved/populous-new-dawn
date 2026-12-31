/** Turns that a sound may move when they are played again, and still is the same one. */
const NEAR = 12

/**
 * Turns are played more than once, and what they tell is to be heard once. This remembers what was heard in
 * the turns that are not certain yet.
 */
export class Heard {
  /** Each time that something was heard: the turn, and the guesses in which it has come. */
  private readonly all = new Map<string, { turn: number; guesses: number[] }[]>()

  /**
   * Whether this was not heard yet. Then it is now. `guess` is the number of the guess that tells it. Two of them
   * can go on side by side, and what one tells twice is to be heard twice. A certain turn has none, and never
   * comes again.
   */
  isNew(what: string, turn: number, guess?: number): boolean {
    let times = this.all.get(what)
    if (!times) this.all.set(what, (times = []))
    const at = times.findIndex(
      one =>
        Math.abs(one.turn - turn) <= NEAR && (guess === undefined || !one.guesses.includes(guess))
    )
    if (guess === undefined) {
      if (at >= 0) times.splice(at, 1)
    } else if (at >= 0) times[at]!.guesses.push(guess)
    else times.push({ turn, guesses: [guess] })
    return at < 0
  }

  /** This is heard before its turn is played. Then it will not be new. */
  early(what: string, turn: number): boolean {
    this.all.set(what, [...(this.all.get(what) ?? []), { turn, guesses: [] }])
    return true
  }

  /** Forget what is over. */
  clean(certain: number): void {
    for (const [what, times] of this.all) {
      const left = times.filter(({ turn }) => turn > certain - NEAR)
      if (left.length) this.all.set(what, left)
      else this.all.delete(what)
    }
  }
}
