import { CREDITS, MENUS } from '../../../game/game.ts'
import type { Layout } from '../../parts.ts'
import { lineHeight, widthOf } from '../fonts.ts'
import { area, sprite, text } from '../items.ts'

const LOADING = 515
const FONT = 'feft20we'
const PICTURE = 'loadlog2'
/** So long ago, in milliseconds, the credits can have moved last if the menus come after them. */
const JUST = 100
const [GREY, WHITE] = ['#838383', '#ffffff']

/** While the files of the next screen come (00522c00). */
export const loading: Layout = (game, screen) => {
  const [width, height] = [Math.floor(screen.width), Math.floor(screen.height)]
  const black = area('#000000', { x: 0, y: 0, width: width + 1, height: height + 1 })
  const { interface_state, menus_to_set_up, credits_time } = game.globals
  // Nothing more before the first menu, and before and after the credits
  const credits = game.milliseconds - credits_time < JUST
  if (interface_state === CREDITS || (interface_state === MENUS && (menus_to_set_up || credits)))
    return [black]
  const logo = sprite(0, 0, 0, { file: PICTURE, shape_only: true, colour: WHITE })
  logo.x = (width - logo.width) >> 1
  logo.y = (height - logo.height) >> 1
  const words = game.text(LOADING)
  const x = (width - widthOf(FONT, words)) >> 1
  const letters = lineHeight(FONT)
  const y = logo.y - letters + 2 - (letters >> 1)
  return [
    black,
    logo,
    text(FONT, words, x, y, { shape_only: true, colour: GREY }),
    text(FONT, words, x + 1, y + 1, { shape_only: true, colour: WHITE }),
  ]
}
