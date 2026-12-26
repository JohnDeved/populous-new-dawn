/** One element on the screen: keeps the list of its layout, and paints it when it changes. */
import { memo } from 'react'
import type { Game } from '../../game/game.ts'
import type { Moment, Picture, Screen } from '../parts.ts'
import { Flight } from './flight.ts'
import {
  type Box,
  type Item,
  nameOf,
  originOf,
  type PaintedItem,
  partsOf,
  type Spot,
} from './items.ts'
import { landBefore, type Place } from './horizon.ts'
import { paint } from './paint.ts'

/** The place of an element between the others. Its canvases come and go inside. */
export const Element = memo(function Element({ name, stage }: { name: string; stage: Stage }) {
  return (
    <div
      data-element={name}
      ref={place => {
        if (!place) return
        const drawn = new Drawn(place)
        stage.set(name, drawn)
        return () => {
          drawn.show([])
          stage.delete(name)
        }
      }}
    />
  )
})

export type Stage = Map<string, Drawn>

interface Point {
  x: number
  y: number
}

/** What the canvases need to know in every picture. */
export interface View {
  game: Game
  screen: Screen
  moment: Moment
  project: Picture['project']
  drawOver: Picture['drawOver']
  /** Missing while it is outside of the page. */
  pointer: Point | undefined
  /** Where the pointer was when the middle button went down. */
  drag: Point | undefined
}

/** Sheet or Flight. */
interface Canvas {
  /** Of the point of the map that it hangs on, and where that stands now. */
  readonly name?: string | undefined
  anchor?: Point | undefined
  readonly canvas: HTMLCanvasElement
  show(items: readonly Item[], early: boolean): void
  turn?(): void
  draw(view: View): void
}

/** The canvases of an element: one for what stands still, one for each part that moves. */
export class Drawn {
  private readonly place: HTMLElement
  private readonly sheets = new Map<string, Canvas>()
  /** If there is only one, and the name of its items. */
  private only: Canvas | undefined
  private name = ''

  constructor(place: HTMLElement) {
    this.place = place
  }

  /** Take over a new list, once per tick. `early`: it shows a turn before its time. */
  show(items: readonly Item[], early = false): void {
    // As a rule there is still nothing, or all stay on the canvas that they had
    if (!items.length && !this.sheets.size) return
    if (this.only && this.isOnly(items)) return this.only.show(items, early)
    const parts = new Map(partsOf(items))
    for (const [key, sheet] of this.sheets) {
      if (parts.has(key)) continue
      sheet.canvas.remove()
      this.sheets.delete(key)
    }
    let i = 0
    for (const [key, part] of parts) {
      let sheet = this.sheets.get(key)
      if (!sheet) {
        sheet = part[0]!.flies === undefined ? new Sheet() : new Flight()
        this.sheets.set(key, sheet)
      }
      const there = this.place.children[i++]
      if (there !== sheet.canvas) this.place.insertBefore(sheet.canvas, there ?? null)
      sheet.show(part, early)
    }
    this.only = undefined
    if (parts.size !== 1) return
    this.name = nameOf(items[0]!)
    ;[this.only] = this.sheets.values()
  }

  private isOnly(items: readonly Item[]): boolean {
    for (const item of items) if (nameOf(item) !== this.name) return false
    return items.length > 0
  }

  /** Somebody else shows it. */
  set hidden(hidden: boolean) {
    if (this.isHidden !== hidden) this.place.hidden = this.isHidden = hidden
  }
  private isHidden = false

  /** Where a point of the map with this name stands now, if something hangs on it. */
  anchor(name: string): Point | undefined {
    for (const sheet of this.sheets.values()) if (sheet.name === name) return sheet.anchor
    return undefined
  }

  /** The shown time has reached the last turn, see game/clock.ts. */
  turn(): void {
    for (const sheet of this.sheets.values()) sheet.turn?.()
  }

  /** Paint what has changed and put everything in its place, once per picture. */
  draw(view: View): void {
    for (const sheet of this.sheets.values()) sheet.draw(view)
  }
}

/** Units of a cell. */
const CELL = 512
const share = (value: number) => Math.min(Math.max(value, 0), 1)
const percent = (value: number) => `${(100 * value).toFixed(1)}%`

const NO_WAY = { x: 0, y: 0, height: 0 }

/** Where a point was one turn ago, as far as we know: on the same way. */
function turnBefore(spot: Spot | undefined): Spot | undefined {
  if (!spot?.way) return spot
  const { x, y, height, way } = spot
  return { ...spot, x: x - way.x, y: y - way.y, height: height - way.height }
}

/** Pixels at 1 to 1 on their way to a canvas. */
const scratch = document.createElement('canvas').getContext('2d')!

/** A canvas around some items. */
class Sheet implements Canvas {
  readonly canvas = document.createElement('canvas')
  private readonly context = this.canvas.getContext('2d')!
  private items: readonly PaintedItem[] = []
  private box: Box = { x: 0, y: 0, width: 0, height: 0 }
  /** Where it was in the last tick. */
  private from?: Box
  /** The point of the map where it stands at the end of the shown turn. */
  private spot?: Spot | undefined
  private painted: { items: readonly PaintedItem[]; box: Box; enlarged: number } | undefined
  /** The place on the screen that the items count from. */
  anchor: Point | undefined
  private readonly shown = { left: NaN, top: NaN, width: NaN, height: NaN, ratio: 0, hidden: false }
  /** What land in front leaves of it, as a value of `clip-path`. */
  private cut = ''

  constructor() {
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0 auto auto 0' })
  }

  /** Of the point of the map that the items count from. */
  get name(): string | undefined {
    const { at } = this.items[0]!
    return typeof at === 'object' ? at.name : undefined
  }

