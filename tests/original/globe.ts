/**
 * Compares the world view with the original's of the same memory: every picture that lies on
 * the globe, and every batch of triangles by its number and its place. The same for the triangles
 * of each square of land. Then the stars and the small tiles of the land, which the memory still
 * holds.
 *
 *     node tests/original/globe.ts                  all scenes of the world view in .tools/reference
 *     node tests/original/globe.ts world-view       scenes whose name starts so
 *
 * A few tiles are older than the land in the memory: the original does not always notice. Painted
 * again (004bdff0) they are equal to ours.
 */
import { CameraMan } from '../../app/controls/camera.ts'
import type { Files, Moment } from '../../app/parts.ts'
import { type Banks, EFFECTS, type Pictures } from '../../app/picture/banks.ts'
import type { Colours } from '../../app/picture/colours.ts'
import { Disc } from '../../app/picture/disc.ts'
import { Flat, PLAIN, SHAPE, STRIDE } from '../../app/picture/flat.ts'
import { flatCell } from '../../app/picture/globe.ts'
import { CORNER, GlobeMesh } from '../../app/picture/globe-mesh.ts'
import { Ground } from '../../app/picture/ground.ts'
import { Marks } from '../../app/picture/marks.ts'
import { SmallLand, TEXELS } from '../../app/picture/small.ts'
import { Stars } from '../../app/picture/stars.ts'
import type { Game } from '../../bridge/game.ts'
import { GLOBE } from '../../bridge/situation.ts'
import { type Drawn, scenes } from './scene.ts'

/** Texels of the map's side. Its tiles lie in pages of 256. */
const [SIZE, PAGE] = [1024, 256]
/** Cells whose tile may be old. */
const OLD = 4

type Batch = { count: number; box: [number, number, number, number] }
const isBatch = (one: string | Batch): one is Batch => typeof one !== 'string'

type Place = Pick<Drawn, 'x' | 'y' | 'width' | 'height'>

/**
 * Knows its triangles: a quad whose corners fall together still counts as two. And its pictures as
 * the original's list has them, whole. The card gets only the part that is not empty.
 */
class Counted extends Flat {
  readonly triangles = new Set<number>()
  readonly whole = new Map<number, Place & { picture: number }>()
  private readonly sizes: Pictures

  constructor(banks: Banks) {
    super(banks, true)
    this.sizes = banks.pictures[EFFECTS]!
  }

  override triangle(...given: Parameters<Flat['triangle']>): void {
    this.triangles.add(this.count)
    super.triangle(...given)
  }

  override picture(...given: Parameters<Flat['picture']>): void {
    const { width: widths, height: heights } = this.sizes
    const [picture, x, y, , , , width = widths[picture]!, height = heights[picture]!] = given
    this.whole.set(this.count, { picture, x, y, width, height })
    super.picture(...given)
  }
}

/** The original drops some of these, and some not. */
const isOutside = ({ x, y, width, height }: Place) =>
  x >= 640 || y >= 480 || x + width <= 0 || y + height <= 0

/** Neighbouring triangles count as one batch, whatever their colours. */
function add(list: (string | Batch)[], count: number, box: Batch['box']): void {
  const last = list.at(-1)
  if (!last || !isBatch(last)) return void list.push({ count, box })
  last.count += count
  last.box = [
    Math.min(last.box[0], box[0]),
    Math.min(last.box[1], box[1]),
    Math.max(last.box[2], box[2]),
    Math.max(last.box[3], box[3]),
  ]
}

function theirs(draws: Drawn[]): string[] {
  const list: (string | Batch)[] = []
  const world = draws.filter(
    one => one.layer === 'world' && !one.texture && (one.kind === 'triangles' || !isOutside(one))
  )
  for (const one of world as (Drawn & Batch & { shape_only?: boolean })[]) {
    if (one.kind === 'triangles') add(list, one.count, one.box)
    else list.push(sprite(one, one.shape_only ? (one.colour ?? '#ffffff') : ''))
  }
  return list.map(one => (isBatch(one) ? batch(one) : one))
}

function ours({ data, count, triangles, whole }: Counted): string[] {
  const list: (string | Batch)[] = []
  for (let at = 0; at < count * STRIDE; at += STRIDE) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = data.subarray(at, at + 8) as unknown as number[]
    const [colour, opacity, kind] = data.subarray(at + 12, at + 15) as unknown as number[]
    if (kind === PLAIN) {
      const xs = [ax!, bx!, cx!, dx!]
      const ys = [ay!, by!, cy!, dy!]
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      add(list, triangles.has(at / STRIDE) ? 1 : 2, box as Batch['box'])
    } else {
      const place = whole.get(at / STRIDE)!
      if (isOutside(place)) continue
      const paint = kind === SHAPE ? `#${colour!.toString(16).padStart(6, '0')}` : ''
      list.push(sprite({ ...place, opacity }, paint))
    }
  }
  return list.map(one => (isBatch(one) ? batch(one) : one))
}

