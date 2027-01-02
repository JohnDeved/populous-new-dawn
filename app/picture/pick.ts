/**
 * What is under the pointer. The original finds it while it paints: whatever it paints there
 * replaces what it found before (004673b0). So we find everything that is painted under the
 * pointer, bring it into the order of painting, and go through it in the same way.
 */
import { type Pointed, offsets } from '../../bridge/game.ts'
import type { Moment } from '../parts.ts'
import { Facet, HALVES, side } from './facet.ts'
import { MAP } from './ground.ts'
import { FRAME, FROM_BELOW } from './objects.ts'
import { Points, STRIDE, Triangles } from './records.ts'
import type { Stage } from './stage.ts'
import { isSame, stands } from './still.ts'
import { bucketOf, cellOf, REACH } from './view.ts'

/** The disc of the world view: 40 % of the original's 480 rows, and cells from its middle to its edge. */
const [RADIUS, EDGE] = [192, 40]
/** `object.render_flags`: the pointer can be on it. */
const POINTED = 0x80
/** `object.class` of people. */
const PERSON = 1
/** Between these heights there may be land. */
const [LOWEST, HIGHEST] = [-300, 1500]
/** Along the line of sight, in units of depth: half a cell. */
const STRIDES = 128
/** What the ball of 2D-HD hides by more than this, in camera units, is behind it. */
const BEHIND = 400
/** Models follow the ground. That may move their points by this. */
const SLOPE = 300
/** What can be hit, in the order in which it is queued for a cell. */
const [SPRITE, FACE, BOX, LAND] = [0, 1, 2, 3]
/** In a record: the light of a model under the pointer. It blinks, and nothing else of the model changes with it. */
const LIGHT = 19
/** The original remembers the last three boxes around models that the pointer is in. */
const BOXES = 3

/** What the pointer has hit of a model, or nothing: kind and bucket of each. */
interface Known {
  id: number
  model: number
  record: Float32Array
  hits: number[]
}

/** Of the land: which one, bucket and cell of each hit, and the cells in the line of sight that waves move. */
interface Land {
  hits: number[]
  wet: number[]
}

export type Pointable = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'ground' | 'things' | 'records' | 'exact'
> &
  Partial<Pick<Stage, 'disc'>>

export class Pointer {
  private readonly stage: Pointable
  private readonly points: Points
  private readonly faces: Triangles
  private readonly facet: Facet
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
  /**
   * Most of the time the pointer, the camera and the land have not moved since the last look. Then that finds the same of
   * the land, and of each model that has not moved either. What `same` has to be for that, and what was found, of the
   * models by the number of the record.
   */
  private readonly same = [NaN]
  private stays = false
  private readonly models: (Known | undefined)[] = []
  private land: Land | undefined
  private bank: unknown
  /** A triangle on the screen, as the pointer is counted. */
  private readonly triangle = new Float64Array(6)
  /** By model: how far its points are from its middle, or 0 if nobody has asked. */
  private reaches = new Float32Array()
  private reachesOf?: Float32Array

  constructor(stage: Pointable) {
    this.stage = stage
    this.points = new Points(stage)
    this.faces = new Triangles(stage)
    this.facet = new Facet(stage)
    this.at = offsets(stage.game, 'object')
    this.globe = stage.game.view('tex_struct_1', stage.game.engine.address('globe_tex_struct'))
  }

  /** What the player sees from now on. */
  look(moment: Moment): void {
    this.moment = moment
  }

  /** Place of a point of the map on the screen, or nothing if it is behind. */
  project(
    x: number,
    y: number,
    height: number,
    found = { x: 0, y: 0 }
  ): { x: number; y: number } | undefined {
    const { view, disc } = this.stage
    if (this.moment?.camera.globe) {
      if (!disc?.shows(x, y)) return undefined
      const seen = this.moment?.screen.seen ?? 1
      disc.locate(x, y)
      found.x = disc.found.x * seen
      found.y = disc.found.y * seen
    } else {
      if (!view.locate(x, y, height) || view.isHidden(BEHIND)) return undefined
      ;({ x: found.x, y: found.y } = view.found)
    }
    return found
  }

