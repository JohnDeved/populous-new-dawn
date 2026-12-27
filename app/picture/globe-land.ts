/**
 * The land in the world view. The original cuts it into triangles, and so do exact pictures. Else
 * the shader finds for each pixel its place on the map.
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
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  BufferGeometry,
  type DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  type Node,
  NodeMaterial,
  Vector2,
} from 'three/webgpu'
import type { Screen } from '../parts.ts'
import { type Disc, EDGE, RADIUS } from './disc.ts'
import { CORNER, GlobeMesh } from './globe-mesh.ts'
import { MAP } from './ground.ts'
import { TEXELS } from './small.ts'

/** Steps to find a pixel's place on the map. With the good start three are enough. */
const STEPS = 3
/** Squares of distances in radii: where the round light ends, and where it is all dark. */
const [LIT, DARK] = [1.05, 1.6]

export class GlobeLand {
  readonly mesh: Mesh
  private readonly material: NodeMaterial
  private readonly exact: boolean
  private triangles?: GlobeMesh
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
    const material = (this.material = new NodeMaterial())
    material.depthTest = material.depthWrite = false
    // Or Three.js draws it before everything half transparent
    material.transparent = true
    const geometry = new BufferGeometry()
    if (exact) this.inTriangles(material, geometry, picture)
    else this.overAll(material, geometry, cell => smooth(picture, cell.mul(TEXELS)))
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }

  /** The ground's colours come from here now. `cell` is a place on the map in cells. */
  restyle(colour: Ground): void {
    this.material.fragmentNode = this.shown(colour)
    this.material.needsUpdate = true
  }

  /** One triangle that covers the screen. */
  private overAll(material: NodeMaterial, geometry: BufferGeometry, colour: Ground): void {
    const corner = attribute<'vec3'>('position', 'vec3').xy
    material.vertexNode = vec4(corner, 0, 1)
    material.fragmentNode = this.shown(colour)
    const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
  }

  private shown(colour: Ground): Node<'vec4'> {
    const { half, centre, middle, rim, scale } = this
    /** From the middle, in units of the screen. Up is north. */
    const place = varying(attribute<'vec3'>('position', 'vec3').xy.mul(half).sub(centre))
    return Fn(() => {
      const far = place.length().toVar()
      const cell = middle.add(place.div(max(far, 0.001)).mul(this.cellsAt(far))).toVar()
      const light = this.light(place).toVar()
      const inside = rim.sub(far).mul(scale).add(0.5)
      return vec4(lit(colour(cell), light, whiteOf(light)), clamp(inside, 0, 1))
    })()
  }

  /** The original's triangles. They run light and white straight across, in whole numbers. */
  private inTriangles(
    material: NodeMaterial,
    geometry: BufferGeometry,
    picture: DataTexture
  ): void {
    const { half, centre } = this
    const triangles = (this.triangles = new GlobeMesh())
    const corner = attribute<'vec4'>('corner', 'vec4')
    const look = varying(
      Fn(() => {
        const light = floor(this.light(corner.xy).add(0.001)).toVar()
        return vec4(corner.zw, light, floor(whiteOf(light).add(0.001)))
      })()
    )
    material.side = DoubleSide
    material.vertexNode = vec4(corner.xy.add(centre).div(half), 0, 1)
    material.fragmentNode = vec4(lit(smooth(picture, look.xy), look.z, look.w), 1)
    const corners = new BufferAttribute(triangles.corners, CORNER).setUsage(DynamicDrawUsage)
    geometry.setAttribute('corner', corners)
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
    const { triangles, mesh } = this
    if (!triangles) return
    triangles.look(disc)
    const { geometry } = mesh
    geometry.setDrawRange(0, 3 * triangles.count)
    geometry.attributes.corner!.needsUpdate = true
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

/** Colour of the ground at a place on the map, in cells. */
type Ground = (cell: Node<'vec2'>) => Node<'vec3'>

export const smooth = (picture: DataTexture, texel: Node<'vec2'>): Node<'vec3'> =>
  texture(picture, texel.div(MAP * TEXELS)).level(float(0)).rgb

/** The land's colour in this light: 255 is the colour itself. */
function lit(colour: Node<'vec3'>, light: Node<'float'>, white: Node<'float'>): Node<'vec3'> {
  return colour.mul(min(light, 255).div(255)).add(white.div(255))
}

/** What bright light adds, 0 to 255. */
function whiteOf(light: Node<'float'>): Node<'float'> {
  const over = max(light.sub(352), 0).toVar()
  return min(over.mul(over).div(200), 255)
}
