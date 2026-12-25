import type { Game } from '../../../game/game.ts'
import type { Screen } from '../../parts.ts'
import { around } from '../element.tsx'
import type { Box, Item } from '../items.ts'
import { paint } from '../paint.ts'

/**
 * CSS pixels. Browsers show their arrow instead of a picture that is larger than the first and
 * reaches over the edge of the page, and instead of any beyond the second.
 */
const [ANYWHERE, LARGEST] = [32, 128]

/** The browser moves the pointer itself, so it never lags behind the hand. */
export class SystemPointer {
  /** Pictures as values of `cursor`, by what is on them. */
  private readonly made = new Map<string, string>()
  private items: readonly Item[] = []
  /** Around the items, counted from the pointer. */
  private box: Box = { x: 0, y: 0, width: 0, height: 0 }
  /** What is on the picture, and for which screen `cursor` was made. */
  private key = ''
  private readonly from = { key: '', scale: 0, ratio: 0 }
  private cursor = ''
  private shown = ''

  /** Take over a new list, once per tick. */
  show(items: readonly Item[]): void {
    this.items = items
    if (items.length) this.box = around(items)
    this.key = JSON.stringify(items)
  }

  /** The colours can be others now. */
  forget(): void {
    this.made.clear()
    this.from.key = ''
  }

  /** Once per picture. False: the browser cannot show it here, so it must be drawn. */
  draw(
    game: Game,
    { scale, ratio, width, height }: Screen,
    at?: { x: number; y: number }
  ): boolean {
    const { box } = this
    const unit = scale / ratio
    let cursor = 'none'
    let whole = true
    if (this.items.length) {
      const size = Math.max(box.width, box.height) * unit
      const over = at && (at.x + box.x + box.width > width || at.y + box.y + box.height > height)
      whole = size <= ANYWHERE || (size <= LARGEST && !over)
      const { from } = this
      if (from.key !== this.key || from.scale !== scale || from.ratio !== ratio) {
        Object.assign(from, { key: this.key, scale, ratio })
        this.cursor = this.picture(game, scale, ratio)
      }
      if (whole) ({ cursor } = this)
    }
    if (cursor !== this.shown) document.body.style.cursor = this.shown = cursor
    return whole
  }

  private picture(game: Game, scale: number, ratio: number): string {
    const key = `${scale} ${ratio} ${this.key}`
    let made = this.made.get(key)
    if (made) return made
    const { box } = this
    const { width, height } = box
    const small = new OffscreenCanvas(width, height)
    const { pixels } = paint(game, this.items, box)
    small.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
    // As in element.tsx: hard to the next whole size, then soft to the real one
    const enlarged = Math.ceil(scale - 1e-6)
    const large = new OffscreenCanvas(width * enlarged, height * enlarged)
    const context = large.getContext('2d')!
    context.imageSmoothingEnabled = false
    context.drawImage(small, 0, 0, large.width, large.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const last = canvas.getContext('2d')!
    last.imageSmoothingQuality = 'high'
    last.drawImage(large, 0, 0, canvas.width, canvas.height)
    const [x, y] = [box.x, box.y].map(way => Math.round((-way * scale) / ratio))
    made = `image-set(url("${canvas.toDataURL()}") ${ratio}x) ${x} ${y}, auto`
    this.made.set(key, made)
    return made
  }
}
