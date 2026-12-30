import { CREDITS, MENUS } from '../../../bridge/situation.ts'
import type { Layout } from '../../parts.ts'
import { lineHeight, widthOf } from '../fonts.ts'
import { area, sprite, text } from '../items.ts'
import { pictureOf } from '../pictures.ts'

const LOADING = 515
export const FONT = 'feft20we'
export const PICTURE = 'loadlog2'
export const [GREY, WHITE] = ['#838383', '#ffffff'] as const

/** Where the logo and the words are on a screen of this size. */
export function placesOn(width: number, height: number, words: string) {
  const { width: wide, height: high } = pictureOf(PICTURE, 0)
  const logo = { x: (width - wide) >> 1, y: (height - high) >> 1 }
  const letters = lineHeight(FONT)
  return {
    logo,
    x: (width - widthOf(FONT, words)) >> 1,
    y: logo.y - letters + 2 - (letters >> 1),
  }
}

/** While the files of the next screen come (00522c00). */
export const loading: Layout = (game, screen) => {
  const [width, height] = [Math.floor(screen.width), Math.floor(screen.height)]
  const black = area('#000000', { x: 0, y: 0, width: width + 1, height: height + 1 })
  const { interface_state, menus_to_set_up } = game.globals
  // Nothing more before the first menu, and before and after the credits
  const first = menus_to_set_up || game.lastScreen === CREDITS
  if (interface_state === CREDITS || (interface_state === MENUS && first)) return [black]
  const words = game.text(LOADING)
  const { logo, x, y } = placesOn(width, height, words)
  return [
    black,
    sprite(0, logo.x, logo.y, { file: PICTURE, shape_only: true, colour: WHITE }),
    text(FONT, words, x, y, { shape_only: true, colour: GREY }),
    text(FONT, words, x + 1, y + 1, { shape_only: true, colour: WHITE }),
  ]
}
