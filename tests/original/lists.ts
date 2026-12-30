/**
 * Compares what our interface shows with what the original drew, in the same memory.
 *
 *     node tests/original/lists.ts                 all scenes in .tools/reference
 *     node tests/original/lists.ts box 'panel*'    these scenes
 *     node tests/original/lists.ts box --all       also the scenes and elements that agree
 *
 * tests/original/picture.py makes the scenes: `--all .tools/reference`. An element names the functions
 * of the original it stands for (app/interface/layouts.ts). Everything they drew must be in
 * our list and nothing else. The order counts only where two things of one element overlap.
 * What the pointer finds on info panels must be the same as well.
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CameraMan } from '../../app/controls/camera.ts'
import {
  type Box,
  type Item,
  type ModelItem,
  originOf,
  type PaintedItem,
  type Spot,
  sprite,
  type SpriteItem,
} from '../../app/interface/items.ts'
import { allLayouts, belongsTo } from '../../app/interface/layouts.ts'
import { colour } from '../../app/interface/looks.ts'
import { eachTriangle } from '../../app/interface/panel/model.ts'
import { coveredPart, pictureOf, readPicturesFrom } from '../../app/interface/pictures.ts'
import { pointedEntry } from '../../app/interface/world/info-panels.ts'
import type { Screen } from '../../app/parts.ts'
import { Disc } from '../../app/picture/disc.ts'
import { flatCell } from '../../app/picture/globe.ts'
import { View } from '../../app/picture/view.ts'
import { screenOf } from '../../app/screen.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import {
  CREDITS,
  NO_PANEL,
  PLAYING,
  SET_UP,
  showsOptions,
  STAR_MAP,
} from '../../bridge/situation.ts'
import { readGameFile } from '../files.ts'
import { scenesIn } from './scenes.ts'

/** As the original's lists have it: `tile` and `glow` are those of a triangle of a model. */
type Like<One> = One extends unknown
  ? Omit<One, 'turn'> & { turn?: number; tile?: number; glow?: string }
  : never
type Plain = Like<PaintedItem>
export type Drawn = Plain & { by: string; layer?: string; texture?: string }
type Point = { x: number; y: number }
export type Pointer = Point | null
type PointerPicture = (Point & { file: string; picture: number }) | null

/** REFERENCE names another folder with scenes. */
const FOLDER = process.env.REFERENCE ?? '.tools/reference'
/** Only one of the two lists has these. They follow from the rest or say how, not what. */
const NOTES = new Set(['by', 'layer', 'count', 'box', 'texture', 'glide', 'at', 'keep', 'flies'])
/** What the original's list leaves out. */
const USUAL: Record<string, unknown> = { colour: '#ffffff', opacity: 1, turn: 0, glow: '#000000' }
/** So large is a triangle with corners in 1/256 that show only an edge, when they are rounded. */
const EDGE = 1 / 8
/** Places of triangles have fractions. Half of an 1/16 pixel is no difference. */
const CLOSE = 1 / 32
/** Models have places in 1/256. So none of them lies in the middle, to be rounded either way. */
const ASIDE = 1 / 512

const program = readProgram()
readPicturesFrom(readGameFile)
const layouts = allLayouts((error, name) => console.error(name, error))

const describe = (item: object) => {
  const kept = Object.entries(item)
    .filter(([key, value]) => !NOTES.has(key) && value !== undefined && value !== USUAL[key])
    .filter(([key, value]) => !(key === 'blend' && value === 'on'))
    .map(([key, value]) => [key, key === 'opacity' ? Math.round(value * 255) : value])
    // Not the places on a texture
    .map(([key, value]) => [
      key,
      key === 'points' ? value.map((at: number[]) => at.slice(0, 2)) : value,
    ])
  if ('kind' in item && item.kind === 'text') {
    // Size of a text follows from its letters
    return JSON.stringify(kept.filter(([key]) => key !== 'width' && key !== 'height').toSorted())
  }
  return JSON.stringify(kept.toSorted(), (_, value) =>
    typeof value === 'number' ? Math.round((value + ASIDE) / CLOSE) * CLOSE : value
  )
}

