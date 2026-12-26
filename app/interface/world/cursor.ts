/** The pointer, and what hangs beside it: an order, a building or a spell in hand (00524cf0). */
import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import { MENU_OPEN } from '../../../game/input.ts'
import type { Layout } from '../../parts.ts'
import { NUMBERS, SMALL, widthOf } from '../fonts.ts'
import { type Item, sprite, text } from '../items.ts'
import { rowOf } from '../panel/parts.ts'

const POINTERS = 'point0-0'
/** Pictures at the place where the middle button went down: for moving, and for turning. */
const MIDDLE = [28, 29]
/** The sign that something is not possible, a picture of HFX. */
const NO = 589

/** `pointer_tool` */
const [BUILD, BOX, ORDER, SPELL, PLAN_ORDER] = [7, 9, 0xc, 0xd, 0x10]
/** Orders. For the last two the sign also shows while the pointer is on the control panel. */
const [WALK, GATHER, BOARD] = [3, 7, 0x16]
const [DISGUISE, DISMANTLE] = [0x10, 0x22]
/** Things with a picture of their own for an order: wood, and boats. */
const [VEHICLE, SCENERY] = [4, 5]
const [PILE, BOAT] = [0xb, 1]

/** `interface_state` */
const [MISSION, MENU, STAR_MAP] = [2, 7, 10]
/** `star_map_flags`: the view flies to a planet, and the menu is open. */
const [CLOSING_IN, STAR_MAP_MENU] = [4, 0x100]
/** Bit of `menu_flags`: the cursor keys do not count now. They hide the arrow. */
const MOUSE_MODE = 0x20
/** `draw_mode` of the world view. */
const GLOBE = 2
/** Bits of `level_flags_1`: the input is locked, and there is no pointer. */
const [LOCKED, NO_POINTER] = [0x10080000, 0x80000]
/** Bit of `game_flags`: the player shapes land. */
const SHAPING = 0x20
/** Bit of `held_input_flags`. */
const SHAPES = 0x800
/** Bit of `session_flags`: the building in hand does not fit here. */
const NO_PLACE = 0x200000
/** Answers of `spell_ready_state` and `spell_target_allowed`. */
const [READY, TOO_FAR] = [3, -2]
/** Windows: encyclopaedia, and statistics. */
const WINDOWS = [2, 4]

/** The order that a click would give now, 0 for none. */
const orderOf = ({ globals, rules }: Game) =>
  rules.bytes[rules.address('click_choices') + globals.click_choice]!

const orderType = (game: Game, wanted: number) =>
  rowOf(game, game.globals.order_types, 'order_type', wanted)

/** The pictures that belong to an order. */
function picturesOf(game: Game, wanted: number): Records['order_picture'] {
  const { cursor: row } = orderType(game, wanted)
  const other =
    (wanted === GATHER && isA(game, game.globals.hovered_person, SCENERY, PILE)) ||
    (wanted === BOARD && toBoat(game))
  return rowOf(game, game.globals.order_pictures, 'order_picture', row + Number(other))
}

function isA(game: Game, id: number, kind: number, model: number): boolean {
  const thing = id ? game.object(id) : undefined
  return thing?.class === kind && thing.model === model
}

function toBoat(game: Game): boolean {
  const { hovered_model: model, target_cell_x: x, target_cell_y: y } = game.globals
  if (model) return isA(game, model, VEHICLE, BOAT)
  const cell = game.state.cells + (((y >> 1) << 7) + (x >> 1)) * game.sizeOf('cell')
  for (let id = game.view('cell', cell).first_object; id;) {
    if (isA(game, id, VEHICLE, BOAT)) return true
    id = game.object(id)!.cell_next
  }
  return false
}

const isOpen = ({ rules }: Game) => WINDOWS.some(window => rules.call('window_is_open', window))

/** Is anything beside the pointer now? */
function isShown(game: Game): boolean {
  const { interface_state: state, level_flags_1: flags, draw_mode: mode } = game.globals
  return state === MISSION && mode !== GLOBE && !(flags & MENU_OPEN) && !isOpen(game)
}

const beside = (picture: number, x: number, y: number, file = POINTERS): Item =>
  sprite(picture, x, y, { file, at: 'pointer' })
const no = (x: number, y: number) => beside(NO, x, y, 'hfx0-0')
/** Pictures begin so far above the pointer. */
const TOP = -16

export const cursor: Layout = game => {
  if (!isShown(game)) return []
  const { globals, rules, state } = game
  const { pointer_tool: tool } = globals
  const onGround = rules.bytes[rules.address('ground_cell') + 2]! & 1
  const shapes = state.game_flags & SHAPING && globals.held_input_flags & SHAPES
  if (shapes && onGround && (tool === 0 || tool === SPELL))
    return rules.call('cursor_in_shaping_range') & 255 ? [] : [no(0, 0)]
  if (globals.level_flags_1 & LOCKED) return []
  switch (tool) {
    case BUILD:
      return building(game)
    case SPELL:
      return shapes ? [] : spell(game)
    case BOX:
      return number(game).items
    case ORDER:
    case PLAN_ORDER:
      return order(game)
  }
  return []
}

