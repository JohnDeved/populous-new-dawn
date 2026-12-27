import type { Files } from '../parts.ts'
import { readJson, type Wish } from './line.ts'

/** index.json of the packs, written by tools/pack.ts. */
export interface PackIndex {
  packs: Record<string, { file: string; files: Record<string, [start: number, length: number]> }>
  /** The packs that a mission, or a demo, needs besides `core`. */
  missions: Record<number, string[]>
  demos: Record<number, string[]>
  /** Those with the sounds of a landscape, by its number or letter. */
  sounds: Record<string, string[]>
  /** The files of each film. */
  films: Record<string, string[]>
}

export interface PackedFiles extends Files {
  /** The names of the files of a film, to be played one after the other. */
  film(name: string): Promise<string[]>
}

/** Names of packs, also for those that a mission, a demo or a land needs. */
function packsOf({ missions: mission, demos: demo, sounds }: PackIndex, names: string[]) {
  const lists: Record<string, Record<string, string[]>> = { mission, demo, sounds }
  return names.flatMap(name => {
    const [kind, which] = name.split(' ') as [string, string]
    return lists[kind]?.[which] ?? [name]
  })
}

/**
 * The game's files, all in memory before the rules ask for them. `fetched` gives a file of the
 * folder with the packs.
 */
export function createFiles(
  fetched: (name: string, wish?: Wish) => Promise<Response>
): PackedFiles {
  const files = new Map<string, Uint8Array>()
  /** Files of mods. They come before those of the game, also before packs that load later. */
  const own = new Map<string, Uint8Array>()
  const loading = new Map<string, { done: Promise<void>; wish: Wish }>()
  /** Packs of each call that is not done. Who waits for them finds them, whatever `keep` says. */
  const waits = new Set<string[]>()
  let index: Promise<PackIndex> | undefined

  function readIndex(): Promise<PackIndex> {
    if (!index) {
      index = fetched('index.json').then(readJson)
      // The next try fetches it again
      index.catch(() => (index = undefined))
    }
    return index
  }

  async function unpack(name: string, wish: Wish): Promise<void> {
    const pack = (await readIndex()).packs[name]
    if (!pack) throw new Error(`There is no pack ${name}`)
    const { body } = await fetched(pack.file, wish)
    const parts = Object.entries(pack.files)
    const whole = new Uint8Array(Math.max(...parts.map(([, [start, length]]) => start + length)))
    let [there, next] = [0, 0]
    const reader = body!.pipeThrough(new DecompressionStream('gzip')).getReader()
    // Safari has no `for await` for these
    for (;;) {
      const { done, value: piece } = await reader.read()
      if (done) return
      whole.set(piece, there)
      there += piece.length
      // Each file as soon as it is there: a pack of sounds is long
      for (; next < parts.length; next++) {
        const [path, [start, length]] = parts[next]!
        if (start + length > there) break
        files.set(path, whole.subarray(start, start + length))
      }
    }
  }

  function get(name: string, later: boolean): Promise<void> {
    let pack = loading.get(name)
    if (!pack) {
      const wish = { later }
      pack = { done: unpack(name, wish), wish }
      loading.set(name, pack)
      pack.done.catch(() => loading.delete(name))
    }
    pack.wish.later &&= later
    return pack.done
  }

  async function all(names: string[], later: boolean) {
    const packs = packsOf(await readIndex(), names)
    const coming = packs.map(name => get(name, later))
    waits.add(packs)
    void Promise.allSettled(coming).then(() => waits.delete(packs))
    await Promise.all(coming)
  }

  return {
    load: (...names) => all(names, false),
    later: (...names) => all(names, true),
    async keep(...names) {
      const known = await readIndex()
      const kept = new Set([...packsOf(known, names), ...[...waits].flat()])
      for (const name of loading.keys()) {
        if (kept.has(name)) continue
        loading.delete(name)
        for (const path of Object.keys(known.packs[name]!.files)) files.delete(path)
      }
    },
    read: path => own.get(path) ?? files.get(path),
    async film(name) {
      const found = (await readIndex()).films[name]
      if (!found) throw new Error(`There is no film ${name}`)
      return found
    },
    set(path, content) {
      const before = own.get(path)
      own.set(path, content)
      return () => void (before ? own.set(path, before) : own.delete(path))
    },
  }
}
