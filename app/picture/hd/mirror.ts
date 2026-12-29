/**
 * What stands at the shore and on the water, seen in the water below it. It is looked up in the finished
 * picture of the world, so nothing is drawn twice: the last step follows the way of the light for the
 * pixels of water, in the bent space of the vertex shader. Where that meets nothing the sky lies in the water.
 * Before that a small picture says for each tile whether its water can meet a thing at all, see `Mirror.meets`.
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
/** They turn it up or down by no more than this, in radians. */
const TURNS = 0.06
/** The same for the clouds in it, as a part of the picture. */
export const SWAYS = [0.012, 0.016] as const
/** Seen so small, in camera units for a pixel, waves are gone. Then what is mirrored is only drawn out. */
const TINY = [14, 70] as const
/** What is mirrored is drawn out up and down by this part of the way to it, in so many reads. */
const [DRAWN, READS] = [0.1, [-1, -0.6, -0.25, 0.1, 0.5, 1]] as const
/** The farther off, the less each of them counts. */
const countsAt = (off: number): number => 1 - 0.5 * Math.abs(off)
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

/** Places beside the way of a look where its tile asks for things, as parts of the width: small waves bend it so far. */
const ASIDE = [-0.028, -0.017, -0.0056, 0.0056, 0.017, 0.028] as const
/** They also bend it up by this part of the height. */
const ABOVE = 0.03
/** Places on that way of which one is the highest in the picture, and more tiles than the picture is high. */
const [HEIGHTS, TILES] = [16, 160] as const

/** Water and sky are no things, and neither are the pixels at their edges. `second`: from `Film`. */
export const isThing = (second: Node<'vec2'>): Node<'bool'> =>
  second.y.greaterThan(-0.1).and(second.x.greaterThan(0.01))
export const isWater = (second: Node<'vec2'>): Node<'bool'> => second.y.lessThan(-MIRRORS)

/** Gives the colour of what is mirrored, from a place in the picture. */
export type Found = (place: Node<'vec2'>) => Node<'vec3'>
type Sky = (slope: Node<'vec2'>, place: Node<'vec2'>) => Node<'vec3'>

export class Mirror {
  private readonly view: View
  private readonly world: RenderTarget
  private readonly waves: Texture
  /** The sky in the water that is seen in a direction, at this place of the picture. */
  private readonly sky: Sky

  private readonly steps: number
  /** The control panel ends here. */
  private readonly left = uniform(0)
  /** Camera units of a pixel at a distance of 1. */
  private readonly pixel = uniform(0)
  private readonly time = uniform(0)
  /** Where the camera is on the map, in camera units. */
  private readonly here = uniform(new Vector2())