// What the graphics card draws has other numbers in our lists

/** The original gives a picture that is not turned a box for all of it, also for what is empty. */
function turned(item: SpriteItem): Plain {
  if (item.turn !== 0) return item
  const { turn: _, ...more } = item
  const whole = pictureOf(item.file, item.picture)
  const { width, height } = whole
  const part = coveredPart(whole)
  const [across, down] = [item.width / part.width, item.height / part.height]
  return {
    ...more,
    x: item.x - part.x * across,
    y: item.y - part.y * down,
    width: width * across,
    height: height * down,
  }
}

const hex = (...parts: number[]) =>
  `#${parts.map(part => part.toString(16).padStart(2, '0')).join('')}`

/** The triangles of a model. Light up to 31 is a shade, more of it a warm glow (0046c340). */
function trianglesOf(game: Game, model: ModelItem): Plain[] {
  const items: Plain[] = []
  eachTriangle(game, model, model, 1, (corners, { tile, opacity }, light) => {
    const [a, b, c] = [0, 4, 8].map(at => [corners[at]!, corners[at + 1]!]) as [
      number[],
      number[],
      number[],
    ]
    const shade = Math.min(255, light * 8)
    const more = Math.min(256, Math.max(0, light * 5 - 160))
    items.push({
      kind: 'triangles',
      // The original turns those that show their back
      points: areaOf([a, b, c]) < 0 ? [c, b, a] : [a, b, c],
      colour: hex(shade, shade, shade),
      ...(tile < 256 && {
        tile,
        glow: hex(...[0xfd, 0xb9, 0x35].map(part => (part * more) >> 8)),
        // 0 shows even the empty texels, 1 blends by their opacity
        ...(opacity === 1 ? { blend: 'table' as const } : opacity && { opacity }),
      }),
    })
  })
  return items
}

function plain(game: Game, item: Item): Plain[] {
  if (item.kind === 'model') return trianglesOf(game, item)
  if (item.kind !== 'sprite') return [item]
  const { palette, ...more } = turned(item) as SpriteItem
  if (item.blend !== 'table' || palette === undefined) return [{ ...more, palette } as Plain]
  return [{ ...more, colour: colour(game, palette) } as Plain]
}

/** Twice the size of a shape, below 0 if it shows its back. */
const areaOf = (points: number[][]) =>
  points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]!
    return sum + x! * nextY! - nextX! * y!
  }, 0)

const SCREEN = { x: 0, y: 0, width: 640, height: 480 }
/** What lies outside of the screen, bars of no length, and the same solid thing painted twice, cannot be seen. */
const visible = (item: Plain, i: number, all: Plain[]) => {
  // The original copies the wall behind the menus without a drawing function, or fills the screen
  if (item.kind === 'sprite' && item.file.startsWith('febackg')) return false
  if (item.kind === 'area' && !('opacity' in item) && item.width >= 640 && item.height >= 480)
    return false
  if (i && !('opacity' in item) && describe(item) === describe(all[i - 1]!)) return false
  if (!overlap(item, SCREEN)) return false
  return item.kind === 'triangles' || item.kind === 'text' || item.width * item.height !== 0
}
/** The original also draws faces that show only their edge. We leave them out. */
const isEdge = (item: Plain) =>
  item.kind === 'triangles' && item.points && Math.abs(areaOf(item.points)) < EDGE
