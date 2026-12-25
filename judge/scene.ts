/** Scenes of the original (judge/picture.py) for comparing our picture with them in Node. */
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CameraMan } from '../app/controls/camera.ts'
import { Banks, PEOPLE } from '../app/picture/banks.ts'
import { Colours } from '../app/picture/colours.ts'
import { Things } from '../app/picture/objects.ts'
import { Sorted } from '../app/picture/sorted.ts'
import { View } from '../app/picture/view.ts'
import type { Moment } from '../app/parts.ts'
import { screenOf } from '../app/screen.ts'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'

/** A line of the list of what the original drew. */
export interface Drawn {
  kind: string
  layer?: string
  by: string
  x: number
  y: number
  width: number
  height: number
  file?: string
  picture?: number
  mirror?: string
  opacity?: number
  colour?: string
  blend?: string
  texture?: string
  count?: number
  points?: [x: number, y: number, u: number, v: number][]
}

const FOLDER = process.env.SCENES ?? '.tools/reference'
const GAME = '.tools/game'
/** `session_flags` */
const [PAUSED, NO_PANEL] = [2, 4]

const names = new Map(
  readdirSync(GAME, { recursive: true, encoding: 'utf8' }).map(name => [name.toLowerCase(), name])
)
const contents = new Map<string, Uint8Array>()
const files = {
  load: async () => {},
  set: () => () => {},
  read(path: string) {
    if (!contents.has(path)) contents.set(path, readFileSync(`${GAME}/${names.get(path)}`))
    return contents.get(path)
  },
}
const program = readProgram()

export type Scene = ReturnType<typeof scenes> extends Generator<infer One> ? One : never

/** Scenes at 640 x 480 whose name starts with one of these, or all. */
export function* scenes(named: string[]) {
  for (const file of readdirSync(FOLDER).toSorted()) {
    const name = file.slice(0, -'.memory'.length)
    if (!file.endsWith('.memory')) continue
    if (named.length && !named.some(start => name.startsWith(start))) continue
    const { size, draws } = JSON.parse(readFileSync(`${FOLDER}/${name}.json`, 'utf8')) as {
      size: [number, number]
      draws: Drawn[]
    }
    const world = draws.filter(({ layer, by }) => layer === 'world' && /polyg|person/.test(by))
    if (size[0] !== 640 || !world.length) continue
    const game = new Game(program)
    game.restore(readImage(gunzipSync(readFileSync(`${FOLDER}/${file}`))).image)
    yield { name, world, ...prepare(game) }
  }
}

/** Our side of the same moment, rounded like the original. */
function prepare(game: Game) {
  // The original decides before its turn how a model blinks under the pointer
  const { state } = game
  if (Boolean(state.order_turn & 2) !== Boolean(game.globals.hover_blink)) state.order_turn--
  const colours = new Colours(game, files)
  colours.mission()
  const banks = new Banks(game, files, colours)
  banks.load()
  // The original makes splashes and dust while it draws
  game.rules.guarded(() => game.rules.call('draw_land'))
  const things = new Things(game)
  const view = new View(true)
  const panel = game.globals.session_flags & NO_PANEL ? 0 : 100
  const moment: Moment = {
    dt: 0,
    tickPart: 1,
    turnPart: turnPartOf(game),
    camera: new CameraMan(game).at(1, turnPartOf(game)),
    screen: screenOf({ width: 640, height: 480, ratio: 1 }, { panel }),
  }
  // The camera's rotation starts the record of the tribe
  view.look(moment, new Int32Array(game.rules.memory.buffer, game.player.address, 9))
  things.mission()
  things.gather(view.cell.value.x, view.cell.value.y)
  keepDrawn(game, things)
  return { moment, stage: { game, banks, things, view, exact: true, sorted: new Sorted(banks) } }
}

