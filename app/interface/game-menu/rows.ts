/** The rows of the open menu as they stand on the screen of 640 x 480 (0045b6e0). */
import type { Game } from '../../../game/game.ts'
import { lineHeight, MENU, PLAIN, widthOf } from '../fonts.ts'
import { type Box, isIn, TILE } from '../items.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { pictureOf } from '../pictures.ts'
import { wordsAt } from '../messages/words.ts'

/** `menu_row.kind` */
const [HEADING, OPENS_MENU, BUTTON, LIST, VALUE_BUTTON, CHOICE, ON_OFF, SLIDER] = [
  2, 4, 5, 6, 8, 10, 11, 13,
]
const ROW = 8
/** `menu_item.flags`. The last one says of a slider that it is held, and of a list that it can be typed into. */
const [HIDDEN, GREY] = [2, 0x10]
const [HELD, TYPED] = [0x10, 0x10]
/** `menu_list.flags`: places without a name say so. */
const EMPTY_SHOWS = 0x20
/** Number of the text "(Empty)". */
const EMPTY = 345
/** Bit of `menu_flags`: the pointer chooses, not the cursor keys. */
const BY_MOUSE = 0x20
/** What the value of an on-off row is called, by `texts`: the text for off and for on. */
const SWITCH: Record<number, [off: number, on: number]> = {
  1: [236, 235],
  2: [234, 233],
  3: [266, 265],
}
/** From the frame of a list to its entries. */
const MARGIN = 6
/** Half of the highest letter of the small font, and its widest one. */
const [HALF, WIDEST] = [10, 19]
/** Free at the right end of an entry. */
const RIGHT = 16
/** Where an item keeps the place of its text. For a slider that is its knob. */
const X = 0x10

const WHOLE = 0x10000
const SLIDER_FILE = 'igmslidr'
const [BAR, KNOB] = [0, 1]

/** How a text is shown. */
export type Look = 'plain' | 'lit' | 'heading' | 'grey'

/** A text in the menu. */
export interface MenuText extends Box {
  kind: 'text'
  row: number
  words: string
  /** The small font, for lists. */
  small: boolean
  look: Look
  /** Of a list: the number of the entry. It takes clicks up to the right end of the box. */
  entry?: { number: number; right: number }
}
/** The bar of a slider and its knob. */
export interface MenuSlider extends Box {
  kind: 'slider'
  row: number
  knob: Box
  held: boolean
  /** The knob is held or under the pointer. */
  lit: boolean
}
/** The box behind a list, in tiles. */
export interface MenuBox extends Box {
  kind: 'box'
  row: number
  columns: number
  rows: number
}
export type Shown = MenuText | MenuSlider | MenuBox

/** A part of the screen in 1/65536. */
const across = (part: number) => (part * WIDTH) >> 16
const down = (part: number) => (part * HEIGHT) >> 16

/** As much of a text as fits, from its start or, if it can be typed, from its end. */
function fitted(words: string, room: number, end = false): string {
  let count = 0
  const part = () => (end ? words.slice(words.length - count) : words.slice(0, count))
  while (count < words.length && widthOf(PLAIN, part()) + WIDEST < room) count++
  return part()
}

function textIn(
  row: number,
  words: string,
  x: number,
  y: number,
  look: Look,
  small = false
): MenuText {
  const font = small ? PLAIN : MENU
  const [width, height] = [widthOf(font, words), lineHeight(font)]
  return { kind: 'text', row, words, x, y, width, height, small, look }
}

