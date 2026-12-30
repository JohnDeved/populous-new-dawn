/**
 * The sky: a backdrop from the top to the horizon, and two layers of clouds that lie flat above
 * the world. The original bends them with a table of 26 x 81 places, `skylens.dat`, and draws
 * them on 42 triangles (00517420). Ours go on at the sides and above for other windows.
 */
import {
  attribute,
  clamp,
  float,
  mix,
  select,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  MirroredRepeatWrapping,
  type Node,
  NodeMaterial,
  RepeatWrapping,
  Vector2,
  Vector4,
  type Wrapping,
} from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import { SKY } from '../../bridge/situation.ts'
import type { Camera } from '../parts.ts'
import { needed } from './colours.ts'
import { crisp, Slope, withCopies } from './crisp.ts'
import { type Pixels, readPng } from './png.ts'
import { type Layer, ON_GROUND, PASS, type Stage } from './stage.ts'

/** The original lays the sky out 640 wide with the horizon at 180. Its clouds end a bit lower. */
const [WIDTH, HORIZON, END] = [640, 180, 192]
/** The table has a place every 8 units, 81 across and 26 down. Column 40 is straight ahead. */
const [STEP, ACROSS, DOWN, AHEAD] = [8, 81, 26, 40]
/** Corners of the original's triangles. */
const [POINTS, CORNERS] = [31, 126]
/** What we add at each side: so many columns of this width. It is enough for three screens. */
const [MORE, MORE_WIDTH] = [8, 130]
/**
 * Rows we add above, for upright windows. They shrink with the horizon, so they go on far
 * enough for a horizon near the top, as while the view changes to the high one.
 */
const ABOVE = Array.from({ length: 19 }, (_, i) => (i < 10 ? -640 * 2 ** (10 - i) : 80 * (i - 18)))
/** Below, where the land falls away at the sides, the clouds fade until this row. */
const GONE = 240
const BELOW = [END, 208, 224, GONE]
/** Opacity follows this. It is the row, but grows twice as fast below END, so it is 0 at GONE. */
const depthOf = (row: number) => row + Math.max(row - END, 0)
/** Only the backdrop goes on to here. */
const FAR_DOWN = 4000
/** Size of the two layers in the table: the second one is lower. */
const LAYERS = [1, 192 / 256] as const
/** Places of the sky per time a cloud picture repeats. */
const REPEAT = 65536
/** Sides of the pictures, and how much smaller the clouds are in the original. */
const [CLOUD, BACKDROP, SMALL] = [512, 128, 4]
/** Movement by the wind in a second. */
const WIND = [2125, 1125] as const
/** The first of 128 colours that the single sky without a backdrop uses (0042b1b0). */
const SINGLE_COLOURS = 112
/** Opacity of the flash when a tribe dies, by the last bits of its counter (00524a30). */
const FLASH = [48, 72, 96, 72]

