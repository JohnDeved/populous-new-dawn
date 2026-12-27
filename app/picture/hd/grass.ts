/**
 * Grass that stands up from the ground: tufts of blades, each blade a column of whole texels in the
 * colour of the ground below it. The wind moves its upper part aside, so no texel is ever aslant. One draw. The processor only lists the cells that are seen, and the
 * shader finds the tufts of a cell by chance numbers, so they always stand at the same places.
 */
import {
  attribute,
  cos,
  dot,
  float,
  floor,
  Fn,
  fract,
  min,
  mix,
  normalize,
  select,
  sin,
  texture,
  uniform,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  DataTexture,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessDepth,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  RepeatWrapping,
  RGFormat,
  StreamDrawUsage,
  Vector2,
  Vector3,
} from 'three/webgpu'
import type { Moment } from '../../parts.ts'
import { BIT, has, MAP } from '../ground.ts'
import { EFFECT, PERSON } from '../objects.ts'
import { PASS, type Stage } from '../stage.ts'
import { cellNode, EYE, STEP, ZOOM } from '../view.ts'
import type { Materials } from './ground.ts'
import type { Hd } from './hd.ts'
import { toLight } from './light.ts'
import type { Air } from './moods.ts'

/** Cells from the camera's to the farthest with grass. */
const REACH = 20
/** Tufts of one instance, and blades of a tuft. */
const [TUFTS, BLADES] = [4, 7]
/**
 * Width of a blade in camera units: one texel of the land. Its height is so many of them, at the least and
 * most, and it has so many shades.
 */
const [TEXEL, LOW, HIGH, SHADES] = [8, 2, 6, 3]
/** A tuft stands so far around its middle. */
const WIDE = 17
/** People stand so many units of depth before their ground, so grass near them does too. */
const [USUAL, BESIDE_PEOPLE] = [-40, -270]
/** Grass begins and is full at such a size, compared with the point that the camera looks at. */
const NEAR = [0.66, 1.02] as const
/** The same in pixels of the screen for a texel. */
const PIXELS = [1.1, 2.4] as const
/** Room for groups of tufts. With more of them than MANY full cells have, all grass gets thinner. */
const [ROOM, MANY] = [3072, 150]
/** Bits of a cell with a building, a plan, or the place of the building in hand. */
const BARE = 0x200 | 0x400 | 0x80 | 0x100 | 0x800
/** Bytes of a cell. */
const CELL = 16
/** Seconds in which it grows again after a plan is gone. */
const GROWS = 0.6
/** Texels along each side of the map of who stands where, and how far a person presses, in texels. */
const [PRESSED, FOOT] = [256, 1.5]
/** Two waves of wind that run over the map: how many to the right and down, and cells in a second. */
const WAVES = [
  [15, 9, 4],
  [-7, 20, 2.6],
] as const

export class Grass {
  private readonly stage: Stage
  private readonly materials: Materials
  private readonly air: Air
  private readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  /** Cell from the camera's, number of the four tufts among those of the cell, and how grown they are. */
  private readonly patches: InstancedBufferAttribute
  /** Instances for a cell full of grass. */
  private readonly most: number
  /** Cells around the camera, the nearest first. */
  private readonly around: Int8Array
  private readonly grown = new Float32Array(MAP * MAP).fill(1)
  /** Who stands where, a turn ago and now. */
  private readonly pressed = new DataTexture(
    new Uint8Array(2 * PRESSED * PRESSED),
    PRESSED,
    PRESSED,
    RGFormat
  )
  private version = -1
  /** At the point that the camera looks at: how large all is, and pixels of a texel. How dense all grass is. */
  private readonly size = uniform(new Vector3(0, 0, 1))
  /** Where both waves of the wind are, in radians. */
  private readonly wind = uniform(new Vector2())

