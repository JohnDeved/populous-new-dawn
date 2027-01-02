/**
 * What the player does with keys, mouse, wheel and fingers in a match, for its log. The recorder of missions
 * rests in a match, because the match goes back, see app/developer/record.ts.
 *
 * What he types stays with him: a key counts only while nothing of the page has the focus, no menu is open, and
 * nothing is about to take a text.
 */
import type { Game, Pointed } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import type { MatchLog } from '../../bridge/match-log.ts'
import { isMenuOpen, LOCKED } from '../../bridge/situation.ts'

const BUTTONS = ['left', 'middle', 'right'] as const
/** `pointer_tool`: a text is typed. */
const TYPES = 4
/** After a tap browsers also tell of a click with the mouse, in so many milliseconds. */
const SAME = 1000
/** Milliseconds without a key after which nobody goes on with a text. The page has to be awake for so long. */
const STOPS = 2000

const placeOf = ({ clientX, clientY }: MouseEvent): [x: number, y: number] => [
  Math.round(clientX),
  Math.round(clientY),
]

/** The picture, and the black bars beside it. */
const GAME = ['CANVAS', 'BODY', 'HTML']
/** Not on them, but on a button or a window of the page. */
const isOnPage = ({ target }: Event) => target instanceof Element && !GAME.includes(target.nodeName)

/** From now on. The result ends it. */
export function notePresses(game: Game, log: MatchLog): () => void {
  const { globals } = game
  const { point, mouse, key } = game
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
    ...(globals.level_flags_1 & LOCKED && { locked: true }),
  })
  let touched = -Infinity
  // The last tick. And the last key of a text: he may be in the middle of one for the chat of the room
  let ticked = performance.now()
  let typed = ticked
  function down(what: string, event: MouseEvent) {
    const place = placeOf(event)
    const forMatch = !isOnPage(event) && !isMenuOpen(game)
    log.pressed(what, { place, ...(forMatch ? situation() : { onPage: true }) })
  }

  on('keydown', event => {
    const { code, key: letter, repeat } = event
    if (repeat) return
    // When he pressed it, and not when the page gets round to it
    const now = Math.min(event.timeStamp, ticked)
    const inField = (document.activeElement ?? document.body) !== document.body
    if (inField || now - typed < STOPS) {
      const isDone = inField && (code === 'Enter' || code === 'Escape')
      typed = isDone ? -Infinity : now
      return
    }
    // It opens the chat, but only after the next tick, and in a menu not at all. He types on all the same
    if (['KeyM', 'KeyK'].includes(code) || letter === 'm' || letter === 'k') typed = now
    // The game has a line to type into, too
    if (globals.typed_text || globals.pointer_tool === TYPES || isMenuOpen(game)) return
    log.pressed(code, { ms: 0, ...situation() })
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
  // Also when it is seen again: the match can begin behind another window
  addEventListener('visibilitychange', () => log.hidden(), first)

  let pointed: Pointed | undefined
  game.point = given => {
    pointed = given
    ticked = performance.now()
    point.call(game, given)
  }
  game.mouse = (button, isDown) => {
    const { ground, person, onWorld } = pointed ?? {}
    const what = BUTTONS.find(name => MOUSE[name] === button)
    log.clicked(isDown ? what : undefined, {
      ...(onWorld && { onWorld }),
      ...(ground && { ground: [ground.x, ground.y] }),
      ...(person && { person }),
    })
    mouse.call(game, button, isDown)
  }
  game.key = (code, isDown, letter) => {
    if (isDown) log.keyed()
    key.call(game, code, isDown, letter)
  }
  return () => {
    ends.abort()
    Object.assign(game, { point, mouse, key })
  }
}
