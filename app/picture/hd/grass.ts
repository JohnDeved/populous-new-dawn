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
  If,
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
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessDepth,
  Mesh,
  type Node,
  NodeMaterial,
  StreamDrawUsage,
  Vector2,
} from 'three/webgpu'
import type { Moment } from '../../parts.ts'
import { BIT, has, MAP } from '../ground.ts'
import { PASS, type Stage } from '../stage.ts'
import { cellNode, STEP, ZOOM } from '../view.ts'
import type { Forces } from './forces.ts'
import type { Materials } from './ground.ts'
import type { Hd } from './hd.ts'
import { toLight } from './light.ts'
import type { Air } from './moods.ts'
import type { Trails } from './trails.ts'
import { weatheredMean, WHITE } from './wet.ts'
import { WAY } from './wind.ts'

/** Cells from the camera's to the farthest with grass. */
const REACH = 23
/** Tufts of one instance, and blades of a tuft. */
const [TUFTS, BLADES] = [4, 7]
/**
 * Width of a blade in camera units: one texel of the land. Its height is so many of them, at the least and
 * most, and it has so many shades.
 */
const [TEXEL, LOW, HIGH, SHADES] = [8, 2, 6, 3]
/** A tuft stands so far around its middle. */
const WIDE = 17
/**
 * Grass stands so many units of depth before its ground. People, marks and shadows have 192 to 400, so
 * grass never hides one of them that it does not stand clearly in front of.
 */
const BEFORE = -40
/**
 * Grass is full and ends so many cells behind the point that the camera looks at, as `HAZE` counts them. In the
 * normal view all between lies in the haze, so nobody sees it come. Farther out the haze begins later.
 */
const FAR = [7, 18] as const
/** A tuft takes this part of the way between both to grow, the first ones begin first. */
const SLOW = 0.7
/** It begins and is full where a texel has so many pixels of the screen. */
const PIXELS = [0.7, 1.4] as const
/** On the way out all of it stays until things are so large, beside the normal view, and it is gone at the first. */
const LEAVES = [0.42, 0.72] as const
/** Room for groups of tufts. With more of them than MANY full cells have, all grass gets thinner. */
const [ROOM, MANY] = [4096, 270]
/** Bits of a cell with a building, a plan, or the place of the building in hand. */
const BARE = 0x200 | 0x400 | 0x80 | 0x100 | 0x800
/** Bytes of a cell. */
const CELL = 16
/** Seconds in which it grows again after a plan is gone. */
const GROWS = 0.6
/** Under feet blades are so much lower. Around them their tips move so many texels aside, and feel so far, in cells. */
const [LOWER, ASIDE, FEELS] = [0.85, 7, 0.09]
/** A blade that is free again swings so far around, in radians, until it stands still. */
const SWINGS = 5.6
/** Texels that a force of 1 bends a tip, and the most that anything does. */
const [BLOWN, FARTHEST] = [7, 7]

export class Grass {
  private readonly stage: Stage
  private readonly materials: Materials
  private readonly air: Air
  private readonly trails: Trails
  private readonly forces: Forces
  private readonly hd: Hd
  private readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  /** Cell from the camera's, number of the four tufts among those of the cell, and how grown they are. */
  private readonly patches: InstancedBufferAttribute
  /** Instances for a cell full of grass. */
  private readonly most: number
  /** Cells around the camera, the nearest first. */
  private readonly around: Int8Array
  private readonly grown = new Float32Array(MAP * MAP).fill(1)
  /** Pixels of a texel where the camera looks, and how dense all grass is. */
  private readonly size = uniform(new Vector2(0, 1))
  /** This part of all grass is drawn, less where a picture has too much of it. */
  private spare = 1

  constructor(
    stage: Stage,
    hd: Hd,
    air: Air,
    materials: Materials,
    trails: Trails,
    forces: Forces,
    most: number
  ) {
    this.stage = stage
    this.hd = hd
    this.trails = trails
    this.forces = forces
    this.air = air
    this.materials = materials
    this.most = most
    this.around = circle(REACH)
    const { geometry } = this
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
    // Before the land, so that the card skips what lies behind it
    this.mesh.renderOrder = PASS.land - 0.5
    this.mesh.name = 'grass'
    stage.scene.add(this.mesh)
  }

  dispose(): void {
    this.stage.scene.remove(this.mesh)
    this.geometry.dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
  }

  /** So dense grass is at this distance from the eye, 1 where the camera looks: 0 to 1. */
  density(distance: Node<'float'>): Node<'float'> {
    return this.nearness(distance).mul(this.size.y)
  }
  /** The same without what the whole picture has less. */
  private nearness(distance: Node<'float'>): Node<'float'> {
    const behind = distance.sub(1).mul(this.stage.view.back).div(256)
    return behind
      .smoothstep(...FAR)
      .oneMinus()
      .mul(this.size.x.div(distance).smoothstep(...PIXELS))
  }