  constructor(stage: Stage, hd: Hd, air: Air, materials: Materials, most: number) {
    this.stage = stage
    this.air = air
    this.materials = materials
    this.most = most
    this.around = circle(REACH)
    const { geometry, pressed } = this
    pressed.magFilter = pressed.minFilter = LinearFilter
    pressed.wrapS = pressed.wrapT = RepeatWrapping
    const corners: number[] = []
    const indices: number[] = []
    for (let tuft = 0; tuft < TUFTS; tuft++) {
      for (let blade = 0; blade < BLADES; blade++) {
        const first = corners.length / 4
        // The lower part, the first four corners, and the upper one
        for (let corner = 0; corner < 8; corner++)
          corners.push(corner & 1, corner >> 1, blade, tuft)
        for (const from of [first, first + 4]) {
          indices.push(from, from + 1, from + 2, from + 2, from + 1, from + 3)
        }
      }
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 4))
    geometry.setIndex(indices)
    this.patches = new InstancedBufferAttribute(new Float32Array(4 * ROOM), 4)
    this.patches.setUsage(StreamDrawUsage)
    geometry.setAttribute('group', this.patches)
    this.mesh = new Mesh(geometry, this.material(hd))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = PASS.land + 0.5
    stage.scene.add(this.mesh)
  }

  dispose(): void {
    this.stage.scene.remove(this.mesh)
    this.geometry.dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
    this.pressed.dispose()
  }

  /** So dense grass is at this distance from the eye, in EYE: 0 to 1. */
  density(distance: Node<'float'>): Node<'float'> {
    const { x, y, z } = this.size
    return x
      .div(distance)
      .smoothstep(...NEAR)
      .mul(y.div(distance).smoothstep(...PIXELS))
      .mul(z)
  }
  private densityAt(distance: number): number {
    const { x, y, z } = this.size.value
    return ramp(NEAR, x / distance) * ramp(PIXELS, y / distance) * z
  }

  /** A new picture. `size`: how large all is compared with the normal view. */
  look({ camera, screen, tickPart, dt }: Moment, size: number): void {
    const { stage, mesh } = this
    const { value } = this.size
    value.set(size, ((TEXEL * camera.scale * ZOOM) / EYE) * screen.scale, value.z)
    const time = (stage.game.globals.frame_counter + tickPart) / 40
    const phase = ([across, down, speed]: readonly [number, number, number]) =>
      (time * speed * Math.hypot(across, down) * ((2 * Math.PI) / MAP)) % (2 * Math.PI)
    this.wind.value.set(phase(WAVES[0]), phase(WAVES[1]))
    mesh.visible = camera.globe === 0 && this.densityAt(0.75) > 0
    if (!mesh.visible) return
    this.press()
    this.list(screen, dt)
  }

  /** The cells that are seen and have grass, the nearest first. */
  private list(screen: Moment['screen'], dt: number): void {
    const { stage, around, grown, materials, most, geometry } = this
    const { view, ground, game } = stage
    const { data } = game.rules
    const { cells } = game.state
    const { x: cameraX, y: cameraY } = view.cell.value
    const patches = this.patches.array as Float32Array
    const room = patches.length / 4
    const change = dt / GROWS
    let count = 0
    for (let i = 0; i < around.length; i += 2) {
      const column = around[i]!
      const row = around[i + 1]!
      const cell = ((cameraY + row) & (MAP - 1)) * MAP + ((cameraX + column) & (MAP - 1))
      const isBare = data.getUint32(cells + CELL * cell, true) & BARE
      const now = grown[cell]! + (isBare ? -2 : 1) * change
      grown[cell] = Math.min(Math.max(now, 0), 1)
      const plants = materials.plants[cell]! / 255
      if (!plants || !grown[cell]) continue
      const x = (cameraX + column) * 512 + 256
      const y = (cameraY + row) * 512 + 256
      if (!view.locate(x, y, ground.level(cameraX + column, cameraY + row))) continue
      const { found } = view
      const edge = 300 * found.size
      if (found.x < screen.panel - edge || found.x > screen.width + edge) continue
      if (found.y < -edge || found.y > screen.height + edge) continue
      const share = plants * this.densityAt(Math.max((found.depth - 180) / EYE + 1, 0.1))
      for (let k = 0; k < Math.ceil(share * most) && count < room; k++) {
        const at = 4 * count++
        patches[at] = column
        patches[at + 1] = row
        patches[at + 2] = k
        patches[at + 3] = grown[cell]!
      }
    }
    geometry.instanceCount = count
    // A meadow without end must not cost more
    const { value } = this.size
    const wanted = Math.min((value.z * MANY * most) / Math.max(count, 1), 1)
    value.z += (wanted - value.z) * Math.min(3 * dt, 1)
    this.mesh.visible = count > 0
    this.patches.clearUpdateRanges()
    this.patches.addUpdateRange(0, 4 * count)
    this.patches.needsUpdate = true
  }

  /** Marks where people and effects stand, once for each turn. */
  private press(): void {
    const { things } = this.stage
    const { shownTurn, count, id, kind, x, y, dx, dy } = things
    // The list grows when the camera moves
    const version = shownTurn * 4096 + count
    if (version === this.version) return
    this.version = version
    const bytes = this.pressed.image.data as Uint8Array
    bytes.fill(0)
    for (let i = 0; i < count; i++) {
      if (kind[i] !== PERSON && kind[i] !== EFFECT) continue
      const one = id[i]!
      stamp(bytes, 0, x[one]! - dx[one]!, y[one]! - dy[one]!)
      stamp(bytes, 1, x[one]!, y[one]!)
    }
    this.pressed.needsUpdate = true
  }

  private material(hd: Hd): NodeMaterial {
    const { stage, materials, wind, most, air } = this
    const { view, ground } = stage
    const root = varyingProperty('vec3', 'grassRoot')
    const tip = varyingProperty('vec3', 'grassTip')
    /** Texels up from the ground, how many there are, and the distance from the eye. */
    const up = varyingProperty('vec3', 'grassUp')

    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const corner = attribute<'vec4'>('position', 'vec4')
      const patch = attribute<'vec4'>('group', 'vec4')
      const cell = patch.xy.add(view.cell).toVar()
      // The number of the tuft in its cell. Each next one lies in the largest gap of those before
      const number = patch.z.mul(TUFTS).add(corner.w).toVar()
      const luck = chance(vec2(cell.x.mod(MAP), cell.y.mod(MAP))).toVar()
      const middle = fract(luck.xy.add(vec2(0.7549, 0.5698).mul(number))).toVar()
      const seed = chance(luck.xy.mul(311).add(vec2(corner.z, number).mul(7.3))).toVar()
      const turn = corner.z.mul(2.4).add(luck.z.mul(6)).add(number)
      const aside = vec2(cos(turn), sin(turn)).mul(corner.z.add(0.5).div(BLADES).sqrt())
      const place = cell
        .add(middle)
        .add(aside.mul(WIDE / 256))
        .toVar()

      const made = texture(materials.made.texture, place.div(MAP)).level(float(0)).toVar()
      const here = floor(place).toVar()
      const part = place.sub(here).toVar()
      const at = (x: number, y: number) => ground.corner(here.add(vec2(x, y))).x.toVar()
      const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
      const crossed = has(ground.cell(here).x, BIT.crossed).greaterThan(0.5)
      const { x: u, y: v } = part
      const plain = select(
        v.greaterThan(u),
        a.add(c.sub(a).mul(v)).add(d.sub(c).mul(u)),
        a.add(b.sub(a).mul(u)).add(d.sub(b).mul(v))
      )
      const other = select(
        u.add(v).lessThan(1),
        a.add(b.sub(a).mul(u)).add(c.sub(a).mul(v)),
        d.add(c.sub(d).mul(u.oneMinus())).add(b.sub(d).mul(v.oneMinus()))
      )
      const height = select(crossed, other, plain)
      const foot = view.worldPoint(place.mul(512), height).toVar()
      const bent = view.bend(foot).toVar()
      const distance = bent.z.div(EYE).add(1).toVar()

      const rank = number.add(0.5).div(most * TUFTS)
      const dense = made.y.mul(this.density(distance)).toVar()
      const grows = dense.sub(rank).mul(5).clamp(0, 1).mul(patch.w).toVar()
      const { x: before, y: now } = texture(this.pressed, place.div(MAP)).level(float(0))
      const pressed = mix(before, now, ground.part).toVar()

      // Reeds of a swamp are higher
      const inside = corner.z.div(BLADES)
      const tall = mix(HIGH, LOW, inside.add(seed.x.sub(0.5).mul(0.9)).clamp(0, 1))
      // Each tuft has a size and a shade of its own
      const kind = chance(vec2(number, luck.x.mul(97))).toVar()
      const texels = floor(
        tall.mul(kind.x.mul(0.6).add(0.7)).mul(made.w.mul(0.8).add(1)).add(0.5)
      ).toVar()
      const high = texels.mul(TEXEL).mul(grows).mul(pressed.mul(0.8).oneMinus()).toVar()

      // Gusts run over the land. A blade also leans and trembles a little by itself
      const wave = (i: 0 | 1) =>
        sin(
          dot(place, vec2(WAVES[i][0], WAVES[i][1]))
            .mul((2 * Math.PI) / MAP)
            .sub(i ? wind.y : wind.x)
        )
      const gust = wave(0).mul(0.6).add(wave(1).mul(0.4)).smoothstep(-0.1, 0.9).toVar()
      const tremble = sin(wind.y.mul(9).add(seed.y.mul(6.3))).mul(gust.mul(0.12).add(0.03))
      const lean = aside.mul(0.35).add(vec2(0.86, 0.5).mul(gust.mul(0.7).add(tremble)))
      const isUpper = corner.y.greaterThan(1.5)
      const off = lean.mul(high).mul(select(isUpper, 0.6, 0.1))
      const rows = select(
        corner.y.equal(0),
        0,
        select(corner.y.equal(3), texels, texels.div(2).ceil())
      ).toVar()
      const raised = high.mul(rows).div(texels)
      const point = foot
        .add(normalize(vec3(view.right.x, 0, view.right.z)).mul(corner.x.sub(0.5).mul(TEXEL)))
        .add(vec3(off.x, raised, off.y))

      const ground8 = texture(materials.colour.texture, place.div(MAP)).level(float(0)).rgb
      const slope = vec2(b.sub(a), c.sub(a)).div(-256)
      const normal = normalize(vec3(slope.x, 1, slope.y))
      const light = hd.light(foot.add(vec3(0, 14, 0)), normal).toVar()
      const sky = mix(air.below.y, air.above.y, normal.y.mul(0.5).add(0.5))
      const sunny = light.y.sub(sky).div(air.light.y).clamp(0, 1)
      // Against the sun its light comes through the tips
      const eye = foot.add(hd.eye)
      const toward = dot(normalize(eye.xz), normalize(air.toSun.xz)).max(0).pow(3)
      const through = vec3(0.5, 0.55, 0.2).mul(air.light).mul(sunny.mul(toward))
      const own = toLight(ground8)
        .mul(mix(vec3(0.85, 0.95, 0.8), vec3(1.15, 1.1, 1), kind.y))
        .toVar()
      // Every blade has a shade of its own, one of three
      own.mulAssign(floor(seed.z.mul(3)).mul(0.13).add(0.87))
      root.assign(own.mul(light).mul(0.5))
      tip.assign(own.mul(light.mul(1.12).add(through)).mul(gust.mul(0.35).add(0.95)))
      up.assign(vec3(rows, texels, distance))
      // Before its own triangle of the land, which has the depth of its middle
      const depthOf = (x: number, y: number, above: Node<'float'>) =>
        view.bend(view.worldPoint(here.add(vec2(x, y)).mul(512), above)).z.toVar()
      const [az, bz, cz, dz] = [
        depthOf(0, 0, a),
        depthOf(1, 0, b),
        depthOf(0, 1, c),
        depthOf(1, 1, d),
      ]
      const land = select(
        crossed,
        select(u.add(v).lessThan(1), vec3(az, bz, cz), vec3(dz, cz, bz)),
        select(v.greaterThan(u), vec3(az, cz, dz), vec3(az, bz, dz))
      )
      const order = cellNode(here.sub(view.cell)).toVar()
      const bias = select(pressed.greaterThan(0.02), BESIDE_PEOPLE, USUAL)
      const paint = min(
        view.paint(land, float(0), order, STEP.mark),
        view.paint(vec3(bent.z), bias, order, STEP.sprite)
      )
      return select(high.greaterThan(1), view.clip(view.bend(point), paint), vec4(0, 0, 2, 1))
    })()
    const colour = Fn(() => {
      // One of few shades for each texel
      const row = floor(up.x).add(0.5).div(up.y)
      return mix(
        root,
        tip,
        floor(row.mul(SHADES))
          .div(SHADES - 1)
          .min(1)
      )
    })()
    material.fragmentNode = hd.closed(colour, up.z)
    material.side = DoubleSide
    material.depthFunc = LessDepth
    return material
  }
}

