import type { Files } from '../parts.ts'

const FONTS = Array.from({ length: 12 }, (_, i) => `data/f00t${i}-0.dat`)
const INTERFACE = [...FONTS, 'data/hfx0-0.dat', 'data/hspr0-0.dat', 'data/point0-0.dat']

/** The game's files, all in memory before the rules ask for them. */
export function createFiles(): Files {
  const files = new Map<string, Uint8Array>()
  return {
    // Until there are packs: the files of the interface, one by one
    async load() {
      await Promise.all(
        INTERFACE.map(async path => {
          const response = await fetch(`${import.meta.env.BASE_URL}game/${path}`)
          if (response.ok) files.set(path, new Uint8Array(await response.arrayBuffer()))
        })
      )
    },
    read: path => files.get(path),
    set(path, content) {
      const before = files.get(path)
      files.set(path, content)
      return () => void (before ? files.set(path, before) : files.delete(path))
    },
  }
}
