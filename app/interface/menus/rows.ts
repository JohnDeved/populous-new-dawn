/**
 * Where everything of a menu stands, from the tables of the original (0045b6e0). The menus before a
 * game, on the star map and over the game share this. Each chooses its own fonts and colours.
 */
import type { Game } from '../../../bridge/game.ts'
import type { Pointed } from '../../../bridge/input.ts'
import type { Records } from '../../../bridge/names.ts'
import { MOUSE_MODE, MULTIPLAYER, OPTIONS } from '../../../bridge/situation.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { ENDS, widthOf } from '../fonts.ts'
import { type Box, TILE } from '../items.ts'
import { pictureOf } from '../pictures.ts'

/** How a text looks: as it is, chosen or under the pointer, a heading, or not available. */
/** `column`: heads of columns. `off`: a row that does nothing now. */
export type State = 'plain' | 'lit' | 'heading' | 'column' | 'off'
/** Font of a text by its size, 1 small or 2 large. */
export type FontOf = (size: number, state: State) => string

interface Words extends Box {
  kind: 'text'
  row: number
  text: string
  font: string
  state: State
  /** Entry of a list, counted from the top one of the box, or one of its arrows. */
  entry?: NonNullable<Pointed['entryOfList']>
  /** What takes a click, if that is not the text itself. */
  area?: Box
}
interface List extends Box {
  kind: 'box'
  row: number
  columns: number
  rows: number
}
export type Part = Words | List

/** `menu_row.kind` */
const [HEADING, LINE, OPENS, BUTTON, LIST] = [2, 3, 4, 5, 6]
/** Bits of `flags` of a row: it is not shown, it does nothing now. */
const [HIDDEN, GREY] = [2, 0x10]
/** Of a list: names are typed into it, empty places say so, it has arrows. */
const [TYPED, TELLS_EMPTY, SCROLLS] = [0x10, 0x20, 0x80]
/** Numbers of texts. */
const EMPTY = 345
/** Inner edge of the boxes of lists. */
const EDGE = 6
/** Letters that fit into the original's buffers. */
const ROOM = 256
const CARET = '_'
/** Largest width and height of the letters of a font. */
const tallest = new Map<string, { width: number; height: number }>()

/** What the original asks for the size of a font. */
function sizeOf(font: string) {
  let size = tallest.get(font)
  if (!size) {
    size = { width: 0, height: 0 }
    for (let i = 0; i < 224; i++) {
      const { width, height } = pictureOf(font, i)
      size.width = Math.max(size.width, width)
      size.height = Math.max(size.height, height)
    }
    if (size.width) tallest.set(font, size)
  }
  return size
}

const heightOf = (font: string, text: string) => {
  let height = 0
  for (let i = 0; i < text.length; i++)
    height = Math.max(height, pictureOf(font, text.charCodeAt(i) - 32).height)
  return height
}

/** A place in 1/65536 of the screen, counted from its start, middle or end. */
const along = (place: number, from: number, size: number) =>
  Math.floor((place * size) / 65536) + (from === 1 ? size / 2 : from === 2 ? size - 1 : 0)
/** Way back from a place to the start of something that has its start, middle or end there. */
const back = (align: number, size: number) => (align === 1 ? size >> 1 : align === 2 ? size : 0)

/** The fields that say where a row stands. */
type Placed = Record<'x' | 'y' | 'from_x' | 'from_y' | 'align_x' | 'align_y', number>
const place = (row: Placed, width: number, height: number, y = row.y): Box => ({
  x: along(row.x, row.from_x, WIDTH) - back(row.align_x, width),
  y: along(y, row.from_y, HEIGHT) - back(row.align_y, height),
  width,
  height,
})

/** As much of a text as fits, from its start or, while it is typed, from its end (004feda0, 004fecd0). */
function cut(font: string, text: string, limit: number, fromEnd = false): string {
  let width = sizeOf(font).width
  let count = 0
  for (; count < Math.min(text.length, ROOM) && width < limit; count++) {
    const at = fromEnd ? text.length - 1 - count : count
    width += widthOf(font, text[at]!)
  }
  return fromEnd ? text.slice(text.length - count) : text.slice(0, count)
}

