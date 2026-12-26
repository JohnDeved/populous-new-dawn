/**
 * The encyclopaedia (0045e730): topics, a picture and the text of a page, each on glass. The
 * rules know the topic, the history and the scrolling, and what a click does.
 */
import type { Game, Pointed } from '../../../game/game.ts'
import { MOUSE } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import {
  type Box,
  frame,
  GLASS,
  glass,
  HFX,
  inset,
  isIn,
  type Item,
  sprite,
  text,
  TILE,
} from '../items.ts'
import { BUTTON, frameRow } from '../looks.ts'
import { pictureOf } from '../pictures.ts'
import { layOut, type Page, type Piece } from './text.ts'
import { stepSubject, subject } from './subject.ts'

/** Number of its window, and `interface_state` in a mission. */
const [WINDOW, IN_MISSION] = [2, 2]
/** Text number of the list of topics. Links count from here. */
const CONTENTS = 983
/** Pictures of HFX that stand in texts, four bytes for each number. */
const PICTURES = 0x59bdc0
/** Links: green, and red under the pointer. */
const [LINK, POINTED] = ['f00t10-0', 'f00t11-0']
/** Letters may reach so far out of their pane. */
const ASIDE = 16

export const isBookOpen = (game: Game): boolean =>
  game.globals.interface_state === IN_MISSION && game.rules.call('window_is_open', WINDOW) !== 0

// Places. All of them count in the original's picture, and `corner` leads to ours ---------------

/** The three panes. The tiles of the left ones are half of all, so nothing is left at the right. */
function panesOf(panel: number) {
  const view = WIDTH - panel
  const margin = Math.trunc(view / 14)
  const [across, down] = [view, HEIGHT].map(size => Math.trunc((size - 2 * margin) / TILE)) as [
    number,
    number,
  ]
  const [left, top] = [panel + margin, margin]
  const [columns, rows] = [across >> 1, down >> 1]
  const pane = (x: number, y: number, high: number) => ({ x, y, columns, rows: high })
  return {
    all: { x: left, y: top, width: view - 2 * margin, height: HEIGHT - 2 * margin },
    contents: pane(left, top, rows),
    subject: pane(left, top + (down - rows) * TILE, rows),
    page: pane(left + (across - columns) * TILE, top, down),
  }
}
type Panes = ReturnType<typeof panesOf>

const insideOf = ({ x, y, columns, rows }: Panes['page']): Box =>
  inset({ x, y, width: columns * TILE, height: rows * TILE }, TILE)

/** The book stands in the middle of the view. */
const corner = ({ width, height }: Screen) => ({
  x: Math.trunc((Math.floor(width) - WIDTH) / 2),
  y: Math.trunc((Math.floor(height) - HEIGHT) / 2),
})

// Buttons -------------------------------------------------------------------------------------

/** Back, forward, home and close, as `window_button` counts them. Held ones are 8 further. */
const ICONS = [439, 440, 442, 441]
const HELD = 8
/** All are half as large again as this one. */
const CLOSE = 441

function buttonsOf(panes: Panes): Box[] {
  const [width, height] = sizeOf(CLOSE).map(size => size + (size >> 1)) as [number, number]
  const { x, y, width: room } = insideOf(panes.contents)
  const left = x + room - width - (width >> 2)
  const between = height >> 2
  return ICONS.map((_, i) => ({
    x: left,
    y: y + between + i * (height + between),
    width,
    height,
  }))
}

const sizeOf = (picture: number) => {
  const { width, height } = pictureOf(HFX, picture)
  return [width, height] as const
}

/** Pointer of the rules, which know a screen of 640 x 480. */
function pointerOf({ rules, globals }: Game) {
  const at = globals.mouse_pointer
  return [rules.data.getInt32(at, true), rules.data.getInt32(at + 4, true)] as const
}

function buttons(game: Game, panes: Panes): Item[] {
  const { rules, globals } = game
  const presses =
    rules.bytes[globals.keys_down + MOUSE.left] && !rules.bytes[globals.keys_up + MOUSE.left]
  return buttonsOf(panes).flatMap((box, i) => {
    const over = isIn(box, ...pointerOf(game))
    const row = over && presses ? 1 : over && globals.frame_counter & 4 ? 2 : 0
    return [
      frame(frameRow(game, BUTTON + row), box),
      centredIn(box, ICONS[i]! + (over && presses ? HELD : 0)),
    ]
  })
}

function centredIn(box: Box, picture: number): Item {
  const [width, height] = sizeOf(picture)
  return sprite(
    picture,
    box.x + Math.trunc((box.width - width) / 2),
    box.y + Math.trunc((box.height - height) / 2)
  )
}

// Text ----------------------------------------------------------------------------------------

/** The list of topics and the last page. Everything here asks for them, many times in a tick. */
const laidOut = new Map<'contents' | 'page', { source: string; width: number; page: Page }>()

