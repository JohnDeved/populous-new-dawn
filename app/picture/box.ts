import type { Game } from '../../bridge/game.ts'
import { DRAGS_BOX } from '../../bridge/situation.ts'
import type { Moment, Screen } from '../parts.ts'
import { isInPicture, side } from './facet.ts'
import { BIT, type Ground, MAP } from './ground.ts'
import type { Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { bucketOf, cellOf, REACH, STEP, type View, way } from './view.ts'

/** Light that shows a tile as it is. */
export const FULL = 32
/** Marks that belong to no cell come behind all others of their bucket. */
export const LAST_CELL = cellOf(REACH, REACH)
/** Where the record of a tribe has two corners of the box, x and y of each. */
const ENDS = 0x8b3
/** A side of the box is not longer (00443d30). */
const LONGEST = 0x2800
/** Bytes of a cell, and where its height and its kind are. */
const [CELL, HEIGHT, CATEGORY] = [16, 4, 12]
/** Tiles: what the box is filled with, and the light along its ends and around its corners. */
const [FILL, EDGE, CORNER] = [15, 23, 31]
/** Units of depth that it is before the ground. */
const BEFORE_GROUND = -0x160
/** Buckets that a box is nearer on water, and its corners. */
const [ON_WATER, CORNERS] = [13, 8]
/** Behind this bucket the back of a box has no edge. */
const FAR = 0x8c0
/** Width of the edge of a box. */
const WIDE = 8
/** A box with a side below this has no edge. */
const NARROW = 32
/** Directions of the edges of a box on the screen: near, left, far, right. */
const OUT_X = [0, -WIDE, 0, WIDE] as const
const OUT_Y = [WIDE, 0, -WIDE, 0] as const
/** Column and row of the corners of a cell, around it. */
const ACROSS = [0, 0, 1, 1] as const
const DOWN = [0, 1, 1, 0] as const
/** The first corner of each of the four whole triangles of a cell. */
const FIRST = [0, 0, 2, 1] as const

type Seen = Pick<Stage, 'game' | 'view' | 'ground' | 'sorted' | 'boxEnd'>

/**
 * The box that selects people, while it is dragged (00422fc0): from one point of the map to another
 * and along the camera, laid on the ground. It can have thousands of parts, so what runs for each
 * of them makes no arrays, not even to take them apart.
 */
export class Box {
  private readonly stage: Seen
  private readonly game: Game
  private readonly view: View
  private readonly ground: Ground
  private readonly sorted: Sorted
  /** Is told where the corners are on the screen, one after the other. */
  private readonly reach: (x: number, y: number, depth: number) => void

  /** The start of the box, the camera's turn, and its ends as seen: near, left, far, right. */
  private readonly frame = { x: 0, y: 0, sin: 0, cos: 0, ends: [0, 0, 0, 0] }
  private isOpen = false
  /** Has the box an edge, and which of its corners have their light already? */
  private edged = false
  private cornersDone = 0
  /** A part of the box in a triangle of the land: way to the right, way ahead and height. */
  private points = new Float64Array(3 * 8)
  private cut = new Float64Array(3 * 8)
  private count = 0
  private isCut = false
  private picture!: Screen
  /** Addresses of the cells of the map and of the kinds of land. */
  private cells = 0
  private categories = 0
  /** Its corners on the screen, their depths, and the ends of the box that they lie on, as bits. */
  private readonly screen = new Float64Array(2 * 8)
  private readonly depths = new Float64Array(8)
  private readonly on = new Uint8Array(8)

  constructor(stage: Seen, reach: Box['reach']) {
    this.stage = stage
    this.game = stage.game
    this.view = stage.view
    this.ground = stage.ground
    this.sorted = stage.sorted
    this.reach = reach
  }

  draw({ camera, screen }: Moment): void {
    const { game, view, frame } = this
    const { globals, player, engine } = game
    // Where a new one starts comes with the rest of its tick
    this.isOpen = globals.pointer_tool === DRAGS_BOX && (this.isOpen || !game.hasRead)
    if (!this.isOpen) return
    const from = player.address + ENDS
    if (engine.data.getInt32(from, true) === -1 || engine.data.getInt32(from + 4, true) === -1)
      return
    const at = (i: number) => engine.data.getUint16(from + 2 * i, true)
    const [startX, startY] = [at(0), at(1)]
    // The engine moves it with its ticks, and the pointer is there already
    const to = this.stage.boxEnd ?? { x: at(2), y: at(3) }
    const [wayX, wayY] = [way(to.x - startX), way(to.y - startY)]
    frame.x = startX
    frame.y = startY
    frame.sin = Math.sin((camera.angle * Math.PI) / 1024)
    frame.cos = Math.cos((camera.angle * Math.PI) / 1024)
    // As the engine takes it when it selects: the angle of the diagonal in whole steps
    const turn = ((this.angleOf(wayX, wayY) - camera.angle) * Math.PI) / 1024
    const length = Math.floor(Math.hypot(wayX, wayY))
    const [across, ahead] = [length * Math.sin(turn), length * Math.cos(turn)].map(one =>
      Math.min(Math.max(one, -LONGEST), LONGEST)
    ) as [number, number]
    frame.ends[0] = Math.min(ahead, 0)
    frame.ends[1] = Math.min(across, 0)
    frame.ends[2] = Math.max(ahead, 0)
    frame.ends[3] = Math.max(across, 0)
    if (Math.abs(across) < 1 || Math.abs(ahead) < 1) return
    this.edged = Math.min(Math.abs(across), Math.abs(ahead)) > NARROW
    this.cornersDone = 0
    this.picture = screen
    this.cells = game.state.cells
    this.categories = engine.address('terrain_categories')

    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < 4; i++) {
      // Around the box from its start, the way round that the original takes
      const corner = across * ahead > 0 ? (4 - i) & 3 : i
      const u = corner === 1 || corner === 2 ? across : 0
      const v = corner >= 2 ? ahead : 0
      const x = u * frame.cos + v * frame.sin
      const y = v * frame.cos - u * frame.sin
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      const height = engine.call('calc_point_height', (startX + x) & 0xffff, (startY + y) & 0xffff)
      const { found } = view
      if (view.locate(startX + x, startY + y, (height << 16) >> 16)) {
        this.reach(found.x, found.y, found.depth)
      }
    }
    const [firstX, firstY] = [Math.floor((startX + left) / 512), Math.floor((startY + top) / 512)]
    const [lastX, lastY] = [Math.floor((startX + right) / 512), Math.floor((startY + bottom) / 512)]
    for (let row = firstY; row <= lastY; row++) {
      for (let column = firstX; column <= lastX; column++) {
        // Four triangles around the middle of a cell, which lies on the line that cuts it
        const one = this.ground.bitsAt(column, row) & BIT.crossed ? 1 : 0
        const middle = (this.level(column, row, one) + this.level(column, row, one + 2)) / 2
        for (let i = 0; i < 4; i++) {
          this.corner(0, column, row, i)
          this.corner(1, column, row, (i + 1) & 3)
          this.put(2, column + 0.5, row + 0.5, middle)
          this.count = 3
          this.isCut = false
          for (let end = 0; end < 4 && this.count; end++) this.clip(end)
          if (this.count) this.fill(this.isCut ? this.first() : FIRST[i]!)
        }
      }
    }
  }

  /** Height of the map at a corner of a cell, counted around it. */
  private level(column: number, row: number, i: number): number {
    const x = (column + ACROSS[i]!) & (MAP - 1)
    const y = (row + DOWN[i]!) & (MAP - 1)
    return this.game.engine.data.getInt16(this.cells + CELL * (y * MAP + x) + HEIGHT, true)
  }

  private corner(to: number, column: number, row: number, i: number): void {
    this.put(to, column + ACROSS[i]!, row + DOWN[i]!, this.level(column, row, i))
  }

  /** A point in cells of the map, seen from the start of the box. */
  private put(to: number, x: number, y: number, height: number): void {
    const { points, frame } = this
    const right = x * 512 - frame.x
    const down = y * 512 - frame.y
    points[3 * to] = right * frame.cos - down * frame.sin
    points[3 * to + 1] = right * frame.sin + down * frame.cos
    points[3 * to + 2] = height
  }

  /** Cut off what lies behind an end of the box. */
  private clip(end: number): void {
    const { points, cut, count, frame } = this
    const axis = end & 1 ? 0 : 1
    const sign = end < 2 ? 1 : -1
    let kept = 0
    for (let i = 0; i < count; i++) {
      const a = 3 * i
      const b = 3 * ((i + 1) % count)
      const here = (points[a + axis]! - frame.ends[end]!) * sign
      const next = (points[b + axis]! - frame.ends[end]!) * sign
      if (here >= 0) {
        for (let k = 0; k < 3; k++) cut[3 * kept + k] = points[a + k]!
        kept++
      }
      if (here * next < 0) {
        this.isCut = true
        const part = here / (here - next)
        for (let k = 0; k < 3; k++) {
          cut[3 * kept + k] = points[a + k]! + (points[b + k]! - points[a + k]!) * part
        }
        cut[3 * kept + axis] = frame.ends[end]!
        kept++
      }
    }
    this.count = kept
    this.points = cut
    this.cut = points
  }

  /** Paint a part of the box from its point `first`, with light along the ends of the box (00423900). */
  private fill(first: number): void {
    const { points, count, frame, view, screen, depths, on } = this
    const { x: startX, y: startY, sin, cos, ends } = frame
    let wet = 0
    for (let i = 0; i < count; i++) {
      const from = 3 * ((i + first) % count)
      const u = points[from]!
      const v = points[from + 1]!
      // Whole units, as the original has them. The sums may lie a hair too low
      const x = Math.floor(startX + u * cos + v * sin + 0.01)
      const y = Math.floor(startY + v * cos - u * sin + 0.01)
      if (!view.locate(x, y, points[from + 2]!)) return
      screen[2 * i] = view.found.x
      screen[2 * i + 1] = view.found.y
      depths[i] = view.found.depth
      on[i] =
        Number(v === ends[0]) |
        (Number(u === ends[1]) << 1) |
        (Number(v === ends[2]) << 2) |
        (Number(u === ends[3]) << 3)
      if (!this.isLand(x, y)) wet |= 1 << i
    }
    for (let i = 1; i < count - 1; i++) {
      if (!isInPicture(screen, 0, i, i + 1, this.picture, view.shift)) continue
      const deepest = Math.max(depths[0]!, depths[i]!, depths[i + 1]!)
      const nearer = wet & (1 | (3 << i)) ? ON_WATER : 0
      const bucket = Math.max(bucketOf(deepest, BEFORE_GROUND) - nearer, 0)
      const front = this.isFront(0, i, i + 1)
      if (front) this.part(bucket, i)
      if (!this.edged || (!front && bucket > FAR)) continue
      for (let end = 0; end < 4; end++) {
        const bit = 1 << end
        if (on[0]! & on[i]! & bit) this.edge(bucket, end, 0, i)
        else if (on[0]! & on[i + 1]! & bit) this.edge(bucket, end, 0, i + 1)
        else if (on[i]! & on[i + 1]! & bit) this.edge(bucket, end, i, i + 1)
      }
      this.light(bucket, 0)
      this.light(bucket, i)
      this.light(bucket, i + 1)
    }
  }

  /**
   * The point that all triangles of a cut part share. The original takes the first one around its
   * middle, from the second axis of the map (00424ab0). The triangles have their own depths.
   */
  private first(): number {
    const { points, count, frame } = this
    let sumU = 0
    let sumV = 0
    for (let i = 0; i < count; i++) {
      sumU += points[3 * i]! / count
      sumV += points[3 * i + 1]! / count
    }
    let best = 0
    let least = Infinity
    for (let i = 0; i < count; i++) {
      const u = points[3 * i]! - sumU
      const v = points[3 * i + 1]! - sumV
      const angle = this.angleOf(u * frame.cos + v * frame.sin, v * frame.cos - u * frame.sin)
      if (angle >= least) continue
      best = i
      least = angle
    }
    return best
  }

  /** Whole steps, 2048 in a circle. */
  private angleOf(x: number, y: number): number {
    return Number(BigInt.asUintN(11, BigInt(this.game.engine.call('calc_angle', x, -y))))
  }

  private isFront(a: number, b: number, c: number): boolean {
    return side(this.screen, 2 * a, 2 * b, this.screen[2 * c]!, this.screen[2 * c + 1]!) > 0
  }

  private part(bucket: number, i: number): void {
    const { screen, sorted } = this
    sorted.begin(bucket, LAST_CELL, STEP.mark)
    const entry = sorted.triangle(FILL, FULL, 1)
    sorted.corner(entry, 0, screen[0]!, screen[1]!, 0, 0)
    sorted.corner(entry, 1, screen[2 * i]!, screen[2 * i + 1]!, 1, 1)
    sorted.corner(entry, 2, screen[2 * i + 2]!, screen[2 * i + 3]!, 0, 1)
  }

  /** Light along the line between two points on an end of the box. */
  private edge(bucket: number, end: number, a: number, b: number): void {
    const { screen } = this
    const outX = OUT_X[end]!
    const outY = OUT_Y[end]!
    const ax = screen[2 * a]!
    const ay = screen[2 * a + 1]!
    const bx = screen[2 * b]!
    const by = screen[2 * b + 1]!
    this.strip(bucket, EDGE, ax, ay, bx, by, bx + outX, by + outY, ax + outX, ay + outY)
  }

  /** Light around a corner of the box. */
  private light(bucket: number, i: number): void {
    const { screen, on } = this
    for (let one = 0; one < 4; one++) {
      const two = (one + 1) & 3
      const here = (1 << one) | (1 << two)
      if ((on[i]! & here) !== here || this.cornersDone & (1 << one)) continue
      this.cornersDone |= 1 << one
      const x = screen[2 * i]!
      const y = screen[2 * i + 1]!
      const oneX = OUT_X[one]!
      const oneY = OUT_Y[one]!
      const twoX = OUT_X[two]!
      const twoY = OUT_Y[two]!
      // prettier-ignore
      this.strip(
        Math.max(bucket - CORNERS, 0), CORNER,
        x, y, x + oneX, y + oneY, x + oneX + twoX, y + oneY + twoY, x + twoX, y + twoY
      )
    }
  }

  /** The lower half of a tile between four points. */
  // prettier-ignore
  private strip(
    bucket: number, tile: number,
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number
  ): void {
    const { sorted } = this
    sorted.begin(bucket, LAST_CELL, STEP.land)
    const one = sorted.triangle(tile, FULL, 1)
    sorted.corner(one, 0, ax, ay, 0, 0.5)
    sorted.corner(one, 1, bx, by, 1, 0.5)
    sorted.corner(one, 2, cx, cy, 1, 1)
    const two = sorted.triangle(tile, FULL, 1)
    sorted.corner(two, 0, ax, ay, 0, 0.5)
    sorted.corner(two, 1, cx, cy, 1, 1)
    sorted.corner(two, 2, dx, dy, 0, 1)
  }

  /** Is the cell at this place of the map all land? */
  private isLand(x: number, y: number): boolean {
    const { bytes } = this.game.engine
    const column = Math.floor(x / 512) & (MAP - 1)
    const row = Math.floor(y / 512) & (MAP - 1)
    const kind = bytes[this.cells + CELL * (row * MAP + column) + CATEGORY]! & 15
    return (bytes[this.categories + 14 * kind]! & 1) !== 0
  }
}
