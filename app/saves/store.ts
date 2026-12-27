/**
 * Where the browser keeps saved games: IndexedDB, one record for each place. All tabs of the game
 * share it, so nothing is written without a look at what is there now.
 */
const NAME = 'stonehead'
const STORE = 'saves'
/**
 * Raise it with every change that an older version of the page could not read, or would destroy.
 * Pages that are still open then let go of the saves, and older ones cannot open them any more.
 */
const FORM = 2

export type Content = Uint8Array<ArrayBuffer>

/** What a page is told that is too old. */
export const OUTDATED =
  'There is a newer version of the game, so this page cannot save any more. Please reload it'

export interface Store {
  /** Everything that is kept, by place. */
  all(): Promise<Map<number, Content>>
  /**
   * Fills a place, or empties it without `content`. False, and nothing has changed, if something
   * else than `before` is there. `now`: the page may close at any moment, and nobody else writes to
   * this place.
   */
  put(
    slot: number,
    content: Content | undefined,
    before: Content | undefined,
    now?: boolean
  ): Promise<boolean>
  /**
   * Holds a place for this tab, until it releases it or closes. A tab that sleeps keeps its own.
   * False: another tab has it.
   */
  hold(slot: number): Promise<boolean>
  release(slot: number): Promise<void>
  /** Somebody else may have changed something. */
  changed?: () => void
  /** A newer version of the page takes over. This is the last moment to save. */
  replaced?: () => void
}

/** The same bytes, or nothing in both. */
export const same = (a: Content | undefined, b: Content | undefined): boolean =>
  a === b || (a?.length === b?.length && a!.every((byte, i) => byte === b![i]))

export async function openStore(): Promise<Store> {
  const others = new BroadcastChannel(NAME)
  let outdated = false
  /** The browser may close it, for example while the device sleeps. */
  let base: IDBDatabase | undefined
  /** What gives a place back. */
  const locks = new Map<number, () => Promise<void>>()

  async function connect(): Promise<IDBDatabase> {
    if (outdated) throw new Error(OUTDATED)
    const opening = indexedDB.open(NAME, FORM)
    let isNew = false
    opening.addEventListener('upgradeneeded', () => {
      const { result } = opening
      isNew = !result.objectStoreNames.contains(STORE)
      if (isNew) result.createObjectStore(STORE)
    })
    const opened = await answer(opening).catch((error: DOMException) => {
      throw error.name === 'VersionError' ? new Error(OUTDATED, { cause: error }) : error
    })
    if (isNew) await bringOver(opened).catch(console.error)
    opened.addEventListener('versionchange', ({ newVersion }) => {
      // Without a number somebody deletes everything
      if (newVersion !== null) {
        store.replaced?.()
        outdated = true
      }
      base = undefined
      // It waits for what is being written
      opened.close()
    })
    opened.addEventListener('close', () => (base = undefined))
    return (base = opened)
  }

  /** Once more with a new connection if the old one is broken. */
  async function lasting<T>(action: (on: IDBDatabase) => Promise<T>): Promise<T> {
    try {
      return await action(base ?? (await connect()))
    } catch (error) {
      if (outdated || (error as DOMException).name === 'QuotaExceededError') throw error
      base?.close()
      return action(await connect())
    }
  }

  function write(
    on: IDBDatabase,
    slot: number,
    content: Content | undefined,
    before: Content | undefined,
    blind: boolean
  ): Promise<boolean> {
    const change = on.transaction(STORE, 'readwrite')
    const saves = change.objectStore(STORE)
    let fits = true
    const go = () => {
      if (content) saves.put(content, slot)
      else saves.delete(slot)
      // At once, so that it is kept even if the page closes now
      change.commit()
      // Who reads now waits for this. Later the page may be gone
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- it is no window
      others.postMessage(slot)
    }
    if (blind) go()
    else {
      const there = saves.get(slot)
      there.addEventListener('success', () => {
        fits = !there.result || same(there.result, before)
        if (fits) go()
      })
    }
    return new Promise((done, failed) => {
      change.addEventListener('complete', () => done(fits))
      change.addEventListener('abort', () => failed(change.error))
    })
  }

  const store: Store = {
    all: () =>
      lasting(async on => {
        const saves = on.transaction(STORE).objectStore(STORE)
        const [slots, contents] = await Promise.all([
          answer(saves.getAllKeys()),
          answer(saves.getAll()),
        ])
        return new Map(slots.map((slot, i) => [slot as number, contents[i] as Content]))
      }),
    put: (slot, content, before, now = false) =>
      // Without locks it is not sure that nobody else writes there
      lasting(on => write(on, slot, content, before, now && 'locks' in navigator)),
    hold(slot) {
      // They are missing without https
      if (!('locks' in navigator)) return Promise.resolve(true)
      return new Promise((done, failed) => {
        const over: Promise<void> = navigator.locks.request(
          `${NAME} ${slot}`,
          { ifAvailable: true },
          lock => {
            done(Boolean(lock))
            if (!lock) return
            return new Promise<void>(free => {
              locks.set(slot, () => {
                free()
                return over
              })
            })
          }
        )
        over.catch(failed)
      })
    },
    release: async slot => locks.get(slot)?.(),
  }
  await connect()
  others.addEventListener('message', () => store.changed?.())
  // A page that slept may have missed something
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) store.changed?.()
  })
  return store
}

/** Saves from before the game had its name lie in a base with another one. They stay there too. */
async function bringOver(to: IDBDatabase): Promise<void> {
  for (const { name } of (await indexedDB.databases?.()) ?? []) {
    if (!name || name === NAME) continue
    const from = await answer(indexedDB.open(name))
    if (from.objectStoreNames.contains(STORE)) {
      const saves = from.transaction(STORE).objectStore(STORE)
      const [slots, contents] = await Promise.all([
        answer(saves.getAllKeys()),
        answer(saves.getAll()),
      ])
      const change = to.transaction(STORE, 'readwrite')
      slots.forEach((slot, i) => change.objectStore(STORE).put(contents[i], slot))
    }
    from.close()
  }
}

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((done, failed) => {
    request.addEventListener('success', () => done(request.result))
    request.addEventListener('error', () => failed(request.error))
  })