export function sky(stage: Stage): Layer {
  const { game, files, colours, exact, looks, mods } = stage
  const backdrop = texture(made(NOTHING, MirroredRepeatWrapping))
  const clouds = [
    texture(made(NOTHING, RepeatWrapping)),
    texture(made(NOTHING, RepeatWrapping)),
  ] as const
  const turned = uniform(new Vector2())
  const moved = uniform(new Vector2())
  /** From units of the sky to the screen: size, then place. */
  const size = uniform(new Vector2())
  const origin = uniform(new Vector2())
  const single = uniform(0)
  const covered = uniform(0)
  const flash = uniform(new Vector4())

  const at = attribute<'vec3'>('position', 'vec3')
  const material = new NodeMaterial()
  material.side = DoubleSide
  // Behind all, and only where nothing else is
  material.depthWrite = false
  material.vertexNode = vec4(at.xy.mul(size).add(origin), 1, 1)

  /** A picture at a place, 0 to 1 across it. As clean squares there are `squares` of them. */
  const read = (picture: typeof backdrop, given: Node<'vec2'>, squares: number) => {
    if (!looks.skyPixels) return picture.sample(given).level(float(0))
    const slope = new Slope(given)
    return picture.sample(crisp(given.mul(squares)).div(squares)).grad(slope.across, slope.down)
  }
  const layer = (name: string, picture: (typeof clouds)[number]) => {
    const lens = attribute<'vec2'>(name, 'vec2')
    const across = lens.mul(turned).x.add(lens.mul(turned).y)
    const down = lens.y.mul(turned.x).sub(lens.x.mul(turned.y))
    return read(picture, varying(vec2(across, down).div(REPEAT).add(moved)), CLOUD / SMALL)
  }
  /** The colour of a pixel, by what the player has chosen. */
  function paint() {
    for (const [picture, wrapping] of [
      [backdrop, MirroredRepeatWrapping],
      [clouds[0], RepeatWrapping],
      [clouds[1], RepeatWrapping],
    ] as const) {
      ;(picture.value as DataTexture).dispose()
      picture.value = made(NOTHING, wrapping, looks.skyPixels)
    }
    const [near, far] = [layer('near', clouds[0]), layer('far', clouds[1])]
    /** 0 at the top, 1 at the horizon. */
    const depth = varying(at.z.div(HORIZON))
    const place = varying(at.xy.div(vec2(WIDTH, HORIZON)))
    const behind = read(backdrop, vec2(place.x, place.y.clamp(0, 1)), BACKDROP / SMALL).rgb
    const opacity = clamp(depth.mul(160 / 255).oneMinus(), 0, 1).mul(covered)
    const both = mix(mix(behind, near.rgb, near.a.mul(opacity)), far.rgb, far.a.mul(opacity))
    const kept = at.z
      .sub(depthOf(GONE))
      .div(END - depthOf(GONE))
      .min(1)
    const bright = clamp(depth.mul(64 / 255).oneMinus(), 0, 1)
    const alone = mix(behind, near.rgb, varying(kept)).mul(bright)
    const shown: Node<'vec3'> = select(single.greaterThan(0.5), alone, both)
    material.fragmentNode = vec4(mods.colour('sky', mix(shown, flash.xyz, flash.w)), 1)
    material.needsUpdate = true
  }
  paint()
  const mesh = new Mesh(new BufferGeometry(), material)
  mesh.frustumCulled = false
  mesh.renderOrder = PASS.behind
  mesh.visible = false
  mesh.name = 'sky'
  stage.scene.add(mesh)

  const drift = new Drift(game)
  let cloudy = false
  let shown = looks.skyPixels
  let { edition } = mods

  async function load() {
    const picture = (name: string) => files.read(`data/d3d/dsky0-${colours.bank}${name}.png`)
    const [back, one, two] = [picture('b'), picture('1'), picture('2')]
    single.value = back ? 0 : 1
    cloudy = !back || !!(one && two)
    const small = exact || looks.skyPixels
    // The original makes them small while it loads them (004b60d0)
    // The one in palette colours needs it: its dots become shades
    if (!back) {
      const cloud = singleSky(stage)
      show(clouds[0], shrunk(cloud, SMALL))
      // One colour is behind it
      show(backdrop, shrunk(cloud, cloud.width))
    } else show(backdrop, shrunk(await readPng(back), exact ? 8 : small ? SMALL : 1))
    if (!back || !one || !two) return
    for (const [i, file] of [one, two].entries()) {
      const cloud = await readPng(file)
      show(clouds[i]!, small ? shrunk(cloud, SMALL) : mended(cloud))
    }
  }

  let begun = false
  return {
    async mission() {
      begun = true
      drift.restore()
      mesh.geometry.dispose()
      mesh.geometry = grid(game, needed(files, 'data/skylens.dat'))
      await load()
    },

    async restyle() {
      // 2D-HD has a sky of its own
      if (stage.hd) mesh.layers.disableAll()
      else mesh.layers.set(ON_GROUND)
      if (looks.skyPixels === shown && edition === mods.edition) return
      shown = looks.skyPixels
      ;({ edition } = mods)
      paint()
      if (begun) await load()
    },

    draw({ camera, screen, dt }) {
      const wanted = cloudy && (game.globals.level_flags_2 & SKY) !== 0
      const { seen } = screen
      // It is as far from the middle in a larger picture
      const horizon = camera.horizon + 240 * (seen - 1)
      mesh.visible = camera.globe === 0 && horizon > 0 && (wanted || !single.value)
      if (exact) drift.restore()
      drift.step(camera, exact ? game.globals.sky_tick_counter / 64000 : dt)
      if (!mesh.visible) return
      covered.value = wanted ? 1 : 0
      const angle = (drift.angle * Math.PI) / 1024
      turned.value.set(Math.cos(angle), Math.sin(angle))
      moved.value.set(drift.x / REPEAT, drift.y / REPEAT)

      // More of the land is seen, but never more of the sky: the original stretches it
      const [left, top] = [(screen.width - WIDTH * seen) / 2, (screen.height - 480 * seen) / 2]
      const shift = exact ? 0.5 : 0
      size.value.set((2 * seen) / screen.width, (-2 * horizon) / HORIZON / screen.height)
      origin.value.set(
        ((left + shift) / screen.width) * 2 - 1,
        1 - ((top + shift) / screen.height) * 2
      )

      const { sky_flash_counter: count, last_defeated_tribe: tribe } = game.globals
      flash.value.w = 0
      if (!count) return
      const colour = 4 * game.engine.bytes[game.engine.address('tribe_palette') + tribe * 5]!
      flash.value
        .fromArray(colours.palette, colour)
        .setW(FLASH[count & 3]!)
        .divideScalar(255)
    },
  }
}

