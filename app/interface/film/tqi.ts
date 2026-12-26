/**
 * Pictures of the original's films: "TQI" of Electronic Arts. Each stands for itself, and is packed
 * like a whole picture of MPEG-1: squares of 16 x 16 with four blocks of light and two of colour. All
 * numbers are those of the original's own decoder (0057ce50), so that the colours are the same.
 */

/** Lengths of a block's first number: codes of 0 bits, 1 bit, ... for light, and for colour. */
const LIGHT_SIZES = '100 00 01 101 110 1110 11110 111110 1111110'.split(' ')
const COLOUR_SIZES = '00 01 10 110 1110 11110 111110 1111110 11111110'.split(' ')
/**
 * Codes of the other numbers: so many zeros and a one, then so many bits that count through the list.
 * An entry is how many zeros of the block come before, and the number. Its sign follows.
 */
const CODES: [zeros: number, bits: number, entries: string][] = [
  [1, 1, '. 1,1'],
  [1, 2, '0,2 2,1 . .'],
  [2, 2, '. 0,3 4,1 3,1'],
  [2, 5, '13,1 0,6 12,1 11,1 3,2 1,3 0,5 10,1'],
  [3, 2, '7,1 6,1 1,2 5,1'],
  [4, 2, '2,2 9,1 0,4 8,1'],
  [6, 3, '16,1 5,2 0,7 2,3 1,4 15,1 14,1 4,2'],
  [7, 4, '0,11 8,2 4,3 0,10 2,4 7,2 21,1 20,1 0,9 19,1 18,1 1,5 3,3 0,8 6,2 17,1'],
  [8, 4, '10,2 9,2 5,3 3,4 2,5 1,7 1,6 0,15 0,14 0,13 0,12 26,1 25,1 24,1 23,1 22,1'],
  [9, 4, '0,31 0,30 0,29 0,28 0,27 0,26 0,25 0,24 0,23 0,22 0,21 0,20 0,19 0,18 0,17 0,16'],
  [10, 4, '0,40 0,39 0,38 0,37 0,36 0,35 0,34 0,33 0,32 1,14 1,13 1,12 1,11 1,10 1,9 1,8'],
  [11, 4, '1,18 1,17 1,16 1,15 6,3 16,2 15,2 14,2 13,2 12,2 11,2 31,1 30,1 29,1 28,1 27,1'],
]
/** Code 11 is 0,1. Code 10 ends the block. After five zeros and a one comes an entry without a code. */
const [ONE, END, PLAIN] = [0b11 << 14, 0b10 << 14, 0b000001 << 10]

/** Where the numbers of a block belong, from the second on. Columns of the picture are rows here. */
// prettier-ignore
const PLACES = [
  8, 1, 2, 9, 16, 24, 17, 10, 3, 4, 11, 18, 25, 32, 40, 33, 26, 19, 12, 5, 6, 13, 20, 27, 34, 41, 48,
  56, 49, 42, 35, 28, 21, 14, 7, 15, 22, 29, 36, 43, 50, 57, 58, 51, 44, 37, 30, 23, 31, 38, 45, 52, 59,
  60, 53, 46, 39, 47, 54, 61, 62, 55, 63,
]
/** How coarse the numbers of a block are. */
// prettier-ignore
const COARSE = [
  8, 16, 19, 22, 26, 27, 29, 34, 16, 16, 22, 24, 27, 29, 34, 37, 19, 22, 26, 27, 29, 34, 34, 38, 22, 22,
  26, 27, 29, 34, 37, 40, 22, 26, 27, 29, 32, 35, 40, 48, 26, 27, 29, 32, 35, 40, 48, 58, 26, 27, 29, 34,
  38, 46, 56, 69, 27, 29, 35, 38, 46, 56, 69, 83,
]
/** The sums below give the waves of a row or column these heights: 1, then sqrt(2) cos(n pi / 16). */
const WAVES = [1, 1.3870398, 1.306563, 1.1758756, 1, 0.785695, 0.5411961, 0.2758994]
const FINEST = 100

/** Numbers of the sums, as the original has them. */
const HALF_ROOT = 1518500250 / 2 ** 32
const [SLOW, FAST, BOTH] = [0.5411961, 1.306563, 0.38268343].map(Math.fround) as [
  number,
  number,
  number,
]
/** A sum has so many bits behind the point. */
const POINT = 17

