/**
 * What pushes the grass besides the wind: blasts, shots, whirlwinds and the like. They are drawn into a small
 * picture of the land around the camera, each texel one lean, so whoever asks reads it once however many
 * there are. Only what is named here pushes. A click, a mark or a spell in hand does not. Only for the eye:
 * the engine knows nothing of it, and in a pause it stands still.
 */
import {
  attribute,
  cos,
  dot,
  float,
  Fn,
  select,
  sin,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  HalfFloatType,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  RenderTarget,
  StreamDrawUsage,
  Vector2,
} from 'three/webgpu'
import { MOST_OBJECTS as IDS } from '../../../bridge/game.ts'
import { MAP } from '../ground.ts'
import type { Stage } from '../stage.ts'
import { way } from '../view.ts'
import { compile, covering } from './light.ts'

/** `object.class` */
const [PERSON, VEHICLE, SCENERY, EFFECT, SHOT] = [1, 4, 5, 7, 8]
/** Kinds of forces: a ring that runs outward, the wake of a shot, a whirl, trembling, and wind from above. */
const [RING, WAKE, WHIRL, SHAKES, WASH] = [0, 1, 2, 3, 4]

/** One kind, how strong it is, 1 bends grass far, and how far it reaches in cells. */
export type Force = readonly [kind: number, power: number, reach: number]
const [SHAMAN, ANGEL] = [7, 8]
/** By the model of an effect. */
const EFFECTS = new Map<number, Force>([
  // The blast itself, of the spell, of rocks and of buildings that fall, and how a Shaman comes back
  [1, [RING, 1.4, 4]],
  [78, [RING, 1.8, 5]],
  [8, [RING, 0.6, 3]],
  // Lightning
  [17, [RING, 1.4, 4]],
  // Tornado, Swarm, Earthquake
  [20, [WHIRL, 1, 3.5]],
  [21, [SHAKES, 0.35, 2]],
  [26, [SHAKES, 0.4, 8]],
])
/** By the model of a shot: fire of Blast and Firestorm, of Firewarriors, and rocks of a volcano. */
const SHOTS = new Map<number, Force>([
  [4, [WAKE, 1, 0.8]],
  [6, [WAKE, 0.8, 0.5]],
  [7, [WAKE, 0.8, 0.8]],
  [8, [WAKE, 0.8, 0.8]],
])
/** Where a shot hits. */
const HIT: Force = [RING, 0.8, 1.6]
/** Where a Shaman comes down who was so high above the ground. */
const LANDS: Force = [RING, 0.7, 2.2]
const FLEW = 100
const STEPS: Force = [SHAKES, 0.4, 2.5]
const AIR: Force = [WASH, 0.35, 1.8]

/** The force of an object, or nothing. `flies`: a balloon. */
export const forceOf = (group: number, model: number, flies = false): Force | undefined => {
  if (group === EFFECT) return EFFECTS.get(model)
  if (group === SHOT) return SHOTS.get(model)
  if (group === PERSON && model === ANGEL) return STEPS
  return group === VEHICLE && flies ? AIR : undefined
}
/** Does an object on the ground tread down what grows? Boulders and vehicles only while they move. */
export const treads = (group: number, moves: boolean): boolean =>
  group === PERSON || (moves && (group === VEHICLE || group === SCENERY))

/** Most at once, and numbers of each for the shader. */
const [MOST, STRIDE] = [32, 8]
/** Cells to each side of the camera's that the picture shows, and texels of a cell. */
const [HALF, TEXELS] = [24, 4]
/** Turns of the game in a second, and after so many a force that has ended is forgotten. */
const [SECOND, LASTS] = [12, 22]
/** A ring and a shot run so many cells in a second. */
const [RUNS, FLIES] = [12, 12]
/** Who flies higher than this does not reach the ground. */
const HIGH = 700
/** Bit of a type of vehicles. */
const BALLOON = 1
/** Fields of a force: kind, power, reach, place, where it began, when it was last there, its object. */
const [KIND, POWER, REACH, X, Y, FIRST_X, FIRST_Y, WHEN, OWN, FIELDS] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
] as const