type Point = [x: number, y: number]

/**
 * The original's triangles, and more of the same around them. A corner has its place, and its
 * places in both layers. Below GONE nothing changes any more.
 */
function grid(game: Game, file: Uint8Array): BufferGeometry {
  const lens = lensOf(file)
  const places: number[] = []
  const layers: [number[], number[]] = [[], []]
  const corner = ([x, y]: Point) => {
    const last = Math.min(y, GONE)
    places.push(x, y, depthOf(last))
    LAYERS.forEach((scale, i) => {
      const row = last * scale
      layers[i]!.push(...lens(x / STEP, (y < 0 ? row : Math.floor(row)) / STEP))
    })
  }
  const { data } = game.engine
  const [points, corners] = ['sky_screen_points', 'sky_vertices'].map(name =>
    game.engine.address(name)
  ) as Point
  const point = (i: number): Point => [
    data.getInt32(points + 8 * i, true),
    data.getInt32(points + 8 * i + 4, true),
  ]
  const own = Array.from({ length: POINTS }, (_, i) => point(i))
  for (let i = 0; i < CORNERS; i++) corner(own[data.getInt32(corners + 4 * i, true)]!)

  const quad = (a: Point, b: Point, c: Point, d: Point) => [a, b, c, b, c, d].forEach(corner)
  const columns = own.filter(([, y]) => y === 0).map(([x]) => x)
  const bottom = own.slice(-columns.length).map(([, y]) => y)
  for (let i = 1; i <= MORE; i++) {
    columns.unshift(-MORE_WIDTH * i)
    columns.push(WIDTH + MORE_WIDTH * i)
    bottom.unshift(END)
    bottom.push(END)
  }
  for (let i = 1; i < columns.length; i++) {
    const [left, right] = [columns[i - 1]!, columns[i]!]
    const strip = (rows: number[]) => {
      for (let row = 1; row < rows.length; row++) {
        const [top, low] = [rows[row - 1]!, rows[row]!]
        quad([left, top], [right, top], [left, low], [right, low])
      }
    }
    strip(ABOVE)
    if (right <= 0 || left >= WIDTH) strip([0, 80, 120, END])
    else quad([left, bottom[i - 1]!], [right, bottom[i]!], [left, END], [right, END])
    strip([...BELOW, FAR_DOWN])
  }

  const geometry = new BufferGeometry()
  const add = (name: string, numbers: number[], size: number) =>
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(numbers), size))
  add('position', places, 3)
  add('near', layers[0], 2)
  add('far', layers[1], 2)
  return geometry
}

/**
 * The table as a function of column and row, with fractions. Straight across it is even. Above
 * and below it goes on as what it is, a flat plane in perspective: one part in y in even steps.
 */
