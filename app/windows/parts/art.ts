/**
 * Dresses new windows in the look of the original: its letters become fonts, its pictures variables of
 * CSS, and `--u` is a unit of the interface, a pixel of the original at 640 x 480.
 */
import type { Art, Drawn } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { fontOf } from './font.ts'

/** Name of each font in CSS. */
const FONTS = { small: 'Populous Small', plain: 'Populous', large: 'Populous Large' } as const
/** CSS pixels. A unit that would be smaller than the first is this large, as on the pages of the menus. */
const [LOW, READABLE] = [0.7, 1]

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
  /** The colours or pictures may be others: when a window opens, or a mission begins. */
  renew(): void
}

export function dress(place: HTMLElement, art: Art): Dress {
  let edition = ''
  let times = 0
  let fonts: FontFace[] = []

  function letters() {
    for (const font of fonts) document.fonts.delete(font)
    fonts = Object.entries(FONTS).map(([font, name]) => {
      const face = new FontFace(name, fontOf(name, art.letters(font as keyof typeof FONTS)))
      document.fonts.add(face)
      return face
    })
  }
  /** `pictures`: they are new. */
  function fit(pictures?: ReturnType<Art['pictures']>) {
    const unit = unitNow()
    place.style.setProperty('--u', `${unit}px`)
    const wanted = Math.max(1, Math.ceil(unit * devicePixelRatio - 1e-6))
    if (wanted === times && !pictures) return
    times = wanted
    for (const [name, drawn] of Object.entries(pictures ?? art.pictures()))
      place.style.setProperty(`--${name}`, enlarged(drawn, times))
  }
  addEventListener('resize', () => edition && fit())

  return {
    renew() {
      if (art.edition === edition) return
      const pictures = art.pictures()
      // The files of the game are not here yet
      if (!pictures.knob.width) return
      ;({ edition } = art)
      letters()
      fit(pictures)
    },
  }
}
