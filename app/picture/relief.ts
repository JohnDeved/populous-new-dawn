/**
 * The land finer than its files: the original's formula for a tile (004bf860), worked out for each
 * pixel of the screen. Heights, darkness, cliffs and fog run between the corners of a cell as they
 * do there. The detail is enlarged along its edges, and where it ends grain made of itself goes on.
 */
import {
  clamp,
  dot,
  float,
  floor,
  If,
  int,
  max,
  ivec2,
  mix,
  mod,
  select,
  smoothstep,
  texture,
  texture3D,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  Data3DTexture,
  DataTexture,
  FloatType,
  LinearFilter,
  type Node,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { arrived } from '../late.ts'
import {
  BESIDE,
  BY_SEA,
  CALMER,
  CLIFF_ROW,
  CLIMBS,
  DAMPED,
  DAZZLING,
  DRY,
  FINE,
  FOOT,
  FOOT_ROWS,
  FRAYED,
  GROUND_ROW,
  MARKED,
  MOST_MARKS,
  type Painter,
  RAGGED,
  RIM,
  SANDY,
  SEA,
  SEEN_ROW,
  WALL,
  WANDER,
  WIDE,
  WITHIN,
  LAVA,
} from './bake.ts'
import { CellTexture } from './cells.ts'
import type { Colours } from './colours.ts'
import { crisp, Slope, withCopies } from './crisp.ts'
import { CLIFFS, FINER, HEIGHTS, RELIEF, TABLE } from './finer.ts'
import type { Answer, Order } from './finer-worker.ts'
import { MAP } from './ground.ts'
import type { Wall } from './hd/walls.ts'
import { eachRun } from './tiles.ts'

/** Clean squares are so many along each side of a cell. */
export const SQUARES = 64
/** Texels of the detail along each side of a cell, and where its first value lies among them. */
const [TEXELS, FIRST] = [FINE * FINER, FINER / 2 - 0.5]
/** Steps of darkness and rows of height that the grain makes. Heights near the sea have less. */
const GRAIN = { dark: 10, row: 16, from: 60, to: 210 }
/** The original's lava has a border at each step of its table. Ours follows the detail, up to so far. */
const UNEVEN = 60
/** Footprints are so much brighter than the original's, or they would be lost in the finer detail. */
const CLEARER = 1.25
/**
 * Each corner has its fog, its sand and how steep the land is there in one number: fog up to this, then so many
 * steps of steepness up to the most, and sand in such steps from the least on.
 */
const PACK = { fog: 64, steeps: 16, most: 1.2, step: 500, least: -10 }
/** For 2D-HD: how much brighter sand gets for each step of darkness, and that much its grains differ. */
const [LIT, UNLIKE] = [-0.0036, 0.05]
/** The grain's own steps in its texture, see GRAIN in finer.ts. */
const STEP = 50 / 255

export class Relief {
  /** Land only looks finer when all of it is there. */
  ready = false
  private readonly detail = withCopies(detailTexture(new Uint8Array(4 * RELIEF * RELIEF), RELIEF))
  private readonly colours = new Data3DTexture(
    new Uint8Array(4 * TABLE.dark * TABLE.height * TABLE.cliff),
    TABLE.dark,
    TABLE.height,
    TABLE.cliff
  )
  /** Row, darkness and cliff of each corner, and its fog, steepness and sand, see PACK. */
  private readonly corners = new DataTexture(
    new Float32Array(4 * MAP * MAP),
    MAP,
    MAP,
    RGBAFormat,
    FloatType
  )
  private marks: CellTexture | undefined
  /** What is left of a colour in the fog, and what a footprint adds. */
  private readonly fog = uniform(new Vector3())
  private readonly trodden = uniform(new Vector3())
  /** For 2D-HD, see `Painter.shore`: the row of the shore, the first row that is land, and its sand. */
  private readonly shore = uniform(new Vector2())
  private readonly sand = uniform(new Vector3())
  private readonly desert = uniform(0)
  private version = -1
  private bank = ''
  private readonly renderer: WebGPURenderer
  private readonly bytes = new Uint8Array(MAP * FINE * FINE)

  constructor(renderer: WebGPURenderer) {
    this.renderer = renderer
    this.colours.magFilter = this.colours.minFilter = LinearFilter
    this.colours.unpackAlignment = 4
  }

  /** Takes the tables of the landscape. It takes a while the first time. */
  async load(colours: Colours): Promise<void> {
    const { bank } = colours
    if (this.ready && bank === this.bank) return
    this.ready = false
    this.bank = bank
    const fades = colours.file('fade0')
    this.fog.value.fromArray(changeOf(colours.palette, fades, 0))
    this.trodden.value
      .fromArray(changeOf(colours.palette, fades, SEEN_ROW + MOST_MARKS))
      .subScalar(1)
      .multiplyScalar(CLEARER)
    const { buffer, byteOffset, length } = colours.file('disp0')
    const { relief, colours: table } = await finer({
      land: [
        new Int8Array(buffer, byteOffset, length),
        colours.file('bigf0'),
        colours.file('cliff0'),
        colours.palette,
      ],
    })
    this.detail.image.data = relief!
    this.colours.image.data = table!
    this.detail.needsUpdate = this.colours.needsUpdate = true
    this.ready = true
  }

  /** What has changed on the map. Footprints of no more than `most` cells. `also` is told of them. */
  update(painter: Painter, most: number, also?: (cell: number, run: number) => void): void {
    if (!this.marks) {
      this.marks = new CellTexture(this.renderer, FINE, 1, true)
      painter.addAll()
      most = Infinity
    }
    if (painter.version !== this.version) {
      this.version = painter.version
      const corners = this.corners.image.data as Float32Array
      painter.corners(corners)
      const { shore, isFlat, isDesert } = painter
      for (let i = 0; i < corners.length / 4; i++) {
        const sand = isFlat ? painter.sandAt(i) : PACK.least
        const steps = Math.round((sand - PACK.least) * PACK.step)
        const steep = isFlat ? Math.min(painter.steepAt(i) / PACK.most, 1) : 0
        const steeps = Math.round(steep * (PACK.steeps - 1))
        corners[4 * i + 3] = steps * PACK.steeps + steeps + corners[4 * i + 3]! / PACK.fog
      }
      this.shore.value.set(shore.row, shore.land)
      this.sand.value.fromArray(shore.sand).divideScalar(255)
      this.desert.value = Number(isDesert)
      this.corners.needsUpdate = true
    }
    const { bytes, marks } = this
    eachRun(painter, most, (cell, run) => {
      const width = run * FINE
      for (let i = 0; i < run; i++) painter.paintMarks(cell + i, bytes, i * FINE, width)
      marks.write((cell % MAP) * FINE, Math.floor(cell / MAP) * FINE, width, FINE, bytes)
      also?.(cell, run)
    })
  }

  /** Nobody looks at it any more. */
  rest(): void {
    this.marks?.dispose()
    this.marks = undefined
    this.version = -1
  }

  /**
   * Colour at a place of the map, in cells. `sea`: the cell is open sea, which has no height and no
   * shadows. `pixels`: in clean squares.
   */
  colour(given: Node<'vec2'>, sea: Node<'bool'>, pixels: Node<'bool'> | boolean): Node<'vec3'> {
    return this.look(given, sea, pixels).rgb
  }

  /**
   * For 2D-HD, with a calm line of water and a beach as `Painter.shored` has them. The opacity is 0 for water and
   * 1 for land. `wander` moves the border of the sand, see patches.ts. `met`: the place that is seen there. The detail of a
   * `wall` lies on its side, see walls.ts.
   */
  coast(
    given: Node<'vec2'>,
    sea: Node<'bool'>,
    pixels: boolean,
    wander: (place: Node<'vec2'>) => Node<'vec2'>,
    met: Node<'vec2'> | undefined,
    wall: Wall
  ): Node<'vec4'> {
    return this.look(given, sea, pixels, wander, met, wall)
  }

  private look(
    given: Node<'vec2'>,
    sea: Node<'bool'>,
    pixels: Node<'bool'> | boolean,
    wander?: (place: Node<'vec2'>) => Node<'vec2'>,
    met?: Node<'vec2'>,
    wall?: Wall
  ): Node<'vec4'> {
    const { corners, colours, fog, trodden, shore } = this
    const slope = new Slope(given)
    const squares = crisp(given.mul(SQUARES)).div(SQUARES)
    const at = (
      met ??
      (typeof pixels === 'boolean' ? (pixels ? squares : given) : select(pixels, squares, given))
    ).toVar()
    const cell = floor(at).toVar()
    const part = at.sub(cell).toVar()
    const corner = (x: number, y: number) => {
      const { x: column, y: row } = mod(cell.add(vec2(x, y)), MAP)
      const read = textureLoad(corners, ivec2(int(column.add(0.5)), int(row.add(0.5)))).toVar()
      const land = vec4(read.xyz, read.w.fract().mul(PACK.fog))
      const steeps = read.w.floor().mod(PACK.steeps).toVar()
      const sand = read.w
        .floor()
        .sub(steeps)
        .div(PACK.steeps * PACK.step)
        .add(PACK.least)
      const above = read.x.sub(select(read.z.greaterThan(0), CLIFF_ROW, GROUND_ROW)).toVar()
      return { land, sand, steep: steeps.mul(PACK.most / (PACK.steeps - 1)), above }
    }
    const [a, b, c, d] = [corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1)]
    const land = mix(mix(a.land, b.land, part.x), mix(c.land, d.land, part.x), part.y)
    const {
      x: height,
      y: dark,
      z: cliff,
      w: seen,
    } = select(sea, vec4(SEA.row, SEA.dark, 0, SEEN_ROW), land).toVar()
    if (wall) If(cliff.greaterThanEqual(LAVA - 1), () => void wall.much.assign(0))
    const side = (wall ? select(wall.much.greaterThan(0.5), wall.from, at) : at).toVar()
    const place = side.mul(TEXELS).sub(FIRST).div(RELIEF)
    const share = TEXELS / RELIEF
    const moves = (map: Node<'vec2'>, own: Node<'vec3'>, way: Node<'vec2'>) =>
      select(wall!.much.greaterThan(0.5), way.mul(own.length()), map)
    const [across, down] = wall
      ? [moves(slope.across, wall.across, vec2(1, 0)), moves(slope.down, wall.down, vec2(0, 1))]
      : [slope.across, slope.down]
    const found = texture(this.detail, place)
      .grad(across.mul(share), down.mul(share))
      .sub(128 / 255)
      .toVar()
    // As in `Painter`
    const strength = select(sea, SEA.strength, clamp(height.mul(3).sub(64), 320, 1024))
    const uneven = clamp(height.sub(GRAIN.from).div(GRAIN.to - GRAIN.from), 0, 1)
    const rise = strength
      .mul(255 / 1024)
      .mul(found.x)
      .toVar()
    const row = height
      .add(rise)
      .add(found.w.mul(GRAIN.row / STEP).mul(uneven))
      .toVar()
    const sandy = mix(mix(a.sand, b.sand, part.x), mix(c.sand, d.sand, part.x), part.y).toVar()
    // Lava keeps its glow to the edge
    const isBySea = sandy.greaterThan(SANDY - BY_SEA).and(cliff.lessThan(LAVA))
    const line = height.add(rise.mul(CALMER)).toVar()
    const isWater = line.lessThan(shore.x)
    if (wander)
      row.assign(
        select(isWater, line.min(shore.y.sub(1)), row.max(shore.y.add(select(isBySea, DRY, 0))))
      )
    const shade = dark
      .add(select(sea, 0, found.y.mul(255)))
      .add(found.z.mul(GRAIN.dark / STEP))
      .clamp(0, 255)
    const colour = texture3D(
      colours,
      vec3(
        shade.add(0.5).div(256),
        row.add(0.5).div(HEIGHTS),
        cliff
          .add(found.x.mul(cliff.min(UNEVEN)))
          .div(4 * CLIFFS)
          .add(0.5)
          .div(TABLE.cliff)
      )
    )
      .level(float(0))
      .rgb.toVar()
    const marks = texture(this.marks!.texture, at.div(MAP)).grad(
      slope.across.div(MAP),
      slope.down.div(MAP)
    ).x
    const walked = marks.mul(255 / MARKED / MOST_MARKS).toVar()
    const path = trodden.mul(walked).add(1)
    const clear = mix(fog, vec3(1), seen.div(SEEN_ROW))
    if (!wander) return vec4(colour.mul(clear).mul(path).min(1), 1)

    // As `sandLeft`: bays, tongues and islands of sand, that lies low where the land is steep
    const { x: moved, y: fray } = wander(side).toVar()
    const high = mix(mix(a.above, b.above, part.x), mix(c.above, d.above, part.x), part.y)
    const steep = mix(mix(a.steep, b.steep, part.x), mix(c.steep, d.steep, part.x), part.y).toVar()
    const most = mix(CLIMBS.gentle, CLIMBS.steep, steep.smoothstep(...CLIMBS.slopes))
    const climbs = most
      .mul(moved.mul(CLIMBS.wander).add(1))
      .sub(high)
      .div(steep.max(CLIMBS.slopes[0]).mul(WIDE))
    const whole = sandy.add(moved.mul(WANDER)).min(climbs).toVar()
    // As `looseAt`: it frays into small flecks
    const within = steep
      .smoothstep(...CLIMBS.slopes)
      .oneMinus()
      .mul(WITHIN)
    const loose = fray
      .mul(2 * FRAYED)
      .mul(select(whole.greaterThan(0), within, 1))
      .mul(steep.smoothstep(...WALL).oneMinus())
    const left = whole.add(loose).sub(rise.mul(RAGGED)).toVar()
    // Ground beside the sea has no colour of water: dark slopes have that high up
    const isBlue = colour.b
      .greaterThan(max(colour.r, colour.g).mul(1.12))
      .and(sandy.greaterThan(-2.2))
    colour.assign(select(isBlue, this.sand.mul(0.35), colour))
    // As in `Painter.wetRock`
    const sum = vec3(0.3, 0.6, 0.1)
    const lacks = dot(colour, sum)
      .div(dot(this.sand, sum).mul(FOOT).max(0.001))
      .oneMinus()
      .max(0)
      .mul(smoothstep(shore.y, shore.y.add(FOOT_ROWS), height).oneMinus())
    const isFoot = left.lessThan(0).and(isBySea)
    colour.assign(mix(colour, this.sand.mul(FOOT), select(isFoot, lacks, 0)))
    const damp = vec3(...DAMPED)
      .mul(walked)
      .oneMinus()
    // On pale sand of a desert a path is damp as well
    const pale = colour.r.smoothstep(DAZZLING[0] / 255, DAZZLING[1] / 255).mul(this.desert)
    colour.mulAssign(mix(path, damp, pale))
    const sandier = left.div(BESIDE.wide).add(1).max(0).pow(1.5).mul(BESIDE.much)
    const isRim = left.greaterThan(-RIM.wide).and(whole.abs().lessThan(0.15))
    const rim = select(isRim, RIM.dark, 1)
    const beside = mix(colour, this.sand.mul(damp).mul(0.85), sandier).mul(rim)
    const tone = found.y
      .mul(255 * LIT)
      .add(rise.clamp(-90, 90).div(900))
      .add(found.w.div(STEP).mul(UNLIKE))
    const beach = this.sand.mul(tone.add(1)).mul(damp)
    const ground = select(left.greaterThan(0), beach, beside)
    return vec4(select(isWater, colour, ground).mul(clear).min(1), select(isWater, 0, 1))
  }
}