  /** A new picture. `size`: how large all is compared with the normal view. */
  look({ camera, screen, dt }: Moment, size: number): void {
    const { mesh } = this
    const { value } = this.size
    value.set(
      ((TEXEL * camera.scale * ZOOM) / this.stage.view.back.value) * screen.scale,
      this.spare * leavesAt(size)
    )
    mesh.visible =
      camera.globe === 0 && densityOf(value.x, 0.75, this.stage.view.back.value) * value.y > 0
    if (!mesh.visible) return
    this.list(screen, dt)
  }

  /** The cells that are seen and have grass, the nearest first. */
  private list(screen: Moment['screen'], dt: number): void {
    const { stage, around, grown, materials, most, geometry } = this
    const { view, ground, game } = stage
    const { data } = game.engine
    const { cells } = game.state
    const { x: cameraX, y: cameraY } = view.cell.value
    const patches = this.patches.array as Float32Array
    const room = patches.length / 4
    const { value: size } = this.size
    const { value: back } = view.back
    const change = dt / GROWS
    let count = 0
    for (let i = 0; i < around.length; i += 2) {
      const column = around[i]!
      const row = around[i + 1]!
      const cell = ((cameraY + row) & (MAP - 1)) * MAP + ((cameraX + column) & (MAP - 1))
      const isBare = data.getUint32(cells + CELL * cell, true) & BARE
      const now = grown[cell]! + (isBare ? -2 : 1) * change
      grown[cell] = Math.min(Math.max(now, 0), 1)
      const plants = materials.making.plants[cell]! / 255
      // None stands in the mist
      const open = this.hd.mist?.openAt(cell) ?? 1
      if (!plants || !grown[cell] || !open) continue
      const x = (cameraX + column) * 512 + 256
      const y = (cameraY + row) * 512 + 256
      if (!view.locate(x, y, ground.level(cameraX + column, cameraY + row))) continue
      const { found } = view
      const edge = 300 * found.size
      if (found.x < screen.panel - edge || found.x > screen.width + edge) continue
      if (found.y < -edge || found.y > screen.height + edge) continue
      const distance = Math.max((found.depth - 180) / back + 1, 0.1)
      const share = Math.min(plants * size.y, densityOf(size.x, distance, back) / (1 - SLOW))
      for (let k = 0; k < Math.ceil(share * most) && count < room; k++) {
        const at = 4 * count++
        patches[at] = column
        patches[at + 1] = row
        patches[at + 2] = k
        patches[at + 3] = grown[cell]! * open
      }
    }
    geometry.instanceCount = count
    // A meadow without end must not cost more
    const wanted = Math.min((this.spare * MANY * most) / Math.max(count, 1), 1)
    this.spare += (wanted - this.spare) * Math.min(3 * dt, 1)
    this.mesh.visible = count > 0
    this.patches.clearUpdateRanges()
    this.patches.addUpdateRange(0, 4 * count)
    this.patches.needsUpdate = true
  }

