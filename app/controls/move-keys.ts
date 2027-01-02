/**
 * The keys that move the camera besides the arrows. The player can have others, one set for W, A, S and D and one
 * for the original keys.
 */
import type { KeyPress } from '../parts.ts'
import { ANY_HELD, type Hold } from './first-fit.ts'
import { CAMERA } from './groups.ts'
import { letterAt } from './layout.ts'
import { firstOf, isSecond, secondOf } from './second.ts'

/** Where the browser keeps them. */
const PLACE = 'camera keys'

/** By name: its words, its first key by the place, and the key of the keypad that it is for the engine. */
const WAYS = {
  'move forward': ['Forward', 'KeyW', 'Numpad8'],
  'move back': ['Back', 'KeyS', 'Numpad2'],
  'move left': ['Left', 'KeyA', 'Numpad4'],
  'move right': ['Right', 'KeyD', 'Numpad6'],
  'turn left': ['Turn left', 'KeyQ', 'Numpad7'],
  'turn right': ['Turn right', 'KeyE', 'Numpad9'],
} as const
type Way = keyof typeof WAYS
const ways = Object.keys(WAYS) as Way[]
/** All names of keys: the first ones, and behind them the second ones. */
const names = [...ways, ...ways.map(secondOf)]
const wayOf = (name: string) => WAYS[firstOf(name) as Way]

/**
 * The place of a key, and what it types. No place: the player wants none. With Shift, Ctrl or Alt it stands behind
 * them, such as `Ctrl+KeyD`. Then it counts while just these are held, and the key alone is for something else.
 */
type Key = readonly [place: string, name: string]
type Chosen = Partial<Record<string, Key>>
const NONE: Key = ['', '']

const nameOf = (place: string, typed = '') =>
  typed.length === 1 && typed !== ' ' && !/^(Numpad|Intl)/.test(place)
    ? typed.toUpperCase()
    : place.replace(/^(Key|Digit)/, '')

/** In the order of the other keys, with their bits as in `key_binding.modifiers`. */
const MODIFIERS = [
  ['Ctrl', 2],
  ['Alt', 4],
  ['Shift', 1],
] as const
const withHeld = (own: string, held: number) =>
  [...MODIFIERS.filter(([, bit]) => held & bit).map(([name]) => name), own].join('+')
/** What is held with a key. Command is the Ctrl of a Mac. */
export const heldWith = ({
  shiftKey,
  ctrlKey,
  altKey,
  metaKey,
}: Pick<KeyPress, 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): number =>
  Number(shiftKey) + 2 * Number(ctrlKey || metaKey) + 4 * Number(altKey)
/** The key alone, and what has to be held with it. */
export function apart(place: string): { own: string; held: number } {
  const words = place.split('+')
  const own = words.pop()!
  return {
    own,
    held: MODIFIERS.reduce((sum, [name, bit]) => sum + (words.includes(name) ? bit : 0), 0),
  }
}
const placeWith = (event: KeyPress) => withHeld(event.code, heldWith(event))
/** With Shift or Alt a key can type another sign. */
const nameWith = (event: KeyPress) =>
  nameOf(event.code, heldWith(event) && !/^[a-z]$/i.test(event.key) ? '' : event.key)

/** As the player's keyboard has it. */
const shown = ([place, name]: Key) => {
  const { own, held } = apart(place)
  return withHeld(letterAt(own) ?? name, held)
}
const bitsOf = (held: number) => MODIFIERS.filter(([, bit]) => held & bit).length

/** What a key file has there. With nothing that fits the place is free, or is none of the camera's any more. */
function holdsAt(given: ReadonlyMap<string, readonly Hold[]>, place: string, held: number) {
  const here = given.get(place) ?? []
  const fits = here.filter(({ flags }) => flags & ANY_HELD || flags === held)
  return [...new Set(fits.map(({ way }) => way))]
}

export class MoveKeys {
  private chosen: Record<'modern' | 'original', Chosen> = { modern: {}, original: {} }
  private originals = false
  /** The key of the keypad for each place. */
  private byPlace = new Map<string, string>()

  constructor() {
    try {
      const { modern, original } = { ...JSON.parse(localStorage.getItem(PLACE) ?? '{}') }
      this.chosen = { modern: { ...modern }, original: { ...original } }
    } catch {
      // Nothing is there, or nobody can read it
    }
    for (const isOriginal of [true, false]) {
      this.originals = isOriginal
      this.repair()
    }
    this.learn()
  }

  /** At first the original has nothing but the arrows and the keypad. */
  get isOriginal(): boolean {
    return this.originals
  }
  set isOriginal(wanted: boolean) {
    this.originals = wanted
    this.learn()
  }

