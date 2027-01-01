/**
 * Foam behind boats, and rings around people who go under and around splashes. Each is painted on the
 * triangles of the water that it touches, with their own depths. So it lies on the water, and boats,
 * balloons and all else that hides the water hide it too.
 */
import { attribute, Discard, dot, floor, Fn, mix, mod, varying, vec2, vec3, vec4 } from 'three/tsl'
import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  StreamDrawUsage,
  type Node,
} from 'three/webgpu'
import { MAP } from '../ground.ts'
import { PASS, type Stage } from '../stage.ts'
import { way } from '../view.ts'
import { both } from './light.ts'
import type { Air } from './moods.ts'
import type { Water } from './water.ts'

/** Class of vehicles, the bit of those that fly, and the speed of a full wake, in units of a turn. */
const [VEHICLE, FLIES, FAST] = [4, 1, 100]
/** Class of people, their state while they go under, and turns from one ring to the next. */
const [PERSON, DROWNS, RING] = [1, 2, 22]
/** Class of effects, the splash, and how many turns it lasts. */
const [EFFECT, SPLASH, LASTS] = [7, 65, 16]
/** Most cells with one of them at once, and numbers of each. */
const [MOST, STRIDE] = [768, 10]
/** Half the sides of the square of a wake and of a ring, in camera units. The boat is at the front of its own. */
const [LONG, WIDE, ROUND] = [400, 208, 130]
/** Camera units of a cell and of a texel of the land. */
const [CELL, TEXEL] = [256, 8]

/** Attributes of a cell. The last one is that of the land. */
const NAMES = ['wake', 'kind', 'cell']

export class Wakes {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>
  private readonly stage: Stage
  private readonly swims: boolean[]
  private count = 0
  /** For each splash by its number: the turn when it was seen first. Its own counter begins anywhere. */
  private readonly splashes = new Map<number, number>()
  /** For each cell of one: its middle from the camera, half its way, half its width, age of a ring or -1, strength, and the cell. */
  private readonly data = new Float32Array(MOST * STRIDE)
  private readonly buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly water: Water
  private readonly air: Air

  constructor(stage: Stage, water: Water, air: Air) {
    this.stage = stage
    const types = stage.game.list('vehicle_types', 'vehicle_type')
    this.swims = types.map(type => !(type.flags & FLIES))
    this.water = water
    this.air = air
    const { geometry, buffer } = this
    buffer.setUsage(StreamDrawUsage)
    ;[4, 4, 2].forEach((size, i) =>
      geometry.setAttribute(NAMES[i]!, new InterleavedBufferAttribute(buffer, size, 4 * i))
    )
    geometry.instanceCount = 0
    this.mesh = new Mesh(geometry, new NodeMaterial())
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = PASS.land + 0.5
  }

  dispose(): void {
    this.geometry.dispose()
    this.mesh.material.dispose()
  }

