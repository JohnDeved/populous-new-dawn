/** The credits: headings and names that move up over a dark screen, and begin again at the end. */
import type { Game } from '../../../game/game.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { lineHeight, MENU, PLAIN, widthOf, wrap } from '../fonts.ts'
import { area, type Item, text } from '../items.ts'
import { colour } from '../looks.ts'
import { wordsAt } from '../messages/words.ts'

/** `interface_state`, and `interface_state_3` while it runs. */
const [CREDITS, RUNS] = [12, 3]
/** Free lines of the screen above a heading. */
const ABOVE_HEADING = 30
/** A line higher than this is not drawn any more. */
const GONE = -21

/** Calls `write` for each line from the top, until one is below the screen. */
function eachLine(
  game: Game,
  height: number,
  write: (font: string, words: string, y: number, number: number) => void
): void {
  // On a higher screen everything stands lower, so the names still come from below
  let y = game.globals.credits_y + height - HEIGHT
  let number = 0
  const lines = (font: string, words: string) => {
    for (const line of wrap(font, words, WIDTH)) {
      if (y > GONE) write(font, line, y, number)
      number++
      y += lineHeight(font)
    }
  }
  for (let at = game.globals.credits; at && y < height;) {
    const { heading, name, next } = game.view('credit', at)
    if (heading) {
      y += ABOVE_HEADING
      lines(MENU, game.text(heading))
    }
    if (name) lines(PLAIN, wordsAt(game, name))
    at = next
  }
}

/** 004a96f0 */
export const credits: Layout = (game, screen) => {
  const { interface_state, interface_state_3 } = game.globals
  if (interface_state !== CREDITS || interface_state_3 !== RUNS) return []
  const [width, height] = [Math.floor(screen.width), Math.floor(screen.height)]
  const items: Item[] = [
    area(colour(game, 'dark'), { x: 0, y: 0, width: width + 1, height: height + 1 }),
  ]
  eachLine(game, height, (font, words, y, number) => {
    const x = (width - widthOf(font, words)) >> 1
    items.push(text(font, words, x, y, { glide: `line ${number}` }))
  })
  return items
}

/** After each step: when the last line has gone, the first one comes from below again. */
export function repeatCredits(game: Game, screen: Pick<Screen, 'height'> | undefined): void {
  // The first line still waits below the screen
  if (game.globals.credits_y >= HEIGHT) return
  let some = false
  eachLine(game, Math.floor(screen?.height ?? HEIGHT), () => (some = true))
  if (!some) game.globals.credits_y = HEIGHT + 1
}
