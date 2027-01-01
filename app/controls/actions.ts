import { Places } from '../../bridge/places.ts'
import type { Action, Actions, Bound, KeyPress } from '../parts.ts'
import { firstOf, isSecond, secondOf } from './second.ts'

/** Where the browser keeps the keys that the player has chosen for these actions. */
const PLACE = 'mod keys'
const MODIFIERS = ['Ctrl', 'Alt', 'Shift']

/**
 * A key as `Bound.key` writes it. Letters count, wherever they lie, and all others by their place. Command is the Ctrl
 * of a Mac.
 */
export function nameOf(event: KeyPress): string {
  const { code, key, ctrlKey, altKey, shiftKey, metaKey } = event
  const own = /^[a-z]$/i.test(key) ? key.toUpperCase() : code.replace(/^(Key|Digit)/, '')
  const held = [ctrlKey || metaKey, altKey, shiftKey]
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
  /** Whether the key at this place moves the camera. Then it does nothing else, whatever letter it types. */
  moves = (_place: string): boolean => false

  /**
   * On a key of the game an action would take an order away from the player, and on that of another
   * action only one of them would work. So it gets none.
   */
  bind(name: string, bound: Bound): () => void {
    const undo = [this.bindOne(name, bound), this.bindSecond(name, bound)]
    return () => undo.forEach(one => one())
  }
  /** At first it has none. `name`: a number for an action of the original, which has its first key elsewhere. */
  bindSecond = (name: number | string, bound: Bound): (() => void) =>
    // Not a copy: the label of ours can be read only later
    this.bindOne(secondOf(name), Object.create(bound, { key: { value: '' } }) as Bound)
  private bindOne(name: string, bound: Bound): () => void {
    this.bound.delete(name)
    const wanted = inOrder(bound.key)
    const isFirst = ![...this.bound.values()].some(({ first }) => first === wanted)
    const first = isFirst && !this.isTaken(wanted) ? wanted : ''
    const own = { bound, first, key: this.chosen(name) ?? (this.isFree(first, name) ? first : '') }
    if (wanted && !own.key) {
      const user = this.isTaken(wanted) ? 'the game' : this.on(wanted)?.[1].bound.label
      if (user)
        console.warn(
          `${bound.label}: ${user} uses ${wanted}. Choose another key on the page Controls`
        )
    }
    this.bound.set(name, own)
    return () => {
      if (this.bound.get(name) === own) this.bound.delete(name)
    }
  }

  /** The key that the player has given it, or none. Nothing if he has not, or something else is on that key now. */
  private chosen(name: string): string | undefined {
    const key = read()[name]
    return key && this.isUsed(key) ? undefined : key
  }

  /** The player has given this key to another one, which may only come after this. */
  private isWished = (wanted: string, name: string): boolean =>
    Object.entries(read()).some(([other, key]) => other !== name && key === wanted)
  /** This one can have its first key. */
  private isFree = (first: string, name: string) =>
    !this.isUsed(first) && !this.isWished(first, name)

  /** The action on this key. Those of the original have names too, see `rowOf`. */
  find(event: KeyPress): string | undefined {
    const [name] = (!this.moves(event.code) && this.on(nameOf(event))) || []
    return name && firstOf(name)
  }
  /** The action that this key does now. */
  press(event: KeyPress): string | undefined {
    const found = this.find(event)
    if (found || !event.shiftKey || this.moves(event.code)) return found
    const key = nameOf(event)
    const [name, own] = this.on(key.replace('Shift+', '')) ?? []
    return name && own?.bound.withShift && !this.isTaken(key) ? firstOf(name) : undefined
  }
  /** Whether one of them is on this key, whatever else has to be held. */
  uses = (wanted: string): boolean =>
    [...this.bound.values()].some(({ key }) => key.split('+').at(-1) === wanted.split('+').at(-1))
  private on = (wanted: string) =>
    wanted ? [...this.bound].find(([, { key }]) => key === wanted) : undefined
  private isUsed = (key: string) => key !== '' && (this.isTaken(key) || this.on(key) !== undefined)
  isAlways = (name: string): boolean => this.bound.get(name)?.bound.always ?? false

  keys(): { action: string; name: string; key: string; second: string; group?: string }[] {
    return [...this.bound]
      .filter(([action]) => !isSecond(action))
      .map(([action, { bound, key }]) => ({
        action,
        name: bound.label,
        key,
        second: this.second(action),
        ...(bound.group && { group: bound.group }),
      }))
  }
  second = (name: number | string): string => this.bound.get(secondOf(name))?.key ?? ''

  /** Who had this key gets the one that is free now. */
  change(name: string, event: KeyPress): void {
    const one = this.bound.get(name)
    if (!one) return
    const other = this.on(nameOf(event))
    if (other) other[1].key = one.key
    one.key = nameOf(event)
    this.keep(other ? [name, other[0]] : [name])
  }
  clear(name: string): void {
    const one = this.bound.get(name)
    if (!one) return
    one.key = ''
    this.keep([name])
  }
  /**
   * The game has other keys now. What is on one of them gets back what it had at first, and the choice of the player
   * counts again once its key is free. So nothing is kept here.
   */
  gameHasOtherKeys(): void {
    const all = [...this.bound]
    for (const [, one] of all) if (one.key && this.isTaken(one.key)) one.key = ''
    for (const [name, one] of all) {
      const key = this.chosen(name)
      if (key) one.key = key
      else if (!one.key && key === undefined && this.isFree(one.first, name)) one.key = one.first
    }
  }
  reset(): void {
    const all = [...this.bound.values()]
    for (const one of all) one.key = ''
    // Two can have wanted the same one
    for (const one of all) one.key = this.on(one.first) ? '' : one.first
    this.keep([...this.bound.keys()])
  }

  /** Those of mods that are off stay, and those whose key belongs to the game for now. */
  private keep(names: string[]): void {
    const all = read()
    for (const name of names) {
      const { key, first } = this.bound.get(name)!
      // One that is not here now had it too, and would win at the next start
      const isWished = Object.entries(all).some(([other, one]) => other !== name && one === key)
      if (key === first && !(key && isWished)) delete all[name]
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
