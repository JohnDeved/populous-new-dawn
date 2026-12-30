/**
 * The mods: which there are, which of them run, and in which order. Without one that is on this reads one
 * entry of the browser, and that is all. See app/docs/mods.md.
 */
import type { Mod } from '../../bridge/game.ts'
import type { SavedMods } from '../../bridge/image.ts'
import type { Api, ModInfo, Mods, ModState, Part } from '../parts.ts'
import type { Needs } from './api.ts'
import { MAIN, order, readInfo } from './order.ts'
import type { Files } from './source.ts'

/** Where the browser keeps which are on: `true`, or why one is off. */
const PLACE = 'mods'
/** There while mods start. A loop that never ends leaves it behind. The tab holds a lock of this name. */
const STARTS = 'mods start'
const NONE = 'There are no mods in a match. Leave it first, and go back to the main menu'
/** Seconds that the program of a mod has until it is ready. Nothing else goes on until then. */
const LIMIT = 20

interface One extends ModState {
  /** Its files. Of a mod of the page only their names are known at first. */
  files(): Promise<Files>
  mod?: Mod | undefined
}

export interface AllMods extends Mods {
  /** For app/flow.ts, around the start of the program. */
  readonly around: { files(): Promise<void>; run(): Promise<void> }
  readonly part: Part
  /** Names of those that run. */
  readonly running: readonly string[]
  /** Some shall run from the start on. */
  readonly wanted: boolean
  /**
   * All players of a match need the same game, so mods rest until `rest(false)`. False: one runs, has run or
   * starts in this visit, and may have left something behind. Then the page has to be loaded again.
   */
  rest(on: boolean): boolean
  /** For a saved game. */
  save(): SavedMods | undefined
  /** Says which mods of a saved game do not run now, if any. */
  missing(saved: SavedMods | undefined): string | undefined
  load(saved: SavedMods | undefined): void
}

interface More extends Needs {
  /** A file next to the page. Its error has `missing: false` if only the line is bad. */
  fetched(path: string): Promise<Uint8Array>
  /** Names of mods to run in this visit. Nothing: those that the player has switched on. */
  only: readonly string[] | undefined
  /** The page was opened for a match. */
  rests: boolean
  /** Whether the player wants this mod, which comes from somewhere else. */
  ask(info: ModInfo, from: string, hasCode: boolean): Promise<boolean>
  /** Shows the player an error, and writes it to the console. */
  tell(error: unknown): void
}