/** The rows of the menu that is open, from back to front. */
export function menuRows(game: Game): Shown[] {
  const { globals, view } = game
  const { row_count: count, rows, chosen, list } = game.list('menus', 'menu')[globals.menu]!
  const byMouse = Boolean(globals.menu_flags & BY_MOUSE)
  const shown: Shown[] = []
  const { menu_pointer_x, menu_pointer_y, slider_held } = globals
  const pointed = (box: Box) => !slider_held && covers(box, menu_pointer_x, menu_pointer_y)

  for (let row = 0; row < count; row++) {
    const { kind, item: address } = view('menu_row', rows + ROW * row)
    const item = view('menu_item', address)
    if (item.flags & HIDDEN) continue
    const byKeys = !byMouse && list === -1 && row === chosen

    const centred = (words: string, x: number, y: number, look: Look) => {
      const left = (WIDTH >> 1) + across(x) - (widthOf(MENU, words) >> 1)
      const text = textIn(row, words, left, down(y), look)
      if (look === 'plain' && (byMouse ? pointed(text) : byKeys)) text.look = 'lit'
      shown.push(text)
    }
    const line = (words: string, look: Look = 'plain') =>
      centred(words, game.rules.data.getInt32(address + X, true), item.y, look)
    const choice = (value: string) => {
      const grey = item.flags & GREY && kind !== VALUE_BUTTON
      line(`${game.text(item.text)} : <${value}>`, grey ? 'grey' : 'plain')
    }

    if (kind === HEADING) {
      const { x, y, text } = view('menu_heading', address)
      centred(game.text(text), x, y, 'heading')
    } else if (kind === OPENS_MENU || kind === BUTTON) {
      line(game.text(item.text))
    } else if (kind === VALUE_BUTTON) {
      choice(item.value ? wordsAt(game, item.value) : '')
    } else if (kind === CHOICE) {
      choice(game.text(game.rules.data.getInt32(item.texts + 4 * item.choice, true)))
    } else if (kind === ON_OFF) {
      choice(game.text(SWITCH[item.texts]?.[item.value ? 1 : 0] ?? 0))
    } else if (kind === SLIDER) {
      const held = byMouse ? Boolean(item.flags & HELD) : byKeys
      const slider = sliderIn(row, down(item.slider_y), item.position)
      shown.push({ ...slider, held, lit: held || (byMouse && pointed(slider.knob)) })
    } else if (kind === LIST) {
      shown.push(...listIn(game, row, address, row === chosen))
    }
  }
  return shown
}

function sliderIn(row: number, y: number, position: number) {
  const [bar, knob] = [pictureOf(SLIDER_FILE, BAR), pictureOf(SLIDER_FILE, KNOB)]
  const x = (WIDTH >> 1) - (bar.width >> 1)
  const at = Math.min(Math.max(position, 0), WHOLE)
  const left = x + (((bar.width - knob.width) * at) >> 16)
  const { width, height } = bar
  return {
    kind: 'slider' as const,
    row,
    x,
    y,
    width,
    height,
    knob: { x: left, y, width: knob.width, height: knob.height },
  }
}

function listIn(game: Game, row: number, address: number, isChosen: boolean): Shown[] {
  const { globals, view } = game
  const item = view('menu_list', address)
  const { flags, count, entries, chosen, columns, rows, shown, first } = item
  const [width, height] = [columns * TILE, rows * TILE]
  const x = (WIDTH >> 1) + across(item.x) - (width >> 1)
  const y = down(item.y)
  const parts: Shown[] = [{ kind: 'box', row, x, y, width, height, columns, rows }]
  const step = Math.trunc((height - 2 * MARGIN) / shown)
  const room = width - 2 * MARGIN
  for (let place = 0; place < Math.min(shown, count); place++) {
    const entry = entries + game.sizeOf('menu_entry') * (first + place)
    const typed = Boolean(flags & TYPED) && entry === globals.typed_text
    const isPicked = first + place === chosen && (isChosen || !(flags & TYPED))
    const look = typed || isPicked ? 'lit' : 'plain'
    const [left, top] = [x + MARGIN, y + MARGIN + (step >> 1) - HALF + place * step]
    let words = wordsAt(game, entry)
    if (!words && flags & EMPTY_SHOWS && !typed) words = game.text(EMPTY)
    const caret = widthOf(PLAIN, CARET)
    words = flags & TYPED ? fitted(words, room - caret, true) : fitted(words, room)
    const text = textIn(row, words, left, top, look, true)
    text.entry = { number: first + place, right: x + width - RIGHT }
    if (words) parts.push(text)
    if (typed && globals.list_caret_on)
      parts.push(textIn(row, CARET, left + text.width, top, look, true))
  }
  return parts
}
const CARET = '_'

/** The original counts from the pixel behind the left and upper edge. */
export const covers = (box: Box, x: number, y: number): boolean => isIn(box, x - 1, y - 1)

/** The row at a place, whether that is the knob of its slider, and the entry of a list. */
export function rowAt(
  rows: readonly Shown[],
  x: number,
  y: number
): { row: number; handle?: boolean; entry?: number } | undefined {
  for (const part of rows) {
    const { row } = part
    if (part.kind === 'slider' && covers(part.knob, x, y)) return { row, handle: true }
    const entry = part.kind === 'text' ? part.entry : undefined
    const width = entry ? entry.right - part.x : part.width
    if (part.kind !== 'box' && covers({ ...part, width }, x, y))
      return entry ? { row, entry: entry.number } : { row }
  }
  return undefined
}
