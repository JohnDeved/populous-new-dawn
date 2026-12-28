import type { Game } from './game.ts'
import type { Records } from './names.ts'
import { GLOBE } from './situation.ts'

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

type Thing = Records['object']

/** `object.class` */
const VEHICLE = 4
/** `level_flags`, and the flag of cells that are to be seen. */
const [FOG, SEEN] = [4, 8]
/** `level_flags_2`: no land is drawn. */
const NO_LAND = 4
/** `render_flags` and `flags4` of what the world view leaves out. */
const [HIDDEN, UNSEEN] = [0x10, 0x20000]

export const cellOf = (game: Game, { x, y }: Pick<Thing, 'x' | 'y'>) =>
  game.view(
    'cell',
    game.state.cells + (((y >> 9) & 127) * 128 + ((x >> 9) & 127)) * game.sizeOf('cell')
  )

/** From the cell of one coordinate to that of the other, the short way around the world. */
const cellsTo = (from: number, to: number) => (((to >> 9) - (from >> 9)) << 25) >> 25

/** Is the panel on this helper to be seen in the world view, if it is near enough? */
export function isOnGlobe(game: Game, helper: Thing): boolean {
  if (helper.render_flags & HIDDEN || helper.flags4 & UNSEEN) return false
  return game.rules.call('can_show_unit_icon', helper.address, cellOf(game, helper).address) !== 0
}

/** Low bits of a place within its cell, and the half of it. */
const [WITHIN, HALF] = [511, 256]

/**
 * Does the original come to the cell of this helper as it draws the world view? It goes in steps of a
 * cell, but from the camera's half of one, and asks there how far that is (0041d730, 0042daa0).
 */
function isNearOnGlobe(game: Game, { x, y }: Thing): boolean {
  const globe = game.view('tex_struct_1', game.rules.address('globe_tex_struct'))
  const away = (to: number, from: number) => (((to & ~WITHIN) + (from & HALF) - from) << 16) >> 20
  const reach = globe.sqrt_rel >> 4
  return away(x, globe.x) ** 2 + away(y, globe.y) ** 2 < reach ** 2
}

/** Does the original draw the panel on this helper? Only with a cell that it visits. */
function isDrawn(game: Game, helper: Thing): boolean {
  const { globals, player } = game
  if (globals.draw_mode === GLOBE) return isNearOnGlobe(game, helper) && isOnGlobe(game, helper)
  if (globals.level_flags_2 & NO_LAND) return false
  const column = cellsTo(player.camera_x, helper.x)
  const row = cellsTo(player.camera_y, helper.y)
  if (!originalPart(game)(column, row)) return false
  return !(globals.level_flags & FOG) || (cellOf(game, helper).flags & SEEN) !== 0
}

/** All places for panels in the memory of a game. Whoever reads one gets what is there now. */
const tables = new WeakMap<Game, Records['info_panel'][]>()
export function panelsOf(game: Game): Records['info_panel'][] {
  let panels = tables.get(game)
  if (!panels) tables.set(game, (panels = game.list('info_panels', 'info_panel')))
  return panels
}

/**
 * Can people leave the vehicles that have an info panel? The original asks as it draws the panel, and
 * the answer is part of the game. So it must not depend on how wide our picture is.
 */
export function stepVehiclePanels(game: Game): void {
  if (!game.globals.info_panel_count) return
  for (const panel of panelsOf(game)) {
    if (!panel.used || panel.phase < 0) continue
    const object = game.object(panel.object)
    const helper = game.object(panel.panel_object)
    if (!object || !helper || object.class !== VEHICLE || !isDrawn(game, helper)) continue
    if (game.view('vehicle', object.address).passenger_count)
      game.rules.call('vehicle_unload_ready', object.address, 0, 1)
  }
}
