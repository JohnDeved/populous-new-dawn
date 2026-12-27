/**
 * Where people have just been: a picture of the whole map from above, that each turn of the game fades and
 * into which each of them draws his way. Only for the eye, the rules know nothing of it. In a pause it stands
 * still. Red is for grass and is gone in some seconds, the opacity is for snow and lasts longer.
 */
import {
  attribute,
  dot,
  float,
  Fn,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  AddEquation,
  type BlendingEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  MaxEquation,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  type QuadMesh,
  RenderTarget,
  RepeatWrapping,
  ReverseSubtractEquation,
  StreamDrawUsage,
  Vector2,
} from 'three/webgpu'
import { MAP } from '../ground.ts'
import { PERSON } from '../objects.ts'
import type { Stage } from '../stage.ts'
import { compile, covering } from './light.ts'

/** Texels along each side of a cell. */
const TEXELS = 8
/** Grass stands again after so many turns, and snow lies again after so many. A second has twelve. */
const [RISES, FILLS] = [38, 1200]
/** People of a turn, and numbers of each: where he comes from, where he is, how wide, and how deep in snow. */
const [ROOM, STRIDE] = [2048, 6]
/** Half the way that a person clears, in cells, and how deep one treads into the snow. */
const [WIDE, DEEP] = [0.55, 0.3]
/** Who is so much above the ground does not touch it. */
const ABOVE = 40

export class Trails {
  private readonly stage: Stage
  private readonly target = new RenderTarget(MAP * TEXELS, MAP * TEXELS, {
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
  })
  private readonly data = new Float32Array(ROOM * STRIDE)
  private readonly buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly ways: Mesh
  private readonly fade: QuadMesh
  /** What this turn takes away, for grass and for snow. */
  private readonly faded = uniform(new Vector2())
  /** The part of the present turn that is still to come. */
  private readonly left = uniform(0)
  /** The turn that was drawn last, or none. */
  private turn = -1
  private count = 0

  constructor(stage: Stage) {
    this.stage = stage
    const { geometry, buffer, faded } = this
    buffer.setUsage(StreamDrawUsage)
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
    geometry.setAttribute('way', new InterleavedBufferAttribute(buffer, 4, 0))
    geometry.setAttribute('foot', new InterleavedBufferAttribute(buffer, 2, 4))

    this.fade = covering(vec4(faded.x, 0, 0, faded.y))
    mixes(this.fade.material as NodeMaterial, ReverseSubtractEquation, ReverseSubtractEquation)

    const way = attribute<'vec4'>('way', 'vec4')
    const foot = attribute<'vec2'>('foot', 'vec2')
    const corner = attribute<'vec3'>('position', 'vec3')
    const middle = way.xy.add(way.zw).div(2)
    const half = way.zw.sub(way.xy).abs().div(2).add(foot.x)
    const place = middle.add(corner.xy.mul(half))
    const material = new NodeMaterial()
    material.vertexNode = vec4(place.div(MAP).mul(2).sub(1).mul(vec2(1, -1)), 0, 1)
    const [at, from, to, own] = [varying(place), varying(way.xy), varying(way.zw), varying(foot)]
    material.fragmentNode = Fn(() => {
      const along = to.sub(from).toVar()
      const part = dot(at.sub(from), along).div(dot(along, along).max(0.0001)).clamp(0, 1)
      const near = smoothstep(0.25, 1, at.sub(from).sub(along.mul(part)).length().div(own.x))
        .oneMinus()
        .toVar()
      return vec4(near, 0, 0, near.mul(own.y))
    })()
    mixes(material, MaxEquation, AddEquation)
    this.ways = new Mesh(geometry, material)
    this.ways.frustumCulled = false
  }

  dispose(): void {
    this.target.dispose()
    this.geometry.dispose()
    ;(this.ways.material as NodeMaterial).dispose()
    ;(this.fade.material as NodeMaterial).dispose()
  }

  /** Another mission begins, or a save: nobody has been anywhere. */
  mission(): void {
    this.turn = -1
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.stage.renderer, this.fade, camera, this.target)
    await compile(this.stage.renderer, this.ways, camera, this.target)
  }

  /** Once for each picture, before the world is drawn. */
  draw(camera: OrthographicCamera): void {
    const { stage, target, left, faded } = this
    const { renderer, things, ground } = stage
    left.value = 1 - ground.part.value
    const { shownTurn } = things
    if (shownTurn === this.turn) return
    // A new beginning: all that was there fades at once
    const isFirst = this.turn < 0 || shownTurn < this.turn
    const turns = shownTurn - this.turn
    const steps = Math.floor((shownTurn * 255) / FILLS) - Math.floor((this.turn * 255) / FILLS)
    if (isFirst) faded.value.set(1, 1)
    else faded.value.set(Math.min(turns / RISES, 1), Math.min(steps / 255, 1))
    this.turn = shownTurn
    this.list()
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.render(this.fade, camera)
    if (this.count) renderer.render(this.ways, camera)
    renderer.autoClear = true
  }

  /** The ways of all people on the ground in this turn. */
  private list(): void {
    const { stage, buffer, geometry } = this
    const { things, ground } = stage
    const { kind, id, x, y, height, dx, dy } = things
    this.count = 0
    for (let i = 0; i < things.count; i++) {
      if (kind[i] !== PERSON) continue
      const one = id[i]!
      if (height[one]! - ground.heightAt(x[one]!, y[one]!) > ABOVE) continue
      this.add(x[one]!, y[one]!, dx[one]!, dy[one]!)
    }
    geometry.instanceCount = this.count
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, this.count * STRIDE)
    buffer.needsUpdate = true
  }

  private add(x: number, y: number, dx: number, dy: number): void {
    const cell = 65536 / MAP
    const [column, row] = [(x & 0xffff) / cell, (y & 0xffff) / cell]
    // Once more at the other side of the map, if one stands at its edge
    for (const across of [0, column < 1 ? MAP : column > MAP - 1 ? -MAP : 0]) {
      for (const down of [0, row < 1 ? MAP : row > MAP - 1 ? -MAP : 0]) {
        if (this.count === ROOM) return
        const to = STRIDE * this.count++
        const { data } = this
        data[to] = column + across - dx / cell
        data[to + 1] = row + down - dy / cell
        data[to + 2] = column + across
        data[to + 3] = row + down
        data[to + 4] = WIDE
        data[to + 5] = DEEP * Math.min(Math.hypot(dx, dy) / cell / WIDE, 1)
        if (!down && row >= 1 && row <= MAP - 1) break
      }
      if (!across && column >= 1 && column <= MAP - 1) break
    }
  }

  /** Steps of just now, for the ground: less than an old path. `place` in cells. */
  stamped(place: Node<'vec2'>): Node<'float'> {
    return texture(this.target.texture, place.div(MAP)).level(float(0)).a.mul(0.6)
  }

  /** So much the grass at a place is pressed down, 0 to 1. `place` in cells. */
  pressed(place: Node<'vec2'>): Node<'float'> {
    const now = texture(this.target.texture, place.div(MAP)).level(float(0)).r
    return now.greaterThan(0.004).select(now.add(this.left.div(RISES)).min(1), 0)
  }
}

/** What is drawn joins what is there in this way: its colour, and its opacity. */
function mixes(material: NodeMaterial, colour: BlendingEquation, opacity: BlendingEquation): void {
  Object.assign(material, {
    side: DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: colour,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendEquationAlpha: opacity,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
  })
}