  /** The original's `hovered_person` is any person or effect, and `hovered_model` any model. */
  pick(x: number, y: number): Pointed {
    const pointed: Pointed = { screen: { x, y } }
    const { moment } = this
    if (!moment) return pointed
    if (moment.camera.globe) {
      const ground = this.onGlobe(x, y, moment)
      return ground ? { ...pointed, ground } : pointed
    }
    this.x = x - moment.screen.panel
    this.y = y
    this.order.length = this.kinds.length = this.which.length = 0
    this.stays = this.hasStayed(x, y)
    this.findSprites()
    this.findModels(moment)
    this.findLand()
    return this.paint(pointed)
  }

  /** Nothing has moved since the last look but models, people and waves. Exact pictures look at all each time. */
  private hasStayed(x: number, y: number): boolean {
    const { same, stage } = this
    const { view, ground, banks, exact } = stage
    const now = [x, y, view.version, ground.version]
    const stays =
      !exact && !ground.moves && banks.models === this.bank && now.every((n, i) => n === same[i])
    same.splice(0, same.length, ...now)
    this.bank = banks.models
    if (stays) return true
    this.models.length = 0
    this.land = undefined
    return false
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

  /** Can the pointer be on this thing, and has it not gone since the last picture? */
  private isPointed(i: number): boolean {
    const { things, game } = this.stage
    if (!things.kind[i]) return false
    const { data } = game.engine
    const address = things.address[i]!
    if (data.getUint32(game.globals.object_by_id + 4 * things.id[i]!, true) !== address)
      return false
    return (data.getUint16(address + this.at.render_flags, true) & POINTED) !== 0
  }

  /**
   * Who is drawn smaller than in the original is still found in all the room that he has there. But
   * whoever is right under the pointer comes first, and then only the nearest one counts.
   */
  private findSprites(): void {
    const { x, y, moment } = this
    const { things } = this.stage
    const { frame } = things
    const across = x + moment!.screen.panel
    let [near, least] = [-1, Infinity]
    for (let i = 0; i < things.count; i++) {
      const from = FRAME * i
      const width = frame[from + 2]!
      if (!width) continue
      const left = frame[from]!
      const top = frame[from + 1]!
      const height = frame[from + 3]!
      // How far the pointer is beside the picture
      const aside = Math.max(left - across, across - left - width, 0)
      const above = Math.max(top - y, 0)
      const below = Math.max(y - top - height, 0)
      const away = aside * aside + above * above + below * below
      if (away > least || below) continue
      const more = away && Math.max(1 / frame[from + 5]! - 1, 0)
      if (aside > (width / 2) * more || above > height * more) continue
      if (!this.isPointed(i) || this.isInTower(i)) continue
      near = away ? i : -1
      least = away
      if (!away) this.addSprite(i)
    }
    if (near >= 0) this.addSprite(near)
  }

  private addSprite(i: number): void {
    const { things } = this.stage
    this.add(SPRITE, things.id[i]!, things.frame[FRAME * i + 4]!, things.cell[i]!)
  }

  private isInTower(i: number): boolean {
    const { things, game } = this.stage
    const address = things.address[i]!
    if (game.engine.bytes[address + this.at.class] !== PERSON) return false
    return game.engine.call('person_in_completed_tower', address) !== 0
  }

  private findModels(moment: Moment): void {
    const { records, things, game } = this.stage
    const { data } = records
    let last = -1
    for (let i = 0; i < records.count; i++) {
      // A large model has several records, one behind the other
      const thing = records.thing[i]!
      if (thing === last) continue
      last = thing
      if (things.kind[thing] === FROM_BELOW || !this.isPointed(thing)) continue
      const sprite = things.address[thing]! + this.at.sprite
      const model = game.engine.data.getUint16(sprite, true)
      const [record, id] = [i * STRIDE, things.id[thing]!]
      let known = this.models[i]
      if (known?.id !== id || known.model !== model || !isSame(known.record, data, record, LIGHT)) {
        known = { id, model, record: NOTHING, hits: this.hitsOf(model, record, moment) }
        if (this.stays && stands(data, record)) {
          known.record = data.slice(record, record + STRIDE)
          this.models[i] = known
        }
      }
      const { hits } = known
      for (let k = 0; k < hits.length; k += 2)
        this.add(hits[k]!, id, hits[k + 1]!, things.cell[thing]!)
    }
  }

  /** Kind and bucket of all that the pointer hits of a model. */
  private hitsOf(model: number, record: number, moment: Moment): number[] {
    const { faces, points, triangle, stage } = this
    const { records, banks, view } = stage
    const { models } = banks
    const back = view.back.value
    points.of(records.data, record, moment.turnPart)
    if (!view.locate(points.middleX, points.middleY, points.base)) return []
    const { found } = view
    const reach = this.reachOf(model) * records.data[record + 10]! + SLOPE
    const near = (found.size * (found.depth + back)) / Math.max(found.depth + back - reach, 1)
    if (Math.abs(this.onScreenX(found.x) - this.x) > reach * near) return []
    if (Math.abs(this.onScreenY(found.y) - this.y) > reach * near) return []
    if (!this.inBox(models.pointCount[model]!)) return []
    const hits: number[] = []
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
      if (this.isInside(faces.front)) hits.push(FACE, faces.bucket)
    }
    hits.push(BOX, bucketOf(this.deepest, 0))
    return hits
  }

