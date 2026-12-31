/**
 * The computer player of the original in a seat of a match. The network maps have no script for it, so we say
 * here what a script would: how it builds and trains, and when it attacks. It thinks inside of the engine, beside
 * the orders. Who plays such a match again needs the same villages, so a match file holds their numbers.
 */
import type { Game } from '../../bridge/game.ts'

export interface Village {
  /** The Shaman looks for Wildmen so far from home, in half cells. */
  reach: number
  /** Buildings at the same time, and places to live that it wants. */
  builds: number
  room: number
  /** Of 100 people so many are these. */
  warriors: number
  preachers: number
  firewarriors: number
  /** People in training at the same time. */
  trains: number
  /** Turn of the first attack, and turns from one to the next. A second has 12. */
  first: number
  every: number
  /** An attack has so many people, or so many of 100 if that is more. */
  least: number
  share: number
  /** Tasks of defence at the same time. */
  defends: number
  /** Lightning and Blast also outside of an attack: 1 or 0. */
  magic: number
}

const village: Village = {
  reach: 30,
  builds: 4,
  room: 70,
  warriors: 25,
  preachers: 12,
  firewarriors: 18,
  trains: 10,
  first: 3600,
  every: 1500,
  least: 14,
  share: 50,
  defends: 3,
  magic: 1,
}
/**
 * From weak to strong for the first hands. Champion 3 has won all of 20 matches against `strong`, and 26 of 30 against
 * `village`. More than this the numbers do not give: more buildings at once, larger or more frequent attacks and an
 * earlier first one make it no stronger. Weak lost all of 8 matches to the first hands.
 */
export const VILLAGES = {
  weak: {
    ...village,
    reach: 20,
    builds: 1,
    room: 40,
    warriors: 10,
    trains: 2,
    defends: 1,
    magic: 0,
  },
  village,
  strong: { ...village, warriors: 45, preachers: 20 },
}

/** Attributes that are the same for all, by their number in docs/original/computer.md. */
const COMMON: Record<number, number> = {
  // One Temple, one Warrior Hut, one Firewarrior Hut
  2: 1,
  3: 1,
  4: 1,
  // An attack: Braves, Warriors, Preachers, Firewarriors, and the Shaman goes with it
  11: 20,
  12: 40,
  13: 20,
  17: 40,
  19: 1,
  // Two attacks at the same time. One goes home with less than 25 of 100, and gathers 12 cells before the goal
  25: 2,
  28: 25,
  39: 12,
  // Cells added to the base, how it finds Spies, Blasts beside the list, turns between two spells
  14: 3,
  24: 200,
  40: 20,
  32: 1,
  43: 12,
}
/** `task_types_allowed`: build, wood, convert, live in huts, bring home, train, Towers, defend, look, Preachers, guard, attack. */
const TASKS = [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 15, 20].reduce((all, type) => all | (1 << type), 0)
/** Words of the script language: a command follows, one ends, land, any building of a tribe, tribe 0. */
const [DO, END, BY_LAND, BUILDING, TRIBE] = [1006, 1004, 1078, 1071, 1118]
/** Commands: attack, a spell for the list, Blast after a shot, Lightning at the Shaman, Lightning at Towers. */
const [ATTACK, SPELL, BLASTS, AT_SHAMAN, AT_TOWERS] = [1059, 1108, 1123, 1125, 1127]
const [BLAST, LIGHTNING] = [2, 3]
/** A script has its words, then two pointers: to its numbers, and to itself. Here the numbers lie among the words. */
const [SCRIPT, NUMBERS, POINTERS] = [0x3108, 0x2000, 0x3100]
/** Bytes of a tribe that belong to its computer player, and those of its attributes. */
const [FROM, TO, ATTRIBUTES] = [0x36, 0x5c9, 48]
const COMPUTER = 1

/**
 * Before `new Match`: the villages move in when the map has been set up, so they are in all copies that the match
 * makes. By seat, a hole is a seat without one.
 */
