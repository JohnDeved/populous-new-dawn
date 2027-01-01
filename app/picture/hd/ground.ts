/**
 * What the ground of 2D-HD is made of: grains of sand or snow, plants, rock, wet ground. The colours of
 * the landscape say it, so it works for each of them. Two small pictures of the map hold it, painted
 * anew where the land changes. The wide relief comes from the detail that the land is painted with, the fine
 * one from the pictures of `details.ts`. All of them have the texels of the painted land, so each of those has
 * one light of its own. Only the light that falls on them is soft.
 */
import {
  cos,
  dot,
  float,
  If,
  int,
  max,
  min,
  mix,
  normalize,
  select,
  sin,
  smoothstep,
  exp,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Node,
  RepeatWrapping,
  Vector2,
  type VarNode,
} from 'three/webgpu'
import {
  CLIFF_ROW,
  EVEN,
  FINE,
  GROUND_ROW,
  LAVA,
  madeOf,
  type Painter,
  ramp,
  ROWS,
  sandLeft,
  STEPS,
  WATERY,
} from '../bake.ts'
import { arrived, late } from '../../late.ts'
import { CellTexture } from '../cells.ts'
import type { Colours } from '../colours.ts'
import { crisp, type Slope } from '../crisp.ts'
import { MAP } from '../ground.ts'
import type { Stage } from '../stage.ts'
import type { Digs } from './digs.ts'
import { byteOf, CHANCE, CRUST, PICTURES, SAND, SIDE, SOIL, STEEPEST } from './details.ts'
import { toLight } from './light.ts'
import { patches } from './patches.ts'
import type { Air } from './moods.ts'
import type { Weather } from './weather.ts'
import { LAYERS, steepest, type Wall, Walls } from './walls.ts'
import { weathered } from './wet.ts'

const CELLS = MAP * MAP
/** Texels along each side of a cell in both pictures. */
export const PARTS = 8
/** Texels along each side of the relief. It covers 8 x 8 cells, as the detail of the land does. */
const RELIEF = 256
/** So uneven the relief is on average, as a slope, and how the slopes are kept in a byte. */
const [UNEVEN, SLOPES] = [0.24, 0.8]
/** The bumps on a wall are as strong as on flat land where it looks up less than the first, and weaker up to the second. */
const FULL = [0.5, 0.75] as const
/** Steps of cliffs from which ground turns to rock, and at which it is nothing else. */
const CLIFFS = [20, 64] as const
/** The same for the slope of the land. */
const STEEP = [0.75, 1.3] as const
/** Cells along each side of the pictures of details and of the relief. */
const TILE = SIDE / FINE
/** A texel of sand flashes if it lies so near to the right way, as a slope. */
const NARROW = 0.05
/** Texels that a pixel covers when they no longer flash one by one. */
const TINY = [0.45, 0.9] as const
/** Snow: its crystals have facets this far apart, as a slope, so some flash from everywhere, for so wide a slope. */
const [FACETS, WIDE_FLASH] = [0.55, 0.075]
/** Only crystals brighter than this flash: away from the sun, and toward it. */
const RARE = [0.52, 0.2] as const
/**
 * Sand glints only where the ground itself mirrors the sun into the eye: `thin` is the power that makes a band of
 * it, and `lean` how much single grains lie another way. Of those only the brightest do, from the chance `from` on.
 * Shores have fewer than deserts. Most are as `faint` as this, and one in twenty is bright.
 */
const GLINTS = { thin: 140, lean: 0.25, from: 0.62, shore: 0.6, faint: 0.13 }
/**
 * And ripples do it in every view, on the side that lies toward the sun: from and to these slopes, but only the
 * brightest grains, from the chance `less` on. Deserts have less of that than pale beaches.
 */
const RIPPLES = { tilts: [0.05, 0.12], less: 0.72, desert: 0.3, strength: 1.4 } as const
/** Two colours of them, amber and gold. On a pale beach they are brighter, or nobody would see them. */
const [AMBER, GOLD] = [vec3(1, 0.52, 0.16), vec3(1, 0.76, 0.36)]
const [GLOWS, SHORE_GLOWS] = [1.15, 2]
/**
 * How strong the wide bumps are on the sand of a landscape, and ripples on what is painted there. The detail of
 * the first two is ripples of the wind. That of `p` has folds like cloth.
 */
const DUNES: Record<string, [wide: number, ripples: number]> = {
  l: [0.5, 1],
  m: [0.5, 1],
  p: [0.2, 0],
}
const DUNE = [0.5, 0] as const
/** How much darker dark places are painted, on rock and on earth: joints are seen from everywhere. */
const JOINTS = [0.7, 0.35] as const
/** So much of the sheen on wet sand shows, 0 to 1. None until the owner has seen it. */
const SHEEN = 0
/** The colour of sand that flashes. That of snow is white. */
const GOLDEN = vec3(1, 0.85, 0.6)
/** Light of lava, so that its red just stays red, and how much of it glows. */
const [LAVA_LIGHT, LAVA_GLOW] = [0.9, 0.03]
/** A path is worn halfway after so many steps on each pixel. */
const WORN = 0.3
/** Land is a wall where its normal looks up less than this, and units of height along each side of a cell. */
const [WALL, WIDE] = [0.78, 256]
/** How far painted light and dark stand out: on earth and grass, on rock, and on sand. */
const PAINTED = [0.7, 1.3, 0.5] as const
/** Each square of so many texels of a swamp can have a bubble, that lives so many turns. Few have one. */
const BUBBLES = { room: 6, slow: 60, few: -0.1, wide: 2.8 }
/** The class of effects, and which of them is a swamp. It lies on 3 x 3 cells. */
const [EFFECTS, SWAMP] = [7, 18]

/** The ground at a pixel. */
export interface Ground {
  /** What it shows to the light. */
  normal: Node<'vec3'>
  ripples: Node<'vec2'>
  /** How much the land itself looks up, without its relief, its normal, and its height above the sea, in cells. */
  level: Node<'float'>
  land: Node<'vec3'>
  height: Node<'float'>
  /** Grains, plants, rock and water in it. Lava is all rock and all water. */
  made: Node<'vec4'>
  /** So much brighter its colour is here. */
  tone: Node<'float'>
  /** 1 for snow: grains without a warm colour. */
  cold: Node<'float'>
  /** 1 where waves have made the sand wet, and 1 where a film of water still lies on it. */
  strand: Node<'float'>
  film: Node<'float'>
  /** 1 where water stands in a swamp. */
  pool: Node<'float'>
  /** The middle of its texel, in cells, and if that is large enough on the screen to flash, 0 to 1. */
  place: Node<'vec2'>
  large: Node<'float'>
  /** 0 where a pixel covers so many texels that nothing is seen of them, up to 1. */
  fine: Node<'float'>
  /** The first texel of its grain of sand, in cells. Far away a grain is a few texels, or nobody sees it. */
  grain: Node<'vec2'>
  /** From -1 in the cracks of lava to 1 in the middle of a plate of its crust. */
  plate: Node<'float'>
  /** How much of it is fresh broken earth, 0 to 1, and the colour of that. */
  broken: Node<'float'>
  earth: Node<'vec3'>
}

