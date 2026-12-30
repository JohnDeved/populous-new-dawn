import { Places } from '../../bridge/places.ts'
import type { Action, Actions, Bound } from '../parts.ts'

/** Where the browser keeps the keys that the player has chosen for actions of mods. */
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

/** Actions by name, and the keys of those that mods have added. */
export class OwnActions extends Places<Action> implements Actions {
  private readonly bound = new Map<string, Bound & { first: string }>()
  /** Whether the game does something on this key already. own-keys.ts knows it. */
  isTaken = (_key: string): boolean => false

  /**
   * On a key of the game an action would take an order away from the player, and on that of another
   * action only one of them would work. So it gets none.
   */
  bind(name: string, { label, key, always = false }: Bound): () => void {
    this.bound.delete(name)
    const wanted = inOrder(key)
    const user = this.userOf(wanted)
    const first = user ? '' : wanted
    // Without a key too, if another one has got it
    const chosen = read()[name]
    const own = {
      label,
      always,
      first,
      key: chosen === undefined || (chosen && this.userOf(chosen)) ? first : chosen,
    }
    if (user && !own.key)
      console.warn(`${label}: ${user} uses ${wanted}. Choose another key on the page Controls`)
    this.bound.set(name, own)
    return () => {
      if (this.bound.get(name) === own) this.bound.delete(name)
    }
  }

  /** The action on this key. */
  find(event: KeyboardEvent): string | undefined {
    return this.bound.size ? this.on(nameOf(event))?.[0] : undefined
  }
  private on = (wanted: string) => [...this.bound].find(([, { key }]) => key === wanted)
  private userOf(key: string): string | undefined {
    return this.isTaken(key) ? 'the game' : this.on(key)?.[1].label
  }
  isAlways = (name: string): boolean => this.bound.get(name)?.always ?? false

  keys(): { action: string; name: string; key: string }[] {
    return [...this.bound].map(([action, { label, key }]) => ({ action, name: label, key }))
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
  reset(): void {
    const all = [...this.bound.values()]
    for (const one of all) one.key = ''
    // Two can have wanted the same one
    for (const one of all) one.key = one.first && this.on(one.first) ? '' : one.first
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