  /**
   * `land` has the two triangles of a cell, and `vertexNode` puts them where the land is. For a pixel:
   * its place on the map in `cells`, and its `distance`.
   */
  paint(
    land: InstancedBufferGeometry,
    vertexNode: Node<'vec4'>,
    cells: Node<'vec2'>,
    distance: Node<'float'>
  ): void {
    const { geometry, water, air } = this
    for (const [name, one] of Object.entries(land.attributes)) {
      if (!geometry.hasAttribute(name)) geometry.setAttribute(name, one.clone())
    }
    const wake = varying(attribute<'vec4'>('wake', 'vec4'))
    const own = varying(attribute<'vec4'>('kind', 'vec4'))
    const [middle, ahead] = [wake.xy, wake.zw]
    const camera = this.stage.view.camera.div(2 * CELL)
    const seen = Fn(() => {
      const at = floor(cells.mul(CELL / TEXEL))
        .add(0.5)
        .mul(TEXEL / CELL)
        .toVar()
      // The short way around the world
      const off = mod(
        at
          .sub(camera)
          .sub(middle.div(CELL))
          .add(MAP / 2),
        MAP
      ).sub(MAP / 2)
      const from = off.mul(CELL / TEXEL).toVar()
      const long = ahead.length().toVar()
      const forward = ahead.div(long).toVar()
      // Two arms that go apart, and what the boat has stirred up between them
      const behind = long.div(TEXEL).sub(dot(from, forward)).toVar()
      const aside = from.x.mul(forward.y).sub(from.y.mul(forward.x)).abs().toVar()
      // The rest of its cells
      const isInside = dot(from, forward)
        .abs()
        .lessThan(long.div(TEXEL))
        .and(aside.lessThan(own.x.div(TEXEL)))
      Discard(isInside.not())
      const { shore, net } = water.at(at)
      const arms = aside.sub(behind.mul(0.2)).sub(4).abs().mul(0.24).add(behind.div(130)).sub(0.1)
      const stirred = aside.div(9).add(behind.div(60)).sub(0.05)
      const wakes = net.sub(arms.min(stirred)).sub(own.z.oneMinus().mul(0.5))
      const ring = from.length().sub(own.y.mul(11).add(3)).abs().mul(0.4)
      const rings = net.add(0.35).sub(ring).sub(own.y.mul(0.9))
      // Arms and rings are low walls of water: one side of each looks to the sun
      const right = from.x.mul(forward.y).sub(from.y.mul(forward.x)).sign()
      const armSide = aside.sub(behind.mul(0.2)).sub(4).div(3).clamp(-1, 1).mul(right)
      const ringSide = from.length().sub(own.y.mul(11).add(3)).div(2).clamp(-1, 1)
      const leans = own.y
        .lessThan(0)
        .select(vec2(forward.y, forward.x.negate()).mul(armSide), from.normalize().mul(ringSide))
      const alpha = own.y.lessThan(0).select(wakes, rings).mul(8).add(0.5).clamp(0, 1).mul(shore)
      return vec3(alpha, leans)
    })().toVar()
    const alpha = seen.x
    const up = vec3(seen.y.mul(0.6), 1, seen.z.mul(0.6)).normalize()
    const light = air.light
      .mul(dot(up, air.toSun).max(0))
      .add(mix(air.below, air.above, 1))
      .mul(0.86)
    const material = new NodeMaterial()
    material.vertexNode = vertexNode
    material.fragmentNode = both(vec4(light, 1).mul(alpha), vec4(distance, 0, 0, 1).mul(alpha))
    Object.assign(material, {
      side: DoubleSide,
      depthWrite: false,
      // Not `transparent`, or it would come after the models
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    this.mesh.material.dispose()
    this.mesh.material = material
  }

  /** `turnPart`: way from the turn before the shown one to that. */
  look(turnPart: number): void {
    this.count = 0
    const { stage, swims, geometry, buffer } = this
    const { things, game } = stage
    const { bytes } = game.engine
    const { at } = things
    const now = things.shownTurn + turnPart
    for (let i = 0; i < things.count && this.count < MOST; i++) {
      // He has just gone, see `Things.forgetGone`
      if (!things.kind[i]) continue
      const address = things.address[i]!
      const id = things.id[i]!
      const kind = bytes[address + at.class]!
      const model = bytes[address + at.model]!
      if (kind === VEHICLE && swims[model]) {
        const [x, y] = [things.dx[id]!, things.dy[id]!]
        const speed = Math.hypot(x, y)
        if (speed > 8) this.add(id, turnPart, (x / speed) * LONG, (y / speed) * LONG, speed / FAST)
      } else if (kind === PERSON && bytes[address + at.state] === DROWNS) {
        this.add(id, turnPart, ROUND, 0, 1, ((now + 7 * id) % RING) / RING)
      } else if (kind === EFFECT && model === SPLASH) {
        const age = (this.agesOf(id, things.shownTurn) + turnPart) / LASTS
        if (age < 1) this.add(id, turnPart, ROUND, 0, 1, age)
      }
    }
    geometry.instanceCount = this.count
    if (!this.count) return
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, this.count * STRIDE)
    buffer.needsUpdate = true
  }

  /** So many turns a splash has been there. */
  private agesOf(id: number, turn: number): number {
    const first = this.splashes.get(id)
    // Later another one has its number
    if (first !== undefined && first <= turn && turn - first < LASTS) return turn - first
    this.splashes.set(id, turn)
    return 0
  }

  /** `x` and `y`: half its way. A wake lies behind its boat. */
  private add(id: number, part: number, x: number, y: number, strength: number, age = -1): void {
    const { data, stage } = this
    const { things, view } = stage
    things.locate(id, part, false)
    const back = age < 0 ? 1 : 0
    const camera = view.camera.value
    const middleX = way(things.shownX - camera.x) / 2 - x * back
    const middleY = way(things.shownY - camera.y) / 2 - y * back
    const wide = back ? WIDE : ROUND
    const long = Math.hypot(x, y)
    const [alongX, alongY] = [Math.abs(x) / long, Math.abs(y) / long]
    // From the camera's cell, as the land has them
    const cell = view.cell.value
    const left = middleX / CELL + camera.x / (2 * CELL) - cell.x
    const top = middleY / CELL + camera.y / (2 * CELL) - cell.y
    const farX = (alongX * long + alongY * wide) / CELL
    const farY = (alongY * long + alongX * wide) / CELL
    const half = (alongX + alongY) / 2
    for (let row = Math.floor(top - farY); row <= top + farY; row++) {
      for (let column = Math.floor(left - farX); column <= left + farX; column++) {
        const [offX, offY] = [column + 0.5 - left, row + 0.5 - top]
        // Only its corners touch that square
        if (Math.abs(offX * x + offY * y) / long > long / CELL + half) continue
        if (Math.abs(offX * y - offY * x) / long > wide / CELL + half) continue
        if (this.count === MOST) return
        const to = STRIDE * this.count++
        data[to] = middleX
        data[to + 1] = middleY
        data[to + 2] = x
        data[to + 3] = y
        data[to + 4] = wide
        data[to + 5] = age
        data[to + 6] = Math.min(strength, 1)
        data[to + 8] = column
        data[to + 9] = row
      }
    }
  }
}
