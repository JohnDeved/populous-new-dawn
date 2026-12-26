/** The pane that shows what a page is about: a person, a turning model or a spell (0045ddf0). */
import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { Box, Item } from '../items.ts'
import { cosine, sine } from '../lines.ts'
import { toX, toY } from '../panel/buttons.ts'
import { layersOf } from '../panel/fixed.ts'
import { modelOf } from '../panel/model.ts'
import { rowOf } from '../panel/parts.ts'
import { drawSpell } from '../panel/tabs.ts'

/** What each topic shows, 13 bytes for each: the kind, its number, a size and another number. */
const [TABLE, ROW] = [0x59a194, 13]
const [KIND, NUMBER, SIZE, OTHER] = [1, 2, 6, 10]
const [PERSON, BUILDING, VEHICLE, SPELL, SCENERY, STONES] = [0, 1, 2, 4, 5, 6]
/** Kinds of scenery: the first of six trees, and what is worshipped, with a model for each. */
const [TREE, WORSHIPPED] = [1, 9]
const TREES = 6

/** Picture of the person now, the turn in which it came, and which tree is shown. */
const [FRAME, FRAME_TURN, SHOWN_TREE] = [0x59d868, 0x749ed4, 0x59d86c]
/** A model turns all around in so many turns, and is seen from above. */
const TURNS = 64
/** Only a model that breaks has pieces. */
const SEEN = { pitch: 0x74a, pieces: 0 }
/** The stones of the reincarnation site, all around the middle. */
const [STONE, STONE_SIZE, STONE_COUNT] = [0x1e, 0x18, 8]
const AROUND = 2048
/** The spell whose button all others borrow. */
const BLAST = 2
/** Bits of `vele_struct.flags`: the kind of a layer. Above them is its variant. */
const KINDS = 0x1f0
const [FOR_ALL, OF_TRIBE] = [0, 1]
/** Variant of the layer for all that only the world shows. */
const WORLD_ONLY = 1

function topicOf({ rules, globals }: Game) {
  const row = TABLE + ROW * globals.help_topic
  return {
    kind: rules.data.getInt8(row + KIND),
    number: rules.data.getInt32(row + NUMBER, true),
    size: rules.data.getInt32(row + SIZE, true),
    other: rules.data.getUint16(row + OTHER, true),
  }
}

export function subject(game: Game, pane: Box): Item[] {
  const { kind, number, size, other } = topicOf(game)
  const { globals, rules } = game
  const middle = pane.x + (pane.width >> 1)
  const model = (which: number) =>
    turning(game, which, size, middle, pane.y + Math.trunc((pane.height * 2) / 3))
  switch (kind) {
    case PERSON:
      return person(game, number, middle, pane.y + (pane.height >> 1))
    case BUILDING:
      return model(
        rowOf(game, globals.unit_type_array_building, 'unit_type_building', number).first_model
      )
    case VEHICLE:
      return model(rowOf(game, globals.unit_type_array_vehicle, 'unit_type_vehicle', number).mesh)
    case SCENERY: {
      if (number === WORSHIPPED) return model(other)
      const which = number === TREE ? 1 + rules.data.getInt32(SHOWN_TREE, true) : number
      return model(rowOf(game, globals.unit_type_array_scenery, 'unit_type_scenery', which).model)
    }
    case SPELL:
      return spell(game, number, pane)
    case STONES:
      return Array.from({ length: STONE_COUNT }, (_, i) => {
        const angle = (i * AROUND) / STONE_COUNT
        const x = middle + ((Math.trunc(pane.width / 3) * cosine(game, angle)) >> 16)
        const y =
          pane.y + (pane.height >> 1) + ((Math.trunc(pane.height / 3) * sine(game, angle)) >> 16)
        const look = { model: STONE, size: STONE_SIZE, angle: (angle + 512) & 2047 }
        return { ...modelOf(game, { ...look, ...SEEN }, true, x, y), flies: i + 1 }
      })
  }
  return []
}

function turning(game: Game, model: number, size: number, x: number, y: number): Item[] {
  const spin = AROUND / TURNS
  const angle = (game.state.order_turn % TURNS) * spin
  const look = { model, size, angle, ...SEEN }
  // Another model does not come out of the last one
  return [{ ...modelOf(game, look, true, x, y), spin, flies: STONE_COUNT + 1 + model }]
}

/** The animation of a person, and which layers belong to it. */
function animation(game: Game, number: number) {
  const { rules, globals } = game
  const at = rules.address('person_animations') + 4 * number
  const [row, type] = [rules.data.getInt16(at, true), rules.data.getInt16(at + 2, true)]
  return {
    start: rowOf(game, globals.vstart_related, 'vstart_struct', row),
    type: rowOf(game, rules.address('draw_types'), 'draw_type', type),
  }
}

/** The layers of one class in the tribe's colours, feet at x, y (0045f9d0). */
function person(game: Game, number: number, x: number, y: number): Item[] {
  const { start, type } = animation(game, number)
  const { player_tribe: tribe } = game.globals
  const frame = game.rules.data.getInt32(FRAME, true) % start.frame_count
  return layersOf(game, start, frame, x, y, ({ flags }: Records['vele_struct']) => {
    const [kind, variant] = [(flags & KINDS) >> 4, flags >> 9]
    if (kind === FOR_ALL) return variant !== WORLD_ONLY
    if (kind === OF_TRIBE) return variant === tribe
    return kind === type.person_type_1 && variant === type.person_type_2
  })
}

/** The button of the spell, as large as on the control panel, in the middle. */
function spell(game: Game, number: number, pane: Box): Item[] {
  const { rules } = game
  const button = game.view('button', rules.call('spell_button', BLAST))
  const [wide, high] = [0, 4].map(at => rules.data.getInt32(button.size + at, true)) as [
    number,
    number,
  ]
  const left = place((pane.width << 16) / 640 - wide) + Math.trunc((pane.x << 16) / 640)
  const top = place((pane.height << 16) / 480 - high) + Math.trunc((pane.y << 16) / 480)
  const [x, y] = [toX(left), toY(top)]
  const box = { x, y, width: toX(left + wide) - x, height: toY(top + high) - y }
  const { enabled, state, key } = button
  const look = { enabled, state, key, left_held: 0, right_held: 0, pointer_over: 0 }
  return drawSpell(game, look, number, box)
}
const place = (room: number) => Math.trunc(Math.trunc(room) / 2)

/** Once per tick: the next picture of the person, and another tree after a click. */
export function stepSubject(game: Game): void {
  const { kind, number } = topicOf(game)
  const { globals, state, rules } = game
  if (kind === PERSON && rules.data.getInt32(FRAME_TURN, true) !== state.order_turn) {
    const next = rules.data.getInt32(FRAME, true) + 1
    const { frame_count: count } = animation(game, number).start
    rules.data.setInt32(FRAME, next < count ? next : 0, true)
    rules.data.setInt32(FRAME_TURN, state.order_turn, true)
  }
  if (kind === SCENERY && globals.help_clicked) {
    globals.help_clicked = 0
    // The original draws it by lot, from a number that also counts for the messages
    const lot = Math.imul(globals.frame_counter, 0x9e3779b1) >>> 16
    rules.data.setInt32(SHOWN_TREE, lot % TREES, true)
  }
}
