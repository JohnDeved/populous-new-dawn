/**
 * The windows of a match: the room in place of the original's menu Multiplayer, and the chat over the
 * world. The room itself is in app/match. Here is only decided what shows.
 */
import { createElement } from 'react'
import type { Game } from '../../../bridge/game.ts'
import { inMission, MENUS, MULTIPLAYER } from '../../../bridge/situation.ts'
import type { Mods, Part, Room, Settings, Windows } from '../../parts.ts'
import { createPeople, type People } from './people.ts'
import { RoomPage } from './room.tsx'
import { TalkLayer } from './talk.tsx'

export interface Needs {
  game: Game
  windows: Windows
  room: Room
  /** Code of the room that the address leads to, or `new` for a new one. */
  link: string
  /** For the name of the player. */
  settings: Pick<Settings, 'get'>
  mods: Pick<Mods, 'all'> & { rest(on: boolean): boolean }
}
/** What the components get. */
export interface Given extends Pick<Needs, 'game' | 'room' | 'settings'> {
  people: People
  /** The address of the page had a code that is none. */
  isWrong: boolean
  /** Mods run. Before a match the page is loaded again without them. */
  hasMods(): boolean
  /** Back to the main menu. */
  onBack(): void
}

/** The menu Multiplayer is ours. */
export function createMatchWindow(needs: Needs): Part {
  const { game, windows, room, settings, mods } = needs
  let { link } = needs
  let shown: 'room' | 'talk' | undefined
  let close: (() => void) | undefined
  let left = ''
  const given: Given = {
    game,
    room,
    settings,
    people: createPeople(room),
    isWrong: false,
    hasMods: () => mods.all.some(({ on }) => on),
    onBack() {
      leave()
      game.engine.call('menu_back_to_root')
    },
  }
  /** Out of the room and out of its address. The mods start again. */
  function leave() {
    room.leave()
    mods.rest(false)
  }

  function wanted(): typeof shown {
    const { state } = room
    if (inMission(game)) return state === 'plays' ? 'talk' : undefined
    const { interface_state, menu } = game.globals
    const isHere = interface_state === MENUS && menu === MULTIPLAYER
    // The game has a picture of its own while it loads
    return isHere && state !== 'loads' && state !== 'plays' ? 'room' : undefined
  }
  function look() {
    const now = wanted()
    if (now === shown) return
    close?.()
    close = undefined
    shown = now
    if (!now) return
    const code = link
    link = ''
    if (code === 'new') room.create()
    given.isWrong = Boolean(code) && code !== 'new' && !room.enter(code)
    const Page = now === 'room' ? RoomPage : TalkLayer
    close = windows.add(`match ${now}`, () => createElement(Page, given))
  }
  // Not only with the next tick: when a match begins, the next one comes after its files
  room.on(look)

  return {
    mission: look,
    screen: look,
    tick() {
      const last = shown
      look()
      // With Esc
      if (last === 'room' && !shown && room.state !== 'loads' && room.state !== 'plays') leave()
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
