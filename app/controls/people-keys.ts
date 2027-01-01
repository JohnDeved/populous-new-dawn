/**
 * Keys and clicks for people who play against others, which the original does not have. Version 1.5 of the community
 * has let go of one or of five, all of a kind, and a building taken down without its panel. Other games have the next
 * idle one, a double click for all of a kind around him, and two taps of a group key. All orders are the original's.
 */
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { DRAGS_BOX, GLOBE, LOST, WON } from '../../bridge/situation.ts'
import type { Action, Bound } from '../parts.ts'
import { carryOut, isAtOnce } from './at-once.ts'
import { BUILDINGS, PEOPLE as FOR_PEOPLE, TURN } from './groups.ts'

/** Orders: choose somebody or let him go, and take a building down or stop that. */
const [CHOOSE, TAKE_DOWN] = [0x2a, 0x40]
/** Choose only him, choose all of a kind who do this, and count only those within 12 cells or all. */
const [CHOOSE_ONLY, CHOOSE_KIND, ONLY_NEAR] = [0x7b, 0x55, 0x5f]
/** What people do, as the page of the followers counts it. Those in a building or a vehicle are neither. */
const [IDLE, BUSY] = [2, 4]
/** Bit of `tribe.flags`: the player has chosen that only those nearby count. */
const NEAR = 0x80
/** Bit of `flags4`: the page of the followers does not go to him. */
const IS_AWAY = 0x800
/** The first argument of `select_people_of_kind`: all of one kind, all who do this, and all. */
const [OF_KIND, WHO_DO, ALL] = [1, 2, 4]
/** Kinds of people, in the order of 1.5. */
const KINDS = { Braves: 2, Warriors: 3, Preachers: 4, Firewarriors: 6, Spies: 5 }
/** So many at once, as in 1.5. */
const SEVERAL = 5
/** In the original gameplay an order has come through after this many turns. */
const ANSWERS = 3
/** Ticks without a turn after which nothing waits any more: 300 ms. */
const WAITS = 12
const [BRAVE, SHAMAN] = [2, 7]
/** Classes of objects. */
const [PERSON, BUILDING, PLAN] = [1, 2, 9]
/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16
/** Bits: `selection_flags`, `flags2` of what is gone, and `building_flags` of a building that is taken down. */
const [SELECTED, IS_GONE, GOES] = [0x80, 1, 0x8000]
/** `building.model`: a Vault and a Prison have no button for it. */
const KEPT = [0x12, 0x13]
/** `load_level_flags`: nothing may be taken down. */
const KEEP_BUILDINGS = 0x4000000
/** Bit of `pointer_target_flags`: there is something. `pointer_tool`: nothing in hand, and people are chosen. */
const [HAS_TARGET, NOTHING, PEOPLE] = [1, 0, 12]
/** `pointer_tool`: a building. */
const BUILDS = 7
/**
 * Actions of the original that never want the key while the pointer is on an own building with no other in hand, or may
 * wait then: turn the one in hand, go to an alarm or end the flight over the land, end that to a reward, and leave.
 */
const ELSEWHERE = [TURN, 89, 90, 91]
/** The sound of a click that does something, and the ticks for which its target is marked. */
const [CLICKS, MARKED] = [0x6a, 5]

type Person = Records['person']
interface Way {
  id: number
  /** He rides in it, and its crew goes together. */
  vehicle: number
}

