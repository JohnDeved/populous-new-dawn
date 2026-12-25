/**
 * Paints a list of items, pixel by pixel like the original's graphics card. One pixel is one
 * unit; element.tsx enlarges the result. It needs no browser, so tests run it too.
 */
import type { Game } from '../../game/game.ts'
import { letter } from './fonts.ts'
import type { Box, Item, SpriteItem } from './items.ts'
import {
  contentOf,
  coveredPart,
  FAINT,
  HOLE,
  type Picture,
  pictureOf,
  tileOf,
  withEdges,
} from './pictures.ts'

/** Red, green, blue and opacity of every pixel, for the part of the screen in `box`. */
export interface Painting {
  readonly box: Box
  readonly pixels: Uint8ClampedArray<ArrayBuffer>
}

/** What a picture's byte does to the pixel at `at`. `smooth` gets a place on the picture. */
type Dot = (at: number, value: number, down: number) => void
/** Gives the way an item colours its pixels. */
type Ink = (item: Item) => Dot

export function paint(game: Game, items: readonly Item[], box: Box): Painting {
  const pixels = new Uint8ClampedArray(4 * box.width * box.height)
  const wall = items.find(item => item.kind === 'sprite' && item.file.startsWith(WALL))
  if (wall) paintMenu(pixels, items, box, (wall as { file: string }).file.slice(WALL.length))
  else draw(items, box, colours(game, pixels))
  return { box, pixels }
}

/** Red, green and blue of `#rrggbb`. */
function split(colour: string): number[] {
  const code = parseInt(colour.slice(1), 16)
  return [code >> 16, (code >> 8) & 255, code & 255]
}

// Colours ------------------------------------------------------------------------------------

/** Less than this of a pixel is cut off at the edge of a turned picture. */
const ENOUGH = 0.5

/** Everything but the menus before a game: full colours, one over the other. */
function colours({ rules, globals }: Game, pixels: Uint8ClampedArray): Ink {
  const palette = rules.bytes.subarray(globals.pal0_mem)
  const tints = rules.bytes.subarray(globals.al0_mem)

  const put = (at: number, red: number, green: number, blue: number, opacity: number) => {
    const to = 4 * at
    if (opacity === 1) {
      pixels[to] = red
      pixels[to + 1] = green
      pixels[to + 2] = blue
      pixels[to + 3] = 255
      return
    }
    const below = pixels[to + 3]! / 255
    const all = opacity + below * (1 - opacity)
    const share = all && opacity / all
    pixels[to] = pixels[to]! + (red - pixels[to]!) * share
    pixels[to + 1] = pixels[to + 1]! + (green - pixels[to + 1]!) * share
    pixels[to + 2] = pixels[to + 2]! + (blue - pixels[to + 2]!) * share
    pixels[to + 3] = 255 * all
  }

  /** Both hold opacity in the lower half of a byte, and one of 16 colours in the upper half. */
  const mixed = (value: number) => (value >> 4 === 15 ? 0 : 4 * tints[(value | 15) << 8]!)

  const smoothed = new Map<Picture, Uint8ClampedArray>()
  /** Red, green, blue and opacity of a picture. `soft`: the lower half of a byte is its opacity. */
  function inkOf(picture: Picture, soft: boolean): Uint8ClampedArray {
    let ink = smoothed.get(picture)
    if (ink) return ink
    smoothed.set(picture, (ink = new Uint8ClampedArray(4 * picture.pixels.length)))
    picture.pixels.forEach((value, at) => {
      if (value === HOLE) return
      const from = soft ? mixed(value & 255) : 4 * (value & 255)
      for (let k = 0; k < 3; k++) ink![4 * at + k] = palette[from + k]!
      if (value < FAINT) ink![4 * at + 3] = soft ? (value & 15) * 17 : 255
    })
    return ink
  }

  /** A picture that is not just enlarged by whole numbers: a pixel mixes the four nearest texels. */
  const smooth = (
    picture: Picture,
    soft: boolean,
    edges: 'cut' | 'faded' | 'none',
    opacity = 1,
    colour = '#ffffff',
    light = '#000000'
  ): Dot => {
    const ink = inkOf(picture, soft)
    const row = 4 * picture.width
    const [lastX, lastY] = [picture.width - 1, picture.height - 1]
    const [red, green, blue] = split(colour).map(part => part / 255) as [number, number, number]
    const [addRed, addGreen, addBlue] = split(light) as [number, number, number]
    return (at, across, along) => {
      // Rounding can lead a little over the edge
      const x = Math.min(lastX, Math.max(0, across))
      const y = Math.min(lastY, Math.max(0, along))
      const left = Math.floor(x)
      const top = Math.floor(y)
      const right = x - left
      const down = y - top
      // The four texels. On the last column and row what comes behind weighs nothing
      const a = top * row + 4 * left
      const b = right ? a + 4 : a
      const c = down ? a + row : a
      const d = down ? b + row : b
      const weightA = (1 - right) * (1 - down)
      const weightB = right * (1 - down)
      const weightC = (1 - right) * down
      const weightD = right * down
      const mix = (k: number) =>
        ink[a + k]! * weightA +
        ink[b + k]! * weightB +
        ink[c + k]! * weightC +
        ink[d + k]! * weightD
      const part = edges === 'none' ? 1 : Math.min(1, mix(3) / 255)
      if (!part || (edges === 'cut' && part < ENOUGH)) return
      put(
        at,
        Math.min(255, mix(0) * red + addRed),
        Math.min(255, mix(1) * green + addGreen),
        Math.min(255, mix(2) * blue + addBlue),
        part * opacity
      )
    }
  }

  return item => {
    if (item.kind === 'triangles' && item.tile !== undefined) {
      const soft = rules.data.getUint32(rules.address('tile_is_alpha') + 4 * item.tile, true) !== 0
      const tile = tileOf(`bl320-${globals.landscape_bank.toString(36)}`, item.tile, soft)
      return smooth(tile, soft, item.blend ? 'faded' : 'none', item.opacity, item.colour, item.glow)
    }
    if (item.kind === 'sprite' && item.turn !== undefined)
      return smooth(withEdges(pictureOf(item.file, item.picture)), false, 'cut', item.opacity)
    const {
      opacity = 1,
      colour = '#ffffff',
      palette: number,
      ...look
    } = item as Partial<SpriteItem>
    const [red, green, blue] = number === undefined ? split(colour) : palette.subarray(4 * number)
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
    if (look.blend === 'table')
      return (at, value) => {
        if (value & 15) dye(at, mixed(value), ((value & 15) / 15) * opacity)
      }
    return (at, value) => dye(at, 4 * value, opacity)
  }
}

