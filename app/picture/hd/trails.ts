/**
 * Where people have just been: a picture of the whole map from above that fades with the turns of the game,
 * and into which each of them draws his way since the last picture. Only for the eye, the rules know nothing
 * of it. In a pause it stands still. Red is how fresh a step is, green how near it was, for grass. The opacity
 * is how deep the snow is trodden, and lasts longer.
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
  Vector3,
} from 'three/webgpu'
import { MAP } from '../ground.ts'
import { PERSON } from '../objects.ts'
import type { Stage } from '../stage.ts'
import { treads } from './forces.ts'
import { compile, covering } from './light.ts'

/** Texels along each side of a cell. */
const TEXELS = 8
/**
 * Grass stands again after so many turns, has forgotten who was near after so many, and snow lies again after
 * so many. A second has twelve.
 */
const [RISES, FORGETS, FILLS] = [20, 60, 1200]
/** People in a picture, and numbers of each: where he comes from, where he is, how wide, and how deep in snow. */
const [ROOM, STRIDE] = [2048, 6]
/** Half the way that a person clears, in cells, and how deep one treads into the snow. */
const [WIDE, DEEP] = [0.3, 0.5]
/** The same for boulders and vehicles. */
const LARGE = 0.55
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
  /** What this picture takes away of each. */
  private readonly faded = uniform(new Vector3())
  /** The time that was drawn last, in turns, or none. */
  private time = -1
  private count = 0

  constructor(stage: Stage) {
    this.stage = stage
    const { geometry, buffer, faded } = this
    buffer.setUsage(StreamDrawUsage)
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
    geometry.setAttribute('way', new InterleavedBufferAttribute(buffer, 4, 0))
    geometry.setAttribute('foot', new InterleavedBufferAttribute(buffer, 2, 4))

    this.fade = covering(vec4(faded.x, faded.y, 0, faded.z))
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
      const near = smoothstep(0.1, 1, at.sub(from).sub(along.mul(part)).length().div(own.x))
        .oneMinus()
        .toVar()
      return vec4(near.mul(12).min(1), near, 0, smoothstep(0.45, 0.9, near).mul(own.y))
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
    this.time = -1
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.stage.renderer, this.fade, camera, this.target)
    await compile(this.stage.renderer, this.ways, camera, this.target)
  }

  /** Once for each picture, before the world is drawn. */
  draw(camera: OrthographicCamera): void {
    const { stage, target, faded, time } = this
    const { renderer, things, ground } = stage
    const part = ground.part.value
    const now = things.shownTurn - 1 + part
    if (now === time) return
    // A new beginning: all that was there fades at once
    const isFirst = time < 0 || now < time
    // In whole steps of a byte, however many pictures a turn has
    const less = (turns: number) =>
      isFirst ? 1 : (Math.floor((now * 255) / turns) - Math.floor((time * 255) / turns)) / 255
    faded.value.set(less(RISES), less(FORGETS), less(FILLS))
    this.time = now
    this.list(part, Math.min(isFirst ? 0 : now - time, part))
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.render(this.fade, camera)
    if (this.count) renderer.render(this.ways, camera)
    renderer.autoClear = true
  }

  /** The ways of all people on the ground, in the last `past` turns until this part of the turn. */
  private list(part: number, past: number): void {
    const { stage, buffer, geometry } = this
    const { things, ground, game } = stage
    const { bytes } = game.rules
    const { address, at, kind, id, x, y, height, dx, dy } = things
    this.count = 0
    for (let i = 0; i < things.count; i++) {
      const one = id[i]!
      const group = bytes[address[i]! + at.class]!
      if (!treads(group, Math.abs(dx[one]!) + Math.abs(dy[one]!) > 8)) continue
      const isPerson = kind[i] === PERSON
      if (height[one]! - ground.heightAt(x[one]!, y[one]!) > ABOVE) continue
      const [wayX, wayY] = [dx[one]!, dy[one]!]
      const back = part - 1
      // Who is fast parts more of it
      const wide = isPerson ? WIDE + Math.min(Math.hypot(wayX, wayY) / 1024, 0.1) : LARGE
      this.add(x[one]! + wayX * back, y[one]! + wayY * back, wayX * past, wayY * past, wide)
    }
    geometry.instanceCount = this.count
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, this.count * STRIDE)
    buffer.needsUpdate = true
  }

  private add(x: number, y: number, dx: number, dy: number, wide: number): void {
    const cell = 65536 / MAP
    const [column, row] = [onMap(x) / cell, onMap(y) / cell]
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
        data[to + 4] = wide
        data[to + 5] = DEEP * Math.min(Math.hypot(dx, dy) / cell / WIDE, 1)
        if (!down && row >= 1 && row <= MAP - 1) break
      }
      if (!across && column >= 1 && column <= MAP - 1) break
    }
  }

  /** So far snow is trodden down at a place, in cells: 0 to 1. */
  trodden(place: Node<'vec2'>): Node<'float'> {
    return texture(this.target.texture, place.div(MAP)).level(float(0)).a
  }

  /** Steps of just now, for the ground: less than an old path. `place` in cells. */
  stamped(place: Node<'vec2'>): Node<'float'> {
    return texture(this.target.texture, place.div(MAP)).level(float(0)).a.mul(0.6)
  }

  /** What the grass feels at a place, in cells: x how fresh the last step is, y how near it was, 0 to 1. */
  felt(place: Node<'vec2'>): Node<'vec2'> {
    return texture(this.target.texture, place.div(MAP)).level(float(0)).xy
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

/** The same place within the map, with its fraction. */
const onMap = (at: number) => ((at % 65536) + 65536) % 65536
