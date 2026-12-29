/**
 * The letters of the menus before a game, and their light: the shadow of each letter leans away from the
 * pointer, and a glow follows it. As app/interface/menus/menus.ts paints them, but over any picture.
 */
import type { Drawn, MenuArt } from '../../parts.ts'
import { fontOf } from '../parts/font.ts'

/** Names of the letters in CSS. */
const FONTS = {
  plain: 'Populous Menu',
  lit: 'Populous Menu Lit',
  heading: 'Populous Menu Heading',
} as const
/** Milliseconds of each picture of the glow. */
const GLOWS = 100
/** A shadow leans by this part of the way to the light, and never further, across and down, in units. */
const [LEANS, ACROSS, DOWN] = [1 / 32, 20, 15]
/** First letter of a font. */
const SPACE = 32

export interface Dress {
  shadows: HTMLCanvasElement[]
  glow: HTMLCanvasElement[]
  arrow: HTMLCanvasElement
  wall: HTMLCanvasElement
}
export interface Light {
  /** In CSS pixels. */
  x: number
  y: number
  /** Only the mouse and a finger glow, not the keys. */
  glows: boolean
}

function canvasOf({ width, height, pixels }: Drawn): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  // Some letters are empty
  Object.assign(canvas, { width: Math.max(width, 1), height: Math.max(height, 1) })
  if (width && height)
    canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
  return canvas
}

export function dressMenu({ letters, shadows, glow, arrow, wall }: MenuArt): Dress {
  for (const [state, name] of Object.entries(FONTS)) {
    if (document.fonts.check(`16px '${name}'`) && hasFont(name)) continue
    document.fonts.add(new FontFace(name, fontOf(name, letters[state as keyof typeof FONTS])))
  }
  return {
    shadows: shadows.map(canvasOf),
    glow: glow.map(canvasOf),
    arrow: canvasOf(arrow),
    wall: canvasOf(wall),
  }
}
const hasFont = (name: string) => [...document.fonts].some(({ family }) => family.includes(name))

/** The arrow of the menus as a value of `cursor`, `unit` CSS pixels large. */
export function cursorOf({ arrow }: Dress, unit: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(arrow.width * unit)
  canvas.height = Math.round(arrow.height * unit)
  const paper = canvas.getContext('2d')!
  paper.imageSmoothingEnabled = false
  paper.drawImage(arrow, 0, 0, canvas.width, canvas.height)
  return `url("${canvas.toDataURL()}") 0 0, default`
}

const lean = (at: number, size: number, light: number, most: number) =>
  at - Math.max(-most, Math.min((light - size / 2 - at) * LEANS, most))

/** Shadows under these words, and the glow. `unit`: CSS pixels of a unit of the menus. */
export function paintLight(
  canvas: HTMLCanvasElement,
  { shadows, glow }: Dress,
  words: Iterable<HTMLElement>,
  light: Light,
  unit: number,
  now: number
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
  if (!light.glows) return
  const picture = glow[Math.floor(now / GLOWS) % glow.length]!
  paper.drawImage(picture, lightX - picture.width / 2, lightY - picture.height / 2)
}
