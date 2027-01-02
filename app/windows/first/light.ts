/**
 * The letters of the menus before a game, and the shadow of each, which leans away from the pointer. As
 * app/interface/menus/menus.ts paints them, but over any picture and without the glow at the pointer.
 */
import type { Drawn, MenuArt } from '../../parts.ts'
import { isUsed } from '../parts/art.ts'
import { fontOf } from '../parts/font.ts'
import { drawLetters } from '../parts/letters.ts'

/** Names of the letters in CSS. */
const FONTS = {
  plain: 'Populous Menu',
  lit: 'Populous Menu Lit',
} as const
/** A shadow leans by this part of the way to the light, and never further, across and down, in units. */
const [LEANS, ACROSS, DOWN] = [1 / 32, 20, 15]
/** First letter of a font. */
const SPACE = 32

export interface Dress {
  shadows: HTMLCanvasElement[]
  wall: HTMLCanvasElement
}
/** Where the light is, in CSS pixels. */
export interface Light {
  x: number
  y: number
}

function canvasOf({ width, height, pixels }: Drawn): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  // Some letters are empty
  Object.assign(canvas, { width: Math.max(width, 1), height: Math.max(height, 1) })
  if (width && height)
    canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
  return canvas
}

export function dressMenu({ letters, shadows, wall }: MenuArt): Dress {
  for (const [state, name] of Object.entries(FONTS)) {
    if (document.fonts.check(`16px '${name}'`) && hasFont(name)) continue
    const own = letters[state as keyof typeof FONTS]
    const face = new FontFace(name, fontOf(name, own))
    document.fonts.add(face)
    // Refused or not used: then they are drawn, as in art.ts
    face.loaded
      .catch(error => console.error('The letters:', error))
      .then(() => (isUsed(name) ? undefined : drawLetters({ [name]: own })))
  }
  return {
    shadows: shadows.map(canvasOf),
    wall: canvasOf(wall),
  }
}
const hasFont = (name: string) => [...document.fonts].some(({ family }) => family.includes(name))

const lean = (at: number, size: number, light: number, most: number) =>
  at - Math.max(-most, Math.min((light - size / 2 - at) * LEANS, most))

/** Shadows under these words. `unit`: CSS pixels of a unit of the menus. */
export function paintShadows(
  canvas: HTMLCanvasElement,
  { shadows }: Dress,
  words: Iterable<HTMLElement>,
  light: Light,
  unit: number
): void {
  const ratio = devicePixelRatio
  const [width, height] = [canvas.clientWidth, canvas.clientHeight].map(size =>
    Math.round(size * ratio)
  ) as [number, number]
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
  const paper = canvas.getContext('2d')!
  const scale = unit * ratio
  paper.setTransform(scale, 0, 0, scale, 0, 0)
  paper.clearRect(0, 0, width / scale, height / scale)
  const [lightX, lightY] = [light.x / unit, light.y / unit]
  for (const word of words) {
    const { left, top } = word.getBoundingClientRect()
    let x = left / unit
    for (const letter of word.textContent) {
      const shadow = shadows[letter.charCodeAt(0) - SPACE]
      if (!shadow) continue
      const y = lean(top / unit, shadow.height, lightY, DOWN)
      paper.drawImage(shadow, lean(x, shadow.width, lightX, ACROSS), y)
      x += shadow.width
    }
  }
}
