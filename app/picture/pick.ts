/**
 * What is under the pointer. The original finds it while it paints: whatever it paints there
 * replaces what it found before (004673b0). So we find everything that is painted under the
 * pointer, bring it into the order of painting, and go through it in the same way.
 */
import type { Pointed } from '../../game/game.ts'
import type { Moment } from '../parts.ts'
import { offsets } from './banks.ts'
import { BIT, MAP } from './ground.ts'
import { FRAME, FROM_BELOW } from './objects.ts'
import { Points, STRIDE, Triangles } from './records.ts'
import type { Stage } from './stage.ts'
import { bucketOf, cellOf, EYE, REACH } from './view.ts'

/** `draw_mode` in the world view. */
const GLOBE = 2
/** The disc of the world view: 40 % of the original's 480 rows, and cells from its middle to its edge. */
const [RADIUS, EDGE] = [192, 40]
/** `object.render_flags`: the pointer can be on it. */
const POINTED = 0x80
/** `object.class` of people. */
const PERSON = 1
/** Depth that the original adds to that of each corner on the ground, and under a building. */
const [MIDDLE, FOOTPRINT] = [0x7000, 0x100]
/** Between these heights there may be land. */
const [LOWEST, HIGHEST] = [-300, 1500]
/** Along the line of sight, in units of depth: half a cell. */
const STRIDES = 128
/** Models follow the ground. That may move their points by this. */
const SLOPE = 300
/** What can be hit, in the order in which it is queued for a cell. */
const [SPRITE, FACE, BOX, LAND] = [0, 1, 2, 3]
/** The original remembers the last three boxes around models that the pointer is in. */
const BOXES = 3
/** The two triangles of a cell, column and row of each corner. The second pair is for crossed cells. */
const HALVES = [
  [0, 0, 0, 1, 1, 1],
  [1, 1, 1, 0, 0, 0],
  [1, 0, 0, 0, 0, 1],
  [0, 1, 1, 1, 1, 0],
] as const
/** `View` moves exact pictures by this. */
const EXACT_SHIFT = 0.5

export type Pointable = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'ground' | 'things' | 'records' | 'exact'
>

export class Pointer {
  private readonly stage: Pointable
  private readonly points: Points
  private readonly faces: Triangles
  private readonly at
  /** Middle of the world view. */
  private readonly globe
  private moment?: Moment
  /** The pointer, from the left top of the world as the original counts. */
  private x = 0
  private y = 0
  /** What is painted under the pointer, back to front: when, which kind, and which one. */
  private readonly order: number[] = []
  private readonly kinds: number[] = []
  private readonly which: number[] = []
  private readonly boxes = new Uint16Array(BOXES)
  /** The cells that were looked at for this place of the pointer have the number `visit`. */
  private readonly visited = new Uint32Array((2 * REACH + 1) ** 2)
  private visit = 0
  /** A triangle on the screen, as the pointer is counted. */
  private readonly triangle = new Float64Array(6)
  /** By model: how far its points are from its middle, or 0 if nobody has asked. */
  private reaches = new Float32Array()
  private reachesOf?: Float32Array

  constructor(stage: Pointable) {
    this.stage = stage
    this.points = new Points(stage)
    this.faces = new Triangles(stage)
    this.at = offsets(stage.game, 'object')
    this.globe = stage.game.view('tex_struct_1', stage.game.rules.address('globe_tex_struct'))
  }

  /** What the player sees from now on. */
  look(moment: Moment): void {
    this.moment = moment
  }

  /** Place of a point of the map on the screen, or nothing if it is behind. */
  project(x: number, y: number, height: number): { x: number; y: number } | undefined {
    const { game, view } = this.stage
    if (game.globals.draw_mode !== GLOBE) {
      return view.locate(x, y, height) ? { x: view.found.x, y: view.found.y } : undefined
    }
    if (!this.moment) return undefined
    // The other way around than `onGlobe` (0042dae0)
    const { globe, moment } = this
    const { screen } = moment
    const across = shortest(x - globe.x) / 512
    const up = shortest(y - globe.y) / 512
    const size = (2 * EDGE * RADIUS) / (across * across + up * up + EDGE * EDGE)
    return {
      x: (screen.panel + screen.width) / 2 + across * size,
      y: screen.height / 2 - up * size,
    }
  }

