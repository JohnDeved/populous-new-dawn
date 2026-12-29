/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the rules this is an order at the start of
 * the next turn.
 */
import type { Game } from '../../game/game.ts'
import { DEMO_PLAYS, IMPROVED, inMission, isMenuOpen, showsBox } from '../../game/situation.ts'

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i)

/**
 * Orders by the number that `process_tribe_cmd` knows them by. All others wait as in the original: they leave
 * the mission, belong to games with others, or shape land for as long as a button is held, one step in a turn.
 */
const AT_ONCE = {
  placeBuilding: 0x0e,
  removePlan: 0x11,
  removePlansInTheWay: 0x69,
  takeDownBuilding: 0x40,
  placeGuardPost: 0x62,
  beginNewGuardPosts: 0x7a,
  removeSwamp: 0x78,

  selectPerson: 0x7b,
  addOrRemovePerson: 0x2a,
  selectInBox: 0x6d,
  addInBox: 0x79,
  deselectAll: 0x1e,
  rememberSelection: 0x27,
  storeGroup: 0x46,
  pickGroup: 0x47,

  // From the control panel: by the kind of person, by what they do, or by both
  selectNextFollower: 0x7d,
  selectSomeFollowers: 0x72,
  selectAllFollowers: 0x48,
  selectAllOfKind: 0x53,
  selectAllOfTask: 0x54,
  selectAllOfKindAndTask: 0x55,
  selectNextCrew: 0x81,
  selectSomeCrews: 0x80,
  selectAllCrews: 0x7f,

  // From the info panels, and a click on a vehicle
  selectCrew: 0x67,
  selectPeopleInside: 0x61,
  selectGuards: 0x66,
  selectWorshippers: 0x71,
  selectAttackers: 0x77,

  // One number for each place in a plan of up to eight orders
  planOrder: range(0x37, 0x3e),
  giveLastOrder: range(0x57, 0x5e),
  leaveBuilding: 0x2b,
  leaveVehicle: 0x60,
  stopGuardsAndPatrols: 0x68,
  callToArms: 0x7c,
  scatter: 0x7e,
  guardShaman: 0x82,

  castSpell: 0x51,
  walkToCast: 0x6e,
  putSpellAway: 0x6f,
  chargeSpell: 0x56,
  chargeAllSpells: 0x74,
  chargeOnlyThisSpell: 0x75,

  changeSpeed: 0x15,
  dropDisguise: 0x4e,
  countOnlyNearby: 0x5f,
}
const NUMBERS = new Set(Object.values(AT_ONCE).flat())

/** Bits of `session_flags`: other people play too, and the order that waits is kept for another turn. */
const NOT_ALONE = 8 | 0x100

/** Carry out the order that waits, if there is one and the player wants improved gameplay. */
export function carryOut(game: Game): void {
  const { globals } = game
  if (!(globals.session_flags_2 & IMPROVED) || !inMission(game)) return
  if (globals.session_flags & NOT_ALONE || globals.demo_flags & DEMO_PLAYS) return
  if (isMenuOpen(game) || showsBox(game)) return
  if (NUMBERS.has(game.waitingOrder.command)) game.hurryOrder()
}
