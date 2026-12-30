/**
 * Our settings in place of the original's options. For the engine its menu is open: the row Options
 * opens it, the world stands still, and Back leads to where the player came from. Only nobody draws it,
 * and this window lies there.
 */
import type { Game } from '../../../bridge/game.ts'
import { inMission, isMenuOpen, MENUS, showsOptions } from '../../../bridge/situation.ts'
import { late, NotLoaded } from '../../late.ts'
import type { Controls, Mods, Part, Settings, Windows } from '../../parts.ts'
import type { Presets } from './presets.ts'

const NO_PAGE = 'The settings do not come. Please look at the connection'

interface Needs {
  game: Game
  windows: Windows
  settings: Settings
  presets: Presets
  controls: Pick<Controls, 'ownKeys'>
  /** Nothing: no page for them. */
  mods: Mods | undefined
  /** Shows the player an error. */
  tell(error: Error): void
  /** Opens the window for a report. */
  onReport(): void
}

export function createSettingsWindow(needs: Needs): Part {
  const { game, windows, settings, presets, controls, mods, tell, onReport } = needs
  const { ownKeys } = controls
  let close: (() => void) | undefined
  /** A menu is open that may lead to the options. */
  let near = false
  const page = late(() => import('./page.tsx'))
  const load = () => Promise.all([windows.react(), page()])
  const back = () => void game.engine.call('menu_back_to_root')

  async function open(beside: boolean) {
    let gone = false
    close = () => void (gone = true)
    const loaded = await load().catch((error: unknown) => {
      if (gone) return
      // At once, or options that are opened again before the next tick would have no window
      close = undefined
      const isMissing = error instanceof NotLoaded && error.missing
      tell(isMissing ? error : new Error(NO_PAGE, { cause: error }))
      back()
    })
    if (gone || !loaded) return
    const [{ createElement }, { SettingsPage }] = loaded
    close = windows.add('settings', () =>
      createElement(SettingsPage, {
        settings,
        presets,
        ownKeys,
        mods,
        beside,
        onClose: back,
        onReport,
      })
    )
  }
  return {
    tick() {
      const wasNear = near
      near = game.globals.interface_state === MENUS || isMenuOpen(game)
      // So that nobody waits for the page. If it does not come now, the row asks once more
      if (near && !wasNear) load().catch(() => {})
      const isOpen = showsOptions(game)
      // The engine does not see what the player does here, and would begin the Rolling Demo
      if (isOpen) game.globals.menu_idle_since = game.milliseconds
      if (isOpen === Boolean(close)) return
      if (isOpen) void open(inMission(game))
      else {
        close!()
        close = undefined
      }
    },
  }
}
