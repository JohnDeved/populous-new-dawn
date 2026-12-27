import { crc32, deflateRawSync } from 'node:zlib'

/** A zip file, as programs write them. */
export function zip(files: Record<string, string>, packs = true): Uint8Array<ArrayBuffer> {
  const [parts, list]: Buffer[][] = [[], []]
  let at = 0
  for (const [name, text] of Object.entries(files)) {
    const [path, content] = [Buffer.from(name), Buffer.from(text)]
    const packed = packs ? deflateRawSync(content) : content
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(packs ? 8 : 0, 4)
    common.writeUInt32LE(crc32(content), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(content.length, 18)
    common.writeUInt16LE(path.length, 22)
    const end = Buffer.alloc(14)
    end.writeUInt32LE(at, 10)
    list!.push(Buffer.from('PK\x01\x02'), Buffer.alloc(2), Buffer.from(common), end, path)
    // In front of the file there is more than in the list, as some programs do it
    common.writeUInt16LE(4, 24)
    parts!.push(Buffer.from('PK\x03\x04'), common, path, Buffer.alloc(4), packed)
    at += 34 + path.length + packed.length
  }
  const all = Buffer.concat(list!)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06')
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(all.length, 12)
  end.writeUInt32LE(at, 16)
  return new Uint8Array(Buffer.concat([...parts!, all, end]))
}