function lensOf(file: Uint8Array): (column: number, row: number) => Point {
  const view = new DataView(file.buffer, file.byteOffset, file.length)
  const value = (row: number, i: 0 | 1) => view.getInt32((row * ACROSS * 2 + i) * 4, true)
  const last = DOWN - 1
  return (column, row) => {
    const top = Math.min(Math.max(Math.floor(row), 0), last - 1)
    const between = (i: 0 | 1) => mixed(value(top, i), value(top + 1, i), row - top)
    // Column 0 holds how far apart the columns are, times 40
    let [wide, y] = [between(0), between(1)]
    if (row < 0 || row > last) {
      const edge = row < 0 ? 0 : last
      y = 1 / mixed(1 / value(top, 1), 1 / value(top + 1, 1), row - top)
      wide = (value(edge, 0) / value(edge, 1)) * y
    }
    return [((AHEAD - column) * wide) / AHEAD, y]
  }
}

const mixed = (a: number, b: number, part: number) => a + (b - a) * part

/** Where the clouds are. They turn half as far as the camera and move with it and the wind (00523830). */
class Drift {
  /** 2048 around, like the camera. */
  angle = 0
  x = 0
  y = 0
  private camera = { x: 0, y: 0, angle: 0 }
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
  }

  /** Start where the memory has them. */
  restore(): void {
    const { globals } = this.game
    this.angle = globals.sky_angle_1
    this.x = globals.sky_cam_accu_x
    this.y = globals.sky_cam_accu_y
    this.camera = { x: globals.sky_cam_x, y: globals.sky_cam_y, angle: globals.sky_angle_2 }
  }

  step({ x, y, angle }: Camera, seconds: number): void {
    const before = this.camera
    const right = short(WIND[0] * seconds - x + before.x, 65536)
    const down = short(WIND[1] * seconds - y + before.y, 65536)
    const turn = ((this.angle - angle) * Math.PI) / 1024
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    this.x = short(this.x + right * cos + down * sin, 65536)
    this.y = short(this.y + down * cos - right * sin, 65536)
    this.angle = short(this.angle + short(angle - before.angle, 2048) / 2, 2048)
    before.x = x
    before.y = y
    before.angle = angle
  }
}

/** The short way around a circle. */
const short = (way: number, around: number) => way - Math.round(way / around) * around

/** A sky without a backdrop is one closed layer in colours of the palette. */
function singleSky({ colours }: Stage): Pixels {
  const file = colours.file('sky0')
  const data = new Uint8Array(file.length * 4)
  const pixels = new Uint32Array(data.buffer)
  for (let i = 0; i < file.length; i++)
    pixels[i] = colours.pixels[(file[i]! + SINGLE_COLOURS) & 255]!
  return { width: 512, height: file.length / 512, data }
}

/** Every block of `by` x `by` pixels becomes one, rounded down. */
function shrunk({ width, height, data }: Pixels, by: number): Pixels {
  if (by === 1) return { width, height, data }
  const small = {
    width: width / by,
    height: height / by,
    data: new Uint8Array(data.length / by ** 2),
  }
  const sums = new Uint32Array(small.data.length)
  for (let i = 0; i < data.length; i++) {
    const pixel = i >> 2
    const [x, y] = [Math.floor((pixel % width) / by), Math.floor(pixel / width / by)]
    sums[(y * small.width + x) * 4 + (i & 3)]! += data[i]!
  }
  for (let i = 0; i < sums.length; i++) small.data[i] = Math.floor(sums[i]! / by ** 2)
  return small
}

/** In some pictures the last row does not fit. The original's small ones hide it, ours would show a line. */
function mended(picture: Pixels): Pixels {
  const { width, height, data } = picture
  const last = (height - 1) * width * 4
  for (let i = 0; i < width * 4; i++) data[last + i] = (data[last + i - width * 4]! + data[i]!) >> 1
  return picture
}

/**
 * Stands in the shader until the pictures are there. With WebGPU a picture that comes later is
 * read as the first one was, so filter and wrapping must be right from the start.
 */
const NOTHING: Pixels = { width: 1, height: 1, data: new Uint8Array(4) }

function made({ data, width, height }: Pixels, wrapping: Wrapping, copies = false): DataTexture {
  const picture = new DataTexture(data as Uint8Array<ArrayBuffer>, width, height)
  picture.magFilter = picture.minFilter = LinearFilter
  picture.wrapS = picture.wrapT = wrapping
  if (copies) withCopies(picture)
  picture.needsUpdate = true
  return picture
}

function show(node: { value: unknown }, picture: Pixels): void {
  const before = node.value as DataTexture
  node.value = made(picture, before.wrapS, before.generateMipmaps)
  before.dispose()
}
