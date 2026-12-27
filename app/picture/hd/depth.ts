/**
 * More depth for the models than their few faces have: normals that are rounded where faces meet,
 * darkness where parts of a model come close to each other, and the relief of what is painted on them.
 */
import {
  cos,
  cross,
  dFdx,
  dFdy,
  dot,
  floor,
  int,
  ivec2,
  max,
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
import { Slope, withCopies } from '../crisp.ts'
import { finer } from '../relief.ts'
import { ROW } from './corners.ts'
import { SIDE } from './reliefs.ts'

/** The relief of what has none. */
const FLAT = vec4(128 / 255, 128 / 255, 1, 0)

/** A pixel of the surface of a model. Ask for it before anything branches. */
export interface Skin {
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
  /** How much the relief bends the normal. */
  readonly steep = uniform(1)
  private readonly hasRelief: boolean

  /** Without `relief` tiles are flat, which saves a read for each pixel of a model. */
  constructor(relief: boolean) {
    this.hasRelief = relief
    this.reliefs.wrapS = this.reliefs.wrapT = RepeatWrapping
  }

  dispose(): void {
    this.corners.dispose()
    this.reliefs.dispose()
  }

  /** The models and tiles of a mission. They are new after each time that the banks have read them. */
  async take({ models, texels }: Banks): Promise<void> {
    if (models === this.models) return
    this.models = models
    const { corners, reliefs } = await finer({ models, texels })
    const height = corners!.length / 4 / ROW
    if (this.corners.image.height !== height) this.corners.dispose()
    this.corners.image = { data: corners!, width: ROW, height }
    this.reliefs.image.data = reliefs!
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
    const angle = both
      .sub(triangle)
      .mul(128)
      .floor()
      .mul((2 * Math.PI) / 128)
    const { x, y, z, w } = this.corner(int(triangle), corner).toVar()
    const [s, c] = [sin(angle).toVar(), cos(angle).toVar()]
    return vec4(x.mul(c).add(z.mul(s)), y, z.mul(c).sub(x.mul(s)), w)
  }

  /** 1 if this is a face of leaves in the wind, else 0. */
  isLeaf(number: Node<'float'>): Node<'float'> {
    return number.negate().fract().mul(256).add(0.5).floor().mod(2)
  }

  /** `point`: the flat place. `by`: the tile is moved by so many texels. `uv`: the place on the tile with this number. */
  skin(point: Node<'vec3'>, uv: Node<'vec2'>, tile: Node<'float'>, by?: Node<'vec2'>): Skin {
    const [across, down] = [vec3(dFdx(point)).toVar(), vec3(dFdy(point)).toVar()]
    // As `Banks.tile`
    const inside = uv
      .mul((SIDE - 1) / SIDE)
      .add(0.5 / SIDE)
      .toVar()
    const slope = new Slope(inside)
    return {
      relief: () => {
        if (!this.hasRelief) return FLAT
        const read = texture(this.reliefs, by ? inside.add(by.div(SIDE)) : inside).depth(
          int(tile.add(0.5))
        )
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
