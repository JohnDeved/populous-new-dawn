import {
  atan,
  attribute,
  cos,
  cross,
  dot,
  float,
  floor,
  Fn,
  If,
  int,
  ivec2,
  max,
  mod,
  select,
  sin,
  textureLoad,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  BufferAttribute,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LessDepth,
  Mesh,
  NodeMaterial,
  OrthographicCamera,
  Scene,
  type DataTexture,
  type Node,
} from 'three/webgpu'
import type { Part } from '../parts.ts'
import {
  BRIGHT,
  DIRECTION,
  FROM_BELOW as LIT_FROM_BELOW,
  NORMAL,
  PLAIN,
  ROW,
  SOFT,
  TILES,
  TRIBE_TILE,
} from './banks.ts'
import { BIT, type Ground, has } from './ground.ts'
import {
  BELOW,
  CELL,
  DARKER,
  FIELDS,
  FOLLOW,
  HEADING_FIRST,
  PIECE,
  PUSH,
  Records,
  ROUND,
  STRIDE,
  Triangles,
} from './records.ts'
import { litTile, Sorted, SortedDrawing } from './sorted.ts'
import { PASS, type Stage } from './stage.ts'
import { Found, STEP } from './view.ts'

/**
 * Height of the ground at a place of the map, or `other` where models do not follow it. In exact
 * pictures it is cut like in the original (0044e940).
 */
const followedNode = (
  ground: Ground,
  place: Node<'vec2'>,
  other: Node<'float'>,
  exact: boolean
) => {
  const whole = (value: Node<'float'>) => (exact ? floor(value.add(0.002)) : value)
  const cell = floor(place.div(512)).toVar()
  const part = place.div(512).sub(cell)
  const u = whole(part.x.mul(256)).div(256).toVar()
  const v = whole(part.y.mul(256)).div(256).toVar()
  const here = ground.cell(cell).toVar()
  const height = other.toVar()
  If(has(here.x, BIT.followed).greaterThan(0.5), () => {
    const corner = (x: number, y: number) => ground.cell(cell.add(vec2(x, y))).y.toVar()
    const [right, below, across] = [corner(1, 0), corner(0, 1), corner(1, 1)]
    /** From one height some way toward another. */
    const way = (from: Node<'float'>, to: Node<'float'>, far: Node<'float'>) =>
      whole(to.sub(from).mul(far))
    const plain = select(
      v.greaterThan(u),
      here.y.add(way(here.y, below, v)).add(way(below, across, u)),
      here.y.add(way(here.y, right, u)).add(way(right, across, v))
    )
    const crossed = select(
      u.add(v).lessThan(1),
      here.y.add(way(here.y, right, u)).add(way(here.y, below, v)),
      across.add(way(across, below, float(1).sub(u))).add(way(across, right, float(1).sub(v)))
    )
    height.assign(select(has(here.x, BIT.crossed).greaterThan(0.5), crossed, plain))
  })
  return height
}

const field = (name: (typeof FIELDS)[number]) => attribute<'vec4'>(name, 'vec4')
const fetch = (table: DataTexture, i: Node<'int'>) =>
  textureLoad(table, ivec2(i.mod(ROW), i.div(ROW)), int(0))
const isSet = (bits: Node<'float'>, bit: number) => has(bits, bit).greaterThan(0.5)
/** Which of the 32 directions of the table of light. */
const directionOf = (angle: Node<'float'>) => int(mod(floor(angle.div(DIRECTION).add(0.5)), 32))
/** Bit number `stage` of a byte. */
const inStage = (stages: Node<'float'>, stage: Node<'float'>) =>
  mod(floor(stages.div(float(2).pow(stage)).add(0.001)), 2).greaterThan(0.5)
/** Turned around the axis that `p.z` is the end of. */
const turned = (p: Node<'vec3'>, angle: Node<'float'>) => {
  const s = sin(angle.mul(ROUND)).toVar()
  const c = cos(angle.mul(ROUND)).toVar()
  return vec3(p.x.mul(c).add(p.y.mul(s)), p.y.mul(c).sub(p.x.mul(s)), p.z)
}