export class Materials {
  /** The mean colour of the ground, and what it is made of, see `Ground.made`. */
  readonly colour: CellTexture
  readonly made: CellTexture
  /** The mean colour of each cell, red, green and blue. */
  readonly mean = new Uint8Array(3 * CELLS)
  /** The most plants in each cell, 0 to 255. */
  readonly plants = new Uint8Array(CELLS)
  private readonly stage: Stage
  private readonly air: Air
  /**
   * The pictures of `details.ts`, flat until they are there, and then the relief of the landscape: slope to the
   * right and down, and height. All in one, because a shader reads at most 16 textures, and that of the land
   * needs all of them.
   */
  private readonly details = new DataArrayTexture(
    new Uint8Array(4 * SIDE * SIDE * (PICTURES + 1 + LAYERS)).fill(128),
    SIDE,
    SIDE,
    PICTURES + 1 + LAYERS
  )
  /** The painted land where it is steep. Its pictures are behind the others. */
  readonly walls = new Walls(this.details, PICTURES + 1)
  /** The details are painted. */
  readonly ready: Promise<void>
  /** Its pale ground is never snow, so its shader is a shorter one. After a change the land needs another. */
  isDesert = false
  /** Turns of the game, for what moves. */
  private readonly turn = uniform(-1)
  /** See DUNES. */
  private readonly dunes = uniform(new Vector2())
  private bank = ''
  /** For each row and step of cliffs: grains and plants, 0 to 255. */
  private readonly table = new Uint8Array(2 * ROWS * STEPS)
  private detail: Uint8Array = new Uint8Array()
  /** Cells to paint: a ring that begins at `oldest`. */
  private readonly changed = new Uint16Array(CELLS)
  private oldest = 0
  private count = 0
  private readonly waiting = new Uint8Array(CELLS)
  /** Cells where people have only walked. A path wears slowly, so one of them is painted with each picture. */
  private readonly walked = new Set<number>()
  /** The swamp cells of the last turn, and of this one. */
  private swamps = new Uint8Array(CELLS)
  private marked = new Uint8Array(CELLS)
  /** Footprints on each part of the cell that is painted now, with a border of one part. */
  private readonly trodden = new Uint32Array((PARTS + 2) ** 2)
  /** What it leaves on the ground. */
  weather: Weather | undefined
  /** Where something has gone into the ground or come out of it. */
  digs: Digs | undefined
  /** How strong the gusts of the wind are at a place, 0 to 1. */
  gust: (place: Node<'vec2'>) => Node<'float'> = () => float(0)
  private readonly bytes = [
    new Uint8Array(4 * PARTS * PARTS * MAP),
    new Uint8Array(4 * PARTS * PARTS * MAP),
  ] as const

  constructor(stage: Stage, air: Air) {
    this.stage = stage
    this.air = air
    this.colour = new CellTexture(stage.renderer, PARTS, 4, true)
    this.made = new CellTexture(stage.renderer, PARTS, 4, true)
    const { details: one } = this
    one.magFilter = LinearFilter
    one.minFilter = LinearMipmapLinearFilter
    one.generateMipmaps = true
    one.anisotropy = 4
    one.wrapS = one.wrapT = RepeatWrapping
    this.ready = pictures().then(
      bytes => {
        ;(one.image.data as Uint8Array).set(bytes)
        one.needsUpdate = true
      },
      (error: unknown) => stage.game.complain(error, '2D-HD')
    )
  }

  dispose(): void {
    this.colour.dispose()
    this.made.dispose()
    this.details.dispose()
    this.walls.dispose()
  }

  /** The land has changed here. */
  readonly add = (cell: number, isTrodden = false): void => {
    if (this.waiting[cell]) return
    if (isTrodden) return void this.walked.add(cell)
    this.walked.delete(cell)
    this.waiting[cell] = 1
    this.changed[(this.oldest + this.count++) & (CELLS - 1)] = cell
  }

  /** Paints what has changed. After the painter of the land. */
  update(painter: Painter, isFinest: boolean): void {
    const { colours } = this.stage
    if (colours.bank !== this.bank) this.load(painter, colours)
    if (!isFinest) this.walls.update(painter)

    this.findSwamps()
    for (const cell of this.walked) {
      this.add(cell)
      break
    }
    const [colour, made] = this.bytes
    while (this.count) {
      const cell = this.take()
      let run = 1
      while (this.count && (cell % MAP) + run < MAP && this.changed[this.oldest] === cell + run) {
        this.take()
        run++
      }
      const width = run * PARTS
      for (let i = 0; i < run; i++) this.paint(painter, cell + i, i * PARTS, width)
      const [x, y] = [(cell % MAP) * PARTS, Math.floor(cell / MAP) * PARTS]
      this.colour.write(x, y, width, PARTS, colour)
      this.made.write(x, y, width, PARTS, made)
    }
  }

  private take(): number {
    const cell = this.changed[this.oldest]!
    this.oldest = (this.oldest + 1) & (CELLS - 1)
    this.count--
    this.waiting[cell] = 0
    return cell
  }

  /** The tables of another landscape. */
  private load(painter: Painter, colours: Colours): void {
    this.bank = colours.bank
    this.table.fill(0)
    for (let step = 0; step < STEPS; step++) {
      const calm = painter.calmOf(step, EVEN)
      for (let row = 0; row < ROWS; row++) {
        const at = 4 * row
        if (calm[at + 3] === WATERY) continue
        const [grains, plants] = madeOf(calm[at]!, calm[at + 1]!, calm[at + 2]!, painter.isDesert)
        this.table[2 * (step * ROWS + row)] = 255 * grains
        this.table[2 * (step * ROWS + row) + 1] = 255 * plants
      }
    }
    this.detail = colours.file('disp0')
    paintRelief(
      this.detail,
      (this.details.image.data as Uint8Array).subarray(
        4 * SIDE * SIDE * PICTURES,
        4 * SIDE * SIDE * (PICTURES + 1)
      )
    )
    this.walls.load(painter, this.detail)
    this.isDesert = painter.isDesert
    this.dunes.value.set(...(DUNES[colours.bank] ?? DUNE))
    this.details.needsUpdate = true
    for (let cell = 0; cell < CELLS; cell++) this.add(cell)
  }

