/**
 * Reads the few kinds of PNG the game has: 8 bits, with or without opacity. A browser that
 * decodes them itself changes the colours of half transparent pixels.
 */
export interface Pixels {
  width: number
  height: number
  /** Red, green, blue and opacity. */
  data: Uint8Array
}

export async function readPng(file: Uint8Array): Promise<Pixels> {
  const view = new DataView(file.buffer, file.byteOffset, file.length)
  const [width, height] = [view.getUint32(16), view.getUint32(20)]
  const size = file[25] === 6 ? 4 : 3
  const parts: Uint8Array<ArrayBuffer>[] = []
  for (let at = 8; at < file.length;) {
    const length = view.getUint32(at)
    // "IDAT"
    if (view.getUint32(at + 4) === 0x49444154) parts.push(file.slice(at + 8, at + 8 + length))
    at += length + 12
  }
  const packed = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))
  const rows = new Uint8Array(await new Response(packed).arrayBuffer())
  const data = new Uint8Array(width * height * 4).fill(255)
  const stride = width * size
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1) + 1
    const kind = rows[start - 1]
    for (let i = 0; i < stride; i++) {
      const left = i < size ? 0 : rows[start + i - size]!
      const up = y ? rows[start + i - stride - 1]! : 0
      const corner = y && i >= size ? rows[start + i - stride - 1 - size]! : 0
      if (kind === 1) rows[start + i]! += left
      else if (kind === 2) rows[start + i]! += up
      else if (kind === 3) rows[start + i]! += (left + up) >> 1
      else if (kind === 4) rows[start + i]! += nearest(left, up, corner)
    }
    for (let x = 0; x < width; x++) {
      const [from, to] = [start + x * size, (y * width + x) * 4]
      for (let i = 0; i < size; i++) data[to + i] = rows[from + i]!
    }
  }
  return { width, height, data }
}

/** The neighbour closest to left + up - corner. */
function nearest(left: number, up: number, corner: number): number {
  const guess = left + up - corner
  const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)]
  if (a <= b && a <= c) return left
  return b <= c ? up : corner
}
