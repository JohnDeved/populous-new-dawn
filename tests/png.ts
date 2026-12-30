import { deflateSync, inflateSync, crc32 } from 'node:zlib'

/** Colours only, three bytes per pixel, row by row. */
export interface Pixels {
  width: number
  height: number
  data: Uint8Array
}

const HEAD = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')

/** Reads what Chromium and Pillow write: 8 bits per channel, with or without opacity. */
export function readPng(file: Buffer): Pixels {
  const [width, height, channels] = [
    file.readUInt32BE(16),
    file.readUInt32BE(20),
    file[25] === 6 ? 4 : 3,
  ]
  const packed: Buffer[] = []
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    const [length, kind] = [file.readUInt32BE(at), file.toString('latin1', at + 4, at + 8)]
    if (kind === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + length))
  }
  const raw = inflateSync(Buffer.concat(packed))
  const row = width * channels
  const data = new Uint8Array(width * height * 3)
  let above = new Uint8Array(row)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]
    const line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1))
    for (let i = 0; i < row; i++) {
      const left = line[i - channels] ?? 0
      const up = above[i]!
      const corner = above[i - channels] ?? 0
      if (filter === 1) line[i]! += left
      else if (filter === 2) line[i]! += up
      else if (filter === 3) line[i]! += (left + up) >> 1
      else if (filter === 4) line[i]! += nearest(left, up, corner)
    }
    for (let x = 0; x < width; x++)
      data.set(line.subarray(x * channels, x * channels + 3), (y * width + x) * 3)
    above = line
  }
  return { width, height, data }
}

function nearest(left: number, up: number, corner: number): number {
  const [a, b, c] = [
    Math.abs(up - corner),
    Math.abs(left - corner),
    Math.abs(left + up - 2 * corner),
  ]
  if (a <= b && a <= c) return left
  return b <= c ? up : corner
}

/** `data` has three bytes per pixel, or four with opacity. */
export function writePng({ width, height, data }: Pixels): Buffer {
  const channels = data.length / (width * height)
  const row = width * channels
  const raw = Buffer.alloc((row + 1) * height)
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * row, (y + 1) * row), y * (row + 1) + 1)
  const size = Buffer.alloc(13)
  size.writeUInt32BE(width)
  size.writeUInt32BE(height, 4)
  size.set([8, channels === 4 ? 6 : 2], 8)
  return Buffer.concat([
    HEAD,
    part('IHDR', size),
    part('IDAT', deflateSync(raw)),
    part('IEND', Buffer.alloc(0)),
  ])
}

function part(kind: string, content: Buffer): Buffer {
  const out = Buffer.alloc(content.length + 12)
  out.writeUInt32BE(content.length)
  out.write(kind, 4, 'latin1')
  out.set(content, 8)
  out.writeUInt32BE(crc32(out.subarray(4, content.length + 8)), content.length + 8)
  return out
}