/** How far the original was on the way to the last turn, in the picture it drew from here. */
export function turnPartOf(game: Game): number {
  const { frame_counter, turns_last_second, frames_last_second, session_flags } = game.globals
  if (session_flags & PAUSED) return 0
  const since = new Map<number, number>()
  game.each(object => {
    if (!(object.flags3 & 0x100)) return
    const pictures = frame_counter - object.visit_stamp
    since.set(pictures, (since.get(pictures) ?? 0) + 1)
  })
  const [usual = 0] = [...since].toSorted((a, b) => b[1] - a[1])[0] ?? []
  return frames_last_second ? (usual * turns_last_second) / frames_last_second : 0
}

/**
 * The original draws land only in a part of the map that just fills the picture, and leaves
 * out who stands outside. We draw more land, so we draw these people too. Here they go.
 */
function keepDrawn(game: Game, things: Things): void {
  const { data } = game.rules
  const rows = game.rules.address('mesh_render_bounds_related_array')
  const { camera_x, camera_y } = game.player
  let kept = 0
  for (let i = 0; i < things.count; i++) {
    const address = things.address[i]!
    const column = near((data.getUint16(address + things.at.x, true) >> 9) - (camera_x >> 9))
    const row = near((data.getUint16(address + things.at.y, true) >> 9) - (camera_y >> 9))
    const at = rows + 4 * (row + 1)
    if (column < data.getInt16(at, true) || column >= data.getInt16(at + 2, true)) continue
    things.address[kept] = address
    things.id[kept] = things.id[i]!
    things.cell[kept] = things.cell[i]!
    things.kind[kept] = things.kind[i]!
    things.type[kept++] = things.type[i]!
  }
  things.count = kept
}

/** Column or row in the original's window of 220 cells around the camera. */
const near = (cells: number) => ((cells + 192) & 127) - 64 + 110

/** The pictures in the sorted list as the original's list writes them, nothing for triangles. */
export function written(banks: Banks, { buffer }: Sorted): (Drawn | undefined)[] {
  const numbers = banks.pictures.map(
    ({ left, top }) => new Map(Array.from(left, (x, i) => [`${x} ${top[i]}`, i]))
  )
  const palette = banks.colours.image.data as Uint8Array
  return Array.from({ length: buffer.count }, (_, i) => {
    const entry = [...buffer.data.subarray(16 * i, 16 * i + 16)] as const
    const [x, y, right, , , bottom, u, v, end, , , , , opacity, tint, kind] = entry
    if (kind! >= 16) return undefined
    const file = kind! >> 1
    const mirrored = end! < u!
    const picture = numbers[file]!.get(`${Math.min(u!, end!)} ${v}`)!
    // Entries leave out the empty margins, the original's list has them
    const sizes = banks.pictures[file]!
    const [wide, high] = [sizes.width[picture]!, sizes.height[picture]!]
    const [cutWide, cutHigh] = [sizes.cutWidth[picture]!, sizes.cutHeight[picture]!]
    const [across, down] = [(right! - x!) / cutWide, (bottom! - y!) / cutHigh]
    const before = sizes.cutLeft[picture]!
    const colour = tint! < 0 ? 'ffffff' : hex(palette.subarray(4 * tint!, 4 * tint! + 3))
    return {
      kind: 'sprite',
      by: '',
      file: file === PEOPLE ? 'hspr0-0' : 'hfx0-0',
      picture,
      x: tidy(x! - (mirrored ? wide - before - cutWide : before) * across),
      y: tidy(y! - sizes.cutTop[picture]! * down),
      width: tidy(wide * across),
      height: tidy(high * down),
      ...(mirrored && { mirror: 'x' }),
      opacity: Math.round(opacity! * 1000) / 1000,
      colour: `#${colour}`,
      blend: kind! & 1 ? 'table' : opacity! < 1 ? 'on' : 'off',
    }
  })
}

/** Without what the short numbers of an entry leave. */
const tidy = (value: number) => Math.round(value * 1000) / 1000 + 0
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
/** A sprite in words, for comparing. */
export const describe = (d: Drawn) =>
  `${d.file} ${d.picture} at ${d.x} ${d.y} size ${d.width} ${d.height} ${d.mirror ?? ''} ` +
  `opacity ${d.opacity ?? 1} colour ${d.colour ?? '#ffffff'} ${d.blend ?? 'off'}`