  /** Swamps come and go without a change of the land. */
  private findSwamps(): void {
    const { game } = this.stage
    if (game.state.turn === this.turn.value) return
    this.turn.value = game.state.turn
    const { marked, swamps } = this
    marked.fill(0)
    game.each(({ model, x, y }) => {
      if (model !== SWAMP) return
      for (let i = 0; i < 9; i++)
        marked[placeOf((x >> 9) + (i % 3) - 1, (y >> 9) + Math.floor(i / 3) - 1)] = 1
    }, EFFECTS)
    for (let cell = 0; cell < CELLS; cell++) {
      if (marked[cell] === swamps[cell]) continue
      // Its border runs through the cells around it
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) this.add(beside(cell, x, y))
    }
    this.swamps = marked
    this.marked = swamps
  }

  /** A cell into both pictures, from the texel `at` of a row that is `width` wide. */
  private paint(painter: Painter, cell: number, at: number, width: number): void {
    const { rows, cliffs, darkness } = painter
    const { table, detail } = this
    const [colour, made] = this.bytes
    const [b, c, d] = [beside(cell, 1, 0), beside(cell, 0, 1), beside(cell, 1, 1)]
    const high = (corner: number) => rows[corner]! - (cliffs[corner] ? CLIFF_ROW : GROUND_ROW)
    const [across, down] = [high(b) + high(d), high(cell) + high(c)]
    const steep = Math.hypot(across - down, high(c) + high(d) - high(cell) - high(b)) / 512
    const slope = ramp(STEEP[0], STEEP[1], steep)
    const four = [cell, b, c, d]
    const [sands, highs] = [four.map(one => painter.sandAt(one)), four.map(high)]
    const steeps = four.map(one => painter.steepAt(one))
    // The shore is known once there are colours
    painter.calmOf(0, EVEN)
    const wanders = patches()
    const { shore } = painter
    const { onPixels } = this.stage.footprints
    let isTrodden = false
    for (let i = 0; i < 9; i++)
      isTrodden ||= Boolean(onPixels[beside(cell, (i % 3) - 1, Math.floor(i / 3) - 1)])
    if (isTrodden) this.addMarks(cell)
    const isWet = this.swampsNear(cell)
    const step = FINE / PARTS
    let most = 0
    const sums = [0, 0, 0]
    for (let i = 0; i < PARTS * PARTS; i++) {
      const [x, y] = [i % PARTS, Math.floor(i / PARTS)]
      const [u, v] = [(x + 0.5) / PARTS, (y + 0.5) / PARTS]
      // Shares of the four corners
      const [ka, kb, kc, kd] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
      const row = rows[cell]! * ka + rows[b]! * kb + rows[c]! * kc + rows[d]! * kd
      const cliff = cliffs[cell]! * ka + cliffs[b]! * kb + cliffs[c]! * kc + cliffs[d]! * kd
      const dark = darkness[cell]! * ka + darkness[b]! * kb + darkness[c]! * kc + darkness[d]! * kd
      const isLava = cliff >= LAVA
      const calm = painter.calmOf(cliff >> 2, isLava ? EVEN : dark)
      const strength = Math.min(Math.max(3 * row - 64, 320), 1024)
      let [red, green, blue, grains, plants] = [0, 0, 0, 0, 0]
      for (let k = 0; k < 4; k++) {
        const left = ((cell & 7) * FINE + x * step + 2 * (k & 1) + 1) & 255
        const top = (((cell >> 7) & 7) * FINE + y * step + 2 * (k >> 1) + 1) & 255
        const bump = (detail[(top << 8) + left]! << 24) >> 24
        const rough = Math.min(Math.max(Math.round(row + (strength * bump) / 1024), 0), ROWS - 1)
        red += calm[4 * rough]!
        green += calm[4 * rough + 1]!
        blue += calm[4 * rough + 2]!
        const from = 2 * ((cliff >> 2) * ROWS + rough)
        grains += table[from]!
        plants += table[from + 1]!
      }
      const [least, brightest] = [Math.min(red, green, blue), Math.max(red, green, blue, 1)]
      // Snow also lies on what is steep
      const white = painter.isDesert
        ? 0
        : ramp(0.24, 0.1, 1 - least / brightest) * ramp(4 * 80, 4 * 130, brightest)
      // Dull grey ground is stone, also where it is flat
      const grey = ramp(0.32, 0.18, 1 - least / brightest) * ramp(4 * 130, 4 * 100, brightest)
      const wet = isLava ? 1 : isWet ? this.wetAt(cell, u, v) : 0
      const stone = Math.max(ramp(CLIFFS[0], CLIFFS[1], cliff), slope, grey) * (1 - white)
      // The mud of a swamp covers it: rock and water that are more than 1 together are lava, see `lavaOf`
      const rock = isLava ? 1 : Math.min(stone, 1 - wet)
      const bare = isLava ? 0 : 1 - rock
      const worn = isTrodden ? this.wornAt(x, y) : 0
      // As the painter does it, see `Painter.shored`
      const wander =
        wanders[
          (((cell >> 7) * FINE + y * step + 2) & 255) * 256 +
            (((cell & 7) * FINE + x * step + 2) & 255)
        ]!
      const between = (of: number[]) => of[0]! * ka + of[1]! * kb + of[2]! * kc + of[3]! * kd
      const sand = isLava ? -1 : sandLeft(between(sands), between(highs), between(steeps), wander)
      const beach = ramp(-0.12, 0.12, sand)
      const broken = isLava ? 0 : this.brokenAt(cell, u, v, wander)
      const grown =
        Math.max(plants / 4, 160 * wet) *
        bare *
        (1 - ramp(0.25, 0.75, worn)) *
        (1 - ramp(-0.9, 0.05, sand)) *
        (1 - ramp(0.3, 0.6, broken))
      const to = 4 * (y * width + at + x)
      colour[to] = (red / 4) * (1 - beach) + shore.sand[0]! * beach
      sums[0]! += red / 4
      sums[1]! += green / 4
      sums[2]! += blue / 4
      colour[to + 1] = (green / 4) * (1 - beach) + shore.sand[1]! * beach
      colour[to + 2] = (blue / 4) * (1 - beach) + shore.sand[2]! * beach
      // The other way round, because it is hardly ever there
      colour[to + 3] = 255 * (1 - broken)
      made[to] = Math.max(grains / 4, 255 * beach) * bare * (1 - wet)
      made[to + 1] = grown
      made[to + 2] = 255 * rock
      made[to + 3] = 255 * wet
      most = Math.max(most, grown)
    }
    this.plants[cell] = most
    for (let k = 0; k < 3; k++) this.mean[3 * cell + k] = sums[k]! / PARTS ** 2
  }

  /**
   * How deep people have worn a path in this part of the cell, 0 to 1: a little after some steps, and never
   * more than the ground gives way. The parts around count too, also those of the cells beside it, so it is
   * one path and no row of squares.
   */
  private wornAt(x: number, y: number): number {
    const { trodden } = this
    const at = (y + 1) * (PARTS + 2) + x + 1
    const line = (from: number) => trodden[from - 1]! + 2 * trodden[from]! + trodden[from + 1]!
    const sum = line(at - PARTS - 2) + 2 * line(at) + line(at + PARTS + 2)
    const mean = sum / (16 * (FINE / PARTS) ** 2)
    return mean / (mean + WORN)
  }

  /** Counts the footprints on each part of a cell, and on the parts around it. */
  private addMarks(cell: number): void {
    const { onPixels } = this.stage.footprints
    const step = FINE / PARTS
    for (let y = -1, to = 0; y <= PARTS; y++) {
      const row = Math.floor(y / PARTS)
      for (let x = -1; x <= PARTS; x++, to++) {
        const column = Math.floor(x / PARTS)
        const pixels = onPixels[beside(cell, column, row)]
        let sum = 0
        if (pixels) {
          const from = ((y - row * PARTS) * FINE + x - column * PARTS) * step
          for (let i = 0; i < step; i++) {
            for (let k = 0; k < step; k++) sum += pixels[from + i * FINE + k]!
          }
        }
        this.trodden[to] = sum
      }
    }
  }

  private brokenAt(cell: number, u: number, v: number, wander: number): number {
    const { digs } = this
    if (!digs?.holes.size) return 0
    return digs.brokenAt(((cell & (MAP - 1)) + u) * 512, ((cell >> 7) + v) * 512, wander)
  }

  private swampsNear(cell: number): boolean {
    for (let i = 0; i < 9; i++) {
      if (this.swamps[beside(cell, (i % 3) - 1, Math.floor(i / 3) - 1)]) return true
    }
    return false
  }

  /** Swamps end softly half a cell around their cells. */
  private wetAt(cell: number, u: number, v: number): number {
    const [x, y] = [Math.floor(u - 0.5), Math.floor(v - 0.5)]
    const [right, low] = [u - 0.5 - x, v - 0.5 - y]
    const has = (more: number, below: number) => this.swamps[beside(cell, x + more, y + below)]!
    const sum =
      (has(0, 0) * (1 - right) + has(1, 0) * right) * (1 - low) +
      (has(0, 1) * (1 - right) + has(1, 1) * right) * low
    return ramp(0.2, 0.8, sum)
  }

  /** The bays and the flecks of a border between two kinds of ground at a place, -0.5 to 0.5: see patches.ts. */
  readonly wander = (place: Node<'vec2'>): Node<'vec2'> => {
    const read = (picture: number) =>
      signed(texture(this.details, place.div(TILE)).depth(int(picture)).level(float(0))).a
    return vec2(read(PICTURES), read(CHANCE)).div(2)
  }

  /** Only its bays: one read less. */
  readonly bays = (place: Node<'vec2'>): Node<'float'> =>
    signed(texture(this.details, place.div(TILE)).depth(int(PICTURES)).level(float(0))).a.div(2)

  /** One of the pictures of details. */
  private look(picture: number, at: Node<'vec2'>, slope: Slope): Node<'vec4'> {
    return signed(
      texture(this.details, at.div(TILE))
        .depth(int(picture))
        .grad(slope.across.div(TILE), slope.down.div(TILE))
    ).toVar()
  }

  /**
   * The middle of the square that is seen at a place, both in cells. On steep land they are squares along the face,
   * not the long stripes of a map from above. `height`: of the place. `squares`: along each side of a cell.
   */
  squareAt(
    cells: Node<'vec2'>,
    height: Node<'float'>,
    up: Node<'vec3'>,
    squares: number
  ): Node<'vec2'> {
    const { face, onMap } = faceOf(cells, height, up)
    // Before `onMap` branches, see `Slope`
    const square = crisp(face.mul(squares)).div(squares).toVar()
    return onMap(square).toVar()
  }

  /** The normal of the land without its relief. A slope has some of its light painted on it, so there the sun changes less. */
  plain(up: Node<'vec3'>): Node<'vec3'> {
    return normalize(calmed(up))
  }

  /**
   * What the ground is at a place of the map, in cells. `slope` is how it moves from pixel to pixel, because all of
   * this can stand behind a branch. `own` is its colour, `up` its normal, `land` 0 on water, `wetAt` how wet a
   * texel is where it `isShore`, if any can be, `painted` how bright a texel is, `bright` the same for this one
   * if it is known, `prints` how much brighter footprints make it, and `wall` how it is seen from its side.
   * All is read in the middle of a texel. Only at its border two of them mix, within a pixel.
   */
  read(
    slope: Slope,
    place: Node<'vec2'>,
    own: Node<'vec3'>,
    up: Node<'vec3'>,
    land: Node<'float'>,
    isShore: Node<'bool'> | undefined,
    wetAt: (place: Node<'vec2'>, uneven: Node<'float'>) => Node<'vec2'>,
    bright: Node<'float'> | undefined,
    painted: (place: Node<'vec2'>) => Node<'float'>,
    prints: Node<'float'>,
    wall: Wall
  ): Ground {
    // On a wall it lies on its side
    const isWall = wall.much.greaterThan(0.5).toVar()
    const moves = (along: Node<'vec3'>, way: Node<'vec2'>, above: Node<'vec2'>) =>
      select(isWall, way.mul(along.length()), above).div(TILE)
    const relief = signed(
      texture(this.details, select(isWall, wall.from, place).div(TILE))
        .depth(int(PICTURES))
        .grad(
          moves(wall.across, vec2(1, 0), slope.across),
          moves(wall.down, vec2(0, 1), slope.down)
        )
    ).toVar()

    const made = texture(this.made.texture, place.div(MAP))
      .grad(slope.across.div(MAP), slope.down.div(MAP))
      .toVar()
    const [broken, earth, heaped] = [float(0).toVar(), vec3(0).toVar(), vec3(0).toVar()]
    if (this.digs)
      If(this.digs.any.greaterThan(0), () =>
        this.breaks(place, slope, own, relief, broken, earth, heaped)
      )
    // Sand, plants and rock are under it
    made.mulAssign(vec4(broken.oneMinus(), broken.oneMinus(), broken.oneMinus(), 1))
    const { x: grains, z: rock, w: wet } = made
    const shore = vec2(0).toVar()
    if (isShore) {
      If(isShore, () => {
        shore.assign(wetAt(place, relief.z).mul(grains.max(rock.mul(wet.oneMinus()))))
      })
    }
    const strand = shore.x
    // Water stays longest in the hollows
    const film = shore.y.mul(relief.z.mul(-0.9).add(0.55).clamp(0.1, 1)).toVar()
    /** The slopes of all bumps, and what they do to the colour. */
    const bump = vec3(0).toVar()
    const tone = relief.z.mul(0.08).toVar()
    const pool = float(0).toVar()
    const plate = float(0).toVar()
    const cold = this.isDesert ? float(0) : whiteOf(own).toVar()

    // The wide bumps, weaker on steep land where they are drawn out
    const strong = mix(0.8, this.dunes.x, grains).sub(wet.mul(0.5)).mul(up.y.mul(up.y))
    const wide = relief.xy.mul(SLOPES).mul(strong)
    bump.assign(vec3(wide.x, 0, wide.y))
    // On a wall they are as strong as on flat land
    If(isWall, () => {
      const { right, below } = wall
      const whole = up.y.smoothstep(...FULL).oneMinus()
      const much = mix(0.8, this.dunes.x, grains).mul(mix(up.y.mul(up.y), 1, whole))
      bump.assign(right.mul(relief.x).add(below.mul(relief.y)).mul(SLOPES).mul(much))
    })

    If(grains.greaterThan(0.02), () => {
      // Ripples only lie on flat dry sand. Snow has hardly any
      const flat = up.y.smoothstep(0.93, 0.985).mul(grains).mul(cold.mul(-0.8).add(1))
      const ripples = this.look(SAND, place, slope)
      // And where nothing else is painted
      const even = relief.xy.length().smoothstep(0.15, 0.5).oneMinus()
      const all = ripples.xy
        .mul(STEEPEST * 0.55)
        .mul(flat)
        .mul(even.max(this.dunes.y))
      bump.addAssign(vec3(all.x, 0, all.y))
      tone.addAssign(ripples.z.mul(flat).mul(0.04).add(ripples.w.mul(grains).mul(0.035)))
    })
    const soil = grains.add(rock).oneMinus().clamp(0, 1).toVar()
    If(soil.mul(wet).greaterThan(0.02), () => {
      // Water of a swamp stands between clods
      const clods = this.look(SOIL, place, slope)
      pool.assign(clods.z.add(relief.z.mul(0.5)).smoothstep(-0.03, 0.03).oneMinus().mul(wet))
    })
    const lava = lavaOf(rock, wet).toVar()
    If(lava.greaterThan(0.02), () => {
      const crust = this.look(CRUST, place, slope)
      const all = crust.xy.mul(STEEPEST * 0.5).mul(lava)
      bump.addAssign(vec3(all.x, 0, all.y))
      plate.assign(crust.w)
    })
    const stone = rock.sub(lava).toVar()
    // Dark joints are a little darker still
    const joints = stone.mul(JOINTS[0]).add(soil.mul(JOINTS[1])).toVar()
    If(joints.greaterThan(0), () => {
      const usual = toLight(texture(this.colour.texture, place.div(MAP)).level(float(0)).rgb)
      const sum = vec3(0.3, 0.6, 0.1)
      const beside = dot(own, sum)
        .div(prints.pow(2.2))
        .div(dot(usual, sum).max(0.004))
        .sub(1)
        .clamp(-0.5, 0.5)
      tone.addAssign(beside.mul(joints))
    })
    // What is painted light stands out, one step for each painted texel
    const large = seenAlone(slope).toVar()
    const coarse = soil
      .mul(PAINTED[0])
      .add(stone.mul(PAINTED[1]))
      .add(grains.mul(cold.oneMinus()).mul(PAINTED[2]))
      .mul(large)
      .toVar()
    bump.addAssign(wall.rises.mul(coarse).mul(wall.much))
    coarse.mulAssign(wall.much.oneMinus())
    If(coarse.greaterThan(0.02), () => {
      const high = (x: number, y: number) => painted(place.add(vec2(x, y).div(FINE)))
      const here = (bright ?? high(0, 0)).toVar()
      const rises = vec2(high(1, 0), high(0, 1)).sub(here).div(here.add(0.1)).clamp(-0.5, 0.5)
      const all = rises.mul(coarse).toVar()
      bump.addAssign(vec3(all.x, 0, all.y))
    })
    bump.assign(mix(bump, heaped, broken))
    const soft = pool.mul(0.95).max(strand.mul(0.85)).oneMinus()
    const normal = normalize(calmed(up).sub(bump.mul(land).mul(soft))).toVar()
    const small = texelsOf(slope).mul(1.4).log2().floor().clamp(0, 3).exp2().toVar()
    const grain = place.mul(FINE).div(small).floor().mul(small).add(0.5).div(FINE).toVar()
    const fine = texelsOf(slope).smoothstep(1.5, 4).oneMinus().toVar()
    /** The slopes of the bumps alone, without that of the land. */
    const ripples = bump.xz.mul(soft).negate().toVar()
    const spots = { place, large, fine, grain, ripples }
    return {
      normal,
      level: up.y,
      land: up,
      height: wall.place.y.negate(),
      made,
      tone,
      cold,
      strand,
      film,
      pool,
      plate,
      broken,
      earth,
      ...spots,
    }
  }

  /**
   * Earth from under the ground at this place, in cells, as it clings to a wall. `along`: the place on the wall. With
   * the slopes of its clods, and how high they are.
   */
  heap(
    place: Node<'vec2'>,
    along: Node<'vec2'>,
    slope: Slope
  ): { colour: Node<'vec3'>; slopes: Node<'vec2'>; rough: Node<'float'> } {
    const here = texture(this.colour.texture, place.div(MAP)).level(float(0)).toVar()
    const clods = this.look(SOIL, along, slope)
    const large = this.look(SOIL, along.mul(0.5), slope)
    const rough = clods.z.mul(0.5).add(large.z).toVar()
    const own = toLight(here.rgb).toVar()
    const luck = this.luckAt(along).z.mul(seenAlone(slope)).mul(0.22).add(1)
    return {
      colour: earthOf(own, rough).mul(luck),
      slopes: clods.xy.mul(0.9).add(large.xy.mul(0.8)),
      rough,
    }
  }

  /** Fresh earth: clods with dark gaps, a low bank around it, and a hollow in the middle. `heaped`: its slopes. */
  private breaks(
    place: Node<'vec2'>,
    slope: Slope,
    painted: Node<'vec3'>,
    relief: Node<'vec4'>,
    broken: VarNode<'float', Node<'float'>>,
    earth: VarNode<'vec3', Node<'vec3'>>,
    heaped: VarNode<'vec3', Node<'vec3'>>
  ): void {
    const read = (x: number, y: number) =>
      texture(this.colour.texture, place.add(vec2(x, y)).div(MAP)).level(float(0))
    const here = read(0, 0).toVar()
    const deep = here.a.oneMinus().toVar()
    If(deep.greaterThan(0.004), () => {
      const clods = this.look(SOIL, place, slope)
      const large = this.look(SOIL, place.mul(0.5), slope)
      const rough = clods.z.mul(0.5).add(large.z).toVar()
      broken.assign(smoothstep(0.3, 0.5, deep.add(rough.mul(0.4)).add(relief.z.mul(0.15))))
      // Down to the middle, up to a bank near the border
      const falls = vec2(read(-0.3, 0).a.sub(read(0.3, 0).a), read(0, -0.3).a.sub(read(0, 0.3).a))
      const bank = deep.smoothstep(0.35, 0.75).mul(-2.2).add(0.8)
      const slopes = falls.mul(bank).add(clods.xy.mul(1.7)).add(large.xy.mul(1.5))
      heaped.assign(vec3(slopes.x, 0, slopes.y))
      const own = toLight(here.rgb)
      // Each texel stays a little brighter or darker than those around it
      const sum = vec3(0.3, 0.6, 0.1)
      const grain = dot(painted, sum).div(dot(own, sum).max(0.004)).clamp(0.5, 1.6)
      const luck = this.luckAt(place).z.mul(seenAlone(slope)).mul(0.22).add(1)
      earth.assign(earthOf(own, rough).mul(grain).mul(luck).mul(deep.mul(-0.25).add(1.2)))
    })
  }

  /**
   * How bright a texel of the land flashes that sends the sun into the eye, 0 for most: single ones, in groups
   * where the ground itself looks toward the sun. `place` is the middle of the texel in cells, `half` the
   * middle between the ways to the sun and to the eye, `share` how much there is of it, 0 to 1. `turn`, in
   * radians, turns every grain, each at a speed of its own, so on water others flash all the time.
   */
  glitter(
    place: Node<'vec2'>,
    normal: Node<'vec3'>,
    half: Node<'vec3'>,
    share: Node<'float'>,
    turn?: Node<'float'>
  ): Node<'float'> {
    const side = half.xz.div(half.y.max(0.1)).sub(normal.xz.div(normal.y)).toVar()
    const most = dot(side, side).smoothstep(0.02, 0.16).oneMinus().mul(share).toVar()
    const bright = float(0).toVar()
    If(most.greaterThan(0.02), () => {
      const luck = signed(
        texture(this.details, place.div(TILE)).depth(int(CHANCE)).level(float(0))
      ).toVar()
      const lies = luck.xy.toVar()
      if (turn) {
        const angle = turn.mul(luck.z.add(1.5)).toVar()
        const [s, c] = [sin(angle), cos(angle)]
        lies.assign(vec2(luck.x.mul(c).sub(luck.y.mul(s)), luck.x.mul(s).add(luck.y.mul(c))))
      }
      const off = side.sub(lies)
      const flash = dot(off, off)
        .div(NARROW * NARROW)
        .oneMinus()
        .max(0)
      bright.assign(flash.mul(luck.z.mul(0.5).add(0.5)).mul(most))
    })
    return bright
  }

  /** Light of the crystals of snow: many everywhere, and more where the ground looks toward the sun. */
  private sparkle(grain: Node<'vec2'>, side: Node<'vec2'>, share: Node<'float'>): Node<'vec3'> {
    const luck = this.luckAt(grain).toVar()
    const toward = dot(side, side).smoothstep(0.02, 0.4).oneMinus()
    const rare = mix(RARE[0], RARE[1], toward).toVar()
    const off = side.sub(luck.xy).div(FACETS).add(0.5).fract().sub(0.5).mul(FACETS).toVar()
    const flash = dot(off, off)
      .div(WIDE_FLASH * WIDE_FLASH)
      .oneMinus()
      .max(0)
    const own = luck.z.mul(0.5).add(0.5).sub(rare).max(0).div(rare.oneMinus())
    // A crystal of ice splits the light: a little bluer or redder, by how it lies
    const hue = vec3(luck.x, luck.y.mul(0.4), luck.x.negate().add(0.1)).mul(1.6).clamp(-0.45, 0.45)
    return hue.add(1).mul(5).mul(flash.mul(own).mul(share))
  }

  /**
   * How much a grain of sand glints, 0 to 1, and how golden: only where the ground catches the sun for the eye, so
   * they lie in thin bands along ripples and dunes. `side`: how far the ground looks away from that, as a slope.
   * `share`: how much sun comes there.
   */
  private glint(
    grain: Node<'vec2'>,
    side: Node<'vec2'>,
    share: Node<'float'>,
    slope: Node<'vec2'>
  ): Node<'vec2'> {
    const { thin, lean, from, shore, faint } = GLINTS
    const found = vec2(0).toVar()
    If(share.greaterThan(0.02), () => {
      const luck = this.luckAt(grain).toVar()
      const chance = luck.z.mul(0.5).add(0.5).toVar()
      If(dot(side, side).lessThan(0.2), () => {
        const off = side.sub(luck.xy.mul(lean)).toVar()
        const band = dot(off, off)
          .add(1)
          .pow(-thin / 2)
        const least = this.isDesert ? from : 1 - (1 - from) * shore
        const own = chance
          .sub(least)
          .max(0)
          .div(1 - least)
          .toVar()
        const strong = select(
          own.greaterThan(0),
          own
            .pow(14)
            .mul(1 - faint)
            .add(faint),
          0
        )
        found.assign(vec2(band.mul(strong).mul(share), own))
      })
      // The sides of ripples that lie toward the sun catch some of it in every view, most of all against the light
      const { tilts, less, desert, strength } = RIPPLES
      const rippled = share.mul(this.isDesert ? desert : 1).toVar()
      If(rippled.greaterThan(0.02).and(chance.greaterThan(less)), () => {
        const to = side.add(slope).toVar()
        const far = to.length().max(0.001).toVar()
        const tilt = dot(slope.add(luck.xy.mul(0.04)), to.div(far))
        const band = tilt.smoothstep(tilts[0], tilts[1]).mul(exp(far.mul(-0.9)))
        const own = chance
          .sub(less)
          .div(1 - less)
          .toVar()
        const strong = own.pow(5).mul(0.75).add(0.25)
        const more = band.mul(strong).mul(rippled).mul(strength).min(1).toVar()
        If(more.greaterThan(found.x), () => void found.assign(vec2(more, own)))
      })
    })
    return found
  }

  /** How a grain lies, to the right and down, and how bright it is. */
  private luckAt(grain: Node<'vec2'>): Node<'vec4'> {
    return signed(texture(this.details, grain.div(TILE)).depth(int(CHANCE)).level(float(0)))
  }

  /** Thick bubbles grow in the water of a swamp and burst, each in whole texels. `still`: its light without them. */
  private bubbling(
    place: Node<'vec2'>,
    pool: Node<'float'>,
    still: Node<'vec3'>,
    own: Node<'vec3'>,
    light: Node<'vec3'>,
    sunny: Node<'float'>
  ): Node<'vec3'> {
    const { room, slow, few, wide } = BUBBLES
    const texel = place.mul(FINE).toVar()
    const home = texel.div(room).floor().toVar()
    const luck = signed(
      texture(this.details, home.add(0.5).div(SIDE)).depth(int(CHANCE)).level(float(0))
    ).toVar()
    const life = this.turn.div(slow).add(luck.x.mul(7)).fract().toVar()
    const from = texel.sub(home.add(0.5).mul(room)).toVar()
    const far = from.length().toVar()
    const size = life.div(0.9).min(1).sqrt().mul(wide).toVar()
    const isThere = luck.z.greaterThan(few).and(pool.greaterThan(0.4)).and(far.lessThan(size))
    const high = size.mul(size).sub(far.mul(far)).max(0).sqrt()
    const facing = dot(normalize(vec3(from.x, high.add(0.3), from.y)), this.air.toSun)
      .max(0)
      .toVar()
    const skin = own
      .mul(light)
      .mul(facing.mul(1.1).add(0.35))
      .add(this.air.light.mul(facing.pow(30)).mul(sunny).mul(0.7))
    // At its end only a ring is left
    const ring = far.greaterThan(size.sub(1)).select(own.mul(light).mul(0.9), still)
    return isThere.select(life.lessThan(0.9).select(skin, ring), still)
  }

  /**
   * Light that comes back from this ground, and how much of it shines. `light` is all that falls on it,
   * `own` its colour, and `eye` the way from the eye to it.
   */
  shown(
    painted: Node<'vec3'>,
    light: Node<'vec3'>,
    ground: Ground,
    eye: Node<'vec3'>,
    dense: Node<'float'>
  ): Node<'vec4'> {
    const { air } = this
    const { normal, made, tone, cold, strand, film, pool, plate, place, large, broken } = ground
    const { x: grains, y: plants, z: rock, w: wet } = made
    const own = mix(painted, ground.earth, broken).toVar()
    // What of the light is the sun: nothing glitters in the shadow
    const sky = mix(air.below.y, air.above.y, normal.y.mul(0.5).add(0.5))
    const sunny = light.y.sub(sky).div(air.light.y).clamp(0, 1).toVar()
    const toEye = normalize(eye).negate().toVar()
    const half = normalize(air.toSun.add(toEye)).toVar()
    // It is darker under grass
    const deep = tone.add(1).sub(plants.mul(dense).mul(0.2))
    const seen = own.mul(light).mul(deep).toVar()
    const facing = dot(normal, half).max(0).toVar()
    const shine = float(0).toVar()

    const white = grains.mul(cold).toVar()
    const snows = () => {
      // Light goes into snow and comes out beside: it runs softly around every bump, and the shade is blue
      const side = dot(normal, air.toSun).toVar()
      const comes = sunny.div(side.max(0.1)).clamp(0, 1)
      const inside = side.add(0.6).div(1.6).max(0).sub(side.max(0))
      const glow = own
        .mul(air.light)
        .mul(comes)
        .mul(inside)
        .mul(vec3(0.75, 0.92, 1.15))
      const shade = sunny.div(air.toSun.y).oneMinus().clamp(0, 1).sub(tone.mul(4)).clamp(0, 1)
      const snowy = seen.add(glow).mul(mix(vec3(1.15), vec3(0.88, 1.02, 1.28), shade))
      seen.assign(mix(seen, snowy, white))
    }
    if (!this.isDesert) If(white.greaterThan(0.02), snows)

    // Sand and snow glitter, but only where they are dry
    const side = half.xz.div(half.y.max(0.1)).sub(normal.xz.div(normal.y)).toVar()
    const dry = sunny.mul(grains).mul(strand.oneMinus()).toVar()
    const flash = vec3(0).toVar()
    if (!this.isDesert) {
      If(dry.mul(cold).greaterThan(0.02), () => {
        flash.assign(this.sparkle(ground.grain, side, dry.mul(cold)))
      })
    }
    seen.addAssign(air.light.mul(flash))
    shine.assign(flash.g.mul(0.02))
    // Sand does it neither in the shade nor at night or in rain
    const sun = sunny.div(air.toSun.y.max(0.1)).smoothstep(0.35, 0.8)
    const comes = sun
      .mul(
        (this.isDesert ? grains : grains.mul(dot(own, vec3(0.3, 0.6, 0.1)).smoothstep(0.14, 0.3)))
          .mul(strand.oneMinus())
          .mul(cold.oneMinus())
      )
      .mul(air.night.mul(0.9).oneMinus())
      .mul((this.weather?.wet ?? float(0)).oneMinus())
      .mul(ground.fine)
    const glint = this.glint(
      select(large.greaterThan(0.5), place, ground.grain),
      side,
      comes,
      this.isDesert ? normal.xz.div(normal.y) : ground.ripples
    ).toVar()
    seen.assign(
      mix(
        seen,
        mix(AMBER, GOLD, glint.y)
          .mul(this.isDesert ? GLOWS : SHORE_GLOWS)
          .mul(air.light),
        glint.x
      )
    )
    If(strand.greaterThan(0.02), () => {
      // Wet sand is dark and smooth, and its colour is stronger. The sun is a wide soft sheen on it
      const strong = own
        .div(max(own.r, own.g, own.b).max(0.001))
        .mul(0.5)
        .add(0.5)
      const wetSand = seen
        .mul(strong)
        .mul(0.52)
        .add(air.light.mul(facing.pow(26)).mul(sunny).mul(0.05))
      const before = seen.toVar()
      seen.assign(mix(before, wetSand, strand))
      // The film shows the sky at the horizon, hardly from above and more at a flat angle, and is never
      // brighter than dry sand. Some of its texels send the sun into the eye
      const share = toEye.y.oneMinus().pow(3).mul(0.6).add(0.03).mul(film).mul(SHEEN)
      const shown = (SHEEN ? mix(seen, mix(air.low, air.haze, 0.5), share) : seen).toVar()
      const sum = vec3(0.3, 0.6, 0.1)
      seen.assign(shown.mul(dot(before, sum).div(dot(shown, sum).max(0.001)).min(1)))
      if (!SHEEN) return
      const many = film
        .mul(sunny)
        .mul(large)
        .mul(0.8 * SHEEN)
      seen.addAssign(GOLDEN.mul(air.light).mul(this.glitter(place, normal, half, many)))
    })
    If(rock.greaterThan(0.02), () => {
      const dull = own.mul(facing.pow(18)).mul(rock.mul(wet.oneMinus())).mul(0.45)
      seen.addAssign(dull.mul(air.light).mul(sunny))
    })
    If(wet.greaterThan(0.02), () => {
      // Swamp: mud that gleams, and still water between it
      const mirror = toEye.y.oneMinus().pow(3).mul(0.4).add(0.06).mul(pool)
      const gleam = mix(facing.pow(40).mul(0.12), facing.pow(400).mul(2), pool).mul(sunny)
      const mud = mix(seen.mul(0.62), seen.mul(0.3), pool)
      const still = mix(mud, air.middle.add(own).mul(0.6), mirror).add(air.light.mul(gleam))
      const swamp = this.bubbling(place, pool, still, own, light, sunny)
      // Lava: a crust that is dark and rough, more of it where it is cooler, and light from the cracks
      const heat = own.r.mul(0.6).add(own.g.mul(0.7)).toVar()
      const from = mix(-0.5, 1, heat.smoothstep(0.02, 0.7))
      const covered = smoothstep(from, from.add(0.35), plate).mul(0.88).toVar()
      const glows = vec3(0.85, 0.13, 0.01)
        .mul(plate.smoothstep(-1, -0.5).oneMinus())
        .mul(heat.smoothstep(0.015, 0.1))
      const molten = max(own.mul(LAVA_LIGHT), glows).toVar()
      const crust = own.mul(0.16).add(0.012).mul(light)
      const lava = mix(molten, crust, covered)
      const much = lavaOf(rock, wet).toVar()
      seen.assign(mix(seen, mix(swamp, lava, much.div(wet)), wet))
      const hot = heat.mul(covered.oneMinus()).mul(much)
      shine.addAssign(hot.mul(LAVA_GLOW))
    })
    if (this.weather) {
      const bare = wet.max(strand).oneMinus()
      const there = {
        seen,
        place,
        up: ground.level,
        plants,
        light,
        normal,
        tone,
        bare,
        white,
        toEye,
        half,
        sunny,
        height: ground.height,
        land: ground.land,
        gust: (at: Node<'vec2'>) => this.gust(at),
        fine: ground.fine,
        noise: this.bays,
      }
      weathered(this.weather, air, there)
    }
    return vec4(seen, shine)
  }
}

