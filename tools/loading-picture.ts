/**
 * The loading picture of the original for index.html, which carries it: so it shows before anything else
 * has come, whatever comes first. The original has its files on the disk and shows nothing so early.
 */
import { type Picture, HOLE, pictureOf, readPicturesFrom } from '../app/interface/pictures.ts'
import { FONT, GREY, PICTURE, placesOn, WHITE } from '../app/interface/result/loading.ts'
import { letter } from '../app/interface/fonts.ts'
import { HEIGHT, WIDTH } from '../app/screen.ts'
import { packedFiles } from '../tests/packs.ts'
import { writePng } from '../tests/png.ts'

const WORDS = 'Loading...'

/** As a PNG of the size of the original's screen. Needs the packs. */
export async function loadingPicture(): Promise<Buffer> {
  const files = packedFiles()
  await files.load('core')
  readPicturesFrom(files.read)
  const data = Buffer.alloc(3 * WIDTH * HEIGHT)
  const put = ({ width, pixels }: Picture, x: number, y: number, colour: string) =>
    pixels.forEach((value, i) => {
      if (value === HOLE) return
      const at = (y + Math.floor(i / width)) * WIDTH + x + (i % width)
      data.write(colour.slice(1), 3 * at, 'hex')
    })
  const { logo, x, y } = placesOn(WIDTH, HEIGHT, WORDS)
  put(pictureOf(PICTURE, 0), logo.x, logo.y, WHITE)
  for (const [shift, colour] of [GREY, WHITE].entries()) {
    let at = x + shift
    for (let i = 0; i < WORDS.length; i++) {
      const one = letter(FONT, WORDS, i)
      put(one, at, y + shift, colour)
      at += one.width
    }
  }
  return writePng({ width: WIDTH, height: HEIGHT, data })
}
