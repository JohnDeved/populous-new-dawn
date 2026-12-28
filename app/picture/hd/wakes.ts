/**
 * Foam behind boats, and rings around people who go under and around splashes. Each is a square that lies
 * flat on the water, so it costs only the pixels that it covers.
 */
import {
  attribute,
  dot,
  float,
  floor,
  Fn,
  max,
  mix,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  AddEquation,
  BufferAttribute,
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
} from 'three/webgpu'
import { PASS, type Stage } from '../stage.ts'
import { cellNode, STEP, way } from '../view.ts'
import { both } from './light.ts'
import type { Air } from './moods.ts'
import type { Water } from './water.ts'

/** Class of vehicles, the bit of those that fly, and the speed of a full wake, in units of a turn. */
const [VEHICLE, FLIES, FAST] = [4, 1, 100]
/** Class of people, their state while they go under, and turns from one ring to the next. */
const [PERSON, DROWNS, RING] = [1, 2, 22]
/** Class of effects, the splash, and how many turns it lasts. */
const [EFFECT, SPLASH, LASTS] = [7, 65, 16]
/** After more turns without it a splash with the same number is another one. Slow pictures leave out some. */
const GAP = 8
/** Most of them at once, and numbers of each. */
const [MOST, STRIDE] = [48, 8]
/** Half the sides of the square of a wake and of a ring, in camera units. The boat is at the front of its own. */
const [LONG, WIDE, ROUND] = [400, 208, 130]
/** Camera units of a cell and of a texel of the land. */
const [CELL, TEXEL] = [256, 8]
/** The water stands so high in the mean, and the squares are painted so much earlier than the land there. */
const [LEVEL, NEARER] = [32, -620]

export class Wakes {
  readonly mesh: Mesh
  private readonly stage: Stage
  private readonly swims: boolean[]
  private count = 0
  /** For each splash by its number: the turn when it was seen first, and last. Its own counter begins anywhere. */
  private readonly splashes = new Map<number, { first: number; last: number }>()
  /** Middle from the camera and half its way; half its width, age of a ring or -1, strength. */
  private readonly data = new Float32Array(MOST * STRIDE)
  private readonly buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly material = new NodeMaterial()

  constructor(stage: Stage, water: Water, air: Air) {
    this.stage = stage
    const types = stage.game.list('vehicle_types', 'vehicle_type')
    this.swims = types.map(type => !(type.flags & FLIES))
    const { geometry, material, buffer } = this
    buffer.setUsage(StreamDrawUsage)
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
    ;['wake', 'kind'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, 4 * i))
    )
    geometry.instanceCount = 0
    this.paint(water, air)
    Object.assign(material, {
      side: DoubleSide,
      depthWrite: false,
      // Not `transparent`, or it would come after the models
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = PASS.land + 0.5
  }

  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }

  private paint(water: Water, air: Air): void {
    const { view } = this.stage
    const place = varyingProperty('vec3', 'wakePlace')
    const wake = attribute<'vec4'>('wake', 'vec4')
    const kind = attribute<'vec4'>('kind', 'vec4')
    this.material.vertexNode = Fn(() => {
      const corner = attribute<'vec3'>('position', 'vec3')
      const ahead = wake.zw
      const right = ahead.yx.mul(vec2(1, -1)).normalize().mul(kind.x)
      const flat = wake.xy.add(ahead.mul(corner.y)).add(right.mul(corner.x)).toVar()
      const bent = view.bend(vec3(flat.x, LEVEL, flat.y)).toVar()
      const deep = view.bend(vec3(wake.x, LEVEL, wake.y)).z
      const weight = view.weight(bent).toVar()
      place.assign(vec3(flat, 1).mul(weight))
      const paint = view.paint(vec3(deep), float(NEARER), cellNode(vec2(0)), STEP.land)
      return view.clip(bent, paint)
    })()

    const middle = varying(wake.xy)
    const ahead = varying(wake.zw)
    const own = varying(kind)
    const camera = view.camera.div(2 * CELL)
    /** How much foam is there, and how it leans to the right and down. */
    const seen = Fn(() => {
      const cells = place.xy.div(place.z).div(CELL).add(camera)
      const at = floor(cells.mul(CELL / TEXEL))
        .add(0.5)
        .mul(TEXEL / CELL)
        .toVar()
      const { shore, net } = water.at(at)
      const from = at.sub(camera).mul(CELL).sub(middle).div(TEXEL).toVar()
      const long = ahead.length().toVar()
      const forward = ahead.div(long).toVar()
      // Two arms that go apart, and what the boat has stirred up between them
      const behind = long.div(TEXEL).sub(dot(from, forward)).toVar()
      const aside = from.x.mul(forward.y).sub(from.y.mul(forward.x)).abs().toVar()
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
    const distance = max(place.z, 0.0001).reciprocal()
    this.material.fragmentNode = both(vec4(light, 1).mul(alpha), vec4(distance, 0, 0, 1).mul(alpha))
  }

  /** `turnPart`: way from the turn before the shown one to that. */
  look(turnPart: number): void {
    this.count = 0
    const { stage, swims, geometry, buffer } = this
    const { things, game } = stage
    const { bytes } = game.rules
    const { at } = things
    const now = things.shownTurn + turnPart
    for (let i = 0; i < things.count && this.count < MOST; i++) {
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
    const known = this.splashes.get(id)
    const isKnown = known && known.last <= turn && turn - known.last <= GAP
    const first = isKnown ? known.first : turn
    this.splashes.set(id, { first, last: turn })
    return turn - first
  }

  /** `x` and `y`: half its way. A wake lies behind its boat. */
  private add(id: number, part: number, x: number, y: number, strength: number, age = -1): void {
    const { data, stage } = this
    const { things, view } = stage
    things.locate(id, part, false)
    const to = STRIDE * this.count++
    const back = age < 0 ? 1 : 0
    data[to] = way(things.shownX - view.camera.value.x) / 2 - x * back
    data[to + 1] = way(things.shownY - view.camera.value.y) / 2 - y * back
    data[to + 2] = x
    data[to + 3] = y
    data[to + 4] = back ? WIDE : ROUND
    data[to + 5] = age
    data[to + 6] = Math.min(strength, 1)
  }
}