const WORKER = new URL('./finer-worker.ts', import.meta.url)
export const finerFile = (): Promise<void> => arrived(WORKER.href)
/** Tables of a landscape, or its tiles, from a thread of its own. */
export async function finer(order: Order): Promise<Answer> {
  const { promise, resolve, reject } = Promise.withResolvers<Answer>()
  await finerFile()
  const worker = new Worker(WORKER, { type: 'module' })
  worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => resolve(data))
  // There is no message if the file could not be loaded
  worker.addEventListener('error', ({ message }) =>
    reject(new Error(message || 'The finer textures cannot be made'))
  )
  worker.postMessage(order, [])
  try {
    return await promise
  } finally {
    worker.terminate()
  }
}

const MIDDLE = 90
/** How a row of `fade0` changes the darker colours of the land, on average: red, green, blue. */
function changeOf(palette: Uint8Array, fades: Uint8Array, row: number): number[] {
  return [0, 1, 2].map(c => {
    let [before, after] = [0, 0]
    // The land has the colours of the first half. Bright ones cannot get much brighter
    for (let colour = 0; colour < 128; colour++) {
      if (palette[4 * colour + c]! > MIDDLE) continue
      before += palette[4 * colour + c]!
      after += palette[4 * fades[row * 256 + colour]! + c]!
    }
    return after / before
  })
}

function detailTexture(bytes: Uint8Array<ArrayBuffer>, side: number): DataTexture {
  const made = new DataTexture(bytes, side, side)
  made.wrapS = made.wrapT = RepeatWrapping
  return made
}
