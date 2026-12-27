/**
 * The height of what is painted on the tiles of the models: bundles of thatch, boards, joints of stone. It
 * comes from how bright a texel is beside those around it. What is only a colour, such as the sign of a
 * tribe on cloth, stays flat. Worked out once, when the tiles are read.
 */

/** Texels along each side of a tile. */
export const SIDE = 32
const TEXELS = SIDE * SIDE
/** A texel whose colour is so far from the usual one of its tile is painted: from, and fully. */
const [USUAL, PAINTED] = [0.16, 0.32]
/** Larger changes of brightness than this many texels are shade, and no form. */
const WIDE = 4
/** Single texels count so much beside groups of them. */
const FINE = 0.35
/** Tiles with little in them get more height, but not those with less than this. */
const CALM = 0.07
/** Posts and bars are round: so many texels from their edge up, and how high. */
const [ROUND, HIGH] = [2, 0.9]
/** At the edges of a tile it is flat, and rises so many texels: there it meets another tile. */
const BORDER = 2
/** How steep it all is, and how dark the lowest places. */
const [STEEP, DEEP] = [0.5, 0.45]

/**
 * Four bytes for each texel of all tiles, one behind the other: how steep the tile rises to the right and
 * down, 128 is flat, then 255 where it is open and less the deeper a crack is, and 255 for leaves.
 */
export function reliefsOf(texels: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(texels.length)
  for (let at = 0; at < texels.length; at += 4 * TEXELS) {
    relief(texels.subarray(at, at + 4 * TEXELS), out.subarray(at, at + 4 * TEXELS))
  }
  return out
}

function relief(tile: Uint8Array, out: Uint8Array): void {
  const { light, counts } = plain(tile)
  const soft = blurred(light, counts, WIDE)
  const fine = light.map((value, i) => value - soft[i]!)
  const all = new Float32Array(TEXELS).fill(1)
  const groups = blurred(fine, all, 1)
  const height = groups.map((value, i) => value + FINE * fine[i]!)
  const usual = Math.sqrt(height.reduce((sum, value) => sum + value * value, 0) / TEXELS)
  const edge = fromEdge(tile)
  const green = blurred(
    all.map((_, k) => leaf(tile, 4 * k)),
    all,
    1
  )
  for (let i = 0; i < TEXELS; i++) {
    height[i] = height[i]! / (usual + CALM) + HIGH * Math.min(edge[i]! / ROUND, 1)
  }
  const at = (x: number, y: number) => height[within(y) * SIDE + within(x)]!
  for (let i = 0; i < TEXELS; i++) {
    const [x, y] = [i % SIDE, Math.floor(i / SIDE)]
    const across = 2 * (at(x + 1, y) - at(x - 1, y)) + at(x + 1, y - 1) - at(x - 1, y - 1)
    const along = 2 * (at(x, y + 1) - at(x, y - 1)) + at(x - 1, y + 1) - at(x - 1, y - 1)
    const inside = Math.min(x, y, SIDE - 1 - x, SIDE - 1 - y)
    const steep = (STEEP * Math.min((inside + 0.5) / BORDER, 1)) / 8
    out[4 * i] = byte(0.5 + (across + at(x + 1, y + 1) - at(x - 1, y + 1)) * steep)
    out[4 * i + 1] = byte(0.5 + (along + at(x + 1, y + 1) - at(x + 1, y - 1)) * steep)
    out[4 * i + 2] = byte(1 + Math.min(height[i]! - HIGH, 0) * DEEP)
    out[4 * i + 3] = byte(green[i]!)
  }
}

/** Is this texel green as leaves are? */
const leaf = (tile: Uint8Array, at: number) => {
  const [red, green, blue] = [tile[at]!, tile[at + 1]!, tile[at + 2]!]
  return green >= red && green > 1.6 * blue && green > 30 ? 1 : 0
}

const byte = (value: number) => Math.round(Math.min(Math.max(value, 0), 1) * 255)
const within = (at: number) => Math.min(Math.max(at, 0), SIDE - 1)

/** How bright a tile is without what is only painted on it, and which texels can be asked for that. */
function plain(tile: Uint8Array): { light: Float32Array; counts: Float32Array } {
  const light = new Float32Array(TEXELS)
  const counts = new Float32Array(TEXELS)
  const tones = [new Float32Array(TEXELS), new Float32Array(TEXELS)] as const
  for (let i = 0; i < TEXELS; i++) {
    const [red, green, blue] = [tile[4 * i]! / 255, tile[4 * i + 1]! / 255, tile[4 * i + 2]! / 255]
    light[i] = 0.3 * red + 0.55 * green + 0.15 * blue
    counts[i] = tile[4 * i + 3]! > 127 ? 1 : 0
    tones[0][i] = red - green
    tones[1][i] = green - blue
  }
  const usual = tones.map(tone => tone.filter((_, i) => counts[i]).toSorted())
  const [first, second] = usual.map(tone => tone[tone.length >> 1] ?? 0) as [number, number]
  for (let i = 0; i < TEXELS; i++) {
    const far = Math.hypot(tones[0][i]! - first, tones[1][i]! - second)
    counts[i]! *= 1 - Math.min(Math.max((far - USUAL) / (PAINTED - USUAL), 0), 1)
  }
  const around = blurred(light, counts, WIDE)
  return { light: light.map((value, i) => around[i]! + (value - around[i]!) * counts[i]!), counts }
}

/** The mean of all that counts within so many texels to each side. */
function blurred(values: Float32Array, counts: Float32Array, reach: number): Float32Array {
  const [sum, all] = [values.map((value, i) => value * counts[i]!), counts.slice()]
  for (const step of [1, SIDE]) for (const part of [sum, all]) spread(part, step, reach)
  return sum.map((value, i) => (all[i]! > 0.01 ? value / all[i]! : values[i]!))
}

/** Along the rows, or along the columns: more of what is near. */
function spread(values: Float32Array, step: number, reach: number): void {
  const line = new Float32Array(SIDE)
  for (let i = 0; i < SIDE; i++) {
    const first = i * (step === 1 ? SIDE : 1)
    for (let k = 0; k < SIDE; k++) line[k] = values[first + k * step]!
    for (let k = 0; k < SIDE; k++) {
      let sum = 0
      for (let way = -reach; way <= reach; way++) {
        sum += line[within(k + way)]! * (reach + 1 - Math.abs(way))
      }
      values[first + k * step] = sum / (reach + 1) ** 2
    }
  }
}

/** How many texels it is from each one to an empty one. */
function fromEdge(tile: Uint8Array): Float32Array {
  const far = Float32Array.from({ length: TEXELS }, (_, i) => (tile[4 * i + 3]! > 127 ? 99 : 0))
  for (let step = 0; step < ROUND; step++) {
    const before = far.slice()
    for (let i = 0; i < TEXELS; i++) {
      const [x, y] = [i % SIDE, Math.floor(i / SIDE)]
      const beside = [y * SIDE + within(x - 1), y * SIDE + within(x + 1)]
      const above = [within(y - 1) * SIDE + x, within(y + 1) * SIDE + x]
      for (const other of [...beside, ...above]) far[i] = Math.min(far[i]!, before[other]! + 1)
    }
  }
  return far
}
