import { useEffect, useState } from 'react'
import { MAIN_MENU, MENUS, MULTIPLAYER } from '../../../bridge/situation.ts'
import { Button, Text, Window } from '../parts/parts.tsx'
import { useGame } from '../place.tsx'
import type { Browser } from './browser.ts'

/** Esc is for the film and the title page before. So nobody closes this by mistake, only with the button. */
const stay = () => {}
/** Milliseconds until the button works. Or the second press of a double click on the title page closes it unseen. */
const WAITS = 900

/** Over the main menu, once the title page has been seen. */
export function Note({ onThere, ...given }: Browser & { onThere(): void; onClose(): void }) {
  const { slow } = given
  const isThere = useGame(
    ({ globals }) =>
      globals.interface_state === MENUS &&
      // Who comes with the link of a friend does not see the main menu, and there it matters most
      (globals.menu === MAIN_MENU || (slow === true && globals.menu === MULTIPLAYER)) &&
      Boolean(globals.startup_page_seen)
  )
  // From now on it hears of every tick
  useEffect(onThere, [onThere])
  return isThere ? <Words {...given} /> : null
}

/** The words of Edge itself, so that one finds them. */
const WAY =
  'Click the lock or "Added security" beside the address, then the line about enhanced security, and switch off "Use enhanced security for this site". Then load the page again.'
const SLOW_WAY =
  'Look for it in the security settings of the browser, often as JIT or V8, and allow it for this site. Or play in another browser.'

function Slow({ name }: Pick<Browser, 'name'>) {
  return (
    <>
      <Text>
        {`${name === 'Edge' ? 'Edge' : 'Your browser'} runs this page in a slow mode, for more security. The game can stutter, and in a match people can jump.`}
      </Text>
      <Text>{name === 'Edge' ? WAY : SLOW_WAY}</Text>
    </>
  )
}

function Words({ name, free, slow, onClose }: Browser & { onClose(): void }) {
  const [works, setWorks] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWorks(true), WAITS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Window place="short" title="Your browser" onClose={stay}>
      {slow ? (
        <Slow name={name} />
      ) : (
        <Text>
          {free
            ? `It's recommended to play in a Chromium browser such as Chrome, Edge or Opera. In ${name} some things may look wrong or run slower.`
            : "It's recommended to play on a computer, in a Chromium browser such as Chrome, Edge or Opera. On an iPhone or iPad some things may look wrong or run slower."}
        </Text>
      )}
      <footer>
        {slow && (
          <Button disabled={!works} onClick={() => location.reload()}>
            Load again
          </Button>
        )}
        <Button disabled={!works} onClick={onClose}>
          Play anyway
        </Button>
      </footer>
    </Window>
  )
}
