/**
 * Which orders count in a match. In the original only the interface looks at whose building or person is under
 * the pointer, and the engine then does what an order says. A changed page can send any order. So the server
 * passes on only those that the interface has, and every page looks at each one before the engine gets it. All
 * play the same game, so all leave out the same ones. An object from `SHOWS` on is another one on each computer,
 * so no order may be about it.
 */
import type { Game } from './game.ts'
import { SHOWS } from './match-sum.ts'

/**
 * Commands of `process_tribe_cmd` that the interface sends in a match. Not among them: speed, options, saved
 * games, cheats, leaving, alliances and the shaping of land, which no map of the game begins with. Nor are
 * spells without a stored shot (0x4f, 0x50).
 */
export const ALLOWED: ReadonlySet<number> = new Set([
  0x0e, 0x11, 0x1d, 0x1e, 0x1f, 0x27, 0x2a, 0x2b, 0x37, 0x38, 0x39, 0x3a, 0x3b, 0x3c, 0x3d, 0x3e,
  0x40, 0x46, 0x47, 0x48, 0x4e, 0x51, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x5b, 0x5c,
  0x5d, 0x5e, 0x5f, 0x60, 0x61, 0x62, 0x66, 0x67, 0x68, 0x69, 0x6d, 0x6e, 0x71, 0x72, 0x74, 0x75,
  0x77, 0x78, 0x79, 0x7a, 0x7b, 0x7c, 0x7d, 0x7e, 0x7f, 0x80, 0x81, 0x82,
])

/** Classes of objects. */
const [PERSON, BUILDING, VEHICLE, PLAN] = [1, 2, 4, 9]
/** The buildings of the panel. The masks of a map also have larger huts, and models that end the game. */
const BUILDINGS = new Set([1, 4, 5, 6, 7, 8, 13, 15])
const [LAST_SPELL, LAST_ORDER] = [21, 34]
/** Flags of an order whose target is an object. */
const AT_OBJECT = 0x246
/**
 * So much farther than her range a spell may go. Meanwhile the Shaman walks on, uphill or downhill, which
 * changes the range too. And the middle of a building is not where the pointer was.
 */
const MARGIN = 4 * 512

/** Whether a player may give this order now. Without that it does nothing. */
export function mayGive(game: Game, seat: number, packet: Uint8Array): boolean {
  const { engine, state } = game
  const view = new DataView(packet.buffer, packet.byteOffset)
  const [first, second, command] = [view.getUint32(4, true), view.getUint32(8, true), packet[12]!]
  const living = (id: number) => {
    const object = id < SHOWS ? game.object(id) : undefined
    return object?.class && !(object.flags2 & 1) ? object : undefined
  }
  const isOwn = (id: number, ...kinds: number[]) => {
    const object = living(id)
    if (!object || !kinds.includes(object.class)) return false
    // With a Spy in it a vehicle has the tribe that he looks like
    if (object.class !== VEHICLE) return object.tribe === seat
    return game.view('vehicle', object.address).crew_tribe === seat
  }
  switch (command) {
    case 0x0e: // build
    case 0x69: {
      // remove what is in the way of it
      const { buildings, buildings_extra, buildings_single_use } = game.view(
        'tribe_profile',
        state.profiles + seat * game.sizeOf('tribe_profile')
      )
      const [model, turn] = [first & 0xff, first >>> 8]
      const now = buildings | buildings_extra | buildings_single_use
      return BUILDINGS.has(model) && turn < 4 && !!(now & (1 << model))
    }
    case 0x11: {
      // remove the plan in this cell
      const cell = (((second >> 9) & 127) << 7) | ((second >> 1) & 127)
      const at = state.cells + cell * game.sizeOf('cell')
      return isOwn(game.view('cell', at).building & 0x3ff, PLAN)
    }
    case 0x2b: // send somebody out
      return isOwn(first, BUILDING)
    case 0x40: // tear down
      return isOwn(second, BUILDING)
    case 0x60: // unload
      return isOwn(first, VEHICLE)
    case 0x61: // choose those in it
    case 0x67:
      return isOwn(second, BUILDING, VEHICLE, PLAN)
    case 0x2a: // choose somebody
    case 0x7b:
      return isOwn(second, PERSON)
    case 0x4e: {
      // A look at a Spy who seems to be an own man
      const person = living(second)
      return person?.class === PERSON && engine.call('shown_tribe', person.address) === seat
    }
    case 0x71: // choose those who pray
      return second < SHOWS
    case 0x51: {
      const [id, spell] = [(first >>> 16) & 0x7ff, first >>> 27]
      if (id >= SHOWS || !isInRange(game, seat, spell, second & 0xffff, second >>> 16)) return false
      // Most spells go to the object, wherever the point is
      const target = living(id)
      return !target || isInRange(game, seat, spell, target.x, target.y)
    }
    case 0x6e: // walk and cast
      return (first & 0x7f) <= LAST_SPELL
  }
  const isForPeople = (command >= 0x37 && command <= 0x3e) || (command >= 0x57 && command <= 0x5e)
  if (!isForPeople) return true
  const kind = first & 0xffff
  if (kind > LAST_ORDER) return false
  const type = engine.address('order_types') + kind * game.sizeOf('order_type')
  return first >>> 16 < SHOWS || !(game.view('order_type', type).flags & AT_OBJECT)
}

/** From b to a the short way around the world. */
const apart = (a: number, b: number) => ((a - b + 0x8000) & 0xffff) - 0x8000

function isInRange(game: Game, seat: number, spell: number, toX: number, toY: number): boolean {
  const { shaman } = game.tribe(seat)
  if (!shaman || !spell || spell > LAST_SPELL) return false
  const { x, y } = game.view('person', shaman)
  const [right, down] = [apart(toX, x), apart(toY, y)]
  const range = game.engine.call('spell_range', shaman, seat, spell) + MARGIN
  return right * right + down * down <= range * range
}
