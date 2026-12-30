/**
 * Our side of the pictures of tests/original/turning.py: the triangles of the ground and of the models around a
 * place, and which of them is seen at each pixel. For turning.ts and turning-page.ts.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CameraMan } from '../../app/controls/camera.ts'
import { Banks, HIDDEN, SOFT } from '../../app/picture/banks.ts'
import { Colours } from '../../app/picture/colours.ts'
import { originalPart } from '../../bridge/drawn-land.ts'
import { Facet } from '../../app/picture/facet.ts'
import { Ground } from '../../app/picture/ground.ts'
import { Things } from '../../app/picture/objects.ts'
import { Records, STRIDE, Triangles } from '../../app/picture/records.ts'
import { cellOf, EYE, paintOf, REACH, STEP, View } from '../../app/picture/view.ts'
import type { Moment, Screen } from '../../app/parts.ts'
import { PANEL } from '../../app/screen.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { NO_PANEL } from '../../bridge/situation.ts'
import { readImage } from '../../bridge/image.ts'
import { files, turnPartOf } from './scene.ts'

/** Bit of `session_flags`. */
/** What stands at a pixel. */
export const [NOTHING, GROUND, MODEL, OTHER] = [0, 1, 2, 3]

/** A picture of turning.py. */
export interface Turned {
  kind: string
  id: number
  sprite: number
  stage: number
  view: number
  slope: number
  sunk: number
  angle: number
  changed: [address: number, content: string][]
  /** From back to front: number of the object or 0 for the ground, and its corners. */
  triangles: number[][]
}

/** The pictures of a folder, scene by scene. */
export function* turned(folder: string, scenes: string[], only?: string) {
  for (const file of readdirSync(folder).toSorted()) {
    const scene = file.slice(0, -'.json'.length)
    if (!file.endsWith('.json') || (scenes.length && !scenes.includes(scene))) continue
    const all = JSON.parse(readFileSync(`${folder}/${file}`, 'utf8')) as Turned[]
    const pictures = all.filter(({ kind }) => !only || kind === only)
    if (pictures.length) yield { scene, pictures }
  }
}

export const nameOf = (scene: string, picture: Turned) => {
  const { kind, sprite, stage, id, view, slope, sunk, angle } = picture
  const more = `${slope ? `-slope${slope}` : ''}${sunk ? `-sunk${sunk}` : ''}`
  return `${scene}-${kind}-model${sprite}-stage${stage}-${id}-view${view}${more}-${angle}`
}

/**
 * Change the memory for a picture, after undoing the changes for the one before. Returns what undoes
 * these. It also runs in the page, so it uses nothing from outside.
 */
export function change(bytes: Uint8Array, changed: Turned['changed'], before: Turned['changed']) {
  const write = ([at, content]: Turned['changed'][number]) =>
    bytes.set(
      content.match(/../g)!.map(byte => parseInt(byte, 16)),
      at
    )
  before.forEach(write)
  const undo = changed.map(([at, content]): Turned['changed'][number] => [
    at,
    Array.from(bytes.subarray(at, at + content.length / 2), byte =>
      byte.toString(16).padStart(2, '0')
    ).join(''),
  ])
  changed.forEach(write)
  return undo
}

export interface Triangle {
  what: number
  /** x and y of the corners, in units. */
  screen: Float64Array
  depths: Float64Array
  paint: number
  /** The card blends it with what is behind. */
  soft: boolean
}

/** Paints a triangle into `out`, or only where it is nearer than what `nearest` has. */
function fill(
  out: Uint8Array,
  { what, screen, depths }: Triangle,
  { width, height, scale, panel }: Screen,
  nearest?: Float32Array
): void {
  const [ax, ay, bx, by, cx, cy] = Array.from(screen, v => v * scale) as [
    ...[number, number, number],
    ...[number, number, number],
  ]
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  if (!area) return
  const row = Math.round(width * scale)
  const top = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5))
  const bottom = Math.min(height * scale - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
  const left = Math.max(panel * scale, Math.ceil(Math.min(ax, bx, cx) - 0.5))
  const right = Math.min(row - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const [px, py] = [x + 0.5 - ax, y + 0.5 - ay]
      const second = (px * (cy - ay) - py * (cx - ax)) / area
      const third = ((bx - ax) * py - (by - ay) * px) / area
      if (second < 0 || third < 0 || second + third > 1) continue
      const at = y * row + x
      if (nearest) {
        const near =
          (1 - second - third) / (depths[0]! + EYE) +
          second / (depths[1]! + EYE) +
          third / (depths[2]! + EYE)
        if (near <= nearest[at]!) continue
        nearest[at] = near
      }
      out[at] = what
    }
  }
}

