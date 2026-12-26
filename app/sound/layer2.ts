/**
 * Decodes the original's drones: MPEG-2 layer II, two channels, 22,050 samples per second. Browsers
 * cannot. ISO 13818-3 describes the format.
 */

/** Samples of each channel in a frame. */
export const FRAME = 1152
const [BANDS, ALL_BANDS, PARTS, GRANULES] = [30, 32, 3, 12]
/** In kbit/s, by the number in the header. */
const RATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
const JOINT = 1
/** Steps of a number by its choice, for bands 0 to 3, 4 to 10, and the rest. */
const LOW = [0, 3, 5, 7, 9, 15, 31, 63, 127, 255, 511, 1023, 2047, 4095, 8191, 16383]
const HIGH = [0, 3, 5, 9, 15, 31, 63, 127]
/** Three numbers with so few steps share one code of so many bits. */
const SHARED: Record<number, number> = { 3: 5, 5: 7, 9: 10 }

/** Bits of the choice of a band. */
const choiceBits = (band: number) => (band < 4 ? 4 : band < 11 ? 3 : 2)

const WAVES = new Float32Array(64 * ALL_BANDS)
for (let i = 0; i < 64; i++) {
  for (let band = 0; band < ALL_BANDS; band++) {
    WAVES[i * ALL_BANDS + band] = Math.cos(((16 + i) * (2 * band + 1) * Math.PI) / 64)
  }
}

export class Layer2 {
  /** Byte of the next frame. */
  at = 0
  private readonly file: Uint8Array
  /** The synthesis window, 512 numbers. */
  private readonly window: Float32Array
  private bit = 0
  private readonly steps = [new Uint16Array(ALL_BANDS), new Uint16Array(ALL_BANDS)]
  private readonly choice = [new Uint8Array(ALL_BANDS), new Uint8Array(ALL_BANDS)]
  private readonly scales = [
    new Float32Array(ALL_BANDS * PARTS),
    new Float32Array(ALL_BANDS * PARTS),
  ]
  /** Three numbers of each band. */
  private readonly bands = [new Float32Array(ALL_BANDS * 3), new Float32Array(ALL_BANDS * 3)]
  private readonly memory = [new Float32Array(1024), new Float32Array(1024)]
  private place = 0

  /** `half` is the first half of the window and its middle, times 65536: `mpeg_window`. */
  constructor(file: Uint8Array, half: Int32Array) {
    this.file = file
    this.window = Float32Array.from({ length: 512 }, (_, i) => {
      const sign = (i >> 6) % 2 ? -1 : 1
      return (sign * half[Math.min(i, 512 - i)]!) / 65536
    })
  }

  /** Decodes a frame into two channels, from `start` on. After the last one it begins again. */
  frame(left: Float32Array, right: Float32Array, start: number): void {
    const { file } = this
    if (this.at + 4 > file.length) this.at = 0
    const [, second, third, fourth] = file.subarray(this.at, this.at + 4)
    const size = Math.floor((144000 * RATES[third! >> 4]!) / 22050) + ((third! >> 1) & 1)
    this.bit = 8 * (this.at + (second! & 1 ? 4 : 6))
    this.at += size
    this.readScales(fourth! >> 6 === JOINT ? 4 + 4 * ((fourth! >> 4) & 3) : BANDS)
    let out = start
    for (let granule = 0; granule < GRANULES; granule++) {
      this.readNumbers(granule >> 2)
      for (let i = 0; i < 3; i++, out += ALL_BANDS) {
        this.place = (this.place - 64) & 1023
        this.blend(0, i, left, out)
        this.blend(1, i, right, out)
      }
    }
  }

  /** From band `shared` on both channels have the same numbers. */
  private shared = BANDS

  private readScales(shared: number): void {
    const { steps, choice, scales } = this
    this.shared = shared
    for (let band = 0; band < BANDS; band++) {
      const table = band < 4 ? LOW : HIGH
      steps[0]![band] = table[this.read(choiceBits(band))]!
      steps[1]![band] = band < shared ? table[this.read(choiceBits(band))]! : steps[0]![band]!
    }
    for (let band = 0; band < BANDS; band++) {
      for (let c = 0; c < 2; c++) if (steps[c]![band]) choice[c]![band] = this.read(2)
    }
    for (let band = 0; band < BANDS; band++) {
      for (let c = 0; c < 2; c++) {
        if (!steps[c]![band]) continue
        // 0: three factors, 1: the first one twice, 2: one for all, 3: the second one twice
        const how = choice[c]![band]!
        const first = this.factor()
        const second = how === 0 || how === 3 ? this.factor() : first
        const third = how < 2 ? this.factor() : second
        scales[c]!.set([first, second, third], band * PARTS)
      }
    }
  }

  private factor = () => 2 ** (1 - this.read(6) / 3)

  private readNumbers(part: number): void {
    const { steps, scales, bands, shared } = this
    for (let band = 0; band < BANDS; band++) {
      for (let c = 0; c < 2; c++) {
        const at = 3 * band
        const count = steps[c]![band]!
        const scale = scales[c]![band * PARTS + part]!
        if (!count) bands[c]!.fill(0, at, at + 3)
        else if (c === 1 && band >= shared) {
          // The same numbers, each channel with its own loudness
          for (let i = at; i < at + 3; i++) bands[1]![i] = this.raw[i - at]! * scale
        } else {
          this.readThree(count)
          for (let i = at; i < at + 3; i++) bands[c]![i] = this.raw[i - at]! * scale
        }
      }
    }
  }

  private readonly raw = new Float32Array(3)

  private readThree(count: number): void {
    const together = SHARED[count]
    let code = together ? this.read(together) : 0
    const bits = 32 - Math.clz32(count)
    for (let i = 0; i < 3; i++) {
      const number = together ? code % count : this.read(bits)
      code = Math.floor(code / count)
      this.raw[i] = (2 * number + 1 - count) / count
    }
  }

  /** Makes 32 samples of the bands. */
  private blend(channel: number, i: number, out: Float32Array, start: number): void {
    const { place, window } = this
    const [bands, memory] = [this.bands[channel]!, this.memory[channel]!]
    for (let j = 0; j < 64; j++) {
      let sum = 0
      for (let band = 0; band < BANDS; band++) sum += WAVES[j * 32 + band]! * bands[3 * band + i]!
      memory[place + j] = sum
    }
    for (let j = 0; j < 32; j++) {
      let sum = 0
      for (let k = 0; k < 8; k++) {
        sum += memory[(place + 128 * k + j) & 1023]! * window[64 * k + j]!
        sum += memory[(place + 128 * k + 96 + j) & 1023]! * window[64 * k + 32 + j]!
      }
      out[start + j] = sum
    }
  }

  private read(count: number): number {
    let value = 0
    for (let left = count; left > 0;) {
      const free = 8 - (this.bit & 7)
      const taken = Math.min(free, left)
      const byte = this.file[this.bit >> 3]!
      value = (value << taken) | ((byte >> (free - taken)) & ((1 << taken) - 1))
      this.bit += taken
      left -= taken
    }
    return value
  }
}
