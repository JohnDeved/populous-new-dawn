/**
 * Where everything of a menu stands, from the tables of the original (0045b6e0). The menus before a
 * game, on the star map and over the game share this. Each chooses its own fonts and colours.
 */
import type { Game } from '../../../game/game.ts'
import type { Pointed } from '../../../game/input.ts'
import type { Records } from '../../../game/names.ts'
import { widthOf } from '../fonts.ts'
import { type Box, TILE } from '../items.ts'
import { pictureOf } from '../pictures.ts'

/** How a text looks: as it is, chosen or under the pointer, a heading, or not available. */
export type State = 'plain' | 'lit' | 'heading' | 'off'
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
interface Slider extends Box {
  kind: 'slider'
  row: number
  handle: Box
  held: boolean
  lit: boolean
}
export type Part = Words | List | Slider

/** `menu_row.kind` */
const [HEADING, LINE, OPENS, BUTTON, LIST] = [2, 3, 4, 5, 6]
const [VALUE_BUTTON, CHOICE, ON_OFF, SLIDER] = [8, 10, 11, 13]
/** Bits of `flags` of a row: it is not shown, it does nothing now, or an empty place says so. */
const [HIDDEN, GREY, TELLS_EMPTY, NUMBERS, SCROLLS] = [2, 0x10, 0x20, 0x20, 0x80]
/** Bit of `flags` of a list: names are typed into it. */
const TYPED = 0x10
/** Bit of `menu_flags`: the pointer counts, not the cursor keys. */
const MOUSE_MODE = 0x20
/** Numbers of texts. */
const EMPTY = 345
/** Texts for on and off, by the kind of the row. */
const SWITCHES: Record<number, [on: number, off: number]> = {
  1: [235, 236],
  2: [233, 234],
  3: [265, 266],
}
/** Of the original's screen. */
const [WIDTH, HEIGHT] = [640, 480]
/** Inner edge of the boxes of lists. */
const EDGE = 6
/** Letters that fit into the original's buffers. */
const ROOM = 256
const CARET = '_'
/** From the start of an entry to what stands behind a tab in it: the key on our page of keys. */
const COLUMN = 300
/** The slider over a game. The one before a game is as large, but only there in memory. */
const SLIDER_FILE = 'igmslidr'
/** Characters where a line can end. That character is lost. */
const ENDS = ' -,.:;'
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

/** Lines of a heading (004febc0). */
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

/** A text in UTF-16, ended by 0. */
export function wordsAt({ rules: { data } }: Game, at: number): string {
  let text = ''
  for (let code; at && (code = data.getUint16(at, true)); at += 2) text += String.fromCharCode(code)
  return text
}

/** Anchors of a row: two numbers of 16 bits each. */
const pair = (both: number) => [both & 0xffff, both >> 16] as const

/** Whether the original finds the pointer in a box: its left and top edge do not count. */
const holds = ({ x, y, width, height }: Box, atX: number, atY: number) =>
  x < atX && atX <= x + width && y < atY && atY <= y + height

/** How far the next rows are from the end of a heading that places them (004c5c30, 004c5b20). */
function below({ rules }: Game, placed: number): number[] {
  if (placed === rules.address('place_startup_lines')) return [10]
  return placed === rules.address('place_question_rows') ? [0, 30] : []
}

/** All that a menu shows, from back to front. The pointer lights up what it is on. */
export function* partsOf(game: Game, number: number, fontOf: FontOf): Generator<Part> {
  const { globals, rules } = game
  const { data } = rules
  const { rows, row_count: count, chosen, list: tab } = game.list('menus', 'menu')[number]!
  const mouse = (globals.menu_flags & MOUSE_MODE) !== 0
  const { menu_pointer_x: x, menu_pointer_y: y, slider_held: held } = globals
  const pointed = (box: Box) => mouse && !held && holds(box, x, y)
  /** Rows that begin below the last line of a heading. */
  const moved = new Map<number, number>()

  for (let row = 0; row < count; row++) {
    const { kind, item: at } = game.view('menu_row', rows + 8 * row)
    const byKeys = !mouse && tab === -1 && chosen === row
    if (data.getUint32(at, true) & HIDDEN) continue

    if (kind === HEADING) {
      const heading = game.view('menu_heading', at)
      const state = heading.style === 1 ? 'lit' : heading.style === 3 ? 'off' : 'heading'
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
      const text = cut(font, wordsAt(game, line.words), WIDTH)
      const [width, height] = [widthOf(font, text), heightOf(font, text)]
      const left = along(line.x, line.from_x, WIDTH) - back(line.align_x, width)
      const top = along(line.y, line.from_y, HEIGHT) - back(line.align_y, height)
      yield { kind: 'text', row, text, font, state: 'heading', x: left, y: top, width, height }
    } else if ([OPENS, BUTTON, VALUE_BUTTON, CHOICE, ON_OFF].includes(kind)) {
      const [from, align, size] = [0x18, 0x1c, 0x20].map(field => data.getInt32(at + field, true))
      const item = game.view('menu_item', at)
      const text = game.text(item.text) + valueOf(game, kind, item)
      const plain = fontOf(size!, 'plain')
      const [width, height] = [widthOf(plain, text), heightOf(plain, text)]
      const [[fromX, fromY], [alignX, alignY]] = [pair(from!), pair(align!)]
      const box = {
        x: along(data.getInt32(at + 0x10, true), fromX, WIDTH) - back(alignX, width),
        y: along(moved.get(row) ?? item.y, fromY, HEIGHT) - back(alignY, height),
        width,
        height,
      }
      const grey = item.flags & GREY && kind !== VALUE_BUTTON
      const state = grey
        ? kind === BUTTON
          ? 'off'
          : 'heading'
        : byKeys || pointed(box)
          ? 'lit'
          : 'plain'
      yield { kind: 'text', row, text, font: fontOf(size!, state), state, ...box }
    } else if (kind === SLIDER) {
      const item = game.view('menu_item', at)
      const [bar, knob] = [pictureOf(SLIDER_FILE, 0), pictureOf(SLIDER_FILE, 1)]
      const [from, align] = [0x24, 0x28].map(field => data.getInt32(at + field, true))
      const [[fromX, fromY], [alignX, alignY]] = [pair(from!), pair(align!)]
      const left = along(data.getInt32(at + 0x1c, true), fromX, WIDTH) - back(alignX, bar.width)
      const top = along(item.slider_y, fromY, HEIGHT) - back(alignY, bar.height)
      const share = Math.min(Math.max(item.position, 0), 0x10000)
      const way = Math.floor(((bar.width - knob.width) * share) / 0x10000)
      const handle = { x: left + way, y: top, width: knob.width, height: knob.height }
      const isHeld = mouse ? (item.flags & GREY) !== 0 : byKeys
      const lit = isHeld || pointed(handle)
      const { width, height } = bar
      yield { kind: 'slider', row, x: left, y: top, width, height, handle, held: isHeld, lit }
    } else if (kind === LIST) {
      yield* listParts(game, row, game.view('menu_list', at), fontOf, pointed, chosen === row)
    }
  }
}

