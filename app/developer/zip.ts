/** Zip files whose contents are packed already, so they only lie in them one after the other. */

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

/** Reads what `zip` has written. */
export function unzip(content: Content): Map<string, Content> {
  const data = new DataView(content.buffer, content.byteOffset, content.length)
  const files = new Map<string, Content>()
  for (let at = 0; data.getUint32(at, true) === FILE;) {
    const [way, size] = [data.getUint16(at + 8, true), data.getUint32(at + 18, true)]
    const [name, more] = [data.getUint16(at + 26, true), data.getUint16(at + 28, true)]
    if (way || data.getUint16(at + 6, true) & 8)
      throw new Error('Somebody has packed this zip anew. Please unpack it, and take recording.gz')
    const start = at + FILE_SIZE + name + more
    const path = new TextDecoder().decode(content.subarray(at + FILE_SIZE, start - more))
    files.set(path, content.slice(start, (at = start + size)))
  }
  return files
}
