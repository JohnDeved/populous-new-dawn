/** Message tabs: they fall down the left edge of the view and lie on top of each other. */
import type { Game } from '../../../game/game.ts'
import { NO_PANEL } from '../../../game/input.ts'
import type { Records } from '../../../game/names.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, PANEL } from '../../screen.ts'
import { lineHeight, SMALL, widthOf } from '../fonts.ts'
import { area, type Box, frame, HFX, isIn, type Item, outline, sprite, text } from '../items.ts'
import { frameRow, LIGHT, SMALL_BUTTON, tribeColour } from '../looks.ts'
import { toY } from '../panel/buttons.ts'
import { rowOf } from '../panel/parts.ts'
import { pictureOf } from '../pictures.ts'

type Message = Records['message']

const WIDTH = 32
/** `flags` of a message: it looks pressed, the pointer is over it, it has a text or a place. */
const [PRESSED, POINTER_OVER, HAS_TEXT, HAS_PLACE] = [2, 4, 0x10, 0x20]
/** It has lain on the floor or on another tab. */
const LANDED = 0x80000
/** `icon_type` */
const [LETTER, SPELL] = [1, 2]
/** White corner of a tab that knows a place. */
const CORNER = 177
/** Stripe with the colour of another tribe: its opacity, height, and distance from the edges. */
const [STRIPE, STRIPE_HEIGHT, STRIPE_INSIDE] = [171 / 255, 5, 3]
/** The floor, in parts of the original's screen. */
const FLOOR = 65536

const half = (value: number) => Math.trunc(value / 2)

export const messageAt = (game: Game, index: number): Message =>
  game.view('message', game.rules.address('messages') + index * game.sizeOf('message'))

/**
 * How much lower a tab stands than in the original. In a tall window the floor is lower, so a new
 * tab falls faster until it touches something.
 */
export function lower(game: Game, { height }: Screen, message: Message): number {
  const more = Math.floor(height) - HEIGHT
  const below = message.younger_first_next
  const floor = below ? game.view('message', below).y : FLOOR
  const rest = floor - message.height
  if (message.flags & LANDED || message.y >= rest) return more
  return Math.trunc((more * message.y) / rest)
}

/** Place of a tab. Its frame is one unit higher than that, because the original rounds both ends. */
export const tabBox = (game: Game, screen: Screen, message: Message): Box => ({
  x: PANEL,
  y: toY(message.y) + lower(game, screen, message),
  width: WIDTH,
  height: toY(message.height),
})

/** The messages from the top to the bottom, as the original draws them. */
function* shownMessages(game: Game): Generator<Message> {
  const { session_flags, message_count, youngest_message } = game.globals
  if (session_flags & NO_PANEL || !message_count) return
  for (let at = youngest_message; at;) {
    const message = game.view('message', at)
    yield message
    at = message.younger_first_next
  }
}

export const messageTabs: Layout = (game, screen) =>
  [...shownMessages(game)].flatMap(message => tab(game, screen, message))

/** `message_box_state`: open, and opening. */
const BOX_SHOWS = [2, 3]

function tab(game: Game, screen: Screen, message: Message): Item[] {
  const { globals, rules } = game
  const { flags, tribe } = message
  const box = tabBox(game, screen, message)
  const kind = rowOf(game, rules.address('message_kinds'), 'message_kind', message.kind)
  const read =
    flags & HAS_TEXT &&
    BOX_SHOWS.includes(globals.message_box_state) &&
    messageAt(game, globals.message_box_tab).address === message.address
  const held = Boolean(flags & PRESSED || read)
  const look = { glide: `tab ${message.serial}` }

  const row = SMALL_BUTTON + (held ? 1 : flags & POINTER_OVER ? 2 : 0)
  const bottom = toY(message.y + message.height) - toY(message.y)
  const items = [frame(frameRow(game, row), { ...box, height: bottom }, look)]
  if (flags & HAS_PLACE) {
    const right = box.x + box.width - 1 - pictureOf(HFX, CORNER).width
    items.push(sprite(CORNER, right, box.y, look))
  }
  if (tribe) {
    const colour = tribeColour(game, tribe - 1, LIGHT)
    const stripe = {
      x: box.x + STRIPE_INSIDE,
      y: box.y + box.height - STRIPE_INSIDE - STRIPE_HEIGHT,
      width: box.width - 2 * STRIPE_INSIDE,
      height: STRIPE_HEIGHT,
    }
    items.push(area(colour, stripe, { ...look, opacity: STRIPE }))
    items.push(...outline(colour, stripe, look))
  }

  const middle = (size: { width: number; height: number }): [number, number] => [
    box.x + half(box.width - size.width),
    box.y + half(box.height - size.height),
  ]
  if (kind.icon_type === LETTER) {
    const letter = String.fromCharCode(rules.bytes[kind.letter]!)
    const size = { width: widthOf(SMALL, letter), height: lineHeight(SMALL) }
    return [...items, text(SMALL, letter, ...middle(size), look)]
  }
  let picture = held ? kind.icon_pressed : kind.icon
  if (kind.icon_type === SPELL) {
    const spell = rowOf(game, rules.address('spell_table'), 'spell_type', message.spell)
    picture = held ? spell.icon_pressed : spell.icon
  }
  return [...items, sprite(picture, ...middle(pictureOf(HFX, picture)), look)]
}

/** The tab at a place in units. */
export function tabAt(game: Game, screen: Screen, x: number, y: number): Message | undefined {
  for (const message of shownMessages(game))
    if (isIn(tabBox(game, screen, message), x, y)) return message
  return undefined
}

/** Whether tabs can be so far to the right. */
export const inTabs = (x: number): boolean => x >= PANEL && x < PANEL + WIDTH
