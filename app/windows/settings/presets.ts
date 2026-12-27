import type { Settings } from '../../parts.ts'

/** Looks to choose with one click: what is not the standard in them. The standard is the original's. */
const PRESETS: Record<string, Record<string, unknown>> = {
  Original: {},
  Sharp: { 'land detail': 'ultra', 'model detail': 'ultra' },
  Pixels: {
    'land style': true,
    'water style': true,
    'model style': true,
    'people style': true,
    'sky style': true,
  },
  Fast: {
    'land detail': 'low',
    'smooth edges': 'off',
    'world resolution': 0.7,
    sky: false,
    footprints: false,
  },
}
/** They all are about these. */
const NAMES = new Set(Object.values(PRESETS).flatMap(preset => Object.keys(preset)))

export const presets = Object.keys(PRESETS)

const each = ({ all }: Settings, preset: string) =>
  all
    .filter(({ name }) => NAMES.has(name))
    .map(({ name, standard }) => [name, PRESETS[preset]![name] ?? standard] as const)

export function setPreset(settings: Settings, preset: string): void {
  for (const [name, value] of each(settings, preset)) settings.set(name, value)
}

/** Which one it is now, if any. */
export const presetOf = (settings: Settings): string | undefined =>
  presets.find(preset =>
    each(settings, preset).every(([name, value]) => settings.get(name) === value)
  )
