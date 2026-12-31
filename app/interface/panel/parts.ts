/** What the parts of the control panel have in common. */
import type { Game } from '../../../bridge/game.ts'
import type { RecordName } from '../../../bridge/names.ts'
import { widthOf } from '../fonts.ts'
import { type Box, centred, frame, GLASS, type Item, text } from '../items.ts'
import { keptFor } from '../kept.ts'
import { frameRow, METER } from '../looks.ts'
import { type Button, boxOf } from './buttons.ts'

/** Draws one kind of button. */
export type ButtonLayout = (button: Button, game: Game) => Item[]
/** An element: its kinds of buttons, by the original's function that draws them. */
export type Part = Record<string, ButtonLayout>

/** What decides how a button looks. */
export type Look = Pick<
  Button,
  'enabled' | 'left_held' | 'right_held' | 'pointer_over' | 'state' | 'key'
>
export const isHeld = (button: Look) => Boolean(button.left_held || button.right_held)

/** A frame of nine pictures around a button, glass if it does nothing. */
export const windowOf = keptFor((box: Box, pictures: number[], enabled: boolean) =>
  frame(pictures, box, enabled ? {} : { opacity: GLASS })
)
/** A picture in the middle of a button. */
export const iconOf = keptFor((box: Box, picture: number): Item => centred(picture, box))

/** Row of the frame of a button: pressed, under the pointer or normal. */
export const rowFor = (button: Look, row: number) =>
  row + (isHeld(button) ? 1 : button.pointer_over ? 2 : 0)
export const buttonFrame = (game: Game, button: Button, row: number): Item =>
  windowOf(boxOf(game, button), frameRow(game, rowFor(button, row)), Boolean(button.enabled))

/** Height of the number at the bottom of a field. */
const FIELD_NUMBER = 10

/** A number at the bottom of a field. Its font says if it counts only people nearby. */
export const number = keptFor((box: Box, count: number, nearby: boolean): Item => {
  const font = `f00t${(count > 99 ? 6 : 4) + Number(nearby)}-0`
  const words = String(count).padStart(2, '0')
  const x = box.x + Math.trunc((box.width - widthOf(font, words)) / 2)
  return text(font, words, x, box.y + box.height - FIELD_NUMBER)
})

/** A follower in a field, with his number below. 0 shows no number. */
export const followers = keptFor(
  (box: Box, picture: number, count: number, nearby: boolean): Item[] => {
    const icon = centred(picture, box)
    icon.y -= Math.trunc((icon.height + 8) / 2) - Math.trunc(icon.height / 2)
    return count ? [icon, number(box, count, nearby)] : [icon]
  }
)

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
export const counter = ({ engine }: Game, table: number, index: number) =>
  engine.data.getInt16(table + 2 * index, true)

/** Models of people who count, Braves to Firewarriors. */
export const FOLLOWERS = [2, 3, 4, 5, 6]
/** How many of them a tribe has. `nearby`: only near the camera. */
export function followersOf(game: Game, tribe: Game['player'], nearby = false): number {
  const table = nearby ? tribe.people_near_camera_by_model : tribe.people_by_model
  return FOLLOWERS.reduce((sum, model) => sum + counter(game, table, model), 0)
}

export const meter = (game: Game, box: Box) => frame(frameRow(game, METER), box)