/** Draws the closed faces. The others are in the sorted list. */
function createMaterial({ banks, view, ground, exact }: Stage): NodeMaterial {
  const { triangles, points, tiles, shownTiles, lights: lightTable } = banks
  // Rounds down in exact pictures. The sum of floats may lie a hair too low
  const whole = (value: Node<'vec3'>) => (exact ? floor(value.add(0.002)) : value)
  /** Place on the tile with the weight of `View`, and the weight. */
  const uv = varying(vec3(0))
  /** Tile and light. */
  const paint = varying(vec2(0))

  const body = field('body')
  const shape = field('shape')
  const look = field('look')
  const blast = field('blast')
  const headingFirst = isSet(look.x, HEADING_FIRST)

  /** A point of the model, turned as it stands: right, up and away on the map, in camera units. */
  const pointOf = (number: Node<'float'>, angle: Node<'float'>) => {
    const one = fetch(points, int(shape.z.add(number))).xyz
    const two = fetch(points, int(shape.w.add(number))).xyz
    const step = two.sub(one).mul(body.w).toVar()
    // The original cuts the way from one shape to the other to whole numbers (0040cc60)
    if (exact) step.assign(step.sign().mul(floor(step.abs().add(0.002))))
    const p = whole(one.add(step).mul(body.z)).toVar()
    const heading = () => void p.assign(turned(p.xzy, angle).xzy)
    If(headingFirst, heading)
    If(body.x.notEqual(0).or(body.y.notEqual(0)), () => {
      p.assign(turned(p.zyx, body.x).zyx)
      p.assign(turned(p.yxz, body.y).yxz)
    })
    If(headingFirst.not(), heading)
    return whole(p).toVar()
  }

  /** Light of a triangle: its own for each quarter turn, or from its present direction. */
  const lightOf = (
    bits: Node<'float'>,
    quarters: Node<'vec4'>,
    angle: Node<'float'>,
    first: Node<'vec3'>,
    cornerOf: (number: Node<'float'>) => Node<'vec3'>
  ) => {
    const under = isSet(look.x, BELOW).and(isSet(bits, LIT_FROM_BELOW))
    const quarter = floor(mod(angle, 2048).div(512))
    const own = select(
      quarter.lessThan(1.5),
      select(quarter.lessThan(0.5), quarters.x, quarters.y),
      select(quarter.lessThan(2.5), quarters.z, quarters.w)
    )
    const light = select(under, floor(own.div(64)), mod(own, 64)).toVar()
    If(isSet(bits, NORMAL), () => {
      const normal = cross(cornerOf(quarters.z).sub(first), cornerOf(quarters.w).sub(first)).toVar()
      const around = directionOf(atan(normal.z, normal.x))
      const up = directionOf(atan(normal.y, normal.xz.length()))
      const both = textureLoad(lightTable, ivec2(around, up), int(0))
      light.assign(select(under, both.y, both.x))
    })
    return light
  }

  const material = new NodeMaterial()
  material.vertexNode = Fn(() => {
    const vertex = int(vertexIndex)
    const triangle = vertex.div(3)
    const corner = vertex.sub(triangle.mul(3))
    const pick = <T extends 'vec2' | 'vec3'>(one: Node<T>, two: Node<T>, three: Node<T>) =>
      select(corner.equal(0), one, select(corner.equal(1), two, three)) as Node<T>
    /** Nowhere, until the triangle turns out to be seen. */
    const out = vec4(0, 0, 2, 1).toVar()

    If(triangle.lessThan(int(shape.y)), () => {
      const row = int(shape.x).add(triangle).mul(4).toVar()
      const numbers = fetch(triangles, row).toVar()
      const sources = fetch(triangles, row.add(1)).toVar()
      const more = fetch(triangles, row.add(2)).toVar()
      const quarters = fetch(triangles, row.add(3)).toVar()
      const bits = numbers.w
      const stages = floor(more.w.div(256)).toVar()
      const staged = look.z.greaterThanEqual(0)
      const cut = inStage(stages, look.z.add(4))
      const built = staged.not().or(inStage(stages, look.z).and(cut.not()))

      If(built.and(isSet(bits, SOFT).not()), () => {
        const now = field('place')
          .add(field('step').mul(ground.part.sub(1)))
          .toVar()
        if (exact) now.assign(floor(now.add(0.002)))
        const near = view.worldPoint(exact ? now.xy.sub(view.odd) : now.xy, float(0)).toVar()
        if (exact) near.assign(floor(near))
        /** A corner relative to the camera. */
        const cornerOf = (number: Node<'float'>) => {
          const p = pointOf(number, now.w)
          const height = now.z.toVar()
          If(isSet(look.x, FOLLOW), () => {
            height.assign(followedNode(ground, now.xy.add(p.xz.mul(2)), height, exact))
            if (exact) height.assign(floor(height))
          })
          return pushed(p.add(vec3(near.x, height, near.z)))
        }
        /** A blast pushes the point away. */
        const pushed = (point: Node<'vec3'>) => {
          const p = point.toVar()
          If(blast.z.greaterThan(0), () => {
            const centre = view.worldPoint(exact ? blast.xy.sub(view.odd) : blast.xy, float(0)).xz
            const way = p.xz.sub(exact ? floor(centre) : centre).toVar()
            const above = p.y
              .sub(field('place').z)
              .clamp(0, PUSH.height)
              .mul(PUSH.most / PUSH.height)
            const weaker = max(float(1).sub(dot(way, way).div(PUSH.reach ** 2)), 0)
            const far = (exact ? floor(above) : above).mul(weaker).mul(blast.z)
            const all = vec3(way.x, 0, way.y).div(max(way.length(), 0.001))
            p.addAssign(whole(all.mul(exact ? floor(far.add(0.0001)) : far)))
          })
          return p
        }
        const corners = [cornerOf(numbers.x), cornerOf(numbers.y), cornerOf(numbers.z)] as const
        const bent = (p: Node<'vec3'>) => view.bend(p).toVar()
        const seen = [bent(corners[0]), bent(corners[1]), bent(corners[2])] as const
        const placeOf = (p: Node<'vec3'>) => view.clip(p, float(0)).xy

        If(front(placeOf(seen[0]), placeOf(seen[1]), placeOf(seen[2])).or(staged), () => {
          const light = lightOf(bits, quarters, now.w, corners[0], cornerOf)
          const darker = float(DARKER).sub(seen[0].z)
          const far = max(light.add(darker.div(256).ceil()), 1)
          light.assign(select(darker.lessThan(0), far, light))
          light.assign(select(look.w.lessThan(0), light, look.w))
          light.assign(select(isSet(bits, BRIGHT), max(light, 32), light))

          const tribe = select(isSet(bits, TRIBE_TILE), look.y, float(0))
          const tile = mod(mod(bits, 256).add(tribe), 256)
          const shown = textureLoad(shownTiles, ivec2(int(tile), int(0)), int(0)).x
          paint.assign(vec2(select(isSet(bits, PLAIN), float(TILES), shown), light))

          const mine = pick(...seen).toVar()
          const weight = view.weight(mine).toVar()
          uv.assign(vec3(pick(sources.xy, sources.zw, more.xy).mul(weight), weight))
          const depths = vec3(seen[0].z, seen[1].z, seen[2].z)
          const step = mod(more.w, 256).add(STEP.model)
          out.assign(
            view.clip(mine, view.paint(depths, more.z.mul(-16), floor(look.x.div(CELL)), step))
          )
        })
      })
    })
    return out
  })()

  material.fragmentNode = Fn(() => vec4(litTile(tiles, paint.x, uv.xy.div(uv.z), paint.y).rgb, 1))()
  material.side = DoubleSide
  // At the same place in a bucket the first is on top
  material.depthFunc = LessDepth
  material.toneMapped = false
  material.fog = false
  return material
}

