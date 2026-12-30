/**
 * The windows of a match: the room in place of the original's menu Multiplayer, and the chat over the
 * world. The room itself is in app/match. Here is only decided what shows, and when its files come.
 */
import type { ComponentType } from 'react'
import type { Game } from '../../../bridge/game.ts'
import { inMission, MAIN_MENU, MENUS, MULTIPLAYER } from '../../../bridge/situation.ts'
import { late } from '../../late.ts'
import type { Mods, Part, Room, Settings, Windows } from '../../parts.ts'
import type { People } from './people.ts'

const NO_PAGE =
  'The page for matches could not be loaded. There may be a new version, so please load the page again, or look at the connection'
/** So long the player looks at the wall alone, in milliseconds. A phone has no Esc. */
const LASTS = 15_000
/** Row Multiplayer of the main menu. */
const ROW = 4

export interface Needs {
  game: Game
  windows: Windows
  /** Loads it with the first call. */
  openRoom(): Promise<Room>
  /** Code of the room that the address leads to, or `new` for a new one. Then the files come at once. */
  link: string
  /** For the name of the player. */
  settings: Pick<Settings, 'get'>
  mods: Pick<Mods, 'all'> & { rest(on: boolean): boolean }
  /** Out of the room and out of its address. The mods start again. */
  leave(): void
  /** Shows the player an error. */
  tell(error: Error): void
}
/** What the components get. */
export interface Given extends Pick<Needs, 'game' | 'settings'> {
  room: Room
  people: People
  /** Mods run. Before a match the page is loaded again without them. */
  hasMods(): boolean
  /** Back to the main menu. */
  onBack(): void
}

/** The menu Multiplayer is ours. Who never comes near it loads nothing for it. */
export function createMatchWindow(needs: Needs): Part & { readonly loads: boolean } {
  const { game, windows, openRoom, settings, mods, leave, tell } = needs
  let { link } = needs
  let room: Room | undefined
  let given: Given | undefined
  let shown: 'room' | 'talk' | undefined
  let close: (() => void) | undefined
  let loads = false
  /** All at once: during a match the server may get a new version, and has the old files no more. */
  const pages = late(() =>
    Promise.all([import('./room.tsx'), import('./talk.tsx'), import('./people.ts')])
  )
  const load = async () => {
    const [react, files] = await Promise.all([
      windows.react(),
      pages(),
      openRoom().then(one => (room = one)),
    ])
    return { ...react, files }
  }
  const inTime = () =>
    Promise.race([
      load(),
      new Promise<never>((_, fail) => setTimeout(fail, LASTS, new Error('It took too long'))),
    ])
  const goBack = () => game.engine.call('menu_back_to_root')
  function onBack() {
    leave()
    goBack()
  }

  function wanted(): typeof shown {
    const state = room?.state ?? 'none'
    if (inMission(game)) return state === 'plays' ? 'talk' : undefined
    const { interface_state, menu } = game.globals
    const isHere = interface_state === MENUS && menu === MULTIPLAYER
    // The game has a picture of its own while it loads
    return isHere && state !== 'loads' && state !== 'plays' ? 'room' : undefined
  }
  async function open(what: 'room' | 'talk') {
    let gone = false
    close = () => ((gone = true), (loads = false))
    loads = true
    const loaded = await inTime().catch((error: unknown) => {
      if (gone) return
      loads = false
      tell(new Error(NO_PAGE, { cause: error }))
      if (what === 'talk') return
      // The address keeps the room, for another try
      shown = undefined
      mods.rest(false)
      goBack()
    })
    if (gone || !loaded) return
    loads = false
    const [{ RoomPage }, { TalkLayer }, { createPeople }] = loaded.files
    if (!given) {
      const hasMods = () => mods.all.some(({ on }) => on)
      given = { game, room: room!, settings, people: createPeople(room!), hasMods, onBack }
      // Not only with the next tick: when a match begins, the next one comes after its files
      room!.on(look)
    }
    const [page, its]: [ComponentType<Given>, Given] = [
      what === 'room' ? RoomPage : TalkLayer,
      given,
    ]
    close = windows.add(`match ${what}`, () => loaded.createElement(page, its))
    if (link === 'new') room!.create()
    else if (link) room!.enter(link)
    link = ''
  }
  function look() {
    const now = wanted()
    if (now === shown) return
    close?.()
    close = undefined
    shown = now
    if (now) void open(now)
  }
  /** The pointer is on the row, or the keys have come to it. */
  function isNear(): boolean {
    const { interface_state, menu } = game.globals
    if (interface_state !== MENUS || menu !== MAIN_MENU) return false
    const { rows, chosen } = game.list('menus', 'menu')[MAIN_MENU]!
    const { item } = game.view('menu_row', rows + ROW * game.sizeOf('menu_row'))
    return chosen === ROW || game.view('menu_button', item).pointed !== 0
  }
  let near = link !== ''
  // So that nobody waits for it. If it does not come now, it is asked for once more
  if (near) load().catch(() => {})
  let left = ''
  return {
    get loads() {
      return loads
    },
    mission: look,
    screen: look,
    tick() {
      const last = shown
      look()
      // Esc, while the files still load
      if (last === 'room' && !shown && room?.state !== 'loads' && room?.state !== 'plays') {
        link = ''
        leave()
      }
      // The engine does not see what the player does here, and would begin the Rolling Demo
      if (shown === 'room') game.globals.menu_idle_since = game.milliseconds
      const was = near
      near = isNear()
      if (near && !was) load().catch(() => {})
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