  private material(hd: Hd): NodeMaterial {
    const { stage, materials, most, air, trails, forces } = this
    const { view, ground } = stage
    const root = varyingProperty('vec3', 'grassRoot')
    const tip = varyingProperty('vec3', 'grassTip')
    /** Texels up from the ground, how many there are, and the distance from the eye. */
    const up = varyingProperty('vec3', 'grassUp')

    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      // Outside of the picture. Most of the work below is only done for blades that stand
      const out = vec4(0, 0, 2, 1).toVar()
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
      const rank = number
        .add(0.5)
        .div(most * TUFTS)
        .toVar()
      If(made.y.greaterThan(rank), () => {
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
        const distance = bent.z.div(view.back).add(1).toVar()

        // Nothing grows on new land while it is still wet
        const dense = made.y.mul(this.size.y).mul(hd.water.drained(place))
        // Far away it comes slowly out of the ground
        const near = this.nearness(distance)
          .sub(rank.mul(1 - SLOW))
          .div(SLOW)
          .clamp(0, 1)
          .toVar()
        const grows = dense.sub(rank).mul(5).clamp(0, 1).mul(near).mul(patch.w).toVar()
        const felt = trails.felt(place).toVar()
        const pressed = felt.y.smoothstep(0.5, 0.95).mul(felt.x).toVar()

        // Reeds of a swamp are higher
        const inside = corner.z.div(BLADES)
        const tall = mix(HIGH, LOW, inside.add(seed.x.sub(0.5).mul(0.9)).clamp(0, 1))
        // Each tuft has a size and a shade of its own
        const kind = chance(vec2(number, luck.x.mul(97))).toVar()
        const texels = floor(
          tall.mul(kind.x.mul(0.6).add(0.7)).mul(made.w.mul(0.8).add(1)).add(0.5)
        ).toVar()
        const high = texels.mul(TEXEL).mul(grows).mul(pressed.mul(LOWER).oneMinus()).toVar()
        If(high.greaterThan(1), () => {
          const from = forces.at(place).mul(BLOWN).toVar()
          If(felt.x.greaterThan(0), () => {
            const beside = (x: number, y: number) => trails.felt(place.add(vec2(x, y))).y
            // Away from who comes, and when he is gone back again, once past where it stood
            const swing = cos(felt.x.oneMinus().mul(SWINGS)).mul(felt.x.pow(1.5))
            const way = vec2(
              beside(-FEELS, 0).sub(beside(FEELS, 0)),
              beside(0, -FEELS).sub(beside(0, FEELS))
            )
            from.addAssign(way.mul(swing).mul(ASIDE))
          })
          from.mulAssign(float(FARTHEST).div(from.length().max(0.01)).min(1))

          // Gusts run over the land. A blade also leans and trembles a little by itself
          const gust = hd.wind.gust(place).toVar()
          const tremble = hd.wind.tremble(seed.y).mul(gust.mul(0.12).add(0.03))
          const lean = aside.mul(0.35).add(vec2(...WAY).mul(gust.mul(0.7).min(1.2).add(tremble)))
          const isUpper = corner.y.greaterThan(1.5)
          const off = lean
            .mul(high)
            .mul(select(isUpper, 0.6, 0.1))
            .add(
              floor(
                from
                  .mul(select(isUpper, 1, 0.35))
                  .mul(grows)
                  .add(0.5)
              ).mul(TEXEL)
            )
          const rows = select(
            corner.y.equal(0),
            0,
            select(corner.y.equal(3), texels, texels.div(2).ceil())
          ).toVar()
          // The farther aside, the lower
          const raised = high
            .mul(rows)
            .div(texels)
            .mul(from.length().div(FARTHEST).pow(2).mul(0.5).oneMinus())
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
          const eye = view.toward(foot)
          const toward = dot(normalize(eye.xz), normalize(air.toSun.xz)).max(0).pow(3)
          const through = vec3(0.5, 0.55, 0.2).mul(air.light).mul(sunny.mul(toward))
          const own = toLight(ground8)
            .mul(mix(vec3(0.85, 0.95, 0.8), vec3(1.15, 1.1, 1), kind.y))
            .toVar()
          // Every blade has a shade of its own, one of three
          own.mulAssign(floor(seed.z.mul(3)).mul(0.13).add(0.87))
          // Rain makes it darker, and fresh snow lies on it
          const { wet, fresh } = hd.weather
          own.mulAssign(wet.mul(-0.2).add(1))
          // It begins in the colour of the ground, so nobody sees where
          const bare = weatheredMean(
            hd.weather,
            air,
            toLight(ground8).mul(light),
            light,
            normal.y
          ).toVar()
          const shown = near.smoothstep(0, 1).toVar()
          root.assign(mix(bare, mix(own, WHITE, fresh.mul(0.35)).mul(light).mul(0.5), shown))
          tip.assign(
            mix(
              bare,
              mix(own, WHITE, fresh.mul(0.75))
                .mul(light.mul(1.12).add(through))
                .mul(gust.min(1).mul(0.35).add(0.95)),
              shown
            )
          )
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
          const paint = min(
            view.paint(land, float(0), order, STEP.mark),
            view.paint(vec3(bent.z), float(BEFORE), order, STEP.mark)
          )
          out.assign(view.clip(view.bend(point), paint))
        })
      })
      return out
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

/**
 * `Grass.nearness` in numbers. `texel`: in pixels of the screen, where the camera looks. There the distance is 1,
 * and `back` from the eye.
 */
export const densityOf = (texel: number, distance: number, back: number): number =>
  (1 - ramp(FAR, ((distance - 1) * back) / 256)) * ramp(PIXELS, texel / distance)
/** What is left of it on the way out. */
export const leavesAt = (size: number): number => ramp(LEAVES, size)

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

/** Column and row of the cells of a circle, those in the middle first. */
function circle(radius: number): Int8Array {
  const cells: [x: number, y: number][] = []
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius) cells.push([x, y])
  }
  cells.sort(([ax, ay], [bx, by]) => ax * ax + ay * ay - bx * bx - by * by)
  return Int8Array.from(cells.flat())
}