function valueOf(game: Game, kind: number, item: Records['menu_item']): string {
  let value: string
  if (kind === VALUE_BUTTON) value = wordsAt(game, item.value)
  else if (kind === CHOICE) {
    const chosen = game.rules.data.getInt32(item.texts + 4 * item.choice, true)
    value = item.flags & NUMBERS ? String(chosen) : game.text(chosen)
  } else if (kind === ON_OFF) {
    const [on, off] = SWITCHES[item.texts]!
    value = game.text(item.value ? on : off)
  } else return ''
  return ` : <${value}>`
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
  const [width, height] = [columns * TILE, rows * TILE]
  const left = along(list.x, list.from_x, WIDTH) - back(list.align_x, width)
  const top = along(list.y, list.from_y, HEIGHT) - back(list.align_y, height)
  yield { kind: 'box', row, x: left, y: top, width, height, columns, rows }

  const line = Math.trunc((height - 2 * EDGE) / list.shown)
  const start = left + (list.align_text === 0 ? EDGE : list.align_text === 2 ? -EDGE : 0)
  const end = left + width - TILE
  const plain = fontOf(size, 'plain')
  let middle = top + EDGE + (line >> 1)
  const bytes = game.sizeOf('menu_entry')
  for (let i = 0; i < Math.min(count, list.shown); i++, middle += line) {
    const at = list.entries + bytes * (first + i)
    const typed = globals.typed_text === at
    let text = wordsAt(game, at)
    const lit = first + i === list.chosen && (isChosen || !(flags & TYPED))
    const state = lit || typed ? 'lit' : 'plain'
    // Nothing to see, and nothing to click
    if (!text && !typed && !(flags & TELLS_EMPTY)) continue
    if (typed) text = cut(plain, text, width - 2 * EDGE - widthOf(plain, CARET), true)
    else if (text) text = cut(plain, text, width - 2 * EDGE, (flags & TYPED) !== 0)
    else if (flags & TELLS_EMPTY) text = game.text(EMPTY)
    const y = middle - (sizeOf(plain).height >> 1)
    const high = heightOf(plain, text)
    const area = { x: start, y, width: end - start, height: high }
    const font = fontOf(size, state)
    let behind = start
    for (const [column, words] of text.split('\t').entries()) {
      const box = { x: start + column * COLUMN, y, width: widthOf(plain, words), height: high }
      if (words) yield { kind: 'text', row, text: words, font, state, entry: i, area, ...box }
      behind = box.x + box.width
    }
    if (typed && globals.list_caret_on) {
      const box = { x: behind, y, width: widthOf(plain, CARET), height: heightOf(plain, CARET) }
      yield { kind: 'text', row, text: CARET, font, state, entry: i, area, ...box }
    }
  }
  if (!(flags & SCROLLS) || list.shown >= count) return
  for (const [entry, text, y] of [
    ['up', '^', top + 3],
    ['down', 'v', top + height - 22],
  ] as const) {
    const box = { x: end, y, width: widthOf(plain, text), height: heightOf(plain, text) }
    const state = pointed(box) ? 'lit' : 'plain'
    yield { kind: 'text', row, text, font: fontOf(size, state), state, entry, ...box }
  }
}

/** What of a menu is at a place of the original's screen, for `Game.point`. */
export function under(
  parts: Iterable<Part>,
  x: number,
  y: number
): Pick<Pointed, 'row' | 'handle' | 'entryOfList'> {
  let found = {}
  for (const part of parts) {
    if (part.kind === 'box' || (part.kind === 'text' && part.state === 'off')) continue
    const { row } = part
    if (part.kind === 'slider') {
      const handle = holds(part.handle, x, y)
      if (handle || holds(part, x, y)) found = { row, handle }
    } else if (holds(part.area ?? part, x, y)) {
      found = { row, ...(part.entry !== undefined && { entryOfList: part.entry }) }
    }
  }
  return found
}
