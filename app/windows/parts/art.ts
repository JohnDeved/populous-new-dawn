/**
 * Dresses new windows in the look of the original: its letters become fonts, its pictures variables of
 * CSS, and `--u` is a unit of the interface, a pixel of the original at 640 x 480.
 */
import type { Art, Drawn } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { fontOf, palettesOf } from './font.ts'
import { drawLetters } from './letters.ts'

/** Name of each font in CSS. */
const FONTS = { small: 'Populous Small', plain: 'Populous', large: 'Populous Large' } as const
/** CSS pixels. A unit that would be smaller than the first is this large, as on the pages of the menus. */
const [LOW, READABLE] = [0.7, 1]

/** How dark the glass is over the menus, over the world, in a small window and over other text. */
const BACKING = { window: 0.5, left: 0.66, cheats: 0.55, options: 1 }
const BROWN = [32, 16, 4]

/** Put the brown behind the glass itself. Its corners and the gaps around it must stay clear. */
function backed(glass: Drawn, strength: number): Drawn {
  const pixels = glass.pixels.slice()
  for (let i = 0; i < pixels.length; i += 4) {
    const front = pixels[i + 3]! / 255
    if (!front) continue
    const back = strength * (1 - front)
    for (let c = 0; c < 3; c++)
      pixels[i + c] = (front * pixels[i + c]! + back * BROWN[c]!) / (front + back)
    pixels[i + 3] = 255 * (front + back)
  }
  return { ...glass, pixels }
}

/** The program brings the style of these windows. A file of its own would hold back the first picture. */
export const wear = (style: string): void =>
  document.head.append(Object.assign(document.createElement('style'), { textContent: style }))

const unitNow = () => {
  const unit = Math.min(innerWidth / WIDTH, innerHeight / HEIGHT)
  return unit < LOW ? READABLE : unit
}

/** Hard to the next whole size, as the interface does it. The browser makes it a little smaller. */
function enlarged({ width, height, pixels }: Drawn, times: number): string {
  const small = new OffscreenCanvas(width, height)
  small.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
  const large = document.createElement('canvas')
  large.width = width * times
  large.height = height * times
  const context = large.getContext('2d')!
  context.imageSmoothingEnabled = false
  context.drawImage(small, 0, 0, large.width, large.height)
  return `url("${large.toDataURL()}")`
}

export interface Dress {
  /**
   * The colours or pictures may be others: when a window opens, or a mission begins. False: the files of the game
   * are not here yet.
   */
  renew(): boolean
}

/**
 * A font that is used makes words as wide, whatever stands behind it. One can be loaded and still not be used. An
 * add-on may change what is measured a little, and without the font it is half as much again.
 */
export function isUsed(font: string): boolean {
  const context = document.createElement('canvas').getContext('2d')!
  const [one, other] = ['monospace', 'serif'].map(next => {
    context.font = `32px '${font}', ${next}`
    return context.measureText('Will it fit').width
  })
  // An add-on can put another font in its place everywhere
  const word = document.body.appendChild(document.createElement('span'))
  word.style.fontFamily = `'${font}'`
  const isLeft = getComputedStyle(word).fontFamily.includes(font)
  word.remove()
  return isLeft && Math.abs(one! - other!) < 5
}

let made: Dress | undefined
/** One for the whole page. */
export const dress = (art: Art): Dress => (made ??= make(document.documentElement, art))

function make(place: HTMLElement, art: Art): Dress {
  let edition = ''
  let times = 0
  let fonts: FontFace[] = []
  wear(palettesOf(Object.values(FONTS)))

  function letters() {
    for (const font of fonts) document.fonts.delete(font)
    const all = Object.fromEntries(
      Object.entries(FONTS).map(([font, name]) => [name, art.letters(font as keyof typeof FONTS)])
    )
    fonts = Object.entries(all).map(([name, own]) => {
      const face = new FontFace(name, fontOf(name, own))
      document.fonts.add(face)
      return face
    })
    // A setting of the browser or an add-on can refuse them. Then they are drawn
    Promise.all(fonts.map(font => font.loaded))
      .catch(error => console.error('The letters:', error))
      .then(() => (isUsed(FONTS.plain) ? undefined : drawLetters(all)))
  }
  /** `pictures`: they are new. */
  function fit(pictures?: ReturnType<Art['pictures']>) {
    const unit = unitNow()
    place.style.setProperty('--u', `${unit}px`)
    const wanted = Math.max(1, Math.ceil(unit * devicePixelRatio - 1e-6))
    if (wanted === times && !pictures) return
    times = wanted
    const all = pictures ?? art.pictures()
    for (const [name, drawn] of Object.entries(all))
      place.style.setProperty(`--${name}`, enlarged(drawn, times))
    for (const [name, strength] of Object.entries(BACKING))
      place.style.setProperty(`--glass-${name}`, enlarged(backed(all.glass, strength), times))
  }
  addEventListener('resize', () => edition && fit())

  return {
    renew() {
      if (art.edition === edition) return true
      const pictures = art.pictures()
      if (!pictures.knob.width) return false
      ;({ edition } = art)
      letters()
      fit(pictures)
      return true
    },
  }
}
