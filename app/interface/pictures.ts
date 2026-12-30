/**
 * The original's picture files: sprites and letters ("PSFB"), and the painted backgrounds of
 * the menus. A picture is bytes, one for each pixel. What a byte means depends on its use: a
 * colour of the palette as a rule, a row of a table for shadows and glass.
 */
import { eachRun } from '../../bridge/shared.ts'
import { continued, type Side } from './wall.ts'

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

interface Bank {
  /** Its file has one of these two names. */
  paths: [string, string]
  content: Uint8Array | undefined
  pictures: (Picture | undefined)[]
}
/** Every file that somebody has asked for. */
const banks = new Map<string, Bank>()

function bankOf(name: string): Bank {
  const known = banks.get(name)
  if (known?.content) return known
  const path = `${/^(fe|igm)/.test(name) ? 'data/fenew' : 'data'}/${name}`
  const paths: Bank['paths'] = [`${path}.dat`, `${path}.spr`]
  const bank: Bank = { paths, content: find(paths), pictures: [] }
  banks.set(name, bank)
  // Somebody has asked for it before it was there
  if (known && bank.content) renew()
  return bank
}
const find = ([dat, spr]: Bank['paths']) => read(dat) ?? read(spr)

/** A file of the interface by its name without folder and ending, such as `hfx0-0`. */
export const contentOf = (name: string): Uint8Array | undefined => bankOf(name).content

/** Counts how often files were replaced or came late. What is made from them may be old then, see `kept`. */
export let edition = 0
function renew() {
  beyond = undefined
  edition++
}

/** Forgets files that a mod has replaced since the last call. True: there were some. */
export function forgetOldFiles(): boolean {
  let some = false
  for (const [name, { paths, content }] of banks) {
    if (find(paths) !== content) some = banks.delete(name)
  }
  if (some) renew()
  return some
}

/**
 * The wall behind the menus. `${WALL} left` is what continues it on a wide screen, see wall.ts.
 * `febackg1 left` continues that of the title page, which is the same wall with other pictures.
 */
export const WALL = 'febackg0'
let beyond: ReturnType<typeof continued> | undefined
/** Makes what the strips have in common, if nobody has asked for one yet. */
export const beside = () => (beyond ??= continued(pictureOf(WALL, 0), contentOf('fepal0')!))

/** A picture of a file by its number. One that does not exist has no size. */
export function pictureOf(file: string, number: number, full = false): Picture {
  const space = file.indexOf(' ')
  if (space > 0) {
    return beside()(file.slice(space + 1) as Side, number, pictureOf(file.slice(0, space), 0))
  }
  const { content, pictures } = bankOf(file)
  if (!content) return NOTHING
  // The bar of a window needs both ends. The small texture of the original loses one of them.
  if (full && file.startsWith('igm')) return unpack(content, number)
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

function unpack(content: Uint8Array, number: number): Picture {
  const data = new DataView(content.buffer, content.byteOffset, content.byteLength)
  if (number < 0 || number >= data.getUint32(4, true)) return NOTHING
  const entry = 8 + 8 * number
  const [width, height] = [data.getUint16(entry, true), data.getUint16(entry + 2, true)]
  const pixels = new Int16Array(width * height).fill(HOLE)
  eachRun(data, data.getUint32(entry + 4, true), height, (row, x, length, from) =>
    pixels.set(content.subarray(from, from + length), row * width + x)
  )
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
