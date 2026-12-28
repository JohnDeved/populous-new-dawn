/**
 * Where one kind of ground ends and another begins, 2D-HD draws bays, tongues and islands. This is the soft
 * noise that moves such a border: the same for the painted cells and for shaders.
 */

/** Texels along each side: 8 x 8 cells, as the detail of the land has. */
export const SIDE = 256
/** So many hills and hollows along each side, and how much each size counts: they are 32, 16 and 8 texels wide. */
const BAYS = [
  [8, 0.55],
  [16, 0.3],
  [32, 0.15],
] as const
/** The same for flecks of about 6 and 3 texels, and for the stretches of a border that have more or fewer of them. */
const FLECKS = [
  [43, 0.55],
  [85, 0.45],
] as const
const STRETCHES = [[3, 1]] as const

let bays: Float32Array | undefined
let flecks: Float32Array | undefined

/** For each texel a number from -0.5 to 0.5, soft, that fits to itself at its edges. */
export const patches = (): Float32Array => (bays ??= noise(BAYS, 5, 1.7))

/** The same for the small flecks in which a border frays, -0.5 to 0.5: in some places hardly any. */
export function frays(): Float32Array {
  if (flecks) return flecks
  const stretches = noise(STRETCHES, 9, 1.4)
  flecks = noise(FLECKS, 7, 2.6).map(
    (one, i) => one * Math.min(Math.max(0.55 + stretches[i]!, 0.1), 1)
  )
  return flecks
}

/** Soft hills and hollows. Most sums of chance lie in the middle: `apart` draws them out to both ends. */
function noise(
  sizes: readonly (readonly [count: number, share: number])[],
  seed: number,
  apart: number
): Float32Array {
  let state = seed
  const chance = () => ((state = (Math.imul(state, 1103515245) + 12345) | 0) >>> 8) / 2 ** 24
  const all = new Float32Array(SIDE * SIDE)
  for (const [count, share] of sizes) {
    const grid = Float32Array.from({ length: count * count }, chance)
    for (let i = 0; i < all.length; i++) {
      const [x, y] = [((i % SIDE) * count) / SIDE, (Math.floor(i / SIDE) * count) / SIDE]
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const [u, v] = [soft(x - left), soft(y - top)]
      const at = (right: number, below: number) =>
        grid[((top + below) % count) * count + ((left + right) % count)]!
      const above = at(0, 0) * (1 - u) + at(1, 0) * u
      const below = at(0, 1) * (1 - u) + at(1, 1) * u
      all[i]! += share * (above * (1 - v) + below * v)
    }
  }
  return all.map(value => Math.min(Math.max((value - 0.5) * apart, -0.5), 0.5))
}

const soft = (part: number) => part * part * (3 - 2 * part)