  /** The original's `hovered_person` is any person or effect, and `hovered_model` any model. */
  pick(x: number, y: number): Pointed {
    const pointed: Pointed = { screen: { x, y } }
    const { moment, stage } = this
    if (!moment) return pointed
    if (stage.game.globals.draw_mode === GLOBE) {
      const ground = this.onGlobe(x, y, moment)
      return ground ? { ...pointed, ground } : pointed
    }
    this.x = x - moment.screen.panel
    this.y = y
    this.order.length = this.kinds.length = this.which.length = 0
    this.findSprites()
    this.findModels(moment)
    this.findLand()
    return this.paint(pointed)
  }

  /** Go through what was found as if painting it. */
  private paint(pointed: Pointed): Pointed {
    const { kinds, which, boxes } = this
    let [person, thing, land, box] = [0, 0, -1, 0]
    boxes.fill(0)
    for (let i = 0; i < kinds.length; i++) {
      const one = which[i]!
      if (kinds[i] === LAND) {
        land = one
        person = thing = 0
      } else if (kinds[i] === SPRITE) {
        person = one
        thing = 0
      } else if (kinds[i] === BOX) {
        boxes[box] = one
        box = (box + 1) % BOXES
      } else if (thing !== one && boxes.includes(one)) {
        // A box counts once. If something covers a part of the model, the rest is not found
        boxes[boxes.indexOf(one)] = 0
        thing = one
        person = 0
      }
    }
    if (land >= 0) pointed.ground = this.pointOf(land)
    if (person) pointed.person = person
    if (thing) pointed.thing = thing
    return pointed
  }

  /** Something is painted under the pointer. In a bucket the last one of the last cell comes first. */
  private add(kind: number, which: number, bucket: number, cell: number): void {
    const { order, kinds } = this
    const place = (bucket * 0x4000 + cell) * 4 + (kind === BOX ? FACE : kind)
    let i = order.length
    while (i && place >= order[i - 1]!) i--
    order.splice(i, 0, place)
    kinds.splice(i, 0, kind)
    this.which.splice(i, 0, which)
  }

  private findSprites(): void {
    const { x, y, moment, at } = this
    const { things, game } = this.stage
    const { data, bytes } = game.rules
    const { frame } = things
    const across = x + moment!.screen.panel
    for (let i = 0; i < things.count; i++) {
      const from = FRAME * i
      const width = frame[from + 2]!
      if (!width || across < frame[from]! || across > frame[from]! + width) continue
      if (y < frame[from + 1]! || y > frame[from + 1]! + frame[from + 3]!) continue
      const address = things.address[i]!
      if (!(data.getUint16(address + at.render_flags, true) & POINTED)) continue
      const inside = bytes[address + at.class] === PERSON
      if (inside && game.rules.call('person_in_completed_tower', address)) continue
      this.add(SPRITE, things.id[i]!, frame[from + 4]!, things.cell[i]!)
    }
  }

  private findModels(moment: Moment): void {
    const { at, faces, points, triangle, stage } = this
    const { records, things, game, banks, view } = stage
    const { data } = game.rules
    const { models } = banks
    let [last, boxed] = [-1, false]
    for (let i = 0; i < records.count; i++) {
      // A large model has several records, one behind the other
      const thing = records.thing[i]!
      if (thing === last) continue
      last = thing
      const address = things.address[thing]!
      if (things.kind[thing] === FROM_BELOW) continue
      if (!(data.getUint16(address + at.render_flags, true) & POINTED)) continue
      const model = data.getUint16(address + at.sprite, true)
      const record = i * STRIDE
      points.of(records.data, record, moment.turnPart)
      if (!view.locate(points.middleX, points.middleY, points.base)) continue
      const { found } = view
      const reach = this.reachOf(model) * records.data[record + 10]! + SLOPE
      const near = (found.size * (found.depth + EYE)) / Math.max(found.depth + EYE - reach, 1)
      if (Math.abs(this.onScreenX(found.x) - this.x) > reach * near) continue
      if (Math.abs(this.onScreenY(found.y) - this.y) > reach * near) continue

      const id = things.id[thing]!
      const cell = things.cell[thing]!
      boxed = this.inBox(models.pointCount[model]!)
      if (!boxed) continue
      const deepest = this.deepest
      faces.of(records.data, record, moment.turnPart)
      const first = models.first[model]!
      const end = first + models.count[model]! + models.unseen[model]!
      for (let t = first; t < end; t++) {
        if (!faces.take(t)) continue
        const { screen } = faces
        for (let k = 0; k < 6; k += 2) {
          triangle[k] = this.cut(this.onScreenX(screen[k]!))
          triangle[k + 1] = this.cut(this.onScreenY(screen[k + 1]!))
        }
        if (this.isInside(faces.front)) this.add(FACE, id, faces.bucket, cell)
      }
      this.add(BOX, id, bucketOf(deepest, 0), cell)
    }
  }