/** The land by squares of 4 x 4 cells: each has a texture of the original. */
function squares(disc: Disc): string[] {
  const land = new GlobeMesh()
  land.look(disc)
  const list: string[] = []
  let [square, count, xs, ys]: [number, number, number[], number[]] = [-1, 0, [], []]
  const close = () => {
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    if (count) list.push(`${count} triangles in ${box.join(' ')}`)
  }
  for (let i = 0; i < land.count * 3; i += 3) {
    const corners = [0, 1, 2].map(k =>
      land.corners.subarray((i + k) * CORNER, (i + k + 1) * CORNER)
    )
    const [column, row] = [2, 3].map(k => Math.min(...corners.map(corner => corner[k]!)) >> 5)
    if (row! * 32 + column! !== square) {
      close()
      ;[square, count, xs, ys] = [row! * 32 + column!, 0, [], []]
    }
    count++
    xs.push(...corners.map(corner => disc.centre.x + corner[0]!))
    ys.push(...corners.map(corner => disc.centre.y - corner[1]!))
  }
  close()
  return list
}

const sprite = (d: Partial<Drawn>, colour: string) =>
  `${d.picture} at ${d.x} ${d.y} size ${d.width} ${d.height} ` +
  `opacity ${(d.opacity ?? 1).toFixed(3)} ${colour}`
const batch = ({ count, box }: Batch) => `${count} triangles in ${box.join(' ')}`

/** How many stars differ from those of the original's last picture. */
function starsOff(game: Game, moment: Moment, banks: Banks): number {
  const flat = new Flat(banks, true)
  const stars = new Stars(game, flat, true)
  stars.mission()
  stars.draw(moment)
  const { engine } = game
  // The original leaves the first place of its table empty
  let at = engine.address('globe_map_stars_vertices')
  let off = 0
  for (let i = 0; i < flat.count; i++) {
    const [x, y] = flat.data.subarray(i * STRIDE)
    at += 32
    const same =
      x === engine.data.getFloat32(at, true) &&
      y === engine.data.getFloat32(at + 4, true) &&
      flat.data[i * STRIDE + 12] === (engine.data.getUint32(at + 16, true) & 0xffffff)
    if (!same) off++
  }
  return off
}

/** How many cells look different on the map in memory. */
function tilesOff(game: Game, files: Files, colours: Colours): number {
  const land = new SmallLand()
  land.load(colours)
  land.look(game, new Ground(game, files))
  land.update()
  const pixels = new Uint32Array(land.picture.image.data!.buffer)
  const { engine } = game
  const start = engine.data.getUint32(engine.address('land_tiles_globe'), true)
  const off = new Set<number>()
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
    const page = (y >> 8) * (SIZE / PAGE) + (x >> 8)
    const at = start + page * PAGE * PAGE + (y & 255) * PAGE + (x & 255)
    if (pixels[i] !== colours.pixels[engine.bytes[at]!])
      off.add(Math.floor(y / TEXELS) * 128 + Math.floor(x / TEXELS))
  }
  return off.size
}

let [good, bad] = [0, 0]
for (const { name, draws, moment, stage } of scenes(process.argv.slice(2))) {
  const { game, files, banks, colours } = stage
  if (game.globals.draw_mode !== GLOBE) continue
  const wrong: string[] = []
  const tiles = tilesOff(game, files, colours)
  if (tiles > OLD) wrong.push(`${tiles} cells of the small land differ`)
  const { speed_x, speed_y } = game.view('tex_struct_1', game.engine.address('globe_tex_struct'))
  const rests = !speed_x && !speed_y && !game.globals.globe_recentre_left
  const stars = rests ? starsOff(game, moment, banks) : 0
  if (stars) wrong.push(`${stars} stars differ`)

  // The original takes the next step while it draws
  game.engine.call('draw_globe')
  moment.camera = new CameraMan(game).at(1, 1)
  const disc = new Disc(true)
  disc.look(moment, flatCell(game))

  const land = draws
    .filter(one => one.by === 'draw_globe_triangle')
    .map(one => batch(one as Drawn & Batch))
  const ourLand = squares(disc)
  const cut = land.filter((text, i) => text !== ourLand[i]).length
  if (cut || land.length !== ourLand.length) wrong.push(`${cut} squares of land are cut otherwise`)

  const flat = new Counted(banks)
  const marks = new Marks({ ...stage, disc }, flat)
  marks.mission()
  marks.draw(moment)
  const [wanted, found] = [theirs(draws), ours(flat)]
  const at = wanted.findIndex((text, i) => text !== found[i])
  if (at >= 0 || wanted.length !== found.length) {
    wrong.push(`${wanted.length} entries, ours ${found.length}. Number ${at}:`)
    for (let i = Math.max(at, 0); i < at + 4; i++) wrong.push(`  - ${wanted[i]}`, `  + ${found[i]}`)
  }
  if (wrong.length) bad++
  else good++
  const more = `${tiles} cells are older${rests ? '' : ', stars move'}`
  console.log(`${wrong.length ? 'BAD ' : '    '}${name}: ${wanted.length} entries, ${more}`)
  for (const line of wrong) console.log(`      ${line}`)
}
console.log(`${good} scenes agree, ${bad} differ`)
process.exitCode = bad || !good ? 1 : 0
