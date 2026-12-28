/** The colours of the original's sky of a landscape: its backdrop row by row, and those of its clouds. */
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
/** A sky is that of a night if the brightest of its colours at the horizon is darker, in linear light. */
const NIGHT = 0.15
export const isNight = ({ rows }: Pick<Hues, 'rows'>) =>
  Math.max(rows[0]!, rows[1]!, rows[2]!) < NIGHT

/**
 * The time of a landscape is night if all of its sky together is darker than this for the eye. The violet sky of
 * mission 5 is one, with much blue at the horizon but little light. Those of missions 5, 7, 11 and 25 have 0.04 to
 * 0.06, all others 0.1 and more.
 */
const DARK = 0.08
export function isDark({ rows }: Pick<Hues, 'rows'>): boolean {
  let sum = 0
  for (let row = 0; row < ROWS; row++) {
    const [r, g, b] = rows.subarray(6 * row, 6 * row + 3) as unknown as [number, number, number]
    sum += brightness({ r, g, b })
  }
  return sum / ROWS < DARK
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
