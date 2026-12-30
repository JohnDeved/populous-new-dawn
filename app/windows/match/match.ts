/**
 * The windows of a match: the room in place of the original's menu Multiplayer, and the chat over the
 * world. The room itself is in app/match. Here is only decided what shows.
 */
import type { ComponentType } from 'react'
import type { Game } from '../../../bridge/game.ts'
import { inMission, MENUS } from '../../../bridge/situation.ts'
import { late } from '../../late.ts'
import type { Part, Room, Settings, Windows } from '../../parts.ts'
import { createPeople, type People } from './people.ts'

/** `menu`: Multiplayer. */
const MULTIPLAYER = 4
const NO_PAGE =
  'The page for matches does not come. There may be a new version, so please load the page again, or look at the connection'

export interface Needs {
  game: Game
  windows: Windows
  room: Room
  /** For the name of the player. */
  settings: Pick<Settings, 'get'>
  /** Menus that nobody draws, see `createInterface`. */
  ownMenus: Set<number>
  /** Shows the player an error. */
  tell(error: Error): void
}
/** What the components get. */
export interface Given extends Pick<Needs, 'game' | 'room' | 'settings'> {
  people: People
  /** Back to the main menu. */
  onBack(): void
}

/** From here on the menu Multiplayer is ours. */
export function createMatchWindow(needs: Needs): Part {
  const { game, windows, room, settings, ownMenus, tell } = needs
  ownMenus.add(MULTIPLAYER)
  const people = createPeople(room)
  let shown: 'room' | 'talk' | undefined
  let close: (() => void) | undefined
  /** Both at once: during a match the server may get a new version, and has the old files no more. */
  const pages = late(() => Promise.all([import('./room.tsx'), import('./talk.tsx')]))
  const load = () => Promise.all([windows.react(), pages()])
  const onBack = () => void game.engine.call('menu_back_to_root')
  const given: Given = { game, room, settings, people, onBack }

  function wanted(): typeof shown {
    const { state } = room
    if (inMission(game)) return state === 'plays' ? 'talk' : undefined
    const { interface_state, menu } = game.globals
    const isHere = interface_state === MENUS && menu === MULTIPLAYER
    // The game has a picture of its own while it loads
    return isHere && state !== 'loads' && state !== 'plays' ? 'room' : undefined
  }
  async function open(what: 'room' | 'talk') {
    let gone = false
    close = () => void (gone = true)
    const loaded = await load().catch((error: unknown) => {
      if (gone) return
      tell(new Error(NO_PAGE, { cause: error }))
      if (what === 'talk') return
      room.leave()
      onBack()
    })
    if (gone || !loaded) return
    const [{ createElement }, [{ RoomPage }, { TalkLayer }]] = loaded
    const page: ComponentType<Given> = what === 'room' ? RoomPage : TalkLayer
    close = windows.add(`match ${what}`, () => createElement(page, given))
  }
  function look() {
    const now = wanted()
    if (now === shown) return
    close?.()
    close = undefined
    shown = now
    if (now) void open(now)
  }
  // Not only with the next tick: when a match begins, the next one comes after its files
  room.on(look)
  // So that nobody waits for it. If it does not come now, it is asked for once more
  load().catch(() => {})
  let left = ''
  return {
    mission: look,
    screen: look,
    tick() {
      look()
      // The engine does not see what the player does here, and would begin the Rolling Demo
      if (shown === 'room') game.globals.menu_idle_since = game.milliseconds
    },
    draw({ screen: { panel, scale, ratio } }) {
      if (shown !== 'talk') return
      const now = `${(panel * scale) / ratio}px`
      if (now === left) return
      left = now
      // The world begins there
      document.documentElement.style.setProperty('--world', left)
    },
  }
}
