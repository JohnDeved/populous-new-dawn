/** One element on the screen: keeps the list of its layout, and paints it when it changes. */
import type { Game } from '../../bridge/game.ts'
import type { Card, Moment, Picture, Screen, Sheet } from '../parts.ts'
import { Flight } from './flight.ts'
import { landBefore, type Place } from './horizon.ts'
import {
  type Box,
  type Item,
  nameOf,
  originOf,
  type PaintedItem,
  partsOf,
  type Spot,
} from './items.ts'
import { isWall, paint } from './paint.ts'

interface Point {
  x: number
  y: number
}

/** What the parts of an element need to know in every picture. */
export interface View {
  game: Game
  screen: Screen
  moment: Moment
  project: Picture['project']
  /** Missing while it is outside of the page. */
  pointer: Point | undefined
  /** Where the pointer was when the middle button went down. */
  drag: Point | undefined
}

/** Painting or Flight. */
interface Part {
  /** Of the point of the map that it hangs on, and where that stands now. */
  readonly name?: string | undefined
  anchor?: Point | undefined
  show(items: readonly Item[], early: boolean, screen: Screen): void
  turn?(): void
  draw(view: View, card: Card): void
}

/** The parts of an element: one for what stands still, one for each that moves. */
/** The eye is farther away than in the high view, see `Camera.back`. */
const HIGH = 8000

export class Element {
  /** Somebody else shows it. */
  hidden = false
  readonly name: string
  private parts = new Map<string, Part>()
  private readonly fail: (error: unknown) => void

  constructor(name: string, fail: (error: unknown, element: Element) => void) {
    this.name = name
    this.fail = error => fail(error, this)
  }

  /** Take over a new list, once per tick. `early`: it shows a turn before its time. */
  show(items: readonly Item[], early: boolean, screen: Screen): void {
    // As a rule there is still nothing, or only what stands still
    if (!items.length && !this.parts.size) return
    const still = this.parts.size === 1 && this.parts.get(STILL)
    if (still && items.length && items.every(standsStill)) return still.show(items, early, screen)
    const parts = new Map<string, Part>()
    for (const [key, list] of partsOf(items)) {
      const flies = list[0]!.flies !== undefined
      const part = this.parts.get(key) ?? (flies ? new Flight() : new Painting(this.fail))
      part.show(list, early, screen)
      parts.set(key, part)
    }
    for (const [key, part] of this.parts) {
      if (parts.has(key) || !(part instanceof Flight) || !part.flies) continue
      // If this tick is early, what has landed in it is still on its way
      part.show([], early)
      parts.set(key, part)
    }
    this.parts = parts
  }

  /** Where a point of the map with this name stands now, if something hangs on it. */
  anchor(name: string): Point | undefined {
    for (const part of this.parts.values()) if (part.name === name) return part.anchor
    return undefined
  }

  /** The shown time has reached the last turn, see bridge/clock.ts. */
  turn(): void {
    for (const part of this.parts.values()) part.turn?.()
  }

  /** Put everything in its place, once per picture. */
  draw(view: View, card: Card): void {
    if (this.hidden) return
    for (const [key, part] of this.parts) {
      try {
        part.draw(view, card)
      } catch (error) {
        // All others go on. The next tick tries again
        this.parts.delete(key)
        this.fail(error)
      }
    }
  }
}

/** `partsOf` calls the items so that have no name. */
const STILL = ' 0'
const standsStill = (item: Item) => nameOf(item) === ''

/** Units of a cell. */
const CELL = 512
/** From 0 to 1. */
const share = (value: number) => Math.min(Math.max(value, 0), 1)

/**
 * The original cuts a place on the ground to whole units, and `project` has the middle of a pixel at
 * a half. So what hangs there stands half a unit nearer to the corner, and up to one more by the cut.
 */
export const CUT = 1

const NO_WAY = { x: 0, y: 0, height: 0 }

/** Where a point was one turn ago, as far as we know: on the same way. */
function turnBefore(spot: Spot | undefined): Spot | undefined {
  if (!spot?.way) return spot
  const { x, y, height, way } = spot
  return { ...spot, x: x - way.x, y: y - way.y, height: height - way.height }
}

/** The next whole number of pixels for a unit. */
const hard = (scale: number) => Math.ceil(scale - 1e-6)

/** Some items on one sheet. */
class Painting implements Part, Sheet {
  /** Around the items. */
  box: Box = { x: 0, y: 0, width: 0, height: 0 }
  changed: Box | undefined
  /** The place on the screen that the items count from. */
  anchor: Point | undefined
  private readonly fail: (error: unknown) => void
  private items: readonly PaintedItem[] = []
  private game!: Game
  /** What the card has seen last. */
  private seen: { items: readonly PaintedItem[]; box: Box } | undefined
  /** It was laid out for this one. */
  private screen: Screen | undefined
  /** Where it was in the last tick, and in the one before. */
  private from?: Box
  private older?: Box
  /** The point of the map where it stands at the end of the shown turn. */
  private spot?: Spot | undefined

