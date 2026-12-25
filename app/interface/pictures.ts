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
