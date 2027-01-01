/** The player's choices for the picture. The settings page shows them, the browser keeps them. */
import type { Looks, Picture, Setting, Smooth } from '../parts.ts'
import { EDGE_NAMES, percent, STANDARD } from './looks.ts'
import type { Pace } from './pace.ts'

const [PAGE, SPEED, WORLD, HD, EDGES, TUBE] = [
  'Graphics',
  'Speed and sharpness',
  'World',
  '2D-HD',
  'Edges',
  'Screen of 1998',
]
/** Pixels of the world for one of the window that one can choose: 50 % to 200 %. */
const SHARPNESS = Array.from({ length: 16 }, (_, i) => (5 + i) / 10)
const LIMIT = 60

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

/** What the original shows with its resolutions, and version 1.5 of the community with wide ones. */
const SIZES: readonly (readonly [seen: number, size: string, where: string])[] = [
  [1, '640 x 480', 'the original'],
  [1.25, '800 x 600', 'the original'],
  [1.5, '1280 x 720', 'version 1.5'],
  [1.6, '1024 x 768', 'the original'],
  [2, '1280 x 1024', 'the original'],
  [2.25, '1920 x 1080', 'version 1.5'],
]
/** Such as 'like 1280 x 720 in version 1.5'. */
export function likeSize(seen: number): string {
  const found = SIZES.find(([one]) => Math.abs(one - seen) < 0.01)
  if (found) return `like ${found[1]} in ${found[2]}`
  const next = SIZES.findIndex(([one]) => one > seen)
  return `between ${SIZES[next - 1]?.[1]} and ${SIZES[next]?.[1]}`
}

/** `pace`: not in the speed test, which draws as fast as it can. */
export function graphicsSettings(picture: Picture, pace?: Pace): Setting[] {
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
  // What is chosen, also before the picture has it
  let bent = picture.looks.tube
  const bend = (part: Partial<Looks['tube']>) =>
    picture.change({ tube: (bent = { ...bent, ...part }) })
  const tube = (name: 'lines' | 'mask' | 'glow' | 'curve', label: string): Setting<number> => ({
    name: `tube ${name}`,
    page: PAGE,
    group: TUBE,
    label,
    range: { from: 0, to: 1, step: 0.05, show: percent },
    standard: STANDARD.tube[name],
    set: value => bend({ [name]: value }),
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

  const limit: Setting<number> = {
    name: 'frame limit',
    page: PAGE,
    group: SPEED,
    label: 'Frame limit',
    hint: 'Fewer pictures, always the same time apart: a steady picture for less power and heat.',
    get choices() {
      return [
        [0, 'Off'],
        [LIMIT, `${pace!.rateFor(LIMIT)} per second`],
      ] as const
    },
    standard: 0,
    set: value => void (pace!.limit = value),
  }

  return [
    {
      name: 'world resolution',
      page: PAGE,
      group: SPEED,
      label: 'World resolution',
      hint: 'Less is faster. Auto draws 2D-HD like 2560 x 1440 at most, and like 1920 x 1080 while the graphics card has too much to do. The interface always has all.',
      get choices() {
        return [
          // Not broken before its sign, there is little room
          ['auto', `Auto (${percent(picture.autoSharpness).replace(' ', '\u00a0')})`],
          ...SHARPNESS.map(share => [share, percent(share)] as const),
        ] as const
      },
      standard: STANDARD.sharpness,
      set: sharpness => picture.change({ sharpness }),
    },
    ...(pace ? [limit] : []),
    {
      name: 'world seen',
      page: PAGE,
      group: WORLD,
      label: 'View',
      hint: seen => `How much of the world fits on the screen: ${likeSize(seen)}.`,
      range: {
        from: 1,
        to: 2.25,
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
      hint: 'A day takes 10 minutes. Some missions begin in the evening or at night. Only for the eye.',
      choices: [
        [true, 'Running'],
        [false, 'Standing still'],
      ],
      standard: true,
      set: runs => void (picture.sky.runs = runs),
      shown: value => value('2d-hd') !== 'off',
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
          ['automatic', `Auto (${EDGE_NAMES[picture.automatic]})`],
          ...smooth.map(name => [name, EDGE_NAMES[name]] as const),
        ] as const
      },
      standard: STANDARD.smooth,
      set: value => picture.change({ smooth: value }),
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
      set: kind => bend({ kind }),
    },
    tube('lines', 'Lines'),
    tube('mask', 'Mask'),
    tube('glow', 'Glow'),
    tube('curve', 'Curved glass'),
  ]
}
