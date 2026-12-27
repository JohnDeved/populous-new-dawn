/**
 * More depth for the models than their few faces have: normals that are rounded where faces meet,
 * darkness where parts of a model come close to each other, and the relief of what is painted on them. In the
 * pixel style there is one normal for each square of the picture, so light and colour have the same edges.
 */
import {
  cos,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  fwidth,
  int,
  ivec2,
  max,
  select,
  sin,
  texture,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { DataArrayTexture, DataTexture, type Node, RepeatWrapping } from 'three/webgpu'
import type { Banks, Models } from '../banks.ts'
import { crisp, Slope, withCopies } from '../crisp.ts'
import { finer } from '../relief.ts'
import { ROW } from './corners.ts'
import { SIDE } from './reliefs.ts'
import { closeUp, passes, sunk } from './sunk.ts'

/** The relief of what has none. */
const FLAT = vec4(128 / 255, 128 / 255, 1, 0)

/**
 * The deepest joint, in squares of the finer tiles, in so many steps. The first begins where a square is a
 * little darker than those around it, so walls and signs stay flat.
 */
const [DEEPEST, LEVELS, EARLY] = [7, 3, 0.35]
/** A square is at most so many pixels of the screen wide, or it is seen from its edge. */
const FAR = 64

/** On a flat face nothing stands in the way of a light. */
const free = (): Node<'float'> => float(1)

/** A pixel of the surface of a model. Ask for it before anything branches. */
export interface Skin {
  /** The place on the tile that is seen, in squares: joints lie deeper. */
  square: Node<'vec2'> | undefined
  /** How much of the sun comes there past the squares beside it, and how much of all light. */
  sun: Node<'float'>
  /** The same for a light in this direction. Reads up to 5 times. */
  passes(to: Node<'vec3'>): Node<'float'>
  shade: Node<'float'>
  /** What a value is in the middle of the square that is drawn here. Also before anything branches. */
  once(value: Node<'vec4'>): Node<'vec4'>
  /** Bends a normal by the relief that is painted here. */
  bent(normal: Node<'vec3'>, relief: Node<'vec4'>): Node<'vec3'>
  /** Reads the relief: how steep it is, how open, and whether it is leaves. */
  relief(): Node<'vec4'>
}

export class Depth {
  private readonly corners = new DataTexture(new Uint8Array(ROW * 4).fill(128), ROW, 1)
  private readonly reliefs = withCopies(
    new DataArrayTexture(new Uint8Array(256 * SIDE * SIDE * 4).fill(128), SIDE, SIDE, 256)
  )
  private models: Models | undefined
  /** The tiles as they are drawn, see `Banks.tiles`. */
  private tiles: Pick<Banks['tiles'], 'scale' | 'pixels'> = { scale: 1, pixels: false }
  /** How much the relief bends the normal. */
  readonly steep = uniform(1)
  private readonly hasRelief: boolean
  private readonly isDeep: boolean

  /** From the eye to a place, see `View.toward`. */
  private readonly toward: (point: Node<'vec3'>) => Node<'vec3'>
  private readonly toSun: Node<'vec3'>

  /**
   * Without `relief` tiles are flat, which saves a read for each pixel of a model. With `isDeep` their
   * squares also lie at different depths.
   */
  constructor(relief: boolean, isDeep: boolean, toward: Depth['toward'], toSun: Node<'vec3'>) {
    this.hasRelief = relief
    this.isDeep = relief && isDeep
    this.toward = toward
    this.toSun = toSun
    this.reliefs.wrapS = this.reliefs.wrapT = RepeatWrapping
  }

  dispose(): void {
    this.corners.dispose()
    this.reliefs.dispose()
  }

  /** The models and tiles of a mission. They are new after each time that the banks have read them. */
  async take({ models, tiles, texels: plain }: Banks): Promise<void> {
    const { scale, pixels } = tiles
    const isSame = scale === this.tiles.scale && pixels === this.tiles.pixels
    if (models === this.models && isSame) return
    this.models = models
    this.tiles = { scale, pixels }
    const side = SIDE * (pixels ? scale : 1)
    const texels = pixels ? (tiles.texture.image.data as Uint8Array) : plain
    const { corners, reliefs } = await finer({ models, texels, side })
    const height = corners!.length / 4 / ROW
    if (this.corners.image.height !== height) this.corners.dispose()
    this.corners.image = { data: corners!, width: ROW, height }
    if (this.reliefs.image.width !== side) this.reliefs.dispose()
    Object.assign(this.reliefs.image, { data: reliefs!, width: side, height: side })
    this.corners.needsUpdate = this.reliefs.needsUpdate = true
  }

  /** Of a corner of a triangle: its normal as the model was made, and how much of the sky it sees. */
  corner(triangle: Node<'int'>, corner: Node<'int'>): Node<'vec4'> {
    const at = triangle.mul(3).add(corner)
    const found = textureLoad(this.corners, ivec2(at.mod(ROW), at.div(ROW)), int(0))
    return found
      .mul(255)
      .sub(vec4(128, 128, 128, 0))
      .div(vec4(127, 127, 127, 255))
  }

  /** The same of a face in the sorted list, turned as its model is. `number`: see `faceOf`. */
  face(number: Node<'float'>, corner: Node<'int'>): Node<'vec4'> {
    const both = number.negate().sub(1).toVar()
    const triangle = floor(both).toVar()
    const angle = both.sub(triangle).mul(2 * Math.PI)
    const { x, y, z, w } = this.corner(int(triangle), corner).toVar()
    const [s, c] = [sin(angle).toVar(), cos(angle).toVar()]
    return vec4(x.mul(c).add(z.mul(s)), y, z.mul(c).sub(x.mul(s)), w)
  }

  /** `point`: the flat place. `uv`: the place on the tile with this number. `isFace`: 0 if this is no model. */
  skin(
    point: Node<'vec3'>,
    uv: Node<'vec2'>,
    tile: Node<'float'>,
    isFace: Node<'float'> = float(1)
  ): Skin {
    const [across, down] = [vec3(dFdx(point)).toVar(), vec3(dFdy(point)).toVar()]
    // As `Banks.tile`
    const inside = uv
      .mul((SIDE - 1) / SIDE)
      .add(0.5 / SIDE)
      .toVar()
    const slope = new Slope(inside)
    const { scale, pixels } = this.tiles
    const side = SIDE * scale
    // Also as `Banks.tile`: the same squares
    const place = inside.mul(side).sub((scale - 1) / 2)
    const whole = (pixels ? crisp(place) : place).toVar()
    let lampAt: Skin['passes'] = free
    let [square, sun, shade]: [Node<'vec2'>, Node<'float'>, Node<'float'>] = [
      whole,
      float(1),
      float(1),
    ]
    if (pixels && this.isDeep) {
      const look = this.toward(point).normalize().toVar()
      const flat = cross(across, down).toVar()
      const out = flat.div(flat.length().max(1e-9)).toVar()
      out.mulAssign(select(dot(out, look).greaterThan(0), -1, 1))
      // Which way the tile runs on the surface: 1 along them is one square
      const [one, two] = [cross(down, out).toVar(), cross(out, across).toVar()]
      const right = one.mul(slope.across.x).add(two.mul(slope.down.x)).toVar()
      const under = one.mul(slope.across.y).add(two.mul(slope.down.y)).toVar()
      const size = right.length().mul(under.length()).max(1e-20).inverseSqrt()
      const unit = size.mul(dot(one, across).sign()).toVar()
      const surface = { right: right.mul(unit), down: under.mul(unit), out }
      const width = fwidth(place).toVar()
      const much = closeUp(float(1).div(width.x.max(width.y).max(0.001)))
        .mul(isFace)
        .toVar()
      const layer = int(tile.add(0.5))
      // At its edges a tile meets others, and is flat
      const depthOf = (at: Node<'vec2'>) => {
        const edge = at.x.min(at.y).min(
          at.x
            .max(at.y)
            .oneMinus()
            .add(side - 2)
        )
        const { z } = textureLoad(this.reliefs, ivec2(at.clamp(0, side - 1)), int(0)).depth(layer)
        return select(
          edge.lessThan(1),
          0,
          z
            .oneMinus()
            .mul(LEVELS)
            .add(EARLY)
            .floor()
            .mul(DEEPEST / LEVELS)
        )
      }
      const found = sunk(depthOf, place, much, surface, look, this.toSun).toVar()
      square = crisp(found.xy, width).toVar()
      lampAt = to =>
        passes(
          at => depthOf(at).mul(much),
          found.xy,
          depthOf(floor(found.xy)).mul(much),
          surface,
          to
        )
      sun = found.z
      shade = found.w
    }
    return {
      square: pixels ? square : undefined,
      sun,
      passes: lampAt,
      shade,
      once: value => {
        if (!pixels) return value
        // So many pixels of the screen to the right and down it is to the middle of the square
        const [right, under] = [slope.across.mul(side).toVar(), slope.down.mul(side).toVar()]
        const way = whole.sub(place).toVar()
        const area = right.x.mul(under.y).sub(right.y.mul(under.x)).toVar()
        const by = vec2(
          way.x.mul(under.y).sub(way.y.mul(under.x)),
          right.x.mul(way.y).sub(right.y.mul(way.x))
        )
          .div(select(area.abs().lessThan(1e-6), 1e-6, area))
          .clamp(-FAR, FAR)
          .toVar()
        const [toRight, toUnder] = [vec4(dFdx(value)), vec4(dFdy(value))]
        return value.add(toRight.mul(by.x)).add(toUnder.mul(by.y))
      },
      relief: () => {
        if (!this.hasRelief) return FLAT
        const at = pixels ? square.div(side) : inside
        const read = texture(this.reliefs, at).depth(int(tile.add(0.5)))
        return read.grad(slope.across, slope.down)
      },
      bent: (normal, relief) => {
        if (!this.hasRelief) return normal
        const steep = vec2(relief.xy)
          .sub(128 / 255)
          .mul((2 * 255) / 254)
          .mul(this.steep)
          .toVar()
        // Which way the tile runs on the surface
        const [one, two] = [cross(down, normal).toVar(), cross(normal, across).toVar()]
        const right = one.mul(slope.across.x).add(two.mul(slope.down.x)).toVar()
        const under = one.mul(slope.across.y).add(two.mul(slope.down.y)).toVar()
        const size = max(dot(right, right), dot(under, under), 1e-20)
          .inverseSqrt()
          .mul(dot(one, across).sign())
        return normal.sub(right.mul(steep.x).add(under.mul(steep.y)).mul(size)).normalize()
      },
    }
  }
}
