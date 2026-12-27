import type { Settings } from '../../parts.ts'

/** Looks to choose with one click: names with values for settings. */
export type Presets = Record<string, Record<string, unknown>>

/** A look also takes back what only the others change. */
function each({ all }: Settings, presets: Presets, preset: string) {
  const names = new Set(Object.values(presets).flatMap(one => Object.keys(one)))
  return all
    .filter(({ name }) => names.has(name))
    .map(({ name, standard }) => [name, presets[preset]![name] ?? standard] as const)
}

export function setPreset(settings: Settings, presets: Presets, preset: string): void {
  for (const [name, value] of each(settings, presets, preset)) settings.set(name, value)
}

/** Which one it is now, if any. */
export const presetOf = (settings: Settings, presets: Presets): string | undefined =>
  Object.keys(presets).find(preset =>
    each(settings, presets, preset).every(([name, value]) => settings.get(name) === value)
  )