function read(game: Game, topic: number, { width }: Box): Page {
  const source = game.text(topic)
  const which = topic === CONTENTS ? 'contents' : 'page'
  const last = laidOut.get(which)
  if (last?.source === source && last.width === width) return last.page
  const page = layOut(source, width, number =>
    game.rules.data.getInt32(PICTURES + 4 * number, true)
  )
  laidOut.set(which, { source, width, page })
  return page
}

/** Letters and pictures can have other sizes now. */
export const forgetPages = (): void => laidOut.clear()

/** Whether the player knows the thing. A link to another one does not look like a link. */
function isKnown({ rules, view }: Game, topic: number): boolean {
  const row = view('help_link', rules.address('help_links') + 8 * topic)
  const { known, model } = row
  const test = ['help_spell_known', 'help_building_known'].find(
    name => rules.address(name) === known
  )
  return !test || rules.call(test, model) !== 0
}

/** Pieces of a text from the first line in the pane to the one that begins at its end, with their places. */
function* seen(page: Page, pane: Box, up: number): Generator<[Piece, x: number, y: number]> {
  for (const piece of page.pieces) {
    const y = pane.y + piece.y - up
    if (y + piece.height > pane.y && y <= pane.y + pane.height) yield [piece, pane.x + piece.x, y]
  }
}

function words(game: Game, page: Page, pane: Box, up = 0): Item[] {
  const { x, y, width, height } = pane
  const clip: [number, number, number, number] = [x, y, x + width + ASIDE, y + height]
  const items: Item[] = []
  for (const [piece, left, top] of seen(page, pane, up)) {
    const { link, picture } = piece
    // Only a link still counts there, as in the original
    if (top === y + height) continue
    if (picture !== undefined) {
      items.push(sprite(picture, left, top, { clip }))
      continue
    }
    const write = (font: string) => items.push(text(font, piece.words, left, top, { clip }))
    write(link >= 0 && isKnown(game, link) ? LINK : piece.font)
    if (link >= 0 && isIn({ ...piece, x: left, y: top }, ...pointerOf(game))) write(POINTED)
  }
  return items
}

/** The topic of the link at a place. */
function linkAt(page: Page, pane: Box, up: number, x: number, y: number): number | undefined {
  for (const [piece, left, top] of seen(page, pane, up))
    if (piece.link >= 0 && isIn({ ...piece, x: left, y: top }, x, y)) return piece.link
  return undefined
}

// Scrolling -----------------------------------------------------------------------------------

/** Pictures of HFX: the two ends of the handle, the same under the pointer, and a row between. */
const [TOP, BOTTOM, TOP_POINTED, BOTTOM_POINTED, BETWEEN] = [451, 452, 453, 454, 455]

/** The handle is as long on its way as the pane in the text. 0: all of it fits. */
function handleLength(page: Page, pane: Box): number {
  if (page.height <= pane.height) return 0
  const least = sizeOf(TOP_POINTED)[1] + sizeOf(BOTTOM_POINTED)[1]
  return Math.max(least, Math.trunc((pane.height * pane.height) / page.height))
}

/** So far is the text moved up. */
function movedUp({ globals }: Game, page: Page, pane: Box): number {
  const { help_scroll: scroll, help_scroll_end: end } = globals
  return end ? Math.trunc(((page.height - pane.height) * scroll) / end) : 0
}

/** Upper arrow, lower arrow and what is between them. */
function handleOf({ globals }: Game, page: Page, pane: Box): [Box, Box, Box] | undefined {
  const length = handleLength(page, pane)
  if (!length) return undefined
  const [x, y] = [pane.x + pane.width + TILE, pane.y + globals.help_scroll]
  const [width] = sizeOf(TOP)
  const [above, below] = [sizeOf(TOP_POINTED)[1], sizeOf(BOTTOM_POINTED)[1]]
  return [
    { x, y, width, height: above },
    { x, y: y + length - below, width, height: below },
    { x, y: y + above, width, height: length - above - below },
  ]
}

function handle(game: Game, page: Page, pane: Box): Item[] {
  const places = handleOf(game, page, pane)
  if (!places) return []
  const [above, below, between] = places
  const pointer = pointerOf(game)
  const items: Item[] = []
  const add = (picture: number, { x, y }: Box) => {
    const item = sprite(picture, x, y, { opacity: GLASS })
    items.push(item, item)
  }
  add(isIn(above, ...pointer) ? TOP_POINTED : TOP, above)
  add(isIn(below, ...pointer) ? BOTTOM_POINTED : BOTTOM, below)
  for (let row = 0; row < between.height; row++) add(BETWEEN, { ...between, y: between.y + row })
  return items
}

/** Steps of the handle that the wheel has turned too little for. */
let rest = 0

