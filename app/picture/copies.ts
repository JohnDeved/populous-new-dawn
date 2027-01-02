/** Smaller copies of a picture, each half as wide and as high as the one before. */

/** Of each four texels remains their mean. They go to the front of `to`, which can be the same bytes. */
export function halve(
  from: Uint8Array,
  width: number,
  height: number,
  channels: number,
  to = from
): void {
  const row = width * channels
  let next = 0
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < row; x += 2 * channels) {
      for (let c = 0; c < channels; c++) {
        const at = y * row + x + c
        const sum = from[at]! + from[at + channels]! + from[at + row]!
        to[next++] = (sum + from[at + row + channels]! + 2) >> 2
      }
    }
  }
}

/** A picture with its copies, one behind the other. `levels`: how many these are, with itself. */
export function allSizes(
  picture: Uint8Array,
  width: number,
  height: number,
  channels: number,
  levels: number
): Uint8Array<ArrayBuffer> {
  const sizeOf = (level: number) => (width >> level) * (height >> level) * channels
  let size = 0
  for (let level = 0; level < levels; level++) size += sizeOf(level)
  const all = new Uint8Array(size)
  all.set(picture.subarray(0, sizeOf(0)))
  for (let level = 1, at = 0; level < levels; level++) {
    const from = all.subarray(at)
    halve(
      from,
      width >> (level - 1),
      height >> (level - 1),
      channels,
      from.subarray(sizeOf(level - 1))
    )
    at += sizeOf(level - 1)
  }
  return all
}
