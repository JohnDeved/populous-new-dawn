/**
 * What version 1.5 of the community has keys and a click for, and the original does not: let go of one or of five
 * selected people, and take a building down without its panel. All are orders of the original.
 */
import type { Game } from '../../bridge/game.ts'
import { DRAGS_BOX, GLOBE, LOST, WON } from '../../bridge/situation.ts'
import type { Action, Bound } from '../parts.ts'
import { carryOut } from './at-once.ts'

/** Orders: choose somebody or let him go, and take a building down or stop that. */
const [CHOOSE, TAKE_DOWN] = [0x2a, 0x40]
/** So many at once, as in 1.5. */
const SEVERAL = 5
/** In the original gameplay an order has come through after this many turns. */
const ANSWERS = 3
/** Ticks without a turn after which nothing waits any more: 300 ms. */
const WAITS = 12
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

interface Way {
  id: number
  /** He rides in it, and its crew goes together. */
  vehicle: number
}

export function createPeopleKeys(game: Game) {
  const { engine, globals } = game
  /** Those who still have to be let go. */
  let waiting: Way[] = []
  /** Those whose order is on its way, and the turn in which it was given. */
  let given: (Way & { turn: number })[] = []
  /** Ticks since the last order, or the last turn. */
  let ticks = 0
  let lastTurn = 0

  const isOver = () => (globals.session_flags & (WON | LOST)) !== 0
  const isSelected = ({ id }: Way) => {
    const person = game.object(id, 'person')
    return person !== undefined && (person.selection_flags & SELECTED) !== 0
  }

  /** In the order of the tribe, and the Shaman last: she is never let go by accident. */
  function letGo(count: number) {
    // The order would put the box away
    if (globals.pointer_tool === DRAGS_BOX) return
    const people: Way[] = []
    let shaman: Way | undefined
    const goes = ({ id, vehicle }: Way) =>
      [...waiting, ...given, ...people].some(
        one => one.id === id || (vehicle !== 0 && one.vehicle === vehicle)
      )
    for (let at = game.player.people; at;) {
      const { id, vehicle, model, next_in_list } = game.view('person', at)
      at = next_in_list
      const one = { id, vehicle }
      if (!isSelected(one) || goes(one)) continue
      if (model === SHAMAN) shaman = one
      else people.push(one)
    }
    if (shaman && !goes(shaman)) people.push(shaman)
    waiting.push(...people.slice(0, count))
    ticks = 0
    step()
  }

  /** In each tick: in the original gameplay there is room for one order in a turn. */
  function step() {
    if (!waiting.length && !given.length) return
    const { turn } = game.state
    ticks = turn === lastTurn ? ticks + 1 : 0
    lastTurn = turn
    given = given.filter(one => isSelected(one) && turn >= one.turn && turn <= one.turn + ANSWERS)
    while (waiting.length && !game.waitingOrder.command) {
      const one = waiting.shift()!
      // The order would choose him again
      if (!isSelected(one)) continue
      game.order(CHOOSE, 0, one.id)
      given.push({ ...one, turn })
      carryOut(game)
    }
  }

  /** The own building under the pointer, or the one that is being built there. */
  function building() {
    const { pointer_target_flags, target_cell_x: x, target_cell_y: y } = globals
    // Behind the control panel and an info panel the engine finds the land too
    if (globals.pointer_on_panel || globals.info_panel_pointed) return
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
    /**
     * What the player does next waits until all are let go, or an order would still go to them, or find no room. Not
     * while no turn comes, because of a pause.
     */
    get isBusy() {
      const isOnItsWay = given.length > 0 && game.waitingOrder.command === CHOOSE
      return (waiting.length > 0 || isOnItsWay) && ticks < WAITS
    },
    /** With nothing in hand and on nobody, as a click with Alt in 1.5. */
    click: () => globals.pointer_tool === NOTHING && globals.hovered_person === 0 && takeDown(),
    forget() {
      waiting = []
      given = []
    },
  }
}