/** Turn the wheel over it, by so many units of the text. */
export function scrollBook(game: Game, panel: number, by: number): void {
  const { globals } = game
  const pane = insideOf(panesOf(panel).page)
  const page = read(game, globals.help_topic, pane)
  const { help_scroll: scroll, help_scroll_end: end } = globals
  if (!end) return
  const way = rest + (by * end) / (page.height - pane.height)
  const steps = Math.trunc(way)
  rest = way - steps
  globals.help_scroll = Math.min(Math.max(scroll + steps, 0), end)
}

/** Once per tick: tell the rules how far the page scrolls. */
export function stepBook(game: Game, panel: number): void {
  if (!isBookOpen(game)) return
  const pane = insideOf(panesOf(panel).page)
  const length = handleLength(read(game, game.globals.help_topic, pane), pane)
  game.globals.help_scroll_end = length && pane.height - length
  stepSubject(game)
}

// The pointer ---------------------------------------------------------------------------------

/** `window_button` for the upper arrow. The lower one and the rest of the handle follow. */
const UP = 4
/** A row where the rules have no book. */
const NOTHING = 1

/** Whether the open book or its handle is at a place in units. */
export function isInBook(game: Game, screen: Screen, x: number, y: number): boolean {
  if (!isBookOpen(game)) return false
  const { x: right, y: down } = corner(screen)
  const panes = panesOf(screen.panel)
  if (isIn(panes.all, x - right, y - down)) return true
  const pane = insideOf(panes.page)
  const places = handleOf(game, read(game, game.globals.help_topic, pane), pane)
  return places?.some(place => isIn(place, x - right, y - down)) ?? false
}

/** What the rules want to know of a place while the book is open. */
export function pointedInBook(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  const { globals } = game
  const { x: right, y: down } = corner(screen)
  // A drag at height 0 would be no drag for the rules
  const there = { x: x - right, y: globals.help_drag_y ? y - down || 1 : y - down }
  const panes = panesOf(screen.panel)
  // The hand that drags the handle may leave it
  if (!globals.help_drag_y && !isInBook(game, screen, x, y))
    return isIn(panes.all, x, (y * HEIGHT) / screen.height) ? { screen: { x, y: NOTHING } } : {}
  const at = [there.x, there.y] as const
  const pane = insideOf(panes.page)
  const page = read(game, globals.help_topic, pane)
  const button = buttonsOf(panes).findIndex(box => isIn(box, ...at))
  const part = handleOf(game, page, pane)?.findIndex(box => isIn(box, ...at)) ?? -1
  if (button >= 0) return { screen: there, button }
  if (part >= 0) return { screen: there, button: part + UP }
  const list = insideOf(panes.contents)
  const [topic, link] = [
    linkAt(read(game, CONTENTS, list), list, 0, ...at),
    linkAt(page, pane, movedUp(game, page, pane), ...at),
  ]
  if (topic !== undefined) return { screen: there, link: { topic, contents: true } }
  return { screen: there, ...(link !== undefined && { link: { topic: link, contents: false } }) }
}

// Elements ------------------------------------------------------------------------------------

/** Moves items from the original's picture to their place on the screen. */
function moved(items: Item[], { x: right, y: down }: ReturnType<typeof corner>): Item[] {
  if (!right && !down) return items
  return items.map(item => {
    if (!('x' in item)) return item
    const { clip } = item
    const [left, top, end, bottom] = clip ?? [0, 0, 0, 0]
    return {
      ...item,
      x: item.x + right,
      y: item.y + down,
      ...(clip && { clip: [left + right, top + down, end + right, bottom + down] }),
    } as Item
  })
}

export function encyclopaedia(layouts: Places<Layout>): void {
  const add = (name: string, draw: (game: Game, panes: Panes) => Item[], ...instead: string[]) =>
    layouts.add(
      `encyclopaedia.${name}`,
      (game, screen) =>
        isBookOpen(game) ? moved(draw(game, panesOf(screen.panel)), corner(screen)) : [],
      { instead }
    )
  add(
    'glass',
    (_game, { contents, subject: picture, page }) =>
      [contents, picture, page].flatMap(({ x, y, columns, rows }) => {
        const once = glass(x, y, columns, rows)
        return [...once, ...once]
      }),
    'layout_encyclopaedia'
  )
  add(
    'text',
    (game, panes) => {
      const [list, pane] = [insideOf(panes.contents), insideOf(panes.page)]
      const page = read(game, game.globals.help_topic, pane)
      return [
        ...words(game, read(game, CONTENTS, list), list),
        ...words(game, page, pane, movedUp(game, page, pane)),
      ]
    },
    '426340'
  )
  add('buttons', buttons, '45e1e0')
  add(
    'handle',
    (game, panes) => {
      const pane = insideOf(panes.page)
      return handle(game, read(game, game.globals.help_topic, pane), pane)
    },
    'draw_help_scrollbar'
  )
  add('subject', (game, panes) => subject(game, insideOf(panes.subject)), 'd3d_exec_create')
}
