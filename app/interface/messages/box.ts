/** The message box: as large as its text needs. It grows out of the tab that it belongs to. */
import type { Game } from '../../../game/game.ts'
import { MOUSE } from '../../../game/input.ts'
import { NO_PANEL } from '../../../game/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { enlarged, HEIGHT, PANEL, WIDTH } from '../../screen.ts'
import { lineHeight, PLAIN, widthOf, wrap } from '../fonts.ts'
import { type Box, centredText, frame, glass, isIn, type Item, text, TILE } from '../items.ts'
import { kept } from '../kept.ts'
import { BUTTON, frameRow } from '../looks.ts'
import { messageAt, tabBox } from './tabs.ts'

/** `message_box_state` */
export const [OPEN, OPENS, CLOSES] = [2, 3, 4]
/** What each button does, a byte for each of three. */
const DOES = 0x89bbef
/** Texts for that: OK, Save, Exit and Delete. */
const LABELS = [227, 278, 279, 323]
/** Steps in which the box grows, a byte. It is set when a box opens: a fifth of a second. */
const STEPS = 0x89d171
/** The last step of growing is so much smaller than the box. */
const SMALLER = 10

const TOP = HEIGHT >> 5

const cut = Math.trunc

/** The box on a screen of 640 x 480 (004afb00). `beside`: beside a control panel. */
export function layOut(game: Game, beside: boolean) {
  const { message_box_text: number, message_box_buttons: count } = game.globals
  let labels = ''
  for (let i = 0; i < count; i++)
    labels += `${i ? '\n' : ''}${game.text(LABELS[game.rules.bytes[DOES + i]!]!)}`
  return laidOut(beside ? PANEL : 0, game.text(number), count ? labels : undefined)
}

/** `names`: the labels of the buttons, a line for each. */
const laidOut = kept((panel: number, words: string, names: string | undefined) => {
  const view = WIDTH - panel
  const limit = view - ((12 * view) >> 5)
  const [letter, line] = [widthOf(PLAIN, 'A'), lineHeight(PLAIN)]
  const edge = (letter * 24) >> 4
  const high = (line * 22) >> 4
  // The original mixes up width and height here
  const most = Math.ceil((view - 4 * line - TOP) / line)
  const lines = wrap(PLAIN, words, limit).slice(0, most)

  const labels = names?.split('\n') ?? []
  const widths = labels.map(label => widthOf(PLAIN, label) + 4 * letter)
  const [all, gaps] = [widths.reduce((a, b) => a + b, 0), labels.length - 1]
  const needed = Math.max(limit, all + 3 * letter * gaps)

  const columns = cut((needed + 4 * edge + TILE - 1) / TILE)
  const rows = cut((lines.length * line + high + 5 * edge + TILE - 1) / TILE)
  const x = panel + cut((view - columns * TILE) / 2)
  const left = x + cut((columns * TILE - limit) / 2)
  const y = TOP + rows * TILE - ((12 * line) >> 4) - high
  let next = left
  const buttons = widths.map((width, i): Box => {
    const at = i && i === gaps ? left + limit - width : next
    next += width + cut((limit - all) / gaps)
    return { x: at, y, width, height: high }
  })
  return { x, y: TOP, columns, rows, left, first: TOP + high, lines, labels, buttons }
})

/** Glass and text of the open box. */
const page = kept((box: ReturnType<typeof layOut>, right: number): Item[] => [
  ...glass(box.x + right, box.y, box.columns, box.rows),
  ...box.lines.map((words, i) =>
    text(PLAIN, words, box.left + right, box.first + i * lineHeight(PLAIN))
  ),
])

/** How far the box stands to the right of its place at 640 x 480: it is in the middle of the view. */
export const aside = ({ width, panel }: Screen): number =>
  cut((Math.floor(width) - WIDTH + (panel && Math.ceil(panel) - PANEL)) / 2)