/** Lines of a heading (004febc0). The character at the end of one is lost. */
function* linesOf(font: string, text: string, limit: number): Generator<string> {
  for (let at = 0; ;) {
    let [width, end] = [sizeOf(font).width, -1]
    let to = at
    for (; to < text.length && width < limit && to - at < ROOM; to++) {
      width += widthOf(font, text[to]!)
      if (ENDS.includes(text[to]!)) end = to
    }
    if (to === text.length) return yield text.slice(at)
    yield text.slice(at, end < 0 ? to : end)
    at = end < 0 ? to : end + 1
  }
}

/** Whether the original finds the pointer in a box: its left and top edge do not count. */
export const holds = ({ x, y, width, height }: Box, atX: number, atY: number) =>
  x < atX && atX <= x + width && y < atY && atY <= y + height

/** How far the next rows are from the end of a heading that places them (004c5c30, 004c5b20). */
function below({ engine }: Game, placed: number): number[] {
  if (placed === engine.address('place_startup_lines')) return [10]
  return placed === engine.address('place_question_rows') ? [0, 30] : []
}

/** Menus that nobody draws: a window of ours lies there, see app/windows/settings and app/windows/match. */
export const ownMenus = new Set([MULTIPLAYER, OPTIONS])

/** All that a menu shows, from back to front. The pointer lights up what it is on. */
export function* partsOf(game: Game, number: number, fontOf: FontOf): Generator<Part> {
  if (ownMenus.has(number)) return
  const { globals, engine } = game
  const { data } = engine
  const { rows, row_count: count, chosen, list: tab } = game.list('menus', 'menu')[number]!
  const mouse = (globals.menu_flags & MOUSE_MODE) !== 0
  const { menu_pointer_x: x, menu_pointer_y: y } = globals
  const pointed = (box: Box) => mouse && holds(box, x, y)
  /** Rows that begin below the last line of a heading. */
  const moved = new Map<number, number>()

  for (let row = 0; row < count; row++) {
    const { kind, item: at } = game.view('menu_row', rows + 8 * row)
    const byKeys = !mouse && tab === -1 && chosen === row
    if (data.getUint32(at, true) & HIDDEN) continue

    if (kind === HEADING) {
      const heading = game.view('menu_heading', at)
      const state = heading.style === 1 ? 'lit' : heading.style === 3 ? 'column' : 'heading'
      const font = fontOf(heading.size, state)
      const middle = along(heading.x, heading.from_x, WIDTH)
      let top = along(moved.get(row) ?? heading.y, heading.from_y, HEIGHT)
      for (const text of linesOf(font, game.text(heading.text), heading.room)) {
        const [width, height] = [widthOf(font, text), heightOf(font, text)]
        const left = middle - back(heading.align_x, width)
        yield { kind: 'text', row, text, font, state, x: left, y: top, width, height }
        top += heading.line_height
      }
      for (const [step, distance] of below(game, heading.placed).entries())
        moved.set(row + 1 + step, Math.floor(((top + distance) * 65536) / HEIGHT))
    } else if (kind === LINE) {
      const line = game.view('menu_line', at)
      const font = fontOf(line.size, 'heading')
      const text = cut(font, game.words(line.words), WIDTH)
      const box = place(line, widthOf(font, text), heightOf(font, text))
      yield { kind: 'text', row, text, font, state: 'heading', ...box }
    } else if (kind === OPENS || kind === BUTTON) {
      const button = game.view('menu_button', at)
      const text = game.text(button.text)
      const plain = fontOf(button.size, 'plain')
      const box = place(button, widthOf(plain, text), heightOf(plain, text), moved.get(row))
      let state: State = byKeys || pointed(box) ? 'lit' : 'plain'
      if (button.flags & GREY) state = 'off'
      yield { kind: 'text', row, text, font: fontOf(button.size, state), state, ...box }
    } else if (kind === LIST) {
      yield* listParts(game, row, game.view('menu_list', at), fontOf, pointed, chosen === row)
    }
  }
}