/** A triangle runs clockwise on the screen: we see its front. y goes up here. */
const front = (a: Node<'vec2'>, b: Node<'vec2'>, c: Node<'vec2'>) => {
  const [one, two] = [b.sub(a).toVar(), c.sub(a).toVar()]
  return one.x.mul(two.y).lessThan(one.y.mul(two.x))
}

/** They stand below the middle of their canvas. */
const STANDS_AT = 2 / 3
/** They are seen a little from above. */
const FLAT_PITCH = 0x74a

/** Models on the interface have no perspective (00472da0). */
class Flat {
  readonly found = new Found()
  private size = 1
  private x = 0
  private y = 0

  /** `size` is the size of a unit of the model in pixels of the canvas. */
  look({ width, height }: HTMLCanvasElement, size: number): void {
    this.x = width / 2
    this.y = height * STANDS_AT
    this.size = size
  }

  locate(x: number, y: number, height: number): boolean {
    const { size } = this
    this.found.set(this.x + (x / 2) * size, this.y - height * size, y / 2, size)
    return true
  }
}

/**
 * Models for the interface, such as in the encyclopaedia. Three.js can draw on another canvas
 * only with WebGPU. So they are drawn on the world's canvas and copied, before the world covers
 * them.
 */
export class PanelModels {
  private readonly stage: Stage
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera()
  private readonly background = new Color()
  private readonly records: Records
  private readonly view = new Flat()
  private readonly faces: Triangles
  private readonly list: Sorted
  private readonly drawing: SortedDrawing
  private readonly waiting: (() => void)[] = []

