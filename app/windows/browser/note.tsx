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
    <Window place="short" title="Your browser" onClose={stay}>
      <Text>
        {free
          ? `It's recommended to play in a Chromium browser such as Chrome, Edge or Opera. In ${name} some things may look wrong or run slower.`
          : "It's recommended to play on a computer, in a Chromium browser such as Chrome, Edge or Opera. On an iPhone or iPad some things may look wrong or run slower."}
      </Text>
      <footer>
        <Button onClick={onClose}>Play anyway</Button>
      </footer>
    </Window>
  )
}
