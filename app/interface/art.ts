/** Pictures and letters of the original for windows that are made with React, see app/windows/parts. */
import type { Game } from '../../game/game.ts'
import type { Art, ArtName, Drawn, Letters } from '../parts.ts'
import { screenOf } from '../screen.ts'
import { frame, glass, HFX, type Item, sprite } from './items.ts'
import { BUTTON, frameRow, TAB } from './looks.ts'
import { paint } from './paint.ts'
import { frontFont, prepareWalls, shadowOf, wallOf } from './menus/menus.ts'
import { contentOf, edition, HOLE, pictureOf } from './pictures.ts'

/** Sides of a frame: its corners and a middle that is stretched. Glass has a grain, which repeats. */
const [TILE, GLASS] = [24, 4]
/** Pictures of HFX: the ends of the handle of a scroll bar, the same under the pointer, and a row between. */
const [TOP, BOTTOM, TOP_LIT, BOTTOM_LIT, BETWEEN] = [451, 452, 453, 454, 455]
/** The slider of the menu during a game: its bar and its knob. */
const SLIDER = 'igmslidr'
/** Makes the green bar as brown as the one before a game, which has other colours. */
const BROWN = '#ff9850'
/** Letters of a file, from the space on, and the files. */
const LETTERS = 224
const FONTS = { small: 'f00t4-0', plain: 'f00t3-0', large: 'f00t9-0' }
/** Bytes of a palette. */
const PALETTE = 1024

/** Size 2 of the letters of the menus. */
const LARGE = 2
/** The masks of shadows: bytes are rows of a table that makes a colour darker, up to 32. The darkest takes this part. */
const [SAME, DARKEST] = [32, 0.6]
const shade = (row: number) => (DARKEST * Math.max(SAME - row, 0)) / SAME

/** A picture of the menus. Their colours are in a file of their own. */
const front = (file: string, picture: number, isShadow = false): Drawn => {
  const palette = contentOf('fepal0')!
  const { width, height, pixels: values } = pictureOf(file, picture)
  const pixels = new Uint8ClampedArray(4 * width * height)
  values.forEach((value, i) => {
    if (value === HOLE) return
    if (!isShadow) pixels.set(palette.subarray(4 * value, 4 * value + 3), 4 * i)
    pixels[4 * i + 3] = isShadow ? 255 * shade(value) : 255
  })
  return { width, height, pixels }
}
const alphabet = (file: string, areShadows = false) =>
  Array.from({ length: LETTERS }, (_, i) => front(file, i, areShadows))

export function artOf(game: Game): Art {
  const draw = (width: number, height: number, items: Item[]): Drawn => {
    const box = { x: 0, y: 0, width, height }
    return { width, height, pixels: paint(game, items, box, true).pixels }
  }
  const framed = (row: number) =>
    draw(TILE, TILE, [frame(frameRow(game, row), { x: 0, y: 0, width: TILE, height: TILE })])
  const single = (picture: number, file: string, colour = '#ffffff', opacity = 1) => {
    const { width, height } = pictureOf(file, picture)
    return draw(width, height, [sprite(picture, 0, 0, { file, colour, opacity })])
  }
  /** Two rows between the ends are enough to stretch. */
  const handle = (above: number, below: number) => {
    const { width, height } = pictureOf(HFX, above)
    return draw(width, height + 2 + pictureOf(HFX, below).height, [
      sprite(above, 0, 0),
      sprite(BETWEEN, 0, height),
      sprite(BETWEEN, 0, height + 1),
      sprite(below, 0, height + 2),
    ])
  }
  return {
    get edition() {
      const { rules, globals } = game
      const palette = rules.bytes.subarray(globals.pal0_mem, globals.pal0_mem + PALETTE)
      return `${edition} ${palette.reduce((sum, byte) => (sum * 31 + byte) | 0, 0)}`
    },
    pictures(): Record<ArtName, Drawn> {
      const side = 16 * GLASS
      return {
        glass: draw(side, side, glass(0, 0, GLASS, GLASS)),
        button: framed(BUTTON),
        'button-held': framed(BUTTON + 1),
        'button-lit': framed(BUTTON + 2),
        tab: framed(TAB),
        'tab-open': framed(TAB + 1),
        'tab-lit': framed(TAB + 2),
        bar: single(0, SLIDER, BROWN, 170 / 255),
        knob: single(1, SLIDER),
        'knob-lit': single(2, SLIDER),
        handle: handle(TOP, BOTTOM),
        'handle-lit': handle(TOP_LIT, BOTTOM_LIT),
      }
    },
    async menu(width, height) {
      await prepareWalls()
      const letters = (state: 'plain' | 'lit'): Letters => {
        const file = frontFont(LARGE, state)
        return { height: pictureOf(file, 'A'.charCodeAt(0) - 32).height, letters: alphabet(file) }
      }
      const screen = screenOf({ width, height, ratio: 1 })
      const box = { x: 0, y: 0, width: Math.ceil(screen.width), height: Math.ceil(screen.height) }
      const { pixels } = paint(game, wallOf(screen), box)
      return {
        letters: { plain: letters('plain'), lit: letters('lit') },
        shadows: alphabet(shadowOf(frontFont(LARGE, 'plain')), true),
        arrow: front('fepointe', 0),
        wall: { width: box.width, height: box.height, pixels },
      }
    },
    letters(font) {
      const file = FONTS[font]
      return {
        height: pictureOf(file, 'A'.charCodeAt(0) - 32).height,
        letters: Array.from({ length: LETTERS }, (_, i) => single(i, file)),
      }
    },
  }
}
