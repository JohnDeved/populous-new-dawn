/**
 * Saved games, and the automatic one. The engine saves and loads with the original's functions
 * `save_game` and `load_game`, whoever calls them: a row of a menu, the message box, F8 and F9.
 * Their files are here in memory, and for good in the browser. bridge/save.ts says what is in a save.
 */
import type { Game } from '../../bridge/game.ts'
import { type SavedMods, writeImage } from '../../bridge/image.ts'
import { isOffered } from '../../bridge/levels.ts'
import {
  canSave,
  capture,
  describe,
  filesOf,
  isSingle,
  readSave,
  recordOf,
  recordPath,
  resume,
  save,
  type SavedGame,
  saveQuietly,
  statePath,
  winsOf,
  wonMissions,
} from '../../bridge/save.ts'
import {
  LOAD_MENU,
  LOST,
  PLAYING,
  SAVE_MENU,
  STAR_MAP,
  TUTORIAL,
  WON,
} from '../../bridge/situation.ts'
import type { Files, KeptGame, Save, Saves } from '../parts.ts'
import { type Content, OUTDATED, same, type Store } from './store.ts'

/** The folder with the original's saves. */
export class Folder {
  readonly files = new Map<string, Uint8Array>()
  /** For the option `writeFile` of `Game`. */
  readonly write = (path: string, content: Uint8Array | undefined): void =>
    void (content ? this.files.set(path, content.slice()) : this.files.delete(path))
}

/**
 * Behind the places of the player come those that tabs hold for themselves: a quick save, two
 * automatic ones, and so on, see engine/frontend/saves.cpp. Each open tab holds one for its quick
 * save, and one for the automatic saves of the game that runs there.
 */
const [OWN, LAST, EACH] = [8, 20, 3]
/** The first of each kind. */
export const [QUICK, AUTOMATIC] = [9, 10]
/** Texts of the language file. */
const [FAILED, QUICK_LOAD, QUICK_SAVE] = [228, 229, 230]
/** Texts that stand for a name: of a save without one, of the quick save, of the automatic one. */
const [NO_NAME, QUICK_NAME, AUTOMATIC_NAME] = [284, 1183, 264]
/** Ticks that a note stays at the edge of the screen. */
const NOTE = 16
/** First byte of a save that is not packed. */
const OPEN = 0x7b

const NOTHING_KEPT = 'This browser does not keep saved games. They are gone when the page closes'
const TOO_MANY =
  'The game is open in too many tabs for a quick save here. Please save with the menu'
const NO_AUTOMATIC =
  'All places for automatic saves are in use by other games. Please save this one yourself'
const ALL_FULL = 'All places are full. Please save over an old game'
/** So often the player hears that there is no automatic save, in milliseconds. */
const REMIND = 10 * 60_000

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
  /** What mods keep with a game. */
  mods?: {
    save(): SavedMods | undefined
    /** Says which of them are not on now, if any. */
    missing(saved: SavedMods | undefined): string | undefined
    load(saved: SavedMods | undefined): void
  }
}

interface Place extends Save, Origin {
  record: Uint8Array
  content: Promise<Content>
}
/** Which game it is. */
interface Origin {
  /** Made when a campaign or a single mission begins. All saves that come of it have the same. */
  campaign: string
  /** Where the game had its automatic saves. */
  home: number | undefined
}