/** All codes by their first 16 bits. An entry: zeros before it, the number, bits of the code. */
function tableOfCodes(): Uint16Array {
  const table = new Uint16Array(1 << 16)
  const add = (code: number, bits: number, zeros: number, number: number) =>
    table.fill((zeros << 11) | (number << 5) | bits, code, code + (1 << (16 - bits)))
  add(ONE, 2, 0, 1)
  for (const [zeros, bits, entries] of CODES) {
    const length = zeros + 1 + bits
    entries.split(' ').forEach((entry, i) => {
      if (entry === '.') return
      const [before, number] = entry.split(',').map(Number)
      add(((1 << bits) | i) << (16 - length), length, before!, number!)
    })
  }
  return table
}

/** The same for the lengths, by 8 bits: the length, and the bits of its code. */
function tableOfSizes(codes: string[]): Uint8Array {
  const table = new Uint8Array(1 << 8)
  codes.forEach((code, size) => {
    const start = parseInt(code.padEnd(8, '0'), 2)
    table.fill((size << 4) | code.length, start, start + (1 << (8 - code.length)))
  })
  return table
}

/** What a colour adds to red, green or blue. */
function tableOfColours(factor: number): Int16Array {
  return Int16Array.from({ length: 1 << 7 }, (_, i) => 2 * Math.trunc(0.5 + factor * (i - 63.5)))
}

const codes = tableOfCodes()
const lightSizes = tableOfSizes(LIGHT_SIZES)
const colourSizes = tableOfSizes(COLOUR_SIZES)
const [redOfRed, greenOfRed] = [tableOfColours(1.402), tableOfColours(-0.7141)]
const [greenOfBlue, blueOfBlue] = [tableOfColours(-0.3441), tableOfColours(1.772)]
/** Of the light. A film is a little darker than its numbers say. */
const DARKER = -15

export interface FilmPicture {
  width: number
  height: number
  /** Red, green, blue and 255 of each pixel. */
  pixels: Uint8ClampedArray<ArrayBuffer>
}

export class Tqi {
  private bits = new Uint32Array(0)
  private at = 0
  private readonly factors = new Int32Array(64)
  private quality = -1
  /** The first number of the last block of light, blue and red. */
  private readonly first = [0, 0, 0]
  private readonly block = new Int32Array(64)
  private readonly half = new Int32Array(64)
  private readonly light = new Int32Array(256)
  private readonly blue = new Int32Array(64)
  private readonly red = new Int32Array(64)

  /** `file` is a piece `pIQT` without its name and length. `old` can be written over. */
  decode(file: Uint8Array, old?: Uint8ClampedArray<ArrayBuffer>): FilmPicture {
    const { buffer, byteOffset, length } = file
    const head = new DataView(buffer, byteOffset, length)
    const [width, height] = [head.getUint16(0, true), head.getUint16(2, true)]
    const [across, down] = [width >> 4, height >> 4]
    if (!across || !down || width > 1024 || height > 1024) throw new Error('This is no film')
    this.setQuality(file[4]!)
    const words = (length - 8) >> 2
    // One more, because `peek` always looks at two
    if (this.bits.length <= words) this.bits = new Uint32Array(2 * words + 2)
    for (let i = 0; i < words; i++) this.bits[i] = head.getUint32(8 + 4 * i, true)
    this.bits.fill(0, words)
    this.at = 0
    this.first.fill(0)

    const size = 4 * width * height
    const pixels = old?.length === size ? old : new Uint8ClampedArray(size)
    for (let y = 0; y < down; y++) {
      for (let x = 0; x < across; x++) {
        this.square()
        this.paint(pixels, width, 16 * (y * width + x))
        if (this.at > 32 * words) throw new Error('A picture of the film is cut off')
      }
    }
    return { width, height, pixels }
  }

  private setQuality(quality: number): void {
    if (quality === this.quality) return
    this.quality = quality
    const steps = (FINEST + 7 - quality) / 16
    for (let i = 0; i < 64; i++) {
      const wave = Math.round(8192 / (WAVES[i >> 3]! * WAVES[i & 7]!))
      const coarse = quality === FINEST || !i ? 8 : COARSE[i]! * steps
      this.factors[i] = Math.floor(wave * coarse + 0.5)
    }
  }

  /** The next bits, at most 24. */
  private peek(count: number): number {
    const { bits, at } = this
    const word = at >> 5
    const shift = at & 31
    const next = (bits[word]! << shift) | ((bits[word + 1]! >>> 1) >>> (31 - shift))
    return next >>> (32 - count)
  }

  private take(count: number): number {
    const value = this.peek(count)
    this.at += count
    return value
  }

  /** The six blocks of a square. */
  private square(): void {
    this.fill(lightSizes, 0, this.light, 0, 16)
    this.fill(lightSizes, 0, this.light, 8, 16)
    this.fill(lightSizes, 0, this.light, 128, 16)
    this.fill(lightSizes, 0, this.light, 136, 16)
    this.fill(colourSizes, 1, this.blue, 0, 8)
    this.fill(colourSizes, 2, this.red, 0, 8)
  }

