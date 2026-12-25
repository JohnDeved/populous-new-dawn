/**
 * What an element of the interface consists of, and short ways to write it. The kinds and
 * fields are those of the lists of judge/picture.py, so judge/lists.ts can compare ours with
 * the original's. Places are whole units, x and y the top left corner.
 */
import type { Records } from '../../game/names.ts'
import { lineHeight, widthOf } from './fonts.ts'
import { pictureOf } from './pictures.ts'

interface Common {
  /** 0 to 1, missing: 1. It belongs to the single item, never to a group. */
  opacity?: number
  /** Left, top, right and bottom end of what may be seen. */
  clip?: [number, number, number, number]
  /**
   * Items next to each other with the same name get a canvas of their own. It glides from its
   * place in the last tick to the one in this tick, by whole pixels of the display.
   */
  glide?: string
  /**
   * What x and y count from: the pointer, or a point of the map. The items stay there in
   * every picture, also between two ticks. Missing: the corner of the screen.
   */
  at?: 'pointer' | Spot
}

/** A point of the map. Items next to each other with the same `name` share a canvas and its place. */
export interface Spot {
  /** Stays the same while the point moves. Two points at once need two names. */
  name: string
  x: number
  y: number
  height: number
  /** The way it has come in the last turn. In between it is shown on this way. */
  way?: { x: number; y: number; height: number }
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
     * Turned to the left around its middle, 2048 for all around. The box is then the one of the
     * part that is not empty, see `coveredPart`, before it turns.
     */
    turn?: number
    /**
     * What the bytes of the picture are, if not colours. `table`: colour and opacity, by the
     * table AL. Only in the menus before a game: `shade` darkens or brightens what is below,
     * `mix` is the carved glass of their boxes and sliders.
     */
    blend?: 'table' | 'shade' | 'mix'
  }

export type Item =
  | SpriteItem
  /** Every letter is a picture of the file `font`. Width and height follow from the text. */
  | (Common & Box & Ink & { kind: 'text'; text: string; font: string })
  /** Nine pictures: corners stay, sides and middle repeat. 0: none. */
  | (Common & Box & { kind: 'window'; file: string; pictures: number[] })
  | (Common & Box & { kind: 'area'; colour: string })
  /**
   * A shape with straight sides, as a list of its corners x, y. With `tile` a triangle of a
   * model: a corner has its place on that tile behind them, 0 to 31. `colour` is its shade, and
   * `glow` light on top of it.
   */
  | (Common & {
      kind: 'triangles'
      points: number[][]
      colour: string
      tile?: number
      /** The tile has opacity, by the table AL. */
      blend?: 'table'
      glow?: string
    })

/**
 * Turned pictures and models lie anywhere between the units, so they are painted with every
 * pixel of the display. They need a canvas of their own.
 */
export const isSmooth = (item: Item): boolean =>
  item.kind === 'triangles' ? item.tile !== undefined : 'turn' in item

/** The same, so many times as large. The middles of the first pixels stay together. */
export function enlarge(item: Item, times: number): Item {
  const at = (place: number) => place * times + (times - 1) / 2
  if (item.kind === 'triangles') {
    const points = item.points.map(([x, y, ...tile]) => [at(x!), at(y!), ...tile])
    return { ...item, points }
  }
  const { x, y, width, height } = item
  return { ...item, x: at(x), y: at(y), width: width * times, height: height * times }
}

type Edges = [left: number, top: number, right: number, bottom: number]

function edgesOf(item: Item): Edges {
  if (item.kind === 'triangles') {
    const [x, y] = [item.points.map(point => point[0]!), item.points.map(point => point[1]!)]
    return [
      Math.floor(Math.min(...x)),
      Math.floor(Math.min(...y)),
      Math.ceil(Math.max(...x)),
      Math.ceil(Math.max(...y)),
    ]
  }
  if (item.kind === 'sprite' && item.turn !== undefined) {
    const [x, y] = [item.x + item.width / 2, item.y + item.height / 2]
    // As far as a corner reaches
    const reach = Math.hypot(item.width, item.height) / 2
    return [
      Math.floor(x - reach),
      Math.floor(y - reach),
      Math.ceil(x + reach),
      Math.ceil(y + reach),
    ]
  }
  const { x, y, width, height, clip = [-Infinity, -Infinity, Infinity, Infinity] } = item
  const [left, top] = [Math.max(x, clip[0]), Math.max(y, clip[1])]
  return [
    left,
    top,
    Math.max(left, Math.min(x + width, clip[2])),
    Math.max(top, Math.min(y + height, clip[3])),
  ]
}

/** The box around some items. */
export function around(items: readonly Item[]): Box {
  const all: Edges = [Infinity, Infinity, -Infinity, -Infinity]
  for (const item of items) {
    const [left, top, right, bottom] = edgesOf(item)
    all[0] = Math.min(all[0], left)
    all[1] = Math.min(all[1], top)
    all[2] = Math.max(all[2], right)
    all[3] = Math.max(all[3], bottom)
  }
  return { x: all[0], y: all[1], width: all[2] - all[0], height: all[3] - all[1] }
}

type Thing = Pick<
  Records['object'],
  'id' | 'x' | 'y' | 'height' | 'velocity_x' | 'velocity_y' | 'velocity_height' | 'flags3'
>
/** Bit of `flags3`: the object is drawn on its way. All others are drawn a step behind. */
const SMOOTH = 0x100

/** So far above an object, wherever the picture shows it. */
export function above(object: Thing, distance = 0): Spot {
  const way = { x: object.velocity_x, y: object.velocity_y, height: object.velocity_height }
  const spot = { x: object.x, y: object.y, height: object.height + distance }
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

/** Items next to each other with the same name lie on one canvas. */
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

const nameOf = ({ glide = '', at }: Item) => glide + (typeof at === 'object' ? at.name : (at ?? ''))
