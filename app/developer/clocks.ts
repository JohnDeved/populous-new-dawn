import type { Game } from '../../bridge/game.ts'
import type { Part, Picture } from '../parts.ts'
import { type Meter, PICTURES } from './meter.ts'

/** After so many pictures without an answer the browser has no clock of the card. */
const ASKED = 60

/** The parts whose work is measured, by the names that the display gives them. */
export type Watched = Record<string, Part> & { picture: Picture }

/** What it draws into, if that is not the window. */
interface Target {
  readonly texture: { readonly name: string }
  readonly width: number
  readonly height: number
}

/** What of `Hd` is looked at, see app/picture/hd/hd.ts. */
interface Lit {
  look(...given: unknown[]): void
  drawers: Record<string, object | undefined>
}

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
  /** 2D-HD, and what of it draws. They change with the size of the window and the player's choices. */
  private lit: Lit | undefined
  private drawers: (object | undefined)[] = []
  /** Which of them draws now. */
  private drawer = ''
  /** The names of the passes of this picture, to tell equal ones from each other. */
  private readonly seen: string[] = []
  private seenIn = -1
  /** When the card was done with the last pass, on its own clock. */
  private ended = 0

  constructor(game: Game, parts: Watched, meter: Meter) {
    this.game = game
    this.parts = parts
    this.meter = meter
  }

  put(): void {
    const { game, meter, parts } = this
    const { tick, readInput } = game
    const [plain, turn] = [meter.section('engine, ticks'), meter.section('engine, turns')]
    this.replace(game, 'tick', (options: { turn?: boolean } | undefined) => {
      const withTurn = Boolean(options?.turn)
      meter.tick(withTurn)
      meter.enter(withTurn ? turn : plain)
      tick.call(game, options)
      meter.leave()
    })
    // The beginning of a tick, before its time
    this.replace(game, 'readInput', (controls: (() => void) | undefined) => {
      meter.enter(plain)
      readInput.call(game, controls)
      meter.leave()
    })
    this.inside = parts.picture.inside()
    this.watch(parts.picture, 'picture, without these:')
    if (this.inside) {
      for (const [name, layer] of Object.entries(this.inside.layers)) this.watch(layer, `- ${name}`)
      this.watchLight()
      this.watchCard(this.inside)
      this.watchLine(this.inside)
    }
    for (const [name, part] of Object.entries(parts)) {
      if (part !== parts.picture) this.watch(part, name)
    }
  }

  take(): void {
    for (const back of this.undo.splice(0).toReversed()) back()
  }

  /** After the card was lost there are other layers, and 2D-HD comes, changes and goes. */
  renew(): void {
    const inside = this.parts.picture.inside()
    if (inside === this.inside && litOf(inside) === this.lit) {
      if (!this.lit) return
      const now = Object.values(this.lit.drawers)
      if (now.every((one, i) => one === this.drawers[i])) return
    }
    this.take()
    this.put()
  }

  /** The files of 2D-HD that draw something before or after the world. */
  private watchLight(): void {
    const { meter } = this
    this.lit = litOf(this.inside)
    this.drawers = Object.values(this.lit?.drawers ?? {})
    if (!this.lit) return
    const { look } = this.lit
    const looks = meter.section('- hd, before the layers')
    this.replace(this.lit, 'look', (...given: unknown[]) => {
      meter.enter(looks)
      look.apply(this.lit, given)
      meter.leave()
    })
    for (const [name, one] of Object.entries(this.lit.drawers)) {
      if (!one) continue
      const draw = Reflect.get(one, 'draw') as (...given: unknown[]) => void
      const section = meter.section(`- hd/${name}`)
      this.replace(one, 'draw', (...given: unknown[]) => {
        meter.enter(section)
        this.drawer = name
        try {
          draw.apply(one, given)
        } finally {
          this.drawer = ''
          meter.leave()
        }
      })
    }
  }

  /** Counts what goes to the card. Only WebGPU has one place for it. */
  private watchLine({ renderer }: NonNullable<ReturnType<Picture['inside']>>): void {
    const { meter } = this
    const { queue } = (renderer.backend as { device?: GPUDevice } | undefined)?.device ?? {}
    if (!queue) return
    const add = (bytes: number) => void (meter.sent[(meter.count - 1) % PICTURES]! += bytes)
    const { writeBuffer, writeTexture } = queue
    this.replace(queue, 'writeBuffer', (...given: Parameters<typeof writeBuffer>) => {
      const [, , data, from = 0, size] = given
      const unit = 'BYTES_PER_ELEMENT' in data ? Number(data.BYTES_PER_ELEMENT) : 1
      add(size === undefined ? data.byteLength - from * unit : size * unit)
      writeBuffer.apply(queue, given)
    })
    this.replace(queue, 'writeTexture', (...given: Parameters<typeof writeTexture>) => {
      const [, , { bytesPerRow = 0, rowsPerImage }] = given
      const size = given[3] as GPUExtent3DDict | number[]
      const [wide = 1, high = 1, deep = 1] = Array.isArray(size)
        ? size
        : [size.width, size.height, size.depthOrArrayLayers]
      add((bytesPerRow || wide) * (deep > 1 ? (rowsPerImage ?? high) : high) * deep)
      writeTexture.apply(queue, given)
    })
  }

  /** What the renderer is about to draw: who draws it, into what, and how large that is. */
  private nameOf(renderer: Renderer, scene: object | undefined): string {
    const { meter, seen } = this
    if (this.seenIn !== meter.count) seen.length = 0
    this.seenIn = meter.count
    const target = renderer.getRenderTarget?.() as Target | null | undefined
    const what = target?.texture.name
    const who =
      this.drawer || (!target ? 'window' : scene && 'isScene' in scene ? 'world' : 'smoothing')
    const size = target ? ` ${target.width}x${target.height}` : ''
    const name = `${who}${what ? `: ${what}` : ''}${size}`
    seen.push(name)
    const same = seen.reduce((sum, one) => sum + Number(one === name), 0)
    return same > 1 ? `${name}, ${same}` : name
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
    this.ended = 0
    let draws = false
    this.replace(renderer, 'render', (...given: Parameters<typeof render>) => {
      // What smooths edges draws while it is drawn, and is part of that
      if (draws) return render.apply(renderer, given)
      const pass = meter.pass(this.nameOf(renderer, given[0]))
      const from = meter.clock()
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
            if (answer) meter.addCard(picture, pass, this.own(answer))
            this.unanswered = answer ? 0 : this.unanswered + 1
            this.cardAnswers = answer !== null || (this.cardAnswers ?? false)
          })
        }
        meter.leave()
        meter.hand(pass, meter.clock() - from)
      }
    })
  }

  /**
   * Cards with tiles, as Apple's, begin a pass before the last one has ended, and it waits then. So a pass
   * costs the time from the end of all before it to its own end.
   */
  private own({ start, end, delta }: { start: number | null; end: number | null; delta: number }) {
    if (start === null || end === null) return delta
    const time = Math.max(end - Math.max(start, this.ended), 0)
    this.ended = Math.max(this.ended, end)
    return time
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

type Renderer = NonNullable<ReturnType<Picture['inside']>>['renderer']
const litOf = (inside: ReturnType<Picture['inside']>): Lit | undefined =>
  (inside?.stage as { hd?: Lit } | undefined)?.hd
