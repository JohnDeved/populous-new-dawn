/**
 * Marks on the world: plans and places for buildings, the selection box, the brackets around a
 * person. All are entries of the sorted list.
 */
import { type Game, offsets } from '../../bridge/game.ts'
import { NEAR_GROUND, SELECTED, SPELL_IN_HAND } from '../../bridge/situation.ts'
import type { Moment, Part } from '../parts.ts'
import type { Banks } from './banks.ts'
import { Box, FULL, LAST_CELL } from './box.ts'
import { Facet, isInPicture } from './facet.ts'
import { MAP } from './ground.ts'
import { FRAME, type Things } from './objects.ts'
import { beforeMarks } from './planet.ts'
import { isPointing } from './records.ts'
import { RED, type Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { bucketOf, cellOf, NEAR, REACH, STEP, type View } from './view.ts'

/**
 * Bits of a cell: marked for the building in hand, not allowed there, its entrance. And the plan
 * of a building, which only its owner sees.
 */
const [PLACED, REFUSED, ENTRANCE, PLAN] = [0x80, 0x100, 0x800, 0x400]
/** Bytes of a cell, and where the owner of its plan is, counted from 1. */
const [CELL, OWNER] = [16, 11]
/** Tiles: the first of the marks, the entrance, and light. */
const [MARK, ARROW, BEAM] = [48, 242, 9]
/** Of the way from what is marked to the top. The original has it as a short number, just above 1/3. */
const THIRD = Math.fround(1 / 3)
/** Light far from the middle of a beam. */
const DIM = 12
/** Places of a tile for the corners of a triangle, turned by quarters (005a2f30). */
const TURNS = [
  [0, 1, 0, 0, 1, 0],
  [0, 0, 1, 0, 1, 1],
  [1, 0, 1, 1, 0, 1],
  [1, 1, 0, 1, 0, 0],
] as const
/**
 * The tile and its turn for a mark, by the neighbours that have none: 1 above, 2 right, 4 below,
 * 8 left. A mark with all four looks at the corners.
 */
const SHAPES: readonly (readonly [tile: number, turn: number])[] = [
  [15, 0],
  [5, 2],
  [5, 3],
  [6, 3],
  [5, 0],
  [2, 1],
  [6, 0],
  [3, 1],
  [5, 1],
  [6, 2],
  [2, 0],
  [3, 0],
  [6, 1],
  [3, 3],
  [3, 2],
  [7, 0],
]
/** The same by empty corners: 1 upper left, 2 upper right, 4 lower left, 8 lower right. */
const INNER: Record<number, readonly [tile: number, turn: number]> = {
  1: [4, 2],
  2: [4, 3],
  3: [0, 2],
  4: [4, 1],
  5: [0, 1],
  8: [4, 0],
  10: [0, 3],
  12: [0, 0],
  15: [1, 0],
}
/** Column and row of the neighbours, sides and then corners, in the order of those bits. */
const SIDES = [0, -1, 1, 0, 0, 1, -1, 0, -1, -1, 1, -1, -1, 1, 1, 1]
/** Units of depth that these are before what they mark. */
const [BEFORE_PERSON, BEFORE_BEAM] = [-400, -0xc0]
/** `person.class`, and wood among the scenery. */
const [PERSON, SCENERY, WOOD] = [1, 5, 11]
/** `person.flags4` */
const DISGUISED = 0x20
/** Colour of the brackets among the 16. */
const BRACKETS = 0x20
/** Length of a bracket. */
const LONG = 6

export type Marked = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'ground' | 'things' | 'sorted' | 'exact' | 'hd'
>

export class Marks {
  private readonly stage: Marked
  private readonly game: Game
  private readonly banks: Banks
  private readonly view: View
  private readonly things: Things
  private readonly sorted: Sorted
  private readonly exact: boolean
  private readonly facet: Facet
  private readonly box: Box
  private readonly at
  private moment!: Moment
  /** Where the marks end at the left and right: x, y on the screen, and depth. */
  private readonly left: End = { x: 0, y: 0, depth: 0 }
  private readonly right: End = { x: 0, y: 0, depth: 0 }
  /** The tile of a mark, and its quarter turns. */
  private tile = 0
  private turn = 0

  constructor(stage: Marked) {
    this.stage = stage
    this.game = stage.game
    this.banks = stage.banks
    this.view = stage.view
    this.things = stage.things
    this.sorted = stage.sorted
    this.exact = stage.exact
    this.facet = new Facet(stage)
    this.box = new Box(stage, (x, y, depth) => this.reachInside(x, y, depth))
    this.at = { ...offsets(stage.game, 'object'), ...offsets(stage.game, 'person') }
  }

  draw(moment: Moment): void {
    if (this.game.globals.draw_mode !== NEAR_GROUND) return
    this.moment = moment
    const { panel, width } = moment.screen
    const start = panel + this.view.shift
    this.left.x = start + width
    this.right.x = start
    this.cells()
    this.box.draw(moment)
    if (this.right.x > start) this.beam()
    this.brackets()
  }

  /** Plans, and the place of the building in hand (00474ba0). */
  private cells(): void {
    const { game, view, facet } = this
    const { found } = view
    const { data, bytes } = game.engine
    const { cells } = game.state
    const { x: cameraX, y: cameraY } = view.cell.value
    const me = game.globals.player_tribe + 1
    /** Asked only when there is something. */
    let open: boolean | undefined
    for (let row = -REACH; row <= REACH; row++) {
      const line = cells + CELL * MAP * ((cameraY + row) & (MAP - 1))
      for (let column = -REACH; column <= REACH; column++) {
        const cell = line + CELL * ((cameraX + column) & (MAP - 1))
        const flags = data.getUint32(cell, true)
        let kind = 0
        if (flags & (PLACED | ENTRANCE)) {
          open ??= !game.engine.call('pointer_on_hud')
          if (!open) continue
          kind = flags & (PLACED | REFUSED)
        } else if (flags & PLAN && (bytes[cell + OWNER]! & 15) === me) kind = PLAN
        else continue
        const first = facet.first(column, row)
        if (flags & ENTRANCE) this.entrance(first)
        else this.shape(cell, kind, first)
        const light = flags & ENTRANCE || !(kind & REFUSED) ? FULL : RED
        let seen = false
        for (let half = 0; half < 2; half++) {
          if (!facet.place(column, row, first + half)) continue
          if (!isInPicture(facet.screen, 0, 1, 2, this.moment.screen, view.shift)) continue
          this.onLand(cellOf(column, row), (this.turn + 2 * half) & 3, light)
          seen = true
        }
        // No light falls on a plan, nor on a cell that the original leaves out
        if (!seen || kind === PLAN) continue
        for (let i = 0; i < 4; i++) {
          if (facet.corner(column + (i & 1), row + (i >> 1))) {
            this.reach(found.x, found.y, found.depth)
          }
        }
      }
    }
  }

  private onLand(cell: number, turn: number, light: number): void {
    const { sorted } = this
    const { screen, bucket } = this.facet
    const place = TURNS[turn]!
    sorted.begin(bucket, cell, STEP.mark)
    const entry = sorted.triangle(this.tile, light, 1)
    for (let i = 0; i < 6; i += 2) {
      sorted.corner(entry, i / 2, screen[i]!, screen[i + 1]!, place[i]!, place[i + 1]!)
    }
  }

  private entrance(first: number): void {
    const { engine, globals } = this.game
    const entry = engine.address('build_menu_models') + 18 * globals.preview_menu_entry
    this.tile = ARROW
    this.turn = (5 + (first ? 0 : 1) - engine.bytes[entry + 2]!) & 3
  }

  /** The marks of a kind grow together. */
  private shape(cell: number, kind: number, first: number): void {
    const sides = this.missing(cell, kind, 0)
    const corners = sides ? 0 : this.missing(cell, kind, 4)
    const shape = (corners && INNER[corners]) || SHAPES[sides]!
    this.tile = MARK + shape[0]
    this.turn = (shape[1] + (first ? 3 : 0)) & 3
  }

  /** Which of four neighbours, from this one in `SIDES` on, have none of these bits? */
  private missing(cell: number, bits: number, from: number): number {
    const { cells } = this.game.state
    const { data } = this.game.engine
    const number = (cell - cells) / CELL
    let missing = 0
    for (let i = 0; i < 4; i++) {
      const column = (number + SIDES[2 * (from + i)]!) & (MAP - 1)
      const row = ((number >> 7) + SIDES[2 * (from + i) + 1]!) & (MAP - 1)
      if (!(data.getUint32(cells + CELL * (row * MAP + column), true) & bits)) missing |= 1 << i
    }
    return missing
  }

  /** The ends of what a beam of light falls on. */
  private reach(x: number, y: number, depth: number): void {
    const { left, right } = this
    if (x < left.x) put(left, x, y, depth)
    if (x > right.x) put(right, x, y, depth)
  }

  /** For the corners of the box. The light ends in the picture (00424d30). */
  private reachInside(x: number, y: number, depth: number): void {
    const { left, right } = this
    const { panel, width, height } = this.moment.screen
    const { shift } = this.view
    this.reach(x, y, depth)
    left.x = Math.max(left.x, panel + shift)
    right.x = Math.min(right.x, panel + width + shift)
    left.y = Math.min(Math.max(left.y, shift), height + shift)
    right.y = Math.min(Math.max(right.y, shift), height + shift)
  }

  /** A beam of light from above the picture on what is marked (00474870). */
  private beam(): void {
    const { left, right, sorted, exact } = this
    const { shift } = this.view
    const { panel, width, height } = this.moment.screen
    const whole = exact ? Math.trunc : (value: number) => value
    // The original counts from the left of the world
    const start = panel + shift
    const [topX, topY] = [whole(width / 2), -whole(height / 2)]
    const toward = (from: number, to: number) => whole(from + (to - from) * THIRD)
    const endX = [toward(left.x - start, topX), toward(right.x - start, topX)]
    const endY = [toward(left.y - shift, topY), toward(right.y - shift, topY)]
    const [meanX, meanY] = [whole((endX[0]! + endX[1]!) / 2), whole((endY[0]! + endY[1]!) / 2)]
    const middleX = topX + whole(((meanX - topX) * 3) / 4)
    const middleY = topY + whole(((meanY - topY) * 3) / 4)
    const lowX = meanX + whole((middleX - topX) / 4)
    const lowY = meanY + whole((middleY - topY) / 4)
    const depth = Math.floor((left.depth + right.depth + 2 * NEAR) / 2)
    const sum = Math.floor(((depth + left.depth + right.depth + 2 * NEAR) * 85) / 256)
    const bucket = bucketOf(sum - NEAR, BEFORE_BEAM)
    // From the top and from below to both ends, each in four steps, all around the middle
    for (let line = 0; line < 4; line++) {
      const fromX = line < 2 ? topX : lowX
      const fromY = line < 2 ? topY : lowY
      const toX = endX[line & 1]!
      const toY = endY[line & 1]!
      const stepX = whole((toX - fromX) / 4)
      const stepY = whole((toY - fromY) / 4)
      for (let i = 0; i < 4; i++) {
        const x = start + fromX + stepX * i
        const y = shift + fromY + stepY * i
        const nextX = i === 3 ? start + toX : x + stepX
        const nextY = i === 3 ? shift + toY : y + stepY
        sorted.begin(bucket, LAST_CELL, STEP.land)
        const entry = sorted.triangle(BEAM, DIM, 1, FULL)
        sorted.corner(entry, 0, x, y, 0, 1)
        sorted.corner(entry, 1, nextX, nextY, 0, 0)
        sorted.corner(entry, 2, start + middleX, shift + middleY, 1, 0)
      }
    }
  }

  /** Four corners around the person under the pointer (00475860). */
  private brackets(): void {
    const { game, things, view, sorted, at } = this
    const { globals, engine } = game
    const id = globals.hovered_person
    if (!id || !isPointing(game)) return
    const i = things.id.indexOf(id)
    if (i < 0 || i >= things.count || !things.frame[FRAME * i + 2]) return
    const { data, bytes } = engine
    const address = things.address[i]!
    const tribe = data.getInt8(address + at.tribe)
    const [group, model] = [bytes[address + at.class]!, bytes[address + at.model]!]
    if (tribe === globals.player_tribe || data.getUint32(address + at.flags4, true) & DISGUISED) {
      if (group !== PERSON || data.getUint16(address + at.vehicle, true)) return
      if (engine.call('person_in_completed_tower', address)) return
    } else if (tribe === -1) {
      if (group !== SCENERY || model !== WOOD) return
    } else if (globals.pointer_tool !== SELECTED && globals.pointer_tool !== SPELL_IN_HAND) return

    // It stands where the engine has him, not on his way there
    const aside = game.asides?.get(id)
    const height = data.getInt16(address + at.height, true) + (aside?.height ?? 0)
    const x = data.getUint16(address + at.x, true) + (aside?.x ?? 0)
    const y = data.getUint16(address + at.y, true) + (aside?.y ?? 0)
    if (!view.locate(x, y, height)) return
    sorted.begin(bucketOf(view.found.depth, BEFORE_PERSON), LAST_CELL, STEP.sprite)
    // Only who is drawn has a frame, so this is above 0
    sorted.share = beforeMarks(this.stage)
    const clock = globals.frame_counter
    // A click makes them thick in every other picture
    const thick = globals.pointer_mark_object === id && !(clock & 1)
    const light = thick ? 15 : 15 - Math.abs((clock % 12) - 2 * (clock % 6))
    const colour = this.banks.mix(BRACKETS)
    let [left, top, width, tall, , share] = things.frame.subarray(
      FRAME * i,
      FRAME * (i + 1)
    ) as unknown as Frame
    const long = LONG * Math.min(share, 1)
    for (let line = 0; line < (thick ? 4 : 2); line++) {
      const [right, bottom] = [left + width, top + tall]
      const add = (cx: number, cy: number, wide: number, high: number) =>
        sorted.area(cx, cy, wide, high, colour, (light * 16) / 255)
      add(left, top, long, 1)
      add(left, top, 1, long)
      add(right - long, top, long, 1)
      add(right, top, 1, long)
      add(left, bottom, long, 1)
      add(left, bottom - long, 1, long)
      add(right - long, bottom, long, 1)
      add(right, bottom - long, 1, long)
      left--
      top--
      width += 2
      tall += 2
    }
  }
}

/** An end of a beam: its place on the screen, and depth. */
interface End {
  x: number
  y: number
  depth: number
}

function put(end: End, x: number, y: number, depth: number): void {
  end.x = x
  end.y = y
  end.depth = depth
}

/** What `Things.painted` has kept. */
type Frame = [number, number, number, number, number, number]

/** Marks on the world. */
export function overlays(stage: Stage): Part {
  const marks = new Marks(stage)
  return { draw: moment => marks.draw(moment) }
}
