/** Sound of the original's films: 4 bits for a sample, as the difference to what the last two promise. */

/** How much of the last sample and of the one before counts, by the upper or lower half of a byte. */
const LAST = [0, 240, 460, 392]
const BEFORE = [0, 0, -208, -220]
/** Samples that share these numbers. */
const GROUP = 28
/** Bytes before the first group, and of a group. Both sides take turns, the left one first. */
const [HEAD, STEP] = [12, 30]

/** How many samples a piece `SCDl` holds for each side. `file` begins after its name and length. */
export const samplesOf = (file: DataView): number => file.getUint32(0, true)

/** Adds the sound of a piece to `into`, one field for each side (0057d9f0). */
export function readSound(file: DataView, into: readonly Float32Array[], start: number): void {
  const count = samplesOf(file)
  for (let side = 0; side < 2; side++) {
    const samples = into[side]!
    const shift = side ? 0 : 4
    let last = file.getInt16(4 + 4 * side, true)
    let before = file.getInt16(6 + 4 * side, true)
    for (let i = 0, at = HEAD; i < count; at += STEP) {
      const kind = (file.getUint8(at) >> shift) & 15
      const weight = LAST[kind]!
      const weightBefore = BEFORE[kind]!
      const fine = 8 + ((file.getUint8(at + 1) >> shift) & 15)
      for (let k = 0; k < GROUP && i < count; k++, i++) {
        const change = ((file.getUint8(at + 2 + k) >> shift) << 28) >> fine
        const sum = (change + last * weight + before * weightBefore + 128) >> 8
        before = last
        last = sum < -32768 ? -32768 : sum > 32767 ? 32767 : sum
        samples[start + i] = last / 32768
      }
    }
  }
}