/**
 * How squares lie on the land: on its map, and on steep land on the wall itself, seen from its own side, with the
 * height as the way down. `face`: the place there, in cells. `onMap`: from there back to the map.
 */
function faceOf(cells: Node<'vec2'>, height: Node<'float'>, up: Node<'vec3'>) {
  const isSteep = up.y.lessThan(WALL).toVar()
  const isAcross = up.x.abs().greaterThan(up.z.abs()).toVar()
  const low = height.div(-WIDE).toVar()
  const aside = select(isAcross, cells.y, cells.x).toVar()
  const face = select(isSteep, vec2(aside, low), cells).toVar()
  /** How much lower the land gets for each cell to the right and down. */
  const falls = up.xz.div(up.y).toVar()
  const onMap = (place: Node<'vec2'>): Node<'vec2'> => {
    const [along, down] = [place.x.sub(aside), place.y.sub(low)]
    const right = cells.x.add(down.sub(along.mul(falls.y)).div(steepest(falls.x)))
    const below = cells.y.add(down.sub(along.mul(falls.x)).div(steepest(falls.y)))
    const wall = select(isAcross, vec2(right, place.x), vec2(place.x, below))
    return select(isSteep, wall, place)
  }
  return { face, onMap }
}

/**
 * How much of the ground is lava. It is all rock and all water, and rock is nearly always beside it. Between two
 * texels a sum paints none at the edge of a swamp on rock, where a product would leave a red trace.
 */
