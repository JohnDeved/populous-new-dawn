/**
 * Paints the original's own lists with our painter and compares the pixels with its pictures.
 * So a difference is the painter's, never a layout's.
 *
 *     node judge/paint.ts             all scenes in .tools/reference
 *     node judge/paint.ts m1 box      scenes whose name starts so
 *
 * Where our picture is not opaque the world shines through. It comes from NAME.world.png, the
 * scene without its interface; without that file such pixels do not count. A picture with what
 * differs in red goes to work/. The map and the models of the encyclopaedia belong to others.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync, gunzipSync, inflateSync } from 'node:zlib'
import { around, type Box, isSmooth, type Item } from '../app/interface/items.ts'
import { paint } from '../app/interface/paint.ts'
import { pictureOf, readPicturesFrom } from '../app/interface/pictures.ts'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { readGameFile } from './files.ts'

type Edges = [left: number, top: number, right: number, bottom: number]
type Drawn = Item & { by: string; layer?: string; texture?: string; box?: Edges }
interface List {
  size: [number, number]
  pointer: { x: number; y: number; file: string; picture: number } | null
  draws: Drawn[]
}

const FOLDER = process.env.REFERENCE ?? '.tools/reference'
/** Our colours are rounded to 256 steps after each layer, the original's at the end. */
const CLOSE = 2
/** The pointer and the panel of the star map went through 16-bit surfaces. */
const CLOSE_16_BIT = 8
const ANYTHING = 255

const edges = ({ x, y, width, height }: Box): Edges => [x, y, x + width, y + height]

/** A triangle of a model over the interface. */
const isTile = (item: Drawn) => 'tile' in item

/** Places of the map and other textures. They are not in the picture behind, so glass there does not count. */
const foreign = ({ draws }: List): Edges[] =>
  draws.flatMap(one => (!one.layer && one.texture && one.box && !isTile(one) ? [one.box] : []))

/** How far a pixel may be off. */
function limits({ draws, pointer, size: [width, height] }: List): Uint8Array {
  const limit = new Uint8Array(width * height).fill(CLOSE)
  const allow = ([left, top, right, bottom]: Edges, value: number) => {
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(height, bottom); y++)
      limit.fill(
        value,
        y * width + Math.max(0, Math.floor(left)),
        y * width + Math.min(width, Math.ceil(right))
      )
  }
  if (pointer) allow(edges({ ...pointer, ...sizeOf(pointer) }), CLOSE_16_BIT)
  for (const item of draws) {
    if (item.layer) continue
    if (item.texture && item.box && !isTile(item))
      allow(item.box, item.by === 'draw_minimap' ? CLOSE : ANYTHING)
    if (item.kind !== 'sprite') continue
    if (item.file === 'plspanel') allow(edges(item), CLOSE_16_BIT)
    // Beside a mirrored picture the original shows what lies next to it in the texture
    if (item.mirror) allow(edges({ ...item, width: 1 }), ANYTHING)
  }
  return limit
}

const isIn = (boxes: Edges[], x: number, y: number) =>
  boxes.some(
    ([left, top, right, bottom]) => x >= left - 1 && x <= right && y >= top - 1 && y <= bottom
  )

/** Width, height and the red, green and blue of every pixel. Reads only what Pillow writes. */
function readPng(path: string) {
  const file = readFileSync(path)
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)]
  const parts: Buffer[] = []
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT')
      parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
  }
  const raw = inflateSync(Buffer.concat(parts))
  const row = 3 * width
  const pixels = new Uint8Array(row * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]!
    for (let i = 0; i < row; i++) {
      const to = y * row + i
      const left = i < 3 ? 0 : pixels[to - 3]!
      const above = y ? pixels[to - row]! : 0
      const corner = i < 3 || !y ? 0 : pixels[to - row - 3]!
      const guess = left + above - corner
      const [a, b, c] = [left, above, corner].map(value => Math.abs(guess - value))
      const nearest = a! <= b! && a! <= c! ? left : b! <= c! ? above : corner
      pixels[to] =
        raw[y * (row + 1) + 1 + i]! + [0, left, above, (left + above) >> 1, nearest][filter]!
    }
  }
  return { width, height, pixels }
}

const chunk = (name: string, content: Uint8Array) => {
  const body = Buffer.concat([Buffer.from(name), content])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(content.length)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, check])
}

function writePng(path: string, width: number, height: number, pixels: Uint8Array): void {
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 2], 8)
  const rows = Buffer.alloc((3 * width + 1) * height)
  for (let y = 0; y < height; y++)
    rows.set(pixels.subarray(3 * width * y, 3 * width * (y + 1)), y * (3 * width + 1) + 1)
  const start = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  writeFileSync(
    path,
    Buffer.concat([
      start,
      chunk('IHDR', head),
      chunk('IDAT', deflateSync(rows)),
      chunk('IEND', Buffer.alloc(0)),
    ])
  )
}

