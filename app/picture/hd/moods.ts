/**
 * The light of the world as a few numbers. All light, the sky, the haze and the last step read them. It
 * is nearly white: the colours are those of the original.
 */
import { dot, max, mix, uniform, vec3 } from 'three/tsl'
import { Color, type Node, Vector2, Vector3, Vector4 } from 'three/webgpu'

export interface Mood {
  /** Where the sun stands, in degrees: around from the map's upward way, and above the ground. */
  sun: [around: number, high: number]
  /** Its light on what faces it, and how strong. */
  light: [colour: string | Color, strength: number]
  /** Light of the sky from above, light that comes back from the ground, and how strong both are. */
  sky: [above: string | Color, below: string | Color, strength: number]
  /** So much the clouds are larger, as a part of their thickness, and how much of the sun they take, 0 to 1. */
  cover: [wider: number, shadow: number]
  /** The far land takes the colour of the sky at the horizon, so much there, 0 to 1. */
  haze: number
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
  cover: [0, 0.8],
  haze: 0.4,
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
  /** Colours of the sky and its clouds, see `Heaven.dye`: at the horizon, over it, and high up. */
  readonly low = tone()
  readonly middle = tone()
  readonly high = tone()
  /** Clouds where the sun meets them, their body, and their shade. */
  readonly bright = tone()
  readonly body = tone()
  readonly dark = tone()
  /** How much wider the clouds are, darkness of their shadows. */
  readonly cover = uniform(new Vector2())
  /** 1 where one closed layer of streaks is in place of single clouds. */
  readonly closed = uniform(0)
  readonly haze = tone()
  readonly hazy = uniform(0)
  /** Bad weather: so much of the hue of the sky goes, and so bright it is. */
  readonly dull = uniform(new Vector2(0, 1))
  /** The hue of sand in the air, all of it as bright as 1, and how much of it, 0 to 1. */
  readonly sandy = uniform(new Vector4(1, 1, 1, 0))
  /** How much one layer of clouds is before the sky, in place of the highest single ones, 0 to 1. */
  readonly overcast = uniform(0)
  /** Far lightning: where it is around, in radians, and how strong now. */
  readonly strike = uniform(new Vector2())
  /** How much of the night is in the sky, 0 to 1. The disc in it is the moon if this is 1. */
  readonly night = uniform(0)
  /** 1 while the moon is in the sky and not the sun. */
  readonly isMoon = uniform(0)
  readonly lamps = uniform(1)
  readonly exposure = uniform(1)
  /** Direction of the sun around, in radians. */
  around = 0
  /** Its height in the sky, in radians. Its light may fall steeper than that. */
  rise = 0

  /** Rays and the shine around the sun have something of the sky at the horizon. */
  glow(): Node<'vec3'> {
    const { low } = this
    return mix(vec3(1), low.div(max(low.r, low.g, low.b, 0.05)), 0.5)
  }

  /** The sky in this weather. */
  veiled(sky: Node<'vec3'>): Node<'vec3'> {
    const grey = vec3(0.92, 1, 1.12).mul(dot(sky, vec3(0.3, 0.6, 0.1)))
    const dull = mix(sky, grey, this.dull.x).mul(this.dull.y).toVar()
    return mix(dull, this.sandy.xyz.mul(dot(dull, vec3(0.3, 0.6, 0.1))), this.sandy.w)
  }

  show({ sun, light, sky, cover, haze, lamps, exposure }: Mood): void {
    const [around, high] = [(sun[0] * Math.PI) / 180, (sun[1] * Math.PI) / 180]
    this.around = around
    this.rise = high
    this.toSun.value.set(
      Math.sin(around) * Math.cos(high),
      Math.sin(high),
      Math.cos(around) * Math.cos(high)
    )
    this.light.value.set(light[0]).multiplyScalar(light[1])
    this.above.value.set(sky[0]).multiplyScalar(sky[2])
    this.below.value.set(sky[1]).multiplyScalar(sky[2])
    this.cover.value.set(...cover)
    this.hazy.value = haze
    this.lamps.value = lamps
    this.exposure.value = exposure
  }
}
