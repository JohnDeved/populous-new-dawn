import type { Game } from '../../game/game.ts'
import type { Records } from '../../game/names.ts'
import type { Moment } from '../parts.ts'
import type { Flat } from './flat.ts'

/** The original has 1,000 in a picture of 640 x 480. Larger ones get more. */
const [STARS, PIXELS, MOST] = [1000, 640 * 480, 5000]
const SEED = 123456789
const LAYERS = 16
/** How far the layers move with the map, in 1/65536: the nearer the faster. */
const [SLOWEST, FASTER] = [0x2000, 0x600]
/** `offsets` of the layers in the record of the globe, sideways and then down. */
const OFFSETS = 0x5c
/** Of the world. */
const QUARTER = 0x4000

/** The stars behind the globe (0042edb0). They lie in 16 layers around the middle. */
export class Stars {
  readonly flat: Flat
  private readonly game: Game
  private readonly globe: Records['tex_struct_1']
  private readonly x = new Uint16Array(MOST)
  private readonly y = new Uint16Array(MOST)
  /** Number in the table of 8 colours. */
  private readonly kind = new Uint8Array(MOST)
  private colours: number[] = []
  private readonly whole: (value: number) => number

  constructor(game: Game, flat: Flat, exact: boolean) {
    this.whole = exact ? Math.floor : value => value
    this.game = game
    this.flat = flat
    this.globe = game.view('tex_struct_1', game.rules.address('globe_tex_struct'))
    let random = SEED
    const next = () => {
      random = (Math.imul(random, 0x24a1) + 0x24df) | 0
      random = (random >>> 13) | (random << 19)
      return (random >>> 7) & 0xffff
    }
    for (let i = 0; i < MOST; i++) {
      this.x[i] = next()
      this.y[i] = next()
      this.kind[i] = next() & 7
    }
  }

  mission(): void {
    const { rules } = this.game
    const table = rules.address('globe_map_stars_colors')
    this.colours = Array.from(
      { length: 8 },
      (_, i) => rules.data.getUint32(table + 4 * i, true) & 0xffffff
    )
    this.flat.mission()
  }

  draw({ camera, screen }: Moment): void {
    const { flat, globe, game, whole } = this
    const { data } = game.rules
    const offsets = globe.address + OFFSETS
    const { width, height } = screen
    const [middleX, middleY] = [(screen.panel + width) / 2, height / 2]
    const size = Math.max(width, height)
    // The memory holds the place of the last tick, and the camera may still be on its way there
    const behindX = way(camera.x - globe.x)
    const behindY = way(camera.y - globe.y)
    const count = Math.min(Math.floor((STARS * width * height) / PIXELS), MOST)
    flat.clear()
    for (let i = 0; i < count; i++) {
      const layer = (i + 1) % LAYERS
      const speed = (SLOWEST + FASTER * layer) / 65536
      let x = way(this.x[i]! + data.getInt32(offsets + 4 * layer, true) + behindX * speed)
      let y = way(
        this.y[i]! + data.getInt32(offsets + 4 * (LAYERS + layer), true) - behindY * speed
      )
      // Nothing lies in the middle, behind the globe
      if (Math.abs(x) < QUARTER && Math.abs(y) < QUARTER) {
        const right = x > 0
        x += right ? QUARTER : -QUARTER
        y += y > 0 && x !== -QUARTER ? QUARTER : -QUARTER
      }
      x *= 2
      y *= 2
      // The farther out, the faster
      const far = whole((x * x) / 65536) + whole((y * y) / 65536)
      const scale = whole(((whole(far / 2) + QUARTER) * size) / 65536)
      const left = middleX + whole((x * scale) / 65536)
      const top = middleY + whole((y * scale) / 65536)
      if (left < 0 || top < 0 || left >= width || top >= height) continue
      flat.rectangle(left, top, left + 1, top + 1, this.colours[this.kind[i]!]!)
    }
    flat.show(width, height)
  }
}

/** The short way around the world. */
const way = (distance: number) => distance - 65536 * Math.floor(distance / 65536 + 0.5)
