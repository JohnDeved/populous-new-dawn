/**
 * A new version of the game, and files that are not there: what the card says and does. The page never loads itself
 * again. Only a click does it, and only if the server has another page by then.
 */
import type { Game } from '../../../bridge/game.ts'
import { canSave } from '../../../bridge/save.ts'
import {
  CLOSING_IN,
  inMission,
  isMenuOpen,
  MENUS,
  showsOptions,
  STAR_MAP,
  TITLE_PAGE,
} from '../../../bridge/situation.ts'
import { isFull, setFull } from '../../full-screen.ts'
import type { Art, KeptGame, RoomUpdate, Saves } from '../../parts.ts'
import { dress } from '../parts/art.ts'
import { createCard, type Words } from './card.ts'
import { createSite } from './site.ts'

interface Needs {
  game: Game
  saves: Pick<Saves, 'keep' | 'goOn'>
  art: Art
  /** No film plays, nothing loads, and he is in no room for a match. */
  isCalm(): boolean
  /** He waits in a room. That has its own place for the words, see `inRoom`. */
  waits(): boolean
  /** Tells the room that he updates now, or that nothing came of it. */
  updates(on: boolean): void
  /** Opens the main menu. */
  menu(): Promise<void>
}

/** What a page leaves for the one after it. The browser gives it back only when the same tab loads again. */
interface Left {
  from: string
  /** There was a newer version, so it should be here now. */
  isNew: boolean
  /** The game that ran. */
  kept?: KeptGame | undefined
  /** The player was in the menus or in a game. Else the page begins as its address says, such as in a room. */
  begun: boolean
  /** The page filled the screen. */
  full: boolean
}
/** Its name there. */
const PLACE = 'update'

const TITLE = 'New version'
const [WAIT, STAY] = ['It takes a few seconds.', 'Your saved games stay.']
const IN_ROOM = { title: TITLE, text: 'You keep your place, the room stays open' }
const [UPDATE, LATER, AGAIN, BACK] = ['Update', 'Later', 'Try again', 'Back']
const ARRIVES: Words = {
  title: TITLE,
  text: 'It is just arriving. The game goes on by itself, in a minute or two.',
  moves: true,
  over: true,
}
/** In milliseconds: how often it looks what the player does, and how long a save or a new page may take. */
const [LOOK, SAVES, LOADS] = [100, 5000, 15_000]

export type Update = ReturnType<typeof createUpdate>

