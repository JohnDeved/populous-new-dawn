/**
 * The face of the moon, painted by code once: dark seas about where the real one has them, craters with a bright and a
 * dark side, and one with long rays. In whole texels and a few shades, as all pictures of this look.
 */
import { DataTexture, LinearFilter } from 'three/webgpu'

/** Texels across the moon. */
export const FACE = 56
/** Shades from the darkest sea to the brightest rays. */
const SHADES = 9

/** Dark seas: right and up from the middle, how wide and high, and how dark. The edge of the moon is at 1. */
const SEAS = [
  [-0.36, 0.42, 0.34, 0.29, 1],
  [0.2, 0.42, 0.2, 0.18, 0.95],
  [0.36, 0.14, 0.24, 0.2, 1],
  [0.6, 0.04, 0.13, 0.2, 0.8],
  [0.46, -0.13, 0.13, 0.12, 0.75],
  [0.7, 0.33, 0.1, 0.08, 0.95],
  [-0.62, 0.12, 0.22, 0.4, 0.8],
  [-0.3, -0.05, 0.3, 0.17, 0.6],
  [-0.24, -0.35, 0.19, 0.15, 0.75],
  [-0.56, -0.4, 0.1, 0.1, 0.8],
  [0.02, 0.76, 0.42, 0.06, 0.55],
] as const
/** Craters: right and up, how large, and how much brighter they are. The first throws rays. */
const CRATERS = [
  [-0.12, -0.7, 0.085, 0.26],
  [-0.3, 0.14, 0.075, 0.24],
  [-0.58, 0.13, 0.05, 0.22],
  [-0.05, 0.68, 0.055, 0.14],
  [0.2, -0.45, 0.075, 0.08],
  [0.1, -0.25, 0.06, 0.08],
  [0.45, -0.52, 0.07, 0.1],
  [0.3, -0.76, 0.055, 0.1],
  [0.68, -0.33, 0.06, 0.12],
  [-0.4, -0.72, 0.06, 0.1],
] as const
/** So many rays, and how far they reach. */
const [RAYS, REACH] = [9, 1.05]

const soft = (from: number, to: number, at: number): number => {
  const part = Math.min(Math.max((at - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}
/** Always the same number from 0 to 1 for a texel. */
const chance = (x: number, y: number): number => {
  const wild = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return wild - Math.floor(wild)
}

/** Small craters, so many, and how large they are. */
const [SMALL, SIZES] = [70, [0.022, 0.06]] as const

/** How high the ground is at a place: craters are bowls with a wall around them, and the seas are flat. */
function heightAt(x: number, y: number, craters: readonly (readonly number[])[]): number {
  let high = 0
  for (const [right, up, large] of craters) {
    const far = Math.hypot(x - right!, y - up!) / large!
    if (far > 1.8) continue
    high += large! * (far < 1 ? 1.1 * far * far - 0.7 : 0.4 * (1 - soft(1, 1.8, far)))
  }
  return high
}

/**
 * Three numbers for each texel, 0 to 255, from the lowest row up: how bright it is, and how much its ground leans to the
 * right and up, where half of 255 is flat.
 */
export function paintFace(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(4 * FACE * FACE)
  const small = Array.from({ length: SMALL }, (_, i) => {
    const [turn, far] = [2 * Math.PI * chance(i, 11), Math.sqrt(chance(i, 23)) * 0.97]
    const large = SIZES[0] + (SIZES[1] - SIZES[0]) * chance(i, 37) ** 2
    return [Math.cos(turn) * far, Math.sin(turn) * far, large] as const
  })
  const craters = [...CRATERS, ...small]
  for (let i = 0; i < FACE * FACE; i++) {
    const [column, row] = [i % FACE, Math.floor(i / FACE)]
    const [x, y] = [column, row].map(at => ((at + 0.5) / FACE) * 2 - 1) as [number, number]
    const ragged = (chance(column >> 1, row >> 1) - 0.5) * 0.34 + (chance(column, row) - 0.5) * 0.2
    let sea = 0
    for (const [right, up, wide, high, dark] of SEAS) {
      const far = Math.hypot((x - right) / wide, (y - up) / high) + ragged
      sea = Math.max(sea, dark * (1 - soft(0.75, 1.25, far)))
    }
    let light = 0.88 - 0.36 * sea + ragged * 0.12
    for (const [k, [right, up, large, bright]] of CRATERS.entries()) {
      const [across, along] = [x - right, y - up]
      const far = Math.hypot(across, along) / large
      if (far < 1.25) light += far < 0.75 ? -0.3 * bright : 0.8 * bright
      if (k) continue
      const turn = (Math.atan2(along, across) / (2 * Math.PI)) * RAYS
      const beside = Math.abs(turn - Math.round(turn)) * far
      const length = REACH * (0.45 + 0.55 * chance(Math.round(turn) + RAYS, 3))
      light += 0.13 * (1 - soft(0.35, 1.1, beside)) * (1 - soft(0.2, length, far * large))
    }
    for (const [right, up, large] of small) {
      const far = Math.hypot(x - right, y - up) / large
      if (far < 1.3) light += (far < 0.8 ? -0.07 : 0.05) * (1 - 0.6 * sea)
    }
    const step = 1 / FACE
    const lean = (across: number, along: number) =>
      (heightAt(x - across, y - along, craters) - heightAt(x + across, y + along, craters)) /
      (2 * step)
    const rough = 0.16 * (1 - sea)
    const leans = [
      lean(step, 0) + (chance(column, row + 99) - 0.5) * rough,
      lean(0, step) + (chance(column + 99, row) - 0.5) * rough,
    ]
    out[4 * i] = (255 * Math.round(Math.min(Math.max(light, 0), 1) * SHADES)) / SHADES
    leans.forEach((one, k) => (out[4 * i + 1 + k] = 255 * Math.min(Math.max(one / 2 + 0.5, 0), 1)))
    out[4 * i + 3] = 255
  }
  return out
}

export function faceOfMoon(): DataTexture {
  const face = new DataTexture(new Uint8Array(4 * FACE * FACE), FACE, FACE)
  face.magFilter = face.minFilter = LinearFilter
  face.needsUpdate = true
  return face
}
