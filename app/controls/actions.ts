import { Places } from '../../bridge/places.ts'
import type { Action, Actions, Bound, KeyPress } from '../parts.ts'
import { clash, type Moment } from './moments.ts'
import { firstOf, isSecond, rowName, secondOf } from './second.ts'

const without = (key: string, loose: Loose) =>
  key
    .split('+')
    .filter(word => !loose.includes(word))
    .join('+')
/** Before a key that works whatever is held. Only a key file brings it. */
export const ANY = 'Any+'
const shown = (key: string) => key.replace(ANY, '')

/** Where the browser keeps the keys that the player has chosen for these actions. */
const PLACE = 'mod keys'
const MODIFIERS = ['Ctrl', 'Alt', 'Shift']

/**
 * A key as `Bound.key` writes it. Letters count, wherever they lie, and all others by their place. Command is the Ctrl
 * of a Mac.
 */
export function nameOf(event: KeyPress): string {
  const { ctrlKey, altKey, shiftKey, metaKey } = event
  const held = [ctrlKey || metaKey, altKey, shiftKey]
  return [...MODIFIERS.filter((_, i) => held[i]), placeNameOf(event)].join('+')
}
/** The same without what is held. */
export const placeNameOf = ({ code, key }: Pick<KeyPress, 'code' | 'key'>): string =>
  /^[a-z]$/i.test(key) ? key.toUpperCase() : code.replace(/^(Key|Digit)/, '')
const inOrder = (key: string) => {
  const words = key.split('+')
  const own = words.pop()!
  return [
    ...MODIFIERS.filter(one => words.includes(one)),
    own.length > 1 ? own : own.toUpperCase(),
  ].join('+')
}

/** Shift, Ctrl and Alt, if they may be held as well. An action of the original does not look at some. */
type Loose = readonly string[]
interface Held {
  loose: Loose
  /** What it was given. The label of ours can be read only once the texts are there. */
  bound: Bound
  first: string
  key: string
}

/** Actions by name, and the keys of those that the original has none for: ours and those of mods. */
export class OwnActions extends Places<Action> implements Actions {
  private readonly bound = new Map<string, Held>()
  /** Whether the game does something on this key that an action with this moment cannot share. own-keys.ts knows it. */
  isTaken = (_key: string, _moment?: Moment): boolean => false
  /** Whether the key at this place moves the camera. Then it does nothing else, whatever letter it types. */
  moves = (_place: string): boolean => false
  /** One of them has another key. */
  changed = (): void => {}
  /** The key file says so, and then it is so, see first-fit.ts. */
  isGiven = (_name: string, _key: string): boolean => false
  /** The row of the original that has this key right now, before all others on it. */
  rowNow = (_event: KeyPress): number | undefined => undefined

  /**
   * On a key of the game an action would take an order away from the player, and on that of another
   * action only one of them would work. So it gets none.
   */
  bind(name: string, bound: Bound): () => void {
    const undo = [this.bindOne(name, bound), this.bindSecond(name, bound)]
    return () => undo.forEach(one => one())
  }
  /** At first it has none. `name`: a number for an action of the original, which has its first key elsewhere. */
  bindSecond = (name: number | string, bound: Bound, loose?: Loose): (() => void) =>
    // Not a copy: the label of ours can be read only later
    this.bindOne(secondOf(name), Object.create(bound, { key: { value: '' } }) as Bound, loose)
  private bindOne(
    name: string,
    bound: Bound,
    loose: Loose = bound.withShift ? ['Shift'] : []
  ): () => void {
    this.bound.delete(name)
    // Who is here already comes before this one
    this.renewFirst()
    const wanted = inOrder(bound.key)
    const isFirst = ![...this.bound.values()].some(({ first }) => first === wanted)
    const first = isFirst && !this.isTaken(wanted, bound) ? wanted : ''
    const own = {
      loose,
      bound,
      first,
      key: this.chosen(name, bound) ?? (this.isFree(first, name, bound) ? first : ''),
    }
    if (wanted && !own.key) {
      const user = this.isTaken(wanted, bound)
        ? 'the game'
        : this.on(wanted, bound)?.[1].bound.label
      if (user)
        console.warn(
          `${bound.label}: ${user} uses ${wanted}. Choose another key on the page Controls`
        )
    }
    this.bound.set(name, own)
    this.changed()
    return () => {
      if (this.bound.get(name) === own) this.bound.delete(name)
    }
  }

  /** The key that the player has given it, or none. Nothing if he has not, or something else is on that key now. */
  private chosen(name: string, bound: Bound): string | undefined {
    const key = read()[name]
    return key && this.isUsed(key, bound, name) ? undefined : key
  }

