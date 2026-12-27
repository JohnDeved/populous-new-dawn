import type { Files } from '../parts.ts'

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
export function createFiles(fetched: (name: string) => Promise<Response>): PackedFiles {
  const files = new Map<string, Uint8Array>()
  /** Files of mods. They come before those of the game, also before packs that load later. */
  const own = new Map<string, Uint8Array>()
  const loading = new Map<string, Promise<void>>()
  /** Packs of each call of `load` that is not done. Who waits for them finds them, whatever `keep` says. */
  const waits = new Set<string[]>()
  let index: Promise<PackIndex> | undefined

  function readIndex(): Promise<PackIndex> {
    if (!index) {
      index = fetched('index.json').then(file => file.json())
      // The next try fetches it again
      index.catch(() => (index = undefined))
    }
    return index
  }

  async function unpack(name: string): Promise<void> {
    const pack = (await readIndex()).packs[name]
    if (!pack) throw new Error(`There is no pack ${name}`)
    const { body } = await fetched(pack.file)
    const unpacked = body!.pipeThrough(new DecompressionStream('gzip'))
    const whole = new Uint8Array(await new Response(unpacked).arrayBuffer())
    for (const [path, [start, length]] of Object.entries(pack.files)) {
      files.set(path, whole.subarray(start, start + length))
    }
  }

  function load(name: string): Promise<void> {
    let pack = loading.get(name)
    if (!pack) {
      pack = unpack(name)
      loading.set(name, pack)
      pack.catch(() => loading.delete(name))
    }
    return pack
  }

  return {
    async load(...names) {
      const packs = packsOf(await readIndex(), names)
      const coming = packs.map(load)
      waits.add(packs)
      void Promise.allSettled(coming).then(() => waits.delete(packs))
      await Promise.all(coming)
    },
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