const lavaOf = (rock: Node<'float'>, wet: Node<'float'>) => rock.add(wet).sub(1).clamp(0, 1)

/** `Materials.plain`, before it is of length 1. */
const calmed = (up: Node<'vec3'>) => {
  const has = up.x.add(up.z).div(up.y).abs().min(1).mul(0.6)
  return up.mul(vec3(has.oneMinus(), 1, has.oneMinus()))
}

/** The colour of earth from under this ground, with dark gaps between its clods. `rough`: how high they are. */
const earthOf = (own: Node<'vec3'>, rough: Node<'float'>): Node<'vec3'> =>
  mix(vec3(0.115, 0.06, 0.028), own.mul(vec3(0.75, 0.62, 0.5)), 0.4).mul(
    rough.smoothstep(-0.4, 0.3).mul(0.95).add(0.3)
  )

/** 1 where texels are large enough on the screen to flash one by one, 0 where they are not. `slope`: of cells. */
export const seenAlone = (slope: Slope): Node<'float'> =>
  texelsOf(slope)
    .smoothstep(...TINY)
    .oneMinus()

/** Texels of the land that a pixel covers. */
const texelsOf = ({ across, down }: Slope): Node<'float'> =>
  across.length().max(down.length()).mul(FINE)

/** 1 for bright ground with hardly any colour, as light: that is snow, but not in a desert. */
const whiteOf = (colour: Node<'vec3'>) => {
  const most = max(colour.r, colour.g, colour.b).toVar()
  const least = min(colour.r, colour.g, colour.b)
  const strong = most.sub(least).div(most.max(0.01))
  return strong.smoothstep(0.2, 0.42).oneMinus().mul(most.smoothstep(0.1, 0.25))
}