  /** Is the pointer in the box around all points of the chosen model? */
  private inBox(count: number): boolean {
    const { points, stage } = this
    const { view } = stage
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    let deepest = -Infinity
    for (let i = 0; i < count; i++) {
      points.take(i)
      if (!view.locateAt(points.now)) continue
      const { x, y, depth } = view.found
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      deepest = Math.max(deepest, depth)
    }
    // The original begins there, so all boxes before the camera's point are at the same depth
    this.deepest = Math.max(deepest, -1)
    const { x, y } = this
    return (
      this.round(this.onScreenX(left)) <= x &&
      x <= this.round(this.onScreenX(right)) &&
      this.round(this.onScreenY(top)) <= y &&
      y <= this.round(this.onScreenY(bottom))
    )
  }
  /** Depth of the farthest point of the last box. */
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

  /** What of the land is under the pointer. */
  private findLand(): void {
    const { land } = this
    if (!land) return this.followSight()
    const { hits, wet } = land
    for (let k = 0; k < hits.length; k += 3) this.add(LAND, hits[k]!, hits[k + 1]!, hits[k + 2]!)
    for (let k = 0; k < wet.length; k += 2) this.onCell(wet[k]!, wet[k + 1]!)
  }

  /** Follow the line of sight over the cells. */
  private followSight(): void {
    const { view } = this.stage
    const land: Land | undefined = this.stays ? { hits: [], wet: [] } : undefined
    view.aim(this.x + this.moment!.screen.panel, this.y)
    this.visit++
    // Beside the ball there is nothing
    const end = REACH * MAP * 2
    for (let depth = view.enter(HIGHEST) + STRIDES; depth < end; depth += STRIDES) {
      view.reach(depth)
      const { 0: across, 1: down, 2: height } = view.reached as unknown as [number, number, number]
      if (height > HIGHEST) continue
      if (height < LOWEST) break
      const column = Math.floor(across / 512) - view.cell.value.x
      const row = Math.floor(down / 512) - view.cell.value.y
      for (let i = 0; i < 9; i++) {
        const [x, y] = [column + (i % 3) - 1, row + Math.floor(i / 3) - 1]
        if (!this.isNew(x, y)) continue
        const isWet = land && this.isWet(x, y)
        if (isWet) land.wet.push(x, y)
        this.onCell(x, y, isWet ? undefined : land?.hits)
      }
    }
    this.land = land
  }