  has = (action: number | string): action is string => names.some(name => name === action)
  /** What a key file says instead, see first-fit.ts. Empty: a key that moves the camera at first does not here. */
  given = (): ReadonlyMap<string, readonly Hold[]> | undefined => undefined
  /** One of them has another key. */
  changed = (): void => {}
  /** The key of the keypad that this place is for the engine, while these of Shift, Ctrl and Alt are held. */
  at = (place: string, held = 0): string | undefined => {
    const given = this.given()
    if (given) return holdsAt(given, place, held)[0]
    const alone = this.byPlace.get(place)
    const exact = held ? this.byPlace.get(withHeld(place, held)) : alone
    if (exact !== undefined || alone === undefined) return exact
    // The key is for the camera alone. So with Shift too it turns as fast as it moves
    const near = [...this.byPlace]
      .map(([one, way]) => ({ ...apart(one), way }))
      .filter(one => one.own === place && (one.held & held) === one.held)
      .toSorted((a, b) => bitsOf(b.held) - bitsOf(a.held))
    return near[0]!.way
  }
  /** A key file can have several on one key, such as to move and to turn. */
  more = (place: string, held = 0): readonly string[] => {
    const given = this.given()
    return given ? holdsAt(given, place, held).slice(1).filter(Boolean) : []
  }
  /** One of them has just this key. */
  isOn = (place: string, held: number): boolean => this.byPlace.has(withHeld(place, held))
  /** Which one has just this key, as the first of its two. */
  userOf = (place: string, held = 0): string | undefined => {
    const name = names.find(one => this.keyOf(one)[0] === withHeld(place, held))
    return name && firstOf(name)
  }

  list = () =>
    ways.map(way => ({
      action: way as string,
      name: WAYS[way][0] as string,
      key: shown(this.keyOf(way)),
      second: shown(this.keyOf(secondOf(way))),
      group: CAMERA,
    }))

  /** The places of its keys, see `Key`. */
  placesOf = (name: string): string[] =>
    [name, secondOf(name)].map(one => this.keyOf(one)[0]).filter(Boolean)

  /** Who had this key gets the one that is free now. */
  change(name: string, event: KeyPress): void {
    const place = placeWith(event)
    const other = names.find(one => this.keyOf(one)[0] === place)
    const before = this.keyOf(name)
    if (other) this.own[other] = before
    this.own[name] = [place, nameWith(event)]
    this.keep()
  }
  clear(name: string): void {
    this.own[name] = NONE
    this.keep()
  }
  get isFirst(): boolean {
    return Object.keys(this.own).length === 0
  }
  /** All of them at once, by name. What is not in there has none. */
  give(keys: ReadonlyMap<string, KeyPress>): void {
    for (const name of names) {
      delete this.own[name]
      const key = keys.get(name)
      const wanted: Key = key ? [placeWith(key), nameWith(key)] : NONE
      if (this.keyOf(name)[0] !== wanted[0]) this.own[name] = wanted
    }
    this.keep()
  }
  /** What the player has chosen, for both sets of keys, and back. */
  get kept(): string {
    return JSON.stringify(this.chosen)
  }
  set kept(text: string) {
    const { modern, original } = JSON.parse(text) as Partial<Record<'modern' | 'original', Chosen>>
    this.chosen = { modern: { ...modern }, original: { ...original } }
    this.repair()
    this.keep()
  }
  reset(): void {
    this.chosen[this.set] = {}
    this.keep()
  }

  private get set(): 'modern' | 'original' {
    return this.originals ? 'original' : 'modern'
  }
  private get own(): Chosen {
    return this.chosen[this.set]
  }
  private keyOf(name: string): Key {
    const [, place] = wayOf(name)
    return this.own[name] ?? (this.originals || isSecond(name) ? NONE : [place, nameOf(place)])
  }
  /** Somebody may have written anything there. What is no key goes, and what another way has too. */
  private repair(): void {
    const { own } = this
    for (const name of names) {
      const [key, isKey] = [own[name], (one: unknown) => typeof one === 'string']
      if (!Array.isArray(key) || key.length !== 2 || !key.every(isKey)) delete own[name]
    }
    const isTwice = (name: string) => {
      const place = own[name]?.[0]
      return place && names.some(one => one !== name && this.keyOf(one)[0] === place)
    }
    // Who gives one back has his first key again, and somebody may have that
    for (let name; (name = names.find(isTwice));) delete own[name]
  }
  private learn(): void {
    this.byPlace = new Map(
      names.map(name => [this.keyOf(name)[0], wayOf(name)[2]] as const).filter(([place]) => place)
    )
    this.changed()
  }
  private keep(): void {
    this.learn()
    try {
      localStorage.setItem(PLACE, JSON.stringify(this.chosen))
    } catch {
      // The browser refuses: they last until the page closes
    }
  }
}
