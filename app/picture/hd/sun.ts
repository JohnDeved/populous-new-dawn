/**
 * The shadow of the sun: one map of the land that is seen. It looks along the light, and only knows the
 * flat map (`worldPoint`), not how the world bends. Its texels stay where they are on the land while
 * the camera moves and turns, so no edge trembles.
 */
import { dot, Fn, nodeObject, uniform, vec2, vec3, vec4 } from 'three/tsl'
import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  type Material,
  Mesh,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  RedFormat,
  RenderTarget,
  Scene,
  TextureNode,
  UnsignedShortType,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { compile } from './light.ts'
import type { Air } from './moods.ts'
import type { Region } from './region.ts'

/** No land and no building is higher, in camera units. */
const HIGHEST = 1400
/** Places are looked up so far above the ground, in texels of the map and in units. */
const [OFF, LIFT] = [1.6, 5]
/** Reads for one place, in texels from it. The card mixes four texels for each. */
const SOFT = [
  [-0.9, -1.3],
  [1.3, -0.9],
  [0.9, 1.3],
  [-1.3, 0.9],
] as const

/**
 * A read that also works for vertices and behind a branch, which the one of Three.js does not: there the
 * card must be told that it is the only size of the picture.
 */
class Compared extends TextureNode {
  generateSnippet(builder: unknown, name: string, place: string, ...rest: string[]): string {
    const depth = rest[3]!
    return 'gl' in (builder as { renderer: WebGPURenderer }).renderer.backend
      ? `textureLod( ${name}, vec3( ${place}, ${depth} ), 0. )`
      : `textureSampleCompareLevel( ${name}, ${name}_sampler, ${place}, ${depth} )`
  }
}

export class SunShadow {
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly target: RenderTarget
  private readonly depth: DepthTexture
  private readonly reads: readonly (readonly [number, number])[]
  /** All that casts, each with the mesh whose geometry it borrows. */
  private readonly casters: { from: Mesh; mesh: Mesh }[] = []
  private readonly scene = new Scene()
  private readonly across = uniform(new Vector3())
  private readonly up = uniform(new Vector3())
  /** Middle of the map along both, and along the light. */
  private readonly middle = uniform(new Vector3())
  /** From camera units to -1 .. 1, in the same three ways. */
  private readonly size = uniform(new Vector3())
  /** Upright cards of people face the sun. This is their right side, as the camera sees it. */
  readonly card = uniform(new Vector3())
  /** Units of a texel across. */
  private readonly texel = uniform(1)
  private readonly webgl: boolean
  /** Draws only every second picture while the camera stands still. */
  private readonly rests: boolean
  private rested = false
  /** The camera and all sizes when it was drawn last. */
  private readonly drawn = new Float64Array(6)

  constructor(
    renderer: WebGPURenderer,
    air: Air,
    { shadow: side, soft, rests }: { shadow: number; soft: boolean; rests: boolean }
  ) {
    this.rests = rests
    this.renderer = renderer
    this.air = air
    this.reads = soft ? SOFT : [[0, 0]]
    this.webgl = 'gl' in renderer.backend
    this.depth = new DepthTexture(side, side, UnsignedShortType)
    this.depth.compareFunction = LessEqualCompare
    this.depth.magFilter = this.depth.minFilter = LinearFilter
    // Three.js wants a colour as well. It is the smallest there is, and nobody writes it
    this.target = new RenderTarget(side, side, { format: RedFormat, depthTexture: this.depth })
    this.scene.matrixWorldAutoUpdate = false
  }

  dispose(): void {
    for (const { mesh } of this.casters) (mesh.material as Material).dispose()
    this.target.dispose()
    this.depth.dispose()
  }

