/** The player's choices for the picture. The settings page shows them, the browser keeps them. */
import type { Game } from '../../game/game.ts'
import type { Picture, Setting } from '../parts.ts'

/** Bit of `level_flags_2`: fine land. */
const FINE_LAND = 0x80000000

/** Whole pictures of one kind: values for the settings by name. */
export const PRESETS: Record<string, Record<string, unknown>> = {
  Original: { 'land detail': 'high', 'smooth edges': 'automatic' },
  Fast: { 'land detail': 'low', 'smooth edges': 'off' },
}

export function graphicsSettings(picture: Picture, game: Game): Setting[] {
  const { globals } = game
  let isFine = true
  const put = () => {
    if (isFine) globals.level_flags_2 |= FINE_LAND
    else globals.level_flags_2 &= ~FINE_LAND
  }
  // The program writes its own choice when it starts
  game.hooks.add('apply_default_options', { after: put })
  return [
    {
      name: 'land detail',
      page: 'Graphics',
      group: 'World',
      label: 'Land detail',
      choices: [
        ['low', 'Low'],
        ['high', 'High'],
      ],
      standard: 'high',
      set(value) {
        isFine = value === 'high'
        put()
      },
    },
    {
      name: 'smooth edges',
      page: 'Graphics',
      group: 'World',
      label: 'Smooth edges',
      choices: [
        ['automatic', 'Automatic'],
        ['off', 'Off'],
        ['msaa4', 'MSAA 4x'],
      ],
      standard: 'automatic',
      set: value => void (picture.smooth = value === 'automatic' ? undefined : value !== 'off'),
    },
  ]
}
