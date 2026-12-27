/** Lines of text over the picture: status, questions, the end of a mission, the clock. */
import type { Game } from '../../../game/game.ts'
import type { Layout, Screen } from '../../parts.ts'
import { lineHeight, PLAIN, widthOf } from '../fonts.ts'
import { type Item, text } from '../items.ts'

/** `level_flags_1`: the input is locked, the statistics are open. */
const [LOCKED, STATISTICS_OPEN] = [0x10000000, 0x20]
/** Bits of `input_lock_owners`: a script or the end of a mission leads the camera. */
const LED = 0xce
/** Bit of `demo_flags`: only its own line shows. */
const DEMO = 4
const ROLLING_DEMO = 334
/** `status_flags`: a note for some pictures, the line of the pause, at the left edge. */
const [NOTE, PAUSE, LEFT] = [1, 2, 4]
/** `kind` of a line: it blinks, or does not show the messages of players. */
const [BLINKS, NOT_FROM_PLAYERS] = [1, 2]
const NOBODY = -1
/** The line of the script stands right at the edge, all others so far from it. */
const EDGE = 2
/** Names of the players, 32 bytes each. */
const NAMES = 0x894da6
const FLYBY_MODE = 271

/** `hover_blink` has neighbours that turn on and off after other numbers of turns. */
export const [EVERY_TWO, EVERY_THREE, EVERY_FOUR, EVERY_SIX] = [0, 1, 2, 4]
export const blink = ({ rules }: Game, which: number) =>
  Boolean(rules.bytes[rules.address('hover_blink') + which])

const bottom = ({ height }: Screen) => Math.floor(height) - lineHeight(PLAIN)

/** In the lower right corner: "Paused", "Flyby mode" or a short note. */
export const status: Layout = (game, screen) => {
  const { demo_flags, level_flags_1, input_lock_owners, status_flags, status_line, pause_line } =
    game.globals
  const line = (words: string, edge: number): Item[] => {
    const right = Math.floor(screen.width) - edge - widthOf(PLAIN, words)
    return [text(PLAIN, words, edge && status_flags & LEFT ? 0 : right, bottom(screen))]
  }
  if (demo_flags & DEMO) return []
  if (level_flags_1 & LOCKED && !(status_flags & NOTE) && input_lock_owners & LED)
    return line(game.text(FLYBY_MODE), 0)
  if (!(status_flags & (NOTE | PAUSE))) return []
  const shown = game.view('status_line', status_flags & NOTE ? status_line : pause_line)
  if (shown.kind & NOT_FROM_PLAYERS && shown.tribe !== NOBODY) return []
  if (shown.kind & BLINKS && blink(game, EVERY_TWO)) return []
  const from = shown.tribe === NOBODY ? '' : `[${game.words(NAMES + 32 * shown.tribe)}]`
  return line(from + game.words(shown.text), EDGE)
}

/** Bit of `game_flags` */
const ARMAGEDDON = 2
const ARMAGEDDON_TEXT = 272

/** It blinks in the lower left corner until the end (00522570). */
export const armageddon: Layout = (game, screen) =>
  game.state.game_flags & ARMAGEDDON && blink(game, EVERY_THREE)
    ? [text(PLAIN, game.text(ARMAGEDDON_TEXT), 0, bottom(screen))]
    : []

/** Bit of `session_flags`: a question waits for yes or no. */
const ASKS = 0x80000000
/** Which question it is, a byte: restart, quick load, quick save. */
const QUESTION = 0x89ce5a
const QUESTIONS = [0, 251, 229, 230]
const SURE = 252

export const question: Layout = (game, screen) => {
  if (!(game.globals.session_flags & ASKS) || !blink(game, EVERY_FOUR)) return []
  const asked = game.text(QUESTIONS[game.rules.bytes[QUESTION]!] ?? 0)
  return [text(PLAIN, `${asked}. ${game.text(SURE)}`, 2, bottom(screen))]
}

/** Bits of `session_flags` */
const [WON, LOST] = [0x2000000, 0x4000000]
const [LEVEL_COMPLETE, LEVEL_FAILED, PRESS_SPACE] = [248, 249, 250]

/** "Level Complete", "Press Space Bar". */
export const resultLine: Layout = (game, screen) => {
  const { session_flags, level_flags_1, demo_flags } = game.globals
  if (!(session_flags & (WON | LOST)) || level_flags_1 & STATISTICS_OPEN) return []
  if (demo_flags & DEMO || !blink(game, EVERY_SIX)) return []
  const y = Math.floor((bottom(screen) * 7) / 8)
  const view = Math.floor(screen.width) - screen.panel
  return [session_flags & WON ? LEVEL_COMPLETE : LEVEL_FAILED, PRESS_SPACE].map((number, i) => {
    const words = game.text(number)
    const x = screen.panel + Math.trunc((view - widthOf(PLAIN, words)) / 2)
    return text(PLAIN, words, x, y + i * lineHeight(PLAIN))
  })
}

/** It blinks in the lower right corner (004b4260). */
export const demo: Layout = (game, screen) => {
  if (!(game.globals.demo_flags & DEMO) || !blink(game, EVERY_FOUR)) return []
  const words = game.text(ROLLING_DEMO)
  return [text(PLAIN, words, Math.floor(screen.width) - widthOf(PLAIN, words), bottom(screen))]
}

/** Bit of `countdown_flags` */
const SHOWS = 2

const twoDigits = (number: number) => String(number).padStart(2, '0')

/** Time that is left, in the upper right corner. */
export const countdown: Layout = (game, screen) => {
  const { countdown_flags, countdown_turns } = game.state
  const { level_flags_1, turns_per_second } = game.globals
  if (!(countdown_flags & SHOWS) || level_flags_1 & STATISTICS_OPEN) return []
  const seconds = Math.trunc(countdown_turns / turns_per_second)
  const words = `${twoDigits(Math.trunc(seconds / 60))}:${twoDigits(seconds % 60)}`
  const x = Math.floor(screen.width) - widthOf(PLAIN, `${words}0`)
  return [text(PLAIN, words, x, lineHeight(PLAIN) >> 1)]
}
