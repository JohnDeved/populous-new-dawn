/** Zip files: reads those of mods and of reports, and writes those of reports. */

type Content = Uint8Array<ArrayBuffer>
/** Marks of a file, of its entry in the list, and of the end. */
const [FILE, ENTRY, END] = [0x04034b50, 0x02014b50, 0x06054b50]
/** Bytes of each, without names. */
const [FILE_SIZE, ENTRY_SIZE, END_SIZE] = [30, 46, 22]
/** Version 2.0, and the bit that says that names are UTF-8. */
const [VERSION, UTF8] = [20, 0x800]

const TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = i & 1 ? (i >>> 1) ^ 0xedb88320 : i >>> 1
  return i
})
function crc32(content: Content): number {
  let sum = -1
  for (const byte of content) sum = TABLE[(sum ^ byte) & 0xff]! ^ (sum >>> 8)
  return ~sum >>> 0
}

/** The contents are packed already, so they only lie in it one after the other. */
export function zip(files: ReadonlyMap<string, Content>, date = new Date()): Blob {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  const [parts, list]: [Content[], Content[]] = [[], []]
  let at = 0
  for (const [name, content] of files) {
    const path = new TextEncoder().encode(name)
    /** What both places say of a file. */
    const common = [VERSION, UTF8, 0, time, day] as const
    const sizes = [crc32(content), content.length, content.length] as const
    const file = head(FILE_SIZE, FILE, 4, common, sizes, path.length)
    const entry = head(ENTRY_SIZE, ENTRY, 6, common, sizes, path.length)
    entry.setUint16(4, VERSION, true)
    entry.setUint32(42, at, true)
    parts.push(bytes(file), path, content)
    list.push(bytes(entry), path)
    at += FILE_SIZE + path.length + content.length
  }
  const end = new DataView(new ArrayBuffer(END_SIZE))
  end.setUint32(0, END, true)
  end.setUint16(8, files.size, true)
  end.setUint16(10, files.size, true)
  end.setUint32(12, sizeOf(list), true)
  end.setUint32(16, at, true)
  return new Blob([...parts, ...list, bytes(end)], { type: 'application/zip' })
}

function head(
  size: number,
  mark: number,
  from: number,
  common: readonly number[],
  sizes: readonly number[],
  name: number
): DataView<ArrayBuffer> {
  const made = new DataView(new ArrayBuffer(size))
  made.setUint32(0, mark, true)
  common.forEach((value, i) => made.setUint16(from + 2 * i, value, true))
  sizes.forEach((value, i) => made.setUint32(from + 10 + 4 * i, value, true))
  made.setUint16(from + 22, name, true)
  return made
}
const bytes = ({ buffer }: DataView<ArrayBuffer>) => new Uint8Array(buffer)
const sizeOf = (parts: readonly Content[]) => parts.reduce((sum, { length }) => sum + length, 0)

export const isZip = (content: Uint8Array): boolean =>
  content[0] === 0x50 && content[1] === 0x4b && content[2] === 3 && content[3] === 4

/** The two ways to pack a file that everybody uses. */
const [STORED, DEFLATED] = [0, 8]
const words = new TextDecoder()

/** Bytes: the longest note at the end of a zip file, and the most that one may hold, unpacked. */
const [NOTE, MOST] = [0xffff, 200_000_000]
const damaged = (cause?: unknown) => new Error('This zip file is damaged', { cause })

/** Any zip file. The list of files stands at the end. Folders are in it too, and are left out. */
export async function unzip(content: Content): Promise<Map<string, Content>> {
  try {
    return await read(content)
  } catch (error) {
    // A place in it lies behind its end
    throw error instanceof RangeError ? damaged(error) : error
  }
}

async function read(content: Content): Promise<Map<string, Content>> {
  const data = new DataView(content.buffer, content.byteOffset, content.length)
  let end = content.length - END_SIZE
  const first = Math.max(end - NOTE, 0)
  while (end >= first && data.getUint32(end, true) !== END) end--
  if (end < first) throw damaged()
  const files = new Map<string, Content>()
  let room = MOST
  let at = data.getUint32(end + 16, true)
  for (let left = data.getUint16(end + 10, true); left; left--) {
    if (data.getUint32(at, true) !== ENTRY) throw damaged()
    const way = data.getUint16(at + 10, true)
    const packed = data.getUint32(at + 20, true)
    const [name, extra, note] = [28, 30, 32].map(place => data.getUint16(at + place, true)) as [
      number,
      number,
      number,
    ]
    const path = words.decode(content.subarray(at + 46, at + 46 + name)).replaceAll('\\', '/')
    // The lengths before the file itself can be others
    const from = data.getUint32(at + 42, true)
    const start = from + 30 + data.getUint16(from + 26, true) + data.getUint16(from + 28, true)
    at += 46 + name + extra + note
    if (path.endsWith('/')) continue
    if (way !== STORED && way !== DEFLATED)
      throw new Error(`${path} is packed in a way that this page does not know`)
    if (start + packed > content.length) throw damaged()
    const part = content.slice(start, start + packed)
    const file = way === STORED ? part : await inflate(part, room)
    room -= file.length
    files.set(path, file)
  }
  return files
}

/** `room`: it stops there, because a small file can be endless when it is unpacked. */
async function inflate(part: Content, room: number): Promise<Content> {
  const stream = new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const pieces: Content[] = []
  let size = 0
  const reader = stream.getReader()
  for (;;) {
    const { value, done } = await reader.read().catch((error: unknown) => {
      throw damaged(error)
    })
    if (done) break
    size += value.length
    if (size > room) {
      void reader.cancel()
      throw new Error('This zip file is too large')
    }
    pieces.push(value)
  }
  return new Uint8Array(await new Blob(pieces).arrayBuffer())
}
