import type { Game } from './game.ts'

/** The objects. In one of them: class, tribe, `flags3`, `selection_flags`. */
const [OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178 + 0x432b0, 179, 1840]
const [KIND, TRIBE, FLAGS, CHOSEN] = [0x2a, 0x2f, 0x14, 0x7a]
const PERSON = 1
/** Bits of `flags3` that go with a choice: marked, and leaves the vehicle after the next order. */
const MARKS = 0x10000080
/** Orders that only choose people, or keep them as a group, see docs/original/orders.md. */
const CHOOSES = new Set([
  0x1e, 0x2a, 0x46, 0x47, 0x48, 0x53, 0x54, 0x55, 0x61, 0x66, 0x67, 0x6d, 0x71, 0x72, 0x77, 0x79,
  0x7b, 0x7d, 0x7f, 0x80, 0x81,
])
/** The first and the last order that sends people away and ends the choice, the one that only ends it, and its place. */
const [SEND, SEND_LAST, END, COMMAND] = [0x57, 0x5e, 0x1e, 12]
/** Byte and bit of an order that sends people and lets them stay chosen. */
const [STAY_AT, STAY] = [10, 2]

/**
 * What an order does to the choice, as an order of its own. Undefined: nothing, `stays`: it only ends the row
 * of orders that the player has planned.
 */
export function choiceOf(packet: Uint8Array): Uint8Array | 'stays' | undefined {
  const command = packet[COMMAND]!
  if (CHOOSES.has(command)) return packet
  if (command < SEND || command > SEND_LAST) return
  if (packet[STAY_AT]! & STAY) return 'stays'
  const end = new Uint8Array(packet.length)
  end[COMMAND] = END
  return end
}

/**
 * Who is chosen. An order that has to wait for its turn would leave the next click with the wrong people, so
 * the player sees at once whom he has chosen. The turns until then are played with those of the game.
 */
export class Choice {
  private readonly game: Game
  private readonly seat: number
  /** The turn in which what the player sees counts too, or 0. */
  private until = 0
  private readonly seen = new Uint32Array(SHORT_LIVED)
  private readonly counts = new Uint32Array(SHORT_LIVED)

  constructor(game: Game, seat: number) {
    this.game = game
    this.seat = seat
  }

  get isEarly(): boolean {
    return this.until > 0
  }

  /** `chooses` does what will count in this turn. */
  early(turn: number, chooses: () => void): void {
    if (!this.until) this.take(this.counts)
    chooses()
    this.take(this.seen)
    this.until = turn
  }
  /** Before anything happens in a turn. */
  before(): void {
    if (this.until) this.put(this.counts)
  }
  /** The orders for this turn are carried out. */
  after(turn: number): void {
    if (turn >= this.until) this.until = 0
    if (!this.until) return
    this.take(this.counts)
    this.put(this.seen)
  }
  /** Another state of the match is in memory, with those who are chosen there. */
  replaced(): void {
    if (this.until) this.take(this.counts)
  }

  private each(does: (at: number, id: number) => void): void {
    const { data } = this.game.engine
    for (let id = 1; id < SHORT_LIVED; id++) {
      const at = OBJECTS + id * OBJECT
      if (data.getUint8(at + KIND) === PERSON && data.getUint8(at + TRIBE) === this.seat)
        does(at, id)
    }
  }
  private take(all: Uint32Array): void {
    const { data } = this.game.engine
    all.fill(0)
    this.each((at, id) => {
      all[id] = (data.getUint32(at + FLAGS, true) & MARKS) | (data.getUint8(at + CHOSEN) << 8)
    })
  }
  private put(all: Uint32Array): void {
    const { data } = this.game.engine
    this.each((at, id) => {
      const flags = data.getUint32(at + FLAGS, true) & ~MARKS
      data.setUint32(at + FLAGS, flags | (all[id]! & MARKS), true)
      data.setUint8(at + CHOSEN, (all[id]! >> 8) & 255)
    })
    countChosen(this.game, this.seat)
  }
}

/** The next order can be for those that this one has chosen. */
export function countChosen(game: Game, seat: number): void {
  const tribe = game.tribe(seat)
  tribe.selected_count = game.engine.call('count_selected_people', tribe.address)
}