export function createMods(needs: More): AllMods {
  const { game, files, only, tell } = needs
  let all: readonly One[] = []
  const listeners = new Set<() => void>()
  /** The engine has started, so the code of a mod can run. */
  let started = false
  let looked: Promise<void> | undefined
  /** One change after the other. */
  let work = Promise.resolve()
  /** What each keeps with the game that runs, and what a loaded game has brought. */
  let saved: Record<string, Record<string, unknown>> = {}
  let brought: typeof saved | undefined
  let { rests } = needs
  /** One has run in this visit, or is on its way to. */
  let used = false

  const told = () => {
    // Another list, so that React sees it
    all = [...all]
    listeners.forEach(listener => listener())
  }
  const wants = () =>
    only ?? Object.entries(kept()).flatMap(([id, on]) => (on === true ? [id] : []))
  let wanted = rests ? [] : wants()

  const look = () => (looked ??= find().catch(fail => ((looked = undefined), Promise.reject(fail))))
  async function find() {
    const state = kept()
    const add = (info: ModInfo, added: boolean, own: One['files']) => {
      const { id, missions = {} } = info
      const on = wanted.includes(id)
      const why = state[id]
      all = [
        // The player's own one takes the place of the page's
        ...all.filter(one => one.info.id !== id),
        {
          info,
          on,
          runs: false,
          added,
          missions: { ...missions },
          files: own,
          ...(typeof why === 'string' && !on && { problem: why }),
        },
      ]
    }
    const list = new TextDecoder().decode(await needs.fetched('mods/index.json'))
    const listed = JSON.parse(list) as Record<string, { info: unknown; files: string[] }>
    for (const [folder, { info, files: names }] of Object.entries(listed)) {
      const own = async () => {
        const contents = names.map(
          async name => [name, await needs.fetched(`mods/${folder}/${name}`)] as const
        )
        return new Map(await Promise.all(contents))
      }
      try {
        add(readInfo(info), false, own)
      } catch (error) {
        tell(because(`mods/${folder}`, error))
      }
    }
    try {
      const { filesOf, infos } = await import('./store.ts')
      for (const info of await infos()) add(info, true, () => filesOf(info.id))
    } catch (error) {
      // The browser keeps nothing
      game.complain(error, 'mods')
    }
    told()
  }

  /** Lets run what shall run, and nothing else. */
  async function settle() {
    const { sorted, problems } = order(all.filter(({ on }) => on).map(({ info }) => info))
    const shall = sorted.map(info => all.find(one => one.info === info)!)
    for (const one of all.toReversed()) {
      const problem = problems.get(one.info.id)
      if (problem) one.problem = problem
      if (one.mod && !shall.includes(one)) stop(one)
    }
    for (const one of shall) if (!one.mod) await prepare(one)
    if (started) for (const one of shall) if (!one.runs) await run(one)
    told()
  }
  const settled = () => (work = work.then(settle).catch(error => game.complain(error, 'mods')))

  /** It cannot run, now or any more. */
  function end(one: One, what: string, error: unknown) {
    stop(one)
    one.on = false
    one.problem = because(what, error).message
    // With a better line it may start the next time
    if (!only && (error as { missing?: boolean } | undefined)?.missing !== false)
      keep(one.info.id, one.problem)
    tell(because(`${one.info.name}: ${what}`, error))
    // Others may need it
    void settled()
  }

  /** The files of a mod take the places of those of the game, also of those that the program starts with. */
  async function prepare(one: One) {
    const { info } = one
    used = true
    delete one.problem
    try {
      const own = await one.files()
      const { ownLevels, guardRecord } = await import('./level.ts')
      // Somebody has switched it off or taken it away
      if (!one.on) return
      const mod = game.mod(info.name, error =>
        end(one, 'switched off after three errors, the last one', error)
      )
      one.mod = mod
      one.files = async () => own
      const replaced = [...own].filter(([path]) => path.startsWith('files/'))
      for (const [path, content] of replaced)
        mod.keep(files.set(path.slice('files/'.length).toLowerCase(), content))
      if (ownLevels(replaced.map(([path]) => path.slice('files/'.length).toLowerCase())).length)
        guardRecord(game).forEach(undo => mod.keep(undo))
    } catch (error) {
      if (one.on) end(one, 'did not start', error)
    }
  }

  async function run(one: One) {
    const { info, mod } = one
    // It has failed before
    if (!mod) return
    try {
      const own = await one.files()
      const main = info.main ?? (own.has(MAIN) ? MAIN : undefined)
      if (main) {
        const { createApi } = await import('./api.ts')
        const start = async () => {
          const code = await load(one, main, own.get(main))
          if (typeof code.default !== 'function') throw new Error(`${main} exports no function`)
          if (one.mod !== mod) return
          const its = { info, mod, files: own, saved: savedBy(info.id), mission }
          await code.default(createApi(needs, its))
        }
        await inTime(mod, start())
      }
      one.runs = one.mod === mod
    } catch (error) {
      // It has gone meanwhile: switched off, taken away, replaced, or after three errors
      if (one.mod === mod) end(one, 'did not start', error)
    }
    function mission(number: number, name: string) {
      one.missions = { ...one.missions, [number]: name }
      return () => {
        const { [number]: _, ...others } = one.missions
        one.missions = others
      }
    }
  }

  const savedBy = (id: string) => ({
    get: (name: string) => saved[id]?.[name],
    set(name: string, value: unknown) {
      ;(saved[id] ??= {})[name] = value
    },
  })

  function missing(given: SavedMods = {}): string | undefined {
    const names = Object.entries(given)
      .filter(([id]) => !all.some(one => one.info.id === id && one.runs))
      .map(([, { name, version }]) => `${name} ${version}`)
    return names.length
      ? `This game was saved with mods that are not on now: ${names.join(', ')}`
      : undefined
  }

  let starts = false
  let finish: (() => void) | undefined
  /** Marks a start. False: the last one never came to its end. */
  async function canStart(): Promise<boolean> {
    const isFirst = await new Promise<boolean>(answer => {
      const hold = (lock: Lock | null) => {
        answer(lock !== null)
        return lock && new Promise<void>(done => (finish = done))
      }
      // The browser has none for a page without https
      if (!navigator.locks) return answer(true)
      navigator.locks.request(STARTS, { ifAvailable: true }, hold).catch(() => answer(true))
    })
    // Another tab starts right now, and the mark is its own
    if (!isFirst) return true
    starts = !isMarked()
    mark(starts)
    if (!starts) finish?.()
    return starts
  }
  addEventListener('pagehide', () => starts && mark(false))
  /** Before the program starts, or before mods run again in it. */
  async function prepareAll() {
    if (!wanted.length) return
    used = true
    if (!only && !(await canStart())) {
      wanted = []
      return tell(
        new Error('The last start with mods did not come to its end, so this one is without them')
      )
    }
    try {
      await look()
      await settled()
    } catch (error) {
      tell(because('Mods', error))
    }
  }
  return {
    get all() {
      return all
    },
    get rests() {
      return rests
    },
    rest(on) {
      if (on && used) return false
      if (rests && !on) {
        wanted = wants()
        void prepareAll()
      }
      rests = on
      return true
    },
    on(change) {
      listeners.add(change)
      return () => void listeners.delete(change)
    },
    look,
    set(id, on) {
      const one = all.find(({ info }) => info.id === id)
      if (!one || one.on === on) return
      one.on = on
      delete one.problem
      // It still starts, and all others wait for it
      if (!on && !one.runs) stop(one)
      keep(id, on || undefined)
      told()
      void settled()
    },
    async add(from) {
      const { readAddress, readFiles } = await import('./source.ts')
      const isAddress = typeof from === 'string'
      const found = await (isAddress ? readAddress(from) : readFiles([from].flat() as File[]))
      const { info, files: own } = found
      const hasCode = own.has(info.main ?? MAIN)
      const place = isAddress ? new URL(from, document.baseURI).host : 'a file'
      if (rests) throw new Error(NONE)
      if (!(await needs.ask(info, place, hasCode))) return
      // The window stays while a match begins
      if (rests) throw new Error(NONE)
      used = true
      await look()
      const { put } = await import('./store.ts')
      // If the browser keeps nothing it lasts until the page closes
      await put(found).catch((error: unknown) => game.complain(error, 'mods'))
      const old = all.find(one => one.info.id === info.id)
      if (old) {
        old.on = false
        stop(old)
      }
      const { missions = {} } = info
      const one: One = {
        info,
        on: true,
        runs: false,
        added: true,
        missions: { ...missions },
        files: async () => own,
      }
      all = [...all.filter(other => other !== old), one]
      keep(info.id, true)
      await settled()
    },
    remove(id) {
      const one = all.find(({ info }) => info.id === id)
      if (!one?.added) return
      one.on = false
      stop(one)
      all = all.filter(other => other !== one)
      keep(id, undefined)
      void import('./store.ts').then(({ remove }) => remove(id)).catch(console.error)
      told()
      void settled()
    },
    play: needs.play,

    around: {
      files: prepareAll,
      async run() {
        started = true
        if (all.some(({ on }) => on)) await settled()
      },
    },
    part: {
      mission() {
        saved = brought ?? {}
        brought = undefined
      },
      // A game that was saved on the star map
      screen() {
        saved = brought ?? saved
        brought = undefined
      },
      tick() {
        // The page is alive
        if (!starts) return
        mark((starts = false))
        finish?.()
      },
    },
    wanted: wanted.length > 0,
    get running() {
      return all.flatMap(({ info, runs }) => (runs ? [info.name] : []))
    },
    save() {
      const now = all.filter(({ runs }) => runs)
      if (!now.length) return undefined
      return Object.fromEntries(
        now.map(({ info: { id, name, version } }) => [
          id,
          { name, version, ...(saved[id] && { saved: saved[id] }) },
        ])
      )
    },
    missing,
    load(given = {}) {
      const text = missing(given)
      if (text) tell(new Error(text))
      brought = {}
      // Also of one that is off now: the player may switch it on again
      for (const [id, { saved: own }] of Object.entries(given)) if (own) brought[id] = { ...own }
    },
  }
}

