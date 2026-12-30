/** The icon of the original program, for the browser's tab and for the game as an app. */
import { writePng } from '../tests/png.ts'

/** Kinds of resources: one picture, and the list of all sizes. */
const [PICTURE, LIST] = [3, 14]
/** Bytes of an entry of the list in the program and in a file, and of what is before the entries. */
const [ENTRY, FILE_ENTRY, HEAD] = [14, 16, 6]
/** Side of the largest one, in 24 bits. */
const LARGEST = 48
/** Side of the pictures for an app. */
const APP = 512
/** Behind the icon where the system cuts out a shape of its own. */
const BACKGROUND = [0x1a, 0x12, 0x08, 255] as const

/** `resources`: the section .rsrc, which lies at `address` from the begin of the program. */
export function iconsOf(resources: Buffer, address: number): Record<string, Buffer> {
  /** What a folder has under a number, or the first. The first folder has kinds, the last languages. */
  const inside = (folder: number, number?: number): number => {
    const count = resources.readUInt16LE(folder + 12) + resources.readUInt16LE(folder + 14)
    for (let at = folder + 16; at < folder + 16 + 8 * count; at += 8)
      if (number === undefined || resources.readUInt32LE(at) === number)
        return resources.readUInt32LE(at + 4) & 0x7fffffff
    throw new Error(`The program has no resource ${number}`)
  }
  const resource = (kind: number, number?: number) => {
    const at = inside(inside(inside(0, kind), number))
    const start = resources.readUInt32LE(at) - address
    return resources.subarray(start, start + resources.readUInt32LE(at + 4))
  }

  const list = resource(LIST)
  const entries = Array.from({ length: list.readUInt16LE(4) }, (_, i) =>
    list.subarray(HEAD + ENTRY * i, HEAD + ENTRY * (i + 1))
  )
  const pictures = entries.map(entry => resource(PICTURE, entry.readUInt16LE(12)))
  // A file has the place of each picture where the program has its number
  let place = HEAD + FILE_ENTRY * entries.length
  const heads = entries.map((entry, i) => {
    const head = Buffer.alloc(FILE_ENTRY)
    entry.copy(head, 0, 0, 12)
    head.writeUInt32LE(place, 12)
    place += pictures[i]!.length
    return head
  })
  const largest = pictures[entries.findIndex(([side]) => side === LARGEST)]!
  return {
    'icon.ico': Buffer.concat([list.subarray(0, HEAD), ...heads, ...pictures]),
    'icon.png': enlarged(largest, 10, [0, 0, 0, 0]),
    // All of the planet stays inside the circle that every system shows
    'icon-full.png': enlarged(largest, 8, BACKGROUND),
  }
}

/** Each pixel becomes a square, so it stays clean. */
function enlarged(icon: Buffer, by: number, behind: readonly number[]): Buffer {
  // Rows go upward and end at a multiple of 4 bytes. Behind the colours is a bit for each empty pixel
  const start = icon.readUInt32LE()
  const [row, maskRow] = [LARGEST * 3, Math.ceil(LARGEST / 32) * 4]
  const mask = start + row * LARGEST
  const edge = (APP - LARGEST * by) / 2
  const data = Buffer.alloc(APP * APP * 4)
  for (let i = 0; i < APP * APP; i++) {
    const x = Math.floor(((i % APP) - edge) / by)
    const y = LARGEST - 1 - Math.floor((Math.floor(i / APP) - edge) / by)
    const isInside = x >= 0 && x < LARGEST && y >= 0 && y < LARGEST
    const isEmpty = !isInside || (icon[mask + maskRow * y + (x >> 3)]! << (x & 7)) & 0x80
    const at = start + row * y + 3 * x
    data.set(isEmpty ? behind : [icon[at + 2]!, icon[at + 1]!, icon[at]!, 255], 4 * i)
  }
  return writePng({ width: APP, height: APP, data })
}
