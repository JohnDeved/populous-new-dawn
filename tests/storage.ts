/** The browser's storage in a map. It does for several tabs what app/saves/store.ts does. */
import { type Content, same, type Store } from '../app/saves/store.ts'

export class Storage {
  readonly kept: Map<number, Content>
  /** The tabs that are open, and the places they hold. */
  private readonly tabs = new Map<Store, Set<number>>()

  constructor(kept = new Map<number, Content>()) {
    this.kept = kept
  }

  /** `locks`: false for a browser without them. */
  open(locks = true): Store {
    const { kept, tabs } = this
    const own = new Set<number>()
    const store: Store = {
      all: async () => new Map(kept),
      async put(slot, content, before, now) {
        const there = kept.get(slot)
        if (!(now && locks) && there && !same(there, before)) return false
        if (content) kept.set(slot, content)
        else kept.delete(slot)
        for (const tab of tabs.keys()) if (tab !== store) tab.changed?.()
        return true
      },
      async hold(slot) {
        if (locks && [...tabs.values()].some(held => held.has(slot))) return false
        own.add(slot)
        return true
      },
      release: async slot => void own.delete(slot),
    }
    tabs.set(store, own)
    return store
  }

  close(store: Store): void {
    this.tabs.delete(store)
  }
}
