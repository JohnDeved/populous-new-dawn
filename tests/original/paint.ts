/**
 * Paints the original's own lists with our painter and compares the pixels with its pictures.
 * So a difference is the painter's, never a layout's.
 *
 *     node tests/original/paint.ts             all scenes in .tools/reference
 *     node tests/original/paint.ts m1 box      scenes whose name starts so
 *
 * Where our picture is not opaque the world shines through. It comes from NAME.world.png, the
 * scene without its interface; without that file such pixels do not count. A picture with what
 * differs in red goes to work/. The map, models and turned pictures belong to the graphics card.
 * tests/page/flight.ts compares what flies.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Box, Item } from '../../app/interface/items.ts'
import { paint } from '../../app/interface/paint.ts'
import { pictureOf, readPicturesFrom } from '../../app/interface/pictures.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import { TITLE_PAGE } from '../../bridge/situation.ts'
import { readGameFile } from '../files.ts'
import { readPng, writePng } from '../png.ts'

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

/** Places of the map and of models. They are not in the picture behind, so glass there does not count. */
const foreign = ({ draws }: List): Edges[] =>
  draws.flatMap(({ layer, texture, box }) => (!layer && texture && box ? [box] : []))

/** Here an info panel sinks behind the sea. The card cuts it, so tests/original/look.ts compares it. */
const SINKS = 'panel-horizon'
const hanging = ({ draws }: List): Edges[] =>
  draws.flatMap(item => ('width' in item && item.by === 'draw_info_panel' ? [edges(item)] : []))

/** A turned picture reaches as far as a corner of its box, all around. */
function turned(item: Drawn): Drawn {
  if (!('turn' in item)) return item
  const { x, y, width, height } = item
  const [middleX, middleY, far] = [x + width / 2, y + height / 2, Math.hypot(width, height) / 2]
  const box: Edges = [middleX - far, middleY - far, middleX + far, middleY + far]
  return { ...item, texture: 'turned', box }
}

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
    if (item.texture && item.box) allow(item.box, item.by === 'draw_minimap' ? CLOSE : ANYTHING)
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

/** The list leaves white out and rounds how often a picture fits. */
function whole(item: Drawn): Item {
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
  if (width !== 640) continue // Like tests/original/lists.ts
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${FOLDER}/${scene}.memory`))).image)
  list.draws = list.draws.map(turned)
  const items = list.draws.filter(({ layer, texture }) => !layer && !texture).map(whole)
  // The wall behind the menus is copied and never drawn
  if (list.draws.some(({ by }) => by === 'draw_main_menu')) {
    const wall = game.globals.menu === TITLE_PAGE ? 'febackg1' : 'febackg0'
    items.unshift({ kind: 'sprite', file: wall, picture: 0, x: 0, y: 0, width, height })
  }
  if (list.pointer) items.push({ kind: 'sprite', ...list.pointer, ...sizeOf(list.pointer) })
  const { pixels } = paint(game, items, { x: 0, y: 0, width, height })
  const wanted = readPng(readFileSync(`${FOLDER}/${scene}.png`)).data
  const behind = `${FOLDER}/${scene}.world.png`
  const world = existsSync(behind) && readPng(readFileSync(behind)).data
  const limit = limits(list)
  const others = foreign(list)
  if (scene === SINKS) others.push(...hanging(list))
  let [seen, glass, wrong, most] = [0, 0, 0, 0]
  const shown = Uint8Array.from(wanted, value => value >> 1)
  for (let i = 0; i < width * height; i++) {
    const opacity = pixels[4 * i + 3]! / 255
    if (!opacity || (opacity < 1 && !world)) continue
    if ((opacity < 1 || scene === SINKS) && isIn(others, i % width, Math.floor(i / width))) continue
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
  writeFileSync(`work/paint-${scene}.png`, writePng({ width, height, data: shown }))
}
process.exitCode = bad ? 1 : 0

function sizeOf({ file, picture }: { file: string; picture: number }) {
  const { width, height } = pictureOf(file, picture)
  return { width, height }
}