export function seatVillages(game: Game, villages: readonly (Village | null | undefined)[]): void {
  if (!villages.some(Boolean)) return
  const thinks: (() => void)[] = []
  const once = game.hooks.add('set_interface_state_3_1', {
    before() {
      once()
      for (const [seat, one] of villages.entries()) if (one) thinks[seat] = moveIn(game, seat, one)
    },
  })
  game.hooks.add('run_level_script', {
    before(call) {
      call.skip = true
      thinks[call.tribe.index]?.()
    },
  })
}

/** What it gives back runs in each turn, in the place of a script. It keeps nothing, so a turn can be played again. */
function moveIn(game: Game, seat: number, numbers: Village): () => void {
  const { engine, state } = game
  const { bytes } = engine
  const tribe = game.tribe(seat)
  // Seat 0 has no room for a script. What the engine writes there belongs to something else
  const script = state.scripts + (seat - 1) * SCRIPT
  const kept = seat
    ? []
    : [script, script + POINTERS].map(at => [at, bytes.slice(at, at + 8)] as const)
  const { shaman_start_cell: home } = tribe
  bytes.fill(0, tribe.address + FROM, tribe.address + TO)
  tribe.player_type = COMPUTER
  engine.call('init_computer_tribe', tribe.address)
  tribe.shaman_start_cell = home
  for (const [at, content] of kept) bytes.set(content, at)
  tribe.task_types_allowed = TASKS
  const attributes = state.computer_attributes + ATTRIBUTES * seat
  bytes.fill(0, attributes, attributes + ATTRIBUTES)
  const { reach, preachers, warriors, firewarriors, builds, room, defends, trains } = numbers
  const own = { 0: reach, 6: preachers, 7: warriors, 8: firewarriors, 9: builds, 10: room }
  for (const [at, value] of Object.entries({ ...COMMON, ...own, 15: defends, 33: trains }))
    bytes[attributes + Number(at)] = value

  const at = engine.allocate(SCRIPT)
  /** One command. Numbers go into the list of numbers, words of the language stand for themselves. */
  const run = (command: number, ...given: (number | { word: number })[]) => {
    const { data } = engine
    let count = 0
    const words = given.map(one => {
      if (typeof one !== 'number') return one.word
      data.setInt32(at + NUMBERS + 8 * count, 0, true)
      data.setInt32(at + NUMBERS + 8 * count + 4, one, true)
      return count++
    })
    for (const [i, word] of [DO, command, ...words, END, END].entries())
      data.setUint16(at + 2 * i, word, true)
    data.setUint32(at + POINTERS, at + NUMBERS, true)
    data.setUint32(at + POINTERS + 4, at, true)
    engine.call('run_script_command', tribe.address, at)
  }
  if (numbers.magic) {
    // Place in the list, spell, mana to keep, never read, least enemies, only on the own ground
    run(SPELL, 0, LIGHTNING, 20000, 64, 3, 0)
    run(SPELL, 1, BLAST, 10000, 64, 1, 1)
    run(SPELL, 2, BLAST, 20000, 64, 2, 0)
    for (const command of [BLASTS, AT_SHAMAN, AT_TOWERS]) run(command)
  }
  return () => {
    const { first, every, least, share } = numbers
    const { turn } = state
    if (turn < first || (turn - first) % every !== seat) return
    const others = [0, 1, 2, 3].filter(
      other =>
        other !== seat &&
        other < state.tribe_count &&
        !(bytes[state.alliances + seat]! & (1 << other)) &&
        !engine.call('is_tribe_out', other) &&
        game.tribe(other).people_count > 0
    )
    const goal = others[Math.floor(turn / every) % others.length]
    if (goal === undefined) return
    const people = Math.max(least, Math.floor((share * tribe.people_count) / 100))
    // Any building, until 999 damage is done, three spells. No Brave stays behind as a driver, no markers
    const spells = [LIGHTNING, BLAST, BLAST]
    const what = [{ word: TRIBE + goal }, people, { word: BUILDING }, 999, 999, ...spells]
    run(ATTACK, ...what, { word: BY_LAND }, 0, -1, -1, -1)
  }
}