  /** The player has given this key to another one, which may only come after this. */
  private isWished = (wanted: string, name: string, bound: Bound): boolean =>
    Object.entries(read()).some(
      ([other, key]) => other !== name && key === wanted && clash(this.momentOf(other), bound)
    )
  /** This one can have its first key. */
  private isFree = (first: string, name: string, bound: Bound) =>
    this.isGiven(name, first) || (!this.isUsed(first, bound) && !this.isWished(first, name, bound))

  /** All on this key, those who want just what is held first. Those of the original have names too, see `rowOf`. */
  heard(event: KeyPress): string[] {
    if (this.moves(event.code)) return []
    const key = nameOf(event)
    const all = [...this.bound].filter(([, one]) => one.key !== '')
    const exact = all.filter(([, one]) => shown(one.key) === key)
    const wanted = ANY + key.split('+').at(-1)
    // Something else is on the key with Shift, or what else may be held
    const isFree = ({ bound }: Held) =>
      !this.isTaken(key, bound) && !exact.some(([, one]) => clash(one.bound, bound))
    const loose = all.filter(
      ([, one]) => one.loose.length > 0 && without(key, one.loose) === one.key && isFree(one)
    )
    const any = all.filter(([, one]) => one.key === wanted && isFree(one))
    return [...new Set([...exact, ...loose, ...any].map(([name]) => name))]
  }
  momentOf = (name: string): Moment | undefined => this.bound.get(name)?.bound
  /** The action on this key that an action with this moment cannot share it with. */
  find(event: KeyPress, moment?: Moment): string | undefined {
    const [name] = (!this.moves(event.code) && this.on(nameOf(event), moment)) || []
    return name && firstOf(name)
  }
  /** The action that this key does now: first whose moment it is, then who has none, and then the game. */
  press(event: KeyPress): string | undefined {
    const all = this.heard(event)
    const row = this.rowNow(event)
    if (row !== undefined) return rowName(row)
    const name =
      all.find(one => this.momentOf(one)?.when?.()) ??
      all.find(one => !this.momentOf(one)?.when) ??
      (this.isTaken(nameOf(event)) ? undefined : all[0])
    return name && firstOf(name)
  }
  /** How many of their keys the game listens to. */
  get taken(): number {
    return [...this.bound.values()].filter(
      ({ key, bound }) => key && this.isTaken(shown(key), bound)
    ).length
  }
  /** Whether one of them is on this key, whatever else has to be held. */
  uses = (wanted: string): boolean =>
    [...this.bound.values()].some(({ key }) => key.split('+').at(-1) === wanted.split('+').at(-1))
  /** Who has this key, and cannot share it with an action with this moment. */
  private on = (wanted: string, moment?: Moment) =>
    wanted
      ? [...this.bound].find(
          ([, { key, bound }]) => shown(key) === shown(wanted) && clash(bound, moment)
        )
      : undefined
  private isUsed = (key: string, bound: Bound, name?: string) =>
    key !== '' &&
    !(name !== undefined && this.isGiven(name, key)) &&
    (this.isTaken(shown(key), bound) || this.on(key, bound) !== undefined)
  isAtOnce = (name: string): boolean => this.bound.get(name)?.bound.atOnce ?? false
  isAlways = (name: string): boolean => this.bound.get(name)?.bound.always ?? false

  keys(): { action: string; name: string; key: string; second: string; group?: string }[] {
    return [...this.bound]
      .filter(([action]) => !isSecond(action))
      .map(([action, { bound, key }]) => ({
        action,
        name: bound.label,
        key: shown(key),
        second: shown(this.second(action)),
        ...(bound.group && { group: bound.group }),
      }))
  }
  second = (name: number | string): string => this.bound.get(secondOf(name))?.key ?? ''

