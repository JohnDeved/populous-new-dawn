import * as React from 'react'
import { type Root, createRoot } from 'react-dom/client'
import type { Game } from '../../game/game.ts'

export { React }

/** In a window these are not for the game. It may hear that a key comes up, which it saw go down. */
const OWN =
  'pointerdown pointerup pointermove mousedown mouseup click contextmenu wheel keydown'.split(' ')

/** Text fields keep the keys, and a list while it is open. All else gives them back to the game. */
const CHOICE = 'select, [type=checkbox], [type=radio], [type=range]'
const TEXT = `input:not(${CHOICE}), textarea, [contenteditable]`

let game: Game
let root: Root
const shown = new Map<string, React.ComponentType>()

/** For the game the pointer is outside of the page now. */
const leave = () => document.documentElement.dispatchEvent(new PointerEvent('pointerleave'))

/** Puts the place for all windows over the canvas. Beside them every click is the game's. */
export function open(given: Game): void {
  game = given
  const place = document.createElement('div')
  place.id = 'windows'
  for (const event of OWN) place.addEventListener(event, one => one.stopPropagation())
  place.addEventListener('pointerenter', leave)
  // A button that was pressed would keep the keys. Its press may end beside the window
  const release = () => {
    const at = document.activeElement
    if (at instanceof HTMLElement && place.contains(at) && !at.matches(`${TEXT}, select`)) at.blur()
  }
  addEventListener('mouseup', release, true)
  place.addEventListener('change', ({ target }) => {
    if (target instanceof HTMLElement && target.matches(CHOICE)) target.blur()
  })
  document.body.append(place)
  root = createRoot(place)
}

export function put(name: string, Content: React.ComponentType): void {
  shown.set(name, Content)
  draw()
}

export function remove(name: string, Content: React.ComponentType): void {
  if (shown.get(name) === Content && shown.delete(name)) draw()
}

const draw = () =>
  root.render([...shown].map(([name, Content]) => <Guard key={name} {...{ name, Content }} />))

/** An error in a window takes this window away, and nothing else. */
class Guard extends React.Component<{ name: string; Content: React.ComponentType }> {
  override state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  override componentDidCatch(error: unknown) {
    const { name, Content } = this.props
    game.complain(error, name)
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
