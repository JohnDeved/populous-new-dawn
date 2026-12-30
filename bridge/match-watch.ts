/**
 * Somebody who only watches a match. His hands do nothing in the world, and he sees it through the eyes of one of
 * the players. That is `player_tribe`, and the engine keeps some things for it that have to go along.
 */
import type { Game, Mod } from './game.ts'
import type { Screen } from './match-memory.ts'

/** `pointer_tool`: the question mark. It asks the encyclopaedia, and changes nothing. */
const ASKS = 0x11
/** Closes the message box, if it is open. */
const CLOSE_BOX = 0xb0
/** Classes of objects. */
const [PERSON, BUILDING, EFFECT] = [1, 2, 7]
/** Bits of `flags4`, and of `render_flags`: what his own player sees of somebody invisible, and what the others do. */
const [GHOST, INVISIBLE, SEEN_THROUGH, HIDDEN] = [0x800, 0x1000, 0x4000, 0x10]
/** Models of effects: the smoke of a building that is full, and of one that is not. */
const SMOKE = new Set([0x4a, 0x4b])

/** Actions of `process_cmd` that are a click in the world or do its work, with its light and its sound. */
const isWork = (action: number) =>
  (action >= 0x67 && action <= 0x80 && action !== 0x72 && action !== 0x73) ||
  [0xb2, 0xb3, 0xbf, 0xc4].includes(action)

/** Nothing gets into his hand, and a click in the world does nothing. `plays`: it is not his hand, but a turn. */
export function tieHands(mod: Mod, plays: () => boolean): void {
  mod.hook('process_cmd', { before: call => void (call.skip ||= isWork(call.args[0]!)) })
  mod.hook('set_pointer_tool', {
    before: call => void (call.skip ||= plays() || (call.args[0] !== 0 && call.args[0] !== ASKS)),
  })
  // Those whom the player has selected. With some the engine never lets the hand be empty
  mod.hook('count_selected_people', {
    replace: (original, tribe) => (plays() ? original(tribe) : 0),
  })
}

/** From now on he sees what this player sees, and the camera stays where it is. */
export function changeEyes(game: Game, screen: Screen, seat: number): void {
  const { engine, globals, state } = game
  screen.moveTo(seat)
  // Whose camera the engine draws with
  globals.tribe_ptr = game.player.address
  state.portrait_person = 0
  engine.call('process_cmd', CLOSE_BOX, 0, 0)
  engine.call('clear_messages')
  engine.call('clear_tower_alarm')
  showOwn(game)
}

/** The flight at the beginning of a match, once more from its start, to the home of whom he watches now. */
export function openAtHome({ engine, player }: Game): void {
  engine.call('reset_tribe_camera', player.address)
  engine.call('reset_globe')
  engine.call('start_view', 0, 0)
}

/** What only its own player sees: his invisible people and ghosts, and by the smoke how full a building is. */
export function showOwn(game: Game): void {
  const { engine, globals } = game
  game.each(person => {
    const { flags4, render_flags: flags, tribe } = person
    if (!(flags4 & (GHOST | INVISIBLE))) return
    if (tribe === globals.player_tribe) person.render_flags = (flags & ~HIDDEN) | SEEN_THROUGH
    else person.render_flags = (flags & ~SEEN_THROUGH) | (flags4 & INVISIBLE ? HIDDEN : 0)
  }, PERSON)
  game.each(({ address, tribe }) => {
    const building = game.view('building', address)
    const smoke = game.object(building.smoke)
    if (tribe === globals.player_tribe) engine.call('update_occupancy_smoke', address)
    else if (smoke?.class === EFFECT && SMOKE.has(smoke.model)) {
      engine.call('delete_object', smoke.address)
      building.smoke = 0
    }
  }, BUILDING)
}
