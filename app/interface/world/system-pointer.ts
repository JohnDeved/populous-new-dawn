import type { Game } from '../../../bridge/game.ts'
import { frameNow } from '../../frame.ts'
import type { Screen } from '../../parts.ts'
import { around } from '../element.ts'
import type { Box, Item, PaintedItem } from '../items.ts'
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
  private items: readonly PaintedItem[] = []
  /** Around the items, counted from the pointer. */
  private box: Box = { x: 0, y: 0, width: 0, height: 0 }
  /** What is on the picture. */
  private key = ''
  /** For which screen the pictures were made. */
  private scale = 0
  private ratio = 0
  private shown = ''

  /** Take over a new list, once per tick. */
  show(items: readonly Item[]): void {
    // No model hangs at the pointer
    this.items = items.filter(item => item.kind !== 'model')
    if (this.items.length) this.box = around(this.items)
    this.key = JSON.stringify(items)
  }

  /** The colours can be others now. */
  forget(): void {
    this.made.clear()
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
      // The page goes on behind a black bar. At its very end the browser shows its arrow, where a drawn pointer
      // would jump back to the picture
      const { left, top } = frameNow()
      const right = width + left / unit - box.x - box.width
      const bottom = height + top / unit - box.y - box.height
      const over = at && (at.x > right || at.y > bottom)
      whole = size <= ANYWHERE || (size <= LARGEST && !over)
      if (this.scale !== scale || this.ratio !== ratio) this.forget()
      this.scale = scale
      this.ratio = ratio
      if (whole) cursor = this.made.get(this.key) ?? this.picture(game, scale, ratio)
    }
    if (cursor !== this.shown) document.body.style.cursor = this.shown = cursor
    return whole
  }

  private picture(game: Game, scale: number, ratio: number): string {
    const { box } = this
    const { width, height } = box
    const small = new OffscreenCanvas(width, height)
    const { pixels } = paint(game, this.items, box)
    small.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
    // As in element.ts: hard to the next whole size, then soft to the real one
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
    const made = `image-set(url("${canvas.toDataURL()}") ${ratio}x) ${x} ${y}, auto`
    this.made.set(this.key, made)
    return made
  }
}
