/**
 * Our settings in place of the original's options. For the rules their menu is open: the row Options
 * opens it, the world stands still, and Back leads to where the player came from. Only nobody draws it,
 * and this window lies there.
 */
import type { Game } from '../../../game/game.ts'
import { inMission, isMenuOpen, MENUS, showsOptions } from '../../../game/situation.ts'
import type { Controls, Mods, Part, Settings, Windows } from '../../parts.ts'
import type { Presets } from './presets.ts'

export interface Needs {
  game: Game
  windows: Windows
  settings: Settings
  presets: Presets
  controls: Pick<Controls, 'ownKeys'>
  mods: Mods
}

export function createSettingsWindow(needs: Needs): Part {
  const { game, windows, settings, presets, controls, mods } = needs
  const { ownKeys } = controls
  let close: (() => void) | undefined
  /** A menu is open that may lead to the options. */
  let near = false
  const load = () => Promise.all([windows.react(), import('./page.tsx')])
  const back = () => void game.rules.call('menu_back_to_root')

  async function open(beside: boolean) {
    let gone = false
    close = () => void (gone = true)
    const [{ createElement }, { SettingsPage }] = await load()
    if (gone) return
    close = windows.add('settings', () =>
      createElement(SettingsPage, { settings, presets, ownKeys, mods, beside, onClose: back })
    )
  }
  return {
    tick() {
      const wasNear = near
      near = game.globals.interface_state === MENUS || isMenuOpen(game)
      // So that nobody waits for the page. If it does not come now, the row asks once more
      if (near && !wasNear) load().catch(() => {})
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
