/**
 * Makes a font for the browser out of the letters of the original, which are little pictures. So text
 * in windows is ordinary text, and stays sharp at any size.
 *
 * Every colour of a letter is a shape of its own (the tables COLR and CPAL): the darkest is the whole
 * letter, and each brighter one lies on top of it with all that are brighter still. So no gap shows
 * between two colours where a pixel of the letter does not end at one of the screen.
 */
import type { Drawn } from '../../parts.ts'

/** Units of the font in a pixel of a letter, and in its `font-size`: 16 pixels. */
const PIXEL = 64
const EM = 16 * PIXEL
/** Character of the first letter. */
export const FIRST = 32
/** The palettes: the colours multiplied by these. As they are, golden for headings, and those of the tribes. */
export const TINTS = Object.entries({
  plain: [255, 255, 255],
  gold: [255, 200, 90],
  blue: [120, 185, 340],
  red: [255, 130, 110],
  yellow: [255, 235, 80],
  green: [130, 235, 110],
})
/** Gives these fonts their palettes by name. A build would drop the fonts of such a rule in a file. */
export const palettesOf = (fonts: string[]): string =>
  TINTS.map(
    ([name], i) =>
      `@font-palette-values --${name} { font-family: ${fonts.map(font => `'${font}'`)}; base-palette: ${i} }`
  ).join('\n')

type Point = readonly [x: number, y: number]
/** Numbers of 1, 2 or 4 bytes, the highest byte first. */
type Bytes = number[]
const u16 = (...values: number[]): Bytes => values.flatMap(one => [(one >> 8) & 255, one & 255])
const u32 = (...values: number[]): Bytes => values.flatMap(one => u16(one >>> 16, one & 0xffff))

/** The edges around all that `has` says, clockwise, from corner to corner. */
export function outline(
  width: number,
  height: number,
  has: (x: number, y: number) => boolean
): Point[][] {
  /** Where the edges from a corner lead, by the numbers of the corners. */
  const next = new Map<number, number[]>()
  const across = width + 1
  const isSet = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && has(x, y)
  const edge = (from: number, to: number) => {
    const others = next.get(from)
    if (others) others.push(to)
    else next.set(from, [to])
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!isSet(x, y)) continue
      const above = y * across + x
      const below = above + across
      if (!isSet(x, y - 1)) edge(above, above + 1)
      if (!isSet(x + 1, y)) edge(above + 1, below + 1)
      if (!isSet(x, y + 1)) edge(below + 1, below)
      if (!isSet(x - 1, y)) edge(below, above)
    }
  const shapes: Point[][] = []
  for (const [start, ends] of next)
    while (ends.length) {
      const points: Point[] = []
      let at = start
      for (let to; (to = next.get(at)?.pop()) !== undefined; at = to)
        points.push([at % across, Math.floor(at / across)])
      // Only where it turns
      shapes.push(
        points.filter(([x, y], i) => {
          const [before, after] = [points.at(i - 1)!, points[(i + 1) % points.length]!]
          return !((before[0] === x && after[0] === x) || (before[1] === y && after[1] === y))
        })
      )
    }
  return shapes
}

/** A shape as the table glyf has it. `top` is the height of row 0. */
function glyph(shapes: Point[][], top: number): Bytes {
  if (!shapes.length) return []
  const points = shapes.flat().map(([x, y]) => [x * PIXEL, (top - y) * PIXEL] as const)
  const [all, down] = [points.map(([x]) => x), points.map(([, y]) => y)]
  const [flags, across, along]: Bytes[] = [[], [], []]
  let [lastX, lastY] = [0, 0]
  for (const [x, y] of points) {
    // On the line, and no bytes for a coordinate that stays the same
    flags!.push(1 | (x === lastX ? 0x10 : 0) | (y === lastY ? 0x20 : 0))
    if (x !== lastX) across!.push(...u16(x - lastX))
    if (y !== lastY) along!.push(...u16(y - lastY))
    ;[lastX, lastY] = [x, y]
  }
  let end = -1
  const bytes = [
    ...u16(shapes.length, Math.min(...all), Math.min(...down), Math.max(...all), Math.max(...down)),
    ...u16(...shapes.map(shape => (end += shape.length)), 0),
    ...flags!,
    ...across!,
    ...along!,
  ]
  while (bytes.length % 4) bytes.push(0)
  return bytes
}

