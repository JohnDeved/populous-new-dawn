/** What the parts of the control panel have in common. */
import type { Game } from '../../../game/game.ts'
import type { RecordName } from '../../../game/names.ts'
import { widthOf } from '../fonts.ts'
import { type Box, centred, frame, GLASS, type Item, text } from '../items.ts'
import { frameRow, METER } from '../looks.ts'
import { type Button, boxOf } from './buttons.ts'

/** Draws one kind of button. */
export type ButtonLayout = (button: Button, game: Game) => Item[]
/** An element: its kinds of buttons, by the original's function that draws them. */
export type Part = Record<string, ButtonLayout>

/** Bit of `game_flags` */
export const LAND_SHAPING = 0x20
/** What decides how a button looks. */
export type Look = Pick<
  Button,
  'enabled' | 'left_held' | 'right_held' | 'pointer_over' | 'state' | 'key'
>
export const isHeld = (button: Look) => Boolean(button.left_held || button.right_held)

/** Frame of a button: pressed, under the pointer or normal, and glass if it does nothing. */
export function frameOf(game: Game, button: Look, row: number, box: Box): Item {
  const pictures = frameRow(game, row + (isHeld(button) ? 1 : button.pointer_over ? 2 : 0))
  return frame(pictures, box, button.enabled ? {} : { opacity: GLASS })
}
export const buttonFrame = (game: Game, button: Button, row: number): Item =>
  frameOf(game, button, row, boxOf(game, button))

/** Height of the number at the bottom of a field. */
const FIELD_NUMBER = 10

/** A follower in a field, with his number below. 0 shows no number. */
export function followers(game: Game, box: Box, picture: number, count: number): Item[] {
  const icon = centred(picture, box)
  icon.y -= Math.trunc((icon.height + 8) / 2) - Math.trunc(icon.height / 2)
  return count ? [icon, number(game, box, count)] : [icon]
}

/** A number at the bottom of a field. Its font says if it counts only people nearby. */
export function number(game: Game, box: Box, count: number): Item {
  const font = `f00t${(count > 99 ? 6 : 4) + Number(countsNearby(game))}-0`
  const words = String(count).padStart(2, '0')
  const x = box.x + Math.trunc((box.width - widthOf(font, words)) / 2)
  return text(font, words, x, box.y + box.height - FIELD_NUMBER)
}

/** Bit of `tribe.flags`: the panel counts only what is near the camera. */
export const countsNearby = ({ player }: Game) => (player.flags & 0x80) !== 0

/** A row of a table of records. */
export const rowOf = <Name extends RecordName>(
  game: Game,
  table: number,
  record: Name,
  row: number
) => game.view(record, table + row * game.sizeOf(record))

/** An entry of a table of counters in a tribe's record. */
export const counter = ({ rules }: Game, table: number, index: number) =>
  rules.data.getInt16(table + 2 * index, true)

/** Models of people who count, Braves to Firewarriors. */
export const FOLLOWERS = [2, 3, 4, 5, 6]

export const meter = (game: Game, box: Box) => frame(frameRow(game, METER), box)
