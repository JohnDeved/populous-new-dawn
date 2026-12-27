/**
 * Saved games, and the automatic one. The rules save and load with the original's functions
 * `save_game` and `load_game`, whoever calls them: a row of a menu, the message box, F8 and F9.
 * Their files are here in memory, and for good in the browser. game/save.ts says what is in a save.
 */
import type { Game } from '../../game/game.ts'
import { writeImage } from '../../game/image.ts'
import {
  canSave,
  capture,
  describe,
  filesOf,
  readSave,
  isSameGame,
  recordOf,
  recordPath,
  resume,
  save,
  type SavedGame,
  saveQuietly,
  statePath,
  wonMissions,
} from '../../game/save.ts'
import {
  LOAD_MENU,
  LOST,
  PLAYING,
  SAVE_MENU,
  STAR_MAP,
  TUTORIAL,
  WON,
} from '../../game/situation.ts'
import type { Files, Save, Saves } from '../parts.ts'
import { type Content, OUTDATED, same, type Store } from './store.ts'

/** The folder with the original's saves. */
export class Folder {
  readonly files = new Map<string, Uint8Array>()
  /** For the option `writeFile` of `Game`. */
  readonly write = (path: string, content: Uint8Array | undefined): void =>
    void (content ? this.files.set(path, content.slice()) : this.files.delete(path))
}

/**
 * Places of the first tab: the quick save and two automatic ones. Each other tab that is open has
 * its own three behind them, see `LAST_SHARED_PLACE` in original/raw/frontend/saves.h. So no tab
 * writes where another one does.
 */
export const QUICK = 9
export const AUTOMATIC = [10, 11] as const
const [TABS, EACH] = [4, 3]
/** Places of the player. */
const OWN = 8
/** Texts of the language file. */
const [FAILED, QUICK_LOAD, QUICK_SAVE] = [228, 229, 230]
/** Texts that stand for a name: of a save without one, of the quick save, of the automatic one. */
const [NO_NAME, QUICK_NAME, AUTOMATIC_NAME] = [284, 1183, 264]
/** Ticks that a note stays at the edge of the screen. */
const NOTE = 16
/** First byte of a save that is not packed. */
const OPEN = 0x7b

const NOTHING_KEPT = 'This browser does not keep saved games. They are gone when the page closes'
const TOO_MANY = 'The game is open in too many tabs. This one cannot save by itself'
const ALL_FULL = 'There is no free place to save. Please delete some old games'

interface Needs {
  game: Game
  files: Pick<Files, 'load'>
  folder: Folder
  store: Promise<Store>
  /** Lets something else take the place of what is on, see app/flow.ts. */
  change(setUp: () => Promise<void>): unknown
  /** Something stands in memory, and it is whole. */
  ready(): boolean
  /** Shows the player an error where the game has no line for it. */
  tell(error: unknown): void
}

interface Place extends Save {
  record: Uint8Array
  content: Promise<Content>
}

