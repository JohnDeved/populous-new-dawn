/**
 * New windows over the game, made with React. What the original has is painted instead, see
 * app/interface.
 */
import * as React from 'react'
import { type Root, createRoot } from 'react-dom/client'
import type { Game } from '../../bridge/game.ts'
import type { Art, Complain, Windows } from '../parts.ts'
import { type Dress, dress } from './parts/art.ts'
import * as parts from './parts/parts.tsx'

/** In a window these are not for the game. It may hear that a key comes up, which it saw go down. */
const OWN =
  'pointerdown pointerup pointermove mousedown mouseup click contextmenu wheel keydown'.split(' ')

/** Text fields keep the keys, and a list while it is open. All else gives them back to the game. */
const CHOICE = 'select, [type=checkbox], [type=radio], [type=range]'
const TEXT = `input:not(${CHOICE}), textarea, [contenteditable]`
/** A window over everything keeps the keys until it closes. Not the game, the parts say what they do. */
const OVER = '.pop-over'
/** Parts that make the sound of a button. */
const PRESSED = ':is(.pop-over, .pop-cheats) button:not(:disabled), .pop-choice[tabindex] span'

let game: Game
let root: Root
let look: Dress
interface Shown {
  Content: React.ComponentType
  complain: Complain
}
const shown = new Map<string, Shown>()

/** For the game the pointer is outside of the page now. */
const leave = () => document.documentElement.dispatchEvent(new PointerEvent('pointerleave'))

/**
 * Puts the place for all windows over the canvas. Beside them every click is the game's. `click`: the
 * sound of a button.
 */
export function createWindows(given: Game, art: Art, click: () => void): Windows {
  game = given
  const place = document.createElement('div')
  place.id = 'windows'
  for (const event of OWN) place.addEventListener(event, one => one.stopPropagation())
  place.addEventListener('pointerenter', leave)
  // A button that was pressed would keep the keys. Its press may end beside the window
  const release = () => {
    const at = document.activeElement
    if (!(at instanceof HTMLElement) || !place.contains(at) || at.closest(OVER)) return
    if (!at.matches(`${TEXT}, select`)) at.blur()
  }
  addEventListener('mouseup', release, true)
  place.addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLElement) || !target.matches(CHOICE)) return
    if (target.closest(OVER)) click()
    else target.blur()
  })
  place.addEventListener('click', ({ target }) => {
    if (target instanceof Element && target.closest(PRESSED)) click()
  })
  document.body.append(place)
  look = dress(place, art)
  game.events.on('mission', () => shown.size && look.renew())
  root = createRoot(place)
  return {
    react: async () => ({ ...React, useGame, parts }),
    add(name, Content, complain = game.complain) {
      // Makes the letters and the pictures for the first one
      look.renew()
      shown.set(name, { Content, complain })
      draw()
      return () => remove(name, Content)
    },
  }
}

function remove(name: string, Content: React.ComponentType): void {
  if (shown.get(name)?.Content === Content && shown.delete(name)) draw()
}

const draw = () =>
  root.render([...shown].map(([name, one]) => <Guard key={name} {...{ name }} {...one} />))

/** An error in a window takes this window away, and nothing else. */
class Guard extends React.Component<Shown & { name: string }> {
  override state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  override componentDidCatch(error: unknown) {
    const { name, Content, complain } = this.props
    complain(error, name)
    remove(name, Content)
  }
  override render() {
    return this.state.broken ? null : <this.props.Content />
  }
}

const listen = (tell: () => void) => game.events.on('tick', tell)

/**
 * Something read from the game: a number, a text, or a list or record of them. It is read after
 * every tick, and the component is drawn anew only when it is another one.
 */
export function useGame<T>(read: (game: Game) => T): T {
  const last = React.useRef<{ text: string | undefined; value: T }>(undefined)
  return React.useSyncExternalStore(listen, () => {
    const value = read(game)
    const text = JSON.stringify(value)
    if (!last.current || last.current.text !== text) last.current = { text, value }
    return last.current.value
  })
}
