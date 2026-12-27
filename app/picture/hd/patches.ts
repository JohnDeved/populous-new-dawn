/**
 * Where one kind of ground ends and another begins, 2D-HD draws bays, tongues and islands. This is the soft
 * noise that moves such a border: the same for the painted cells and for shaders.
 */

/** Texels along each side: 8 x 8 cells, as the detail of the land has. */
export const SIDE = 256
/** Texels from hill to hollow, and how much each size counts. */
const SIZES = [
  [32, 0.55],
  [16, 0.3],
  [8, 0.15],
] as const

let made: Float32Array | undefined

/** For each texel a number from -0.5 to 0.5, soft, that fits to itself at its edges. */
export function patches(): Float32Array {
  if (made) return made
  let state = 5
  const chance = () => ((state = (Math.imul(state, 1103515245) + 12345) | 0) >>> 8) / 2 ** 24
  const all = new Float32Array(SIDE * SIDE)
  for (const [size, share] of SIZES) {
    const count = SIDE / size
    const grid = Float32Array.from({ length: count * count }, chance)
    for (let i = 0; i < all.length; i++) {
      const [x, y] = [(i % SIDE) / size, Math.floor(i / SIDE) / size]
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const [u, v] = [soft(x - left), soft(y - top)]
      const at = (right: number, below: number) =>
        grid[((top + below) % count) * count + ((left + right) % count)]!
      const above = at(0, 0) * (1 - u) + at(1, 0) * u
      const below = at(0, 1) * (1 - u) + at(1, 1) * u
      all[i]! += share * (above * (1 - v) + below * v)
    }
  }
  // Most sums of chance lie in the middle. Drawn apart, all of them come about equally often
  made = all.map(value => Math.min(Math.max((value - 0.5) * 1.7, -0.5), 0.5))
  return made
}

const soft = (part: number) => part * part * (3 - 2 * part)
