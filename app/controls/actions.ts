import { Places } from '../../bridge/places.ts'
import type { Action, Actions, Bound } from '../parts.ts'

/** Where the browser keeps the keys that the player has chosen for these actions. */
const PLACE = 'mod keys'
const MODIFIERS = ['Ctrl', 'Alt', 'Shift']

/** A key as `Bound.key` writes it. Letters count, wherever they lie, and all others by their place. */
export function nameOf(event: KeyboardEvent): string {
  const { code, key, ctrlKey, altKey, shiftKey } = event
  const own = /^[a-z]$/i.test(key) ? key.toUpperCase() : code.replace(/^(Key|Digit)/, '')
  const held = [ctrlKey, altKey, shiftKey]
  return [...MODIFIERS.filter((_, i) => held[i]), own].join('+')
}
const inOrder = (key: string) => {
  const words = key.split('+')
  const own = words.pop()!
  return [
    ...MODIFIERS.filter(one => words.includes(one)),
    own.length > 1 ? own : own.toUpperCase(),
  ].join('+')
}

interface Held {
  /** What it was given. The label of ours can be read only once the texts are there. */
  bound: Bound
  first: string
  key: string
}

/** Actions by name, and the keys of those that the original has none for: ours and those of mods. */
export class OwnActions extends Places<Action> implements Actions {
  private readonly bound = new Map<string, Held>()
  /** Whether the game does something on this key already. own-keys.ts knows it. */
  isTaken = (_key: string): boolean => false

  /**
   * On a key of the game an action would take an order away from the player, and on that of another
   * action only one of them would work. So it gets none.
   */
  bind(name: string, bound: Bound): () => void {
    this.bound.delete(name)
    const wanted = inOrder(bound.key)
    const user = this.userOf(wanted)
    const first = user ? '' : wanted
    // Without a key too, if another one has got it
    const chosen = read()[name]
    const own = {
      bound,
      first,
      key: chosen === undefined || (chosen && this.userOf(chosen)) ? first : chosen,
    }
    if (user && !own.key)
      console.warn(
        `${bound.label}: ${user} uses ${wanted}. Choose another key on the page Controls`
      )
    this.bound.set(name, own)
    return () => {
      if (this.bound.get(name) === own) this.bound.delete(name)
    }
  }

  /** The action on this key. */
  find(event: KeyboardEvent): string | undefined {
    return this.bound.size ? this.on(nameOf(event))?.[0] : undefined
  }
  /** The action that this key does now. */
  press(event: KeyboardEvent): string | undefined {
    const found = this.find(event)
    if (found || !event.shiftKey) return found
    const key = nameOf(event)
    const [name, own] = this.on(key.replace('Shift+', '')) ?? []
    return own?.bound.withShift && !this.isTaken(key) ? name : undefined
  }
  private on = (wanted: string) =>
    wanted ? [...this.bound].find(([, { key }]) => key === wanted) : undefined
  private userOf(key: string): string | undefined {
    if (!key) return undefined
    return this.isTaken(key) ? 'the game' : this.on(key)?.[1].bound.label
  }
  isAlways = (name: string): boolean => this.bound.get(name)?.bound.always ?? false

  keys(): { action: string; name: string; key: string; group?: string }[] {
    return [...this.bound].map(([action, { bound, key }]) => ({
      action,
      name: bound.label,
      key,
      ...(bound.group && { group: bound.group }),
    }))
  }

  /** Who had this key gets the one that is free now. */
  change(name: string, event: KeyboardEvent): void {
    const one = this.bound.get(name)
    if (!one) return
    const other = this.bound.get(this.find(event) ?? '')
    if (other) other.key = one.key
    one.key = nameOf(event)
    this.keep()
  }
  clear(name: string): void {
    const one = this.bound.get(name)
    if (!one) return
    one.key = ''
    this.keep()
  }
  /** The game has got other keys, and what is on one of them gets back what it had at first. */
  putBack(): void {
    for (const one of this.bound.values()) {
      if (!one.key || !this.isTaken(one.key)) continue
      one.key = ''
      if (!this.userOf(one.first)) one.key = one.first
    }
    this.keep()
  }
  reset(): void {
    const all = [...this.bound.values()]
    for (const one of all) one.key = ''
    // Two can have wanted the same one
    for (const one of all) one.key = this.on(one.first) ? '' : one.first
    this.keep()
  }

  private keep(): void {
    // Those of mods that are off stay
    const all = read()
    for (const [name, { key, first }] of this.bound) {
      if (key === first) delete all[name]
      else all[name] = key
    }
    try {
      if (Object.keys(all).length) localStorage.setItem(PLACE, JSON.stringify(all))
      else localStorage.removeItem(PLACE)
    } catch {
      // The browser refuses: they last until the page closes
    }
  }
}

function read(): Record<string, string> {
  try {
    return { ...JSON.parse(localStorage.getItem(PLACE) ?? '{}') }
  } catch {
    return {}
  }
}
