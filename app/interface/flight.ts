/**
 * What flies to the control panel. It turns and bends too much for the painter, so the graphics
 * card draws it, anew in every picture and between the places of the last two ticks.
 */
import type { Game } from '../../game/game.ts'
import type { Card, Moment } from '../parts.ts'
import type { View } from './element.tsx'
import { between, type Item, type ModelItem, type SpriteItem, turning } from './items.ts'
import { type DrawTriangle, eachTriangle } from './panel/model.ts'

export class Flight {
  /** It covers the window. */
  readonly canvas = document.createElement('canvas')
  private items: readonly Item[] = []
  /** The things of the last tick by their numbers. */
  private readonly before = new Map<number, Item>()
  private game!: Game
  /** The items belong to a turn that is not shown yet, see game/clock.ts. */
  private early = false

  constructor() {
    Object.assign(this.canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
    })
  }

  show(items: readonly Item[], early: boolean): void {
    this.early = early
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

  draw({ game, drawOver }: View): void {
    this.game = game
    drawOver(this.canvas, this.fly)
  }

  private readonly fly = (card: Card, { tickPart, turnPart }: Moment): void => {
    const triangle: DrawTriangle = (corners, { tile, opacity }, light) =>
      card.triangle(corners, tile, light, opacity)
    for (const now of this.items) {
      const before = this.before.get(now.flies!) ?? now
      if (now.kind === 'model') {
        const part = now.spin ? turnPart - Number(this.early) : tickPart
        eachTriangle(this.game, before as ModelItem, now, part, triangle)
      }
      if (now.kind === 'sprite') drawSprite(card, before as SpriteItem, now, tickPart)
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
