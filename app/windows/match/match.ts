/**
 * The windows of a match: the room in place of the original's menu Multiplayer, and the chat over the
 * world. The room itself is in app/match. Here is only decided what shows.
 */
import { createElement } from 'react'
import { addSmoke, addTab } from '../../../bridge/beacon.ts'
import type { Game } from '../../../bridge/game.ts'
import { inMission, MENUS, MULTIPLAYER } from '../../../bridge/situation.ts'
import type {
  Controls,
  Mods,
  Moment,
  Part,
  Picture,
  Room,
  Settings,
  Sound,
  Windows,
} from '../../parts.ts'
import { createPeople, type People } from './people.ts'
import { RoomPage } from './room.tsx'
import { TalkLayer } from './talk.tsx'

/** So long a place is shown, in milliseconds. */
const LASTS = 10_000
/** The sound of a new message. A tab has it too. */
const COMES = 0xe3

export interface Needs {
  game: Game
  windows: Windows
  room: Room
  /** Code of the room that the address leads to, or `new` for a new one. */
  link: string
  /** For the name of the player. */
  settings: Pick<Settings, 'get'>
  mods: Pick<Mods, 'all'> & { rest(on: boolean): boolean }
  controls: Pick<Controls, 'actions' | 'land'>
  picture: Pick<Picture, 'project' | 'pick'>
  sound: Pick<Sound, 'play'>
}
/** What lies over a match has to know. */
export interface Over extends Pick<Needs, 'picture'> {
  /** Called after each picture. */
  readonly drawn: Set<(moment: Moment) => void>
  /** Called by the key for the chat of the team. */
  readonly asks: Set<() => void>
}
/** What the components get. */
export interface Given extends Pick<Needs, 'game' | 'room' | 'settings'> {
  /** Only over a match. */
  over?: Over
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
  const { game, windows, room, settings, mods, controls, picture, sound } = needs
  const people = createPeople(room)
  const over: Over = { picture, drawn: new Set(), asks: new Set() }
  let { link } = needs
  let shown: 'room' | 'talk' | undefined
  let close: (() => void) | undefined
  let left = ''
  const given: Given = {
    game,
    room,
    settings,
    people,
    over,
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
  // The controls have their keys. Without a team they do nothing, or open the chat for all
  const { actions } = controls
  actions?.add('team chat', (_, down) => {
    if (down) for (const ask of over.asks) ask()
  })
  actions?.add('beacon', (_, down) => {
    const land = down && shown === 'talk' ? controls.land?.() : undefined
    if (land) room.show(land.x, land.y)
  })
  /** When the last place came that the team has shown. */
  let heard = -Infinity
  /** As in version 1.5 they are in the world of these players, and all others know nothing of it. */
  function showPlaces() {
    for (const { from, x, y, at } of room.beacons) {
      if (at <= heard) continue
      heard = at
      // No tick comes while the page is hidden. Afterwards these are no news
      const isOld = performance.now() - at > LASTS
      if (isOld || people.at(from)?.muted) continue
      addSmoke(game, from, x, y)
      if (from !== room.you && !addTab(game, from, x, y)) sound.play(COMES)
    }
  }
  // Not only with the next tick: when a match begins, the next one comes after its files
  room.on(look)

  return {
    mission: look,
    screen: look,
    tick() {
      const last = shown
      look()
      if (shown === 'talk') showPlaces()
      // With Esc
      if (last === 'room' && !shown && room.state !== 'loads' && room.state !== 'plays') leave()
      // The engine does not see what the player does here, and would begin the Rolling Demo
      if (shown === 'room') game.globals.menu_idle_since = game.milliseconds
    },
    draw(moment) {
      if (shown !== 'talk') return
      for (const tell of over.drawn) tell(moment)
      const { panel, scale, ratio } = moment.screen
      const now = `${(panel * scale) / ratio}px`
      if (now === left) return
      left = now
      // The world begins there
      document.documentElement.style.setProperty('--world', left)
    },
  }
}
