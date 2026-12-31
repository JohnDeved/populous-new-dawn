/**
 * Paints a list of items, pixel by pixel like the original's graphics card. One pixel is one
 * unit; the graphics card enlarges the result. It needs no browser, so tests run it too.
 */
import type { Game } from '../../bridge/game.ts'
import { MENUS, STAR_MAP, TITLE_PAGE } from '../../bridge/situation.ts'
import { letter } from './fonts.ts'
import type { Box, Item, PaintedItem, SpriteItem } from './items.ts'
import { contentOf, coveredPart, HOLE, type Picture, pictureOf, WALL } from './pictures.ts'

/** Red, green, blue and opacity of every pixel, for the part of the screen in `box`. */
export interface Painting {
  readonly box: Box
  readonly pixels: Uint8ClampedArray<ArrayBuffer>
}

/** What a picture's byte does to the pixel at `at`. */
type Dot = (at: number, value: number) => void
/** Gives the way an item colours its pixels. */
type Ink = (item: PaintedItem) => Dot

/**
 * Leaves models out, they belong to the graphics card. Our windows use the colours of a mission,
 * even in a menu before one, and keep the fine edges of the slider.
 */
export function paint(game: Game, all: readonly Item[], box: Box, forWindow = false): Painting {
  const items = all.filter(item => item.kind !== 'model')
  const pixels = new Uint8ClampedArray(4 * box.width * box.height)
  const wall = items.find(isWall)
  if (wall) paintMenu(pixels, items, box, wall)
  else draw(items, box, colours(game, pixels, forWindow), forWindow)
  return { box, pixels }
}

// Colours ------------------------------------------------------------------------------------

/**
 * The colours for our windows: those of the land. The star map puts its own in their place, and they stay in the
 * menus after it. So there and on the star map the colours come from a file.
 */
export const windowPalette = ({
  engine,
  globals: { interface_state: screen, pal0_mem },
}: Game): Uint8Array =>
  ((screen === STAR_MAP || screen === MENUS) && contentOf('pal0-c')) ||
  engine.bytes.subarray(pal0_mem, pal0_mem + PALETTE)
/** Its bytes. */
const PALETTE = 1024

/** Everything but the menus before a game: full colours, one over the other. */
function colours(game: Game, pixels: Uint8ClampedArray, asInMission: boolean): Ink {
  const { engine, globals } = game
  // Before a game the arrow and the sides have the colours of the wall
  const { interface_state: screen, menu } = globals
  const own = screen === MENUS && contentOf(menu === TITLE_PAGE ? 'fepal1' : 'fepal0')
  const palette = asInMission ? windowPalette(game) : own || engine.bytes.subarray(globals.pal0_mem)
  const tints = engine.bytes.subarray(globals.al0_mem)

  const put = (at: number, red: number, green: number, blue: number, opacity: number) => {
    const to = 4 * at
    const below = pixels[to + 3]! / 255
    const all = opacity + below * (1 - opacity)
    const share = all && opacity / all
    pixels[to] = pixels[to]! + (red - pixels[to]!) * share
    pixels[to + 1] = pixels[to + 1]! + (green - pixels[to + 1]!) * share
    pixels[to + 2] = pixels[to + 2]! + (blue - pixels[to + 2]!) * share
    pixels[to + 3] = 255 * all
  }

  return item => {
    const {
      opacity = 1,
      colour = '#ffffff',
      palette: number,
      ...look
    } = item as Partial<SpriteItem>
    const code = parseInt(colour.slice(1), 16)
    const tint = [code >> 16, (code >> 8) & 255, code & 255]
    const [red, green, blue] = number === undefined ? tint : palette.subarray(4 * number)
    const solid = item.kind === 'area' || item.kind === 'triangles' || look.shape_only
    if (solid) return at => put(at, red!, green!, blue!, opacity)

    const dye = (at: number, from: number, part: number) =>
      put(
        at,
        (palette[from]! * red!) / 255,
        (palette[from + 1]! * green!) / 255,
        (palette[from + 2]! * blue!) / 255,
        part
      )
    // The upper half of the byte is a colour of the table, the lower half its opacity
    if (look.blend === 'table')
      return (at, value) => dye(at, 4 * tints[(value | 15) << 8]!, ((value & 15) / 15) * opacity)
    return (at, value) => dye(at, 4 * value, opacity)
  }
}