export function createSaves(needs: Needs): Saves {
  const { game, files, folder, change, ready, tell } = needs
  const { globals, rules } = game
  /** Their records are in `folder` too, where the menus read the names. */
  const places = new Map<number, Place>()
  /** What the browser has there, as far as we know, also if it cannot be read. */
  const kept = new Map<number, Content>()
  /** The same when the list on the screen was made. */
  let listed = new Map<number, Content>()
  /** How many saves are on their way to a place. */
  const coming = new Map<number, number>()
  /** Numbers of tabs whose places are ours, and of those that another tab uses all the same. */
  const [ours, lost]: [number[], Set<number>] = [[], new Set()]
  /** The quick save there is one of this page. */
  let quick: Place | undefined
  /** What this page has saved or loaded last. */
  let latest: Place | undefined
  /** If the browser keeps nothing, saves last as long as the page. */
  let store: Store | undefined
  /** We know what the browser has kept. */
  let known = false
  /** We load now: the files are there. */
  let loads = false
  /** There is no time to pack it. */
  let hurry = false
  /** The browser knows that these shall stay. */
  let asked = false
  /** The player knows why there is no automatic save. */
  let warned = false
  /** The player has chosen a row, and not simply the last quick save. */
  let picked = false
  /** He has typed the name for one. */
  let typed = false
  /** The last step of `inTurn`. */
  let work: Promise<unknown> = Promise.resolve()

  async function open() {
    try {
      store = await needs.store
      store.changed = () => void refresh().catch(console.error)
      store.replaced = () => {
        automatic(true)
        tell(new Error(OUTDATED))
      }
      await refresh()
    } finally {
      await claim().catch(console.error)
      known = true
    }
  }

  /** Three more places that no other tab uses. */
  async function claim(): Promise<boolean> {
    for (let tab = 0; tab < TABS; tab++) {
      if (ours.includes(tab) || lost.has(tab)) continue
      if (store && !(await store.hold(tab))) continue
      ours.push(tab)
      return true
    }
    return false
  }

  /** Without locks two tabs can have the same places. The one that notices leaves them. */
  function leave(slot: number) {
    const at = ours.indexOf(tabOf(slot))
    if (at >= 0) ours.splice(at, 1).forEach(tab => lost.add(tab))
  }
  const isOurs = (slot: number) => slot <= OWN || ours.includes(tabOf(slot))

  /** Other tabs save and delete too. */
  async function refresh() {
    // Between two of our writes, or an old answer would look like something new
    const news = await inTurn(async () => {
      const found = new Map<number, Place | undefined>()
      const now = await store?.all()
      for (const slot of now ? new Set([...kept.keys(), ...now.keys()]) : []) {
        const content = now!.get(slot)
        if (same(content, kept.get(slot))) continue
        // Later `put` finds out. But if the player saved there before we knew of anything, that counts
        const isLate = coming.has(slot)
        if (isLate && known) continue
        if (known && content && slot > OWN) leave(slot)
        if (content) kept.set(slot, content)
        else kept.delete(slot)
        if (!isLate) found.set(slot, places.get(slot))
      }
      return found
    })
    for (const [slot, before] of news) {
      const content = kept.get(slot)
      let saved: SavedGame | undefined
      try {
        saved = content && readSave(await unpack(content))
      } catch (error) {
        // The place counts as empty
        console.error(`Saved game ${slot}:`, error)
      }
      // The player may have saved there in the meantime
      if (places.get(slot) !== before) continue
      if (saved) take(slot, saved, content!)
      else forget(slot)
    }
    if (known && !ours.length) await claim()
    if (news.size) listAgain()
  }

  /** The list of saved games may be on the screen. While a name is typed it stays. */
  function listAgain() {
    const { menu, typed_text: types } = globals
    if ((menu !== LOAD_MENU && menu !== SAVE_MENU) || types || !ready()) return
    const { rows } = game.list('menus', 'menu')[menu]!
    const { item } = game.view('menu_row', rows + game.sizeOf('menu_row'))
    const list = game.view('menu_list', item)
    if (!list.entries) return
    const slotAt = (row: number) =>
      game.view('menu_entry', list.entries + row * game.sizeOf('menu_entry')).value
    const chosen = slotAt(list.chosen)
    rules.call(menu === LOAD_MENU ? 'list_games_to_load' : 'list_games_to_save', item)
    for (let row = 0; row < list.count; row++) if (slotAt(row) === chosen) list.chosen = row
  }

  function note(slot: number, record: Uint8Array, date: number, content: Promise<Content>): Place {
    const own = record.slice()
    folder.files.set(recordPath(slot), own)
    const { name, mission } = describe(own)
    const place = { slot, name, mission, date, content, record: own }
    places.set(slot, place)
    return place
  }
  const take = (slot: number, saved: SavedGame, content: Content) =>
    note(slot, filesOf(saved).record, saved.date, Promise.resolve(content))

  function forget(slot: number) {
    places.delete(slot)
    folder.files.delete(recordPath(slot))
  }

  /** One step after the other, for what reads or writes in the browser. */
  function inTurn<T>(step: () => Promise<T>): Promise<T> {
    const done = work.then(step)
    work = done.catch(() => {})
    return done
  }

  /**
   * Hands a save to the browser. If another tab has put something there that we did not know, that
   * stays, and ours goes to another place. `isTaken`: we know already.
   */
  async function put(slot: number, place: Place, isTaken = false): Promise<void> {
    const byItself = isAutomatic(slot)
    if (!byItself && !asked) {
      // Or the browser may throw saves away when it needs room. Some ask the player
      asked = true
      void navigator.storage?.persist?.()
    }
    coming.set(slot, (coming.get(slot) ?? 0) + 1)
    try {
      await opened
      const content = await place.content
      const done = await inTurn(async () => {
        // Unless it is not the newest any more
        if (places.get(slot) !== place) return true
        if (!store) throw new Error(NOTHING_KEPT)
        if (isTaken || !isOurs(slot)) return false
        if (!(await store.put(slot, content, kept.get(slot)))) return false
        kept.set(slot, content)
        return true
      }).finally(() => {
        const others = coming.get(slot)! - 1
        if (others) coming.set(slot, others)
        else coming.delete(slot)
      })
      if (!done) await move(slot, place)
    } catch (error) {
      console.error(error)
      if (byItself) warn(error)
      else if (globals.interface_state === PLAYING) say(QUICK_SAVE, FAILED)
      else tell(error)
    }
  }

  /** Another tab has saved something in this place. */
  async function move(slot: number, place: Place) {
    if (places.get(slot) === place) forget(slot)
    kept.delete(slot)
    if (slot > OWN) leave(slot)
    await refresh()
    if (isAutomatic(slot)) return automatic()
    const to = slot <= OWN ? emptyPlace() : ours.length && quickPlace()
    if (!to) throw new Error(ALL_FULL)
    const moved = note(to, place.record, place.date, place.content)
    if (quick === place) quick = moved
    if (latest === place) latest = moved
    listAgain()
    return put(to, moved)
  }

  /** Rather not one with something that this version cannot read. */
  function emptyPlace(): number | undefined {
    const empty = Array.from({ length: OWN }, (_, i) => i + 1).filter(slot => !places.has(slot))
    return empty.find(slot => !kept.has(slot)) ?? empty[0]
  }
  const quickPlace = () => QUICK + EACH * (ours[0] ?? 0)

  /** The rules have written the files of a place. `isTaken`: see `put`. */
  function keep(slot: number, isTaken: boolean) {
    const record = folder.files.get(recordPath(slot))!
    // The star map after a mission is only in place 0
    const state = [slot, 0].map(place => folder.files.get(statePath(place, record))).find(Boolean)!
    forgetStates(slot, record)
    const saved = capture(game, state, record)
    const content = writeImage(saved)
    const place = note(slot, record, saved.date, pack(content))
    latest = place
    if (isQuick(slot)) quick = place
    if (hurry && store) {
      const atOnce = store
        .put(slot, content, kept.get(slot), true)
        .then(done => void (done && kept.set(slot, content)))
        .catch(console.error)
      work = Promise.all([work, atOnce])
    }
    // If the page stays, the packed one takes its place
    void put(slot, place, isTaken)
  }

  /**
   * The original also collects the states of the current game, as place 0, but never reads them. So
   * they are here only while it saves and loads.
   */
  function forgetStates(slot: number, record: Uint8Array) {
    for (const place of [0, slot]) folder.files.delete(statePath(place, record))
  }

  function remove(slot: number) {
    // Our own save may still be on its way
    const before = coming.has(slot) ? undefined : kept.get(slot)
    forget(slot)
    // Not if another tab has saved there meanwhile
    const drop = async () => {
      const done = !store || (await store.put(slot, undefined, before ?? kept.get(slot)))
      if (done) kept.delete(slot)
      return done
    }
    opened
      .then(() => inTurn(drop))
      .then(done => (done ? undefined : refresh()))
      .catch(console.error)
  }

  /**
   * An automatic save takes the place of the one that this game goes on from: all missions that are
   * won there are won here too. If there is none, it takes an empty place or one without won
   * missions. So neither a new campaign nor a single mission costs an old campaign. `last`: there
   * are no more places, so the one of a campaign that has not come as far goes too.
   */
  function automaticPlace(last: boolean): number | undefined {
    const now = recordOf(game)
    const won = wonMissions(now)
    const all = ours
      .flatMap(tab => AUTOMATIC.map(slot => slot + EACH * tab))
      .map(slot => {
        const record = folder.files.get(recordPath(slot))
        const before = record ? wonMissions(record) : []
        const goesOn = record !== undefined && isSameGame(record, now)
        // One that this version cannot read goes after the empty ones and the older ones
        const date = places.get(slot)?.date ?? (kept.has(slot) ? Infinity : 0)
        return { slot, goesOn, won: before, date }
      })
      .toSorted((a, b) => a.won.length - b.won.length || a.date - b.date || a.slot - b.slot)
    const from = all.findLast(
      place => place.goesOn && place.won.every(mission => won.includes(mission))
    )
    const [first] = all
    const isFree = first && first.won.length < (last ? won.length : 1)
    return (from ?? (isFree ? first : undefined))?.slot
  }

  /** `now`: the page may close at any moment. */
  function automatic(now = false, last = false) {
    if (!known || !ready() || !canSave(game)) return
    const slot = automaticPlace(last)
    if (!slot) {
      if (last) return warn(new Error(ours.length ? ALL_FULL : TOO_MANY))
      return void claim().then(more => automatic(now, !more), warn)
    }
    hurry = now
    try {
      saveQuietly(game, slot)
    } finally {
      hurry = false
    }
  }

  /** The game goes on, but the player should know that nothing is saved by itself. */
  function warn(error: unknown) {
    if (!warned) tell(error)
    warned = true
  }

  function load(slot: number): boolean {
    const place = places.get(slot)
    if (place) go(place)
    return Boolean(place)
  }

  function go(place: Place) {
    const { slot } = place
    latest = place
    const { interface_state: screen, interface_state_3: phase, session_flags } = globals
    const before = ready()
    change(async () => {
      const saved = readSave(await unpack(await place.content))
      const { state, record } = filesOf(saved)
      const { level } = describe(record)
      try {
        await files.load('core', level ? `mission ${level}` : 'levels')
      } catch (error) {
        if (!before) throw error
        // What was on goes on. The rules have asked for the screen of the save by now
        rules.call('set_interface_state', screen, screen, 0, 0)
        rules.call('set_interface_state_3', phase)
        // The rules forget the outcome when they load
        globals.session_flags |= session_flags & (WON | LOST)
        if (screen !== PLAYING) return tell(error)
        console.error(error)
        return say(QUICK_LOAD, FAILED)
      }
      folder.files.set(recordPath(slot), record.slice()).set(statePath(slot, record), state)
      loads = true
      try {
        resume(game, slot, saved)
      } finally {
        loads = false
        forgetStates(slot, record)
        // Another one can be there now, or none
        const now = places.get(slot)
        if (!now) folder.files.delete(recordPath(slot))
        else if (now !== place) folder.files.set(recordPath(slot), now.record)
      }
    })
  }

  function say(what: number, how: number) {
    const words = `${game.text(what)}: ${game.text(how)}`
    rules.borrow(2 * words.length + 2, at => {
      write(at, words)
      rules.call('show_status_text', at, NOTE, -1, 0)
    })
  }
  function write(at: number, words: string) {
    for (let i = 0; i <= words.length; i++)
      rules.data.setUint16(at + 2 * i, words.charCodeAt(i) || 0, true)
  }

  /** Two saves of the same mission that nobody has named look alike, so the list shows when they were made. */
  function addTimes(item: number) {
    const { entries, count } = game.view('menu_list', item)
    for (let row = 0; row < count; row++) {
      const at = entries + row * game.sizeOf('menu_entry')
      const slot = game.view('menu_entry', at).value
      const place = places.get(slot)
      if (slot > QUICK && place) write(at, `${game.words(at)}  ${timeOf(place.date)}`)
    }
  }

  /** The rules only know one quick save: that of this page, or else the newest. */
  function lastQuick(): number {
    const all = list().filter(({ slot }) => isQuick(slot))
    const own = all.find(({ slot }) => places.get(slot) === quick)
    return (own ?? all.toSorted((a, b) => b.date - a.date)[0])?.slot ?? QUICK
  }

  game.hooks.add('save_game', {
    before(call) {
      if (call.args[0] !== QUICK) return
      // There are too many tabs
      if (known && !ours.length) {
        call.skip = true
        tell(new Error(TOO_MANY))
      }
      call.args[0] = quickPlace()
    },
    after({ args: [slot], result }) {
      // The list that the player has seen may be old
      if (result) keep(slot!, typed && !same(kept.get(slot!), listed.get(slot!)))
    },
  })
  game.hooks.add('list_saves', {
    after({ args: [list] }) {
      listed = new Map(kept)
      addTimes(list!)
    },
  })
  game.hooks.add('name_typed', {
    before: () => void (typed = true),
    after: () => void (typed = false),
  })
  game.hooks.add('load_picked_game', {
    before: () => void (picked = true),
    after: () => void (picked = false),
  })
  game.hooks.add('load_game', {
    // The files of its mission may have to come first. Who asked gets the answer now
    replace(original, wanted) {
      const slot = wanted === QUICK && !picked && !loads ? lastQuick() : wanted
      if (loads || !load(slot)) return original(slot)
      return describe(folder.files.get(recordPath(slot))!).screen === STAR_MAP ? 2 : 1
    },
  })
  game.hooks.add('delete_save_levels', {
    after({ args: [slot] }) {
      // The record has gone before: the player has deleted this save
      if (places.has(slot!) && !folder.files.has(recordPath(slot!))) remove(slot!)
    },
  })
  // Button Save of a message box. The original writes a file here that it never reads
  game.answers.write_gam0_dat_ver = () =>
    globals.load_level_flags & TUTORIAL ? 0 : rules.call('save_game', QUICK)

  const opened = open().catch(console.error)
  // As the original's list shows it
  const nameOf = ({ slot, name }: Place) =>
    isQuick(slot)
      ? game.text(QUICK_NAME)
      : isAutomatic(slot)
        ? game.text(AUTOMATIC_NAME)
        : name || game.text(NO_NAME)
  const list = () =>
    [...places.values()]
      .map(place => ({ ...place, name: nameOf(place) }))
      .toSorted((a, b) => a.slot - b.slot)

  return {
    opened,
    list,
    newest: () => list().reduce((a, b) => (b.date > a.date ? b : a), list()[0]!),
    save: (slot, name) => ready() && canSave(game) && save(game, slot, name),
    load,
    remove,
    goBack() {
      if (latest) go(latest)
      return Boolean(latest)
    },
    auto: now => automatic(now),
    async file(slot) {
      const content = await places.get(slot)?.content
      return content && new Blob([content[0] === OPEN ? await pack(content) : content])
    },
    async add(file) {
      await opened
      const empty = emptyPlace()
      if (!empty) return undefined
      const content = new Uint8Array(await file.arrayBuffer())
      try {
        const saved = readSave(await unpack(content))
        void put(empty, take(empty, saved, content))
      } catch (error) {
        console.error(error)
        return undefined
      }
      return empty
    },
  }
}

const tabOf = (slot: number) => Math.floor((slot - QUICK) / EACH)
const isQuick = (slot: number) => slot >= QUICK && (slot - QUICK) % EACH === 0
const isAutomatic = (slot: number) => slot > QUICK && !isQuick(slot)

/** With the day, if it is not today: 14:05 or 12-27 14:05. */
function timeOf(date: number): string {
  const at = new Date(date)
  const [month, day, hour, minute] = [
    at.getMonth() + 1,
    at.getDate(),
    at.getHours(),
    at.getMinutes(),
  ].map(part => String(part).padStart(2, '0'))
  const isToday = at.toDateString() === new Date().toDateString()
  return `${isToday ? '' : `${month}-${day} `}${hour}:${minute}`
}

async function through(content: Content, stream: ReadableWritablePair<Uint8Array, BufferSource>) {
  const changed = new Blob([content]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(changed as BodyInit).arrayBuffer())
}
const pack = (content: Content) => through(content, new CompressionStream('gzip'))
const unpack = async (content: Content) =>
  content[0] === OPEN ? content : through(content, new DecompressionStream('gzip'))
