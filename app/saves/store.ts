/** Where the browser keeps saved games: IndexedDB, one record for each place. */
const NAME = 'populous-new-dawn'
const STORE = 'saves'

export interface Store {
  /** Everything that is kept, by place. */
  all(): Promise<Map<number, Uint8Array>>
  put(slot: number, content: Uint8Array): Promise<void>
  remove(slot: number): Promise<void>
}

export async function openStore(): Promise<Store> {
  const opening = indexedDB.open(NAME, 1)
  opening.addEventListener('upgradeneeded', () => opening.result.createObjectStore(STORE))
  const base = await answer(opening)
  // Another tab may want to change it one day
  base.addEventListener('versionchange', () => base.close())

  function write(action: (saves: IDBObjectStore) => void): Promise<void> {
    const change = base.transaction(STORE, 'readwrite')
    action(change.objectStore(STORE))
    // At once, so that it is kept even if the page closes now
    change.commit()
    return new Promise((done, failed) => {
      change.addEventListener('complete', () => done())
      change.addEventListener('abort', () => failed(change.error))
    })
  }

  return {
    async all() {
      const saves = base.transaction(STORE).objectStore(STORE)
      const [slots, contents] = await Promise.all([
        answer(saves.getAllKeys()),
        answer(saves.getAll()),
      ])
      return new Map(slots.map((slot, i) => [slot as number, contents[i] as Uint8Array]))
    },
    put: (slot, content) => write(saves => void saves.put(content, slot)),
    remove: slot => write(saves => void saves.delete(slot)),
  }
}

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((done, failed) => {
    request.addEventListener('success', () => done(request.result))
    request.addEventListener('error', () => failed(request.error))
  })
