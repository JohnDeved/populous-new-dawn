/**
 * The light of the world as a few numbers. All light, the sky, the haze and the last step read them. It
 * is nearly white: the colours are those of the original.
 */
import { uniform } from 'three/tsl'
import { Color, type Node, Vector2, Vector3 } from 'three/webgpu'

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
  /** Brightness of all in the last step. */
  exposure: number
}

/** Flat ground in this sun is as bright as in the original. The sun stands where its painted light comes from. */
export const PLAIN: Mood = {
  sun: [45, 38],
  light: ['#fff8ee', 1.15],
  sky: ['#e2e8ff', '#ece6dc', 0.38],
  heaven: ['#d8f0ff', '#4aa4f4', '#1450b8'],
  clouds: ['#ffffff', '#dfe6f0', '#9aa8bc', 1.2],
  cover: [0.42, 0.3],
  haze: ['#c4dcec', 0.4],
  stars: 0,
  lamps: 0.35,
  exposure: 1,
}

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
  /** Direction of the sun around, in radians. */
  around = 0

  show({ sun, light, sky, heaven, clouds, cover, haze, stars, lamps, exposure }: Mood): void {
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
    this.exposure.value = exposure
  }
}