function* listParts(
  game: Game,
  row: number,
  list: Records['menu_list'],
  fontOf: FontOf,
  pointed: (box: Box) => boolean,
  /** The row counts for the keys. */
  isChosen: boolean
): Generator<Part> {
  const { globals } = game
  const { columns, rows, first, count, flags, size } = list
  const box = place(list, columns * TILE, rows * TILE)
  yield { kind: 'box', row, ...box, columns, rows }

  const line = Math.trunc((box.height - 2 * EDGE) / list.shown)
  const x = box.x + (list.align_text === 0 ? EDGE : list.align_text === 2 ? -EDGE : 0)
  const end = box.x + box.width - TILE
  const plain = fontOf(size, 'plain')
  const { height: highest } = sizeOf(plain)
  const caret = widthOf(plain, CARET)
  let y = box.y + EDGE + (line >> 1) - (highest >> 1)
  const bytes = game.sizeOf('menu_entry')
  for (let i = 0; i < Math.min(count, list.shown); i++, y += line) {
    const at = list.entries + bytes * (first + i)
    const typed = globals.typed_text === at
    let text = game.words(at)
    if (flags & TYPED) text = cut(plain, text, box.width - 2 * EDGE - caret, true)
    else text = cut(plain, text, box.width - 2 * EDGE)
    if (!text && !typed && flags & TELLS_EMPTY) text = game.text(EMPTY)
    const isLit = typed || (first + i === list.chosen && (isChosen || !(flags & TYPED)))
    const state = isLit ? 'lit' : 'plain'
    const words = { kind: 'text', row, font: fontOf(size, state), state, entry: i, y } as const
    const height = heightOf(plain, text)
    const area = { x, y, width: end - x, height }
    const width = widthOf(plain, text)
    // Without a text there is nothing to click
    if (text) yield { ...words, text, x, width, height, area }
    if (typed && globals.list_caret_on)
      yield { ...words, text: CARET, x: x + width, width: caret, height: heightOf(plain, CARET) }
  }
  if (!(flags & SCROLLS) || list.shown >= count) return
  for (const [entry, text, top] of [
    ['up', '^', box.y + 3],
    ['down', 'v', box.y + box.height - 22],
  ] as const) {
    const arrow = { x: end, y: top, width: widthOf(plain, text), height: heightOf(plain, text) }
    const state = pointed(arrow) ? 'lit' : 'plain'
    yield { kind: 'text', row, text, font: fontOf(size, state), state, entry, ...arrow }
  }
}

/** A click on this row of the open menu can do something. */
export function isButton(game: Game, row: number): boolean {
  const { rows } = game.list('menus', 'menu')[game.globals.menu]!
  const { kind } = game.view('menu_row', rows + 8 * row)
  return kind !== HEADING && kind !== LINE
}

/** The lists of the open menu that are shown. */
function* listsOf(game: Game): Generator<Records['menu_list']> {
  const { rows, row_count: count } = game.list('menus', 'menu')[game.globals.menu]!
  for (let row = 0; row < count; row++) {
    const { kind, item } = game.view('menu_row', rows + 8 * row)
    if (kind !== LIST) continue
    const list = game.view('menu_list', item)
    if (!(list.flags & HIDDEN)) yield list
  }
}

/**
 * Moves the list of the open menu by so many entries, as its arrows do. A name that is typed stays in
 * its place. False: no list has more entries than it shows.
 */
export function scrollList(game: Game, by: number): boolean {
  for (const list of listsOf(game)) {
    const last = list.count - list.shown
    if (!(list.flags & SCROLLS) || last <= 0) continue
    if (!game.globals.typed_text) list.first = Math.min(Math.max(list.first + by, 0), last)
    return true
  }
  return false
}

/** Where the name stands that is typed now, in rows of the page. */
export function typedAt(game: Game): number | undefined {
  const { typed_text: typed } = game.globals
  if (!typed) return undefined
  for (const list of listsOf(game)) {
    const line = (typed - list.entries) / game.sizeOf('menu_entry') - list.first
    if (line < 0 || line >= list.shown) continue
    const { y, height } = place(list, list.columns * TILE, list.rows * TILE)
    return y + EDGE + line * Math.trunc((height - 2 * EDGE) / list.shown)
  }
  return undefined
}

/** What of a menu is at a place of the original's screen, for `Game.point`. */
export function under(
  parts: Iterable<Part>,
  x: number,
  y: number
): Pick<Pointed, 'row' | 'entryOfList'> {
  let found = {}
  for (const part of parts) {
    if (part.kind === 'box' || part.state === 'column' || part.state === 'off') continue
    const { row, entry } = part
    if (holds(part.area ?? part, x, y))
      found = { row, ...(entry !== undefined && { entryOfList: entry }) }
  }
  return found
}
