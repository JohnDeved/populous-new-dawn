/** Files with pictures of the original ("PSFB"): each row is a list of runs, see app/docs/platform.md. */
import type { Drawn } from '../parts.ts'

/** Bytes of the start, and of each entry: width, height and where the rows begin. */
const [START, ENTRY] = [8, 8]
const LONGEST_RUN = 127
/** Less opacity than this is a hole. */
const SEEN = 128
/** Numbers of the palette that have the same colour in all landscapes. */
const SAME = [130, ...range(140, 147), ...range(158, 255)]

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

/** The numbers nearest to colours, or -1 for a hole. */
function numbered(palette: Uint8Array): (picture: Drawn, at: number) => number {
  const known = new Map<number, number>()
  return ({ pixels }, at) => {
    const [red, green, blue, opacity] = pixels.subarray(4 * at, 4 * at + 4) as unknown as number[]
    if (opacity! < SEEN) return -1
    const colour = (red! << 16) | (green! << 8) | blue!
    let found = known.get(colour)
    if (found === undefined) {
      let least = Infinity
      for (const one of SAME) {
        const [r, g, b] = palette.subarray(4 * one, 4 * one + 3)
        const far = (r! - red!) ** 2 + (g! - green!) ** 2 + (b! - blue!) ** 2
        if (far < least) [least, found] = [far, one]
      }
      known.set(colour, found!)
    }
    return found!
  }
}

function rowsOf(picture: Drawn, numberAt: ReturnType<typeof numbered>): number[] {
  const { width, height } = picture
  const rows: number[] = []
  for (let y = 0; y < height; y++) {
    const row = Array.from({ length: width }, (_, x) => numberAt(picture, y * width + x))
    for (let x = 0; x < width;) {
      const isHole = row[x]! < 0
      let run = 1
      while (run < LONGEST_RUN && x + run < width && row[x + run]! < 0 === isHole) run++
      rows.push(isHole ? 256 - run : run)
      if (!isHole) rows.push(...row.slice(x, x + run))
      x += run
    }
    rows.push(0)
  }
  return rows
}

/** The file with other pictures under these numbers, and with more of them if there are new numbers. */
export function withPictures(
  file: Uint8Array | undefined,
  pictures: Record<number, Drawn>,
  palette: Uint8Array
): Uint8Array {
  const old = file ?? new Uint8Array([...'PSFB'].map(one => one.charCodeAt(0)).concat(0, 0, 0, 0))
  const before = new DataView(old.buffer, old.byteOffset, old.length)
  const had = before.getUint32(4, true)
  const numbers = Object.keys(pictures).map(Number)
  const count = Math.max(had, ...numbers.map(number => number + 1))
  const numberAt = numbered(palette)
  const rows = numbers.map(number => rowsOf(pictures[number]!, numberAt))
  // The new rows come behind all others, and new entries move those
  const moved = ENTRY * (count - had)
  const result = new Uint8Array(
    old.length + moved + rows.reduce((sum, { length }) => sum + length, 0)
  )
  const table = START + ENTRY * had
  result.set(old.subarray(0, table))
  result.set(old.subarray(table), table + moved)
  const data = new DataView(result.buffer)
  data.setUint32(4, count, true)
  for (let i = 0; i < had; i++) {
    const at = START + ENTRY * i + 4
    data.setUint32(at, data.getUint32(at, true) + moved, true)
  }
  let end = old.length + moved
  for (const [i, number] of numbers.entries()) {
    const { width, height } = pictures[number]!
    const at = START + ENTRY * number
    data.setUint16(at, width, true)
    data.setUint16(at + 2, height, true)
    data.setUint32(at + 4, end, true)
    result.set(rows[i]!, end)
    end += rows[i]!.length
  }
  return result
}
