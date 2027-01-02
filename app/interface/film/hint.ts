/** The words over a film that begins dark, in the letters of the game. */
import type { Game } from '../../../bridge/game.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { lineHeight, PLAIN, widthOf } from '../fonts.ts'
import { text } from '../items.ts'
import { paint } from '../paint.ts'

/** Letters reach below their line. */
const BELOW = 6

/** As large as in the interface, but on a small screen each of its pixels has at least one of CSS. */
export function skipHint(game: Game): HTMLCanvasElement {
  const words = matchMedia('(pointer: coarse)').matches ? 'Tap to skip' : 'Press any key to skip'
  const [width, height] = [widthOf(PLAIN, words), lineHeight(PLAIN) + BELOW]
  const { pixels } = paint(game, [text(PLAIN, words, 0, 0)], { x: 0, y: 0, width, height }, true)
  const small = new OffscreenCanvas(width, height)
  small.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)

  // Hard to the next whole size. The browser makes it a little smaller
  const unit = Math.max(Math.min(innerWidth / WIDTH, innerHeight / HEIGHT), 1)
  const times = Math.ceil(unit * devicePixelRatio)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: width * times, height: height * times })
  const paper = canvas.getContext('2d')!
  paper.imageSmoothingEnabled = false
  paper.drawImage(small, 0, 0, canvas.width, canvas.height)
  canvas.style.width = `${width * unit}px`
  return canvas
}
