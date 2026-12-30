/**
 * What the player does with keys, mouse, wheel and fingers in a match, for its log. The recorder of missions
 * rests in a match, because the match goes back, see app/developer/record.ts.
 *
 * What he types stays with him: a key counts only while nothing of the page has the focus.
 */
import type { Game, Pointed } from '../../bridge/game.ts'
import type { MatchLog } from '../../bridge/match-log.ts'
import { isMenuOpen, LOCKED } from '../../bridge/situation.ts'

const BUTTONS = ['left', 'middle', 'right']
/** `pointer_tool`: a text is typed. */
const TYPES = 4
/** After a tap browsers also tell of a click with the mouse, in so many milliseconds. */
const SAME = 1000

const placeOf = ({ clientX, clientY }: MouseEvent): [x: number, y: number] => [
  Math.round(clientX),
  Math.round(clientY),
]

/** Not on the picture, but on a button or a window of the page. */
const isOnPage = ({ target }: Event) => target instanceof Element && target.nodeName !== 'CANVAS'

/** From now on. The result ends it. */
export function notePresses(game: Game, log: MatchLog): () => void {
  const { globals } = game
  const { point, mouse } = game
  const ends = new AbortController()
  // Before the others: they change what is in hand, and some keep an event for themselves
  const first = { capture: true, passive: true, signal: ends.signal }
  const on = <Name extends keyof WindowEventMap>(
    name: Name,
    hear: (event: WindowEventMap[Name]) => void
  ) => addEventListener(name, hear, first)
  const situation = () => ({
    hand: globals.pointer_tool,
    selected: game.player.selected_count,
    ...((globals.level_flags_1 & LOCKED || isMenuOpen(game)) && { locked: true }),
  })
  let touched = -Infinity
  function down(what: string, event: MouseEvent) {
    const place = placeOf(event)
    log.pressed(what, { place, ...(isOnPage(event) ? { onPage: true } : situation()) })
  }

  on('keydown', event => {
    const { code, repeat } = event
    if (repeat || (document.activeElement ?? document.body) !== document.body) return
    // The game has a line to type into, too
    if (!globals.typed_text && globals.pointer_tool !== TYPES) log.pressed(code, situation())
  })
  on('pointerdown', event => {
    if (event.pointerType !== 'touch') return
    touched = event.timeStamp
    down('touch', event)
  })
  for (const name of ['pointerup', 'pointercancel'] as const)
    on(name, event => {
      if (event.pointerType !== 'touch') return
      touched = event.timeStamp
      log.released('touch', placeOf(event))
    })
  on('mousedown', event => {
    if (event.timeStamp - touched > SAME) down(BUTTONS[event.button] ?? 'button', event)
  })
  on('mouseup', event => log.released(BUTTONS[event.button] ?? 'button', placeOf(event)))
  on('wheel', event => log.pressed('wheel', { place: placeOf(event), way: event.deltaY, ms: 0 }))
  addEventListener('visibilitychange', () => void (document.hidden && log.hidden()), first)

  let pointed: Pointed | undefined
  game.point = given => {
    pointed = given
    point.call(game, given)
  }
  game.mouse = (button, isDown) => {
    const { ground, person, onWorld } = pointed ?? {}
    log.heard({
      ...(onWorld && { onWorld }),
      ...(ground && { ground: [ground.x, ground.y] }),
      ...(person && { person }),
    })
    mouse.call(game, button, isDown)
  }
  return () => {
    ends.abort()
    Object.assign(game, { point, mouse })
  }
}
