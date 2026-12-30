import { useEffect, useState } from 'react'
import { MAIN_MENU, MENUS } from '../../../bridge/situation.ts'
import { Button, Text, Window } from '../parts/parts.tsx'
import { useGame } from '../place.tsx'
import type { Browser } from './browser.ts'

/** Esc is for the film and the title page before. So nobody closes this by mistake, only with the button. */
const stay = () => {}
/** Milliseconds until the button works. Or the second press of a double click on the title page closes it unseen. */
const WAITS = 900

/** Over the main menu, once the title page has been seen. */
export function Note({ onThere, ...given }: Browser & { onThere(): void; onClose(): void }) {
  const isThere = useGame(
    ({ globals }) =>
      globals.interface_state === MENUS &&
      globals.menu === MAIN_MENU &&
      Boolean(globals.startup_page_seen)
  )
  // From now on it hears of every tick
  useEffect(onThere, [onThere])
  return isThere ? <Words {...given} /> : null
}

function Words({ name, free, onClose }: Browser & { onClose(): void }) {
  const [works, setWorks] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWorks(true), WAITS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Window place="short" title="Your browser" onClose={stay}>
      <Text>
        {free
          ? `It's recommended to play in a Chromium browser such as Chrome, Edge or Opera. In ${name} some things may look wrong or run slower.`
          : "It's recommended to play on a computer, in a Chromium browser such as Chrome, Edge or Opera. On an iPhone or iPad some things may look wrong or run slower."}
      </Text>
      <footer>
        <Button disabled={!works} onClick={onClose}>
          Play anyway
        </Button>
      </footer>
    </Window>
  )
}