  constructor(stage: Stage) {
    const { game, banks, things, exact } = stage
    this.stage = stage
    this.records = new Records(game, banks, things)
    this.faces = new Triangles(stage, this.view)
    this.list = new Sorted(banks)
    this.drawing = new SortedDrawing(this.list, banks, exact)
    this.scene.add(this.drawing.mesh)
  }

  mission(): void {
    this.drawing.mission()
  }

  /**
   * Draw a model with the next picture. It stands in the middle, two thirds down. `scale` is
   * the size of a unit of the model in pixels of the canvas.
   */
  add(target: HTMLCanvasElement, model: number, angle: number, tribe: number, scale: number): void {
    this.waiting.push(() => this.draw(target, model, angle, tribe, scale))
  }

  flush(): void {
    for (const draw of this.waiting.splice(0)) draw()
  }

  private draw(
    target: HTMLCanvasElement,
    model: number,
    angle: number,
    tribe: number,
    scale: number
  ): void {
    const { records, list, view, faces } = this
    const { renderer } = this.stage
    const { width, height } = target
    records.count = 0
    records.from = records.to = model
    records.put(model, 0, 0, 0, angle, 0, 0, 0, 0, FLAT_PITCH, 0, 1, HEADING_FIRST, tribe, -1, -1)
    view.look(target, scale)
    list.clear()
    for (let at = 0; at < records.count * STRIDE; at += STRIDE) {
      faces.of(records.data, at, 1)
      faces.addTo(list, true)
    }
    this.drawing.show(width, height)
    // The canvas of the interface shows through around the model
    renderer.getClearColor(this.background)
    renderer.setClearColor(0, 0)
    renderer.setViewport(0, 0, width, height)
    renderer.render(this.scene, this.camera)
    renderer.setClearColor(this.background, 1)
    const { domElement } = renderer
    renderer.setViewport(0, 0, domElement.width, domElement.height)
    const context = target.getContext('2d')!
    context.clearRect(0, 0, width, height)
    context.drawImage(domElement, 0, 0, width, height, 0, 0, width, height)
  }
}

/** Buildings, trees and other models. */
export function models(stage: Stage): Part {
  const { banks, game, scene, sorted, things } = stage
  const records = new Records(game, banks, things)
  const faces = new Triangles(stage)
  const mesh = new Mesh()
  mesh.frustumCulled = false
  mesh.renderOrder = PASS.models
  scene.add(mesh)
  let instances: InstancedInterleavedBuffer | undefined
  let version = -1

  /** The card's buffer grows with the list. */
  const allocate = (data: Float32Array) => {
    const geometry = new InstancedBufferGeometry()
    const nothing = new Float32Array(PIECE * 3 * 3)
    geometry.setAttribute('position', new BufferAttribute(nothing, 3))
    const made = (instances = new InstancedInterleavedBuffer(data, STRIDE))
    made.setUsage(DynamicDrawUsage)
    FIELDS.forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(made, 4, 4 * i))
    )
    mesh.geometry.dispose()
    mesh.geometry = geometry
    return made
  }
  const upload = ({ data, count }: Records) => {
    const buffer = instances?.array === data ? instances : allocate(data)
    ;(mesh.geometry as InstancedBufferGeometry).instanceCount = count
    mesh.visible = count > 0
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, count * STRIDE)
    buffer.needsUpdate = true
  }

  return {
    mission() {
      ;(mesh.material as NodeMaterial).dispose()
      mesh.material = createMaterial(stage)
    },
    draw({ turnPart, screen }) {
      if (things.version !== version) {
        version = things.version
        records.update()
        upload(records)
      }
      for (let at = 0; at < records.count * STRIDE; at += STRIDE) {
        faces.of(records.data, at, turnPart)
        if (faces.inPicture(screen)) faces.addTo(sorted)
      }
    },
  }
}
