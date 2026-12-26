/** The page with the numbers of a mission: key I (S with the original keys) while it runs, Space when it is decided. */
import type { Game } from '../../../game/game.ts'
import type { Layout } from '../../parts.ts'
import { PLAIN, widthOf } from '../fonts.ts'
import {
  area,
  type Box,
  centredText,
  GLASS,
  glass,
  HFX,
  type Item,
  outline,
  sprite,
  text,
  TILE,
} from '../items.ts'
import { colour } from '../looks.ts'
import { blink, EVERY_FOUR, EVERY_SIX } from '../messages/lines.ts'
import { wordsAt } from '../messages/words.ts'
import { rowOf } from '../panel/parts.ts'
import { pictureOf } from '../pictures.ts'

/** `interface_state` */
const IN_MISSION = 2
/** Bit of `level_flags_1` */
const OPEN = 0x20
/** Bits of `session_flags` */
const [PAUSED, WON, LOST] = [2, 0x2000000, 0x4000000]
/** Bit of `load_level_flags`: the clock already shows the time that has gone. */
const CLOCK_STOPPED = 0x200

const PLAYER = 287
const STATUS = 735
const [COMPLETED, FAILED, ON_GOING] = [736, 737, 738]
const TIME_TAKEN = 740
const PRESS_SPACE = 250

/** Rows of numbers: text i16, number of the statistic i8, a gap before it i8. Text 0 ends it. */
const ROWS = 0x5add30
/** Heights of a line and of a gap between groups of them. */
const [LINE, GROUP] = [18, 7]
/** Lines of heading and time, over the rows. */
const HEADING = 4
/** From the edge of the glass to the text, above and below. */
const EDGE = 8
/** Above the rewards, and between two of them. */
const [ABOVE, BETWEEN] = [5, 10]
/** At least so many rewards have room next to each other. */
const FIELDS = 5
/** Its size is that of a reward's field, the button of a hut. */
const FIELD = 1028
const NOT_FOUND = 1027
/** Statistics with a bit for each reward that was found. */
const [SPELLS, BUILDINGS] = [10, 11]
const [SPELL_KINDS, BUILDING_KINDS] = [22, 20]

/** Bytes for the name of a level. */
const NAME_SIZE = 512

const width = (words: string) => widthOf(PLAIN, words)

interface Row {
  words: string
  statistic: number
  gap: number
}

function rowsOf(game: Game): Row[] {
  const { data } = game.rules
  const rows: Row[] = []
  for (let at = ROWS, number; (number = data.getInt16(at, true)); at += 4) {
    const gap = data.getInt8(at + 3) ? GROUP : 0
    rows.push({ words: game.text(number), statistic: data.getInt8(at + 2), gap })
  }
  return rows
}

/** Since the mission began, such as `00:01:09`. */
function timeTaken(game: Game): string {
  const { session_flags, load_level_flags } = game.globals
  const { level_clock } = game.state
  const stands = session_flags & (WON | LOST | PAUSED) || load_level_flags & CLOCK_STOPPED
  // After loading a long game the start lies before 0
  const time = stands ? level_clock : Number(game.answers.timeGetTime!()) - level_clock
  const seconds = Math.trunc((time | 0) / 1000)
  return [seconds / 3600, (seconds % 3600) / 60, seconds % 60]
    .map(part => String(Math.trunc(part)).padStart(2, '0'))
    .join(':')
}

/** Pictures of the rewards that stay for good, as far as the player has them. */
function found(game: Game, statistic: (number: number) => number): number[] {
  const { globals, state } = game
  const spells = statistic(SPELLS) & state.permanent_spell_rewards
  const buildings = statistic(BUILDINGS) & state.permanent_building_rewards
  const pictures: number[] = []
  for (let kind = 0; kind < SPELL_KINDS; kind++)
    if (spells & (1 << kind))
      pictures.push(rowOf(game, globals.spell_table, 'spell_type', kind).reward_sprite)
  const table = globals.unit_type_array_building
  for (let kind = 1; kind < BUILDING_KINDS; kind++)
    if (buildings & (1 << kind))
      pictures.push(rowOf(game, table, 'unit_type_building', kind).reward_sprite)
  return pictures
}

