/**
 * Where people have just been: a picture of the whole map from above that fades with the turns of the game,
 * and into which each of them draws his way since the last picture. Only for the eye, the engine knows nothing
 * of it. In a pause it stands still. Red is how fresh a step is, green how near it was.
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
  type BlendingEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  Group,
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
  RGFormat,
  StreamDrawUsage,
  Vector2,
} from 'three/webgpu'
import { MOST_OBJECTS } from '../../../bridge/game.ts'
import { MAP } from '../ground.ts'
import { PERSON } from '../objects.ts'
import type { Stage } from '../stage.ts'
import { treads } from './forces.ts'
import { compile, covering } from './light.ts'

/** Texels along each side of a cell. */
const TEXELS = 8
/** Grass stands again after so many turns, and has forgotten who was near after so many. A second has twelve. */
const [RISES, FORGETS] = [20, 60]
/** People in a picture, and numbers of each: where he comes from, where he is, and how wide. */
const [ROOM, STRIDE] = [MOST_OBJECTS, 5]
/** Half the way that a person clears, in cells. */
const WIDE = 0.3
/** The same for boulders and vehicles. */
const LARGE = 0.55
/** From so many things on they are drawn three times in a turn, and not in each picture. */
const CROWD = 1000
/** Who is so much above the ground does not touch it. */
const ABOVE = 40

export class Trails {
  private readonly stage: Stage
  private readonly target = new RenderTarget(MAP * TEXELS, MAP * TEXELS, {
    format: RGFormat,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
  })
  private readonly data = new Float32Array(ROOM * STRIDE)
  private readonly buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly strokes = new Group()
  private readonly ways: Mesh
  private readonly fade: QuadMesh
  /** What this picture takes away of each. */
  private readonly faded = uniform(new Vector2())
  /** The time that was drawn last, in turns, or none. */
  private time = -1
  private beat = 0
  private count = 0

  constructor(stage: Stage) {
    this.stage = stage
    const { geometry, buffer, faded } = this
    buffer.setUsage(StreamDrawUsage)
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
    geometry.setAttribute('way', new InterleavedBufferAttribute(buffer, 4, 0))
    geometry.setAttribute('wide', new InterleavedBufferAttribute(buffer, 1, 4))

    this.fade = covering(vec4(faded.x, faded.y, 0, 0))
    mixes(this.fade.material as NodeMaterial, ReverseSubtractEquation, ReverseSubtractEquation)

    const way = attribute<'vec4'>('way', 'vec4')
    const wide = attribute<'float'>('wide', 'float')
    const corner = attribute<'vec3'>('position', 'vec3')
    const middle = way.xy.add(way.zw).div(2)
    const half = way.zw.sub(way.xy).abs().div(2).add(wide)
    const place = middle.add(corner.xy.mul(half))
    const material = new NodeMaterial()
    material.vertexNode = vec4(place.div(MAP).mul(2).sub(1).mul(vec2(1, -1)), 0, 1)
    const [at, from, to, own] = [varying(place), varying(way.xy), varying(way.zw), varying(wide)]
    material.fragmentNode = Fn(() => {
      const along = to.sub(from).toVar()
      const part = dot(at.sub(from), along).div(dot(along, along).max(0.0001)).clamp(0, 1)
      const near = smoothstep(0.1, 1, at.sub(from).sub(along.mul(part)).length().div(own))
        .oneMinus()
        .toVar()
      return vec4(near.mul(12).min(1), near, 0, 0)
    })()
    mixes(material, MaxEquation, MaxEquation)
    this.ways = new Mesh(geometry, material)
    this.ways.frustumCulled = false
    // Fade the last steps and lay down the new ones in the same pass, in that order.
    this.ways.renderOrder = 1
    this.strokes.add(this.fade, this.ways)
  }

  dispose(): void {
    this.target.dispose()
    this.geometry.dispose()
    ;(this.ways.material as NodeMaterial).dispose()
    ;(this.fade.material as NodeMaterial).dispose()
  }

  /** Another mission begins, or a save: nobody has been anywhere. */
  mission(): void {
    this.time = this.beat = -1
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.stage.renderer, this.strokes, camera, this.target)
  }

  /** Once for each picture, before the world is drawn. */
  draw(camera: OrthographicCamera): void {
    const { stage, target, faded, time } = this
    const { renderer, things, ground } = stage
    const part = ground.part.value
    const now = things.shownTurn - 1 + part
    if (now === time) return
    const isCrowd = things.count > CROWD
    if (isCrowd) {
      const beat = things.beat(part)
      if (beat === this.beat && now > time) return
      this.beat = beat
    }
    // A new beginning: all that was there fades at once
    const isFirst = time < 0 || now < time
    // In whole steps of a byte, however many pictures a turn has
    const less = (turns: number) =>
      isFirst ? 1 : (Math.floor((now * 255) / turns) - Math.floor((time * 255) / turns)) / 255
    faded.value.set(less(RISES), less(FORGETS))
    this.time = now
    // Only the way of this turn is known. A crowd goes on with it into the last one, or there would be a gap
    const past = isFirst ? 0 : now - time
    this.list(part, isCrowd ? Math.min(past, 1) : Math.min(past, part))
    this.fade.visible = faded.value.x > 0 || faded.value.y > 0
    this.ways.visible = this.count > 0
    if (!this.fade.visible && !this.ways.visible) return
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.render(this.strokes, camera)
    renderer.autoClear = true
  }

  /** The ways of all people on the ground, in the last `past` turns until this part of the turn. */
  private list(part: number, past: number): void {
    const { stage, buffer, geometry } = this
    const { things, ground, game } = stage
    const { bytes } = game.engine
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
      const wide = isPerson
        ? WIDE + Math.min(Math.sqrt(wayX * wayX + wayY * wayY) / 1024, 0.1)
        : LARGE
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
        if (!down && row >= 1 && row <= MAP - 1) break
      }
      if (!across && column >= 1 && column <= MAP - 1) break
    }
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
