/**
 * The land in the world view. The original cuts it into triangles (0042df80). Here the shader
 * finds for each pixel its place on the map.
 */
import {
  attribute,
  clamp,
  float,
  floor,
  Fn,
  max,
  min,
  mix,
  select,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  BufferGeometry,
  type DataTexture,
  Mesh,
  type Node,
  NodeMaterial,
  Vector2,
} from 'three/webgpu'
import type { Screen } from '../parts.ts'
import { type Disc, EDGE, RADIUS } from './disc.ts'
import { MAP } from './ground.ts'
import { TEXELS } from './small.ts'

/** Steps to find a pixel's place on the map. With the good start three are enough. */
const STEPS = 3
/** Squares of distances in radii: where the round light ends, and where it is all dark. */
const [LIT, DARK] = [1.05, 1.6]

export class GlobeLand {
  readonly mesh: Mesh
  private readonly exact: boolean
  /** Half the size of the screen, and the middle of the globe from its middle. */
  private readonly half = uniform(new Vector2())
  private readonly centre = uniform(new Vector2())
  /** The cell in the middle, with fractions. */
  private readonly middle = uniform(new Vector2())
  /** As in `Disc`, and the edge in units of the screen. */
  private readonly flat = uniform(0)
  private readonly cell = uniform(0)
  private readonly edge = uniform(0)
  private readonly rim = uniform(0)
  /** Pixels of the display in a unit. */
  private readonly scale = uniform(1)

  constructor(picture: DataTexture, exact: boolean) {
    this.exact = exact
    const { half, centre, middle, rim, scale } = this
    const material = new NodeMaterial()
    material.depthTest = material.depthWrite = false
    material.transparent = true
    const corner = attribute<'vec3'>('position', 'vec3').xy
    /** From the middle, in units of the screen. Up is north. */
    const place = varying(corner.mul(half).sub(centre))
    material.vertexNode = vec4(corner, 0, 1)
    material.fragmentNode = Fn(() => {
      const far = place.length().toVar()
      const at = middle.add(place.div(max(far, 0.001)).mul(this.cellsAt(far))).toVar()
      const plain = { texel: at.mul(TEXELS), light: this.light(place) }
      const { texel, light } = exact ? this.inTriangle(at, place) : plain
      const colour = texture(picture, texel.div(MAP * TEXELS)).level(float(0)).rgb
      const white = max(light.sub(352), 0).toVar()
      const lit = colour.mul(min(light, 255).div(255)).add(white.mul(white).div(200 * 255))
      const inside = rim.sub(far).mul(scale)
      return vec4(lit, exact ? step(0, inside) : clamp(inside.add(0.5), 0, 1))
    })()

    // One triangle that covers the screen
    const geometry = new BufferGeometry()
    const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }

  look(disc: Disc, { width, height, scale }: Screen): void {
    // The original's card had pixel centres at whole numbers
    const shift = this.exact ? 0.5 : 0
    this.half.value.set(width / 2, height / 2)
    this.centre.value.set(disc.centre.x + shift - width / 2, height / 2 - disc.centre.y - shift)
    this.middle.value.set(disc.x / 512, disc.y / 512)
    this.scale.value = scale
    const { flat, cell, edge } = disc
    this.flat.value = flat
    this.cell.value = cell
    this.edge.value = edge
    const round = (2 * EDGE * RADIUS * edge) / (edge * edge + EDGE * EDGE)
    this.rim.value = (1 - flat) * round + flat * cell * edge
  }

  /** How many cells from the middle a pixel lies, that is so far from it on the screen. */
  private cellsAt(far: Node<'float'>): Node<'float'> {
    const { flat, cell, edge, rim } = this
    const part = min(far.div(rim), 1).toVar()
    // Right for a globe
    const cells = part.div(part.mul(part).oneMinus().sqrt().add(1)).mul(edge).toVar()
    const round = float(2 * EDGE * RADIUS).mul(flat.oneMinus())
    for (let i = 0; i < STEPS; i++) {
      const below = cells
        .mul(cells)
        .add(EDGE * EDGE)
        .toVar()
      const here = round.mul(cells).div(below).add(flat.mul(cell).mul(cells))
      const grows = round
        .mul(float(2 * EDGE * EDGE).sub(below))
        .div(below.mul(below))
        .add(flat.mul(cell))
      cells.assign(clamp(cells.add(far.sub(here).div(max(grows, 0.01))), 0, edge))
    }
    return cells
  }