  /** Reads a block and writes its 8 x 8 values, 0 to 127, into a field of `line` values a row. */
  private fill(sizes: Uint8Array, part: number, into: Int32Array, start: number, line: number) {
    const { block, factors, first, half } = this
    const size = sizes[this.peek(8)]!
    this.at += size & 15
    const bits = size >> 4
    if (bits) {
      const value = this.take(bits)
      first[part]! += value >> (bits - 1) ? value : value + 1 - (1 << bits)
    }
    block[0] = first[part]! * factors[0]!

    let place = -1
    for (;;) {
      const next = this.peek(16)
      if (next >= END && next < ONE) break
      const code = codes[next]!
      let value
      if (code) {
        place += (code >> 11) + 1
        value = (code >> 5) & 63
        this.at += code & 31
        if (this.take(1)) value = -value
      } else if (next >= PLAIN && next < 2 * PLAIN) {
        this.at += 6
        place += this.take(6) + 1
        value = this.take(8)
        // These two say that eight more bits follow
        if (value === 0) value = this.take(8)
        else if (value === 128) value = this.take(8) - 256
        else if (value > 128) value -= 256
      } else throw new Error('A picture of the film is broken')
      if (place >= PLACES.length) throw new Error('A picture of the film is broken')
      const at = PLACES[place]!
      block[at] = value * factors[at]!
    }
    this.at += 2

    if (place < 0) {
      const value = block[0]! >> POINT
      for (let y = 0; y < 8; y++) into.fill(value, start + y * line, start + y * line + 8)
      return
    }
    for (let i = 0; i < 8; i++) sum(block, 8 * i, half, i, 8, 0)
    for (let i = 0; i < 8; i++) sum(half, 8 * i, into, start + i * line, 1, POINT)
    block.fill(0)
  }

  private paint(pixels: Uint8ClampedArray, width: number, start: number): void {
    const { light, blue, red } = this
    for (let y = 0; y < 16; y++) {
      let at = 4 * (start + y * width)
      for (let x = 0; x < 16; x++, at += 4) {
        const value = 2 * inside(light[16 * y + x]!) + DARKER
        const colour = 8 * (y >> 1) + (x >> 1)
        const b = inside(blue[colour]!)
        const r = inside(red[colour]!)
        pixels[at] = value + redOfRed[r]!
        pixels[at + 1] = value + greenOfBlue[b]! + greenOfRed[r]!
        pixels[at + 2] = value + blueOfBlue[b]!
        pixels[at + 3] = 255
      }
    }
  }
}

const inside = (value: number) => (value < 0 ? 0 : value > 127 ? 127 : value)

/** To the next whole number, as the original's processor does it: what is added leaves no room for more. */
const round = (value: number) => value + 1.5 * 2 ** 52 - 1.5 * 2 ** 52

/** Adds up the eight waves of a row (0058276c). They come out `step` apart. */
function sum(
  from: Int32Array,
  at: number,
  to: Int32Array,
  out: number,
  step: number,
  bits: number
) {
  const a = from[at]!
  const b = from[at + 1]!
  const c = from[at + 2]!
  const d = from[at + 3]!
  const e = from[at + 4]!
  const f = from[at + 5]!
  const g = from[at + 6]!
  const h = from[at + 7]!
  if (!(b | c | d | e | f | g | h)) {
    for (let i = 0; i < 8; i++) to[out + i * step] = a >> bits
    return
  }
  const [fd, bh] = [f - d, b - h]
  const both = (bh + fd) * BOTH
  const last = 2 * Math.floor((h + b - d - f) * HALF_ROOT)
  const slow = round(bh * FAST - both)
  const fast = round(fd * SLOW + both)
  const odd0 = slow + d + f + h + b
  const odd1 = last + slow
  const odd2 = fast + last
  const middle = 2 * Math.floor((c - g) * HALF_ROOT)
  const even0 = a + e + g + c + middle
  const even1 = a - e + middle
  const even2 = a - e - middle
  const even3 = a + e - g - c - middle
  to[out] = (even0 + odd0) >> bits
  to[out + step] = (even1 + odd1) >> bits
  to[out + 2 * step] = (even2 + odd2) >> bits
  to[out + 3 * step] = (even3 + fast) >> bits
  to[out + 4 * step] = (even3 - fast) >> bits
  to[out + 5 * step] = (even2 - odd2) >> bits
  to[out + 6 * step] = (even1 - odd1) >> bits
  to[out + 7 * step] = (even0 - odd0) >> bits
}
