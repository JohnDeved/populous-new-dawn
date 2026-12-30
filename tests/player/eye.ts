/**
 * What the player's 640 x 480 picture shows, and where, without a graphics card. It is the page's
 * own code: the same projection, and the same search for what lies under the pointer.
 *
 * In the tick with the click call `look()`, then give the game what `find`, `findGround` or `under`
 * returns. In the next tick the camera and people have moved.
 */
import { Banks } from '../../app/picture/banks.ts'
import { Colours } from '../../app/picture/colours.ts'
import { Disc } from '../../app/picture/disc.ts'
import { originalPart } from '../../bridge/drawn-land.ts'
import { STANDARD } from '../../app/picture/looks.ts'
import { Ground } from '../../app/picture/ground.ts'
import { FRAME, Things } from '../../app/picture/objects.ts'
import { Pointer } from '../../app/picture/pick.ts'
import { Points, Records, STRIDE } from '../../app/picture/records.ts'
import { Sorted } from '../../app/picture/sorted.ts'
import { Sprites } from '../../app/picture/sprites.ts'
import { View } from '../../app/picture/view.ts'
import type { Camera, Files, Moment } from '../../app/parts.ts'
import { screenOf } from '../../app/screen.ts'
import { TURN } from '../../bridge/clock.ts'
import type { Game, Pointed } from '../../bridge/game.ts'
import type { Records as Names } from '../../bridge/names.ts'
import { GLOBE, NO_PANEL } from '../../bridge/situation.ts'
import { packedFiles } from '../packs.ts'

export interface Place {
  x: number
  y: number
}
export type Box = [left: number, top: number, right: number, bottom: number]

/** The part of the picture that shows the world. */
export const WORLD: Box = [120, 0, 640, 480]
const [WIDTH, HEIGHT] = [640, 480]
/** Half a cell: a click on the ground may be so far off. */
export const HALF_CELL = 256
const FLAT = 0x100

/** The game's files, once per process. */
const files = packedFiles()
export async function openFiles(mission: number): Promise<Files> {
  await files.load('core', `mission ${mission}`)
  return files
}

const short = (way: number) => (way << 16) >> 16
export const apart = (a: Place, b: Place) => Math.hypot(short(a.x - b.x), short(a.y - b.y))

/** A thing without what changes: its id is enough. */
type Thing = Pick<Names['object'], 'id'>

export class Eye {
  readonly game: Game
  readonly view: View
  readonly ground: Ground
  readonly things: Things
  readonly pointer: Pointer
  private readonly records: Records
  private readonly points: Points
  private readonly sprites: Sprites
  private readonly sorted: Sorted
  private readonly disc: Disc
  private readonly banks: Banks
  private readonly exact: boolean
  private readonly preset: Names['view_settings']
  private camera!: Camera
  /** As the page's clock counts, see bridge/clock.ts: milliseconds, and those of the last turn. */
  private time = 0
  private lastTurn: number | undefined

  /** `exact`: whole numbers like the original with its card. Else as the page draws. */
  constructor(game: Game, given: Files, { exact = false } = {}) {
    this.game = game
    this.exact = exact
    const colours = new Colours(game, given)
    colours.mission()
    const banks = (this.banks = new Banks(game, given, colours, exact))
    banks.load()
    const view = (this.view = new View(exact))
    const things = (this.things = new Things(game, exact ? originalPart(game) : undefined))
    const ground = (this.ground = new Ground(game, given))
    const records = (this.records = new Records(game, banks, things, exact))
    const sorted = (this.sorted = new Sorted(banks))
    const disc = (this.disc = new Disc(exact))
    const stage = {
      game,
      files: given,
      colours,
      banks,
      things,
      view,
      ground,
      records,
      sorted,
      disc,
      exact,
      looks: STANDARD,
    }
    this.sprites = new Sprites(stage)
    this.pointer = new Pointer(stage)
    this.points = new Points(stage)
    this.preset = game.view('view_settings', game.engine.address('current_view'))
    game.events.on('tick', turn => {
      this.time += game.tickLength
      if (turn) this.lastTurn = this.lastTurn === undefined ? this.time : this.lastTurn + TURN
    })
  }

  /** How far people are on the way of the last turn, in the last picture before the next tick. */
  get turnPart(): number {
    if (this.lastTurn === undefined) return 1
    return Math.min(Math.max((this.time - this.lastTurn) / TURN, 0), 1)
  }

