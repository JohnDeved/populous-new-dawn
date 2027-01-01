/** Message tabs: they fall down the left edge of the view and lie on top of each other. */
import { isBeaconTab, MARK } from '../../../bridge/beacon.ts'
import type { Game } from '../../../bridge/game.ts'
import type { Records } from '../../../bridge/names.ts'
import { showsBox } from '../../../bridge/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { besidePanel, HEIGHT } from '../../screen.ts'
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
/** `icon_type` */
const [LETTER, SPELL] = [1, 2]
/** White corner of a tab that knows a place. */
const CORNER = 177
/** Stripe with the colour of another tribe: its opacity, height, and distance from the edges. */
const [STRIPE, STRIPE_HEIGHT, STRIPE_INSIDE] = [171 / 255, 5, 3]
/** The upper part of the original's screen, where new tabs fall faster in a tall window. */
const UPPER = 65536 / 8

const half = (value: number) => Math.trunc(value / 2)

export const messageAt = (game: Game, index: number): Message =>
  game.view('message', game.engine.address('messages') + index * game.sizeOf('message'))

/**
 * How much lower a tab stands than in the original: its floor is higher than that of a tall
 * window. This depends on nothing but its place, so tabs never change their order. Tabs that lie
 * still are out of the upper part, unless there are more than 15.
 */
export function lower({ height }: Screen, { y }: Message): number {
  const more = Math.floor(height) - HEIGHT
  return Math.trunc(more * Math.min(1, y / UPPER))
}

/** Place of a tab. Its frame is one unit higher than that, because the original rounds both ends. */
export const tabBox = (screen: Screen, message: Message): Box => ({
  x: besidePanel(screen),
  y: toY(message.y) + lower(screen, message),
  width: WIDTH,
  height: toY(message.height),
})

/** The messages from the top to the bottom, as the original draws them. */
function* shownMessages(game: Game): Generator<Message> {
  const { message_count, youngest_message } = game.globals
  if (!game.showsPanel || !message_count) return
  for (let at = youngest_message; at;) {
    const message = game.view('message', at)
    yield message
    at = message.younger_first_next
  }
}

export const messageTabs: Layout = (game, screen) =>
  [...shownMessages(game)].flatMap(message => tab(game, screen, message))

function tab(game: Game, screen: Screen, message: Message): Item[] {
  const { globals, engine } = game
  const { flags, tribe } = message
  const box = tabBox(screen, message)
  const kind = rowOf(game, engine.address('message_kinds'), 'message_kind', message.kind)
  const read =
    flags & HAS_TEXT &&
    showsBox(game) &&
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
  const isOurs = isBeaconTab(message)
  if (kind.icon_type === LETTER && !isOurs) {
    const letter = String.fromCharCode(engine.bytes[kind.letter]!)
    const size = { width: widthOf(SMALL, letter), height: lineHeight(SMALL) }
    return [...items, text(SMALL, letter, ...middle(size), look)]
  }
  let picture = held ? kind.icon_pressed : kind.icon
  if (kind.icon_type === SPELL) {
    const spell = rowOf(game, engine.address('spell_table'), 'spell_type', message.spell)
    picture = held ? spell.icon_pressed : spell.icon
  }
  if (isOurs) picture = MARK
  return [...items, sprite(picture, ...middle(pictureOf(HFX, picture)), look)]
}

/** The tab at a place in units. */
export function tabAt(game: Game, screen: Screen, x: number, y: number): Message | undefined {
  for (const message of shownMessages(game)) if (isIn(tabBox(screen, message), x, y)) return message
  return undefined
}