/** Of a colour as a number, to put them in order. */
const brightness = (colour: number) =>
  3 * (colour >> 16) + 6 * ((colour >> 8) & 255) + (colour & 255)

/** The colour of a pixel as a number, or -1 where there is nothing. */
const colourAt = ({ pixels, width }: Drawn, x: number, y: number) => {
  const at = 4 * (y * width + x)
  return pixels[at + 3] ? (pixels[at]! << 16) | (pixels[at + 1]! << 8) | pixels[at + 2]! : -1
}

/** From dark to bright. */
function stepsOf(letter: Drawn): number[] {
  const own = new Set<number>()
  for (let y = 0; y < letter.height; y++)
    for (let x = 0; x < letter.width; x++) own.add(colourAt(letter, x, y))
  own.delete(-1)
  return [...own].toSorted((a, b) => brightness(a) - brightness(b))
}
/** Red, green and blue of a colour in a palette. */
const tintedBy = (colour: number, [, tint]: (typeof TINTS)[number]) =>
  [colour >> 16, colour >> 8, colour].map((part, i) =>
    Math.min(((part & 255) * tint[i]!) / 255, 255)
  )

/** All letters as one picture, with the same shapes as in the font: so many in a row, each in a field of this size. */
export function sheetOf(letters: Drawn[], tint: number, row: number, wide: number, high: number) {
  const shapes = letters.flatMap((letter, i) => {
    const steps = stepsOf(letter)
    const rank = new Map(steps.map((colour, step) => [colour, step]))
    const [left, top] = [(i % row) * wide, Math.floor(i / row) * high]
    return steps.map((colour, step) => {
      const has = (x: number, y: number) => (rank.get(colourAt(letter, x, y)) ?? -1) >= step
      const lines = outline(letter.width, letter.height, has).map(
        points => `M${points.map(([x, y]) => `${left + x} ${top + y}`).join('L')}Z`
      )
      return `<path fill="rgb(${tintedBy(colour, TINTS[tint]!).map(Math.round)})" d="${lines.join('')}"/>`
    })
  })
  const size = `${row * wide} ${Math.ceil(letters.length / row) * high}`
  const [width, height] = size.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${size}">${shapes.join('')}</svg>`
}