  /** The geometry of this mesh casts, placed by this material. `clip` gives the place. */
  cast(from: Mesh, material: NodeMaterial): void {
    material.colorWrite = false
    const known = this.casters.find(one => one.from === from)
    if (known) {
      ;(known.mesh.material as Material).dispose()
      known.mesh.material = material
      return
    }
    const mesh = new Mesh(from.geometry, material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    this.casters.push({ from, mesh })
  }

  /** The camera is somewhere else. `x` and `y` are its place, in camera units. */
  look({ middleX, middleZ, reach }: Region, x: number, y: number, right: Vector3): void {
    const { toSun } = this.air
    const { value: sun } = toSun
    const flat = Math.hypot(sun.x, sun.z)
    const across = this.across.value.set(sun.z / flat, 0, -sun.x / flat)
    const up = this.up.value.crossVectors(sun, across)
    this.card.value.copy(across).multiplyScalar(across.dot(right) < 0 ? -1 : 1)
    const side = this.target.width
    const wide = reach
    const high = reach * sun.y + (HIGHEST / 2) * flat
    this.texel.value = (2 * wide) / side
    this.middle.value.set(
      snapped(
        middleX * across.x + middleZ * across.z,
        x * across.x + y * across.z,
        (2 * wide) / side
      ),
      snapped(
        middleX * up.x + middleZ * up.z + (HIGHEST / 2) * up.y,
        x * up.x + y * up.z,
        (2 * high) / side
      ),
      middleX * sun.x + middleZ * sun.z
    )
    this.size.value.set(1 / wide, 1 / high, 1 / (reach * flat + HIGHEST))
  }

  /** Place in the map of a flat place: -1 to 1, and depth from 0 to 1. */
  private place(point: Node<'vec3'>): Node<'vec3'> {
    const seen = vec3(dot(point, this.across), dot(point, this.up), dot(point, this.air.toSun))
    const at = seen.sub(this.middle).mul(this.size)
    return vec3(at.xy, at.z.mul(-0.5).add(0.5))
  }

  /** For the vertices of what casts. */
  clip(point: Node<'vec3'>): Node<'vec4'> {
    const at = this.place(point).toVar()
    // What stands far toward the sun still casts
    const depth = at.z.clamp(0.0001, 1)
    return vec4(at.xy, this.webgl ? depth.mul(2).sub(1) : depth, 1)
  }

  /** How much of the sun reaches a place, 0 to 1. `normal` is the side it shows. */
  light = Fn(([point, normal]: [Node<'vec3'>, Node<'vec3'>]) => {
    const { texel, air } = this
    const lifted = point.add(normal.mul(texel.mul(OFF))).add(air.toSun.mul(LIFT))
    const at = this.place(lifted).toVar()
    const place = vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5)).toVar()
    const sum = this.reads
      .map(([x, y]) => {
        const beside = place.add(vec2(x, y).div(this.target.width))
        return this.read(beside, at.z.min(1))
      })
      .reduce((one, two) => one.add(two))
    // Beside the map all is in the sun
    const edge = at.xy.abs()
    const inside = edge.x.max(edge.y).smoothstep(0.94, 1).oneMinus()
    return sum.div(this.reads.length).oneMinus().mul(inside).oneMinus()
  })

  /** The same with one read, for a place that is a whole person. */
  reaches(point: Node<'vec3'>): Node<'float'> {
    const at = this.place(point).toVar()
    return this.read(vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5)), at.z.min(1))
  }

  /** 1 in the sun, 0 in the shadow. */
  private read(place: Node<'vec2'>, depth: Node<'float'>): Node<'float'> {
    const read = new Compared(this.depth, place).compare(depth)
    return nodeObject(read) as unknown as Node<'float'>
  }

  prepare(camera: OrthographicCamera): Promise<void> {
    for (const { from, mesh } of this.casters) {
      mesh.geometry = from.geometry
      mesh.visible = true
    }
    return compile(this.renderer, this.scene, camera, this.target)
  }

  private hasMoved(): boolean {
    const { drawn, middle, size, card } = this
    let moved = false
    for (let i = 0; i < 6; i++) {
      const now =
        i < 3 ? middle.value.getComponent(i) : i < 5 ? size.value.getComponent(i - 3) : card.value.x
      moved ||= drawn[i] !== now
      drawn[i] = now
    }
    return moved
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, casters, target, scene } = this
    if (this.rests && (this.rested = !this.rested) && !this.hasMoved()) return
    for (const { from, mesh } of casters) {
      mesh.geometry = from.geometry
      mesh.visible = from.visible
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
  }
}

/** The nearest whole texel of the land, counted from the origin of the map. */
export const snapped = (middle: number, camera: number, texel: number) =>
  Math.round((middle + camera) / texel) * texel - camera
