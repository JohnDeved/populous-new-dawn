/** The player's choices for the picture. The settings page shows them, the browser keeps them. */
import type { Looks, Picture, Setting, Smooth } from '../parts.ts'
import { EDGE_NAMES, percent, STANDARD } from './looks.ts'

const [PAGE, WORLD, EDGES, TUBE] = ['Graphics', 'World', 'Sharpness', 'Screen of 1998']

/** Clean squares or not, in words. */
const STYLES = [
  [false, 'Smooth'],
  [true, 'Pixels'],
] as const

/** The original's screens, and what they showed of the world. */
const SCREENS: Record<string, string> = {
  1: '640 x 480',
  1.25: '800 x 600',
  1.6: '1024 x 768',
  2: '1280 x 960',
}

const styles = (pixels: boolean) =>
  Object.fromEntries(
    ['land', 'water', 'model', 'people', 'sky'].map(what => [`${what} style`, pixels])
  )
/** Whole pictures of one kind: values for the settings by name. All others keep theirs. */
export const PRESETS: Record<string, Record<string, unknown>> = {
  Original: {
    ...styles(false),
    'people style': true,
    'land detail': 'high',
    'model detail': 'high',
  },
  Ultra: {
    ...styles(false),
    'people style': true,
    'land detail': 'ultra',
    'model detail': 'ultra',
  },
  'Pixel art': { ...styles(true), 'land detail': 'high', 'model detail': 'high' },
}

export function graphicsSettings(picture: Picture): Setting[] {
  const style = (
    name: string,
    look: 'landPixels' | 'waterPixels' | 'modelPixels' | 'spritePixels' | 'skyPixels',
    label: string
  ): Setting<boolean> => ({
    name,
    page: PAGE,
    group: WORLD,
    label,
    choices: STYLES,
    standard: STANDARD[look],
    set: value => picture.change({ [look]: value } as Partial<Looks>),
  })
  const tube = (name: 'lines' | 'mask' | 'glow' | 'curve', label: string): Setting<number> => ({
    name: `tube ${name}`,
    page: PAGE,
    group: TUBE,
    label,
    range: { from: 0, to: 1, step: 0.05, show: percent },
    standard: STANDARD.tube[name],
    set: value => picture.change({ tube: { ...picture.looks.tube, [name]: value } }),
    shown: value => value('tube') !== 'off',
  })
  const smooth = Object.keys(EDGE_NAMES).filter(name => picture.offers(name as Smooth)) as Exclude<
    Smooth,
    'automatic'
  >[]

  return [
    {
      name: 'world seen',
      page: PAGE,
      group: WORLD,
      label: 'View',
      hint: 'How much of the world fits on the screen. The original showed more with a higher resolution.',
      range: {
        from: 1,
        to: 2,
        step: 0.05,
        show: value => (SCREENS[value] ? `${percent(value)} (${SCREENS[value]})` : percent(value)),
      },
      standard: STANDARD.seen,
      set: seen => picture.change({ seen }),
    },
    {
      name: 'land detail',
      page: PAGE,
      group: WORLD,
      label: 'Land and water detail',
      hint: 'Ultra is sharper than the original at any size.',
      choices: [
        ['low', 'Low'],
        ['high', 'High'],
        ['ultra', 'Ultra'],
      ],
      standard: STANDARD.land,
      set: land => picture.change({ land }),
    },
    style('land style', 'landPixels', 'Land style'),
    style('water style', 'waterPixels', 'Water style'),
    {
      name: 'model detail',
      page: PAGE,
      group: WORLD,
      label: 'Buildings and objects detail',
      hint: 'Ultra redraws their textures four times as fine.',
      choices: [
        ['high', 'High'],
        ['ultra', 'Ultra'],
      ],
      standard: STANDARD.models,
      set: models => picture.change({ models }),
    },
    style('model style', 'modelPixels', 'Buildings and objects style'),
    style('people style', 'spritePixels', 'People and effects style'),
    style('sky style', 'skyPixels', 'Sky style'),
    {
      name: 'smooth edges',
      page: PAGE,
      group: EDGES,
      label: 'Smooth edges',
      hint: 'For the world only. The interface is always sharp.',
      get choices() {
        const now = picture.looks.smooth === 'automatic' ? picture.smooth : undefined
        const label = now ? `Automatic (${EDGE_NAMES[now]})` : 'Automatic'
        return [
          ['automatic', label],
          ...smooth.map(name => [name, EDGE_NAMES[name]] as const),
        ] as const
      },
      standard: STANDARD.smooth,
      set: value => picture.change({ smooth: value }),
    },
    {
      name: 'world resolution',
      page: PAGE,
      group: EDGES,
      label: 'World resolution',
      hint: 'Less is faster, more is finer. The interface always has all pixels.',
      range: { from: 0.5, to: 2, step: 0.1, show: percent },
      standard: STANDARD.sharpness,
      set: sharpness => picture.change({ sharpness }),
    },
    {
      name: 'tube',
      page: PAGE,
      group: TUBE,
      label: 'CRT filter',
      choices: [
        ['off', 'Off'],
        ['monitor', 'Monitor'],
        ['television', 'Television'],
      ],
      standard: STANDARD.tube.kind,
      set: kind => picture.change({ tube: { ...picture.looks.tube, kind } }),
    },
    tube('lines', 'Lines'),
    tube('mask', 'Mask'),
    tube('glow', 'Glow'),
    tube('curve', 'Curved glass'),
  ]
}