export function fontOf(name: string, { height, letters }: { height: number; letters: Drawn[] }) {
  const colours: number[] = []
  /** Glyph 0 stands for what the font does not have, then come the letters, then their colours. */
  const glyphs: Bytes[] = [[], ...letters.map(() => [])]
  const [bases, layers]: Bytes[] = [[], []]
  let layerCount = 0
  letters.forEach((letter, i) => {
    const steps = stepsOf(letter)
    const rank = new Map(steps.map((colour, step) => [colour, step]))
    // Windows refuses the whole font for a letter without colours, such as the space
    if (steps.length) bases!.push(...u16(i + 1, layerCount, steps.length))
    steps.forEach((colour, step) => {
      const has = (x: number, y: number) => (rank.get(colourAt(letter, x, y)) ?? -1) >= step
      const shape = glyph(outline(letter.width, letter.height, has), height)
      const number = step ? glyphs.push(shape) - 1 : i + 1
      glyphs[number] = shape
      if (!colours.includes(colour)) colours.push(colour)
      layers!.push(...u16(number, colours.indexOf(colour)))
      layerCount++
    })
  })

  const deepest = Math.max(...letters.map(letter => letter.height)) - height
  const widest = Math.max(...letters.map(letter => letter.width)) * PIXEL
  const [ascent, descent] = [height * PIXEL, deepest * PIXEL]
  const last = FIRST + letters.length - 1
  let at = 0
  const places = [0, ...glyphs.map(shape => (at += shape.length))]
  // Each with its left end, or it would move there
  const widths = glyphs.flatMap((shape, i) => [
    ...u16((letters[i - 1]?.width ?? 0) * PIXEL),
    ...(shape.length ? shape.slice(2, 4) : [0, 0]),
  ])
  const paint = (tint: number[]) =>
    colours.flatMap(colour => [
      ...[colour & 255, (colour >> 8) & 255, colour >> 16].map((part, i) =>
        Math.min((part * tint[2 - i]!) / 255, 255)
      ),
      255,
    ])
  const words = (text: string) => [...text].flatMap(letter => u16(letter.charCodeAt(0)))
  const names = [name, 'Regular', name, name, '1', name.replaceAll(' ', '')]
  let text = 0
  const [COLR, CPAL] = [14, 12 + 2 * TINTS.length]
  return assemble({
    COLR: [
      ...u16(0, bases!.length / 6),
      ...u32(COLR, COLR + bases!.length),
      ...u16(layerCount),
      ...bases!,
      ...layers!,
    ],
    CPAL: [
      ...u16(0, colours.length, TINTS.length, TINTS.length * colours.length),
      ...u32(CPAL),
      ...u16(...TINTS.map((_, i) => i * colours.length)),
      ...TINTS.flatMap(([, tint]) => paint(tint)),
    ],
    'OS/2': [
      ...u16(4, widest, 400, 5, 0, ...Array.from({ length: 10 }, () => EM / 2), 0),
      ...Array.from({ length: 10 }, () => 0),
      ...u32(1, 0, 0, 0, 0),
      ...u16(0x40, FIRST, last, ascent, -descent, 0, ascent, descent),
      ...u32(1, 0),
      ...u16(ascent, ascent, 0, FIRST, 1),
    ],
    // One stretch of characters, and the end that every table has
    cmap: [
      ...u16(0, 1, 3, 1),
      ...u32(12),
      ...u16(4, 32, 0, 4, 4, 1, 0, last, 0xffff, 0, FIRST, 0xffff, 1 - FIRST, 1, 0, 0),
    ],
    glyf: glyphs.flat(),
    head: [
      ...u32(0x10000, 0x10000, 0, 0x5f0f3cf5),
      ...u16(0, EM),
      ...u32(0, 0, 0, 0),
      ...u16(0, -descent, widest, ascent, 0, 8, 2, 1, 0),
    ],
    hhea: [
      ...u32(0x10000),
      ...u16(ascent, -descent, 0, widest, 0, 0, widest),
      ...u16(1, 0, 0, 0, 0, 0, 0, 0),
      ...u16(glyphs.length),
    ],
    hmtx: widths,
    loca: u32(...places),
    maxp: [...u32(0x10000), ...u16(glyphs.length, 1000, 100, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)],
    name: [
      ...u16(0, names.length, 6 + 12 * names.length),
      ...names.flatMap((one, i) => {
        const row = u16(3, 1, 0x409, i + 1, 2 * one.length, text)
        text += 2 * one.length
        return row
      }),
      ...words(names.join('')),
    ],
    post: u32(0x30000, 0, 0, 0, 0, 0, 0, 0),
  })
}

/** All tables behind a list of them. Browsers want them in the order of their names. */
function assemble(tables: Record<string, Bytes>): Uint8Array<ArrayBuffer> {
  const all = Object.entries(tables)
  const power = Math.floor(Math.log2(all.length))
  const range = 16 * 2 ** power
  let at = 12 + 16 * all.length
  const list = all.flatMap(([tag, bytes]) => {
    const row = [
      ...[...tag].map(letter => letter.charCodeAt(0)),
      ...u32(sumOf(bytes), at, bytes.length),
    ]
    at += (bytes.length + 3) & ~3
    return row
  })
  const font = new Uint8Array(at)
  font.set([...u32(0x10000), ...u16(all.length, range, power, 16 * all.length - range), ...list])
  let to = 12 + 16 * all.length
  for (const [, bytes] of all) {
    font.set(bytes, to)
    to += (bytes.length + 3) & ~3
  }
  return font
}

function sumOf(bytes: Bytes): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i++)
    sum = (sum + ((bytes[i]! << (24 - 8 * (i & 3))) >>> 0)) >>> 0
  return sum
}
