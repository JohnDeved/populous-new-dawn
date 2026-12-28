/** The colours of a sky: row by row, and those of its clouds. Also how those of the original are read. */
import { Color } from 'three/webgpu'
import type { Colours } from '../colours.ts'
import { type Pixels, readPng } from '../png.ts'
import type { Files } from '../../parts.ts'

/** Rows of the backdrop, from the horizon up. */
export const ROWS = 32
/** The land of the original hides the backdrop below this part of it, in the normal view. */
const SEEN = 0.785
/** Opacity that its clouds lose from the top to the foot of the backdrop, as in sky.ts. */
const THINNER = 160 / 255
/** The first colour of the single sky without a backdrop, as in sky.ts. */
const SINGLE = 112

export interface Hues {
  /** Red, green and blue of each row in linear light: beside the sun and then under it, row by row. */
  rows: Float32Array
  /** Clouds where the sun meets them, their body, and where it does not come. */
  clouds: [bright: Color, body: Color, dark: Color]
  /** One layer of clouds hides all the sky. */
  isClosed: boolean
}

export const brightness = ({ r, g, b }: Pick<Color, 'r' | 'g' | 'b'>) => 0.3 * r + 0.6 * g + 0.1 * b

/**
 * The time that the sky of a landscape is painted for. A night is dark for the eye, all of it together: 0.04 to
 * 0.06 in missions 5, 7, 11 and 25, where the violet one of mission 5 has much blue but little light, and 0.1 and
 * more in all others. An evening is far more red than green and blue over the horizon: missions 2, 3, 10 and 21 to
 * 24.
 */
const [DARK, RED] = [0.08, 2]
export function paintedFor({ rows }: Pick<Hues, 'rows'>): 'day' | 'evening' | 'night' {
  const mean = (count: number) => {
    const sum = { r: 0, g: 0, b: 0 }
    for (let at = 0; at < 6 * count; at += 6) {
      sum.r += rows[at]! / count
      sum.g += rows[at + 1]! / count
      sum.b += rows[at + 2]! / count
    }
    return sum
  }
  if (brightness(mean(ROWS)) < DARK) return 'night'
  const { r, g, b } = mean(ROWS / 4)
  return r > RED * g && r > RED * b ? 'evening' : 'day'
}

export async function huesOf(files: Files, colours: Colours): Promise<Hues> {
  const picture = async (name: string) => {
    const file = files.read(`data/d3d/dsky0-${colours.bank}${name}.png`)
    return file && readPng(file)
  }
  const back = await picture('b')
  if (!back) {
    const all = single(colours)
    const clouds = cloudsOf([all])
    const even = clouds[1].clone().lerp(clouds[0], 0.5)
    const rows = Float32Array.from({ length: ROWS * 6 }, (_, i) => even.toArray()[i % 3]!)
    return { rows, clouds, isClosed: true }
  }
  const [one, two] = await Promise.all([picture('1'), picture('2')])
  const layers = [one, two].filter(layer => layer !== undefined)
  return { rows: rowsOf(back, layers), clouds: cloudsOf(layers), isClosed: false }
}

/**
 * The sky as it is seen, not the bare backdrop: thin clouds lie over all of it, thinner toward the horizon.
 * So each row takes some of their mean colour. The glow at the foot of the picture stands in the middle. Its
 * sides are the sky without it.
 */
function rowsOf({ width, height, data }: Pixels, layers: Pixels[]): Float32Array {
  const veils = layers.map(veilOf)
  const rows = new Float32Array(ROWS * 6)
  const [high, wide] = [(height * SEEN) / ROWS, width / 8]
  const lines = Math.ceil(high)
  const mean = (from: number, row: number, to: number) => {
    const sum = [0, 0, 0]
    for (let i = 0; i < lines; i++) {
      const y = Math.floor((row + (i + 0.5) / lines) * high)
      for (let x = from; x < from + wide; x++) {
        for (let k = 0; k < 3; k++) sum[k]! += data[(y * width + x) * 4 + k]!
      }
    }
    const opacity = 1 - ((row + 0.5) / ROWS) * SEEN * THINNER
    const [red, green, blue] = sum.map((all, i) =>
      veils.reduce(
        (under, veil) => under + (veil[i]! - under) * veil[3]! * opacity,
        all / lines / wide / 255
      )
    ) as [number, number, number]
    new Color().setRGB(red, green, blue, 'srgb').toArray(rows, to)
  }
  for (let row = 0; row < ROWS; row++) {
    const to = 6 * (ROWS - 1 - row)
    mean(0, row, to)
    mean((width - wide) / 2, row, to + 3)
  }
  return rows
}

/** The mean colour of a layer of clouds, and its mean opacity, all from 0 to 1. */
function veilOf({ data }: Pixels): number[] {
  const sum = [0, 0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    const seen = data[i + 3]!
    for (let k = 0; k < 3; k++) sum[k]! += (data[i + k]! * seen) / 255
    sum[3]! += seen
  }
  const all = sum[3]! || 1
  return sum.map((one, i) => (i < 3 ? one / all : (one * 4) / data.length / 255))
}

/** Bright and dark places of the clouds, each the mean of many texels. */
function cloudsOf(layers: Pixels[]): Hues['clouds'] {
  /** Texels by their brightness: sums of the three colours and how many. */
  const sums = Array.from({ length: 256 }, () => [0, 0, 0, 0])
  for (const { data } of layers) {
    for (let i = 0; i < data.length; i += 4 * 7) {
      const [red, green, blue, seen] = data.subarray(i, i + 4) as unknown as number[]
      if (seen! < 60) continue
      const sum = sums[Math.floor((red! * 2 + green! * 5 + blue!) / 8)]!
      const parts = [red! * seen!, green! * seen!, blue! * seen!, seen!]
      parts.forEach((part, k) => (sum[k]! += part))
    }
  }
  const all = sums.reduce((count, sum) => count + sum[3]!, 0) || 1
  /** The mean of the texels between two ranks, 0 to 1. */
  const between = (from: number, to: number) => {
    const mean = [0, 0, 0, 0.0001]
    let rank = 0
    for (const sum of sums) {
      const start = rank / all
      const end = (rank += sum[3]!) / all
      const share = Math.max(Math.min(end, to) - Math.max(start, from), 0) / (end - start || 1)
      sum.forEach((part, i) => (mean[i]! += share * part))
    }
    const [red, green, blue] = mean.map(part => part / mean[3]! / 255) as [number, number, number]
    return new Color().setRGB(red, green, blue, 'srgb')
  }
  return [between(0.75, 1), between(0.35, 0.7), between(0, 0.25)]
}

function single(colours: Colours): Pixels {
  const file = colours.file('sky0')
  const pixels = Uint32Array.from(file, one => colours.pixels[(one + SINGLE) & 255]!)
  return { width: 512, height: file.length / 512, data: new Uint8Array(pixels.buffer) }
}
