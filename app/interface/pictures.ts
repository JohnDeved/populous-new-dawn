/**
 * The original's picture files: sprites and letters ("PSFB"), and the painted backgrounds of
 * the menus. A picture is bytes, one for each pixel. What a byte means depends on its use: a
 * colour of the palette as a rule, a row of a table for shadows and glass.
 */

/** Such a pixel shows what is below. */
export const HOLE = -1

export interface Picture {
  readonly width: number
  readonly height: number
  /** Row by row, 0 to 255 or HOLE. */
  readonly pixels: Int16Array
}

const NOTHING: Picture = { width: 0, height: 0, pixels: new Int16Array() }

/** Files that are nothing but the pixels of one picture. */
const RAW: Record<string, [width: number, height: number, hole?: number]> = {
  febackg0: [640, 480],
  febackg1: [640, 480],
  loadlog2: [130, 161, 0],
}

/** Width of the strip of a wall that is repeated beside it on a wide screen. */
const STRIP = 100

let read: (path: string) => Uint8Array | undefined = () => undefined

/** Where the game's files come from. Ask before anything is drawn. */
export function readPicturesFrom(source: typeof read): void {
  read = source
}

interface Bank {
  /** Its file has one of these two names. */
  paths: [string, string]
  content: Uint8Array | undefined
  pictures: (Picture | undefined)[]
}
/** Every file that somebody has asked for. */
const banks = new Map<string, Bank>()

function bankOf(name: string): Bank {
  let bank = banks.get(name)
  if (!bank) {
    const path = `${/^(fe|igm)/.test(name) ? 'data/fenew' : 'data'}/${name}`
    const paths: Bank['paths'] = [`${path}.dat`, `${path}.spr`]
    banks.set(name, (bank = { paths, content: find(paths), pictures: [] }))
  }
  return bank
}
const find = ([dat, spr]: Bank['paths']) => read(dat) ?? read(spr)

/** A file of the interface by its name without folder and ending, such as `hfx0-0`. */
export const contentOf = (name: string): Uint8Array | undefined => bankOf(name).content

/** Counts how often files were replaced. What is made from them may be old then, see `kept`. */
export let edition = 0

/**
 * Forgets files that a mod has replaced since the last call. True: there were some, and what
 * is painted may be old.
 */
export function forgetOldFiles(): boolean {
  let some = false
  for (const [name, { paths, content }] of banks) {
    if (find(paths) !== content) some = banks.delete(name)
  }
  if (some) sides.clear()
  if (some) edition++
  return some
}

/**
 * What continues a wall of the menus at one of its sides: its outer strip mirrored, and that again
 * as it is.
 */
function beyond(wall: string, side: string): Picture {
  const whole = pictureOf(wall, 0)
  const upright = side === 'left' || side === 'right'
  const last = (upright ? whole.width : whole.height) - 1
  const width = upright ? 2 * STRIP : whole.width
  const height = upright ? whole.height : 2 * STRIP
  const pixels = new Int16Array(width * height)
  // `way` counts from the edge outwards. Left and above the picture ends at the edge
  const place = (at: number) => {
    const first = side === 'left' || side === 'top'
    const way = first ? 2 * STRIP - 1 - at : at
    const from = way < STRIP ? way : 2 * STRIP - 1 - way
    return first ? from : last - from
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = upright ? y * whole.width + place(x) : place(y) * whole.width + x
      pixels[y * width + x] = whole.pixels[from]!
    }
  return { width, height, pixels }
}
const sides = new Map<string, Picture>()

/**
 * A picture of a file by its number. One that does not exist has no size. `febackg0 left` is what
 * continues that wall on a wide screen, also right, top and bottom.
 */
export function pictureOf(file: string, number: number): Picture {
  const space = file.indexOf(' ')
  if (space > 0) {
    let strip = sides.get(file)
    if (!strip) sides.set(file, (strip = beyond(file.slice(0, space), file.slice(space + 1))))
    return strip
  }
  const { content, pictures } = bankOf(file)
  if (!content) return NOTHING
  return (pictures[number] ??= RAW[file]
    ? rawPicture(content, ...RAW[file])
    : /^(hfx|igm)/.test(file)
      ? coarse(unpack(content, number))
      : unpack(content, number))
}

function rawPicture(content: Uint8Array, width: number, height: number, hole = HOLE): Picture {
  return {
    width,
    height,
    pixels: Int16Array.from(content, value => (value === hole ? HOLE : value)),
  }
}

/**
 * A row is a list of signed lengths: so many bytes follow, or so many pixels stay open. 0 ends it.
 */
function unpack(content: Uint8Array, number: number): Picture {
  const data = new DataView(content.buffer, content.byteOffset, content.byteLength)
  if (number < 0 || number >= data.getUint32(4, true)) return NOTHING
  const entry = 8 + 8 * number
  const [width, height] = [data.getUint16(entry, true), data.getUint16(entry + 2, true)]
  const pixels = new Int16Array(width * height).fill(HOLE)
  let from = data.getUint32(entry + 4, true)
  for (let row = 0; row < height; row++) {
    let to = row * width
    for (let length; (length = data.getInt8(from++)); to += Math.abs(length)) {
      if (length < 0) continue
      pixels.set(content.subarray(from, from + length), to)
      from += length
    }
  }
  return { width, height, pixels }
}

/** The part of a picture that is not empty. */
export function coveredPart({ width, height, pixels }: Picture) {
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let at = 0; at < pixels.length; at++) {
    if (pixels[at] === HOLE) continue
    const [x, y] = [at % width, Math.floor(at / width)]
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** Side of the largest texture for a picture. */
const LARGEST = 64
/** In the file a longer row of pixels is several runs. */
const LONGEST_RUN = 127

/**
 * The original halves a picture until its covered part fits into a texture (004608a0, 00476a30),
 * and stretches it again. So large sparkles look coarse. It keeps every second row, and every
 * second pixel counted from the start of each run.
 */
function coarse(picture: Picture): Picture {
  const { width, height, pixels } = picture
  const { x: left, y: top, width: wide, height: high } = coveredPart(picture)
  const [right, bottom] = [left + wide, top + high]
  let step = 1
  while (Math.max(wide, high) > LARGEST * step) step *= 2
  if (step === 1) return picture
  const [across, down] = [Math.ceil(wide / step), Math.ceil(high / step)]
  const small = new Int16Array(across * down).fill(HOLE)
  for (let y = Math.ceil(top / step) * step; y < bottom; y += step) {
    const to = Math.floor((y - top) / step) * across
    for (let x = left, run = 0; x < right; x++) {
      const value = pixels[y * width + x]!
      if (value === HOLE || run === LONGEST_RUN) run = 0
      if (value === HOLE) continue
      if (run++ % step === 0) small[to + Math.floor((x - left) / step)] = value
    }
  }
  const large = new Int16Array(pixels.length).fill(HOLE)
  for (let y = 0; y < high; y++) {
    const from = Math.floor((y * down) / high) * across
    for (let x = 0; x < wide; x++)
      large[(top + y) * width + left + x] = small[from + Math.floor((x * across) / wide)]!
  }
  return { width, height, pixels: large }
}
