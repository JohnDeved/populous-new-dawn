/** Waits for a screen of the page, as a player does who has no patience for films. */
import type { Page } from 'playwright-core'
import { RUNS } from '../../bridge/situation.ts'

const FILM = 'globalThis.films?.playing'

/**
 * Until this screen runs, a number of `interface_state`, and this menu is open. A film that comes
 * first ends with a key.
 */
export async function shows(page: Page, screen: number, menu?: number): Promise<void> {
  const there =
    `globalThis.flow?.ready && game.globals.interface_state === ${screen} && ` +
    `game.globals.interface_state_3 === ${RUNS} && ` +
    (menu === undefined ? 'true' : `game.globals.menu === ${menu}`)
  for (;;) {
    const wait = { timeout: 90_000, polling: 100 }
    await page.waitForFunction(`${FILM} || (${there})`, undefined, wait)
    if (!(await page.evaluate(FILM))) return
    await page.keyboard.press('Shift')
  }
}
