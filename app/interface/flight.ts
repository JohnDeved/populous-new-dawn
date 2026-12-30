/**
 * What flies to the control panel. It turns and bends too much for the painter, so the graphics
 * card draws it, anew in every picture and between the places of the last two ticks.
 */
import type { Card } from '../parts.ts'
import type { View } from './element.ts'
import { between, type Item, type ModelItem, type SpriteItem, turning } from './items.ts'
import { type DrawTriangle, eachTriangle } from './panel/model.ts'

export class Flight {
  private items: readonly Item[] = []
  /** What an early tick leaves on the screen until its time: all that was there, see bridge/clock.ts. */
  private held: readonly Item[] = []
  /** The things of the tick before by their numbers, and of the one before that. */
  private before = new Map<number, Item>()
  private older = new Map<number, Item>()
  /** The items belong to a turn that is not shown yet, see bridge/clock.ts. */
  private early = false

  show(items: readonly Item[], early: boolean): void {
    this.early = early
    ;[this.before, this.older] = [this.older, this.before]
    this.before.clear()
    for (const item of this.items) if (item.flies) this.before.set(Math.abs(item.flies), item)
    // What goes with the turns belongs to a page, and that changes at once
    this.held = [...this.items.filter(item => !hasSpin(item)), ...items.filter(hasSpin)]
    this.items = items
  }

  /** Something was there in the last tick. It may have to stay until the time of the next one. */
  get flies(): boolean {
    return this.items.length > 0
  }

  turn(): void {
    this.early = false
  }

  draw({ game, moment: { tickPart, turnPart } }: View, card: Card): void {
    const triangle: DrawTriangle = (corners, { tile, opacity }, light) =>
      card.triangle(corners, tile, light, opacity)
    // An early tick has come while all was still on the way to the one before
    const waits = tickPart < 0
    const part = waits ? tickPart + 1 : tickPart
    const places = waits ? this.older : this.before
    for (const now of waits ? this.held : this.items) {
      const before = places.get(now.flies!) ?? now
      if (hasSpin(now)) {
        const last = { ...now, angle: now.angle - now.spin }
        eachTriangle(game, last, now, turnPart - Number(this.early), triangle)
      } else if (now.kind === 'model') eachTriangle(game, before as ModelItem, now, part, triangle)
      else if (now.kind === 'sprite') drawSprite(card, before as SpriteItem, now, part)
    }
  }
}

const hasSpin = (item: Item): item is ModelItem & { spin: number } =>
  item.kind === 'model' && item.spin !== undefined

function drawSprite(card: Card, before: SpriteItem, now: SpriteItem, part: number): void {
  const x = between(before.x, now.x, part)
  const y = between(before.y, now.y, part)
  const width = between(before.width, now.width, part)
  const height = between(before.height, now.height, part)
  const { picture, opacity, palette, turn } = now
  if (turn === undefined) return card.picture(picture, x, y, width, height, opacity, palette)
  const angle = turning(before.turn ?? turn, turn, part)
  card.turned(picture, x, y, width, height, angle, opacity)
}
