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
  /** The things of the last tick by their numbers, and of the one before. */
  private before = new Map<number, Item>()
  private older = new Map<number, Item>()
  /** The items belong to a turn that is not shown yet, see bridge/clock.ts. */
  private early = false

  show(items: readonly Item[], early: boolean): void {
    this.early = early
    ;[this.before, this.older] = [this.older, this.before]
    this.before.clear()
    for (const item of this.items) if (item.flies) this.before.set(Math.abs(item.flies), item)
    for (const item of items)
      if (item.kind === 'model' && item.spin)
        this.before.set(item.flies!, { ...item, angle: item.angle - item.spin })
    this.items = items
  }

  turn(): void {
    this.early = false
  }

  draw({ game, moment: { tickPart, turnPart } }: View, card: Card): void {
    const triangle: DrawTriangle = (corners, { tile, opacity }, light) =>
      card.triangle(corners, tile, light, opacity)
    for (let now of this.items) {
      let before = this.before.get(now.flies!) ?? now
      let part = tickPart
      if (now.kind === 'model' && now.spin) part = turnPart - Number(this.early)
      else if (part < 0) {
        // An early tick has come while it was still on the way before
        now = before
        before = this.older.get(now.flies!) ?? now
        part++
      }
      if (now.kind === 'model') eachTriangle(game, before as ModelItem, now, part, triangle)
      else if (now.kind === 'sprite') drawSprite(card, before as SpriteItem, now, part)
    }
  }
}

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