/** 00523fa0, with the sizes of 0042b940. */
export const statistics: Layout = (game, screen) => {
  const { globals, state, rules } = game
  const { level_flags_1, load_level_flags, session_flags, player_tribe } = globals
  if (globals.interface_state !== IN_MISSION) return []
  if (!(level_flags_1 & OPEN) || load_level_flags & CLOCK_STOPPED) return []
  const decided = session_flags & (WON | LOST)
  const rows = rowsOf(game)
  const statistic = (number: number) =>
    rules.data.getUint32(state.statistics + 4 * (12 * player_tribe + number), true)

  const field = pictureOf(HFX, FIELD)
  const longest = Math.max(...rows.map(({ words }) => width(words))) + width(':')
  const inside =
    Math.max(longest + width(' 22:22:22 '), FIELDS * field.width + 4 * width('A')) + 2 * TILE
  const height =
    field.height +
    rows.reduce((sum, { gap }) => sum + gap, 0) +
    2 * (EDGE + ABOVE) +
    (rows.length + HEADING) * LINE +
    LINE / 2
  const [columns, lines] = [Math.ceil(inside / TILE), Math.ceil(height / TILE)]
  const box: Box = { x: 0, y: 0, width: columns * TILE, height: lines * TILE }
  const view = Math.floor(screen.width) - screen.panel
  box.x = screen.panel + Math.trunc((view - box.width) / 2)
  box.y = Math.trunc((Math.floor(screen.height) - box.height) / 2)
  const items: Item[] = glass(box.x, box.y, columns, lines)

  const write = (words: string, x: number, y: number) => items.push(text(PLAIN, words, x, y))
  const middle = { ...box, x: box.x + Math.trunc((box.width - inside) / 2), width: inside }
  let y = box.y + EDGE + Math.trunc((box.height - height) / 2)
  // The tutorial has no name
  const name = rules.borrow(NAME_SIZE, at => {
    rules.call('level_title', at, globals.level_number, 1)
    return wordsAt(game, at)
  })
  if (name) items.push(centredText(PLAIN, name, middle, y))
  y += LINE
  items.push(centredText(PLAIN, `${game.text(PLAYER)} ${player_tribe + 1}.`, middle, y))
  y += LINE
  const how = session_flags & WON ? COMPLETED : session_flags & LOST ? FAILED : ON_GOING
  const status = centredText(PLAIN, `${game.text(STATUS)}: ${game.text(how)}`, middle, y)
  if (decided && blink(game, EVERY_SIX)) Object.assign(status, { text: `${game.text(STATUS)}:` })
  items.push(status)

  const [names, numbers] = [middle.x + TILE, middle.x + TILE + longest]
  y += LINE + LINE / 2
  write(game.text(TIME_TAKEN), names, y)
  write(`:  ${timeTaken(game)}`, numbers, y)
  y += LINE
  const place = { x: numbers + width(': '), y, width: width(': 22:22:22'), height: LINE }
  for (const { words, statistic: number, gap } of rows) {
    y += gap
    write(words, names, y)
    write(': ', numbers, y)
    items.push(centredText(PLAIN, String(statistic(number) | 0), place, y))
    y += LINE
  }

  y += ABOVE
  const { level_reward_count, permanent_reward_count } = state
  let step = field.width + BETWEEN
  const room = inside - 2 * TILE
  if ((level_reward_count - 1) * step + field.width > room)
    step = Math.trunc(room / level_reward_count)
  const pictures = found(game, statistic)
  for (let i = 0; i < permanent_reward_count; i++) {
    const at = { x: names + i * step, y, width: field.width, height: field.height }
    items.push(area(colour(game, 'white'), at, { opacity: GLASS }))
    items.push(...outline(colour(game, 'dark'), at))
    const icon = sprite(pictures[i] ?? NOT_FOUND, at.x, at.y)
    icon.x += Math.trunc((field.width - icon.width) / 2)
    icon.y += Math.trunc((field.height - icon.height) / 2)
    items.push(icon)
  }

  if (decided && blink(game, EVERY_FOUR)) {
    const [below, end] = [box.y + box.height + (LINE >> 2), Math.floor(screen.height)]
    items.push(
      centredText(PLAIN, game.text(PRESS_SPACE), box, below > end ? end - LINE - 2 : below)
    )
  }
  return items
}
