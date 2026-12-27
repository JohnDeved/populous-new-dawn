/**
 * The shadow of the sun: one map of the land that is seen. It looks along the light, and only knows the
 * flat map (`worldPoint`), not how the world bends. Its texels stay where they are on the land while
 * the camera moves and turns, so no edge trembles.
 *
 * Beside this sharp map lies a small soft one. It holds how high the things are that the sun meets, and
 * the squares of these heights, both blurred. From the two a single read tells how much of the sun
 * reaches a place, with wide soft edges. (That is a variance shadow map, with heights in place of
 * depths: a height is the same all over flat land, whatever the direction of the light.)
 */
import {
  dot,
  float,
  Fn,
  If,
  mix,
  nodeObject,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  type Material,
  Mesh,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  type QuadMesh,
  RedFormat,
  RenderTarget,
  RGFormat,
  Scene,
  TextureNode,
  UnsignedShortType,
  Vector2,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { compile, covering } from './light.ts'
import { type Air, PLAIN } from './moods.ts'
import type { Region } from './region.ts'

/** No land and no building is higher, in camera units. */
const HIGHEST = 1400
/** Most land is about so high. */
const USUAL = 250
/** Where the sun of a mission stands, around and above the ground, in radians. The map lies along its light. */
const [AROUND, SLANT] = PLAIN.sun.map(angle => (angle * Math.PI) / 180) as [number, number]
/** Places are looked up so far above the ground, in texels of the map and in units. */
const [OFF, LIFT] = [1.6, 5]
/** Models look so far out of their own surface, in units. */
const OUT = 9
/** Reads of the sharp map for one place, in texels from it. The card mixes four texels for each. */
const SHARP = [
  [0, -1.2],
  [1.05, 0.6],
  [-1.05, 0.6],
] as const
/** Heights in the soft map are parts of this, or their squares would not fit. */
const UNIT = 1000
/** The blur of the soft map in one direction: places in steps, and how much each counts. */
const BLUR = [
  [-2.6, 0.18],
  [-0.85, 0.32],
  [0.85, 0.32],
  [2.6, 0.18],
] as const
/** A step of it in camera units, and in texels of the soft map at the least and at the most. */
const [STEP, SHORT, LONG] = [6, 0.6, 1.3]
/** Edges are soft over so many units of height, also where all around has one height. */
const EVEN = 10
/** So much of a soft shadow is no shadow: light that comes through where several things cast. */
const LEAK = 0.12
/**
 * In the sharp map the land lies so many units farther from the sun than it is. So a slope has no sharp
 * shadow of itself, only the soft one.
 */
const BEHIND = 600
/** Up to this height above the ground a thing has a sharp shadow, and a soft one from the second on. */
const [NEAR, FAR] = [40, 260]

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
  /** The soft map, blurred in one direction and then in both. */
  private readonly blurred: { target: RenderTarget; quad: QuadMesh }[]
  /** A step of the blur in the soft map, 0 to 1 across it. */
  private readonly step = uniform(new Vector2())
  /** Reads of the sharp map near what casts. */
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

  constructor(renderer: WebGPURenderer, air: Air, { shadow: side, soft, sharp, rests }: Shadows) {
    this.rests = rests
    this.renderer = renderer
    this.air = air
    this.reads = sharp === 1 ? [[0, 0]] : SHARP.slice(0, sharp)
    this.webgl = 'gl' in renderer.backend
    this.depth = new DepthTexture(side, side, UnsignedShortType)
    this.depth.compareFunction = LessEqualCompare
    this.depth.magFilter = this.depth.minFilter = LinearFilter
    const smooth = {
      magFilter: LinearFilter,
      minFilter: LinearFilter,
      type: HalfFloatType,
    } as const
    // Its colour is the height, for the soft map
    this.target = new RenderTarget(side, side, {
      ...smooth,
      format: RedFormat,
      depthTexture: this.depth,
    })
    const sides = [vec2(this.step.x, 0), vec2(0, this.step.y)]
    let from = this.target
    this.blurred = sides.map((way, i) => {
      const target = new RenderTarget(soft, soft, {
        ...smooth,
        format: RGFormat,
        depthBuffer: false,
      })
      const quad = covering(blur(from, way, i === 0))
      from = target
      return { target, quad }
    })
    this.scene.matrixWorldAutoUpdate = false
  }

  dispose(): void {
    for (const { mesh } of this.casters) (mesh.material as Material).dispose()
    for (const { target, quad } of this.blurred) {
      target.dispose()
      ;(quad.material as Material).dispose()
    }
    this.target.dispose()
    this.depth.dispose()
  }

  /** The geometry of this mesh casts, placed by this material: `clip` the place, `height` the colour. */
  cast(from: Mesh, material: NodeMaterial): void {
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

  /**
   * The camera is somewhere else, or the sun. `x` and `y` are the camera's place, in camera units. A place in
   * the map is where the ray of light through a point meets the ground at height 0. So a texel is always the
   * same piece of land, and while the sun moves only the shadows move, not the grid below them.
   */
  look({ middleX, middleZ, reach }: Region, x: number, y: number, right: Vector3): void {
    const { value: sun } = this.air.toSun
    const flat = Math.hypot(sun.x, sun.z)
    this.card.value.set(sun.z / flat, 0, -sun.x / flat)
    if (this.card.value.dot(right) < 0) this.card.value.negate()
    const [across, up] = [this.across.value, this.up.value]
    lie(sun, across, up)
    // Whole texels of the soft map, which are several of the sharp one
    const side = this.blurred[0]!.target.width
    const wide = reach
    // Room for heights where the usual light needs it. The size may not change with the sun
    const room = HIGHEST / 2 / Math.tan(SLANT)
    const high = reach + room
    this.texel.value = (2 * wide) / this.target.width
    this.step.value.set(stepOf(wide, side), stepOf(high * Math.sin(SLANT), side))
    this.middle.value.set(
      snapped(
        middleX * across.x + middleZ * across.z + USUAL * across.y,
        x * across.x + y * across.z,
        (2 * wide) / side
      ),
      snapped(
        middleX * up.x + middleZ * up.z + Math.min(Math.max((HIGHEST / 2) * up.y, -room), room),
        x * up.x + y * up.z,
        (2 * high) / side
      ),
      middleX * sun.x + middleZ * sun.z
    )
    this.size.value.set(1 / wide, 1 / high, 1 / (reach * flat + HIGHEST))
  }

  /** What a caster writes. For its vertices. */
  height(point: Node<'vec3'>): Node<'vec4'> {
    return vec4(point.y.div(UNIT), 0, 0, 1)
  }

  /** Place in the map of a flat place: -1 to 1, and depth from 0 to 1. */
  private place(point: Node<'vec3'>): Node<'vec3'> {
    const seen = vec3(dot(point, this.across), dot(point, this.up), dot(point, this.air.toSun))
    const at = seen.sub(this.middle).mul(this.size)
    return vec3(at.xy, at.z.mul(-0.5).add(0.5))
  }

  /** For the vertices of what casts, see `BEHIND`. */
  clip(point: Node<'vec3'>, isLand = false): Node<'vec4'> {
    const at = this.place(point).toVar()
    // What stands far toward the sun still casts
    const depth = at.z.add(this.size.z.mul(isLand ? BEHIND / 2 : 0)).clamp(0.0001, 0.9999)
    return vec4(at.xy, this.webgl ? depth.mul(2).sub(1) : depth, 1)
  }

  /** Where a place lies in both maps, 0 to 1, and its depth in the sharp one. */
  private found(point: Node<'vec3'>): Node<'vec3'> {
    const at = this.place(point).toVar()
    return vec3(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5), at.z.min(1))
  }

  /** From the soft map: how much of the sun reaches a place, and how high above it that is which casts. */
  private softly(place: Node<'vec2'>, height: Node<'float'>): Node<'vec2'> {
    const seen = texture(this.blurred[1]!.target.texture, place).level(float(0)).xy.toVar()
    const over = seen.x.sub(height.div(UNIT)).max(0).toVar()
    const uneven = seen.y
      .sub(seen.x.mul(seen.x))
      .max((EVEN / UNIT) ** 2)
      .toVar()
    const part = uneven.div(uneven.add(over.mul(over))).toVar()
    const light = part
      .sub(LEAK)
      .div(1 - LEAK)
      .max(0)
    return vec2(light, over.mul(UNIT).div(part.oneMinus().max(0.02)))
  }

  /**
   * How much of the sun reaches a place on the ground, 0 to 1, sharp near what casts the shadow and soft
   * farther away. `normal` is the side it shows.
   */
  light = Fn(([point, normal]: [Node<'vec3'>, Node<'vec3'>]) => {
    const { texel, air } = this
    const lifted = point
      .add(normal.mul(texel.mul(OFF)))
      .add(air.toSun.mul(LIFT))
      .toVar()
    const at = this.found(lifted).toVar()
    const soft = this.softly(at.xy, lifted.y).toVar()
    const light = soft.x.toVar()
    if (this.reads.length) {
      const near = smoothstep(NEAR, FAR, soft.y).oneMinus().toVar()
      If(light.lessThan(0.99).and(near.greaterThan(0)), () => {
        const sum = this.reads
          .map(([x, y]) => this.read(at.xy.add(vec2(x, y).div(this.target.width)), at.z))
          .reduce((one, two) => one.add(two))
        light.assign(mix(light, sum.div(this.reads.length), near))
      })
    }
    return this.inside(at.xy, light)
  })

  /**
   * The same on a model, only soft: a thin line would cut its small pictures to pieces. Then how high
   * above it that is which casts.
   */
  readonly softLight = Fn(([point, normal]: [Node<'vec3'>, Node<'vec3'>]) => {
    const lifted = point.add(normal.mul(OUT)).toVar()
    const at = this.found(lifted).toVar()
    const soft = this.softly(at.xy, lifted.y.add(OUT)).toVar()
    return vec2(this.inside(at.xy, soft.x), soft.y)
  })

  /** Beside the map all is in the sun. */
  private inside(place: Node<'vec2'>, light: Node<'float'>): Node<'float'> {
    const edge = place.sub(0.5).abs()
    return mix(light, 1, edge.x.max(edge.y).smoothstep(0.47, 0.5))
  }

  /** The same for a place that is a whole person. */
  reaches(point: Node<'vec3'>): Node<'float'> {
    return this.softly(this.found(point).xy, point.y).x
  }

  /** The same for the air over the land. Beside the map all is in the sun. */
  opens(point: Node<'vec3'>): Node<'float'> {
    const at = this.place(point).toVar()
    const edge = at.xy.abs().toVar()
    const lit = this.read(vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5)), at.z.min(1))
    return edge.x.max(edge.y).greaterThan(1).select(1, lit)
  }

  /** 1 in the sun, 0 in the shadow. */
  private read(place: Node<'vec2'>, depth: Node<'float'>): Node<'float'> {
    const read = new Compared(this.depth, place).compare(depth)
    return nodeObject(read) as unknown as Node<'float'>
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    for (const { from, mesh } of this.casters) {
      mesh.geometry = from.geometry
      mesh.visible = true
    }
    await compile(this.renderer, this.scene, camera, this.target)
    for (const { target, quad } of this.blurred) await compile(this.renderer, quad, camera, target)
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
    const moved = this.hasMoved()
    if (this.rests && (this.rested = !this.rested) && !moved) return
    for (const { from, mesh } of casters) {
      mesh.geometry = from.geometry
      mesh.visible = from.visible
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    for (const { target: to, quad } of this.blurred) {
      renderer.setRenderTarget(to)
      renderer.render(quad, camera)
    }
  }
}

