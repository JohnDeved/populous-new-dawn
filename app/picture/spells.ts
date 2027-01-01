import { offsets } from '../../bridge/game.ts'
import { WHOLE } from '../../bridge/shared.ts'
import type { Moment, Part } from '../parts.ts'
import { BRIGHT, GLASS, MODES, PLAIN, SOFT, TILES } from './banks.ts'
import { LAMP } from './hd/effects.ts'
import { BOLT, DEBRIS, INSECTS } from './objects.ts'
import { CUT, DARKER, PANE, ROUND } from './records.ts'
import { Size } from './size.ts'
import { LIES, SHINES, SIDE } from './sorted.ts'
import type { Painted } from './sprites.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'
import { bucketOf, meanOf, STEP } from './view.ts'

/** Added to the depth of bolts and insects. */
const BIAS = -128
/** Half the width of a bolt and of its branches, in texels, and opacity of the bolt. */
const [WIDE, THIN, BRIGHTNESS] = [4, 2, 200 / 255]
/** Length of the first branches, height of one step, and the shortest branch, in texels. */
const [BRANCH, STEP_DOWN, SHORTEST] = [100, 12, 4]
/** Numbers of a bolt: bucket, thing, both ends on the screen, and units for a texel there. */
const BOLT_SIZE = 7
/** An insect flies with five others beside it. Its picture hangs here. */
const [OTHERS, LEFT, ABOVE] = [5, 5, 10]
/** Fields of insects: place of the first of the others, and palette number. */
const [BESIDE, COLOUR] = [0x76, 0x8a]
/**
 * Fields of flying debris: three numbers for each corner, how many corners, mode without a face,
 * its face in the bank, change of angle, tilt and roll in a turn, and that it is cut wood.
 */
const [CORNERS, COUNT, MODE, FACE, TURN, TILTS, ROLLS, WOOD] = [
  0x7a, 0x92, 0x93, 0x94, 0x98, 0x9a, 0x9c, 0x9e,
]
/** Mode of a face of cut wood. */
const WOOD_MODE = 7
/** Corners of a whole tile, for debris without a face. */
const WHOLE_TILE = [0, 0, 1, 0, 1, 1, 0, 1]
/** The two triangles of a square, in the original's order, and the only one of a triangle. */
const HALVES = [0, 2, 3, 0, 1, 2]

/** What spells and blasts add, as entries of the sorted list. */
export class Spells {
  private readonly stage: Painted
  private readonly size: Size
  private readonly at
  private readonly face
  private readonly faceSize: number
  /** Bolts of this picture. */
  private bolts = new Float32Array(8 * BOLT_SIZE)
  private count = 0
  private random = 0
  /** The corners of a piece of debris: right, up and away from the camera; x, y, depth in the picture. */
  private readonly corners = new Float64Array(12)
  private readonly screen = new Float64Array(12)
  private readonly edges = new Float64Array(6)
  private readonly tribeTiles: number

  constructor(stage: Painted) {
    this.stage = stage
    this.size = new Size(stage)
    const { game } = stage
    this.at = { ...offsets(game, 'object'), ...offsets(game, 'building') }
    this.face = offsets(game, 'facs0_struct')
    this.faceSize = game.sizeOf('facs0_struct')
    this.tribeTiles = game.engine.address('tile_has_tribe_versions')
  }

  draw(moment: Moment): void {
    const { things } = this.stage
    this.count = 0
    this.size.look(moment)
    for (let i = 0; i < things.count; i++) {
      const kind = things.kind[i]!
      if (kind === BOLT) this.bolt(i, moment)
      else if (kind === INSECTS) this.insects(i, moment)
      else if (kind === DEBRIS) this.debris(i, moment)
    }
    if (this.count) this.lightning()
  }

  /**
   * Something stands at the place that was found last. The original draws nothing that hangs above
   * the picture. And here far beside it.
   */
  private outside({ screen }: Moment, bucket: number): boolean {
    const { found } = this.stage.view
    this.size.stand(bucket)
    const { room } = this.size
    return found.y < 0 || found.x < screen.panel - room || found.x > screen.width + room
  }

  /** One of the segments between the sky and the target. */
  private bolt(i: number, moment: Moment): void {
    const { game, view, things } = this.stage
    const { data } = game.engine
    const { at, size } = this
    const address = things.address[i]!
    const x = data.getUint16(address + at.x, true)
    const y = data.getUint16(address + at.y, true)
    const height = data.getInt16(address + at.height, true)
    if (!view.locate(x, y, height)) return
    const { found } = view
    const bucket = bucketOf(found.depth, BIAS)
    if (this.outside(moment, bucket)) return
    if (this.count * BOLT_SIZE === this.bolts.length) this.bolts = twice(this.bolts)
    const { bolts } = this
    const { panel } = moment.screen
    const to = this.count++ * BOLT_SIZE
    bolts[to] = bucket
    bolts[to + 1] = i
    bolts[to + 2] = size.place(found.x, panel)
    bolts[to + 3] = size.place(found.y, 0)
    bolts[to + 6] = size.unit
    this.stage.hd?.lamps.add(x, y, height, LAMP.bolt, 0.5, things.id[i]!)
    const endX = x + data.getInt16(address + at.push_x, true)
    const endY = y + data.getInt16(address + at.push_y, true)
    view.locate(endX, endY, height + data.getInt16(address + at.push_height, true))
    bolts[to + 4] = size.place(found.x, panel)
    bolts[to + 5] = size.place(found.y, 0)
  }

