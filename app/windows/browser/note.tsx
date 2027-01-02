import { useEffect, useState } from 'react'
import { MAIN_MENU, MENUS, MULTIPLAYER } from '../../../bridge/situation.ts'
import { Button, Text, Window } from '../parts/parts.tsx'
import { useGame } from '../place.tsx'
import type { Browser } from './browser.ts'
import guide from './edge.svg'
// oxlint-disable-next-line import/no-unassigned-import -- styles
import './note.css'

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

/** The picture for who cannot see it. Some versions of Edge have "Added security" in place of the lock. */
const WORDS =
  '1. The lock or "Added security" beside the address. 2. Enhanced security is active for this site. 3. Use enhanced security for this site: off.'
const WAY = 'Three clicks at the top of Edge switch it off. Then load the page again.'
const SLOW_WAY =
  'Look for it in the security settings of the browser, often as JIT or V8, and allow it for this site. Or play in another browser.'

function Slow({ name }: Pick<Browser, 'name'>) {
  const isEdge = name === 'Edge'
  return (
    <div className="pop-slow">
      <Text>
        {`${isEdge ? 'Edge' : 'Your browser'} runs this page in a slow mode, for more security. On many computers the game stutters then.`}
      </Text>
      <Text>{isEdge ? WAY : SLOW_WAY}</Text>
      {isEdge && <img src={guide} alt={WORDS} />}
    </div>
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
