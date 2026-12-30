/** How a match begins: one of the original's network maps, as its lobby starts it. */
import type { Game } from './game.ts'
import { PLAYING } from './situation.ts'

export interface MatchPlan {
  /** 80 and more, see `levels/levl2*.hdr`. */
  map: number
  /** The tribe of this player. */
  seat: number
  /** Seats without a player. Their people die at once. */
  empty?: readonly number[]
  /** The team of each tribe: 1 is alone, two with the same other number are allies. */
  teams?: readonly number[]
  /** Another start of the random numbers, the same for all. */
  seed?: number
}

/** Bit of `session_flags`: a network game. The start of a mission does not clear it. */
export const NETWORK = 8
/** Bit of `game_flags`. */
const SINGLE = 1
const TUTORIAL = 0x4000000
/** The choice of the lobby: spells, buildings, lives of the Shaman, flags such as fog. */
const [SPELLS, BUILDINGS, LIVES, FLAGS] = [0x89bc2a, 0x89bc2e, 0x89bc60, 0x89bc61]
const TEAMS = 0x8956b7

/** What 004a5590 (order 0x1b to all) and `process_tribe_cmd` do at the start of a network game. */
export function startMap(game: Game, plan: MatchPlan): void {
  const { map, seat, empty = [], teams = [1, 1, 1, 1], seed = 0 } = plan
  const { globals, engine, state } = game
  const run = (name: string, ...given: number[]) => engine.call(name, ...given)
  game['load'](`Map ${map}`, () => {
    game.endDemo()
    game['input'].start()
    run('reset_tribe_names')
    state.game_flags |= SINGLE
    globals.load_level_flags &= ~TUTORIAL
    run('set_interface_state_2_3', PLAYING)
    globals.session_flags |= NETWORK
    globals.level_number = map
    globals.player_tribe = seat
    globals.extra_turns = 0
    run('load_network_level_header', map)
    const at = engine.address('level_header')
    // No fog: the engine lets what one player sees change the way of his people
    engine.bytes.copyWithin(SPELLS, at, at + 4)
    engine.bytes.copyWithin(BUILDINGS, at + 4, at + 8)
    engine.bytes[LIVES] = engine.bytes[FLAGS] = 0
    engine.bytes.set(teams, TEAMS)
    const tribes = engine.bytes[at + 0x58]!
    state.tribe_count = tribes
    state.tribes_in_level = tribes
    run('clear_order_queues')
    run('init_level_from_lobby')
    const { landscape_bank, object_bank, flags } = game.view('level_header', at)
    run('start_level', landscape_bank, object_bank, flags)
    state.order_turn = 1
    state.random += seed
    for (let tribe = 0; tribe < tribes; tribe++) {
      run('reset_tribe_camera', game.tribe(tribe).address)
      if (!empty.includes(tribe)) continue
      state.tribes_in_level--
      run('remove_tribe', tribe)
    }
    run('start_view', 0, 0)
    run('release_frame_limit', 0xff)
    run('set_interface_state_3_1')
    game['setUp']()
  })
}
