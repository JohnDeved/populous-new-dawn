import type { Game } from './game.ts'

/** The state of the match, and in it the objects. In one of them: class, tribe, `flags3`, `selection_flags`. */
const [STATE, OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178, 0x432b0, 179, 1840]
const [KIND, TRIBE, FLAGS, CHOSEN] = [0x2a, 0x2f, 0x14, 0x7a]
const PERSON = 1
/** Bits of `flags3` that go with a choice: marked, and leaves the vehicle after the next order. */
const MARKS = 0x10000080
/** Orders that only choose people, or keep them as a group, see docs/original/orders.md. */
const CHOOSES = new Set([
  0x1e, 0x2a, 0x46, 0x47, 0x48, 0x53, 0x54, 0x55, 0x61, 0x66, 0x67, 0x6d, 0x71, 0x72, 0x77, 0x79,
  0x7b, 0x7d, 0x7f, 0x80, 0x81,
])
/** Orders that send people. From, to: those with more to follow, and those that end the row. The eighth ends it. */
const [MORE, MORE_LAST, SEND, SEND_EIGHTH] = [0x37, 0x3d, 0x57, 0x5e]
/** The order that only ends the choice, and its place. */
const [END, COMMAND] = [0x1e, 12]
/** Byte and bit of an order that sends people and lets them stay chosen. The eighth of a row never does. */
const [STAY_AT, STAY] = [10, 2]

/**
 * What an order does to the choice, as an order of its own. `stays`: the choice stays, and the row of orders that
 * the player has planned ends. `goes on`: not even that. Undefined: it has nothing to do with whom he has chosen.
 */
export function choiceOf(packet: Uint8Array): Uint8Array | 'stays' | 'goes on' | undefined {
  const command = packet[COMMAND]!
  if (CHOOSES.has(command)) return packet
  if (command >= MORE && command <= MORE_LAST) return 'goes on'
  if (command < SEND || command > SEND_EIGHTH) return
  if (packet[STAY_AT]! & STAY && command !== SEND_EIGHTH) return 'stays'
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
  /** What the player sees does not count yet. */
  isEarly = false
  private readonly seen = new Uint32Array(SHORT_LIVED)
  private readonly counts = new Uint32Array(SHORT_LIVED)

  constructor(game: Game, seat: number) {
    this.game = game
    this.seat = seat
  }

  /** `chooses` does what will count later. */
  early(chooses: () => void): void {
    if (!this.isEarly) this.take(this.counts)
    chooses()
    this.take(this.seen)
    this.isEarly = true
  }
  /** Before anything happens in a turn. */
  before(): void {
    if (this.isEarly) this.put(this.counts)
  }
  /** The orders for this turn are carried out, and own ones wait for a later one or not. True: now all counts. */
  after(waits: boolean): boolean {
    if (!this.isEarly) return false
    this.isEarly = waits
    if (!waits) return true
    this.take(this.counts)
    this.put(this.seen)
    return false
  }
  /**
   * Another state of the match is in memory, and `old` is the one that the player has seen. An order that he saw at
   * once can wait now, because the server has given it a later turn.
   */
  replaced(old: Uint8Array, waits: boolean): void {
    if (!this.isEarly && !waits) return
    this.take(this.counts)
    this.take(this.seen, new DataView(old.buffer, old.byteOffset), 0)
    this.isEarly = true
  }

  private each(data: DataView, state: number, does: (at: number, id: number) => void): void {
    for (let id = 1; id < SHORT_LIVED; id++) {
      const at = state + OBJECTS + id * OBJECT
      if (data.getUint8(at + KIND) === PERSON && data.getUint8(at + TRIBE) === this.seat)
        does(at, id)
    }
  }
  private take(all: Uint32Array, data = this.game.engine.data, state: number = STATE): void {
    all.fill(0)
    this.each(data, state, (at, id) => {
      all[id] = (data.getUint32(at + FLAGS, true) & MARKS) | (data.getUint8(at + CHOSEN) << 8)
    })
  }
  private put(all: Uint32Array): void {
    const { data } = this.game.engine
    this.each(data, STATE, (at, id) => {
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