  /**
   * Draws the bolts from back to front, because their branches follow the original's row of
   * random numbers. It goes on with every picture, ours only with every tick.
   */
  private lightning(): void {
    const { game, sorted, things, exact } = this.stage
    const { bolts } = this
    const { cosmetic_random, frame_counter } = game.globals
    this.random = (exact ? cosmetic_random : cosmetic_random + frame_counter) | 0
    for (let left = this.count; left; left--) {
      let last = 0
      for (let i = 0; i < this.count; i++) {
        if (bolts[i * BOLT_SIZE]! >= bolts[last * BOLT_SIZE]!) last = i
      }
      const at = last * BOLT_SIZE
      const x = bolts[at + 2]!
      const y = bolts[at + 3]!
      const thing = bolts[at + 1]!
      const unit = bolts[at + 6]!
      sorted.begin(bolts[at]!, things.cell[thing]!, STEP.sprite, thing)
      sorted.kind = SHINES + 6
      sorted.strip(x, y, bolts[at + 4]!, bolts[at + 5]!, WIDE * unit, BRIGHTNESS)
      this.branch(x, y, unit, 0, 0, BRANCH)
      bolts[at] = -1
    }
  }

  /**
   * A branch falls to one side, and new ones leave it (00475350). It begins `right` and `down` of
   * the start of its bolt, in texels of so many units.
   */
  private branch(
    x: number,
    y: number,
    unit: number,
    right: number,
    down: number,
    length: number
  ): void {
    if (length <= SHORTEST) return
    const { sorted } = this.stage
    const side = this.next() & 1 ? 1 : -1
    const half = length >> 1
    const steps = Math.trunc((half + (this.next() % half) + STEP_DOWN - 1) / STEP_DOWN)
    for (let i = 0; i < steps; i++) {
      const from = right
      right += side * (this.next() % STEP_DOWN)
      const top = y + down * unit
      down += STEP_DOWN
      sorted.strip(x + from * unit, top, x + right * unit, y + down * unit, THIN * unit, 1)
      if (!(this.next() & 3)) this.branch(x, y, unit, right, down, half)
    }
  }

  /** The original's random numbers, `cosmetic_random`. */
  private next(): number {
    const mixed = (Math.imul(this.random, 0x24a1) + 0x24df) | 0
    this.random = (mixed >>> 13) | (mixed << 19)
    return this.random >>> 0
  }

  /** Six insects of a swarm. */
  private insects(i: number, moment: Moment): void {
    const { size } = this
    const { game, sorted, things, view, exact } = this.stage
    const { data, bytes } = game.engine
    const address = things.address[i]!
    things.locate(things.id[i]!, moment.turnPart, exact)
    for (let one = 0; one <= OTHERS; one++) {
      const beside = address + BESIDE + 4 * (one - 1)
      const x = one ? things.shownX + data.getInt16(beside, true) : things.shownX
      const y = one ? things.shownY + data.getInt16(beside + 2, true) : things.shownY
      if (!view.locate(x, y, things.shownHeight)) continue
      const { found } = view
      const bucket = bucketOf(found.depth, BIAS)
      if (this.outside(moment, bucket)) continue
      const { unit } = size
      sorted.begin(bucket, things.cell[i]!, STEP.sprite, i)
      sorted.light(LIES, x, y, things.shownHeight)
      sorted.insect(
        size.place(found.x, moment.screen.panel) - LEFT * unit,
        size.place(found.y, 0) - ABOVE * unit,
        unit,
        bytes[address + COLOUR]!
      )
    }
  }

