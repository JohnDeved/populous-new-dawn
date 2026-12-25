import type { Files } from '../parts.ts'

/** The game's files, all in memory before the rules ask for them. */
export function createFiles(): Files {
  const files = new Map<string, Uint8Array>()
  return {
    async load(...paths) {
      await Promise.all(
        paths.map(async path => {
          const response = await fetch(`${import.meta.env.BASE_URL}game/${path}`)
          // For a missing file Vite answers with the page itself
          if (response.headers.get('Content-Type') === 'text/html') return
          files.set(path, new Uint8Array(await response.arrayBuffer()))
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