/** `own`: this version. */
export function createUpdate(own: Parameters<typeof createSite>[0]) {
  const card = createCard()
  const site = createSite(own)
  const state = history.state as Record<string, unknown> | null
  const left = state?.[PLACE] as Left | undefined
  /** The player has asked for the new version, and this is still the old one. */
  const isStill = left?.isNew && left.from === own.name
  let needs: Needs | undefined
  /** `wasGood`: it was a good moment to look for a new version. */
  let [arrives, isLater, wasGood] = [false, false, false]
  /** The player has asked for another page. `loads`: it is on its way. `waits`: he did so in a room. */
  let asked: { loads: boolean; waits: boolean } | undefined
  /** A file did not come. `again`: nothing goes on without it, and this tries it once more. */
  let gone: { again: (() => void) | undefined } | undefined
  /** What came of the last click. */
  let note: Words | undefined

  const later = [
    LATER,
    () => {
      isLater = true
      gone = note = undefined
    },
  ] as const
  const updates = (name = UPDATE, evenSo = false) => [name, () => void update(evenSo)] as const

  /** There is a game to go on with. */
  const runs = () => needs !== undefined && needs.isCalm() && canSave(needs.game)
  /** In a menu, and never while somebody plays. What cannot be saved, such as the tutorial, shall not end by this. */
  function isMenu(): boolean {
    if (!needs?.isCalm()) return false
    const { game } = needs
    const { interface_state: screen, menu, star_map_flags } = game.globals
    if (screen === MENUS) return menu !== TITLE_PAGE
    if (screen === STAR_MAP) return !(star_map_flags & CLOSING_IN)
    return inMission(game) && isMenuOpen(game) && canSave(game)
  }

  function words(isOpen: boolean): Words | undefined {
    const { isOld, isReady } = site
    const waits = Boolean(gone?.again)
    if (!waits && !arrives) {
      if (needs?.waits()) return undefined
      // Who is out of the room reads why
      if (!isOpen || asked?.waits) takeBack()
    }
    if (asked) return { title: TITLE, text: WAIT, moves: true, over: waits }
    if (note && !(note === STILL && isReady)) return { ...note, over: waits }
    const old = {
      title: TITLE,
      text: `A file of this old version is gone. ${runs() ? 'Your game goes on after the update.' : STAY}`,
      over: true,
    }
    if (gone && (waits || isOpen)) {
      if (isOld) return { ...old, buttons: waits ? [updates()] : [later, updates()] }
      const { again } = gone
      return {
        title: 'A file is missing',
        text: `It did not come. ${!again && runs() ? 'The page loads again, and your game goes on.' : STAY}`,
        buttons: again ? [[AGAIN, again]] : [later, updates(AGAIN)],
        over: true,
      }
    }
    // A phone has no Esc
    const back = needs && showsOptions(needs.game) ? [[BACK, leaveOptions] as const] : []
    if (arrives)
      return isReady ? { ...old, buttons: [...back, updates()] } : { ...ARRIVES, buttons: back }
    if (!isOpen || !(isReady || isStill) || document.querySelector('.pop-over')) return undefined
    if (isLater) return { title: TITLE, buttons: [[TITLE, () => void (isLater = false)]] }
    if (!isReady) return STILL
    const text = runs()
      ? 'Your game is saved, and goes on right here after the update.'
      : `${WAIT} ${STAY}`
    return { title: TITLE, text, buttons: [later, updates()] }
  }
  const leaveOptions = () => void needs!.game.engine.call('menu_back_to_root')
  /** Whoever has left the menu or the room does something else. So nothing covers that, and the page stays. */
  function takeBack() {
    note = undefined
    if (!asked) return
    if (asked.loads) {
      stop()
      leave()
    }
    asked = undefined
    needs?.updates(false)
  }
  const STILL: Words = {
    title: TITLE,
    text: 'It has not come yet. This is still the old one.',
    buttons: [later, updates(AGAIN)],
  }

  const NO_LINE: Words = {
    title: 'No connection',
    text: 'The new version does not come now. Nothing is lost.',
    buttons: [later, updates(AGAIN)],
  }

  /** The same for a room, whose button is the last one. `isOld`: somebody there has a newer version. */
  function inRoom(isOld: boolean): RoomUpdate | undefined {
    if (asked) return { title: TITLE, text: WAIT }
    const isKnown = site.isOtherGame && (site.isReady || isStill || note !== undefined)
    if (!isOld && !isKnown) return undefined
    const { title, text, buttons } =
      (note === STILL && site.isReady ? undefined : note) ??
      (isStill && !site.isReady ? STILL : { ...IN_ROOM, buttons: [updates()] })
    return { title, text: text!, button: buttons!.at(-1)! }
  }

  function show() {
    const isOpen = isMenu()
    const isGood = isOpen || Boolean(needs?.waits())
    if (isGood && !wasGood) site.soon()
    wasGood = isGood
    const now = words(isOpen)
    const place = needs && {
      above: inMission(needs.game),
      top: needs.game.globals.interface_state === STAR_MAP,
    }
    card(now && { ...now, ...place }, () => needs !== undefined && dress(needs.art).renew())
  }
  setInterval(show, LOOK)

  /** Keeps the game that runs, and loads the page. `evenSo`: also if the game cannot be kept. */
  async function update(evenSo: boolean) {
    if (asked) return
    const click = { loads: false, waits: Boolean(needs?.waits()) }
    asked = click
    if (click.waits) needs!.updates(true)
    /** He may have left the menu just now. */
    const counts = () => {
      show()
      return click === asked
    }
    const said = await prepare(evenSo, counts).catch(() => NO_LINE)
    if (!said || !counts()) return
    if ('from' in said) {
      leave(said)
      click.loads = true
      location.reload()
      await pause(LOADS)
      if (click !== asked) return
      takeBack()
      note = NO_LINE
      return
    }
    note = said
    asked = undefined
    needs?.updates(false)
  }
  /** What to leave for the new page, or why it does not come. Nothing: the click does not count any more. */
  async function prepare(
    evenSo: boolean,
    counts: () => boolean
  ): Promise<Left | Words | undefined> {
    // Without a new version it is enough for a missing file that a page comes at all
    const isNew = site.isOld || !gone || Boolean(needs?.waits())
    const isOther = await site.isOther()
    if (!counts()) return undefined
    if (!isOther && isNew) return STILL
    const isGame = runs()
    const kept = isGame
      ? await Promise.race([needs!.saves.keep(), pause(SAVES).then(() => undefined)])
      : undefined
    if (isGame && !kept && !evenSo)
      return {
        title: TITLE,
        text: 'This browser cannot keep your game, so it would be lost.',
        buttons: [later, updates('Update anyway', true)],
      }
    const begun = needs !== undefined && !new URL(location.href).searchParams.has('match')
    return { from: own.name, isNew, kept, begun, full: isFull() }
  }
  function leave(what?: Left) {
    history.replaceState({ ...(history.state as object | null), [PLACE]: what }, '')
  }
  if (left && !left.begun) leave()
  if (left?.full) fillAgain()

  return {
    /** Fails if the page could not be loaded now. */
    reach: async () => void (await site.fetchPage()),
    inRoom,
    /** The player waits for a file that is not there yet. */
    set arrives(now: boolean) {
      arrives = now
    },
    /** A file did not come after all of its time. `again` as above. */
    fail(again?: () => void) {
      gone = { again }
      void site.look()
    },
    /** What waited goes on. */
    goOn() {
      if (gone?.again) gone = undefined
    },
    /** The game is there. `watches`: from now on it looks for new versions. */
    join(given: Needs, watches: boolean) {
      needs = given
      if (watches) site.watch(isStill)
    },
    /** The player has updated the page, so it does not begin as its address says. */
    comesBack: left?.begun === true,
    /** He is where he was. A mission waits in its menu. */
    async comeBack() {
      const { game, saves, menu, isCalm } = needs!
      leave()
      if (left?.kept && (await saves.goOn(left.kept))) {
        if (isCalm() && inMission(game)) game.engine.call('open_pause_menu')
        return
      }
      await menu()
      // Only now, because outside of a menu every note is taken back
      if (left?.kept)
        note = {
          title: 'Your game',
          text: 'It did not come back by itself. Please look into Load Game.',
          buttons: [['Good', () => void (note = undefined)]],
        }
    },
  }
}

/** Browsers give the full screen only in the moment of a click or a key. */
function fillAgain() {
  const events = ['pointerup', 'keyup']
  const fill = async () => {
    if (!isFull()) await setFull(true)
    if (!isFull()) return
    for (const event of events) removeEventListener(event, fill, true)
  }
  for (const event of events) addEventListener(event, fill, true)
}
const pause = (time: number) => new Promise<void>(done => setTimeout(done, time))