  /** A piece of a building, thrown and turning (00470160). It shows both sides. */
  private debris(i: number, moment: Moment): void {
    const { game, banks, things } = this.stage
    const { data, bytes } = game.engine
    const { at, face, corners, edges, screen } = this
    const { screen: size } = moment
    const address = things.address[i]!
    const index = data.getInt16(address + FACE, true)
    const own = index < 0 ? 0 : game.globals.facs0_mem + index * this.faceSize
    const count = own ? bytes[own + face.num_points]! : bytes[address + COUNT]!
    if (!this.placeCorners(i, count, moment.turnPart)) return

    const wood = bytes[address + WOOD]! !== 0
    const mode = own ? bytes[own + face.mode]! : bytes[address + MODE]! + 1
    if (!mode) return
    const bits = MODES[wood ? WOOD_MODE : mode] ?? 0
    let tile = own
      ? data.getUint16(own + face.tile, true)
      : data.getUint16(address + at.sprite, true)
    if (bytes[this.tribeTiles + tile]! & 1) tile += data.getInt8(address + at.tribe)
    if (wood) tile = CUT
    const shown = (banks.shownTiles.image.data as Float32Array)[tile & 255]!
    // The original takes its light as the camera sees it, not as the sun does
    for (let k = 0; k < 6; k++) edges[k] = corners[3 + k]! - corners[k % 3]!
    let light = banks.lightOf(edges, false)
    const uvs = own && !wood ? own + face.point_1_u : 0
    for (let half = count === 4 ? 0 : 3; half < HALVES.length; half += 3) {
      const two = 3 * HALVES[half + 1]!
      const three = 3 * HALVES[half + 2]!
      const left = Math.max(screen[0]!, screen[two]!, screen[three]!) < size.panel
      const right = Math.min(screen[0]!, screen[two]!, screen[three]!) >= size.width
      const low = Math.min(screen[1]!, screen[two + 1]!, screen[three + 1]!) >= size.height
      if (left || right || low) continue
      const depth = meanOf(screen[2]! + screen[two + 2]! + screen[three + 2]!)
      // The original darkens the second half once more, if the first is in the picture
      if (screen[2]! > DARKER) light = Math.max(light + Math.ceil((DARKER - screen[2]!) / 256), 1)
      const { sorted } = this.stage
      // They came last, so they are on top of the models of their cell
      sorted.begin(bucketOf(depth, 0), things.cell[i]!, STEP.model, i - things.count)
      const kind = bits & BRIGHT ? SHINES + 2 : SIDE
      sorted.light(kind, screen[2]!, screen[two + 2]!, screen[three + 2]!)
      const entry = sorted.triangle(
        bits & PLAIN ? TILES : shown,
        bits & BRIGHT ? Math.max(light, 32) : light,
        bits & GLASS ? PANE : bits & SOFT ? 1 : 0
      )
      for (let k = 0; k < 3; k++) {
        const corner = HALVES[half + k]!
        const u = uvs ? data.getInt32(uvs + 8 * corner, true) / WHOLE : WHOLE_TILE[2 * corner]!
        const v = uvs
          ? data.getInt32(uvs + 8 * corner + 4, true) / WHOLE
          : WHOLE_TILE[2 * corner + 1]!
        sorted.corner(entry, k, screen[3 * corner]!, screen[3 * corner + 1]!, u, v)
      }
    }
  }

  /** Finds the corners of a piece of debris in the picture. False: one is behind the camera. */
  private placeCorners(i: number, count: number, turnPart: number): boolean {
    const { game, things, view, exact } = this.stage
    const { data } = game.engine
    const { at, corners, screen } = this
    const address = things.address[i]!
    things.locate(things.id[i]!, turnPart, exact)
    // The original does not turn it between two turns
    const back = exact ? 0 : turnPart - 1 - things.ahead
    const angle = this.turned(address, at.angle, TURN, back)
    const tilt = this.turned(address, at.tilt, TILTS, back)
    const roll = this.turned(address, at.roll, ROLLS, back)
    const sinA = Math.sin(angle)
    const cosA = Math.cos(angle)
    const sinT = Math.sin(tilt)
    const cosT = Math.cos(tilt)
    const sinR = Math.sin(roll)
    const cosR = Math.cos(roll)
    for (let k = 0; k < 3 * count; k += 3) {
      const x = data.getInt16(address + CORNERS + 2 * k, true)
      const y = data.getInt16(address + CORNERS + 2 * k + 2, true)
      const z = data.getInt16(address + CORNERS + 2 * k + 4, true)
      const up = y * cosT - z * sinT
      const away = y * sinT + z * cosT
      const right = x * cosR - up * sinR
      const high = x * sinR + up * cosR
      const east = right * cosA + away * sinA
      const north = away * cosA - right * sinA
      const toX = things.shownX + 2 * (exact ? Math.floor(east) : east)
      const toY = things.shownY + 2 * (exact ? Math.floor(north) : north)
      const height = things.shownHeight + (exact ? Math.floor(high) : high)
      if (!view.locate(toX, toY, height)) return false
      const { found } = view
      screen[k] = found.x
      screen[k + 1] = found.y
      screen[k + 2] = found.depth
      corners[k] = found.across
      corners[k + 1] = found.above
      corners[k + 2] = found.depth
    }
    return true
  }

  /** An angle that changes with every turn, `back` turns before now. */
  private turned(address: number, field: number, change: number, back: number): number {
    const { data } = this.stage.game.engine
    const now = data.getInt16(address + field, true)
    return (now + data.getInt16(address + change, true) * back) * ROUND
  }
}

/** Bolts, insects and debris, sorted. Tornadoes and smoke are in sprites.ts. */
export function spells(stage: Stage): Part {
  const list = new Spells(stage)
  return { draw: moment => list.draw(moment) }
}
