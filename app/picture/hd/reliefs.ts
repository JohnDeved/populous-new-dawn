/**
 * The height of what is painted on the tiles of the models: straw, boards, joints of stone. What is painted
 * brighter than its surroundings stands out, what is darker lies deep, texel by texel, so that the light
 * follows the picture. What is only a colour, such as the sign of a tribe on cloth, stays flat. Worked out
 * once, when the tiles are read, on the grid of the squares that are drawn.
 */

/** Texels along each side of a tile of the original. */
export const SIDE = 32
/** Stones that are carved: the heads, the Vault, the totems. Their colours are part of their form. */
export const CARVED = new Set([118, 119, 124, 125, 159, 167, 218, 219, 220, 221])
/** A texel whose colour is so far from the usual one of its tile is painted: from, and fully. */
const [USUAL, PAINTED] = [0.1, 0.22]
/** The same for carved stones. */
const STONE = [0.16, 0.32] as const
/** Larger changes of brightness than this many texels of the original are shade, and no form. */
const WIDE = 4
/** How much single texels count beside groups of them. */
const FINE = 0.5
/** Tiles with little in them get more height, but not those with less than this. */
const CALM = 0.07
/** How steep it all is, also straw and wood, which are painted softer, and how dark the lowest places. */
const [STEEP, STEEPER, DEEP] = [0.5, 0.67, 0.45]
/** The leaves of trees, see wind.ts. */
const LEAVES = new Set([129, 136, 231])

/**
 * Four bytes for each texel of all tiles, one behind the other: how steep the tile rises to the right and
 * down, 128 is flat, then 255 where it is open and less the deeper a crack is, and 255 for leaves. Tiles
 * have `side` texels along each side.
 */
export function reliefsOf(texels: Uint8Array, side = SIDE): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(texels.length)
  const size = 4 * side * side
  for (let at = 0; at < texels.length; at += size) {
    const isCarved = CARVED.has(at / size)
    const steep = isCarved || LEAVES.has(at / size) ? STEEP : STEEPER
    relief(texels.subarray(at, at + size), out.subarray(at, at + size), isCarved, steep, side)
  }
  return out
}

function relief(
  tile: Uint8Array,
  out: Uint8Array,
  isCarved: boolean,
  steep: number,
  side: number
): void {
  const count = side * side
  const size = side / SIDE
  const { light, counts } = plain(tile, isCarved, side)
  const all = new Float32Array(count).fill(1)
  const soft = blurred(light, counts, WIDE * size, side)
  const single = light.map((value, i) => value - soft[i]!)
  const height = blurred(single, counts, size, side).map((value, i) => value + FINE * single[i]!)
  const usual = Math.sqrt(single.reduce((sum, value) => sum + value * value, 0) / count)
  for (let i = 0; i < count; i++) height[i]! /= usual + CALM
  const green = blurred(
    all.map((_, k) => leaf(tile, 4 * k)),
    all,
    size,
    side
  )
  const isThere = (i: number) => tile[4 * i + 3]! > 127
  for (let i = 0; i < count; i++) {
    const [x, y] = [i % side, Math.floor(i / side)]
    /** Beside a hole and at its edges a tile goes on as it is. */
    const at = (right: number, down: number) => {
      const other = within(y + down, side) * side + within(x + right, side)
      return height[isThere(other) ? other : i]!
    }
    const across = 2 * (at(1, 0) - at(-1, 0)) + at(1, -1) - at(-1, -1) + at(1, 1) - at(-1, 1)
    const along = 2 * (at(0, 1) - at(0, -1)) + at(-1, 1) - at(-1, -1) + at(1, 1) - at(1, -1)
    out[4 * i] = byte(0.5 + (across * steep) / 8)
    out[4 * i + 1] = byte(0.5 + (along * steep) / 8)
    // Beside a hole nothing is deep, or one would look into it
    const isRim = [i, i - 1, i + 1, i - side, i + side].some(
      k => k >= 0 && k < count && !isThere(k)
    )
    out[4 * i + 2] = byte(isRim ? 1 : 1 + Math.min(height[i]!, 0) * DEEP)
    out[4 * i + 3] = byte(green[i]!)
  }
}

/** Is this texel green as leaves are? */
const leaf = (tile: Uint8Array, at: number) => {
  const [red, green, blue] = [tile[at]!, tile[at + 1]!, tile[at + 2]!]
  return green >= red && green > 1.6 * blue && green > 30 ? 1 : 0
}

const byte = (value: number) => Math.round(Math.min(Math.max(value, 0), 1) * 255)
const within = (at: number, side: number) => Math.min(Math.max(at, 0), side - 1)

/** How bright a tile is without what is only painted on it, and which texels can be asked for that. */
function plain(
  tile: Uint8Array,
  isCarved: boolean,
  side: number
): { light: Float32Array; counts: Float32Array } {
  const count = side * side
  const [usually, painted] = isCarved ? STONE : [USUAL, PAINTED]
  const light = new Float32Array(count)
  const counts = new Float32Array(count)
  const tones = [new Float32Array(count), new Float32Array(count)] as const
  for (let i = 0; i < count; i++) {
    const [red, green, blue] = [tile[4 * i]! / 255, tile[4 * i + 1]! / 255, tile[4 * i + 2]! / 255]
    light[i] = 0.3 * red + 0.55 * green + 0.15 * blue
    counts[i] = tile[4 * i + 3]! > 127 ? 1 : 0
    tones[0][i] = red - green
    tones[1][i] = green - blue
  }
  const usual = tones.map(tone => tone.filter((_, i) => counts[i]).toSorted())
  const [first, second] = usual.map(tone => tone[tone.length >> 1] ?? 0) as [number, number]
  for (let i = 0; i < count; i++) {
    const far = Math.hypot(tones[0][i]! - first, tones[1][i]! - second)
    counts[i]! *= 1 - Math.min(Math.max((far - usually) / (painted - usually), 0), 1)
  }
  const around = blurred(light, counts, (WIDE * side) / SIDE, side)
  return { light: light.map((value, i) => around[i]! + (value - around[i]!) * counts[i]!), counts }
}

/** The mean of all that counts within so many texels to each side. */
function blurred(
  values: Float32Array,
  counts: Float32Array,
  reach: number,
  side: number
): Float32Array {
  const [sum, all] = [values.map((value, i) => value * counts[i]!), counts.slice()]
  for (const step of [1, side]) for (const part of [sum, all]) spread(part, step, reach, side)
  return sum.map((value, i) => (all[i]! > 0.01 ? value / all[i]! : values[i]!))
}

/** Along the rows, or along the columns: more of what is near. */
function spread(values: Float32Array, step: number, reach: number, side: number): void {
  const line = new Float32Array(side)
  for (let i = 0; i < side; i++) {
    const first = i * (step === 1 ? side : 1)
    for (let k = 0; k < side; k++) line[k] = values[first + k * step]!
    for (let k = 0; k < side; k++) {
      let sum = 0
      for (let way = -reach; way <= reach; way++) {
        sum += line[within(k + way, side)]! * (reach + 1 - Math.abs(way))
      }
      values[first + k * step] = sum / (reach + 1) ** 2
    }
  }
}
