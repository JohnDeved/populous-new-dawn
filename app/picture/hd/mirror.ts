/**
 * What stands at the shore and on the water, seen in the water below it. It is looked up in the finished
 * picture of the world, so it needs no pass of its own: the last step follows the way of the light for the
 * pixels of water, in the bent space of the vertex shader. Where that meets nothing the sky lies in the water.
 * All of it is in blocks that keep their place on the water.
 */
import {
  Break,
  dot,
  float,
  floor,
  Fn,
  If,
  int,
  log2,
  Loop,
  max,
  mix,
  normalize,
  pow,
  select,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import { type Node, type RenderTarget, type Texture, Vector4 } from 'three/webgpu'
import type { HdLevel } from '../../parts.ts'
import { EYE, type View } from '../view.ts'

/** A pixel of the people is so wide, in camera units. */
const PIXEL = 5.1
/** Blocks are so many of them wide, and so much longer along the view, because that is seen at a flat angle. */
const [BLOCK, LONGER] = [1.6, 2.2]
/** The waves move blocks so far to the side, in blocks at the most. */
const ASIDE = 1.5
/** Steps to what is mirrored, and then between the last two of them. */
const STEPS: Record<HdLevel, number> = { high: 12, medium: 0, low: 0 }
const CLOSER = 5
/** Nothing is higher, the way is never longer, and the first steps are the shortest. */
const [HIGHEST, LONG, SHORTER] = [1300, 3600, 1.4]
/** Things are at least so thick, in camera units, and what is nearer than this is the water itself. */
const [THICK, SELF] = [160, 6]
/** After the last step it must be so near to what it has found. */
const SURE = 70
/** The water stands so high in the mean. */
const LEVEL = 32
/** So much of the sky is mirrored, beside things. */
const SKY = 0.7
/** What wet sand says, beside the -1 of the sky. It mirrors no more than this, and shows so much of its own colour. */
const WET = 1.04
const SAND = { most: 0.5, own: 0.35 }
/** Directions in which the blocks can lie. So they turn at once, and not with every little turn of the camera. */
const WAYS = 16
/** Milliseconds in which the blocks that lie another way come. */
const TURNS = 500

/** What the water writes in place of its shine: how much it mirrors, 0 to 1. Below -2 where it does. */
export const mirrors = (share: Node<'float'>): Node<'float'> =>
  select(share.greaterThan(0.01), share.add(2).negate(), 0)

/** `has`, or 2, 4, 8 times as much, so that it is at least `need`. */
const grown = (need: Node<'float'>, has: number) =>
  pow(2, log2(need.div(has)).ceil().max(0)).mul(has)

/** The same for wet sand, 0 to `SAND.most`, from -1.04 on. It mirrors from its own height, and calmer. */
export const mirrorsSand = (share: Node<'float'>): Node<'float'> =>
  select(share.greaterThan(0.01), share.min(SAND.most).add(WET).negate(), 0)

/**
 * Gives the colour of what is mirrored. `place` in the picture is the same for a whole block, `smooth` runs on
 * inside of it.
 */
export type Found = (place: Node<'vec2'>, smooth: Node<'vec2'>) => Node<'vec3'>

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
  /**
   * How the blocks lie on the map now, and before they turned: the way of their rows, and where the camera is
   * along and across that, in camera units.
   */
  private readonly now = uniform(new Vector4(1, 0, 0, 0))
  private readonly old = uniform(new Vector4(1, 0, 0, 0))
  /** So much of the old ones is still seen. */
  private readonly rest = uniform(0)
  /** The direction of the blocks, and when they turned last. */
  private angle = NaN
  private turned = 0
  private readonly time = uniform(0)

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
    const { zoom, camera, right } = this.view
    this.left.value = left
    this.pixel.value = 2 / (zoom.value.x * wide)
    const step = (2 * Math.PI) / WAYS
    const seen = Math.atan2(right.value.z, right.value.x)
    const off = Math.abs(Math.atan2(Math.sin(seen - this.angle), Math.cos(seen - this.angle)))
    // They wait a little before they turn, so that nothing goes to and fro. The new ones come softly
    if (!(off < 0.6 * step)) {
      this.old.value.copy(this.now.value)
      this.turned = Number.isNaN(this.angle) ? 0 : performance.now()
      this.angle = Math.round(seen / step) * step
      this.now.value.set(Math.cos(this.angle), Math.sin(this.angle), 0, 0)
    }
    this.rest.value = Math.max(1 - (performance.now() - this.turned) / TURNS, 0)
    const [mapX, mapY] = [camera.value.x / 2, camera.value.y / 2]
    for (const { value } of [this.now, this.old]) {
      value.z = mapX * value.x + mapY * value.y
      value.w = mapY * value.x - mapX * value.y
    }
    this.time.value = (turns % 65536) / 12
  }

  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  readonly over = (
    colour: Node<'vec3'>,
    second: Node<'vec2'>,
    at: Node<'vec2'>,
    found: Found = place => this.sharp(place)
  ): Node<'vec3'> =>
    Fn(() => {
      const all = this.seen(colour, second, at, this.now, found).toVar()
      If(this.rest.greaterThan(0).and(second.y.lessThan(-1.02)), () => {
        all.assign(mix(all, this.seen(colour, second, at, this.old, found), this.rest))
      })
      return all
    })()

  /** A place of the finished picture. */
  private sharp(place: Node<'vec2'>): Node<'vec3'> {
    return texture(this.world.textures[0]!, place).level(float(0)).rgb
  }

  /**
   * The colour of a pixel with what it mirrors. `lying`: how the blocks lie, see `now`. All in the space of the
   * bent world, with the eye at 0, 0, 0.
   */
  private seen(
    colour: Node<'vec3'>,
    second: Node<'vec2'>,
    at: Node<'vec2'>,
    lying: Node<'vec4'>,
    found: Found
  ): Node<'vec3'> {
    return Fn(() => {
      const { view, steps } = this
      const [along, camera] = [lying.xy, lying.zw]
      const { up, ahead, right, curvature, middle, zoom } = view
      const all = colour.toVar()
      If(second.y.lessThan(-1.02), () => {
        const isSand = second.y.greaterThan(-2).toVar()
        const said = second.y.negate()
        const share = select(isSand, said.sub(WET).min(SAND.most), said.sub(2)).clamp(0, 1).toVar()
        const slopeOf = at.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(middle).div(zoom)
        const far = second.x.mul(EYE).toVar()
        const pixel = vec3(slopeOf.mul(far), far.sub(EYE)).toVar()
        const drop = pixel.x.mul(pixel.x).add(pixel.z.mul(pixel.z)).mul(curvature)
        const flat = right
          .mul(pixel.x)
          .add(up.mul(pixel.y.add(drop)))
          .add(ahead.mul(pixel.z))
          .toVar()

        // The block. Far away it is 2, 4, 8 times as large, so that none is smaller than a pixel
        const size = this.pixel.mul(far).toVar()
        const down = pixel.y.abs().add(1).div(far)
        const sizes = vec2(
          grown(size, PIXEL * BLOCK),
          grown(size.div(down.max(0.05)).mul(0.8), PIXEL * BLOCK * LONGER)
        ).toVar()
        const lies = vec2(dot(flat.xz, along), flat.z.mul(along.x).sub(flat.x.mul(along.y)))
        const block = floor(lies.add(camera).div(sizes)).toVar()
        const middleOf = block.add(0.5).mul(sizes).toVar()
        const cells = middleOf.div(256)
        const wave = texture(this.waves, cells.div(9).add(vec2(this.time.mul(0.012), 0)))
          .level(float(0))
          .x.sub(0.5)
          .mul(select(isSand, 0.5, 1))
        const shifts = wave
          .mul(2 * ASIDE)
          .add(0.5)
          .floor()
        const moved = middleOf
          .add(vec2(shifts.mul(sizes.x), 0))
          .sub(camera)
          .toVar()
        const map = vec2(
          moved.x.mul(along.x).sub(moved.y.mul(along.y)),
          moved.x.mul(along.y).add(moved.y.mul(along.x))
        )
        const level = select(isSand, flat.y, LEVEL).toVar()
        const ground = vec3(map.x, level, map.y).toVar()
        const from = vec3(dot(ground, right), dot(ground, up), dot(ground, ahead)).toVar()
        from.y.subAssign(from.x.mul(from.x).add(from.z.mul(from.z)).mul(curvature))

        // On along the look, now under the water. The place as high over it is what is seen there: so things
        // stand upright below themselves, though the land is a bowl upside down
        const start = from.add(vec3(0, 0, EYE)).toVar()
        const look = normalize(start).toVar()
        const over = Fn(([way]: [Node<'float'>]) => {
          const { x, y, z } = from.add(look.mul(way)).toVar()
          const raised = y.add(x.mul(x).add(z.mul(z)).mul(curvature)).toVar()
          const deep = level
            .sub(up.y.mul(raised).add(ahead.y.mul(z)))
            .mul(2)
            .toVar()
          const back = z.add(deep.mul(ahead.y)).toVar()
          const high = raised.add(deep.mul(up.y)).sub(x.mul(x).add(back.mul(back)).mul(curvature))
          return vec3(x, high, back.add(EYE))
        })
        const placeOf = (point: Node<'vec3'>) =>
          point.xy.div(point.z).mul(zoom).add(middle).mul(vec2(0.5, -0.5)).add(0.5)
        const ends = start.xy.div(start.z)
        const shown = this.sky(ends).toVar()
        const weight = float(SKY).toVar()
        if (steps) {
          const falls = up.y
            .mul(look.y.add(from.x.mul(look.x).add(from.z.mul(look.z)).mul(curvature).mul(2)))
            .add(ahead.y.mul(look.z))
          const most = float(HIGHEST).div(falls.negate().max(0.05)).min(LONG).toVar()
          const before = float(0).toVar()
          const part = float(0).toVar()
          const met = float(0).toVar()
          const behind = (one: Node<'float'>) => {
            const point = over(one).toVar()
            const thing = this.second(placeOf(point)).toVar()
            // Water and sky are no things, and neither are the pixels at their edges
            const isThing = thing.y.greaterThan(-0.1).and(thing.x.greaterThan(0.01))
            return select(isThing, point.z.sub(thing.x.mul(EYE)), 0)
          }
          Loop({ start: int(0), end: int(steps), type: 'int' }, ({ i }) => {
            part.assign(float(i).add(1).div(steps).pow(SHORTER).mul(most))
            const deep = behind(part).toVar()
            If(deep.greaterThan(SELF).and(deep.lessThan(part.sub(before).add(THICK))), () => {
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
            // At the edge of a thing in front it finds the way behind that, which is no thing either
            const last = behind(part).toVar()
            const isMet = last.greaterThan(0).and(last.lessThan(SURE))
            const place = placeOf(over(part)).toVar()
            const inside = at.sub(placeOf(start)).mul(vec2(1, -1))
            const mirrored = found(place, place.add(inside))
            // Softly to the sky where the picture ends
            const side = smoothstep(0, 0.02, place.x.sub(this.left)).mul(
              smoothstep(0, 0.02, place.x.oneMinus())
            )
            const known = select(isMet, side, 0).toVar()
            shown.assign(mix(shown, mirrored, known))
            weight.assign(mix(weight, 1, known))
          })
        }
        const peak = max(shown.r, shown.g, shown.b)
        // Darker, and a little of the water in it. The sun keeps its light
        const tinted = mix(shown.mul(0.85), colour, select(isSand, SAND.own, 0.12))
        all.assign(
          mix(
            all,
            select(peak.greaterThan(1.5).and(isSand.not()), shown, tinted),
            share.mul(weight)
          )
        )
      })
      return all
    })()
  }
}
