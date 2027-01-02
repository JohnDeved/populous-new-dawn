/** Texels along each side of the picture of small waves. */
export const WAVES = 128

/**
 * Small waves that go on at the edges of the picture: how steep they are across and down, spots for the
 * holes in foam, and the height.
 */
export function paintWaves(): Uint8Array<ArrayBuffer> {
  // The same numbers each time
  let number = 7
  const chance = () => (number = (number * 16807) % 2147483647) / 2147483647
  const waves = Array.from({ length: 26 }, () => {
    // Most go the same way, so their crests are long
    const [way, size] = [(chance() - 0.5) * 1.5, 4 + 11 * chance()]
    const [x, y] = [Math.round(size * Math.sin(way)), Math.round(size * Math.cos(way))]
    return { x, y, start: chance() * 2 * Math.PI, high: 1 / (3 + Math.hypot(x, y)) }
  })
  const spots = Array.from({ length: 90 }, () => [chance() * WAVES, chance() * WAVES] as const)
  /** Down, across, holes and height. */
  const parts = [0, 1, 2, 3].map(() => new Float32Array(WAVES * WAVES))
  const [down, across, holes, height] = parts as [
    Float32Array,
    Float32Array,
    Float32Array,
    Float32Array,
  ]
  for (let i = 0; i < WAVES * WAVES; i++) {
    const [column, line] = [i % WAVES, Math.floor(i / WAVES)]
    for (const { x, y, start, high } of waves) {
      const at = (2 * Math.PI * (x * column + y * line)) / WAVES + start
      across[i]! += x * high * Math.cos(at)
      down[i]! += y * high * Math.cos(at)
      height[i]! += high * Math.sin(at)
    }
    // Between two spots is foam, around each is a hole
    let [near, next] = [Infinity, Infinity]
    for (const [x, y] of spots) {
      const [wide, high] = [Math.abs(column - x), Math.abs(line - y)]
      const far = Math.hypot(Math.min(wide, WAVES - wide), Math.min(high, WAVES - high) * 1.4)
      if (far < near) [near, next] = [far, near]
      else if (far < next) next = far
    }
    holes[i] = 1 / (1 + (next - near) * 0.45)
  }
  const out = new Uint8Array(4 * WAVES * WAVES)
  parts.forEach((values, part) => {
    const mean = values.reduce((sum, value) => sum + value) / values.length
    const wide = Math.sqrt(
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    )
    values.forEach((value, i) => {
      out[4 * i + part] = Math.min(Math.max(127.5 + ((value - mean) / wide) * 52, 0), 255)
    })
  })
  return out
}