/** Two ways on the land for the sides of the map, and in their y how far a height moves a place along them. */
export function lie(sun: Vector3, across: Vector3, up: Vector3): void {
  const [sine, cosine] = [Math.sin(AROUND), Math.cos(AROUND)]
  across.set(cosine, (sine * sun.z - cosine * sun.x) / sun.y, -sine)
  up.set(-sine, (sine * sun.x + cosine * sun.z) / sun.y, -cosine)
}

/** What a level has: sides of both maps, reads of the sharp one, whether they rest every second picture. */
export interface Shadows {
  shadow: number
  soft: number
  sharp: number
  rests: boolean
}

/** A step of the blur in a map of this size that shows so much to each side of its middle. */
const stepOf = (reach: number, side: number) =>
  Math.min(Math.max((STEP * side) / (2 * reach), SHORT), LONG) / side

/** One direction of the soft map. The `first` takes heights, and makes their squares. */
function blur(from: RenderTarget, way: Node<'vec2'>, first: boolean): Node<'vec4'> {
  return Fn(() => {
    const at = vec2(screenUV).toVar()
    const sum = vec2(0).toVar()
    for (const [step, share] of BLUR) {
      const seen = texture(from.texture, at.add(way.mul(step))).level(float(0))
      const value = first ? vec2(seen.x, seen.x.mul(seen.x)) : seen.xy
      sum.addAssign(value.mul(share))
    }
    return vec4(sum, 0, 1)
  })()
}

/** The nearest whole texel of the land, counted from the origin of the map. */
export const snapped = (middle: number, camera: number, texel: number) =>
  Math.round((middle + camera) / texel) * texel - camera