/** A zip file or a folder that is dropped on the page is a mod. */
export function dropMods(mods: Mods, tell: (error: unknown) => void): void {
  // Or the browser would leave the page and show the file
  addEventListener('dragover', event => event.preventDefault())
  addEventListener('drop', event => {
    event.preventDefault()
    const { dataTransfer } = event
    // At once: the list is empty after the event
    const found = [...(dataTransfer?.items ?? [])].flatMap(
      item => item.webkitGetAsEntry() ?? item.getAsFile() ?? []
    )
    if (!found.length) return
    void import('./source.ts')
      .then(({ filesIn }) => filesIn(found))
      .then(files => mods.add(files))
      .catch(tell)
  })
}

function stop(one: One) {
  one.mod?.remove()
  one.mod = undefined
  one.runs = false
  one.missions = { ...one.info.missions }
}

/** Waits for the start of a mod, but not for good, and not when the mod is gone. */
async function inTime(mod: Mod, start: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const end = new Promise<never>((_, fail) => {
    timer = setTimeout(fail, 1000 * LIMIT, new Error(`it was not ready after ${LIMIT} seconds`))
    mod.keep(() => fail(new Error('it is gone')))
  })
  try {
    await Promise.race([start, end])
  } finally {
    clearTimeout(timer)
  }
}