const pixels = ({ width, height, scale }: Screen) =>
  Math.round(width * scale) * Math.round(height * scale)

/** What is seen of triangles that are painted one after the other. */
export function painted(triangles: Triangle[], screen: Screen): Uint8Array {
  const out = new Uint8Array(pixels(screen))
  for (const triangle of triangles) fill(out, triangle, screen)
  return out
}

/** What is in front in truth, by the depth of each pixel. */
export function inFront(triangles: Triangle[], screen: Screen): Uint8Array {
  const out = new Uint8Array(pixels(screen))
  const nearest = new Float32Array(out.length)
  for (const triangle of triangles) fill(out, triangle, screen, nearest)
  return out
}

const program = readProgram()

/** Our side of a scene, for any camera. */
export class Ours {
  private readonly game = new Game(program)
  private readonly banks: Banks
  private readonly things: Things
  private readonly ground: Ground
  readonly part: number
  /** Width of the control panel. Behind the end of a mission there is none. */
  readonly panel: number
  private before: Turned['changed'] = []

  constructor(scene: string) {
    const { game } = this
    game.restore(readImage(gunzipSync(readFileSync(`.tools/reference/${scene}.memory`))).image)
    const colours = new Colours(game, files)
    colours.mission()
    this.banks = new Banks(game, files, colours)
    this.banks.load()
    // The original makes splashes and dust while it draws
    game.engine.guarded(() => game.engine.call('draw_land'))
    this.part = turnPartOf(game)
    this.panel = game.globals.session_flags & NO_PANEL ? 0 : PANEL
    this.things = new Things(game)
    this.ground = new Ground(game, files)
  }

  /** The triangles from back to front: of the original's part of the map, or of all that we draw. */
  triangles({ changed, id }: Turned, screen: Screen, exact: boolean, all = false): Triangle[] {
    const { game, banks, things, ground, part } = this
    const { engine } = game
    this.before = change(engine.bytes, changed, this.before)
    things.mission()
    ground.mission(!exact)
    const view = new View(exact)
    const camera = new CameraMan(game).at(1, part)
    const moment: Moment = { dt: 0, tickPart: 1, turnPart: part, camera, screen }
    // The camera's rotation starts the record of the tribe
    const matrix = new Int32Array(engine.memory.buffer, game.player.address, 9)
    view.look(moment, exact ? matrix : undefined)
    things.gather(view.cell.value.x, view.cell.value.y)
    const isDrawn = all ? () => true : originalPart(game)
    const out: Triangle[] = []
    const stage = { game, banks, view, ground, exact }
    const add = (what: number, from: Facet | Triangles, cell: number, step: number, soft = false) =>
      out.push({
        what,
        screen: from.screen.slice(),
        depths: from.depths.slice(),
        paint: paintOf(from.bucket, cell, step),
        soft,
      })

    const records = new Records(game, banks, things)
    records.update()
    const faces = new Triangles(stage)
    for (let i = 0; i < records.count; i++) {
      const { data, thing } = records
      const at = i * STRIDE
      const cell = things.cell[thing[i]!]!
      const side = 2 * REACH + 1
      if (!isDrawn((cell % side) - REACH, Math.floor(cell / side) - REACH)) continue
      const what = things.id[thing[i]!] === id ? MODEL : OTHER
      faces.of(data, at, part)
      for (let n = data[at + 12]!; n < data[at + 12]! + data[at + 13]!; n++) {
        const bits = banks.models.triangles[16 * n + 3]!
        if (!faces.take(n) || (bits & HIDDEN && !faces.cut)) continue
        add(what, faces, cell, faces.step, (bits & SOFT) !== 0 || faces.cut)
      }
    }
    const facet = new Facet(stage)
    for (let row = -REACH; row <= REACH; row++) {
      for (let column = -REACH; column <= REACH; column++) {
        if (!isDrawn(column, row)) continue
        const first = facet.first(column, row)
        for (const half of [first, first + 1]) {
          if (facet.place(column, row, half)) add(GROUND, facet, cellOf(column, row), STEP.land)
        }
      }
    }
    // At the same place what comes first is on top
    return out.toReversed().toSorted((a, b) => b.paint - a.paint)
  }
}
