/** Turns that a sound may move when they are played again, and still is the same one. */
const NEAR = 12

/**
 * Turns are played more than once, and what they tell is to be heard once. This remembers what was heard in
 * the turns that are not certain yet.
 */
export class Heard {
  /** Each time that something was heard: the turn, and in which attempt it has come again. */
  private readonly all = new Map<string, { turn: number; attempt: number }[]>()
  private attempt = 0

  /** Turns are played again from here on. */
  again(): void {
    this.attempt++
  }

  /** Whether this was not heard yet. Then it is now. A `certain` turn never comes again. */
  isNew(what: string, turn: number, certain: boolean): boolean {
    const { attempt } = this
    let times = this.all.get(what)
    if (!times) this.all.set(what, (times = []))
    const at = times.findIndex(
      one => Math.abs(one.turn - turn) <= NEAR && (certain || one.attempt !== attempt)
    )
    if (at >= 0 && certain) times.splice(at, 1)
    else if (at >= 0) times[at]!.attempt = attempt
    else if (!certain) times.push({ turn, attempt })
    return at < 0
  }

  /** This is heard before its turn is played. Then it will not be new. */
  early(what: string, turn: number): boolean {
    this.all.set(what, [...(this.all.get(what) ?? []), { turn, attempt: -1 }])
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