  /** Who had this key gets the one that is free now. False: that one is the game's too, and only this one shares it. */
  change(name: string, event: KeyPress): boolean {
    const one = this.bound.get(name)
    if (!one) return true
    const other = this.on(nameOf(event), one.bound)
    if (other && one.key && this.isTaken(shown(one.key), other[1].bound)) return false
    if (other) other[1].key = one.key
    one.key = nameOf(event)
    this.keep(other ? [name, other[0]] : [name])
    return true
  }
  /** The keys of all, by name. */
  get all(): Record<string, string> {
    return Object.fromEntries([...this.bound].map(([name, { key }]) => [name, key]))
  }
  /** As it is kept. */
  keyOf = (name: string): string => this.bound.get(name)?.key ?? ''
  /** Whether all have the keys that they had at first, but for these. */
  isAllFirst = (but: (name: string) => boolean): boolean =>
    [...this.bound].every(([name, { key, first }]) => key === first || but(name))
  /** The same, or its first key belongs to something else and so it has none. */
  isUntouched = (name: string): boolean => {
    const one = this.bound.get(name)
    return !one || one.key === one.first || (!one.key && this.isUsed(one.first, one.bound))
  }
  /**
   * All of them at once, by name, and gives the names of those that did not get theirs, or lost it. Who is not in
   * there has none, or his first one if it is free, or keeps what he has: `others` says it.
   */
  set(
    keys: ReadonlyMap<string, string>,
    others: (name: string) => 'none' | 'first' | 'stays'
  ): string[] {
    const before = new Map([...this.bound].map(([name, { key }]) => [name, key]))
    for (const one of this.bound.values()) one.key = ''
    const failed: string[] = []
    const give = (name: string, key: string) => {
      const one = this.bound.get(name)
      if (one && key && this.isUsed(key, one.bound, name)) failed.push(name)
      else if (one) one.key = key
    }
    for (const [name, key] of keys) give(name, key)
    for (const [name, one] of this.bound) {
      if (keys.has(name)) continue
      const how = others(name)
      if (how === 'stays') give(name, before.get(name)!)
      if (how === 'first' && !this.isUsed(one.first, one.bound)) one.key = one.first
    }
    this.keep([...this.bound.keys()])
    return failed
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
    this.changed()
    const all = [...this.bound]
    this.renewFirst()
    for (const [name, one] of all)
      if (one.key && this.isTaken(shown(one.key), one.bound) && !this.isGiven(name, one.key))
        one.key = ''
    for (const [name, one] of all) {
      const key = this.chosen(name, one.bound)
      if (key) one.key = key
      else if (!one.key && key === undefined && this.isFree(one.first, name, one.bound))
        one.key = one.first
    }
    this.changed()
  }
  /** Some have another first key beside W, A, S and D. */
  private renewFirst(): void {
    for (const [name, one] of this.bound) {
      const first = inOrder(one.bound.key)
      if (!one.first || one.first === first) continue
      const hadFirst = one.key === one.first
      one.first = first
      if (!hadFirst) continue
      one.key = ''
      if (this.isFree(first, name, one.bound)) one.key = first
    }
  }
  /** Takes the keys of these, until `giveBack`. */
  putAway(which: (name: string) => boolean): Map<string, string> {
    const away = [...this.bound].filter(([name, { key }]) => key && which(name))
    const keys = new Map(away.map(([name, { key }]) => [name, key]))
    for (const [, one] of away) one.key = ''
    this.keep([...keys.keys()])
    return keys
  }
  /** Those whose key is still free have it again. Gives the names of the others. */
  giveBack(keys: ReadonlyMap<string, string>): string[] {
    const failed: string[] = []
    for (const [name, key] of keys) {
      const one = this.bound.get(name)
      if (one && this.isUsed(key, one.bound)) failed.push(name)
      else if (one) one.key = key
    }
    this.keep([...keys.keys()])
    return failed
  }
  /** `stays`: these keep what they have. */
  reset(stays: (name: string) => boolean = () => false): void {
    const all = [...this.bound].filter(([name]) => !stays(name))
    for (const [, one] of all) one.key = ''
    // Two can have wanted the same one, and the game can have it
    for (const [, one] of all) one.key = this.isUsed(one.first, one.bound) ? '' : one.first
    this.keep(all.map(([name]) => name))
    // Who has none for that reason gets it once it is free
    const waiting = all.filter(([, { key, first }]) => first && !key).map(([name]) => name)
    write(Object.fromEntries(Object.entries(read()).filter(([name]) => !waiting.includes(name))))
  }

  /** Those of mods that are off stay, and those whose key belongs to the game for now. */
  private keep(names: string[]): void {
    this.changed()
    const all = read()
    for (const name of names) {
      const { key, first } = this.bound.get(name)!
      // One that is not here now had it too, and would win at the next start
      const isWished = Object.entries(all).some(([other, one]) => other !== name && one === key)
      if (key === first && !(key && isWished)) delete all[name]
      else all[name] = key
    }
    write(all)
  }
}

function read(): Record<string, string> {
  try {
    return { ...JSON.parse(localStorage.getItem(PLACE) ?? '{}') }
  } catch {
    return {}
  }
}
function write(all: Record<string, string>): void {
  try {
    if (Object.keys(all).length) localStorage.setItem(PLACE, JSON.stringify(all))
    else localStorage.removeItem(PLACE)
  } catch {
    // The browser refuses: they last until the page closes
  }
}
