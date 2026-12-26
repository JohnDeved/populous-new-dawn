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
  recordPath,
  resume,
  save,
  saveQuietly,
  STAR_MAP,
  statePath,
  TUTORIAL,
} from '../../game/save.ts'
import type { Files, Save, Saves } from '../parts.ts'
import type { Store } from './store.ts'

/** The folder with the original's saves. */
export class Folder {
  readonly files = new Map<string, Uint8Array>()
  /** For the option `writeFile` of `Game`. */
  readonly write = (path: string, content: Uint8Array | undefined): void =>
    void (content ? this.files.set(path, content.slice()) : this.files.delete(path))
}

export const [QUICK, AUTOMATIC] = [9, 10] as const
/** Places of the player. */
const OWN = 8
/** Texts of the language file. */
const [FAILED, QUICK_SAVE] = [228, 230]
/** Texts that stand for a name: of a save without one, of the quick save, of the automatic one. */
const [NO_NAME, QUICK_NAME, AUTOMATIC_NAME] = [284, 1183, 264]
/** Ticks that a note stays at the edge of the screen. */
const NOTE = 16
/** First byte of a save that is not packed. */
const OPEN = 0x7b

interface Needs {
  game: Game
  files: Pick<Files, 'load'>
  folder: Folder
  store: Promise<Store>
  /** Lets something else take the place of what is on, see app/flow.ts. */
  change(setUp: () => Promise<void>): unknown
  /** Something stands in memory, and it is whole. */
  ready(): boolean
}

type Content = Uint8Array<ArrayBuffer>
interface Place extends Save {
  content: Promise<Content>
}

export function createSaves(needs: Needs): Saves {
  const { game, files, folder, change, ready } = needs
  const { globals, rules } = game
  /** Their records are in `folder` too, where the menus read the names. */
  const places = new Map<number, Place>()
  /** If the browser keeps nothing, saves last as long as the page. */
  let store: Store | undefined
  /** We load now: the files are there. */
  let loads = false
  /** There is no time to pack it. */
  let hurry = false
  /** The browser knows that these shall stay. */
  let asked = false

  async function open() {
    store = await needs.store
    for (const [slot, content] of await store.all()) {
      try {
        await take(slot, content as Content)
      } catch (error) {
        // The place counts as empty
        console.error(`Saved game ${slot}:`, error)
      }
    }
  }

  function note(slot: number, record: Uint8Array, date: number, content: Promise<Content>) {
    folder.files.set(recordPath(slot), record.slice())
    const { name, mission } = describe(record)
    places.set(slot, { slot, name, mission, date, content })
  }

  /** A save comes from the browser or from a file. */
  async function take(slot: number, content: Content) {
    const saved = readSave(await unpack(content))
    note(slot, filesOf(saved).record, saved.date, Promise.resolve(content))
  }

  function put(slot: number, content: Content) {
    if (slot !== AUTOMATIC && !asked) {
      // Or the browser may throw saves away when it needs room. Some ask the player
      asked = true
      void navigator.storage?.persist?.()
    }
    store?.put(slot, content).catch((error: unknown) => {
      console.error(error)
      if (slot !== AUTOMATIC) say(QUICK_SAVE, FAILED)
    })
  }

  /** The rules have written the files of a place. */
  function keep(slot: number) {
    const record = folder.files.get(recordPath(slot))!
    // The star map after a mission is only in place 0
    const state = [slot, 0].map(place => folder.files.get(statePath(place, record))).find(Boolean)!
    forgetStates(slot, record)
    const saved = capture(game, state, record)
    const content = writeImage(saved)
    const packed = hurry ? Promise.resolve(content) : pack(content)
    note(slot, record, saved.date, packed)
    if (hurry) return put(slot, content)
    void packed.then(small => {
      // Unless it is not the newest any more
      if (places.get(slot)?.content === packed) put(slot, small)
    })
  }

  /**
   * The original also collects the states of the current game, as place 0, but never reads them. So
   * they are here only while it saves and loads.
   */
  function forgetStates(slot: number, record: Uint8Array) {
    for (const place of [0, slot]) folder.files.delete(statePath(place, record))
  }

  function remove(slot: number) {
    places.delete(slot)
    folder.files.delete(recordPath(slot))
    store?.remove(slot).catch(console.error)
  }

  function load(slot: number): boolean {
    const place = places.get(slot)
    if (!place) return false
    change(async () => {
      const saved = readSave(await unpack(await place.content))
      await files.load('core', place.mission ? `mission ${place.mission}` : 'levels')
      const { state, record } = filesOf(saved)
      folder.files.set(recordPath(slot), record.slice()).set(statePath(slot, record), state)
      loads = true
      try {
        resume(game, slot, saved)
      } finally {
        loads = false
        forgetStates(slot, record)
      }
    })
    return true
  }

  function say(what: number, how: number) {
    const words = `${game.text(what)}: ${game.text(how)}`
    rules.borrow(2 * words.length + 2, at => {
      for (let i = 0; i <= words.length; i++)
        rules.data.setUint16(at + 2 * i, words.charCodeAt(i) || 0, true)
      rules.call('show_status_text', at, NOTE, -1, 0)
    })
  }

  game.hooks.add('save_game', {
    after: ({ args: [slot], result }) => void (result && keep(slot!)),
  })
  game.hooks.add('load_game', {
    // The files of its mission may have to come first. Who asked gets the answer now
    replace: (original, slot) =>
      loads || !load(slot)
        ? original(slot)
        : describe(folder.files.get(recordPath(slot))!).screen === STAR_MAP
          ? 2
          : 1,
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
    slot === QUICK
      ? game.text(QUICK_NAME)
      : slot === AUTOMATIC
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
    auto(now = false) {
      if (!ready() || !canSave(game)) return
      hurry = now
      try {
        saveQuietly(game, AUTOMATIC)
      } finally {
        hurry = false
      }
    },
    async file(slot) {
      const content = await places.get(slot)?.content
      return content && new Blob([content[0] === OPEN ? await pack(content) : content])
    },
    async add(file) {
      const empty = Array.from({ length: OWN }, (_, i) => i + 1).find(slot => !places.has(slot))
      if (!empty) return undefined
      const content = new Uint8Array(await file.arrayBuffer())
      try {
        await take(empty, content)
      } catch (error) {
        console.error(error)
        return undefined
      }
      put(empty, content)
      return empty
    },
  }
}

async function through(content: Content, stream: ReadableWritablePair<Uint8Array, BufferSource>) {
  const changed = new Blob([content]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(changed as BodyInit).arrayBuffer())
}
const pack = (content: Content) => through(content, new CompressionStream('gzip'))
const unpack = async (content: Content) =>
  content[0] === OPEN ? content : through(content, new DecompressionStream('gzip'))
