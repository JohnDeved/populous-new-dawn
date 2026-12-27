import type { Game } from '../../game/game.ts'
import type { Part, Picture } from '../parts.ts'
import type { Meter } from './meter.ts'

/** After so many pictures without an answer the browser has no clock of the card. */
const ASKED = 60

/** The parts whose work is measured, by the names that the display gives them. */
export type Watched = Record<string, Part> & { picture: Picture }

/**
 * Puts clocks around the methods of the parts, and takes them out again. Without them the parts
 * and their callers have nothing between them.
 */
export class Clocks {
  /** Whether the browser tells the time of the card. Unknown at first. */
  cardAnswers: boolean | undefined
  private readonly game: Game
  private readonly parts: Watched
  private readonly meter: Meter
  private readonly undo: (() => void)[] = []
  private inside: ReturnType<Picture['inside']>
  private unanswered = 0

  constructor(game: Game, parts: Watched, meter: Meter) {
    this.game = game
    this.parts = parts
    this.meter = meter
  }

  put(): void {
    const { game, meter, parts } = this
    const { tick } = game
    const [plain, turn] = [meter.section('rules, ticks'), meter.section('rules, turns')]
    this.replace(game, 'tick', (options: { turn?: boolean } | undefined) => {
      const withTurn = Boolean(options?.turn)
      meter.tick(withTurn)
      meter.enter(withTurn ? turn : plain)
      tick.call(game, options)
      meter.leave()
    })
    this.inside = parts.picture.inside()
    this.watch(parts.picture, 'picture, without these:')
    if (this.inside) {
      for (const [name, layer] of Object.entries(this.inside.layers)) this.watch(layer, `- ${name}`)
      this.watchCard(this.inside)
    }
    for (const [name, part] of Object.entries(parts)) {
      if (part !== parts.picture) this.watch(part, name)
    }
  }

  take(): void {
    for (const back of this.undo.splice(0).toReversed()) back()
  }

  /** After the card was lost there are other layers. */
  renew(): void {
    if (this.parts.picture.inside() === this.inside) return
    this.take()
    this.put()
  }

  private watch(target: object, name: string): void {
    const { meter } = this
    const section = meter.section(name)
    for (const method of ['move', 'tick', 'turn', 'draw', 'over']) {
      const run = Reflect.get(target, method) as
        | ((given: unknown, more: unknown) => unknown)
        | undefined
      if (!run) continue
      this.replace(target, method, (given: unknown, more: unknown) => {
        meter.enter(section)
        const result = run.call(target, given, more)
        meter.leave()
        return result
      })
    }
  }

  private watchCard({ renderer, timer }: NonNullable<ReturnType<Picture['inside']>>): void {
    const { meter } = this
    const { render } = renderer
    const section = meter.section('to the card')
    let draws = false
    this.replace(renderer, 'render', (...given: Parameters<typeof render>) => {
      // What smooths edges draws while it is drawn, and is part of that
      if (draws) return render.apply(renderer, given)
      meter.enter(section)
      const asks = this.unanswered < ASKED
      if (asks) timer.begin()
      draws = true
      try {
        render.apply(renderer, given)
      } finally {
        draws = false
        if (asks) {
          const picture = meter.count - 1
          void timer.end().then(answer => {
            if (answer) meter.addCard(picture, answer.delta)
            this.unanswered = answer ? 0 : this.unanswered + 1
            this.cardAnswers = answer !== null || (this.cardAnswers ?? false)
          })
        }
        meter.leave()
      }
    })
  }

  private replace<Given extends unknown[]>(
    target: object,
    name: string,
    now: (...given: Given) => unknown
  ): void {
    const own = Object.getOwnPropertyDescriptor(target, name)
    Reflect.set(target, name, now)
    this.undo.push(() => {
      if (own) Object.defineProperty(target, name, own)
      else Reflect.deleteProperty(target, name)
    })
  }
}