/** Backgrounds of the menus before a game. Such a list is painted with 256 colours. */
const WALL = 'febackg'
/** Shadows and glass never touch it, in the original too. */
const LAST_LINE = 479

/**
 * The menus before a game. The original paints them in 256 colours: shadows, glow and carved
 * glass are tables that say what becomes of the colour below.
 */
function paintMenu(
  pixels: Uint8ClampedArray<ArrayBuffer>,
  items: readonly Item[],
  box: Box,
  set: string
): void {
  const [palette, fade, mix] = ['fepal', 'fefade', 'feghost'].map(name => contentOf(name + set)!)
  const screen = new Uint8Array(box.width * box.height)
  const last = (LAST_LINE - box.y) * box.width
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
  for (let at = 0; at < screen.length; at++) out[at] = full[screen[at]!]!
}

// Shapes -------------------------------------------------------------------------------------

function draw(items: readonly Item[], box: Box, ink: Ink): void {
  for (const item of items) {
    const dot = ink(item)
    const view = clipped(box, item.clip)
    const points =
      item.kind === 'triangles'
        ? item.points
        : item.kind === 'sprite' && item.turn !== undefined && cornersOf(item)
    if (points) {
      for (let i = 2; i < points.length; i++)
        triangle(points[0]!, points[i - 1]!, points[i]!, box, view, dot)
      continue
    }
    if (item.kind === 'triangles') continue
    const { x, y, width, height } = item
    // The original does not cut a picture at the end of `clip`: it squeezes it into what is left
    const place = (picture: Picture, at: Box, repeat?: [number, number], mirror?: string) =>
      stretch(picture, common(at, item.clip), repeat, mirror, box, view, dot)
    if (item.kind === 'sprite')
      place(pictureOf(item.file, item.picture), item, item.repeat, item.mirror)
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
      dot((y - box.y) * box.width + x - box.x, 0, 0)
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
 * loses its last column. A picture repeats only by powers of two: a wider one, such as the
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
  mirrored: boolean
): void {
  let [step, period] = [(repeat * size) / length, size]
  if (repeat !== 1 && size & (size - 1)) {
    period = 2 ** Math.floor(Math.log2(size))
    step = (repeat * 2 * period) / length
  }
  for (let at = from; at < to; at++) {
    const along = (at - start) * step
    const texel = Math.floor((mirrored ? size - along : along) + ROUNDING)
    into[at - from] = mirrored ? (texel < size ? texel : HOLE) : texel % period
  }
}

let [columns, rows] = [new Int16Array(2048), new Int16Array(2048)]

/** Where a picture has pixels. Most letters and sparkles are nearly empty. */
const covered = new WeakMap<Picture, Int32Array>()
function coveredBy(picture: Picture): Int32Array {
  let places = covered.get(picture)
  if (!places) {
    const all: number[] = []
    picture.pixels.forEach((value, at) => value !== HOLE && all.push(at))
    covered.set(picture, (places = Int32Array.from(all)))
  }
  return places
}

/** A picture in its own size. */
function stamp(picture: Picture, at: Box, box: Box, view: View, dot: Dot): void {
  const { width, pixels } = picture
  for (const place of coveredBy(picture)) {
    const row = Math.floor(place / width)
    const [x, y] = [at.x + place - row * width, at.y + row]
    if (x < view.left || x >= view.right || y < view.top || y >= view.bottom) continue
    dot((y - box.y) * box.width + x - box.x, pixels[place]!, 0)
  }
}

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
  const { width: wide, height: high } = at
  if (wide === width && high === height && !mirror && across === 1 && down === 1)
    return stamp(picture, at, box, view, dot)
  const [left, right] = [Math.max(at.x, view.left), Math.min(at.x + at.width, view.right)]
  const [top, bottom] = [Math.max(at.y, view.top), Math.min(at.y + at.height, view.bottom)]
  if (right - left > columns.length) columns = new Int16Array(right - left)
  if (bottom - top > rows.length) rows = new Int16Array(bottom - top)
  texels(columns, left, right, at.x, at.width, width, across, mirror === 'x' || mirror === 'b')
  texels(rows, top, bottom, at.y, at.height, height, down, mirror === 'y' || mirror === 'b')
  for (let y = top; y < bottom; y++) {
    const row = rows[y - top]!
    if (row === HOLE) continue
    const to = (y - box.y) * box.width - box.x
    for (let x = left; x < right; x++) {
      const column = columns[x - left]!
      const value = column === HOLE ? HOLE : pixels[row * width + column]!
      if (value !== HOLE) dot(to + x, value, 0)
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

/** Corners of a picture that is turned around the middle of its covered part (004f9bc0). */
function cornersOf({ x, y, width, height, turn = 0, file, picture: number }: SpriteItem) {
  const picture = pictureOf(file, number)
  const part = coveredPart(picture)
  let [middleX, middleY, wide, high] = [x + width / 2, y + height / 2, width, height]
  if (!turn) {
    const [across, down] = [width / picture.width, height / picture.height]
    ;[wide, high] = [part.width * across, part.height * down]
    ;[middleX, middleY] = [x + part.x * across + wide / 2, y + part.y * down + high / 2]
  }
  const [sin, cos] = [Math.sin((turn * Math.PI) / 1024), Math.cos((turn * Math.PI) / 1024)]
  return [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([right, down]) => {
    const [a, b] = [(right! - 0.5) * wide, (down! - 0.5) * high]
    return [
      middleX + a * cos + b * sin,
      middleY - a * sin + b * cos,
      part.x + right! * (part.width - 1),
      part.y + down! * (part.height - 1),
    ]
  })
}

/** Twice the size of the triangle of an edge and a point. Its sign says on which side it lies. */
const side = (from: number[], to: number[], x: number, y: number) =>
  (to[0]! - from[0]!) * (y - from[1]!) - (to[1]! - from[1]!) * (x - from[0]!)

/** Whether points on this edge belong to the triangle, as on a graphics card: top and left. */
const isOwn = (from: number[], to: number[]) =>
  to[1]! < from[1]! || (!(to[1]! - from[1]!) && to[0]! > from[0]!)

/** Fills a triangle. Corners with a place on a picture behind x and y give each pixel its own. */
function triangle(a: number[], b: number[], c: number[], box: Box, view: View, dot: Dot): void {
  const size = side(a, b, c[0]!, c[1]!)
  if (!size) return
  if (size < 0) return triangle(a, c, b, box, view, dot)
  const [ownA, ownB, ownC] = [isOwn(b, c), isOwn(c, a), isOwn(a, b)]
  const [uA, uB, uC] = [(a[2] ?? 0) / size, (b[2] ?? 0) / size, (c[2] ?? 0) / size]
  const [vA, vB, vC] = [(a[3] ?? 0) / size, (b[3] ?? 0) / size, (c[3] ?? 0) / size]
  const left = Math.max(Math.ceil(Math.min(a[0]!, b[0]!, c[0]!)), view.left)
  const right = Math.min(Math.ceil(Math.max(a[0]!, b[0]!, c[0]!)), view.right)
  const top = Math.max(Math.ceil(Math.min(a[1]!, b[1]!, c[1]!)), view.top)
  const bottom = Math.min(Math.ceil(Math.max(a[1]!, b[1]!, c[1]!)), view.bottom)
  // A corner weighs as much as the edge opposite to it is far away. So much more with each pixel
  const [stepA, stepB, stepC] = [b[1]! - c[1]!, c[1]! - a[1]!, a[1]! - b[1]!]
  for (let y = top; y < bottom; y++) {
    const to = (y - box.y) * box.width - box.x
    const [startA, startB, startC] = [side(b, c, 0, y), side(c, a, 0, y), side(a, b, 0, y)]
    // Left of `from` some weight is below 0, and from `end` on
    let [from, end] = [left, right]
    for (const [start, step] of [
      [startA, stepA],
      [startB, stepB],
      [startC, stepC],
    ] as const) {
      if (step > 0) from = Math.max(from, Math.ceil(-start / step - ROUNDING))
      else if (step < 0) end = Math.min(end, Math.floor(-start / step + ROUNDING) + 1)
      else if (start < 0) end = from
    }
    for (let x = from; x < end; x++) {
      const weightA = startA + x * stepA
      const weightB = startB + x * stepB
      const weightC = startC + x * stepC
      if (weightA < 0 || weightB < 0 || weightC < 0) continue
      if ((!weightA && !ownA) || (!weightB && !ownB) || (!weightC && !ownC)) continue
      dot(
        to + x,
        weightA * uA + weightB * uB + weightC * uC,
        weightA * vA + weightB * vB + weightC * vC
      )
    }
  }
}
