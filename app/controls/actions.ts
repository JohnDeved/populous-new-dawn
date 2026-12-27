import { Places } from '../../game/places.ts'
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

  /** On a key of the game an action would take an order away from the player, so it gets none. */
  bind(name: string, { label, key, always = false }: Bound): () => void {
    const wanted = inOrder(key)
    const first = this.isTaken(wanted) ? '' : wanted
    if (!first)
      console.warn(
        `${label}: the game uses ${wanted} itself. Choose another key on the page Controls`
      )
    const chosen = read()[name]
    const own = { label, always, first, key: chosen && !this.isTaken(chosen) ? chosen : first }
    this.bound.set(name, own)
    return () => {
      if (this.bound.get(name) === own) this.bound.delete(name)
    }
  }

  /** The action on this key. With two, the one that came first. */
  find(event: KeyboardEvent): string | undefined {
    if (!this.bound.size) return undefined
    const wanted = nameOf(event)
    for (const [name, { key }] of this.bound) if (key === wanted) return name
    return undefined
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
    for (const one of this.bound.values()) one.key = one.first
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
