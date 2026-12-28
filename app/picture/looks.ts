import type { Looks, Smooth } from '../parts.ts'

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
  smooth: 'automatic',
  sharpness: 'auto',
  seen: 1,
  tube: { kind: 'off', lines: 0.7, mask: 0.5, glow: 0.5, curve: 0 },
  hd: 'off',
  hdBlur: 1,
  hdGlow: 1,
  hdDepth: false,
  hdWeather: 'changing',
}

export const percent = (value: number) => `${Math.round(value * 100)} %`

/** From so many pixels per CSS pixel on nobody sees the steps of an edge, and smoothing costs a phone the most. */
export const FINE = 2.5
/**
 * As many pixels as the world of 2D-HD gets by itself: an M1 Pro keeps its 120 pictures a second. A window of
 * 2560 x 1440 has all of its own.
 */
const ENOUGH = 4.6e6
/** Pixels of the world per CSS pixel that are enough where edges are smooth, and the least part of a fine screen. */
const [CLOSE, LEAST] = [1.4, 0.7]
/**
 * What 'auto' comes to in a window of so many pixels, `ratio` of them per CSS pixel: whole steps of the setting. The
 * other looks are cheap.
 */
export function sharpnessFor(
  { hd }: Pick<Looks, 'hd'>,
  width: number,
  height: number,
  ratio: number
): number {
  if (hd === 'off') return 1
  const share = Math.max(Math.sqrt(ENOUGH / (width * height)), 0.5)
  // Without smooth edges fewer pixels would show
  const fine = ratio < FINE ? Math.max(CLOSE / ratio, LEAST) : 1
  // 0.7 can be a bit less than that
  return Math.floor(10 * Math.min(share, fine, 1) + 0.001) / 10
}

/**
 * What is left of it while the card has too much to do. A world with all pixels keeps them: it goes to the window
 * by a shorter way, and to change that takes new shaders, in the very moment that is hard already.
 */
export const easedFrom = (sharpness: number): number =>
  sharpness < 1 ? Math.max(Math.round(10 * sharpness - 1) / 10, 0.5) : 1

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
    `pixels: ${pixels.join(' ') || 'none'}`,
    ...(looks.hd === 'off'
      ? []
      : [
          `2D-HD ${looks.hd}`,
          `blur ${percent(looks.hdBlur)}, glow ${percent(looks.hdGlow)}${looks.hdDepth ? ', depth' : ''}`,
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
    looks.hdDepth,
  ])