/**
 * Backgrounds of the menus before a game, and the number of their palette and tables. Such a list
 * is painted with 256 colours.
 */
const WALLS = new Map([
  [WALL, '0'],
  ['febackg1', '1'],
])
export const isWall = (item: Item): item is SpriteItem =>
  item.kind === 'sprite' && WALLS.has(item.file)

/**
 * The menus before a game, on the whole screen. The original paints them in 256 colours: shadows,
 * glow and carved glass are tables that say what becomes of the colour below.
 */
function paintMenu(
  pixels: Uint8ClampedArray<ArrayBuffer>,
  items: readonly PaintedItem[],
  box: Box,
  { file }: SpriteItem
): void {
  const [palette, fade, mix] = ['fepal', 'fefade', 'feghost'].map(name =>
    contentOf(name + WALLS.get(file)!)!
  )
  const screen = new Uint8Array(box.width * box.height)
  // Shadows and glass never touch the last line of the screen, in the original too
  let end = 0
  for (const item of items)
    if (item.kind === 'sprite' && !item.blend) end = Math.max(end, item.y + item.height)
  const last = (end - 1 - box.y) * box.width
  draw(items, box, item => {
    const { blend, shape_only, palette: number = 0 } = item as Partial<SpriteItem>
    const table = blend === 'shade' ? fade! : blend === 'mix' ? mix! : undefined
    if (table)
      return (at, row) => void (at < last && (screen[at] = table[(row << 8) | screen[at]!]!))
    return shape_only ? at => void (screen[at] = number) : (at, value) => void (screen[at] = value)
  })
  // Four bytes at once: this is every pixel of the window, in every tick
  const opaque = new Uint8Array(palette!.subarray(0, 4 * 256))
  for (let opacity = 3; opacity < opaque.length; opacity += 4) opaque[opacity] = 255
  const full = new Uint32Array(opaque.buffer)
  const out = new Uint32Array(pixels.buffer)
  for (let at = 0; at < out.length; at++) out[at] = full[screen[at]!]!
}

// Shapes -------------------------------------------------------------------------------------

function draw(items: readonly PaintedItem[], box: Box, ink: Ink, forWindow = false): void {
  for (const item of items) {
    const dot = ink(item)
    const view = clipped(box, item.clip)
    if (item.kind === 'triangles') {
      for (let i = 2; i < item.points.length; i++)
        triangle(item.points[0]!, item.points[i - 1]!, item.points[i]!, box, view, dot)
      continue
    }
    const { x, y, width, height } = item
    // The original does not cut a picture at the end of `clip`: it squeezes it into what is left
    const place = (picture: Picture, at: Box, repeat?: [number, number], mirror?: string) =>
      stretch(picture, common(at, item.clip), repeat, mirror, box, view, dot)
    if (item.kind === 'sprite')
      place(pictureOf(item.file, item.picture, forWindow), item, item.repeat, item.mirror)
    else if (item.kind === 'window') nine(item.file, item.pictures, item, place)
    else if (item.kind === 'area') fill(x, y, x + width, y + height, box, view, dot)
    else {
      let right = x
      for (let i = 0; i < item.text.length; i++) {
        const picture = letter(item.font, item.text, i)
        place(picture, { x: right, y, width: picture.width, height: picture.height })
        right += picture.width
      }
    }
  }
}