  /**
   * Take the picture that the player sees now. The camera is the one of the engine: the page can be a
   * fraction of a unit off, and up to one step behind a person whom the camera follows.
   */
  look(turnPart = this.turnPart): Moment {
    const { game, view, ground, things, preset } = this
    const { player, globals } = game
    const onGlobe = globals.draw_mode === GLOBE
    const camera: Camera = (this.camera = {
      x: player.camera_x & 0xffff,
      y: player.camera_y & 0xffff,
      angle: player.camera_angle,
      curvature: preset.curvature,
      scale: player.camera_scale,
      pitch: player.camera_pitch,
      centreX: preset.centre_offset_x,
      centreY: preset.centre_offset_y,
      horizon: preset.horizon_row,
      globe: onGlobe ? Math.max(1 - globals.globe_flat / FLAT, 0.001) : 0,
      preset: globals.vconfig_index_start,
      ...(game.shake && { shake: game.shake }),
    })
    const screen = screenOf(
      { width: WIDTH, height: HEIGHT, ratio: 1 },
      globals.session_flags & NO_PANEL ? { panel: 0 } : {}
    )
    const moment: Moment = { dt: 0, tickPart: 1, turnPart, camera, screen }
    const { exact } = this
    view.look(
      moment,
      exact ? new Int32Array(game.engine.memory.buffer, player.address, 9) : undefined
    )
    if (onGlobe) this.disc.look(moment, 1)
    ground.part.value = turnPart
    ground.turn()
    ground.turn()
    if (!onGlobe) {
      // What it finds must not depend on when it looked before
      things.mission()
      this.records.mission()
      things.gather(view.cell.value.x, view.cell.value.y)
      things.clear()
      this.sorted.clear()
      this.records.update()
      this.sprites.draw(moment)
    }
    this.pointer.look(moment)
    return (this.moment = moment)
  }
  private moment!: Moment

  /** The place under the camera, for the player's camera keys. */
  get at(): Readonly<Camera> {
    return this.camera
  }

  /** Where a place of the map is on the screen, without looking whether something hides it. */
  spot({ x, y }: Place, height = this.ground.heightAt(x & 0xffff, y & 0xffff)): Place | undefined {
    const found = this.pointer.project(x, y, height)
    return found && { x: found.x, y: found.y }
  }

  /** What the page finds under the pointer there. */
  under(x: number, y: number): Pointed {
    return this.pointer.pick(x, y)
  }

  /** The place of a thing in the list of this picture. */
  private numberOf({ id }: Thing): number {
    const { things } = this
    for (let i = 0; i < things.count; i++) if (things.id[i] === id) return i
    return -1
  }

  /** The picture of a person, or the box around the model of a thing. Undefined: not in the picture. */
  box(thing: Thing): Box | undefined {
    const { things, records, points, view, banks, game } = this
    const i = this.numberOf(thing)
    if (i < 0) return undefined
    const [x, y, width, height] = things.frame.subarray(FRAME * i, FRAME * i + 4) as unknown as Box
    if (width) return [x, y, x + width, y + height]
    const at = things.address[i]! + things.at.sprite
    const count = banks.models.pointCount[game.engine.data.getUint16(at, true)]!
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let record = 0; record < records.count; record++) {
      if (records.thing[record] !== i) continue
      points.of(records.data, record * STRIDE, this.moment.turnPart)
      for (let k = 0; k < count; k++) {
        points.take(k)
        if (!view.locate(points.x, points.y, points.height)) continue
        left = Math.min(left, view.found.x)
        right = Math.max(right, view.found.x)
        top = Math.min(top, view.found.y)
        bottom = Math.max(bottom, view.found.y)
      }
    }
    return right > left ? [left, top, right, bottom] : undefined
  }

  /** The pointer on a person or a thing where nothing hides it. */
  find(thing: Thing, inside: Box = WORLD): Pointed | undefined {
    const box = this.box(thing)
    if (!box) return undefined
    const [left, top, right, bottom] = shared(box, inside)
    if (left > right || top > bottom) return undefined
    const [middleX, middleY] = [Math.round((left + right) / 2), Math.round((top + bottom) / 2)]
    const isIt = ({ person, thing: other }: Pointed) => (person ?? other) === thing.id
    for (const step of [4, 1]) {
      const places: [number, number, number][] = []
      for (let y = middleY % step; y <= bottom; y += step)
        for (let x = middleX % step; x <= right; x += step)
          if (x >= left && y >= top) places.push([x, y, Math.hypot(x - middleX, y - middleY)])
      // The middle first
      places.sort((a, b) => a[2] - b[2])
      for (const [x, y] of places.slice(0, 1500)) {
        const pointed = this.under(x, y)
        if (isIt(pointed)) return pointed
      }
    }
    return undefined
  }

  /**
   * The pointer on the ground, at most `off` units from this place, with nobody and nothing in between.
   * Undefined if the place is not in the picture, or hidden.
   */
  findGround(place: Place, off = HALF_CELL, inside: Box = WORLD): Pointed | undefined {
    const spot = this.spot(place)
    if (!spot) return undefined
    const [left, top, right, bottom] = inside
    const [middleX, middleY] = [Math.round(spot.x), Math.round(spot.y)]
    let best: Pointed | undefined
    let least = off
    for (let far = 0; far <= 12; far++) {
      for (let y = -far; y <= far; y++) {
        const step = Math.abs(y) === far ? 1 : 2 * far || 1
        for (let x = -far; x <= far; x += step) {
          const [atX, atY] = [middleX + x, middleY + y]
          if (atX < left || atX >= right || atY < top || atY >= bottom) continue
          const pointed = this.under(atX, atY)
          if (!pointed.ground || pointed.person || pointed.thing) continue
          const way = apart(pointed.ground, place)
          if (way < least) [best, least] = [pointed, way]
        }
      }
      if (best) return best
    }
    return undefined
  }
}

const shared = (a: Box, b: Box): Box => [
  Math.ceil(Math.max(a[0], b[0])),
  Math.ceil(Math.max(a[1], b[1])),
  Math.floor(Math.min(a[2], b[2] - 1)),
  Math.floor(Math.min(a[3], b[3] - 1)),
]
