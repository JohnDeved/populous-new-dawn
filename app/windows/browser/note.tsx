import { MAIN_MENU, MENUS } from '../../../bridge/situation.ts'
import { Button, Text, Window } from '../parts/parts.tsx'
import { useGame } from '../place.tsx'
import type { Browser } from './browser.ts'

/** Esc is for the film and the title page before. So nobody closes this by mistake, only with the button. */
const stay = () => {}

/** Over the main menu, once the title page has been seen. */
export function Note({ name, free, onClose }: Browser & { onClose(): void }) {
  const isThere = useGame(
    ({ globals }) =>
      globals.interface_state === MENUS &&
      globals.menu === MAIN_MENU &&
      Boolean(globals.startup_page_seen)
  )
  if (!isThere) return null
  return (
    <Window place="short" title={free ? 'Best in Chrome' : 'Best on a computer'} onClose={stay}>
      <Text>
        {free
          ? `Stonehead is made for Chrome and Edge. In ${name} some things may look wrong or run slower.`
          : 'Stonehead is made for Chrome. On an iPhone or iPad every browser is Safari inside, so some things may look wrong or run slower.'}
      </Text>
      <footer>
        <Button onClick={onClose}>Play anyway</Button>
      </footer>
    </Window>
  )
}
