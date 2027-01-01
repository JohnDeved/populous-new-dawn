/**
 * The keys that move the camera besides the arrows. The player can have others, one set for W, A, S and D and one
 * for the original keys.
 */
import type { KeyPress } from '../parts.ts'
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

/** The place of a key, and what it types. No place: the player wants none. */
type Key = readonly [place: string, name: string]
type Chosen = Partial<Record<string, Key>>
const NONE: Key = ['', '']

const nameOf = (place: string, typed = '') =>
  typed.length === 1 && typed !== ' ' ? typed.toUpperCase() : place.replace(/^(Key|Digit)/, '')

/** As the player's keyboard has it. */
const shown = ([place, name]: Key) => letterAt(place) ?? name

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
  given = (): ReadonlyMap<string, readonly string[]> | undefined => undefined
  /** One of them has another key. */
  changed = (): void => {}
  /** The key of the keypad that this place is for the engine. */
  at = (place: string): string | undefined => {
    const given = this.given()
    const here = given?.get(place)
    return given ? here && (here[0] ?? '') : this.byPlace.get(place)
  }
  /** A key file can have several on one key, such as to move and to turn. */
  more = (place: string): readonly string[] => this.given()?.get(place)?.slice(1) ?? []

  list = () =>
    ways.map(way => ({
      action: way as string,
      name: WAYS[way][0] as string,
      key: shown(this.keyOf(way)),
      second: shown(this.keyOf(secondOf(way))),
      group: CAMERA,
    }))

  /** The places of its keys. */
  placesOf = (name: string): string[] =>
    [name, secondOf(name)].map(one => this.keyOf(one)[0]).filter(Boolean)

  /** Who had this key gets the one that is free now. */
  change(name: string, { code, key }: KeyPress): void {
    const other = names.find(one => this.keyOf(one)[0] === code)
    const before = this.keyOf(name)
    if (other) this.own[other] = before
    this.own[name] = [code, nameOf(code, key)]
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
      const wanted: Key = key ? [key.code, nameOf(key.code, key.key)] : NONE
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