/** Where the original has a point of the map, in whole units. */
function projected(game: Game, screen: Screen, { x, y, height }: Spot) {
  // It only looks. With its hooks it would lead the camera of the game that is compared
  const mod = { value: () => ({ hook() {} }) }
  const camera = new CameraMan(Object.create(game, { mod }) as Game).at(1, 1)
  if (camera.globe) {
    const disc = new Disc(true)
    disc.look({ dt: 0, tickPart: 1, turnPart: 1, camera, screen }, flatCell(game))
    return disc.shows(x, y) ? { ...disc.locate(x, y) } : undefined
  }
  const view = new View(true)
  const matrix = new Int32Array(game.engine.memory.buffer, game.player.address, 9)
  view.look({ dt: 0, tickPart: 1, turnPart: 1, camera, screen }, matrix)
  const { found } = view
  if (!view.locate(x, y, height)) return undefined
  // The view has the middle of a pixel at a half. The original cuts, counting from the world's corner
  const across = Math.trunc(found.x - screen.panel - 0.5)
  return { x: screen.panel + across, y: Math.trunc(found.y - 0.5) }
}
/** What hangs at the pointer or on the map, counted from the corner of the screen like the original's. */
function fromCorner(game: Game, item: Plain, pointer: Pointer, screen: Screen): Plain[] {
  if (!item.at || !('x' in item)) return [item]
  const anchor =
    item.at === 'pointer'
      ? pointer
      : item.at === 'drag'
        ? { x: game.globals.middle_drag_x, y: game.globals.middle_drag_y }
        : projected(game, screen, item.at)
  const from = anchor && originOf(item, anchor, screen)
  return from ? [{ ...item, x: item.x + from.x, y: item.y + from.y }] : []
}
const place = (item: Plain | Box) =>
  'x' in item ? [item.x, item.y, item.width, item.height] : undefined
const overlap = (a: Plain, b: Plain | Box) => {
  const [one, two] = [place(a), place(b)]
  if (!one || !two) return true
  const apart = (i: 0 | 1) => one[i]! + one[i + 2]! <= two[i]! || two[i]! + two[i + 2]! <= one[i]!
  return !apart(0) && !apart(1)
}

/** Lines that say what is wrong, none if the lists agree. */
function differences(theirs: Drawn[], ours: Plain[]): string[] {
  const found: string[] = []
  const left = ours.map((item, i) => ({ item, i, text: describe(item) }))
  const matched: { item: Plain; i: number }[] = []
  for (const item of theirs) {
    const text = describe(item)
    const at = left.findIndex(other => other.text === text)
    if (at >= 0) matched.push(left.splice(at, 1)[0]!)
    else if (!isEdge(item)) found.push(`- ${text}  (${item.by})`)
  }
  found.push(...left.filter(({ item }) => !isEdge(item)).map(({ text }) => `+ ${text}`))
  for (let i = 1; i < matched.length; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [matched[j]!, matched[i]!]
      if (a.i > b.i && overlap(a.item, b.item)) {
        found.push(`order: ${describe(b.item)} belongs over ${describe(a.item)}`)
      }
    }
  }
  return found
}

/** By address, so a scene stays good when a function gets another name. */
const { functions, others } = program.description
const addressOf = (name: string) =>
  functions[name]?.address ?? others[name] ?? (Number(`0x${name}`) || name)
const elements = new Map([...layouts.stands].map(([by, names]) => [addressOf(by), names]))
const isOn = ({ globals }: Game, name: string) =>
  belongsTo(name, globals.interface_state, globals.interface_state_3 === SET_UP)
/** The element that stands for this on the screen that is on. */
const elementOf = ({ by }: Drawn, game: Game) =>
  elements.get(addressOf(by))?.find(name => isOn(game, name))

/** After a mission is decided the control panel is gone. */
const screenIn = ({ globals }: Game) =>
  screenOf(
    { width: 640, height: 480, ratio: 1 },
    globals.session_flags & NO_PANEL ? { panel: 0 } : {}
  )

