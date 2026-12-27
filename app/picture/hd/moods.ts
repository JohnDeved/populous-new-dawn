/**
 * The colours of a time of the day, as a few numbers. All light, the sky, the haze and the last step
 * read them, so another mood is another row here and nothing else.
 */
import { uniform } from 'three/tsl'
import { Color, type Node, Vector2, Vector3 } from 'three/webgpu'
import type { Hours } from '../../parts.ts'

export interface Mood {
  /** Where the sun stands, in degrees: around from the map's upward way, and above the ground. */
  sun: [around: number, high: number]
  /** Its light on what faces it, and how strong. */
  light: [colour: string, strength: number]
  /** Light of the sky from above, light that comes back from the ground, and how strong both are. */
  sky: [above: string, below: string, strength: number]
  /** The sky at the horizon, over it, and high up. */
  heaven: [low: string, middle: string, high: string]
  /** Clouds where the sun meets them, their body, and their underside. */
  clouds: [bright: string, body: string, dark: string]
  /** So much of the sky the high clouds cover, 0 to 1, and how dark their shadows are. */
  cover: [amount: number, shadow: number]
  /** The far land takes this colour, 0 to 1 at the horizon. */
  haze: [colour: string, amount: number]
  /** Stars, 0 to 1. The disc in the sky is the moon if this is more than a half. */
  stars: number
  /** The last step: brightness of all, strength of the colours, and what is mixed into dark and bright. */
  film: [exposure: number, colour: number, dark: string, bright: string]
}

export const MOODS: Record<Exclude<Hours, 'automatic'>, Mood> = {
  day: {
    sun: [128, 44],
    light: ['#ffedca', 3],
    sky: ['#8fc0ff', '#a08a60', 0.95],
    heaven: ['#cfeaff', '#58aef2', '#1a62c8'],
    clouds: ['#ffffff', '#dbe8f8', '#8ba6cc'],
    cover: [0.42, 0.45],
    haze: ['#b4dcf8', 0.75],
    stars: 0,
    film: [0.92, 1.12, '#0a1a3a', '#fff4dc'],
  },
  evening: {
    sun: [38, 24],
    light: ['#ff944a', 4],
    sky: ['#a8a6f0', '#c09474', 1.4],
    heaven: ['#ffb45a', '#f0607a', '#5a2f8c'],
    clouds: ['#ffe0a0', '#e87a86', '#6a3f86'],
    cover: [0.5, 0.35],
    haze: ['#f0907a', 0.75],
    stars: 0.15,
    film: [0.94, 1.12, '#1a1048', '#ffe2b8'],
  },
  violet: {
    sun: [70, 27],
    light: ['#ffa07c', 3.9],
    sky: ['#8f88ff', '#9a7090', 1.4],
    heaven: ['#ff8258', '#b8307e', '#2a1458'],
    clouds: ['#ffb890', '#b04a8c', '#43256e'],
    cover: [0.55, 0.3],
    haze: ['#d0607a', 0.7],
    stars: 0.5,
    film: [1.1, 1, '#1a0e48', '#ffd8d0'],
  },
}

/** Landscapes of the original with a red and with a purple sky. All others begin with the day. */
const [EVENING, VIOLET] = ['4npqtu', '3himsvxz']

/** The mood in which a landscape begins, as its sky in the original says. */
export const moodOf = (bank: string): Mood =>
  MOODS[EVENING.includes(bank) ? 'evening' : VIOLET.includes(bank) ? 'violet' : 'day']

const tone = () => uniform(new Color()) as unknown as Node<'vec3'> & { value: Color }

/** The mood that shows now, for the shaders. All colours are linear. */
export class Air {
  readonly toSun = uniform(new Vector3(0, 1, 0))
  readonly light = tone()
  readonly above = tone()
  readonly below = tone()
  readonly low = tone()
  readonly middle = tone()
  readonly high = tone()
  readonly bright = tone()
  readonly body = tone()
  readonly dark = tone()
  /** Amount of high clouds, darkness of their shadows. */
  readonly cover = uniform(new Vector2())
  readonly haze = tone()
  readonly hazy = uniform(0)
  readonly stars = uniform(0)
  readonly exposure = uniform(1)
  readonly colour = uniform(1)
  readonly depths = tone()
  readonly heights = tone()
  /** Direction of the sun around, in radians. */
  around = 0

  show({ sun, light, sky, heaven, clouds, cover, haze, stars, film }: Mood): void {
    const [around, high] = [(sun[0] * Math.PI) / 180, (sun[1] * Math.PI) / 180]
    this.around = around
    this.toSun.value.set(
      Math.sin(around) * Math.cos(high),
      Math.sin(high),
      Math.cos(around) * Math.cos(high)
    )
    this.light.value.set(light[0]).multiplyScalar(light[1])
    this.above.value.set(sky[0]).multiplyScalar(sky[2])
    this.below.value.set(sky[1]).multiplyScalar(sky[2])
    ;[this.low, this.middle, this.high].forEach((colour, i) => colour.value.set(heaven[i]!))
    ;[this.bright, this.body, this.dark].forEach((colour, i) => colour.value.set(clouds[i]!))
    this.cover.value.set(...cover)
    this.haze.value.set(haze[0])
    this.hazy.value = haze[1]
    this.stars.value = stars
    this.exposure.value = film[0]
    this.colour.value = film[1]
    this.depths.value.set(film[2])
    this.heights.value.set(film[3])
  }
}
