import { CREDITS, MENUS } from '../../../game/situation.ts'
import type { Files, Layout } from '../../parts.ts'
import { letter, lineHeight, widthOf } from '../fonts.ts'
import { area, sprite, text } from '../items.ts'
import { HOLE, type Picture, pictureOf, readPicturesFrom } from '../pictures.ts'

const LOADING = 515
const FONT = 'feft20we'
const PICTURE = 'loadlog2'
const [GREY, WHITE] = ['#838383', '#ffffff']
/** Size of the original's screen. */
const [WIDTH, HEIGHT] = [640, 480]

/** Where the logo and the words are on a screen of this size. */
function placesOn(width: number, height: number, words: string) {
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

/**
 * The same picture before the program is there. Only the pack `first` is needed: the original has its
 * files on the disk and shows nothing so early, but over a slow line it takes long.
 */
export function firstPicture(files: Files): HTMLCanvasElement {
  readPicturesFrom(files.read)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: WIDTH, height: HEIGHT })
  const paper = canvas.getContext('2d')!
  const image = paper.createImageData(WIDTH, HEIGHT)
  const all = new Uint32Array(image.data.buffer)
  const put = ({ width, pixels }: Picture, x: number, y: number, colour: number) =>
    pixels.forEach((value, i) => {
      if (value !== HOLE) all[(y + Math.floor(i / width)) * WIDTH + x + (i % width)] = colour
    })
  const words = 'Loading...'
  const { logo, x, y } = placesOn(WIDTH, HEIGHT, words)
  put(pictureOf(PICTURE, 0), logo.x, logo.y, 0xffffffff)
  for (const [shift, colour] of [0xff838383, 0xffffffff].entries()) {
    let at = x + shift
    for (let i = 0; i < words.length; i++) {
      put(letter(FONT, words, i), at, y + shift, colour)
      at += letter(FONT, words, i).width
    }
  }
  paper.putImageData(image, 0, 0)
  return canvas
}