  constructor(fail: (error: unknown) => void) {
    this.fail = fail
  }

  /** Of the point of the map that the items count from. */
  get name(): string | undefined {
    const { at } = this.items[0]!
    return typeof at === 'object' ? at.name : undefined
  }

  show(items: readonly PaintedItem[], early: boolean, screen: Screen): void {
    if (screen === this.screen && isEqual(items, this.items)) {
      // The same things at the same places
      this.older = this.from
      this.from = this.box
      return
    }
    this.screen = screen
    const { width, height } = screen
    // A menu before a game is the whole screen
    const box = isWall(items[0]!)
      ? { x: 0, y: 0, width: Math.ceil(width), height: Math.ceil(height) }
      : nearby(around(items), screen)
    this.items = items
    this.older = this.from ?? box
    this.from = this.from ? this.box : box
    this.box = box
    if (this.spot) return
    this.turn()
    if (early) this.spot = turnBefore(this.spot)
  }

  turn(): void {
    const { at } = this.items[0]!
    this.spot = typeof at === 'object' ? at : undefined
  }

  paint(part: Box): Uint8ClampedArray<ArrayBuffer> {
    try {
      return paint(this.game, this.items, part).pixels
    } catch (error) {
      this.fail(error)
      return new Uint8ClampedArray(4 * part.width * part.height)
    }
  }

  draw(view: View, card: Card): void {
    const { screen, moment, project, pointer, drag } = view
    const { scale } = screen
    const wide = scale * screen.across
    const { items, box, spot, from, older, seen } = this
    const { glide, at } = items[0]!
    let anchor = at === 'pointer' ? pointer : at === 'drag' ? drag : undefined
    let left = 1
    let right = 1
    if (spot) {
      const { x, y, height, way = NO_WAY } = spot
      const back = moment.turnPart - 1
      const place = { x: x + way.x * back, y: y + way.y * back, height: height + way.height * back }
      anchor = project(place.x, place.y, place.height)
      if (anchor && !moment.camera.globe) {
        // From high above the land hides nothing
        const isHigh = (moment.camera.back ?? 0) > HIGH
        if (spot.behindLand && !isHigh) [left, right] = this.beforeLand(view, place, anchor)
        anchor = { x: anchor.x - CUT, y: anchor.y - CUT }
      }
    }
    anchor &&= originOf(items[0]!, anchor, screen)
    this.anchor = anchor
    if (at && !anchor) return
    let { x, y } = box
    if (glide && from) {
      // Its middle moves evenly, also while it grows
      const back = 1 - moment.tickPart
      x += (from.x - x + (from.width - box.width) / 2) * Math.min(back, 1)
      y += (from.y - y + (from.height - box.height) / 2) * Math.min(back, 1)
      // An early tick has come while it was still on the way before
      if (back > 1 && older) {
        x += (older.x - from.x + (older.width - from.width) / 2) * (back - 1)
        y += (older.y - from.y + (older.height - from.height) / 2) * (back - 1)
      }
    }
    if (anchor) {
      x += anchor.x
      y += anchor.y
    }
    this.game = view.game
    if (seen?.items !== items) {
      const fits = seen?.box.width === box.width && seen.box.height === box.height
      this.changed = fits ? within(box, difference(seen.items, seen.box, items, box)) : box
      this.seen = { items, box }
    }
    // Whole pixels of the display, or the edges would turn soft
    const atX = Math.round(x * wide)
    const atY = Math.round(y * scale)
    // Neighbours that stand still meet at the same pixel. What moves keeps its size
    const still = !glide && !at
    const width = Math.round((still ? x + box.width : box.width) * wide) - (still ? atX : 0)
    const height = Math.round((still ? y + box.height : box.height) * scale) - (still ? atY : 0)
    // As sharp as its own size allows, however small the world is
    card.sheet(this, atX, atY, width, height, hard(wide), hard(scale), left, right)
  }

  /** How much of its height is before land, at the left and at the right. */
  private beforeLand(view: View, place: Place, anchor: Point): [left: number, right: number] {
    const { box } = this
    const { camera } = view.moment
    const { x, y, height } = place
    const angle = (camera.angle * Math.PI) / 1024
    const beside = view.project(x + CELL * Math.cos(angle), y - CELL * Math.sin(angle), height)
    const unit = beside && CELL / (beside.x - anchor.x)
    if (!unit) return [1, 1]
    const top = anchor.y - CUT + box.y
    const seen = (aside: number) =>
      share((landBefore(view, place, aside * unit) - top) / box.height)
    return [seen(box.x - CUT), seen(box.x - CUT + box.width)]
  }
}

