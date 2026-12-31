/**
 * From where people find the way home, as somebody knows it who has played on this map before. They walk straight, and
 * along the first obstacle in both directions. So they do not find each way that there is.
 */
import type { Game } from '../../bridge/game.ts'
import type { Place } from './mind.ts'

/** Cells of a side of the map, and class of people. */
const [SIDE, PERSON] = [128, 1]
/** What `search_person_path` says of a way that it has found. */
const FOUND = 0
/** Bit of `terrain_category.kind`. */
const LAND = 1

/** By map and seat: for each cell whether it leads home. The land is the same in each match. */
const known = new Map<string, Uint8Array>()

/** Has to be asked before the first turn. */
export function wayHome(game: Game, seat: number): (from: Place) => boolean {
  const name = `${game.globals.level_number} ${seat}`
  let cells = known.get(name)
  if (!cells) known.set(name, (cells = search(game, seat)))
  return ({ x, y }) => cells[(y >> 9) * SIDE + (x >> 9)] === 1
}

function search(game: Game, seat: number): Uint8Array {
  const { engine, state } = game
  const cells = new Uint8Array(SIDE * SIDE)
  let walker = 0
  game.each(({ tribe, address }) => {
    if (tribe === seat) walker ||= address
  }, PERSON)
  if (!walker) return cells
  // The search leaves traces, and the match must not have them
  const before = engine.bytes.slice()
  const { start_x, start_y } = game.tribe(seat)
  const point = game.sizeOf('route_point')
  const kinds = engine.address('terrain_categories')
  engine.borrow(2 * point, at => {
    const [from, to] = [game.view('route_point', at), game.view('route_point', at + point)]
    for (let i = 0; i < cells.length; i++) {
      const { category } = game.view('cell', state.cells + i * game.sizeOf('cell'))
      const kind = kinds + (category & 15) * game.sizeOf('terrain_category')
      if (!(game.view('terrain_category', kind).kind & LAND)) continue
      // In halves of a cell
      Object.assign(from, { x: 2 * (i % SIDE), y: 2 * Math.floor(i / SIDE) })
      Object.assign(to, { x: (start_x >> 8) & 0xfe, y: (start_y >> 8) & 0xfe })
      const found = engine.call('search_person_path', 0, walker, from.address, to.address, 0, 0)
      cells[i] = Number(found === FOUND)
    }
  })
  engine.bytes.set(before)
  return cells
}
