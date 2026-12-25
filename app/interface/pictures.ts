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

let read: (path: string) => Uint8Array | undefined = () => undefined

/** Where the game's files come from. Ask before anything is drawn. */
export function readPicturesFrom(source: typeof read): void {
  read = source
}

function find(name: string): Uint8Array | undefined {
  const folder = /^(fe|igm)/.test(name) ? 'data/fenew' : 'data'
  return read(`${folder}/${name}.dat`) ?? read(`${folder}/${name}.spr`)
}

interface Bank {
  content: Uint8Array | undefined
  pictures: (Picture | undefined)[]
}
/** Every file that somebody has asked for. */
const banks = new Map<string, Bank>()

function bankOf(name: string): Bank {
  let bank = banks.get(name)
  if (!bank) banks.set(name, (bank = { content: find(name), pictures: [] }))
  return bank
}

/** A file of the interface by its name without folder and ending, such as `hfx0-0`. */
export const contentOf = (name: string): Uint8Array | undefined => bankOf(name).content

/**
 * Forgets files that a mod has replaced since the last call. True: there were some, and what
 * is painted may be old.
 */
export function forgetOldFiles(): boolean {
  let some = false
  for (const [name, { content }] of banks) {
    if (find(name) !== content) some = banks.delete(name)
  }
  return some
}

/** A picture of a file by its number. One that does not exist has no size. */
export function pictureOf(file: string, number: number): Picture {
  const { content, pictures } = bankOf(file)
  if (!content) return NOTHING
  return (pictures[number] ??= RAW[file]
    ? rawPicture(content, ...RAW[file])
    : file.startsWith('hfx')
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

/** A pixel that is not there, but has a colour for the pixels between it and its neighbours. */
export const FAINT = 256

/**
 * Empty pixels take the colour of a neighbour, beside them or else below or above. Without it
 * the edges of smooth pictures would be dark (00476cb0, 004b6e60).
 */
export function withEdges({ width, height, pixels: old }: Picture): Picture {
  const pixels = old.slice()
  const fill = (step: number, place: (at: number) => number, last: number) => {
    const before = pixels.slice()
    for (let at = 0; at < pixels.length; at++) {
      if (before[at] !== HOLE) continue
      const next = place(at) < last ? before[at + step]! : HOLE
      const near = next === HOLE && place(at) ? before[at - step]! : next
      if (near !== HOLE) pixels[at] = near | FAINT
    }
  }
  fill(1, at => at % width, width - 1)
  fill(width, at => Math.floor(at / width), height - 1)
  return { width, height, pixels }
}

/** Side of a tile of the models, 0 to 255. Its file has 8 in a row. */
const TILE_SIDE = 32

/** A tile of the models. `soft`: the lower half of a byte is its opacity. */
export function tileOf(file: string, tile: number, soft: boolean): Picture {
  const { content, pictures } = bankOf(file)
  if (!content) return NOTHING
  return (pictures[tile] ??= withEdges(readTile(content, tile, soft)))
}

function readTile(content: Uint8Array, tile: number, soft: boolean): Picture {
  const [size, across] = [TILE_SIDE, 8 * TILE_SIDE]
  const from = (tile >> 3) * size * across + (tile & 7) * size
  const pixels = Int16Array.from({ length: size * size }, (_, at) => {
    const byte = content[from + (at >> 5) * across + (at & 31)]!
    return (soft ? byte & 15 : byte) ? byte : HOLE
  })
  return { width: size, height: size, pixels }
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
      if (value === HOLE) run = 0
      else if (run++ % step === 0) small[to + Math.floor((x - left) / step)] = value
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