export class Forces {
  private readonly stage: Stage
  private readonly flying: boolean[]
  private readonly target = new RenderTarget(2 * HALF * TEXELS, 2 * HALF * TEXELS, {
    type: HalfFloatType,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  })
  /** The forces, FIELDS numbers for each. */
  private readonly all = new Float64Array(MOST * FIELDS)
  private used = 0
  /** By id: the model that was there in the last turn, and how old it was. */
  private readonly model = new Int16Array(IDS)
  private readonly age = new Uint16Array(IDS)
  /** By id: 1 for a Shaman in the air. */
  private readonly flies = new Uint8Array(IDS)
  private readonly data = new Float32Array(MOST * STRIDE)
  private readonly buffer = new InstancedInterleavedBuffer(this.data, STRIDE)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly mesh: Mesh
  private readonly back = covering(vec4(0))
  /** The cell in the middle of the picture. */
  private readonly middle = uniform(new Vector2())
  private readonly seconds = uniform(0)
  /** Turn and time of the last picture. */
  private turn = -1
  private time = -1
  private isEmpty = false

  constructor(stage: Stage) {
    this.stage = stage
    const types = stage.game.list('vehicle_types', 'vehicle_type')
    this.flying = types.map(type => Boolean(type.flags & BALLOON))
    const { geometry, buffer } = this
    buffer.setUsage(StreamDrawUsage)
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
    geometry.setAttribute('spots', new InterleavedBufferAttribute(buffer, 4, 0))
    geometry.setAttribute('force', new InterleavedBufferAttribute(buffer, 4, 4))
    this.mesh = new Mesh(geometry, this.material())
    this.mesh.frustumCulled = false
    // The clear and the forces that add to it fit in one pass.
    this.back.add(this.mesh)
  }

  dispose(): void {
    this.target.dispose()
    this.geometry.dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
    ;(this.back.material as NodeMaterial).dispose()
  }