  /** Is the pointer in the box around all points of the chosen model? */
  private inBox(count: number): boolean {
    const { points, stage } = this
    const { view } = stage
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    this.deepest = -Infinity
    for (let i = 0; i < count; i++) {
      points.take(i)
      if (!view.locate(points.x, points.y, points.height)) continue
      const { found } = view
      left = Math.min(left, found.x)
      right = Math.max(right, found.x)
      top = Math.min(top, found.y)
      bottom = Math.max(bottom, found.y)
      this.deepest = Math.max(this.deepest, found.depth)
    }
    const { x, y } = this
    return (
      this.round(this.onScreenX(left)) <= x &&
      x <= this.round(this.onScreenX(right)) &&
      this.round(this.onScreenY(top)) <= y &&
      y <= this.round(this.onScreenY(bottom))
    )
  }
  /** Depth of the last point of the last box. */
  private deepest = 0

  private reachOf(model: number): number {
    const { points, firstPoint, pointCount } = this.stage.banks.models
    if (this.reachesOf !== points) {
      this.reachesOf = points
      this.reaches = new Float32Array(firstPoint.length)
    }
    if (!this.reaches[model]) {
      let far = 1
      for (let i = 0; i < pointCount[model]!; i++) {
        const at = 4 * (firstPoint[model]! + i)
        far = Math.max(far, Math.hypot(points[at]!, points[at + 1]!, points[at + 2]!))
      }
      this.reaches[model] = far
    }
    return this.reaches[model]!
  }

  /** Follow the line of sight over the cells. */
  private findLand(): void {
    const { view } = this.stage
    const [x, y] = [this.x + this.moment!.screen.panel, this.y]
    this.visit++
    for (let depth = STRIDES - EYE; depth < REACH * MAP * 2; depth += STRIDES) {
      view.reach(x, y, depth)
      const { height } = view.reached
      if (height > HIGHEST) continue
      if (height < LOWEST) break
      const column = Math.floor(view.reached.x / 512) - view.cell.value.x
      const row = Math.floor(view.reached.y / 512) - view.cell.value.y
      for (let i = 0; i < 9; i++) this.onCell(column + (i % 3) - 1, row + Math.floor(i / 3) - 1)
    }
  }

  /** Look at a cell, counted from the camera's. */
  private onCell(column: number, row: number): void {
    if (column * column + row * row >= REACH * REACH) return
    const cell = cellOf(column, row)
    if (this.visited[cell] === this.visit) return
    this.visited[cell] = this.visit
    const { ground, view } = this.stage
    const crossed = ground.bitsAt(column + view.cell.value.x, row + view.cell.value.y) & BIT.crossed
    const first = crossed ? 2 : 0
    for (let half = first; half < first + 2; half++) {
      const bucket = this.place(column, row, half)
      if (bucket < 0) continue
      const { triangle } = this
      for (let k = 0; k < 6; k++) triangle[k] = this.round(triangle[k]!)
      if (this.isInside(true)) this.add(LAND, 4 * cell + half, bucket, cell)
    }
  }

  /** Bring a triangle of the land onto the screen. Its bucket, or -1 if we see its back. */
  private place(column: number, row: number, half: number): number {
    const { triangle, stage } = this
    const { ground, view } = stage
    const { cell, odd, found } = view
    let [sum, bias] = [0, 0]
    for (let k = 0; k < 6; k += 2) {
      const across = column + HALVES[half]![k]! + cell.value.x
      const down = row + HALVES[half]![k + 1]! + cell.value.y
      const height = ground.cornerAt(across, down)
      if (!view.locate(across * 512 + odd.value.x, down * 512 + odd.value.y, height)) return -1
      triangle[k] = this.onScreenX(found.x)
      triangle[k + 1] = this.onScreenY(found.y)
      sum += found.depth
      if (ground.bitsAt(across, down) & BIT.footprint) bias = FOOTPRINT
    }
    if (this.edge(0, 2, triangle[4]!, triangle[5]!) <= 0) return -1
    return bucketOf(Math.floor(((sum + 3 * MIDDLE) * 85) / 256) - MIDDLE, bias)
  }

