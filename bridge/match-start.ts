/** How a match begins: one of the original's network maps, as its lobby starts it. */
import type { Game } from './game.ts'
import { CHEATS_ON, NETWORK, PLAYING } from './situation.ts'

export interface MatchPlan {
  /** 80 and more, see `levels/levl2*.hdr`. */
  map: number
  /** The tribe of this player. -1: he has none, and only watches. */
  seat: number
  /** Seats without a player. Their people die at once. */
  empty?: readonly number[]
  /** The team of each tribe: 1 is alone, two with the same other number are allies. */
  teams?: readonly number[]
  /** Another start of the random numbers, the same for all. */
  seed?: number
  /** The name of each player, by seat. Without one a tribe has that of the original. */
  names?: readonly (string | undefined)[]
}

/** Bit of `game_flags`. */
const SINGLE = 1
const TUTORIAL = 0x4000000
/** The choice of the lobby: spells, buildings, lives of the Shaman, flags such as fog. */
const [SPELLS, BUILDINGS, LIVES, FLAGS] = [0x89bc2a, 0x89bc2e, 0x89bc60, 0x89bc61]
const TEAMS = 0x8956b7
/** Bit of `tribe.flags`: its Shaman does not come back. The class and model of one who is on her way. */
const [NO_RETURN, EFFECT, RETURNS] = [0x10000, 10, 12]
/** Bytes from one name to the next where the original keeps those of the players, and in the state. */
const [PLAYER_NAME, TRIBE_NAME] = [32, 34]
/** Letters of a name that it has room for, and those that are in its fonts. */
const [ROOM, KNOWN] = [15, /[ -~¡-ÿ]/]

/** A name as the original can show it: without the sign of a strange letter, or with a question mark for it. */
const shown = (name: string): string =>
  Array.from(
    name.normalize('NFC'),
    letter => [letter, letter.normalize('NFD')[0]!].find(one => KNOWN.test(one)) ?? '?'
  )
    .slice(0, ROOM)
    .join('')

/**
 * Before the engine takes a tribe out that has no player. Otherwise its Shaman comes back after half a minute,
 * and stands there until the end.
 */
export function endReturn(game: Game, seat: number): void {
  game.tribe(seat).flags |= NO_RETURN
  game.each(({ model, tribe, address }) => {
    if (model === RETURNS && tribe === seat) game.engine.call('delete_object', address)
  }, EFFECT)
}

/** What 004a5590 (order 0x1b to all) and `process_tribe_cmd` do at the start of a network game. */
export function startMap(game: Game, plan: MatchPlan): void {
  const { map, seat, empty = [], teams = [1, 1, 1, 1], seed = 0, names = [] } = plan
  const { globals, engine, state } = game
  const run = (name: string, ...given: number[]) => engine.call(name, ...given)
  game['load'](`Map ${map}`, () => {
    game.endDemo()
    game['input'].start()
    game.setRoom(false)
    run('reset_tribe_names')
    for (let tribe = 0; tribe < 4; tribe++) {
      const name = state.tribe_names + tribe * TRIBE_NAME
      const wanted = shown(names[tribe] ?? '') || game.words(name)
      // The tooltips read the first, the status line the second
      engine.writeText(name, wanted)
      engine.writeText(engine.address('player_names') + tribe * PLAYER_NAME, wanted)
    }
    state.game_flags |= SINGLE
    globals.load_level_flags &= ~TUTORIAL
    run('set_interface_state_2_3', PLAYING)
    globals.session_flags = (globals.session_flags & ~CHEATS_ON) | NETWORK
    globals.level_number = map
    globals.player_tribe = seat < 0 ? [0, 1, 2, 3].find(one => !empty.includes(one))! : seat
    globals.extra_turns = 0
    run('load_network_level_header', map)
    const at = engine.address('level_header')
    // No fog: the engine lets what one player sees change the way of his people
    engine.bytes.copyWithin(SPELLS, at, at + 4)
    engine.bytes.copyWithin(BUILDINGS, at + 4, at + 8)
    engine.bytes[LIVES] = engine.bytes[FLAGS] = 0
    engine.bytes.set(teams, TEAMS)
    // The start of a level leaves some of the last one there, also in those that this map does not have
    engine.bytes.set(game.unusedTribes, game.tribe(0).address)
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
      endReturn(game, tribe)
      run('remove_tribe', tribe)
    }
    run('start_view', 0, 0)
    run('release_frame_limit', 0xff)
    run('set_interface_state_3_1')
    game['setUp']()
    // The time that the statistics show. That of a match begins with its turns
    state.level_clock = 0
  })
}