const onTarget = ({ globals }: Game) => (globals.pointer_target_flags & 1) !== 0
const onPanel = ({ rules }: Game) => rules.call('pointer_on_hud') !== 0

function building(game: Game): Item[] {
  const { globals, rules } = game
  const entry = rules.address('build_menu_models') + 18 * globals.preview_menu_entry
  const model = rules.data.getInt16(entry, true)
  const table = globals.unit_type_array_building
  const { cursor: picture } = rowOf(game, table, 'unit_type_building', model)
  if (!picture) return []
  const refused = globals.session_flags & NO_PLACE || !onTarget(game)
  const items = [beside(picture, 0, TOP)]
  if (refused) items.push(no(13, TOP + 11))
  return items
}

function spell(game: Game): Item[] {
  const { globals, rules, state, player } = game
  const { selected_spell: model } = globals
  if (!model) return []
  const type = rowOf(game, globals.spell_table, 'spell_type', model)
  if (!type.cursor) return []
  const items = [beside(type.cursor, 0, TOP)]
  const target = onTarget(game)
    ? rules.call(
        'spell_target_allowed',
        globals.player_tribe,
        1,
        model,
        rules.address('pointer_point'),
        0
      )
    : -1
  if (target >= 0 && rules.call('spell_ready_state', player.address, model) === READY) return items
  items.push(no(type.cursor_x, TOP + type.cursor_y))
  // She has to walk first
  if (target === TOO_FAR && !(state.game_flags & SHAPING)) {
    const { first, count } = picturesOf(game, WALK)
    items.push(beside(first + (state.order_turn % count), 31, TOP))
  }
  return items
}

/** How many people are selected, and where the next picture begins. */
function number(game: Game): { items: Item[]; end: number } {
  const { selected_count: count } = game.player
  if (!count) return { items: [], end: 0 }
  const words = String(count)
  // The original measures with the font it has used before
  const end = 12 + widthOf(SMALL, words)
  return { items: [text(NUMBERS, words, 15, -2, { at: 'pointer' })], end }
}

function order(game: Game): Item[] {
  const { globals } = game
  const wanted = orderOf(game)
  if (!wanted) return []
  const { cursor_x: x, cursor_y: y } = orderType(game, wanted)
  const { first, count } = picturesOf(game, wanted)
  const { items, end } = number(game)
  const step = globals.order_picture_step
  const pictures = [beside(first + (step < count ? step : 0), end, TOP)]
  const everywhere = wanted === DISGUISE || wanted === DISMANTLE
  if (!globals.click_allowed && (everywhere || !onPanel(game)))
    pictures.push(no(end + ((x << 24) >> 24), TOP + ((y << 24) >> 24)))
  return [...pictures, ...items]
}

/** The pictures of an order move 12 times per second, but not while it is not possible. */
export function stepCursor(game: Game): void {
  if (!isShown(game)) return
  const { globals } = game
  const now = globals.frame_counter
  globals.order_picture_frame = Math.min(globals.order_picture_frame, now)
  const wanted = orderOf(game)
  if (globals.level_flags_1 & LOCKED || !wanted) return
  if (globals.pointer_tool !== ORDER && globals.pointer_tool !== PLAN_ORDER) return
  const { count, to_and_fro: returns } = picturesOf(game, wanted)
  if (globals.order_picture_step >= count) {
    globals.order_picture_step = 0
    globals.order_picture_way = 1
  }
  const wait = Math.trunc((globals.frames_last_second << 8) / 12)
  if (!globals.click_allowed || (now - globals.order_picture_frame) << 8 <= wait) return
  globals.order_picture_frame = now
  let step = globals.order_picture_step + (returns === 1 ? globals.order_picture_way : 1)
  if (step >= count) {
    step = returns === 1 ? count - 2 : 0
    if (returns === 1) globals.order_picture_way = -1
  } else if (step < 0) {
    step = 1
    globals.order_picture_way = 1
  }
  globals.order_picture_step = step
}

/** Where the middle button went down. */
export const middleDrag: Layout = ({ globals }) => {
  const picture = MIDDLE[globals.middle_drag - 1]
  if (!picture || globals.interface_state !== MISSION) return []
  return [sprite(picture, 0, 0, { file: POINTERS, at: 'drag' })]
}

/** Before a game: a larger arrow. */
const menuPointer = (): Item[] => [beside(0, 0, 0, 'fepointe')]

/** The pointer itself. */
export const pointer: Layout = ({ globals, rules }) => {
  switch (globals.interface_state) {
    case MISSION:
      if (globals.level_flags_1 & NO_POINTER) return []
      return [beside(rules.call('cursor_picture'), 0, 0)]
    case MENU:
      return globals.menu_flags & MOUSE_MODE ? menuPointer() : []
    case STAR_MAP:
      if (globals.star_map_flags & STAR_MAP_MENU) return menuPointer()
      return globals.star_map_flags & CLOSING_IN ? [] : [beside(12, 0, 0, 'plspanel')]
  }
  return []
}