/** `fly`: to this person. */
export function createPeopleKeys(game: Game, fly: (person: Person) => void) {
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

  /** All of the tribe, in its order. */
  function* everybody(): Generator<Person> {
    for (let at = game.player.people; at;) {
      const person = game.view('person', at)
      at = person.next_in_list
      yield person
    }
  }

  /** The one who was chosen last with the key, so the next press goes on behind him. */
  let lastIdle = 0
  /** The next Brave without work: at first the nearest to what the player sees, then all in the order of the tribe. */
  function nextIdle() {
    if (isOver() || globals.draw_mode === GLOBE || globals.pointer_tool === DRAGS_BOX) return
    const { camera_x, camera_y } = game.player
    const idle = [...everybody()].filter(
      one =>
        one.model === BRAVE &&
        !(one.flags4 & IS_AWAY) &&
        engine.call('classify_follower_task', one.address) === IDLE &&
        engine.call('person_selectable', one.address, 0)
    )
    const far = ({ x, y }: Person) => Math.hypot(short(x - camera_x), short(y - camera_y))
    const last = idle.findIndex(({ id }) => id === lastIdle)
    const next =
      last < 0
        ? idle.reduce<Person | undefined>((a, b) => (a && far(a) <= far(b) ? a : b), undefined)
        : idle[(last + 1) % idle.length]
    if (!next) return
    lastIdle = next.id
    game.order(CHOOSE_ONLY, 0, next.id)
    fly(next)
  }

  /**
   * All of his kind around him, but for those in a building or a vehicle. He is chosen already. The order looks at
   * all of the tribe, so the player's own choice for that is changed meanwhile.
   */
  function allAround(id: number): boolean {
    // Of four orders only the first would count else. And a click with something in hand is for that
    const isFree = [NOTHING, PEOPLE].includes(globals.pointer_tool)
    if (!isFree || !isAtOnce(game)) return false
    const person = game.object(id, 'person')
    if (person?.class !== PERSON || person.tribe !== globals.player_tribe) return false
    if (person.model === SHAMAN || !isSelected({ id, vehicle: 0 })) return false
    const isNear = (game.player.flags & NEAR) !== 0
    const cell = (person.y & 0xfe00) | ((person.x >> 8) & 0xfe)
    const orders = [IDLE, BUSY].map((task): [number, number, number] => [
      CHOOSE_KIND,
      (person.model << 16) | task,
      cell,
    ])
    if (!isNear) orders.unshift([ONLY_NEAR, 1, 0])
    if (!isNear) orders.push([ONLY_NEAR, 0, 0])
    for (const order of orders) {
      game.order(...order)
      carryOut(game)
    }
    return true
  }

  /** As the buttons on the page of the followers do it with Shift. */
  const choose = (how: number, kind: number, task: number) => () => {
    if (!isOver()) engine.call('select_people_of_kind', how, 0, kind, task)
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
    for (const { id, vehicle, model } of everybody()) {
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
      bound: { label: 'Deselect one', key: 'U', group: FOR_PEOPLE },
    },
    {
      name: 'deselect several',
      run: (_, down) => void (down && letGo(SEVERAL)),
      bound: { label: 'Deselect five', key: 'Shift+U', group: FOR_PEOPLE },
    },
    {
      name: 'take down',
      run: (_, down) => void (down && takeDown()),
      bound: {
        label: 'Dismantle building',
        key: 'Shift+K',
        group: BUILDINGS,
        // Players of 1.5 have both on the space bar
        shares: {
          rows: ELSEWHERE,
          now: () =>
            globals.pointer_tool !== BUILDS &&
            !engine.call('reward_flying') &&
            building() !== undefined,
        },
      },
    },
    {
      name: 'idle',
      run: (_, down) => void (down && nextIdle()),
      bound: { label: 'Next idle Brave', key: 'J', group: FOR_PEOPLE },
    },
    ...[
      { name: 'all', label: 'All followers', run: choose(ALL, 0, 0) },
      { name: 'all idle', label: 'All idle', run: choose(WHO_DO, 0, IDLE) },
      ...Object.entries(KINDS).map(([kind, model]) => ({
        name: `all ${model}`,
        label: `All ${kind}`,
        run: choose(OF_KIND, model, 0),
      })),
    ].map(({ name, label, run }) => ({
      name,
      run: (_: Game, down: boolean) => void (down && run()),
      bound: { label, key: '', group: FOR_PEOPLE },
    })),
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
    allAround,
    /** To the first one of this numbered group, if it has one. */
    visitGroup(group: number) {
      for (const person of everybody())
        if (person.selection_flags & (1 << group)) return fly(person)
    },
    forget() {
      lastIdle = 0
      waiting = []
      given = []
    },
  }
}