/** Three chance numbers from 0 to 1 for a place. */
const chance = (place: Node<'vec2'>): Node<'vec3'> => {
  const one = fract(vec3(place.x, place.y, place.x).mul(vec3(0.1031, 0.103, 0.0973)))
  const two = one.add(dot(one, one.yzx.add(33.33))).toVar()
  return fract(two.xxy.add(two.yzz).mul(two.zyx))
}

const ramp = ([from, to]: readonly [number, number], value: number) => {
  const part = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}

/** Somebody stands at a place of the map. */
function stamp(bytes: Uint8Array, which: 0 | 1, x: number, y: number): void {
  const u = (x / 65536) * PRESSED - 0.5
  const v = (y / 65536) * PRESSED - 0.5
  for (let i = 0; i < 16; i++) {
    const column = Math.floor(u) - 1 + (i & 3)
    const row = Math.floor(v) - 1 + (i >> 2)
    const near = 1.15 - Math.hypot(column - u, row - v) / FOOT
    if (near <= 0) continue
    const at = 2 * ((row & (PRESSED - 1)) * PRESSED + (column & (PRESSED - 1))) + which
    bytes[at] = Math.max(bytes[at]!, 255 * Math.min(near, 1))
  }
}

/** Column and row of the cells of a circle, those in the middle first. */
function circle(radius: number): Int8Array {
  const cells: [x: number, y: number][] = []
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius) cells.push([x, y])
  }
  cells.sort(([ax, ay], [bx, by]) => ax * ax + ay * ay - bx * bx - by * by)
  return Int8Array.from(cells.flat())
}