  /** The point of the map in a triangle of the land. Straight across the screen, as in 00473c90. */
  private pointOf(land: number): Pointed['ground'] {
    const { triangle, stage } = this
    const cell = land >> 2
    const half = land & 3
    const side = 2 * REACH + 1
    const [column, row] = [(cell % side) - REACH, Math.floor(cell / side) - REACH]
    this.place(column, row, half)
    for (let k = 0; k < 6; k++) triangle[k] = this.cut(triangle[k]!)
    const [ax, ay, bx, by, cx, cy] = triangle as unknown as Six
    const [x, y] = [this.x - ax, this.y - ay]
    const [rightX, rightY, downX, downY] = [bx - ax, by - ay, cx - ax, cy - ay]
    const area = rightX * downY - rightY * downX || 1
    const one = this.cut(((x * downY - y * downX) * 0x10000) / area)
    const two = this.cut(((y * rightX - x * rightY) * 0x10000) / area)
    const corners = HALVES[half]!
    const along = (k: number, from: number) => {
      const [a, b, c] = [corners[k]!, corners[k + 2]!, corners[k + 4]!]
      return ((from + a) * 512 + Math.floor(((b - a) * one + (c - a) * two) / 128)) & 0xffff
    }
    const { x: cellX, y: cellY } = stage.view.cell.value
    const [across, down] = [(column + cellX) & (MAP - 1), (row + cellY) & (MAP - 1)]
    return { x: along(0, across), y: along(1, down), cell: 2 * across + 512 * down }
  }

  /** The point of the map at a place of the world view (0042de90), or nothing beside the disc. */
  private onGlobe(x: number, y: number, { screen }: Moment): Pointed['ground'] {
    const { globe } = this
    const across = (x - (screen.panel + screen.width) / 2) / RADIUS
    const up = (screen.height / 2 - y) / RADIUS
    const rest = 1 - across * across - up * up
    // There is no ground either while the disc rolls up
    if (rest < 0 || globe.scale_coords_size) return undefined
    const size = (EDGE * 512) / (1 + Math.sqrt(rest))
    return {
      x: Math.floor(globe.x + across * size) & 0xffff,
      y: Math.floor(globe.y + up * size) & 0xffff,
    }
  }

  /** Is the pointer in the triangle, seen from its front or its back? */
  private isInside(front: boolean): boolean {
    const { x, y } = this
    const side = front ? 1 : -1
    return (
      this.edge(0, 2, x, y) * side >= 0 &&
      this.edge(2, 4, x, y) * side >= 0 &&
      this.edge(4, 0, x, y) * side >= 0
    )
  }

  /** On which side of an edge of the triangle a point lies. Inside is above 0. */
  private edge(from: number, to: number, x: number, y: number): number {
    const { triangle: t } = this
    const [ax, ay, bx, by] = [t[from]!, t[from + 1]!, t[to]!, t[to + 1]!]
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax)
  }

  /** From units of the window to the original's count. */
  private onScreenX(x: number): number {
    return x - this.moment!.screen.panel - (this.stage.exact ? EXACT_SHIFT : 0)
  }
  private onScreenY(y: number): number {
    return y - (this.stage.exact ? EXACT_SHIFT : 0)
  }
  /** The original compares in whole pixels: here the nearest, there it cuts. */
  private round(value: number): number {
    return this.stage.exact ? nearest(value) : value
  }
  private cut(value: number): number {
    return this.stage.exact ? Math.trunc(value) : value
  }
}

type Six = [number, number, number, number, number, number]

/** Shortest way on the round map. */
const shortest = (way: number) => ((((way + 0x8000) % 0x10000) + 0x10000) % 0x10000) - 0x8000

/** The nearest whole number, and of two the even one, as the processor rounds. */
function nearest(value: number): number {
  const down = Math.floor(value)
  const part = value - down
  return part < 0.5 || (part === 0.5 && down % 2 === 0) ? down : down + 1
}