/** A read of bytes around 128, as -1 to 1. */
const signed = (read: Node<'vec4'>): Node<'vec4'> => read.mul(255).sub(128).div(127)

const WORKER = new URL('./details-worker.ts', import.meta.url)
export const detailsFile = (): Promise<void> => arrived(WORKER.href)
/** The pictures of `details.ts`, painted once for all missions. */
const pictures = late(async () => {
  await detailsFile()
  const worker = new Worker(WORKER, { type: 'module' })
  try {
    return await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
      worker.addEventListener('message', ({ data }) => resolve(data))
      worker.addEventListener('error', ({ message }) => reject(new Error(message)))
    })
  } finally {
    worker.terminate()
  }
})

/**
 * The relief of a landscape from its detail (`disp0`), as bytes around 128: the slope to the right and
 * down, and the height compared with its surroundings. The fourth number is that of patches.ts.
 */
export function paintRelief(detail: Uint8Array, out: Uint8Array): void {
  const at = (x: number, y: number) =>
    (detail[((y & (RELIEF - 1)) << 8) + (x & (RELIEF - 1))]! << 24) >> 24
  const slopes = new Float32Array(2 * RELIEF * RELIEF)
  let sum = 0
  for (let i = 0; i < RELIEF * RELIEF; i++) {
    const [x, y] = [i & (RELIEF - 1), i >> 8]
    // The fine change from texel to texel, and the wide one
    const right = (at(x + 1, y) - at(x - 1, y)) / 4 + (at(x + 4, y) - at(x - 4, y)) / 8
    const below = (at(x, y + 1) - at(x, y - 1)) / 4 + (at(x, y + 4) - at(x, y - 4)) / 8
    slopes[2 * i] = right
    slopes[2 * i + 1] = below
    sum += right * right + below * below
    let around = 0
    for (const far of [-6, 6]) around += at(x + far, y) + at(x, y + far)
    out[4 * i + 2] = byteOf((at(x, y) - around / 4) / 128)
  }
  const usual = Math.sqrt(sum / (2 * RELIEF * RELIEF)) || 1
  const wanders = patches()
  for (let i = 0; i < RELIEF * RELIEF; i++) {
    out[4 * i] = byteOf((slopes[2 * i]! / usual) * (UNEVEN / SLOPES))
    out[4 * i + 1] = byteOf((slopes[2 * i + 1]! / usual) * (UNEVEN / SLOPES))
    out[4 * i + 3] = byteOf(2 * wanders[i]!)
  }
}

const placeOf = (column: number, row: number) => (row & (MAP - 1)) * MAP + (column & (MAP - 1))
const beside = (cell: number, x: number, y: number) =>
  placeOf((cell & (MAP - 1)) + x, (cell >> 7) + y)
