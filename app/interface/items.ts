/**
 * What an element of the interface consists of, and short ways to write it. The kinds and
 * fields are those of the lists of tests/original/picture.py, so tests/original/lists.ts can compare ours with
 * the original's. Places are whole units, x and y the top left corner.
 */
import type { Aside } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { lineHeight, widthOf } from './fonts.ts'
import type { Face } from './panel/model.ts'
import { pictureOf } from './pictures.ts'

interface Common {
  /** 0 to 1, missing: 1. It belongs to the single item, never to a group. */
  opacity?: number
  /** Left, top, right and bottom end of what may be seen. */
  clip?: [number, number, number, number]
  /**
   * Items next to each other with the same name get a sheet of their own. It glides from its
   * place in the last tick to the one in this tick, by whole pixels of the display.
   */
  glide?: string
  /**
   * The graphics card draws the item, anew in every picture, together with its neighbours that
   * have this field (flight.ts). Between two ticks a thing is between its places. This is the
   * number of the thing, or 0 for what stands still until the next tick. Below 0 in the first
   * tick of a new thing: it does not come from where the last one with this number was.
   */
  flies?: number
  /**
   * What x and y count from: the pointer, the place where the middle button went down, or a
   * point of the map. The items stay there in every picture, also between two ticks. Missing:
   * the corner of the screen.
   */
  at?: 'pointer' | 'drag' | Spot
  /** With `at`: this box around the text stays on the screen, and the items go with it. */
  keep?: Box
}

