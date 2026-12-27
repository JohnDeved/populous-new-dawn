/** The open panels and their live buttons, as the original keeps them in its memory. */
import { type Game, PLAYING } from '../../../game/game.ts'
import { NO_PANEL } from '../../../game/input.ts'
import type { Records } from '../../../game/names.ts'
import type { Box } from '../items.ts'

export type Button = Records['button']

/** Open panels from back to front: number of the panel as i16, in steps of 6 bytes. */
const ORDER = 0x684220
/** One more than there are, because the first place stays empty. */
const COUNT = 0x684508
const PANELS = 0x68425e
const PANEL_SIZE = 62
/** Fields of a panel. */
const [WAIT, PLACE, SIZE, DRAW, STATE, VISIBLE] = [4, 14, 22, 30, 46, 50]
const [NUMBER, ROW, FIRST_BUTTON] = [56, 58, 60]
/** State of a panel. It opens and closes for some pictures, without buttons and as glass. */
const OPEN = 2
/** Column of `panel_table` with the length of that. */
const STEPS = 4

export const inMission = ({ globals }: Game) => globals.interface_state === PLAYING

/** Visits the panels from back to front, with their addresses. */
export function eachPanel(game: Game, visit: (panel: number, glass: boolean) => void): void {
  if (!inMission(game) || game.globals.session_flags & NO_PANEL) return
  const { data } = game.rules
  for (let i = 1; i < data.getInt16(COUNT, true); i++) {
    const panel = PANELS + PANEL_SIZE * data.getInt16(ORDER + 6 * i, true)
    if (!data.getInt32(panel + STATE, true) || !data.getInt32(panel + VISIBLE, true)) continue
    const row = game.rules.address('panel_table') + PANEL_SIZE * data.getInt16(panel + ROW, true)
    const glass =
      data.getInt32(panel + STATE, true) !== OPEN &&
      data.getInt16(panel + WAIT, true) !== 0 &&
      data.getInt16(row + STEPS, true) !== 0
    visit(panel, glass)
  }
}

/** The buttons of a game by their numbers, so that nobody makes new ones in every tick. */
const known = new WeakMap<Game, Button[]>()

/** Visits the buttons of the open panels from back to front. */
export function eachButton(game: Game, visit: (button: Button) => void): void {
  const { data } = game.rules
  const size = game.sizeOf('button')
  let buttons = known.get(game)
  if (!buttons) known.set(game, (buttons = []))
  eachPanel(game, panel => {
    if (data.getInt32(panel + STATE, true) !== OPEN) return
    const number = data.getInt16(panel + NUMBER, true)
    for (let next = data.getInt16(panel + FIRST_BUTTON, true); next;) {
      const button = (buttons[next] ??= game.view('button', game.globals.buttons + next * size))
      if (button.alive && button.panel === number) visit(button)
      ;({ next } = button)
    }
  })
}

/** Places are parts of the screen, 65536 for all of it. */
export const toX = (place: number) => Math.trunc((place * 640) / 65536)
export const toY = (place: number) => Math.trunc((place * 480 + 240) / 65536)

/** The boxes that were made last, by the addresses of their places, and what they were made from. */
const boxes = new Map<number, { box: Box; from: [number, number, number, number] }>()

/** The same box again while its place stays the same. Nobody may change it. */
function boxAt({ rules }: Game, place: number, size: number): Box {
  const { data } = rules
  const left = data.getInt32(place, true)
  const top = data.getInt32(place + 4, true)
  const right = left + data.getInt32(size, true)
  const bottom = top + data.getInt32(size + 4, true)
  const from = boxes.get(place)?.from
  if (from?.[0] !== left || from[1] !== top || from[2] !== right || from[3] !== bottom) {
    const [x, y] = [toX(left), toY(top)]
    const box = { x, y, width: toX(right) - x, height: toY(bottom) - y }
    boxes.set(place, { box, from: [left, top, right, bottom] })
  }
  return boxes.get(place)!.box
}

export const boxOf = (game: Game, button: Button): Box =>
  boxAt(game, button.draw_place, button.size)
export const clickBoxOf = (game: Game, button: Button): Box =>
  boxAt(game, button.click_place, button.size)
export const panelBox = (game: Game, panel: number): Box => boxAt(game, panel + PLACE, panel + SIZE)
export const drawnBy = ({ rules }: Game, panel: number): number =>
  rules.data.getInt32(panel + DRAW, true)

/** Whether a place of the panel, in parts of the screen, holds a point in units. */
function holds({ rules }: Game, place: number, size: number, x: number, y: number): boolean {
  const { data } = rules
  const right = Math.trunc((x * 65536) / 640) - data.getInt32(place, true)
  const down = Math.trunc((y * 65536) / 480) - data.getInt32(place + 4, true)
  if (right < 0 || down < 0) return false
  return right < data.getInt32(size, true) && down < data.getInt32(size + 4, true)
}

/** Number of the front panel at this place, 0 if there is none. */
export function panelAt(game: Game, x: number, y: number): number {
  const { data } = game.rules
  let front = 0
  eachPanel(game, panel => {
    const open = data.getInt32(panel + STATE, true) === OPEN && drawnBy(game, panel)
    if (open && holds(game, panel + PLACE, panel + SIZE, x, y))
      front = data.getInt16(panel + NUMBER, true)
  })
  return front
}

/** The button at this place, as the original finds it (0044b130): by its click place. */
export function buttonAt(game: Game, x: number, y: number): Button | undefined {
  // What lies behind the front panel gets no click
  const front = panelAt(game, x, y)
  let found: Button | undefined
  eachButton(game, button => {
    if (holds(game, button.click_place, button.size, x, y)) found = button
    else if (button.panel === front && found?.panel !== front) found = undefined
  })
  return found
}
