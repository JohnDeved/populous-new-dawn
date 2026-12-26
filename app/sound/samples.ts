/**
 * Samples of the original: a header of 40 bytes, then the numbers. Each effect and drone is a file
 * of its own in the packs, see tools/pack.ts. Fights and drums are banks with several.
 */
export const HEADER = 40
/** Bits of the header's flags. */
const [STEREO, SILENT] = [1, 0x80]

export interface Sample {
  rate: number
  channels: number
  /** Samples of each channel. */
  length: number
  /** Where the rounds of a loop begin and end. The first one starts at 0. */
  loopStart: number
  loopEnd: number
}

export function describe(file: Uint8Array): Sample {
  const data = new DataView(file.buffer, file.byteOffset, HEADER)
  const channels = data.getUint8(27) & STEREO ? 2 : 1
  const length = data.getUint32(4, true) / 2 / channels
  return {
    rate: data.getUint16(24, true),
    channels,
    length,
    loopStart: data.getInt32(32, true) / 2 / channels,
    loopEnd: data.getInt32(36, true) / 2 / channels || length,
  }
}

/** The numbers of a channel, from -1 to 1. */
export function decode(file: Uint8Array, channel: number): Float32Array<ArrayBuffer> {
  const { channels, length } = describe(file)
  const samples = new Float32Array(length)
  if (file[27]! & SILENT) return samples
  const data = new DataView(file.buffer, file.byteOffset + HEADER)
  for (let i = 0; i < length; i++) {
    samples[i] = data.getInt16(2 * (i * channels + channel), true) / 32768
  }
  return samples
}

/** A sample of a bank by its number, from 1. */
export function fromBank(bank: Uint8Array, number: number): Uint8Array | undefined {
  const data = new DataView(bank.buffer, bank.byteOffset, bank.length)
  if (number < 1 || number > data.getUint32(0, true)) return undefined
  return bank.subarray(data.getUint32(4 * number, true))
}

/** How many samples a bank has. */
export const countOf = (bank: Uint8Array): number =>
  new DataView(bank.buffer, bank.byteOffset, 4).getUint32(0, true)
