/** The browser's own key has filled the screen. The program asks for it once, so all pages share it. */
const media = { matches: false }
const NOTHING = { matches: false }

/**
 * A page without a browser, for tests: `fire` tells its listeners about an event. `refuses`: it
 * keeps nothing, as with the data of all pages blocked.
 */
export function pretendPage(refuses = false) {
  const listeners: Record<string, ((event: object) => void)[]> = {}
  const listen = (name: string, listener: (event: object) => void) =>
    void (listeners[name] ??= []).push(listener)
  media.matches = false
  const kept = new Map<string, string>()
  Object.assign(globalThis, {
    addEventListener: listen,
    document: { documentElement: { addEventListener: listen } },
    // It has a mouse, and nobody has put it on the home screen
    matchMedia: (asked: string) => (asked.includes('fullscreen') ? media : NOTHING),
    screen: { width: 1920, height: 1080 },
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
      let stopped = false
      const common = {
        type: name,
        timeStamp: 1000,
        deltaMode: 0,
        preventDefault: () => prevented++,
        stopImmediatePropagation: () => (stopped = true),
      }
      for (const listener of listeners[name] ?? []) if (!stopped) listener({ ...common, ...event })
    },
    prevented: () => prevented,
  }
}

/** Lets the page have the full screen, and notes how often it asks. */
export function pretendFull(): { asked: string[] } {
  const asked: string[] = []
  const kept = new Map<string, string>()
  const { documentElement } = document
  Object.assign(documentElement, {
    async requestFullscreen() {
      asked.push('in')
      Object.assign(document, { fullscreenElement: documentElement })
    },
  })
  Object.assign(document, {
    fullscreenEnabled: true,
    fullscreenElement: null,
    async exitFullscreen() {
      asked.push('out')
      Object.assign(document, { fullscreenElement: null })
    },
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (name: string) => kept.get(name) ?? null,
      setItem: (name: string, value: string) => void kept.set(name, value),
    },
  })
  return { asked }
}

/** An element of the page. */
export class Field {
  private readonly name: string
  constructor(name: string) {
    this.name = name
  }
  closest = (names: string) => (names.split(', ').includes(this.name) ? this : null)
}