  /** The original's flat triangles, with corners on whole pixels. For exact pictures. */
  private inTriangle(at: Node<'vec2'>, place: Node<'vec2'>) {
    const { flat, cell, middle } = this
    // It cuts its squares of 4 cells into smaller ones in one place, and at the edge
    const place4 = floor(at.div(4)).mul(4).add(vec2(-8, 12)).sub(floor(middle)).abs()
    const size = select(
      at.distance(middle).greaterThan(EDGE - 1.5),
      1,
      select(max(place4.x, place4.y).lessThan(7), 2, 4)
    ).toVar()
    const low = floor(at.div(size)).mul(size).toVar()
    const inside = at.sub(low).div(size).toVar()
    const crossed = low.x.add(low.y).div(size).mod(2).greaterThan(0.5)
    /** Its right angle, 0 or 1 on each axis. */
    const right = select(
      crossed,
      vec2(step(1, inside.x.add(inside.y))),
      select(inside.x.greaterThan(inside.y), vec2(1, 0), vec2(0, 1))
    ).toVar()
    const placed = (part: Node<'vec2'>) => {
      const cells = low.add(part.mul(size)).sub(middle).toVar()
      const round = cells.mul(2 * EDGE * RADIUS).div(cells.dot(cells).add(EDGE * EDGE))
      const straight = floor(cells.mul(cell).add(0.001))
      return floor(mix(floor(round.add(0.5)), straight, flat).add(0.001)).toVar()
    }
    const a = placed(right)
    const [b, c] = [
      placed(vec2(right.x.oneMinus(), right.y)),
      placed(vec2(right.x, right.y.oneMinus())),
    ]
    const [x, y, p] = [b.sub(a).toVar(), c.sub(a).toVar(), place.sub(a).toVar()]
    const whole = x.x.mul(y.y).sub(x.y.mul(y.x))
    const part = vec2(p.x.mul(y.y).sub(p.y.mul(y.x)), x.x.mul(p.y).sub(x.y.mul(p.x)))
      .div(whole)
      .toVar()
    const lights = [a, b, c].map(one => this.light(one))
    const light = lights[0]!
      .mul(part.x.add(part.y).oneMinus())
      .add(lights[1]!.mul(part.x))
      .add(lights[2]!.mul(part.y))
    const between = mix(part, part.oneMinus(), right).clamp(0, 1)
    const block = floor(at.div(4)).mul(4)
    // A texture has 4 x 4 cells. The last corner of a triangle gets one texel less
    const texel = low
      .sub(block)
      .mul(TEXELS)
      .add(between.mul(size.mul(TEXELS).sub(1)))
    return {
      texel: block
        .mul(TEXELS)
        .add(texel.mul(31.5 / 32))
        .add(0.5),
      light,
    }
  }

  /** Light at a place on the screen: 255 is the colour itself. */
  private light(at: Node<'vec2'>): Node<'float'> {
    const place = at.div(RADIUS).toVar()
    const far = place.dot(place).toVar()
    const sun = max(float(LIT).sub(far), 0)
      .sqrt()
      .mul(0.8)
      .add(place.x.add(place.y).mul(0.4))
      .toVar()
    const shine = sun.mul(sun)
    // Its bright edge and the darkest light behind it are for the round globe. While it opens they
    // meet land, and the original lights only corners there, 4 cells apart. So nothing sharp shows
    const beyond = this.exact ? step(LIT, far) : smoothstep(LIT, DARK, far)
    const edge = this.exact ? 1 : clamp(this.flat.mul(6).oneMinus(), 0, 1)
    const light = max(sun.mul(0.4), -0.2)
      .add(max(min(far, LIT).sub(0.9).mul(2), 0).mul(edge))
      .add(shine.mul(shine).mul(0.2))
      .add(0.4)
    return mix(mix(clamp(light.mul(64), 20, 63), 20, beyond), 32, this.flat).mul(8)
  }
}
