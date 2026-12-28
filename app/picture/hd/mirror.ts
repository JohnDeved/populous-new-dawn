/**
 * What stands at the shore and on the water, seen in the water below it. It is looked up in the finished
 * picture of the world, so it needs no pass of its own: the last step follows the way of the light for the
 * pixels of water, in the bent space of the vertex shader. Where that meets nothing the sky lies in the water.
 * Small waves that move over the water bend the look a little, so all of it sways and is drawn out.
 */
import {
  Break,
  dot,
  float,
  Fn,
  If,
  int,
  Loop,
  max,
  mix,
  normalize,
  select,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import { type Node, type RenderTarget, type Texture, Vector2 } from 'three/webgpu'
import type { HdLevel } from '../../parts.ts'
import type { View } from '../view.ts'

/** Steps to what is mirrored, and then between the last two of them. */
const STEPS: Record<HdLevel, number> = { high: 12, medium: 0, low: 0 }
const CLOSER = 5
/** Nothing is higher, the way is never longer, and the first steps are the shortest. */
const [HIGHEST, LONG, SHORTER] = [1300, 3600, 1.4]
/** What is nearer than this, in camera units, is the water itself. */
const SELF = 6
/**
 * The picture only has the front of things. A look that goes behind one takes its edge: surely up to the first
 * way behind it, and from the second one on not at all. So no holes are cut into what is mirrored.
 */
const HIDDEN = [90, 1100] as const
/** The water stands so high in the mean. */
const LEVEL = 32
/** So much of the sky is mirrored, beside things. */
const SKY = 0.7
/** Small waves bend the look so far to the side and up or down, in two sizes: so many cells is a picture of them. */
const [BENDS, TALLER, WIDE_WAVES] = [0.034, 2.4, [8, 32]] as const
/** Seen so small, in camera units for a pixel, waves are gone. Then what is mirrored is only drawn out. */
const TINY = [14, 70] as const
/** What is mirrored is drawn out up and down by this part of the way to it, in so many reads. */
const [DRAWN, READS] = [0.1, [-1, -0.6, -0.25, 0.1, 0.5, 1]] as const
/** So much more of a thing is mirrored than of the sky. */
const CLEARER = 1.45
/**
 * What the water writes in place of its shine is the first and how much it mirrors, 0 to 1, times the second,
 * below nothing. It is far from the number of the sky, see `isSky`: at the edge of a house in the water a pixel is
 * a mixture. Without the second, half floats would have so few steps there that a dark sea shows them as shapes.
 */
export const [MIRRORS, FINER] = [8, 56]
export const mirrors = (share: Node<'float'>): Node<'float'> =>
  select(share.greaterThan(0.01), share.mul(FINER).add(MIRRORS).negate(), 0)

/** Gives the colour of what is mirrored, from a place in the picture. */
export type Found = (place: Node<'vec2'>) => Node<'vec3'>

export class Mirror {
  private readonly view: View
  private readonly world: RenderTarget
  private readonly waves: Texture
  private readonly sky: (slope: Node<'vec2'>) => Node<'vec3'>
  private readonly steps: number
  /** The control panel ends here. */
  private readonly left = uniform(0)
  /** Camera units of a pixel at a distance of 1. */
  private readonly pixel = uniform(0)
  private readonly time = uniform(0)
  /** Where the camera is on the map, in camera units. */
  private readonly here = uniform(new Vector2())

  constructor(
    view: View,
    world: RenderTarget,
    level: HdLevel,
    waves: Texture,
    sky: (slope: Node<'vec2'>) => Node<'vec3'>
  ) {
    this.view = view
    this.world = world
    this.waves = waves
    this.sky = sky
    this.steps = STEPS[level]
  }

  /** `left`: the part of the picture under the control panel. `wide`: pixels of the whole picture. */
  look(left: number, wide: number, turns: number): void {
    const { zoom, camera } = this.view
    this.left.value = left
    this.pixel.value = 2 / (zoom.value.x * wide)
    this.here.value.set(camera.value.x / 2, camera.value.y / 2)
    this.time.value = (turns % 65536) / 12
  }

  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  /** A place of the finished picture. */
  private sharp(place: Node<'vec2'>): Node<'vec3'> {
    return texture(this.world.textures[0]!, place).level(float(0)).rgb
  }

  /**
   * The colour of a pixel with what it mirrors. All in the space of the bent world, with the eye at 0, 0, 0.
   */
  readonly over = (
    colour: Node<'vec3'>,
    second: Node<'vec2'>,
    at: Node<'vec2'>,
    found: Found = place => this.sharp(place)
  ): Node<'vec3'> =>
    Fn(() => {
      const { view, steps } = this
      const { back, radius, core, middle, zoom } = view
      const all = colour.toVar()
      If(second.y.lessThan(-MIRRORS), () => {
        const share = second.y.negate().sub(MIRRORS).div(FINER).clamp(0, 1).toVar()
        const slopeOf = at.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(middle).div(zoom)
        const far = second.x.mul(back).toVar()
        const pixel = vec3(slopeOf.mul(far), far.sub(back)).toVar()
        const flat = view.flatten(pixel).toVar()

        const size = this.pixel.mul(far).toVar()
        const ground = vec3(flat.x, LEVEL, flat.z).toVar()
        const from = view.bend(ground).toVar()
        /** The middle of the world. */
        const middleOfAll = vec3(0, core.x.negate(), core.y.sub(back)).toVar()

        // On along the look, now under the water. The place as high over it is what is seen there: so things
        // stand upright below themselves, though the land is a ball
        const start = from.add(vec3(0, 0, back)).toVar()
        const look = normalize(start).toVar()
        const cells = flat.xz.add(this.here).div(256)
        const [small, large] = WIDE_WAVES.map((wide, i) =>
          texture(
            this.waves,
            cells.div(wide).add(vec2(this.time.mul(0.02 - 0.034 * i), this.time.mul(0.031)))
          )
            .level(
              size
                .div((256 * wide) / 128)
                .max(1)
                .log2()
            )
            .xy.sub(0.5)
        ) as [Node<'vec2'>, Node<'vec2'>]
        const bent = small
          .mul(0.45)
          .mul(smoothstep(TINY[0], TINY[1], size).oneMinus())
          .add(large)
        look.assign(normalize(look.add(vec3(bent.y, bent.x.mul(TALLER), 0).mul(BENDS))))
        const over = Fn(([way]: [Node<'float'>]) => {
          const out = from.add(look.mul(way)).sub(middleOfAll).toVar()
          const higher = radius.add(LEVEL).mul(2).div(out.length()).sub(1)
          return middleOfAll.add(out.mul(higher)).add(vec3(0, 0, back))
        })
        const placeOf = (point: Node<'vec3'>) =>
          point.xy.div(point.z).mul(zoom).add(middle).mul(vec2(0.5, -0.5)).add(0.5)
        const ends = start.xy.div(start.z)
        const shown = this.sky(ends).toVar()
        const weight = float(SKY).toVar()
        if (steps) {
          const falls = dot(look, from.sub(middleOfAll).normalize())
          const most = float(HIGHEST).div(falls.negate().max(0.05)).min(LONG).toVar()
          const before = float(0).toVar()
          const part = float(0).toVar()
          const met = float(0).toVar()
          const behind = (one: Node<'float'>) => {
            const point = over(one).toVar()
            const thing = this.second(placeOf(point)).toVar()
            // Water and sky are no things, and neither are the pixels at their edges
            const isThing = thing.y.greaterThan(-0.1).and(thing.x.greaterThan(0.01))
            return select(isThing, point.z.sub(thing.x.mul(back)), 0)
          }
          Loop({ start: int(0), end: int(steps), type: 'int' }, ({ i }) => {
            part.assign(float(i).add(1).div(steps).pow(SHORTER).mul(most))
            const deep = behind(part).toVar()
            If(deep.greaterThan(SELF).and(deep.lessThan(HIDDEN[1])), () => {
              met.assign(1)
              Break()
            })
            before.assign(part)
          })
          If(met.greaterThan(0), () => {
            for (let i = 0; i < CLOSER; i++) {
              const half = before.add(part).div(2).toVar()
              const deep = behind(half).toVar()
              If(deep.greaterThan(SELF), () => void part.assign(half)).Else(
                () => void before.assign(half)
              )
            }
            // It is there, or it goes on behind the edge of what is in front
            const sure = smoothstep(HIDDEN[0], HIDDEN[1], behind(part)).oneMinus()
            const place = placeOf(over(part)).toVar()
            // Every wave shows another height of the thing, so all of it is drawn out, more the farther it is
            const long = part
              .div(start.z)
              .mul(zoom.y)
              .mul(DRAWN / 2)
            const mirrored = READS.map(up => {
              const one = place.add(vec2(0, long.mul(up)))
              return found(one).mul(1 - 0.5 * Math.abs(up))
            })
              .reduce((sum, one) => sum.add(one))
              .div(READS.reduce<number>((sum, up) => sum + 1 - 0.5 * Math.abs(up), 0))
            // Softly to the sky where the picture ends
            const side = smoothstep(0, 0.02, place.x.sub(this.left)).mul(
              smoothstep(0, 0.02, place.x.oneMinus())
            )
            const known = side.mul(sure).toVar()
            shown.assign(mix(shown, mirrored, known))
            weight.assign(mix(weight, CLEARER, known))
          })
        }
        const peak = max(shown.r, shown.g, shown.b)
        // Darker, and a little of the water in it. The sun keeps its light
        const tinted = mix(shown.mul(0.85), colour, 0.12)
        all.assign(mix(all, select(peak.greaterThan(1.5), shown, tinted), share.mul(weight).min(1)))
      })
      return all
    })()
}
