/**
 * A page without a browser, for tests: `fire` tells its listeners about an event. `refuses`: it
 * keeps nothing, as with the data of all pages blocked.
 */
export function pretendPage(refuses = false) {
  const listeners: Record<string, ((event: object) => void)[]> = {}
  const listen = (name: string, listener: (event: object) => void) =>
    void (listeners[name] ??= []).push(listener)
  const media = { matches: false }
  const kept = new Map<string, string>()
  Object.assign(globalThis, {
    addEventListener: listen,
    document: { documentElement: { addEventListener: listen } },
    // It has a mouse
    matchMedia: (asked: string) => (asked.includes('pointer') ? { matches: false } : media),
    Element: Field,
    innerWidth: 640,
    innerHeight: 480,
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (refuses) throw new Error('SecurityError')
      return {
        getItem: (name: string) => kept.get(name) ?? null,
        setItem: (name: string, value: string) => void kept.set(name, value),
        removeItem: (name: string) => void kept.delete(name),
      }
    },
  })
  let prevented = 0
  return {
    /** `matches`: the page fills the screen. */
    media,
    fire(name: string, event: object = {}) {
      const common = { timeStamp: 1000, deltaMode: 0, preventDefault: () => prevented++ }
      for (const listener of listeners[name] ?? []) listener({ ...common, ...event })
    },
    prevented: () => prevented,
  }
}

/** An element of the page. */
export class Field {
  private readonly name: string
  constructor(name: string) {
    this.name = name
  }
  closest = (names: string) => (names.split(', ').includes(this.name) ? this : null)
}
