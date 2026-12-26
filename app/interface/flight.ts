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
  /** The things of the last tick by their numbers. */
  private readonly before = new Map<number, Item>()

  show(items: readonly Item[]): void {
    this.before.clear()
    for (const item of this.items) if (item.flies) this.before.set(Math.abs(item.flies), item)
    this.items = items
  }

  draw({ game, moment: { tickPart } }: View, card: Card): void {
    const triangle: DrawTriangle = (corners, { tile, opacity }, light) =>
      card.triangle(corners, tile, light, opacity)
    for (const now of this.items) {
      const before = this.before.get(now.flies!) ?? now
      if (now.kind === 'model') eachTriangle(game, before as ModelItem, now, tickPart, triangle)
      else if (now.kind === 'sprite') drawSprite(card, before as SpriteItem, now, tickPart)
    }
  }
}

function drawSprite(card: Card, before: SpriteItem, now: SpriteItem, part: number): void {
  const x = between(before.x, now.x, part)
  const y = between(before.y, now.y, part)
  const width = between(before.width, now.width, part)
  const height = between(before.height, now.height, part)
  const { picture, opacity, palette, turn } = now
  if (!turn) return card.picture(picture, x, y, width, height, opacity, palette)
  const angle = turning((before.turn ?? turn).angle, turn.angle, part)
  card.turned(picture, turn.part, x, y, width, height, angle, opacity)
}
