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
  sharpness: 1,
  seen: 1,
  tube: { kind: 'off', lines: 0.7, mask: 0.5, glow: 0.5, curve: 0 },
  hd: 'off',
  hdBlur: 1,
  hdGlow: 1,
  hdDepth: false,
  hdWeather: 'changing',
}

export const percent = (value: number) => `${Math.round(value * 100)} %`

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
 * may allow less.
 */
export function describe(looks: Looks, smooth: Exclude<Smooth, 'automatic'>): string {
  const { land, models, sharpness, seen, tube } = looks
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
    `resolution ${percent(sharpness)}`,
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