/** The screen for the box: as large as the rest of the interface, if the view has the room. */
export function screenOfBox(game: Game, screen: Screen): Screen {
  const { zoom, seen, width, height, panel } = screen
  if (zoom === seen || !game.globals.message_box_state) return enlarged(screen)
  const { columns, rows } = layOut(game, panel > 0)
  const room = Math.min((width - panel) / (columns * TILE), height / (rows * TILE + TOP))
  return enlarged(screen, Math.max(seen, Math.min(zoom, room)))
}

/** Whether the open box is at a place in units. */
export function isInBox(game: Game, screen: Screen, x: number, y: number): boolean {
  if (game.globals.message_box_state !== OPEN) return false
  const box = layOut(game, screen.panel > 0)
  const size = { width: box.columns * TILE, height: box.rows * TILE }
  return isIn({ x: box.x + aside(screen), y: box.y, ...size }, x, y)
}

/** Whether a place in units is on a button of the open box. */
export function isOnButton(game: Game, screen: Screen, x: number, y: number): boolean {
  const right = x - aside(screen)
  return layOut(game, screen.panel > 0).buttons.some(button => isIn(button, right, y))
}

/** Tell the rules where the buttons are, for clicks. They think of a screen of 640 x 480. */
export function placeButtons(game: Game): void {
  const { rules, globals } = game
  const places = rules.address('message_box_places')
  layOut(game, !(globals.session_flags & NO_PANEL)).buttons.forEach((button, i) => {
    const { x, y, width, height } = button
    ;[x, y, x + width, y + height].forEach((edge, j) =>
      rules.data.setInt32(places + 16 * i + 4 * j, edge, true)
    )
  })
}

export const messageBox: Layout = (game, screen) => {
  const { message_box_state: state } = game.globals
  if (state === OPENS || state === CLOSES) return growing(game, screen)
  if (state !== OPEN) return []
  const right = aside(screen)
  const box = layOut(game, screen.panel > 0)
  const items = [...page(box, right)]
  const line = lineHeight(PLAIN)
  box.buttons.forEach((button, i) => {
    const place = { ...button, x: button.x + right }
    items.push(frame(frameRow(game, buttonRow(game, button)), place))
    items.push(centredText(PLAIN, box.labels[i]!, place, place.y + cut((place.height - line) / 2)))
  })
  return items
}

/** Pressed, blinking under the pointer, or normal (004a2560). */
function buttonRow({ rules, globals }: Game, { x, y, width, height }: Box): number {
  const right = rules.data.getInt32(globals.mouse_pointer, true) - x
  const down = rules.data.getInt32(globals.mouse_pointer + 4, true) - y
  if (right < 0 || right > width || down < 0 || down > height) return BUTTON
  if (rules.bytes[globals.keys_down + MOUSE.left] && !rules.bytes[globals.keys_up + MOUSE.left])
    return BUTTON + 1
  return globals.frame_counter & 4 ? BUTTON + 2 : BUTTON
}

/** On its way out of the tab or back into it: only the glass, in whole tiles (00525650). */
function growing(game: Game, screen: Screen): Item[] {
  const { rules, globals } = game
  const { message_box_step: step, message_box_tab: number } = globals
  const steps = rules.bytes[STEPS]!
  const tab = tabBox(screen, messageAt(game, number))
  const { x, y, columns, rows } = layOut(game, screen.panel > 0)
  const way = (from: number, to: number) => from + cut((to - from) / steps) * step
  const size = (from: number, tiles: number) =>
    way(from, tiles * TILE) - (step === steps ? SMALLER : 0)
  const [width, height] = [size(tab.width, columns), size(tab.height, rows)]
  const across = way(tab.x + cut(tab.width / 2), x + aside(screen) + cut((columns * TILE) / 2))
  const down = way(tab.y + cut(tab.height / 2), y + cut((rows * TILE) / 2))
  const [left, top] = [across - cut(width / 2), down - cut(height / 2)]
  const items = glass(left, top, cut(width / TILE), cut(height / TILE))
  return items.map(item => ({ ...item, glide: 'growing' }))
}