  /** A cell, counted from the camera's, that this look has not seen yet. */
  private isNew(column: number, row: number): boolean {
    if (column * column + row * row >= REACH * REACH) return false
    const cell = cellOf(column, row)
    if (this.visited[cell] === this.visit) return false
    this.visited[cell] = this.visit
    return true
  }

  /** The waves move one of its corners. */
  private isWet(column: number, row: number): boolean {
    const { ground, view } = this.stage
    const [x, y] = [column + view.cell.value.x, row + view.cell.value.y]
    return (
      ground.isSea(x, y) ||
      ground.isSea(x + 1, y) ||
      ground.isSea(x, y + 1) ||
      ground.isSea(x + 1, y + 1)
    )
  }

  /** Look at a cell. What is hit there also goes into `hits`. */
  private onCell(column: number, row: number, hits?: number[]): void {
    const cell = cellOf(column, row)
    const { facet, triangle } = this
    const first = facet.first(column, row)
    for (let half = first; half < first + 2; half++) {
      if (!facet.place(column, row, half)) continue
      for (let k = 0; k < 6; k += 2) {
        triangle[k] = this.round(this.onScreenX(facet.screen[k]!))
        triangle[k + 1] = this.round(this.onScreenY(facet.screen[k + 1]!))
      }
      if (!this.isInside(true)) continue
      this.add(LAND, 4 * cell + half, facet.bucket, cell)
      hits?.push(4 * cell + half, facet.bucket, cell)
    }
  }

  /** The point of the map in a triangle of the land. Straight across the screen, as in 00473c90. */
  private pointOf(land: number): Pointed['ground'] {
    const { facet, triangle, stage } = this
    const cell = land >> 2
    const half = land & 3
    const width = 2 * REACH + 1
    const [column, row] = [(cell % width) - REACH, Math.floor(cell / width) - REACH]
    facet.place(column, row, half)
    for (let k = 0; k < 6; k += 2) {
      triangle[k] = this.cut(this.onScreenX(facet.screen[k]!))
      triangle[k + 1] = this.cut(this.onScreenY(facet.screen[k + 1]!))
    }
    // Not as a list: going through one is garbage
    const { 0: ax, 1: ay, 2: bx, 3: by, 4: cx, 5: cy } = triangle as unknown as Six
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
    const radius = RADIUS * screen.seen
    const across = (x - (screen.panel + screen.width) / 2) / radius
    const up = (screen.height / 2 - y) / radius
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
    const { x, y, triangle } = this
    const sign = front ? 1 : -1
    return (
      side(triangle, 0, 2, x, y) * sign >= 0 &&
      side(triangle, 2, 4, x, y) * sign >= 0 &&
      side(triangle, 4, 0, x, y) * sign >= 0
    )
  }

  /** From units of the window to the original's count. */
  private onScreenX(x: number): number {
    return x - this.moment!.screen.panel - this.stage.view.shift
  }
  private onScreenY(y: number): number {
    return y - this.stage.view.shift
  }
  /** The original compares in whole pixels: here the nearest, there it cuts. */
  private round(value: number): number {
    return this.stage.exact ? nearest(value) : value
  }
  private cut(value: number): number {
    return this.stage.exact ? Math.trunc(value) : value
  }
}

const NOTHING = new Float32Array()

type Six = [number, number, number, number, number, number]

/** The nearest whole number, and of two the even one, as the processor rounds. */
function nearest(value: number): number {
  const down = Math.floor(value)
  const part = value - down
  return part < 0.5 || (part === 0.5 && down % 2 === 0) ? down : down + 1
}