  show(items: readonly PaintedItem[], early: boolean): void {
    this.items = items
    const box = around(items)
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

  draw(view: View): void {
    const { box, items, painted } = this
    // The next whole scale above ours. The browser reduces it, so all strokes stay even
    const enlarged = Math.ceil(view.screen.scale - 1e-6)
    const kept =
      painted?.enlarged === enlarged &&
      painted.box.width === box.width &&
      painted.box.height === box.height
    if (!kept) {
      this.canvas.width = box.width * enlarged
      this.canvas.height = box.height * enlarged
      this.canvas.style.imageRendering = enlarged === view.screen.scale ? 'pixelated' : 'auto'
    }
    if (!kept || painted.items !== items) {
      const changed = kept ? difference(painted.items, painted.box, items, box) : box
      if (changed) this.repaint(view.game, changed, enlarged)
      this.painted = { items, box, enlarged }
    }
    this.move(view)
  }

  private repaint(game: Game, part: Box, enlarged: number): void {
    const { x, y, width, height } = part
    if (!width || !height) return
    const { pixels } = paint(game, this.items, part)
    if (scratch.canvas.width < width) scratch.canvas.width = width
    if (scratch.canvas.height < height) scratch.canvas.height = height
    scratch.putImageData(new ImageData(pixels, width, height), 0, 0)
    const [left, top] = [(x - this.box.x) * enlarged, (y - this.box.y) * enlarged]
    const [wide, high] = [width * enlarged, height * enlarged]
    this.context.imageSmoothingEnabled = false
    this.context.clearRect(left, top, wide, high)
    this.context.drawImage(scratch.canvas, 0, 0, width, height, left, top, wide, high)
  }

  /** Hides what lies behind land in front of its place. The edge is taken as straight. */
  private coverBy(view: View, place: Place, anchor: Point): void {
    const { spot, box } = this
    const { camera } = view.moment
    let cut = ''
    if (spot?.behindLand && !camera.globe) {
      const { x, y, height } = place
      const angle = (camera.angle * Math.PI) / 1024
      const beside = view.project(x + CELL * Math.cos(angle), y - CELL * Math.sin(angle), height)
      const unit = beside && CELL / (beside.x - anchor.x)
      if (unit) {
        const top = anchor.y + box.y
        const left = share((landBefore(view, place, box.x * unit) - top) / box.height)
        const right = share(
          (landBefore(view, place, (box.x + box.width) * unit) - top) / box.height
        )
        if (left < 1 || right < 1)
          cut = `polygon(0 0, 100% 0, 100% ${percent(right)}, 0 ${percent(left)})`
      }
    }
    if (cut !== this.cut) this.canvas.style.clipPath = this.cut = cut
  }

  /** Place and size are whole pixels of the display, or the edges would turn soft. */
  private move(view: View): void {
    const { screen, moment, project, pointer, drag } = view
    const { scale, ratio } = screen
    const { glide, at } = this.items[0]!
    const { spot } = this
    let anchor = at === 'pointer' ? pointer : at === 'drag' ? drag : undefined
    if (spot) {
      const { x, y, height, way = NO_WAY } = spot
      const back = moment.turnPart - 1
      const place = { x: x + way.x * back, y: y + way.y * back, height: height + way.height * back }
      anchor = project(place.x, place.y, place.height)
      if (anchor) this.coverBy(view, place, anchor)
    }
    anchor &&= originOf(this.items[0]!, anchor, screen)
    this.anchor = anchor
    const hidden = at !== undefined && !anchor
    if (this.shown.hidden !== hidden) this.canvas.hidden = this.shown.hidden = hidden
    let { x, y } = this.box
    if (glide && this.from) {
      // Its middle moves evenly, also while it grows
      const { from, box } = this
      const back = 1 - moment.tickPart
      x += (from.x - x + (from.width - box.width) / 2) * back
      y += (from.y - y + (from.height - box.height) / 2) * back
    }
    if (anchor) {
      x += anchor.x
      y += anchor.y
    }
    const [left, top] = [Math.round(x * scale), Math.round(y * scale)]
    // Neighbours that stand still meet at the same pixel. What moves keeps its size
    const still = !glide && !at
    const width =
      Math.round((still ? x + this.box.width : this.box.width) * scale) - (still ? left : 0)
    const height =
      Math.round((still ? y + this.box.height : this.box.height) * scale) - (still ? top : 0)
    const { shown } = this
    if (shown.ratio !== ratio || shown.left !== left || shown.top !== top)
      this.canvas.style.transform = `translate(${left / ratio}px, ${top / ratio}px)`
    if (shown.ratio !== ratio || shown.width !== width || shown.height !== height) {
      this.canvas.style.width = `${width / ratio}px`
      this.canvas.style.height = `${height / ratio}px`
    }
    shown.left = left
    shown.top = top
    shown.width = width
    shown.height = height
    shown.ratio = ratio
  }
}

/** The box around some items. */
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
  return { x: left, y: top, width: right - left, height: bottom - top }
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
  const both = [before[i]!, now[i]!]
  return now.some((top, k) => k > i && hides(top, both) && hides(before[k]!, both))
}

function hides(top: PaintedItem, items: PaintedItem[]): boolean {
  if (top.kind !== 'area' || top.opacity || top.clip) return false
  const all = around([top, ...items])
  return all.width === top.width && all.height === top.height
}

function sameItem(a: PaintedItem, b: PaintedItem, right: number, down: number): boolean {
  if (a === b) return !(right || down)
  const one = a as unknown as Record<string, unknown>
  const two = b as unknown as Record<string, unknown>
  for (const key in one) {
    // Says where the canvas stands, not what is on it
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
