/**
 * What version 1.5 of the community has keys and a click for, and the original does not: let go of one or of five
 * selected people, and take a building down without its panel. All are orders of the original.
 */
import type { Game } from '../../bridge/game.ts'
import { GLOBE, LOST, WON } from '../../bridge/situation.ts'
import type { Action, Bound } from '../parts.ts'
import { carryOut } from './at-once.ts'

/** Orders: choose somebody or let him go, and take a building down or stop that. */
const [CHOOSE, TAKE_DOWN] = [0x2a, 0x40]
/** So many at once, as in 1.5. */
const SEVERAL = 5
/** In the original gameplay an order has come through after this many turns. */
const ANSWERS = 3
const SHAMAN = 7
/** Classes of objects. */
const [BUILDING, PLAN] = [2, 9]
/** Bits: `selection_flags`, `flags2` of what is gone, and `building_flags` of a building that is taken down. */
const [SELECTED, IS_GONE, GOES] = [0x80, 1, 0x8000]
/** `building.model`: a Vault and a Prison have no button for it. */
const KEPT = [0x12, 0x13]
/** `load_level_flags`: nothing may be taken down. */
const KEEP_BUILDINGS = 0x4000000
/** Bit of `pointer_target_flags`: there is something. `pointer_tool`: nothing in hand. */
const [HAS_TARGET, NOTHING] = [1, 0]
/** The sound of a click that does something, and the ticks for which its target is marked. */
const [CLICKS, MARKED] = [0x6a, 5]

export function createPeopleKeys(game: Game) {
  const { engine, globals } = game
  /** Those who still have to be let go. */
  let waiting: number[] = []
  /** The turn in which the order for somebody was given. */
  const given = new Map<number, number>()

  const isOver = () => (globals.session_flags & (WON | LOST)) !== 0
  const isSelected = (id: number) => {
    const person = game.object(id, 'person')
    return person !== undefined && (person.selection_flags & SELECTED) !== 0
  }

  /** In the order of the tribe, and the Shaman last: she is never let go by accident. */
  function letGo(count: number) {
    const people: number[] = []
    let shaman: number | undefined
    for (let at = game.player.people; at;) {
      const person = game.view('person', at)
      at = person.next_in_list
      const { id } = person
      if (!isSelected(id) || given.has(id) || waiting.includes(id)) continue
      if (person.model === SHAMAN) shaman = id
      else people.push(id)
    }
    if (shaman !== undefined) people.push(shaman)
    waiting.push(...people.slice(0, count))
    step()
  }

  /** In each tick: in the original gameplay there is room for one order in a turn. */
  function step() {
    if (!waiting.length && !given.size) return
    const { turn } = game.state
    for (const [id, at] of given)
      if (!isSelected(id) || turn < at || turn > at + ANSWERS) given.delete(id)
    while (waiting.length && !game.waitingOrder.command) {
      const id = waiting.shift()!
      // The crew of a vehicle goes together. The order would choose him again
      if (!isSelected(id)) continue
      game.order(CHOOSE, 0, id)
      given.set(id, turn)
      carryOut(game)
    }
  }

  /** The own building under the pointer, or the one that is being built there. */
  function building() {
    const { pointer_target_flags, target_cell_x: x, target_cell_y: y } = globals
    if (!(pointer_target_flags & HAS_TARGET) || globals.draw_mode === GLOBE || isOver()) return
    if (globals.load_level_flags & KEEP_BUILDINGS) return
    const cell = game.state.cells + ((y >> 1) * 128 + (x >> 1)) * game.sizeOf('cell')
    const there = game.object(game.view('cell', cell).building & 0x3ff)
    const isPlan = there?.class === PLAN
    const found = isPlan
      ? game.object(game.view('building_plan', there.address).building, 'building')
      : there?.class === BUILDING && game.view('building', there.address)
    if (!found || found.class !== BUILDING || found.flags2 & IS_GONE) return
    return found.tribe === globals.player_tribe && !KEPT.includes(found.model) ? found : undefined
  }

  /** True: there is a building, and it has got the order. */
  function takeDown(): boolean {
    const one = building()
    if (!one) return false
    game.order(TAKE_DOWN, Number(!(one.building_flags & GOES)), one.id)
    globals.pointer_mark_object = one.id
    globals.pointer_mark_timer = MARKED
    engine.call('play_sound', 0, CLICKS, 1)
    return true
  }

  const keys: { name: string; run: Action; bound: Bound }[] = [
    {
      name: 'deselect one',
      run: (_, down) => void (down && letGo(1)),
      bound: { label: 'Deselect one', key: 'U' },
    },
    {
      name: 'deselect several',
      run: (_, down) => void (down && letGo(SEVERAL)),
      bound: { label: 'Deselect five', key: 'Shift+U' },
    },
    {
      name: 'take down',
      run: (_, down) => void (down && takeDown()),
      bound: { label: 'Dismantle building', key: 'K' },
    },
  ]
  return {
    keys,
    step,
    /** With nothing in hand, as a click with Alt in 1.5. */
    click: () => globals.pointer_tool === NOTHING && takeDown(),
    forget() {
      waiting = []
      given.clear()
    },
  }
}
