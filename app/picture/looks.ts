import type { Looks, Smooth } from '../parts.ts'
import { hasTurns } from './turns.ts'

/** The original's look, with smoothed edges. */
export const STANDARD: Looks = {
  land: 'high',
  models: 'high',
  landPixels: false,
  waterPixels: false,
  modelPixels: false,
  // They were always drawn so, only sharper than the original's when they are large
  spritePixels: true,
  skyPixels: false,
  byDistance: false,
  directions: 'auto',
  smooth: 'automatic',
  sharpness: 'auto',
  seen: 1,
  tube: { kind: 'off', lines: 0.7, mask: 0.5, glow: 0.5, curve: 0 },
  hd: 'off',
  hdBlur: 1,
  hdGlow: 1,
  hdWeather: 'changing',
}

export const percent = (value: number) => `${Math.round(value * 100)} %`

/** The world of 2D-HD gets as many pixels by itself, and so many while the card has too much to do. */
const [USUAL, FEWER] = [2560 * 1440, 1920 * 1080]
/** What 'auto' comes to in a window of so many pixels. The other looks are cheap and keep all. */
export function sharpnessFor(
  { hd }: Pick<Looks, 'hd'>,
  width: number,
  height: number,
  isEased = false
): number {
  if (hd === 'off') return 1
  return Math.min(Math.sqrt((isEased ? FEWER : USUAL) / (width * height)), 1)
}

export const EDGE_NAMES: Record<Exclude<Smooth, 'automatic'>, string> = {
  off: 'Off',
  msaa2: 'MSAA 2x',
  msaa4: 'MSAA 4x',
  msaa8: 'MSAA 8x',
  fxaa: 'FXAA',
  smaa: 'SMAA',
  ssaa: 'SSAA 2x (strong graphics card)',
}

/**
 * What is chosen now, in few words: for the performance display. The resolution is the choice, a card
 * may allow less. `sharpness`: what 'auto' comes to.
 */
export function describe(
  looks: Looks,
  smooth: Exclude<Smooth, 'automatic'>,
  sharpness: number
): string {
  const { land, models, seen, tube } = looks
  const pixels = [
    ['land', looks.landPixels],
    ['water', looks.waterPixels],
    ['models', looks.modelPixels],
    ['people', looks.spritePixels],
    ['sky', looks.skyPixels],
  ].flatMap(([name, on]) => (on ? [name] : []))
  const { kind, ...amounts } = tube
  const screen = Object.entries(amounts).map(([name, amount]) => `${name} ${percent(amount)}`)
  return [
    `land ${land}`,
    `models ${models}`,
    `edges ${EDGE_NAMES[smooth]}`,
    `resolution ${looks.sharpness === 'auto' ? 'auto, ' : ''}${percent(sharpness)}`,
    `view ${percent(seen)}`,
    `people ${looks.byDistance ? 'by distance' : 'of one size'}`,
    ...(hasTurns(looks) ? ['Braves in more directions'] : []),
    `pixels: ${pixels.join(' ') || 'none'}`,
    ...(looks.hd === 'off'
      ? []
      : [
          `2D-HD ${looks.hd}`,
          `blur ${percent(looks.hdBlur)}, glow ${percent(looks.hdGlow)}`,
          `weather ${looks.hdWeather}`,
        ]),
    kind === 'off' ? 'no CRT' : `CRT ${kind}, ${screen.join(', ')}`,
  ].join(', ')
}

/** Only of what the layers draw: with another one they get other shaders. */
export const styleOf = (looks: Looks): string =>
  JSON.stringify([
    looks.land,
    looks.models,
    looks.landPixels,
    looks.waterPixels,
    looks.modelPixels,
    looks.spritePixels,
    looks.skyPixels,
    looks.byDistance,
    looks.hd,
  ])
