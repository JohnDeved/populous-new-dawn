/**
 * The button for the full screen: the corners of a screen. In the menus before a game it looks like a
 * row of them, for fingers with a word, for the mouse with word and key while it is on it. And how an
 * iPhone gets there, which has no full screen for pages.
 */
import type { Screen } from '../../parts.ts'
import { HEIGHT } from '../../screen.ts'
import { lineHeight, PLAIN, widthOf, wrap } from '../fonts.ts'
import { area, type Box, type Item, outline, text } from '../items.ts'

const [WORD, WORD_AND_KEY] = ['Full Screen', 'Full Screen (F)']
const ADVICE = 'To fill the screen, tap Share and then Add to Home Screen.'
/** Golden, because the corner of the wall is dark. */
const [FONT, LARGE_FONT] = ['felo20we', 'felo33we']
const [LIT_FONT, LARGE_LIT_FONT] = ['fehi20we', 'fehi33we']
/** Side of the button for a mouse. */
const MENU_SIDE = 32
/** Of the corners. */
const [ICON, LARGE_ICON] = [16, 24]
/** From light to dark, as the letters of these menus. */
const GOLD = ['#f8e078', '#e8b830', '#b88010', '#805008'] as const
const [SHADOW, DARK] = ['#000000', { opacity: 0.6 }]
/** From the word to the corners. */
const GAP = 8
/** Width of the lines of the advice, and the way to its frame. */
const [LINE, EDGE] = [250, 8]

/** A phone that stands upright has room above the page, and there all is smaller. */
const isLarge = ({ height }: Screen) => height > 1.5 * HEIGHT

/** The words beside the corners, if they show. */
function wordsOf(screen: Screen): [font: string, words: string] | undefined {
  const [plain, lit] = isLarge(screen) ? [LARGE_FONT, LARGE_LIT_FONT] : [FONT, LIT_FONT]
  // Once the page has moved, the word would lie on one of its rows
  if (screen.fingers) return screen.above ? undefined : [plain, WORD]
  return screen.full === 'lit' ? [lit, WORD_AND_KEY] : undefined
}

/** Where it is with its words, in the upper right corner. For fingers `side` is as wide as one. */
export function fullButton(screen: Screen, side = MENU_SIDE, gap = 0): Box {
  const { edges } = screen
  const icon = isLarge(screen) ? LARGE_ICON : ICON
  const words = wordsOf(screen)
  const width = words ? widthOf(...words) + GAP + ((side + icon) >> 1) : side
  const x = Math.floor(screen.width) - edges.right - gap - width
  return { x, y: edges.top + gap, width, height: side }
}

/** They fill the box. */
export function* corners(
  { x, y, width: size }: Box,
  colours: readonly string[] = GOLD
): Generator<Item> {
  const [thick, long] = [Math.max(2, size >> 3), Math.ceil(size / 3)]
  for (const [low, down] of [0, size - thick].entries())
    for (const right of [0, 1]) {
      const [light, dark] = low ? colours.slice(-2) : colours
      const bar = { x: x + right * (size - long), y: y + down, width: long, height: thick }
      yield area(low ? dark! : light!, bar)
      const upright = { x: x + right * (size - thick), y: y + (low ? size - long : thick) }
      yield area(low ? light! : dark!, { ...upright, width: thick, height: long - thick })
    }
}

export function* fullInMenus({ x, y, width, height }: Box, screen: Screen): Generator<Item> {
  const size = isLarge(screen) ? LARGE_ICON : ICON
  const inner = (height - size) >> 1
  const at = { x: x + width - inner - size, y: y + inner, width: size, height: size }
  for (const item of corners({ ...at, x: at.x + 2, y: at.y + 2 }, [SHADOW, SHADOW]))
    yield { ...item, ...DARK }
  yield* corners(at)
  const words = wordsOf(screen)
  if (!words) return
  const row = y + ((height - lineHeight(words[0])) >> 1)
  yield text(...words, x + 2, row + 2, { shape_only: true, colour: SHADOW, ...DARK })
  yield text(...words, x, row)
}

/** Below the button. */
export function* advice(button: Box, screen: Screen, inMenus: boolean): Generator<Item> {
  const font = inMenus ? FONT : PLAIN
  const right = Math.floor(screen.width) - screen.edges.right - EDGE
  const lines = wrap(font, ADVICE, Math.min(LINE, right - 4 * EDGE))
  const [width, step] = [Math.max(...lines.map(line => widthOf(font, line))), lineHeight(font) + 2]
  const box = {
    x: right - width - 2 * EDGE,
    y: button.y + button.height + EDGE,
    width: width + 2 * EDGE,
    height: lines.length * step + 2 * EDGE,
  }
  yield area(SHADOW, box, { opacity: 0.75 })
  yield* outline(GOLD[1], box)
  for (const [i, line] of lines.entries())
    yield text(font, line, box.x + EDGE, box.y + EDGE + i * step)
}