export function createSaves(needs: Needs): Saves {
  const { game, files, folder, change, ready, tell, mods } = needs
  const { globals, engine } = game
  /** Their records are in `folder` too, where the menus read the names. */
  const places = new Map<number, Place>()
  /** What the browser has there, as far as we know, also if it cannot be read. */
  const kept = new Map<number, Content>()
  /** The same when the list on the screen was made. */
  let listed = new Map<number, Content>()
  /** How many saves are on their way to a place. */
  const coming = new Map<number, number>()
  /** Places that this tab holds, and those that another tab uses all the same. */
  const [held, lost] = [new Set<number>(), new Set<number>()]
  /** The one for our quick saves. */
  let quickPlace: number | undefined
  /** The game that runs, and when it was saved if it was loaded. */
  let origin: Origin = { campaign: newName(), home: undefined }
  let since = 0
  /** Its home is ours. */
  let holds = false
  /** The search for one. */
  let seeking: Promise<void> | undefined
  /** All that is on its way to the browser, and then the homes that we have left. */
  let writes: Promise<unknown> = Promise.resolve()
  /** The quick save there is one of this page. */
  let quick: Place | undefined
  /** What this page has saved or loaded last. */
  let latest: Place | undefined
  /** An error has brought us back to it. */
  let tried: Place | undefined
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
  /** When the player has heard why there is no automatic save. */
  let warned = -Infinity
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
      await claimQuick().catch(console.error)
      known = true
    }
  }

  async function hold(slot: number): Promise<boolean> {
    const isFree = !store || (await store.hold(slot))
    if (isFree) held.add(slot)
    return isFree
  }

  async function claimQuick() {
    for (let slot = QUICK; !quickPlace && slot <= LAST; slot += EACH)
      if (!lost.has(slot) && (await hold(slot))) quickPlace = slot
  }

  /** Another game runs now. `date`: when it was saved. */
  function begin(next: Origin, date = 0) {
    const { home } = origin
    origin = next
    since = date
    if (!holds || (home === next.home && goesOn(places.get(home!)))) return
    holds = false
    // The saves of the last one still arrive there
    writes = writes.then(() => {
      held.delete(home!)
      return store?.release(home!)
    })
  }
  const newGame = () => begin({ campaign: newName(), home: undefined })

  /** Without locks two tabs can have the same place. The one that notices leaves it. */
  function leave(slot: number) {
    if (!held.delete(slot)) return
    lost.add(slot)
    if (slot === quickPlace) quickPlace = undefined
    if (slot === origin.home) holds = false
  }
  const isOurs = (slot: number) => slot <= OWN || held.has(slot)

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
    if (known) await claimQuick()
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
    engine.call(menu === LOAD_MENU ? 'list_games_to_load' : 'list_games_to_save', item)
    for (let row = 0; row < list.count; row++) if (slotAt(row) === chosen) list.chosen = row
  }

  function note(given: Omit<Place, 'name' | 'mission'>): Place {
    const { slot } = given
    const record = given.record.slice()
    folder.files.set(recordPath(slot), record)
    const { name, mission } = describe(record)
    const place = { ...given, record, name, mission }
    places.set(slot, place)
    return place
  }
  function take(slot: number, saved: SavedGame, content: Content): Place {
    const { date, campaign = String(slot), home } = saved
    return note({
      slot,
      date,
      campaign,
      home: isAutomatic(slot) ? slot : home,
      record: filesOf(saved).record,
      content: Promise.resolve(content),
    })
  }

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
    if (isAutomatic(slot)) return void automatic().catch(warn)
    const to = slot <= OWN ? emptyPlace() : quickPlace
    if (!to) throw new Error(slot <= OWN ? ALL_FULL : TOO_MANY)
    const moved = note({ ...place, slot: to })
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

  /** The engine has written the files of a place. `isTaken`: see `put`. */
  function keep(slot: number, isTaken: boolean) {
    const record = folder.files.get(recordPath(slot))!
    // The star map after a mission is only in place 0
    const state = [slot, 0].map(place => folder.files.get(statePath(place, record))).find(Boolean)!
    forgetStates(slot, record)
    const own = mods?.save()
    const saved = { ...capture(game, state, record), ...origin, ...(own && { mods: own }) }
    const content = writeImage(saved)
    const place = note({ ...origin, slot, record, date: saved.date, content: pack(content) })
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
    writes = Promise.all([writes, put(slot, place, isTaken)])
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

  /** All missions that are won in this save are won in the game that runs too. */
  function goesOn(place: Place | undefined): place is Place {
    if (place?.campaign !== origin.campaign) return false
    const won = wonMissions(recordOf(game))
    return wonMissions(place.record).every(mission => won.includes(mission))
  }

  /**
   * Where the game that runs can have its automatic saves. If it comes from a save, that is where it
   * had them before, unless something newer is there: another tab has gone on. Else an empty place. If
   * there is none, an older save of the same campaign goes, or else one without won missions, or the
   * campaign that has come least far, if this one has come further. `taken`: by other tabs.
   */
  function automaticPlace(taken: ReadonlySet<number>): number | undefined {
    const home = places.get(origin.home!)
    if (home && !taken.has(home.slot) && home.date <= since && goesOn(home)) return home.slot
    const all = Array.from({ length: LAST }, (_, i) => i + 1)
      .filter(slot => isAutomatic(slot) && !taken.has(slot))
      .map(slot => {
        const place = places.get(slot)
        // One that this version cannot read goes last of those
        if (!place) return { slot, won: 0, rank: kept.has(slot) ? 2 : 0, date: Infinity }
        const { record, date } = place
        return { slot, won: winsOf(record), rank: isSingle(record) ? 1 : 2, date }
      })
      .toSorted((a, b) => a.won - b.won || a.rank - b.rank || a.date - b.date || a.slot - b.slot)
    const [first] = all
    if (!first || (!first.won && !first.rank)) return first?.slot
    const older = all.find(({ slot }) => goesOn(places.get(slot)))
    const isBehind = !first.won || first.won < winsOf(recordOf(game))
    return older?.slot ?? (isBehind ? first.slot : undefined)
  }

  /** Finds such a place and holds it, so that a save is quick when the page closes. */
  async function seek() {
    await opened
    await writes
    const taken = new Set(lost)
    while (!holds && canSave(game)) {
      const slot = automaticPlace(taken)
      if (!slot) return
      if (!(await hold(slot))) {
        taken.add(slot)
        continue
      }
      // The tab that had it before may have saved there
      await refresh().catch(console.error)
      if (automaticPlace(taken) === slot) {
        origin = { ...origin, home: slot }
        holds = true
      } else {
        held.delete(slot)
        await store?.release(slot)
      }
    }
  }
  const findHome = () => (seeking ??= seek().finally(() => (seeking = undefined)))

  /** `now`: the page may close at any moment. */
  async function automatic(now = false): Promise<void> {
    const isWhole = () => known && ready() && canSave(game)
    if (!isWhole()) return
    if (!holds) {
      await findHome()
      if (!isWhole()) return
      if (!holds) return warn(new Error(NO_AUTOMATIC))
    }
    hurry = now
    try {
      saveQuietly(game, origin.home!)
    } finally {
      hurry = false
    }
  }

  /** The game goes on, but the player should know that nothing is saved by itself. */
  function warn(error: unknown) {
    if (performance.now() - warned < REMIND) return
    warned = performance.now()
    tell(error)
  }

  function load(slot: number): boolean {
    const place = places.get(slot)
    if (place) go(place)
    return Boolean(place)
  }

  function go(place: Place): unknown {
    const { slot } = place
    latest = place
    const { interface_state: screen, interface_state_3: phase, session_flags } = globals
    const before = ready()
    return change(async () => {
      const saved = readSave(await unpack(await place.content))
      const { state, record } = filesOf(saved)
      const { level } = describe(record)
      const missing = mods?.missing(saved.mods)
      try {
        await files.load('core', level ? `mission ${level}` : 'levels')
      } catch (cause) {
        // Its mission may belong to one of them
        const error = missing ? new Error(missing, { cause }) : cause
        if (!before) throw error
        // What was on goes on. The engine has asked for the screen of the save by now
        engine.call('set_interface_state', screen, screen, 0, 0)
        engine.call('set_interface_state_3', phase)
        // The engine forgets the outcome when it loads
        globals.session_flags |= session_flags & (WON | LOST)
        if (screen !== PLAYING || missing) return tell(error)
        console.error(error)
        return say(QUICK_LOAD, FAILED)
      }
      folder.files.set(recordPath(slot), record.slice()).set(statePath(slot, record), state)
      loads = true
      try {
        resume(game, slot, saved)
        begin({ campaign: place.campaign, home: place.home }, place.date)
        mods?.load(saved.mods)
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
    engine.borrow(2 * words.length + 2, at => {
      engine.writeText(at, words)
      engine.call('show_status_text', at, NOTE, -1, 0)
    })
  }
  /** Two saves of the same mission that nobody has named look alike, so the list shows when they were made. */
  function addTimes(item: number) {
    const { entries, count } = game.view('menu_list', item)
    for (let row = 0; row < count; row++) {
      const at = entries + row * game.sizeOf('menu_entry')
      const slot = game.view('menu_entry', at).value
      const place = places.get(slot)
      if (slot <= QUICK || !place) continue
      // The engine names the mission by its number. Nobody knows that of a world of the expansion
      const words = isOffered(place.mission)
        ? game.words(at).replace(/\d+$/, game.levelTitle(place.mission))
        : game.words(at)
      engine.writeText(at, `${words}  ${timeOf(place.date)}`)
    }
  }

  /** The engine only knows one quick save: that of this page, or else the newest. */
  function lastQuick(): number {
    const all = list().filter(({ slot }) => isQuick(slot))
    const own = all.find(({ slot }) => places.get(slot) === quick)
    return (own ?? all.toSorted((a, b) => b.date - a.date)[0])?.slot ?? QUICK
  }

  game.hooks.add('save_game', {
    before(call) {
      if (call.args[0] !== QUICK) return
      // There are too many tabs
      if (known && !quickPlace) {
        call.skip = true
        tell(new Error(TOO_MANY))
        void claimQuick().catch(console.error)
      }
      call.args[0] = quickPlace ?? QUICK
    },
    after({ args: [slot], result }) {
      // The list that the player has seen may be old
      if (result) keep(slot!, typed && !same(kept.get(slot!), listed.get(slot!)))
    },
  })
  game.hooks.add('create_campaign_record', { after: newGame })
  game.hooks.add('start_single_level', { after: newGame })
  game.events.on('mission', () => void findHome().catch(console.error))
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
    globals.load_level_flags & TUTORIAL ? 0 : engine.call('save_game', QUICK)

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
    back() {
      const place = latest
      if (!place || place === tried) return undefined
      return () => {
        tried = place
        go(place)
      }
    },
    auto: now => automatic(now).catch(warn),
    async keep(): Promise<KeptGame | undefined> {
      await opened
      const before = latest
      await automatic()
      await writes
      const place = latest
      if (!place || place === before || kept.get(place.slot) !== (await place.content))
        return undefined
      return { slot: place.slot, campaign: place.campaign }
    },
    async goOn({ slot, campaign }) {
      await opened
      const place = places.get(slot)
      if (place?.campaign !== campaign) return false
      await go(place)
      return true
    },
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

const isQuick = (slot: number) => slot >= QUICK && (slot - QUICK) % EACH === 0
const isAutomatic = (slot: number) => slot > QUICK && !isQuick(slot)

const newName = () => Math.random().toString(36).slice(2)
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
