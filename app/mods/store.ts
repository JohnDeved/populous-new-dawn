/** The mods that the player has added, in the browser's IndexedDB. */
import type { ModInfo } from '../parts.ts'
import type { Package } from './source.ts'

const NAME = 'populous-new-dawn mods'
/** What is known of each, and its files. Apart, so that the list does not read all files. */
const [INFOS, FILES] = ['infos', 'files']

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((done, failed) => {
    request.addEventListener('success', () => done(request.result))
    request.addEventListener('error', () => failed(request.error))
  })

let base: Promise<IDBDatabase> | undefined
function open(): Promise<IDBDatabase> {
  const opening = indexedDB.open(NAME, 1)
  opening.addEventListener('upgradeneeded', () => {
    for (const store of [INFOS, FILES]) opening.result.createObjectStore(store)
  })
  return answer(opening)
}
const opened = () => (base ??= open())

async function change(act: (stores: IDBObjectStore[]) => void): Promise<void> {
  const work = (await opened()).transaction([INFOS, FILES], 'readwrite')
  act([INFOS, FILES].map(name => work.objectStore(name)))
  await new Promise<void>((done, failed) => {
    work.addEventListener('complete', () => done())
    work.addEventListener('abort', () => failed(work.error))
  })
}

export const infos = async (): Promise<ModInfo[]> =>
  answer((await opened()).transaction(INFOS).objectStore(INFOS).getAll())
export const filesOf = async (id: string): Promise<Package['files']> =>
  answer((await opened()).transaction(FILES).objectStore(FILES).get(id))
export const put = ({ info, files }: Package): Promise<void> =>
  change(([known, contents]) => {
    known!.put(info, info.id)
    contents!.put(files, info.id)
  })
export const remove = (id: string): Promise<void> =>
  change(stores => stores.forEach(store => store.delete(id)))