  constructor(view: View, world: RenderTarget, level: HdLevel, waves: Texture, sky: Sky) {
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

  /** It shows things, and not only the sky. */
  get hasThings(): boolean {
    return this.steps > 0
  }

  /** From a pixel of water at this distance: where it is in the bent world, and how the light leaves it, both ways. */
  private leaves(at: Node<'vec2'>, distance: Node<'float'>) {
    const { back, radius, core, middle, zoom } = this.view
    const slopeOf = at.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(middle).div(zoom)
    const far = distance.mul(back).toVar()
    const pixel = vec3(slopeOf.mul(far), far).toVar()
    /** The middle of the world, and from there to the water below the pixel. */
    const centre = vec3(0, core.x.negate(), core.y).toVar()
    const up = normalize(pixel.sub(centre)).toVar()
    const high = radius.add(LEVEL).toVar()
    const from = up.mul(high).toVar()
    // On along the look, now under the water. The place as high over it is what is seen there: so things
    // stand upright below themselves, though the land is a ball
    const start = centre.add(from).toVar()
    const look = normalize(start).toVar()
    /** What is seen so far on the way, and its place in the picture. */
    const seenAt = (way: Node<'float'>) => {
      const out = from.add(look.mul(way)).toVar()
      const point = centre.add(out.mul(high.mul(2).div(out.length()).sub(1))).toVar()
      const place = point.xy
        .div(point.z)
        .mul(zoom)
        .add(middle)
        .mul(vec2(0.5, -0.5))
        .add(0.5)
        .toVar()
      return { point, place }
    }
    return { far, pixel, up, start, look, seenAt }
  }

  /**
   * For a small picture with a texel for each tile: 1 if the water there can mirror a thing, 0 if surely only the sky.
   * `at`: the middle of the tile. `kinds`: more than 0 where a tile has water, and where it has things. `tile`: its size.
   */
  meets(
    at: Node<'vec2'>,
    tile: Node<'vec2'>,
    kinds: (place: Node<'vec2'>) => Node<'vec2'>
  ): Node<'float'> {
    return Fn(() => {
      const found = float(0).toVar()
      const own = kinds(at).toVar()
      If(own.x.greaterThan(0), () => {
        // The nearest water has the longest way in the picture
        const near = float(1e5).toVar()
        for (const [x, y] of [
          [0, 0],
          [-0.4, -0.4],
          [0.4, -0.4],
          [-0.4, 0.4],
          [0.4, 0.4],
        ] as const) {
          const second = this.second(at.add(vec2(x, y).mul(tile))).toVar()
          near.assign(near.min(select(isWater(second.xy), second.x, 1e5)))
        }
        found.assign(select(near.greaterThan(1e4).or(own.y.greaterThan(0)), 1, 0))
        If(found.equal(0), () => {
          const { look, up, seenAt } = this.leaves(at, near)
          const steep = dot(look, up).negate().sub(TURNS).max(0.05)
          const most = float(HIGHEST).div(steep).min(LONG).toVar()
          // The world is a ball. So at a flat angle the way goes up in the picture and comes down again
          const end = at.toVar()
          Loop({ start: int(1), end: int(HEIGHTS), type: 'int', condition: '<=' }, ({ i }) => {
            const { place } = seenAt(most.mul(float(i).div(HEIGHTS)))
            end.assign(select(place.y.lessThan(end.y), place, end))
          })
          const way = end.sub(vec2(0, ABOVE)).sub(at).toVar()
          const long = way.div(tile).length().max(1).toVar()
          Loop({ start: int(1), end: int(TILES), type: 'int' }, ({ i }) => {
            const place = at.add(way.mul(float(i).div(long).min(1))).toVar()
            for (const aside of ASIDE) found.addAssign(kinds(place.add(vec2(aside, 0))).y)
            If(
              found
                .greaterThan(0)
                .or(float(i).greaterThan(long))
                .or(place.y.lessThan(tile.y.negate())),
              () => Break()
            )
          })
        })
      })
      return select(found.greaterThan(0), 1, 0)
    })()
  }

  /** A place of the finished picture. */
  private sharp(place: Node<'vec2'>): Node<'vec3'> {
    return texture(this.world.textures[0]!, place).level(float(0)).rgb
  }

  /**
   * The colour of a pixel with what it mirrors. All in the space of the bent world, with the eye at 0, 0, 0.
   * `meets`: see there. More than 0 where a thing can be, or it is looked for everywhere.
   */
  readonly over = (
    colour: Node<'vec3'>,
    second: Node<'vec2'>,
    at: Node<'vec2'>,
    found: Found = place => this.sharp(place),
    meets?: Node<'float'>
  ): Node<'vec3'> =>
    Fn(() => {
      const { view, steps } = this
      const { back, zoom } = view
      const all = colour.toVar()
      If(second.y.lessThan(-MIRRORS), () => {
        const share = second.y.negate().sub(MIRRORS).div(FINER).clamp(0, 1).toVar()
        const { far, pixel, up, start, look, seenAt } = this.leaves(at, second.x)
        const flat = view.flatten(pixel.sub(vec3(0, 0, back)))
        const size = this.pixel.mul(far).toVar()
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
        // The sky sways as well, and not at the horizon
        const steep = dot(look, up).negate().clamp(0, 1)
        const sways = bent
          .mul(vec2(...SWAYS))
          .mul(steep)
          .toVar()
        look.assign(normalize(look.add(vec3(bent.y, bent.x.mul(TALLER), 0).mul(BENDS))))
        const shown = vec3(0).toVar()
        /** So much of `shown` is a thing. The rest is sky. */
        const known = float(0).toVar()
        const follow = () => {
          const most = float(HIGHEST).div(dot(look, up).negate().max(0.05)).min(LONG).toVar()
          const before = float(0).toVar()
          const part = float(0).toVar()
          /** Where the last look has met something in the picture, and so far behind it. */
          const met = vec3(0).toVar()
          const lookAt = (way: Node<'float'>) => {
            const { point, place } = seenAt(way)
            const thing = this.second(place).toVar()
            return vec3(place, select(isThing(thing.xy), point.z.sub(thing.x.mul(back)), 0)).toVar()
          }
          Loop({ start: int(0), end: int(steps), type: 'int' }, ({ i }) => {
            part.assign(float(i).add(1).div(steps).pow(SHORTER).mul(most))
            const seen = lookAt(part)
            If(seen.z.greaterThan(SELF).and(seen.z.lessThan(HIDDEN[1])), () => {
              met.assign(seen)
              Break()
            })
            before.assign(part)
          })
          If(met.z.greaterThan(0), () => {
            for (let i = 0; i < CLOSER; i++) {
              const half = before.add(part).div(2).toVar()
              const seen = lookAt(half)
              If(seen.z.greaterThan(SELF), () => {
                part.assign(half)
                met.assign(seen)
              }).Else(() => void before.assign(half))
            }
            // It is there, or it goes on behind the edge of what is in front
            const sure = smoothstep(HIDDEN[0], HIDDEN[1], met.z).oneMinus()
            // Softly to the sky where the picture ends
            const side = smoothstep(0, 0.02, met.x.sub(this.left)).mul(
              smoothstep(0, 0.02, met.x.oneMinus())
            )
            known.assign(side.mul(sure))
            If(known.greaterThan(0), () => {
              // Every wave shows another height of the thing, so all of it is drawn out, more the farther it is
              const long = part
                .div(start.z)
                .mul(zoom.y)
                .mul(DRAWN / 2)
                .toVar()
              const mirrored = READS.map(off =>
                found(met.xy.add(vec2(0, long.mul(off)))).mul(countsAt(off))
              )
                .reduce((sum, one) => sum.add(one))
                .div(READS.reduce<number>((sum, off) => sum + countsAt(off), 0))
              shown.assign(mirrored.mul(known))
            })
          })
        }
        if (steps) {
          if (meets) If(meets.greaterThan(0), follow)
          else follow()
        }
        If(known.lessThan(1), () => {
          shown.addAssign(this.sky(start.xy.div(start.z), at.add(sways)).mul(known.oneMinus()))
        })
        const weight = mix(SKY, CLEARER, known)
        const peak = max(shown.r, shown.g, shown.b)
        // Darker, and a little of the water in it. The sun keeps its light
        const tinted = mix(shown.mul(0.85), colour, 0.12)
        all.assign(mix(all, select(peak.greaterThan(1.5), shown, tinted), share.mul(weight).min(1)))
      })
      return all
    })()
}
