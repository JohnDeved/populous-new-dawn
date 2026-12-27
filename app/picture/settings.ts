/** The player's choices for the picture. The settings page shows them, the browser keeps them. */
import type { Looks, Picture, Setting, Smooth } from '../parts.ts'
import { EDGE_NAMES, percent, STANDARD } from './looks.ts'

const [PAGE, WORLD, HD, EDGES, TUBE] = ['Graphics', 'World', '2D-HD', 'Sharpness', 'Screen of 1998']

/** Clean squares or not, in words. */
const STYLES = [
  [false, 'Smooth'],
  [true, 'Pixels'],
] as const

const styles = (pixels: boolean) =>
  Object.fromEntries(
    ['land', 'water', 'model', 'people', 'sky'].map(what => [`${what} style`, pixels])
  )
/** Whole pictures of one kind: values for the settings by name. All others keep theirs. */
export const PRESETS: Record<string, Record<string, unknown>> = {
  Original: {
    ...styles(false),
    'people style': true,
    'people size': false,
    'land detail': 'high',
    'model detail': 'high',
    '2d-hd': 'off',
  },
  Ultra: {
    ...styles(false),
    'people style': true,
    'people size': false,
    'land detail': 'ultra',
    'model detail': 'ultra',
    '2d-hd': 'off',
  },
  'Pixel art': {
    ...styles(true),
    'people size': false,
    'land detail': 'high',
    'model detail': 'high',
    '2d-hd': 'off',
  },
  '2D-HD': {
    ...styles(true),
    'people size': true,
    'land detail': 'high',
    'model detail': 'high',
    '2d-hd': 'high',
  },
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
  const strength = (name: string, look: 'hdBlur' | 'hdGlow', label: string): Setting<number> => ({
    name,
    page: PAGE,
    group: HD,
    label,
    range: { from: 0, to: 2, step: 0.1, show: percent },
    standard: STANDARD[look],
    set: value => picture.change({ [look]: value } as Partial<Looks>),
    shown: value => value('2d-hd') !== 'off',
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
        show: percent,
      },
      standard: STANDARD.seen,
      set: seen => picture.change({ seen }),
    },
    {
      name: 'land detail',
      page: PAGE,
      group: WORLD,
      label: 'Land and water detail',
      hint: 'Ultra is sharper than the original at any size. For strong graphics cards.',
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
    {
      name: 'people size',
      page: PAGE,
      group: WORLD,
      label: 'Size of people and effects',
      hint: 'In the original they are as large far away as near. By distance they get smaller there, as buildings and trees do.',
      choices: [
        [false, 'As in the original'],
        [true, 'By distance'],
      ],
      standard: STANDARD.byDistance,
      set: byDistance => picture.change({ byDistance }),
    },
    style('sky style', 'skyPixels', 'Sky style'),
    {
      name: 'whole feet',
      page: PAGE,
      group: WORLD,
      label: 'Close holes at the ground',
      hint: 'The original sometimes paints ground over the foot of a Stone Head or a building.',
      standard: true,
      set: whole => void (picture.wholeFeet = whole),
    },
    {
      name: '2d-hd',
      page: PAGE,
      group: HD,
      label: 'Modern light',
      hint: 'Sun, shadows, glowing fire, a new sky and soft distance. Medium has harder shadows and a coarser blur, Low has no blur.',
      choices: [
        ['off', 'Off'],
        ['low', 'Low'],
        ['medium', 'Medium'],
        ['high', 'High'],
      ],
      standard: STANDARD.hd,
      set: hd => picture.change({ hd }),
    },
    strength('2d-hd blur', 'hdBlur', 'Soft distance'),
    strength('2d-hd glow', 'hdGlow', 'Glow'),
    {
      name: '2d-hd time',
      page: PAGE,
      group: HD,
      label: 'Day and night',
      hint: 'A mission begins in its own light, and from there a day takes 10 minutes. Only for the eye.',
      choices: [
        [false, 'As in the mission'],
        [true, 'Running'],
      ],
      standard: false,
      set(runs) {
        picture.sky.runs = runs
        if (!runs) picture.sky.hour = undefined
      },
      shown: value => value('2d-hd') !== 'off',
    },
    {
      name: '2d-hd depth',
      page: PAGE,
      group: HD,
      label: 'Stones and straw with depth',
      hint: 'Close up they stand over each other and hide what is behind them (parallax occlusion mapping).',
      standard: STANDARD.hdDepth,
      set: hdDepth => picture.change({ hdDepth }),
      shown: value => value('2d-hd') === 'high',
    },
    {
      name: '2d-hd weather',
      page: PAGE,
      group: HD,
      label: 'Weather',
      hint: 'Only for the eye. Changing has mostly fair days, and what else comes depends on the landscape.',
      choices: [
        ['changing', 'Changing'],
        ['clear', 'Clear'],
        ['sun', 'Blazing sun'],
        ['rain', 'Rain'],
        ['storm', 'Storm'],
        ['snow', 'Snow'],
        ['off', 'Off'],
      ],
      standard: STANDARD.hdWeather,
      set: hdWeather => picture.change({ hdWeather }),
      shown: value => value('2d-hd') !== 'off',
    },
    {
      name: 'smooth edges',
      page: PAGE,
      group: EDGES,
      label: 'Smooth edges',
      hint: 'For the world only. The interface is always sharp.',
      get choices() {
        return [
          ['automatic', `Automatic (${EDGE_NAMES[picture.automatic]})`],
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
      hint: 'Less than 100 % is faster. More is finer, for strong graphics cards. The interface always has all pixels.',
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
