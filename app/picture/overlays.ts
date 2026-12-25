/**
 * Marks on the world: plans and places for buildings, the selection box, the brackets around a
 * person. All are entries of the sorted list.
 */
import type { Game } from '../../game/game.ts'
import type { Moment, Part } from '../parts.ts'
import { type Banks, offsets } from './banks.ts'
import { Box, FULL, LAST_CELL } from './box.ts'
import { Facet } from './facet.ts'
import { MAP } from './ground.ts'
import { FRAME, type Things } from './objects.ts'
import { RED, type Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { bucketOf, cellOf, REACH, STEP, type View } from './view.ts'

/** `draw_mode` on the ground. */
const NEAR_GROUND = 0
/** `pointer_tool` */
const [PEOPLE, SPELL] = [12, 13]
/**
 * Bits of a cell: marked for the building in hand, not allowed there, its entrance. And the plan
 * of a building, which only its owner sees.
 */
const [PLACED, REFUSED, ENTRANCE, PLAN] = [0x80, 0x100, 0x800, 0x400]
/** Bytes of a cell, and where the owner of its plan is, counted from 1. */
const [CELL, OWNER] = [16, 11]
/** Depth that the original adds to that of each corner. */
const MIDDLE = 0x7000
/** `View` moves exact pictures by this. */
const EXACT_SHIFT = 0.5
/** Tiles: the first of the marks, the entrance, and light. */
const [MARK, ARROW, BEAM] = [48, 242, 9]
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
/** Units of depth that these are before what they mark. */
const [BEFORE_PERSON, BEFORE_BEAM] = [-400, -0xc0]
/** `person.class`, and wood among the scenery. */
const [PERSON, SCENERY, WOOD] = [1, 5, 11]
/** `person.flags4` */
const DISGUISED = 0x20
/** `level_flags_1`: a script has the camera. */
const SCRIPT = 0x10000020
/** Colour of the brackets among the 16. */
const BRACKETS = 0x20
/** Length of a bracket. */
const LONG = 6

export type Marked = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'ground' | 'things' | 'sorted' | 'exact'
>

export class Marks {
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
  private readonly left = { x: 0, y: 0, depth: 0 }
  private readonly right = { x: 0, y: 0, depth: 0 }

  constructor(stage: Marked) {
    this.game = stage.game
    this.banks = stage.banks
    this.view = stage.view
    this.things = stage.things
    this.sorted = stage.sorted
    this.exact = stage.exact
    this.facet = new Facet(stage)
    this.box = new Box(stage, (x, y, depth) => this.reach(x, y, depth))
    this.at = { ...offsets(stage.game, 'object'), ...offsets(stage.game, 'person') }
  }

  draw(moment: Moment): void {
    if (this.game.globals.draw_mode !== NEAR_GROUND) return
    this.moment = moment
    const { panel, width } = moment.screen
    this.left.x = width
    this.right.x = panel
    this.cells()
    this.box.draw(moment.camera.angle)
    if (this.right.x > panel) this.beam()
    this.brackets()
  }

  /** Plans, and the place of the building in hand (00474ba0). */
  private cells(): void {
    const { game, view, facet } = this
    const { data, bytes } = game.rules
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
          open ??= !game.rules.call('pointer_on_hud')
          if (!open) continue
          kind = flags & (PLACED | REFUSED)
        } else if (flags & PLAN && (bytes[cell + OWNER]! & 15) === me) kind = PLAN
        else continue
        const first = facet.first(column, row)
        const [tile, turn] = flags & ENTRANCE ? this.entrance(first) : this.shape(cell, kind, first)
        const light = flags & ENTRANCE || !(kind & REFUSED) ? FULL : RED
        for (let half = 0; half < 2; half++) {
          const seen = facet.place(column, row, first + half)
          if (kind !== PLAN) this.reachFacet()
          if (seen) this.onLand(cellOf(column, row), tile, (turn + 2 * half) & 3, light)
        }
      }
    }
  }

  private reachFacet(): void {
    const { screen, depths } = this.facet
    for (let i = 0; i < 3; i++) this.reach(screen[2 * i]!, screen[2 * i + 1]!, depths[i]!)
  }

  private onLand(cell: number, tile: number, turn: number, light: number): void {
    const { sorted } = this
    const { screen, bucket } = this.facet
    const place = TURNS[turn]!
    sorted.begin(bucket, cell, STEP.mark)
    const entry = sorted.triangle(tile, light, 1)
    for (let i = 0; i < 6; i += 2) {
      sorted.corner(entry, i / 2, screen[i]!, screen[i + 1]!, place[i]!, place[i + 1]!)
    }
  }

  private entrance(first: number): readonly [number, number] {
    const { rules, globals } = this.game
    const entry = rules.address('build_menu_models') + 18 * globals.preview_menu_entry
    return [ARROW, (5 + (first ? 0 : 1) - rules.bytes[entry + 2]!) & 3]
  }

  /** The marks of a kind grow together. */
  private shape(cell: number, kind: number, first: number): readonly [number, number] {
    const missing = (x: number, y: number) => (this.has(cell, x, y, kind) ? 0 : 1)
    const sides = missing(0, -1) + 2 * missing(1, 0) + 4 * missing(0, 1) + 8 * missing(-1, 0)
    let [tile, turn] = SHAPES[sides]!
    if (!sides) {
      const corners = missing(-1, -1) + 2 * missing(1, -1) + 4 * missing(-1, 1) + 8 * missing(1, 1)
      ;[tile, turn] = INNER[corners] ?? SHAPES[0]!
    }
    return [MARK + tile, (turn + (first ? 3 : 0)) & 3]
  }

  /** Has the cell beside this one some of these bits? */
  private has(cell: number, x: number, y: number, bits: number): boolean {
    const { cells } = this.game.state
    const i = (cell - cells) / CELL
    const [column, row] = [(i + x) & (MAP - 1), ((i >> 7) + y) & (MAP - 1)]
    return (this.game.rules.data.getUint32(cells + CELL * (row * MAP + column), true) & bits) !== 0
  }

  /** The ends of what a beam of light falls on. */
  private reach(x: number, y: number, depth: number): void {
    const { left, right } = this
    if (x < left.x) Object.assign(left, { x, y, depth })
    if (x > right.x) Object.assign(right, { x, y, depth })
  }

  /** A beam of light from above the picture on what is marked (00474870). */
  private beam(): void {
    const { left, right, sorted, exact } = this
    const { panel, width, height } = this.moment.screen
    const whole = exact ? Math.trunc : (value: number) => value
    // The original counts from the left of the world
    const start = panel + (exact ? EXACT_SHIFT : 0)
    const [topX, topY] = [whole(width / 2), -whole(height / 2)]
    const toward = (from: number, to: number) => whole(from + (to - from) / 3)
    const endX = [toward(left.x - start, topX), toward(right.x - start, topX)]
    const endY = [toward(left.y, topY), toward(right.y, topY)]
    const [meanX, meanY] = [whole((endX[0]! + endX[1]!) / 2), whole((endY[0]! + endY[1]!) / 2)]
    const middleX = topX + whole(((meanX - topX) * 3) / 4)
    const middleY = topY + whole(((meanY - topY) * 3) / 4)
    const lowX = meanX + whole((middleX - topX) / 4)
    const lowY = meanY + whole((middleY - topY) / 4)
    const depth = Math.floor((left.depth + right.depth + 2 * MIDDLE) / 2)
    const sum = Math.floor(((depth + left.depth + right.depth + 2 * MIDDLE) * 85) / 256)
    const bucket = bucketOf(sum - MIDDLE, BEFORE_BEAM)
    const shift = exact ? EXACT_SHIFT : 0
    const turn = TURNS[0]
    // From the top and from below to both ends, each in four steps, all around the middle
    for (let line = 0; line < 4; line++) {
      const [fromX, fromY] = line < 2 ? [topX, topY] : [lowX, lowY]
      const [toX, toY] = [endX[line & 1]!, endY[line & 1]!]
      const [stepX, stepY] = [whole((toX - fromX) / 4), whole((toY - fromY) / 4)]
      for (let i = 0; i < 4; i++) {
        const last = i === 3
        sorted.begin(bucket, LAST_CELL, STEP.land)
        const entry = sorted.triangle(BEAM, DIM, 1, FULL)
        const place = (corner: number, x: number, y: number) =>
          sorted.corner(
            entry,
            corner,
            x + start,
            y + shift,
            turn[2 * corner]!,
            turn[2 * corner + 1]!
          )
        place(0, fromX + stepX * i, fromY + stepY * i)
        place(1, last ? toX : fromX + stepX * (i + 1), last ? toY : fromY + stepY * (i + 1))
        place(2, middleX, middleY)
      }
    }
  }

  /** Four corners around the person under the pointer (00475860). */
  private brackets(): void {
    const { game, things, view, sorted, at } = this
    const { globals, rules } = game
    const id = globals.hovered_person
    if (!id || !this.pointing()) return
    const i = things.id.indexOf(id)
    if (i < 0 || i >= things.count || !things.frame[FRAME * i + 2]) return
    const { data, bytes } = rules
    const address = things.address[i]!
    const tribe = data.getInt8(address + at.tribe)
    const [group, model] = [bytes[address + at.class]!, bytes[address + at.model]!]
    if (tribe === globals.player_tribe || data.getUint32(address + at.flags4, true) & DISGUISED) {
      if (group !== PERSON || data.getUint16(address + at.vehicle, true)) return
      if (rules.call('person_in_completed_tower', address)) return
    } else if (tribe === -1) {
      if (group !== SCENERY || model !== WOOD) return
    } else if (globals.pointer_tool !== PEOPLE && globals.pointer_tool !== SPELL) return

    // It stands where the rules have him, not on his way there
    const height = data.getInt16(address + at.height, true)
    const [x, y] = [at.x, at.y].map(field => data.getUint16(address + field, true))
    if (!view.locate(x!, y!, height)) return
    sorted.begin(bucketOf(view.found.depth, BEFORE_PERSON), LAST_CELL, STEP.sprite)
    const clock = globals.frame_counter
    // A click makes them thick in every other picture
    const thick = globals.pointer_mark_object === id && !(clock & 1)
    const light = thick ? 15 : 15 - Math.abs((clock % 12) - 2 * (clock % 6))
    const colour = this.banks.mix(BRACKETS)
    let [left, top, width, tall] = things.frame.subarray(
      FRAME * i,
      FRAME * i + 4
    ) as unknown as Four
    for (let line = 0; line < (thick ? 4 : 2); line++) {
      const [right, bottom] = [left + width, top + tall]
      const add = (cx: number, cy: number, wide: number, high: number) =>
        sorted.area(cx, cy, wide, high, colour, (light * 16) / 255)
      add(left, top, LONG, 1)
      add(left, top, 1, LONG)
      add(right - LONG, top, LONG, 1)
      add(right, top, 1, LONG)
      add(left, bottom, LONG, 1)
      add(left, bottom - LONG, 1, LONG)
      add(right - LONG, bottom, LONG, 1)
      add(right, bottom - LONG, 1, LONG)
      left--
      top--
      width += 2
      tall += 2
    }
  }

  /** Does the pointer mean something now (0046e030)? */
  private pointing(): boolean {
    const { globals, state, rules } = this.game
    const box = globals.message_box_state
    return (
      box !== 2 &&
      box !== 3 &&
      !(globals.level_flags_1 & SCRIPT) &&
      !(state.game_flags & 0x20) &&
      !rules.call('window_is_open', 2)
    )
  }
}

type Four = [number, number, number, number]

/** Marks on the world. */
export function overlays(stage: Stage): Part {
  const marks = new Marks(stage)
  return { draw: moment => marks.draw(moment) }
}