/** The browser loads the code of the page's own mods itself, so that they can have several files. */
async function load(one: One, main: string, content: Uint8Array | undefined) {
  if (!content) throw new Error(`it has no ${main}`)
  const { id } = one.info
  type Code = { default?: (api: Api) => unknown }
  if (!one.added)
    return (await import(
      /* @vite-ignore */ new URL(`mods/${id}/${main}`, document.baseURI).href
    )) as Code
  // Errors then name the mod and the line
  const named = `${new TextDecoder().decode(content)}\n//# sourceURL=mods/${id}/${main}`
  const url = URL.createObjectURL(new Blob([named], { type: 'text/javascript' }))
  try {
    return (await import(/* @vite-ignore */ url)) as Code
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** The same error with words before it: whose it is, or what has happened. */
const because = (what: string, cause: unknown) =>
  new Error(`${what}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause })

function kept(): Record<string, true | string> {
  try {
    return { ...JSON.parse(localStorage.getItem(PLACE) ?? '{}') }
  } catch {
    return {}
  }
}
function keep(id: string, on: true | string | undefined): void {
  const now = kept()
  if (on === undefined) delete now[id]
  else now[id] = on
  try {
    if (Object.keys(now).length) localStorage.setItem(PLACE, JSON.stringify(now))
    else localStorage.removeItem(PLACE)
  } catch {
    // It lasts until the page closes
  }
}
function mark(on: boolean): void {
  try {
    if (on) localStorage.setItem(STARTS, 'yes')
    else localStorage.removeItem(STARTS)
  } catch {}
}
function isMarked(): boolean {
  try {
    return localStorage.getItem(STARTS) !== null
  } catch {
    return false
  }
}