function fill(
  left: number,
  top: number,
  right: number,
  bottom: number,
  box: Box,
  view: View,
  dot: Dot
): void {
  for (let y = Math.max(top, view.top); y < Math.min(bottom, view.bottom); y++) {
    for (let x = Math.max(left, view.left); x < Math.min(right, view.right); x++)
      dot((y - box.y) * box.width + x - box.x, 0)
  }
}

interface View {
  left: number
  top: number
  right: number
  bottom: number
}

/** What a box has in common with the place that may be seen. */
function common(box: Box, clip: Item['clip']): Box {
  if (!clip) return box
  const { left, top, right, bottom } = clipped(box, clip)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function clipped({ x, y, width, height }: Box, clip = [-Infinity, -Infinity, Infinity, Infinity]) {
  return {
    left: Math.max(x, clip[0]!),
    top: Math.max(y, clip[1]!),
    right: Math.min(x + width, clip[2]!),
    bottom: Math.min(y + height, clip[3]!),
  }
}

/** So far a place may miss a pixel of the picture by rounding. */
const ROUNDING = 1e-3

/**
 * Which column (or row) of a picture each pixel shows, or HOLE.
 *
 * Two quirks of the original's textures. A mirrored picture lies one pixel further right, and
 * loses the last column that is not empty: the original cuts the rest off (`empty`, columns before
 * the first that is not). A picture repeats only by powers of two: a wider one, such as the
 * tabs' edge of 10, is cut to the power below and squeezed to half of that.
 */
function texels(
  into: Int16Array,
  from: number,
  to: number,
  start: number,
  length: number,
  size: number,
  repeat: number,
  mirrored: boolean,
  empty: number
): void {
  let [step, period] = [(repeat * size) / length, size]
  if (repeat !== 1 && size & (size - 1)) {
    period = 2 ** Math.floor(Math.log2(size))
    step = (repeat * 2 * period) / length
  }
  for (let at = from; at < to; at++) {
    const along = mirrored ? size - (at - start) * step : (at - start) * step
    const texel = Math.floor(along + ROUNDING)
    const shows = !mirrored || (texel < size && along > empty + ROUNDING)
    into[at - from] = shows ? texel % period : HOLE
  }
}

let [columns, rows] = [new Int16Array(2048), new Int16Array(2048)]

/** The parts of mirrored pictures that are not empty. They are the Shaman's, again and again. */
const parts = new WeakMap<Picture, ReturnType<typeof coveredPart>>()
function partOf(picture: Picture) {
  let part = parts.get(picture)
  if (!part) parts.set(picture, (part = coveredPart(picture)))
  return part
}
const WHOLE = { x: 0, y: 0 }

/** A picture in a box: stretched, or repeated as often as `repeat` says. */
function stretch(
  picture: Picture,
  at: Box,
  [across, down]: [number, number] = [1, 1],
  mirror: string | undefined,
  box: Box,
  view: View,
  dot: Dot
): void {
  const { width, height, pixels } = picture
  if (!width || !height) return
  const empty = mirror ? partOf(picture) : WHOLE
  const left = Math.max(at.x, view.left)
  const right = Math.min(at.x + at.width, view.right)
  const top = Math.max(at.y, view.top)
  const bottom = Math.min(at.y + at.height, view.bottom)
  if (right - left > columns.length) columns = new Int16Array(right - left)
  if (bottom - top > rows.length) rows = new Int16Array(bottom - top)
  const [sideways, upside] = [mirror === 'x' || mirror === 'b', mirror === 'y' || mirror === 'b']
  texels(columns, left, right, at.x, at.width, width, across, sideways, empty.x)
  texels(rows, top, bottom, at.y, at.height, height, down, upside, empty.y)
  for (let y = top; y < bottom; y++) {
    const row = rows[y - top]!
    if (row === HOLE) continue
    const to = (y - box.y) * box.width - box.x
    for (let x = left; x < right; x++) {
      const column = columns[x - left]!
      const value = column === HOLE ? HOLE : pixels[row * width + column]!
      if (value !== HOLE) dot(to + x, value)
    }
  }
}

/**
 * A frame of nine pictures (004a1f50): middle, sides, then the corners over them. The original
 * divides the length of top and bottom by the height of the top piece, and that of the sides by
 * the width of the left piece. Pieces that are not square come out squeezed.
 */
function nine(
  file: string,
  numbers: number[],
  { x, y, width, height }: Box,
  place: (picture: Picture, at: Box, repeat?: [number, number]) => void
): void {
  const pieces = numbers.map(number => pictureOf(file, number))
  const [topLeft, top, topRight, left, middle, right, bottomLeft, bottom, bottomRight] = pieces as [
    Picture,
    Picture,
    Picture,
    Picture,
    Picture,
    Picture,
    Picture,
    Picture,
    Picture,
  ]
  if (width < topLeft.width || height < topLeft.height) return
  const [endX, endY] = [x + width, y + height]
  const inside = {
    x: x + left.width,
    y: y + top.height,
    width: width - 2 * left.width,
    height: height - top.height - (numbers[7] ? bottom.height : 0),
  }
  if (numbers[4])
    place(middle, inside, [inside.width / middle.width, inside.height / middle.height])
  const long = width - 2 * topLeft.width
  const across: [number, number] = [long / top.height, 1]
  const fromLeft = x + topLeft.width
  if (numbers[1]) place(top, { x: fromLeft, y, width: long, height: top.height }, across)
  if (numbers[7])
    place(
      bottom,
      { x: fromLeft, y: endY - bottom.height, width: long, height: bottom.height },
      across
    )
  const high = height - topLeft.height - bottomLeft.height
  const down: [number, number] = [1, high / left.width]
  const fromTop = y + topLeft.height
  if (numbers[3]) place(left, { x, y: fromTop, width: left.width, height: high }, down)
  if (numbers[5])
    place(right, { x: endX - left.width, y: fromTop, width: right.width, height: high }, down)
  const corner = (picture: Picture, atX: number, atY: number) =>
    place(picture, { x: atX, y: atY, width: picture.width, height: picture.height })
  corner(topLeft, x, y)
  corner(topRight, endX - topLeft.width, y)
  corner(bottomLeft, x, endY - bottomLeft.height)
  corner(bottomRight, endX - bottomLeft.width, endY - bottomLeft.height)
}

/** Twice the size of the triangle of an edge and a point. Its sign says on which side it lies. */
const side = (from: number[], to: number[], x: number, y: number) =>
  (to[0]! - from[0]!) * (y - from[1]!) - (to[1]! - from[1]!) * (x - from[0]!)

/** A pixel belongs to the triangle on whose top or left edge it lies, as on a graphics card. */
function triangle(a: number[], b: number[], c: number[], box: Box, view: View, dot: Dot): void {
  const size = side(a, b, c[0]!, c[1]!)
  if (!size) return
  const corners = size > 0 ? [a, b, c] : [a, c, b]
  const least = (axis: 0 | 1) => Math.ceil(Math.min(a[axis]!, b[axis]!, c[axis]!))
  const most = (axis: 0 | 1) => Math.ceil(Math.max(a[axis]!, b[axis]!, c[axis]!))
  for (let y = Math.max(least(1), view.top); y < Math.min(most(1), view.bottom); y++) {
    for (let x = Math.max(least(0), view.left); x < Math.min(most(0), view.right); x++) {
      const inside = corners.every((from, i) => {
        const to = corners[(i + 1) % 3]!
        const weight = side(from, to, x, y)
        const [dx, dy] = [to[0]! - from[0]!, to[1]! - from[1]!]
        return weight > 0 || (!weight && (dy < 0 || (!dy && dx > 0)))
      })
      if (inside) dot((y - box.y) * box.width + x - box.x, 0)
    }
  }
}
