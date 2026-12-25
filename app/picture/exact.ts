import type { Game } from '../../game/game.ts'

/** The original's window of cells: 220 rows with the camera's cell in the middle. */
const MIDDLE = 110

/**
 * The original draws only a part of the map that just fills its picture: first and last column of
 * each row (00467130). What stands outside is missing. We draw more, but for exact pictures. Tells if
 * a cell, counted from the camera's, is in that part.
 */
export function originalPart(game: Game): (column: number, row: number) => boolean {
  const rows = game.rules.address('mesh_render_bounds_related_array')
  return (column, row) => {
    // A cell goes by the row of its lower corners
    const at = rows + 4 * (row + MIDDLE + 1)
    const { data } = game.rules
    const place = column + MIDDLE
    return place >= data.getInt16(at, true) && place < data.getInt16(at + 2, true)
  }
}
