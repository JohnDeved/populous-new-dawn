/** Turns that a sound may move when they are played again, and still is the same one. */
const NEAR = 12
/** So far from each other, on each axis, two objects can be the same one with another number: 3 cells. */
const BESIDE = 3 * 512

/** What tells something, and where: the number of the object, and its place on the map. */
export interface Teller {
  id: number
  x: number
  y: number
}
interface Time extends Teller {
  turn: number
  /** The guesses in which it has come. */
  guesses: object[]
}
const NOBODY: Teller = { id: 0, x: 0, y: 0 }
const isNear = (a: number, b: number) => Math.abs(((a - b) << 16) >> 16) <= BESIDE
const isBeside = (a: Teller, b: Teller) => isNear(a.x, b.x) && isNear(a.y, b.y)

/**
 * Turns are played more than once, and what they tell is to be heard once. This remembers what was heard in
 * the turns that are not certain yet.
 */
export class Heard {
  /** Each time that something was heard. */
  private readonly all = new Map<string, Time[]>()

  /**
   * Whether this was not heard yet. Then it is now. `guess` is the one that tells it. Two of them can go on side
   * by side, and what one tells twice is to be heard twice. A certain turn has none, and never comes again.
   * What is made in a turn, such as a shot, can have another number in another guess. Then the place tells.
   */
  isNew(what: string, turn: number, guess?: object, teller = NOBODY): boolean {
    let times = this.all.get(what)
    if (!times) this.all.set(what, (times = []))
    let [found, least] = [-1, Infinity]
    for (const [i, one] of times.entries()) {
      const turns = Math.abs(one.turn - turn)
      if (turns > NEAR || (guess && one.guesses.includes(guess))) continue
      const isSame = one.id === teller.id
      if (!isSame && !(one.id && teller.id && isBeside(one, teller))) continue
      // First the turn and then the number. What sounds in every turn would take the time of the next one
      const far = 2 * turns + Number(!isSame)
      if (far < least) [found, least] = [i, far]
    }
    if (!guess) {
      if (found >= 0) times.splice(found, 1)
    } else if (found >= 0) times[found]!.guesses.push(guess)
    else times.push({ ...teller, turn, guesses: [guess] })
    return found < 0
  }

  /** This is heard before its turn is played. Then it will not be new. */
  early(what: string, turn: number, teller = NOBODY): boolean {
    this.all.set(what, [...(this.all.get(what) ?? []), { ...teller, turn, guesses: [] }])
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