/** The very same items, as `kept` gives them again. */
function isEqual(a: readonly PaintedItem[], b: readonly PaintedItem[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** What a box has in common with another. Items may reach over the edge of their sheet. */
function within(box: Box, other: Box | undefined): Box | undefined {
  if (!other) return undefined
  const [x, y] = [Math.max(box.x, other.x), Math.max(box.y, other.y)]
  const width = Math.min(box.x + box.width, other.x + other.width) - x
  const height = Math.min(box.y + box.height, other.y + other.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : undefined
}

/** What lies further beside the window than its own size is not painted: nobody ever sees it. */
function nearby(box: Box, screen: Screen): Box {
  const width = Math.ceil(screen.width)
  const height = Math.ceil(screen.height)
  // As a rule
  if (box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height)
    return box
  const near = within(box, { x: -width, y: -height, width: 3 * width, height: 3 * height })
  return near ?? { ...box, width: 0, height: 0 }
}

/** The box around some items, in whole units. */
export function around(items: readonly PaintedItem[]): Box {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const item of items) {
    if (item.kind === 'triangles') {
      for (const { 0: x, 1: y } of item.points) {
        left = Math.min(left, Math.ceil(x!))
        top = Math.min(top, Math.ceil(y!))
        right = Math.max(right, Math.ceil(x!))
        bottom = Math.max(bottom, Math.ceil(y!))
      }
      continue
    }
    const { x, y, width, height, clip = NO_CLIP } = item
    const from = Math.max(x, clip[0]!)
    const above = Math.max(y, clip[1]!)
    left = Math.min(left, from)
    top = Math.min(top, above)
    right = Math.max(right, from, Math.min(x + width, clip[2]!))
    bottom = Math.max(bottom, above, Math.min(y + height, clip[3]!))
  }
  const x = Math.floor(left)
  const y = Math.floor(top)
  const width = Math.ceil(right) - x
  const height = Math.ceil(bottom) - y
  if (!Number.isFinite(x + y + width + height)) throw new Error('An item without a place')
  return { x, y, width, height }
}
const NO_CLIP = [-Infinity, -Infinity, Infinity, Infinity]

/** The part of the new list that looks different, if any. The whole list may have moved. */
export function difference(
  before: readonly PaintedItem[],
  { x, y }: Box,
  now: readonly PaintedItem[],
  box: Box
): Box | undefined {
  const moved = x !== box.x || y !== box.y
  if (before.length !== now.length) return box
  let changed: PaintedItem[] | undefined
  for (let i = 0; i < now.length; i++) {
    if (sameItem(before[i]!, now[i]!, box.x - x, box.y - y)) continue
    if (moved) return box
    if (!isHidden(before, now, i)) (changed ??= []).push(before[i]!, now[i]!)
  }
  return changed && around(changed)
}

/** A gold bar moves on behind the blue one, and nobody sees it. */
function isHidden(before: readonly PaintedItem[], now: readonly PaintedItem[], i: number): boolean {
  const old = before[i]!
  const item = now[i]!
  for (let k = i + 1; k < now.length; k++) {
    const oldTop = before[k]!
    const top = now[k]!
    if (hides(top, old) && hides(top, item) && hides(oldTop, old) && hides(oldTop, item))
      return true
  }
  return false
}

function hides(top: PaintedItem, item: PaintedItem): boolean {
  if (top.kind !== 'area' || top.opacity || top.clip || item.kind === 'triangles') return false
  const { x, y, width, height } = item
  if (x < top.x || y < top.y) return false
  return x + width <= top.x + top.width && y + height <= top.y + top.height
}

function sameItem(a: PaintedItem, b: PaintedItem, right: number, down: number): boolean {
  if (a === b) return !(right || down)
  const one = a as unknown as Record<string, unknown>
  const two = b as unknown as Record<string, unknown>
  for (const key in one) {
    // Says where the sheet stands, not what is on it
    if (key === 'at') continue
    const shift = key === 'x' ? right : key === 'y' ? down : 0
    if (shift ? (one[key] as number) + shift !== two[key] : !same(one[key], two[key])) return false
  }
  for (const key in two) if (!(key in one)) return false
  // Lists of places inside have moved as well
  return !(right || down) || !('points' in a || a.clip)
}

/** Numbers, texts, and lists and records of them. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) return false
    return true
  }
  for (const key in a)
    if (!same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
      return false
  for (const key in b) if (!(key in a)) return false
  return true
}