  /** Another mission begins, or a save: nothing has happened yet. */
  mission(): void {
    this.turn = -1
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.stage.renderer, this.back, camera, this.target)
  }

  /** How things lean at a place of the map, in cells: right and down, 1 is far. */
  at(place: Node<'vec2'>): Node<'vec2'> {
    const from = place
      .sub(this.middle)
      .add(MAP / 2)
      .mod(MAP)
      .sub(MAP / 2)
    const lean = texture(this.target.texture, from.div(2 * HALF).add(0.5)).level(float(0)).xy
    return select(from.x.abs().max(from.y.abs()).lessThan(HALF), lean, vec2(0))
  }

  /** The same in numbers, into `out`: as `material` has it, of the picture before this one. */
  leanAt(x: number, y: number, out: Float64Array): void {
    out[0] = out[1] = 0
    const { data, middle } = this
    const seconds = this.seconds.value
    for (let at = 0; at < this.used * STRIDE; at += STRIDE) {
      const kind = data[at + 4]!
      const reach = data[at + 6]!
      const age = data[at + 7]!
      const placeX = way((x - middle.value.x) * 512) / 512
      const placeY = way((y - middle.value.y) * 512) / 512
      const [fromX, fromY] = [placeX - data[at]!, placeY - data[at + 1]!]
      const far = Math.hypot(fromX, fromY)
      const [outX, outY] = [fromX / Math.max(far, 0.01), fromY / Math.max(far, 0.01)]
      const near = Math.max(1 - far / reach, 0)
      const power = data[at + 5]! * (kind === RING || kind === WAKE ? 1 : Math.exp(-4 * age))
      if (kind === WAKE) {
        const [alongX, alongY] = [data[at]! - data[at + 2]!, data[at + 1]! - data[at + 3]!]
        const long = Math.max(Math.hypot(alongX, alongY), 0.01)
        const behind = -(fromX * alongX + fromY * alongY) / long
        if (behind <= 0 || behind >= long) continue
        const asideX = (fromX + (alongX / long) * behind) / reach
        const asideY = (fromY + (alongY / long) * behind) / reach
        const aside = asideX * asideX + asideY * asideY
        const by = power * 3 * Math.exp(-3 * aside) * springsAt(age + behind / FLIES)
        out[0] += asideX * by
        out[1] += asideY * by
      } else if (!near) continue
      else if (kind === RING) {
        const by = power * springsAt(age - far / RUNS) * Math.sqrt(near)
        out[0] += outX * by
        out[1] += outY * by
      } else if (kind === WHIRL) {
        const by = power * Math.min(near * 1.6, 1) * (0.9 + 0.2 * Math.sin(seconds * 11 + far * 4))
        out[0] += (-outY - 0.6 * outX) * by
        out[1] += (outX - 0.6 * outY) * by
      } else if (kind === SHAKES) {
        out[0] += power * near * Math.sin(seconds * 17 + placeX * 5 + placeY * 3)
        out[1] += power * near * Math.cos(seconds * 14 - placeX * 3 + placeY * 4)
      } else {
        const by = power * near * (0.9 + 0.25 * Math.sin(seconds * 9 - far * 6))
        out[0] += outX * by
        out[1] += outY * by
      }
    }
  }

  private material(): NodeMaterial {
    const where = attribute<'vec4'>('spots', 'vec4')
    const force = attribute<'vec4'>('force', 'vec4')
    const corner = attribute<'vec3'>('position', 'vec3')
    const half = where.zw.sub(where.xy).abs().div(2).add(force.z)
    const spot = where.xy.add(where.zw).div(2).add(corner.xy.mul(half))
    const material = new NodeMaterial()
    material.vertexNode = vec4(spot.div(HALF).mul(vec2(1, -1)), 0, 1)
    const [at, end, first, own] = [
      varying(spot),
      varying(where.xy),
      varying(where.zw),
      varying(force),
    ]
    const { seconds } = this
    material.fragmentNode = Fn(() => {
      const { x: kind, y: power, z: reach, w: age } = own
      const from = at.sub(end).toVar()
      const far = from.length().toVar()
      const out = from.div(far.max(0.01)).toVar()
      const near = far.div(reach).oneMinus().clamp(0, 1).toVar()
      const ring = out.mul(springs(age.sub(far.div(RUNS)))).mul(near.sqrt())

      const along = end.sub(first).toVar()
      const long = along.length().toVar()
      const ahead = along.div(long.max(0.01)).toVar()
      const behind = dot(from, ahead).negate().toVar()
      const aside = from.add(ahead.mul(behind)).div(reach).toVar()
      const wake = aside
        .mul(dot(aside, aside).mul(-3).exp().mul(3))
        .mul(springs(age.add(behind.div(FLIES))))
        .mul(select(behind.greaterThan(0).and(behind.lessThan(long)), 1, 0))

      const ends = age.mul(-4).exp().toVar()
      const whirl = vec2(out.y.negate(), out.x)
        .sub(out.mul(0.6))
        .mul(near.mul(1.6).min(1))
        .mul(
          sin(seconds.mul(11).add(far.mul(4)))
            .mul(0.2)
            .add(0.9)
        )
        .mul(ends)
      const shakes = vec2(
        sin(seconds.mul(17).add(dot(at, vec2(5, 3)))),
        cos(seconds.mul(14).add(dot(at, vec2(-3, 4))))
      )
        .mul(near)
        .mul(ends)
      const wash = out
        .mul(near)
        .mul(
          sin(seconds.mul(9).sub(far.mul(6)))
            .mul(0.25)
            .add(0.9)
        )
        .mul(ends)
      const lean = select(
        kind.lessThan(0.5),
        ring,
        select(
          kind.lessThan(1.5),
          wake,
          select(kind.lessThan(2.5), whirl, select(kind.lessThan(3.5), shakes, wash))
        )
      )
      return vec4(lean.mul(power), 0, 1)
    })()
    Object.assign(material, {
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    })
    return material
  }

  /** Once for each picture, before the world is drawn. */
  draw(camera: OrthographicCamera): void {
    const { stage, target, geometry, buffer } = this
    const { renderer, things, ground, view } = stage
    const part = ground.part.value
    const now = things.shownTurn + part
    if (this.turn < 0 || now < this.time) {
      this.used = 0
      this.model.fill(0)
      this.turned(true)
    } else if (things.shownTurn !== this.turn) this.turned(false)
    this.turn = things.shownTurn
    this.time = now
    this.follow(part, now)
    this.seconds.value = (now / SECOND) % 3600
    this.middle.value.set(view.cell.value.x, view.cell.value.y)
    this.write(now)
    if (!this.used && this.isEmpty) return
    this.isEmpty = !this.used
    geometry.instanceCount = this.used
    this.mesh.visible = this.used > 0
    if (this.used) {
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0, this.used * STRIDE)
      buffer.needsUpdate = true
    }
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.render(this.back, camera)
    renderer.autoClear = true
  }

  /** A turn has come: what is new? After a load rings of before are not new. */
  private turned(isFirst: boolean): void {
    const { game, things } = this.stage
    const { bytes, data } = game.engine
    const { at } = things
    const { object_by_id: table } = game.globals
    for (let id = 1, end = game.objects; id < end; id++) {
      const address = data.getUint32(table + 4 * id, true)
      const before = this.model[id]!
      this.model[id] = 0
      if (!address) continue
      const [group, model] = [bytes[address + at.class]!, bytes[address + at.model]!]
      const flies = group === VEHICLE && this.flying[model]
      if (group === PERSON && model === SHAMAN) this.lands(id, isFirst)
      const force = forceOf(group, model, flies)
      if (!force) continue
      const one = (group << 8) | model
      const age = bytes[address + at.counter]!
      // It is a byte that begins anywhere, and after 255 comes 0
      const back = this.age[id]! - age
      const isNew = before !== one || (back > 0 && back < 128)
      this.model[id] = one
      this.age[id] = age
      if (!isNew || (isFirst && force[0] === RING)) continue
      if (force[0] !== RING && this.has(id, force[0])) continue
      this.add(force, things.x[id]!, things.y[id]!, force[0] === RING ? 0 : id)
    }
  }

  /** It has such a force, and keeps it as long as it is there. */
  private has(own: number, kind: number): boolean {
    for (let at = 0; at < this.used * FIELDS; at += FIELDS) {
      if (this.all[at + OWN] === own && this.all[at + KIND] === kind) return true
    }
    return false
  }

  /** She comes down, thrown or out of a balloon. */
  private lands(id: number, isFirst: boolean): void {
    const { things, ground } = this.stage
    const [x, y] = [things.x[id]!, things.y[id]!]
    const isHigh = things.height[id]! - ground.heightAt(x, y) > FLEW
    if (this.flies[id] && !isHigh && !isFirst) this.add(LANDS, x, y, 0)
    this.flies[id] = Number(isHigh)
  }

  private add([kind, power, reach]: Force, x: number, y: number, own: number): void {
    const { all } = this
    let to = this.used
    if (to === MOST) {
      // The weakest makes room
      to = 0
      for (let i = 1; i < MOST; i++) {
        if (all[i * FIELDS + POWER]! < all[to * FIELDS + POWER]!) to = i
      }
      if (all[to * FIELDS + POWER]! >= power) return
    } else this.used++
    to *= FIELDS
    all[to + KIND] = kind
    all[to + POWER] = power
    all[to + REACH] = reach
    all[to + X] = all[to + FIRST_X] = x
    all[to + Y] = all[to + FIRST_Y] = y
    all[to + WHEN] = this.stage.things.shownTurn
    all[to + OWN] = own
  }

  /** Those with an object go with it. What has ended is forgotten. */
  private follow(part: number, now: number): void {
    const { all, stage } = this
    const { things, ground } = stage
    for (let i = this.used - 1; i >= 0; i--) {
      const at = i * FIELDS
      const own = all[at + OWN]!
      if (own && this.model[own]) {
        const x = things.x[own]! + things.dx[own]! * (part - 1)
        const y = things.y[own]! + things.dy[own]! * (part - 1)
        all[at + X] = x
        all[at + Y] = y
        // Too high above the ground it is as if it were not there yet
        if (things.height[own]! - ground.heightAt(x, y) > HIGH) {
          all[at + FIRST_X] = x
          all[at + FIRST_Y] = y
        } else all[at + WHEN] = now
      } else if (own) {
        all[at + OWN] = 0
        if (all[at + KIND] === WAKE) this.add(HIT, all[at + X]!, all[at + Y]!, 0)
      }
      if (now - all[at + WHEN]! < LASTS || (own && this.model[own])) continue
      this.used--
      all.copyWithin(at, this.used * FIELDS, (this.used + 1) * FIELDS)
    }
  }

  /** For the shader: places from the middle cell. */
  private write(now: number): void {
    const { all, data, middle } = this
    const [left, top] = [middle.value.x * 512, middle.value.y * 512]
    for (let i = 0; i < this.used; i++) {
      const [at, to] = [i * FIELDS, i * STRIDE]
      data[to] = way(all[at + X]! - left) / 512
      data[to + 1] = way(all[at + Y]! - top) / 512
      data[to + 2] = data[to]! + way(all[at + FIRST_X]! - all[at + X]!) / 512
      data[to + 3] = data[to + 1]! + way(all[at + FIRST_Y]! - all[at + Y]!) / 512
      data[to + 4] = all[at + KIND]!
      data[to + 5] = all[at + POWER]!
      data[to + 6] = all[at + REACH]!
      data[to + 7] = (now - all[at + WHEN]!) / SECOND
    }
  }
}

/** Something that is hit springs back, past where it stood, and rests. `time` since then in seconds. */
const springs = (time: Node<'float'>) =>
  time
    .mul(-2)
    .exp()
    .mul(cos(time.mul(6.2)))
    .mul(time.mul(11).clamp(0, 1))
const springsAt = (time: number) =>
  time <= 0 ? 0 : Math.exp(-2 * time) * Math.cos(6.2 * time) * Math.min(time * 11, 1)