/** A point of the map. Items next to each other with the same `name` share a sheet and its place. */
export interface Spot {
  /** Stays the same while the point moves. Two points at once need two names. */
  name: string
  x: number
  y: number
  height: number
  /** The way it has come in the last turn. In between it is shown on this way. */
  way?: { x: number; y: number; height: number }
  /** Land in front of the point covers what hangs on it. */
  behindLand?: boolean
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Ink {
  /** Only the outline of the picture counts, filled with `colour`, or `palette`. */
  shape_only?: boolean
  /** `#rrggbb`. Without `shape_only` the picture's own colours are multiplied by it. */
  colour?: string
  /** Number of a colour of the palette, instead of `colour`. */
  palette?: number
}

export type SpriteItem = Common &
  Box &
  Ink & {
    kind: 'sprite'
    /** Sprite file without its ending, such as `hfx0-0`. */
    file: string
    picture: number
    /** How often the picture fits into the box. Missing: once, so it is stretched. */
    repeat?: [number, number]
    mirror?: 'x' | 'y' | 'b'
    /**
     * Only with `flies`: the part of the picture that is not empty fills the box, turned to the left
     * around its middle, 2048 for all around.
     */
    turn?: number
    /**
     * What the bytes of the picture are, if not colours. `table`: colour and opacity, by the
     * table AL. Only in the menus before a game: `shade` darkens or brightens what is below,
     * `mix` is the carved glass of their boxes and sliders.
     */
    blend?: 'table' | 'shade' | 'mix'
  }

/** The model of a building without perspective. Only the graphics card draws it, see `flies`. */
export interface ModelItem extends Common {
  kind: 'model'
  /** Its point 0. */
  x: number
  y: number
  /** 256 if a unit of the model is a unit of the screen. */
  size: number
  angle: number
  pitch: number
  /**
   * It turns by so much in a turn of the engine, evenly, or stands still with 0. Missing: `angle` and
   * the place change with the ticks.
   */
  spin?: number
  /** The button where its faces fly to. */
  target: { x: number; y: number }
  faces: Face[]
}

export type Item = PaintedItem | ModelItem

/** What paint.ts paints. */
export type PaintedItem =
  | SpriteItem
  /** Every letter is a picture of the file `font`. Width and height follow from the text. */
  | (Common & Box & Ink & { kind: 'text'; text: string; font: string })
  /** Nine pictures: corners stay, sides and middle repeat. 0: none. */
  | (Common & Box & { kind: 'window'; file: string; pictures: number[] })
  | (Common & Box & { kind: 'area'; colour: string })
  /** A shape with straight sides, as a list of its corners x, y. */
  | (Common & { kind: 'triangles'; points: number[][]; colour: string })

/** Between the places of the last two ticks. */
export const between = (a: number, b: number, part: number) => a + (b - a) * part
/** The shorter way around, 2048 for all around. */
export const turning = (a: number, b: number, part: number) =>
  a + (((b - a + 0xc00) & 0x7ff) - 0x400) * part
/**
 * Where the places of an item count from, if its pointer or its point of the map is at `anchor`.
 * With `keep` that is moved back onto the screen. A point outside the view then shows nothing.
 */
export function originOf(
  { at, keep }: Pick<Item, 'at' | 'keep'>,
  anchor: { x: number; y: number },
  screen: { width: number; height: number; panel: number }
): { x: number; y: number } | undefined {
  if (!keep) return anchor
  const { width, height, panel } = screen
  const { x, y } = anchor
  if (at !== 'pointer' && (x < panel || x >= width || y < 0 || y >= height)) return undefined
  return {
    x: Math.min(Math.max(x + keep.x, 0), width - keep.width) - keep.x,
    y: Math.min(Math.max(y + keep.y, 0), height - keep.height) - keep.y,
  }
}

type Thing = Pick<
  Records['object'],
  'id' | 'x' | 'y' | 'height' | 'velocity_x' | 'velocity_y' | 'velocity_height' | 'flags3'
>
/** Bit of `flags3`: the object is drawn on its way. All others are drawn a step behind. */
const SMOOTH = 0x100
const NOWHERE: Aside = { x: 0, y: 0, height: 0, way: { x: 0, y: 0, height: 0 } }

/** So far above an object, wherever the picture shows it. `aside`: that of `Game.asides`. */
export function above(object: Thing, distance = 0, aside = NOWHERE): Spot {
  const way = {
    x: object.velocity_x + aside.way.x,
    y: object.velocity_y + aside.way.y,
    height: object.velocity_height + aside.way.height,
  }
  const spot = {
    x: object.x + aside.x,
    y: object.y + aside.y,
    height: object.height + aside.height + distance,
  }
  const name = `object ${object.id} ${distance}`
  if (object.flags3 & SMOOTH) return { name, ...spot, way }
  return { name, x: spot.x - way.x, y: spot.y - way.y, height: spot.height - way.height }
}

export const HFX = 'hfx0-0'
/** Opacity of the original's glass: message box, disabled buttons, question marks. */
export const GLASS = 85 / 255

type More = Partial<Omit<SpriteItem, 'kind' | 'picture'>>

/** A picture of HFX, or of `file`, in its own size. */
export function sprite(picture: number, x: number, y: number, more: More = {}): SpriteItem {
  const { width, height } = pictureOf(more.file ?? HFX, picture)
  return { kind: 'sprite', file: HFX, picture, x, y, width, height, ...more }
}

const half = (value: number) => Math.trunc(value / 2)

/** The same in the middle of a box, with the original's rounding. */
export function centred(picture: number, box: Box, more: More = {}): SpriteItem {
  const { width, height } = pictureOf(more.file ?? HFX, picture)
  const x = half(2 * box.x + box.width) - half(width)
  const y = half(2 * box.y + box.height) - half(height)
  return sprite(picture, x, y, more)
}

export function text(
  font: string,
  words: string,
  x: number,
  y: number,
  more: Common & Ink = {}
): Item {
  const [width, height] = [widthOf(font, words), lineHeight(font)]
  return { kind: 'text', text: words, font, x, y, width, height, ...more }
}

/** Text in the middle between two places. */
export function centredText(font: string, words: string, box: Box, y: number): Item {
  return text(font, words, box.x + half(box.width - widthOf(font, words)), y)
}

/** Frame of nine pictures of HFX, see `looks.ts`. */
export function frame(pictures: number[], { x, y, width, height }: Box, more: Common = {}): Item {
  return { kind: 'window', file: HFX, pictures, x, y, width, height, ...more }
}

export function area(colour: string, { x, y, width, height }: Box, more: Common = {}): Item {
  return { kind: 'area', colour, x, y, width, height, ...more }
}

/** A frame of one pixel inside a box. Glass is twice as dense at the corners. */
export function outline(colour: string, box: Box, more: Common = {}): Item[] {
  const [across, down] = [
    { ...box, height: 1 },
    { ...box, width: 1 },
  ]
  return [
    area(colour, across, more),
    area(colour, { ...down, x: box.x + box.width - 1 }, more),
    area(colour, { ...across, y: box.y + box.height - 1 }, more),
    area(colour, down, more),
  ]
}

/** A box, smaller by so much on every side. */
export const inset = ({ x, y, width, height }: Box, by: number): Box => ({
  x: x + by,
  y: y + by,
  width: width - 2 * by,
  height: height - 2 * by,
})

export const isIn = ({ x, y, width, height }: Box, atX: number, atY: number): boolean =>
  atX >= x && atX < x + width && atY >= y && atY < y + height

/** Side of a tile of the glass box. */
export const TILE = 16

/** The box of parchment glass behind messages, lists and statistics (00523d40), in tiles. */
export function glass(x: number, y: number, columns: number, rows: number): Item[] {
  const [right, bottom] = [x + (columns - 1) * TILE, y + (rows - 1) * TILE]
  const look = { opacity: GLASS }
  const tile = (picture: number, atX: number, atY: number) => sprite(picture, atX, atY, look)
  const items = [tile(1450, x, y), tile(1451, right, y), tile(1452, x, bottom)]
  items.push(tile(1453, right, bottom))
  let column = 1
  for (; column < columns - 1; column++) {
    const [even, across] = [1 - (column & 1), x + column * TILE]
    items.push(tile(1454 + even, across, y), tile(1456 + even, across, bottom))
  }
  // The original forgets to count here: the same picture in every row
  const even = 1 - (column & 1)
  for (let down = y + TILE; down < bottom; down += TILE)
    items.push(tile(1458 + even, x, down), tile(1460 + even, right, down))
  const inside = { width: (columns - 2) * TILE, height: (rows - 2) * TILE }
  const repeat: [number, number] = [columns - 2, rows - 2]
  if (columns > 2 && rows > 2)
    items.push(sprite(1462, x + TILE, y + TILE, { ...look, ...inside, repeat }))
  return items
}

/** Items next to each other with the same name lie on one sheet. */
export function* partsOf(items: readonly Item[]): Generator<[key: string, part: Item[]]> {
  const times = new Map<string, number>()
  for (let from = 0, to = 0; from < items.length; from = to) {
    const name = nameOf(items[from]!)
    while (to < items.length && nameOf(items[to]!) === name) to++
    const time = times.get(name) ?? 0
    times.set(name, time + 1)
    yield [`${name} ${time}`, items.slice(from, to)]
  }
}

/** The name of the canvas that an item lies on. */
export const nameOf = ({ flies, glide = '', at }: Item): string =>
  flies === undefined ? glide + (typeof at === 'object' ? at.name : (at ?? '')) : 'flies'