/** Compares every element. `theirs` is all that the original drew. */
export function* compare(game: Game, all: Drawn[], pointer: Pointer) {
  const theirs = all.filter(({ layer }) => layer !== 'world').filter(visible)
  const screen = screenIn(game)
  for (const name of layouts.names()) {
    const wanted = theirs.filter(item => elementOf(item, game) === name)
    const shown = isOn(game, name)
    const ours = (shown ? layouts.get(name)!(game, screen) : [])
      .flatMap(item => plain(game, item))
      .flatMap(item => fromCorner(game, item, pointer, screen))
    const found = differences(wanted, ours.filter(visible))
    yield { name, count: wanted.length, found }
  }
}

/** What the original found under the pointer on info panels while it drew them, and what we find. */
function pointedOnPanels(game: Game, screen: Screen, { x, y }: Point): [string, string] {
  const { globals } = game
  const {
    panel,
    entry,
    explains,
    stays = [],
  } = pointedEntry(game, at => projected(game, screen, at), x, y)
  const theirs = {
    panel: globals.info_panel_pointed === 2,
    entry: globals.entry_pointed && [globals.entry_object, globals.entry_number],
    explains: globals.pointed_status,
    // Panels that stay for another reason do not count. One frame has gone since
    stays: game
      .list('info_panels', 'info_panel')
      .flatMap(({ frames_left, stay_frames }, i) =>
        stays.includes(i) && frames_left === stay_frames - 1 ? [i] : []
      ),
  }
  const ours = {
    panel: panel === true,
    entry: entry ? [entry.object, entry.number] : 0,
    explains: explains ?? 0,
    stays: stays.toSorted((a, b) => a - b),
  }
  return [JSON.stringify(theirs), JSON.stringify(ours)]
}

function main() {
  const named = process.argv.slice(2).filter(name => !name.startsWith('--'))
  const showAll = process.argv.includes('--all')
  let [good, bad] = [0, 0]
  const seen = new Set<string>()
  for (const scene of scenesIn(FOLDER, '.memory', named)) {
    const list = JSON.parse(readFileSync(`${FOLDER}/${scene}.json`, 'utf8')) as {
      size: [number, number]
      pointer: PointerPicture
      draws: Drawn[]
    }
    if (list.pointer) {
      const { picture, x, y, file } = list.pointer
      list.draws.push({ ...sprite(picture, x, y, { file }), by: 'update_screen_2' } as Drawn)
    }
    if (list.size[0] !== 640) continue // The original lays larger screens out differently, we do not
    const game = new Game(program)
    const { image, milliseconds } = readImage(gunzipSync(readFileSync(`${FOLDER}/${scene}.memory`)))
    game.restore(image)
    game.milliseconds = milliseconds
    if (showsOptions(game)) continue // We have settings of our own there
    for (const item of list.draws)
      if (item.layer !== 'world' && !elementOf(item, game)) seen.add(item.by)
    if (list.pointer && game.globals.info_panel_count) {
      const screen = screenIn(game)
      const [found, ours] = pointedOnPanels(game, screen, list.pointer)
      if (found === ours) good++
      else bad++
      if (found !== ours) console.log(`${scene}: pointer on panels\n  - ${found}\n  + ${ours}`)
    }
    // The original moves these while it draws them, so after the memory was written
    const { interface_state, interface_state_3 } = game.globals
    if (interface_state_3 !== SET_UP) {
      if (interface_state === PLAYING) game.engine.call('step_reward_flights', 0)
      if (interface_state === STAR_MAP) game.engine.call('draw_star_map')
      if (interface_state === CREDITS) game.engine.call('draw_credits')
    }
    for (const { name, count, found } of compare(game, list.draws, list.pointer)) {
      if (found.length) bad++
      else if (count) good++
      if (found.length)
        console.log(`${scene}: ${name} differs\n  ${found.slice(0, 12).join('\n  ')}`)
      else if (showAll && count) console.log(`${scene}: ${name}, ${count} items agree`)
    }
  }
  console.log(`${good} elements agree, ${bad} differ`)
  if (seen.size) console.log(`Nobody draws yet: ${[...seen].toSorted().join(' ')}`)
  process.exitCode = bad ? 1 : 0
}

if (import.meta.main) main()
