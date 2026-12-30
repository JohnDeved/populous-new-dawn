/** Colours and frames of the interface. They are tables of the game, so they are read from its memory. */
import type { Game } from '../../bridge/game.ts'

/** Colours the original looks up in the palette of each landscape (0042adc0), in its order. */
const NAMED = {
  white: 0,
  dark: 1,
  red: 2,
  green: 3,
  blue: 4,
  yellow: 5,
  grey: 9,
  darkRed: 12,
}

/** As text, by the number. Each is asked for again in every tick. */
const written = new Map<number, string>()

function hex(red: number, green: number, blue: number): string {
  const number = (1 << 24) | (red << 16) | (green << 8) | blue
  let text = written.get(number)
  if (!text) written.set(number, (text = `#${number.toString(16).slice(1)}`))
  return text
}

/** A colour of the palette, by its number or by its name. */
export function colour({ engine, globals }: Game, wanted: number | keyof typeof NAMED): string {
  const number =
    typeof wanted === 'number'
      ? wanted
      : engine.bytes[engine.address('global_palette_indexes') + NAMED[wanted]]!
  const at = globals.pal0_mem + 4 * number
  return hex(engine.bytes[at]!, engine.bytes[at + 1]!, engine.bytes[at + 2]!)
}

/** Columns of the colours of a tribe. */
export const [LIGHT, PEOPLE, BUILDINGS, CHARGE] = [0, 1, 2, 4] as const

export function tribeColour(game: Game, tribe: number, column: number): string {
  const { engine, globals } = game
  return colour(game, engine.bytes[globals.tribe_palette + 5 * tribe + column]!)
}

/** The cream of sparkles, pulses and brackets (00516270). */
export function cream(game: Game): string {
  const { engine, globals } = game
  return colour(game, engine.bytes[globals.al0_mem + 0x2f82]!)
}

/** Bytes of a row of `frame_pictures`. */
const FRAME_SIZE = 24
/** Rows of that table. Buttons have three: normal, held or open, and under the pointer. */
export const METER = 2
export const LOWER_PANEL = 6
export const TOOLTIP = 13
export const MAP = 16
export const TAB = 18
export const SMALL_BUTTON = 21
export const NEARBY_BUTTON = 24
export const PORTRAIT = 27
export const BUILDING_BUTTON = 30
export const BUTTON = 33
export const GIFT_BUTTON = 36
/** Normal, lit and unused for each tribe. */
export const TRIBE_ICONS = 39

/** The frames that were read last, by their addresses. */
const frames = new Map<number, number[]>()

/** Nine pictures at an address of the game. The same list again, as long as nobody changes them. */
export function framePictures({ engine }: Game, address: number): number[] {
  const known = frames.get(address)
  let same = known !== undefined
  for (let i = 0; i < 9 && same; i++)
    same = known![i] === engine.data.getUint16(address + 2 * i, true)
  return same ? known! : readFrame(engine.data, address)
}
function readFrame(data: DataView, address: number): number[] {
  const pictures = Array.from({ length: 9 }, (_, i) => data.getUint16(address + 2 * i, true))
  frames.set(address, pictures)
  return pictures
}

/** A row of the table of frames. */
export const frameRow = (game: Game, row: number): number[] =>
  framePictures(game, game.engine.address('frame_pictures') + row * FRAME_SIZE)
