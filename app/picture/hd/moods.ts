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
  /** Clouds where the sun meets them, their body, their underside, and how strong the first one is. */
  clouds: [bright: string, body: string, dark: string, strength: number]
  /** So much of the sky the high clouds cover, 0 to 1, and how dark their shadows are. */
  cover: [amount: number, shadow: number]
  /** The far land takes this colour, 0 to 1 at the horizon. */
  haze: [colour: string, amount: number]
  /** Stars, 0 to 1. The disc in the sky is the moon if this is more than a half. */
  stars: number
  /** How strong fire and spells are beside the light of the sky. */
  lamps: number
  /** The last step: brightness of all, strength of the colours, and what is mixed into dark and bright. */
  film: [exposure: number, colour: number, dark: string, bright: string]
}

export const MOODS: Record<Exclude<Hours, 'automatic'>, Mood> = {
  day: {
    sun: [128, 36],
    light: ['#ffeac2', 4.1],
    sky: ['#7aa8f0', '#c8a878', 0.75],
    heaven: ['#d8f0ff', '#4aa4f4', '#1450b8'],
    clouds: ['#fff8ec', '#d4e2f6', '#6f8fc4', 1.7],
    cover: [0.42, 0.45],
    haze: ['#b4dcf8', 0.75],
    stars: 0,
    lamps: 0.35,
    film: [1, 1.22, '#0a1a3a', '#fff4dc'],
  },
  evening: {
    sun: [38, 24],
    light: ['#ff9a48', 4.6],
    sky: ['#6a70c8', '#ffb48a', 1.4],
    heaven: ['#ffc566', '#f2875a', '#3d4a9c'],
    clouds: ['#ffe6a8', '#e08a78', '#5a4a8c', 1.2],
    cover: [0.5, 0.35],
    haze: ['#f2a672', 0.75],
    stars: 0.15,
    lamps: 0.8,
    film: [0.9, 1.1, '#141040', '#ffe6c0'],
  },
  violet: {
    sun: [70, 27],
    light: ['#ffa07c', 4.2],
    sky: ['#6a64d8', '#c08098', 1.3],
    heaven: ['#ff8a58', '#a83c84', '#301c64'],
    clouds: ['#ffb890', '#b04a8c', '#43256e', 1.2],
    cover: [0.55, 0.3],
    haze: ['#d0607a', 0.7],
    stars: 0.5,
    lamps: 0.9,
    film: [1.05, 1.05, '#1a0e48', '#ffd8d0'],
  },
  red: {
    sun: [20, 21],
    light: ['#ffa060', 4],
    sky: ['#8c6484', '#c87a5c', 1.25],
    heaven: ['#ff9430', '#c8240e', '#2c0408'],
    clouds: ['#ffb866', '#a02c18', '#3a0a12', 1.2],
    cover: [0.6, 0.4],
    haze: ['#dc5a24', 0.75],
    stars: 0,
    lamps: 0.9,
    film: [0.95, 1.08, '#28060c', '#ffdcb0'],
  },
  storm: {
    sun: [300, 38],
    light: ['#cfdcf0', 2.9],
    sky: ['#8a9cb8', '#7a7a68', 1.4],
    heaven: ['#aab8c2', '#6e7c8c', '#343e50'],
    clouds: ['#c4ced8', '#76828f', '#38424f', 1.2],
    cover: [0.75, 0.5],
    haze: ['#93a2ae', 0.8],
    stars: 0,
    lamps: 1.2,
    film: [0.95, 0.85, '#0c1828', '#eef4ff'],
  },
  night: {
    sun: [52, 34],
    light: ['#a4beff', 3],
    sky: ['#5670cc', '#66689a', 1.6],
    heaven: ['#4468a4', '#1c3270', '#080e2a'],
    clouds: ['#b4c8f0', '#3e5490', '#18244a', 1.3],
    cover: [0.35, 0.4],
    haze: ['#34508a', 0.75],
    stars: 1,
    lamps: 1.2,
    film: [1.15, 1, '#0a1038', '#e4ecff'],
  },
}

/**
 * The mood in which each landscape of the original begins, by the mean colour of the upper half of its
 * sky (`dsky0-X`): dark blue, orange, red, purple, grey. All others begin with the day.
 */
const BEGINS: [name: keyof typeof MOODS, landscapes: string][] = [
  ['night', '67a'],
  ['evening', '4npqtv'],
  ['red', 'u'],
  ['violet', '3fimsxz'],
  ['storm', '9dghjor'],
]
export const moodOf = (bank: string): Mood =>
  MOODS[BEGINS.find(([, landscapes]) => landscapes.includes(bank))?.[0] ?? 'day']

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
  readonly lamps = uniform(1)
  readonly exposure = uniform(1)
  readonly colour = uniform(1)
  readonly depths = tone()
  readonly heights = tone()
  /** Direction of the sun around, in radians. */
  around = 0

  show({ sun, light, sky, heaven, clouds, cover, haze, stars, lamps, film }: Mood): void {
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
    ;[this.bright, this.body, this.dark].forEach((colour, i) =>
      colour.value.set(clouds[i] as string)
    )
    this.bright.value.multiplyScalar(clouds[3])
    this.cover.value.set(...cover)
    this.haze.value.set(haze[0])
    this.hazy.value = haze[1]
    this.stars.value = stars
    this.lamps.value = lamps
    this.exposure.value = film[0]
    this.colour.value = film[1]
    this.depths.value.set(film[2])
    this.heights.value.set(film[3])
  }
}
