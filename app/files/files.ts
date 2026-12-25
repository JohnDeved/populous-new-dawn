import type { Files } from '../parts.ts'

/** The game's files, all in memory before the rules ask for them. */
export function createFiles(): Files {
  const files = new Map<string, Uint8Array>()
  return {
    load: async () => {},
    read: path => files.get(path),
    set(path, content) {
      const before = files.get(path)
      files.set(path, content)
      return () => void (before ? files.set(path, before) : files.delete(path))
    },
  }
}