/** From a place on the texture of a tile to its texel. The first one has its middle at a half. */
const onTile = (place: number) => place * 32 - 0.5
/** The list rounds places. Those of smooth things are whole numbers of 1/256. */
const exact = (place: number) => Math.round(place * 256) / 256

/** The list leaves white out and rounds how often a picture fits. */
function whole(item: Drawn): Item {
  if (item.kind === 'triangles' && isTile(item)) {
    const points = item.points.map(([x, y, u, v]) => [exact(x!), exact(y!), onTile(u!), onTile(v!)])
    return { ...item, points, colour: item.colour ?? '#ffffff' }
  }
  if (item.kind === 'sprite' && item.turn) {
    const [x, y, width, height] = [item.x, item.y, item.width, item.height].map(exact)
    return { ...item, x: x!, y: y!, width: width!, height: height! }
  }
  if (item.kind === 'sprite' && item.repeat) {
    const { width, height } = pictureOf(item.file, item.picture)
    const [across, down] = [item.width / width, item.height / height]
    const [x, y] = item.repeat
    return {
      ...item,
      repeat: [Math.abs(across - x) < 1e-3 ? across : x, Math.abs(down - y) < 1e-3 ? down : y],
    }
  }
  return item.kind === 'area' || item.kind === 'triangles'
    ? { ...item, colour: item.colour ?? '#ffffff' }
    : item
}

const named = process.argv.slice(2)
const program = readProgram()
readPicturesFrom(readGameFile)
mkdirSync('work', { recursive: true })
let bad = 0
for (const file of readdirSync(FOLDER).toSorted()) {
  if (!file.endsWith('.json')) continue
  const scene = file.slice(0, -5)
  if (named.length && !named.some(name => scene.startsWith(name))) continue
  const list = JSON.parse(readFileSync(`${FOLDER}/${file}`, 'utf8')) as List
  const [width, height] = list.size
  if (width !== 640) continue // Like judge/lists.ts
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${FOLDER}/${scene}.memory`))).image)
  const items = list.draws.filter(one => !one.layer && (!one.texture || isTile(one))).map(whole)
  // The wall behind the menus is copied and never drawn
  if (list.draws.some(({ by }) => by === 'draw_main_menu')) {
    const wall = scene === 'title' ? 'febackg1' : 'febackg0'
    items.unshift({ kind: 'sprite', file: wall, picture: 0, x: 0, y: 0, width, height })
  }
  if (list.pointer) items.push({ kind: 'sprite', ...list.pointer, ...sizeOf(list.pointer) })
  const { pixels } = paint(game, items, { x: 0, y: 0, width, height })
  const wanted = readPng(`${FOLDER}/${scene}.png`).pixels
  const behind = `${FOLDER}/${scene}.world.png`
  const world = existsSync(behind) && readPng(behind).pixels
  const limit = limits(list)
  const others = foreign(list)
  // Around a turned picture the world must show too
  const smooth = items.filter(isSmooth).map(item => edges(around([item])))
  let [seen, glass, wrong, most] = [0, 0, 0, 0]
  const shown = Uint8Array.from(wanted, value => value >> 1)
  for (let i = 0; i < width * height; i++) {
    const opacity = pixels[4 * i + 3]! / 255
    const empty = !opacity && !isIn(smooth, i % width, Math.floor(i / width))
    if (empty || (opacity < 1 && !world)) continue
    if (opacity < 1 && isIn(others, i % width, Math.floor(i / width))) continue
    seen++
    if (opacity < 1) glass++
    let off = 0
    for (let k = 0; k < 3; k++) {
      const below = opacity < 1 ? (world as Uint8Array)[3 * i + k]! * (1 - opacity) : 0
      off = Math.max(off, Math.abs(pixels[4 * i + k]! * opacity + below - wanted[3 * i + k]!))
    }
    if (off <= limit[i]!) continue
    most = Math.max(most, off)
    wrong++
    shown.set([255, 0, 0], 3 * i)
  }
  const result = wrong ? `${wrong} differ, by at most ${Math.round(most)}` : 'equal'
  console.log(`${scene}: ${seen} pixels, ${glass} of them glass, ${result}`)
  if (!wrong) continue
  bad++
  writePng(`work/paint-${scene}.png`, width, height, shown)
}
process.exitCode = bad ? 1 : 0

function sizeOf({ file, picture }: { file: string; picture: number }) {
  const { width, height } = pictureOf(file, picture)
  return { width, height }
}
