/**
 * Our settings in place of the original's options. For the rules their menu is open: the row Options
 * opens it, the world stands still, and Back leads to where the player came from. Only nobody draws it,
 * and this window lies there.
 */
import type { Game } from '../../../game/game.ts'
import { inMission, showsOptions } from '../../../game/situation.ts'
import type { OwnKeys, Part, Settings, Windows } from '../../parts.ts'
import type { Presets } from './presets.ts'

export function createSettingsWindow(
  game: Game,
  windows: Windows,
  settings: Settings,
  presets: Presets,
  ownKeys: OwnKeys
): Part {
  let close: (() => void) | undefined
  const back = () => void game.rules.call('menu_back_to_root')

  async function open(beside: boolean) {
    let gone = false
    close = () => void (gone = true)
    const [{ createElement }, { SettingsPage }] = await Promise.all([
      windows.react(),
      import('./page.tsx'),
    ])
    if (gone) return
    close = windows.add('settings', () =>
      createElement(SettingsPage, { settings, presets, ownKeys, beside, onClose: back })
    )
  }
  return {
    tick() {
      const isOpen = showsOptions(game)
      if (isOpen === Boolean(close)) return
      if (isOpen)
        open(inMission(game)).catch((error: unknown) => {
          game.complain(error, 'settings')
          back()
        })
      else {
        close!()
        close = undefined
      }
    },
  }
}
