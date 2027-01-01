/**
 * The keys that move the camera besides the arrows. The player can have others, one set for W, A, S and D and one
 * for the original keys.
 */
import type { KeyPress } from '../parts.ts'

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

/** The place of a key, and what it types. No place: the player wants none. */
type Key = readonly [place: string, name: string]
type Chosen = Partial<Record<Way, Key>>
const NONE: Key = ['', '']

const nameOf = (place: string, typed = '') =>
  typed.length === 1 && typed !== ' ' ? typed.toUpperCase() : place.replace(/^(Key|Digit)/, '')

export class MoveKeys {
  private readonly chosen: Record<'modern' | 'original', Chosen> = { modern: {}, original: {} }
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

  has = (action: number | string): action is Way => ways.some(way => way === action)
  /** The key of the keypad that this place is for the engine. */
  at = (place: string): string | undefined => this.byPlace.get(place)

  list = () =>
    ways.map(way => ({
      action: way as string,
      name: WAYS[way][0] as string,
      key: this.keyOf(way)[1],
      group: 'Keys for the camera',
    }))

  /** Who had this key gets the one that is free now. */
  change(way: Way, { code, key }: KeyPress): void {
    const other = ways.find(one => this.keyOf(one)[0] === code)
    const before = this.keyOf(way)
    if (other) this.own[other] = before
    this.own[way] = [code, nameOf(code, key)]
    this.keep()
  }
  clear(way: Way): void {
    this.own[way] = NONE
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
  private keyOf(way: Way): Key {
    const [, place] = WAYS[way]
    const own = this.own[way]
    return own ?? (this.originals ? NONE : [place, nameOf(place)])
  }
  /** Somebody may have written anything there. What is no key goes, and what another way has too. */
  private repair(): void {
    const { own } = this
    for (const way of ways) {
      const [key, isKey] = [own[way], (one: unknown) => typeof one === 'string']
      if (!Array.isArray(key) || key.length !== 2 || !key.every(isKey)) delete own[way]
    }
    const isTwice = (way: Way) => {
      const place = own[way]?.[0]
      return place && ways.some(one => one !== way && this.keyOf(one)[0] === place)
    }
    // Who gives one back has his first key again, and somebody may have that
    for (let way; (way = ways.find(isTwice));) delete own[way]
  }
  private learn(): void {
    this.byPlace = new Map(
      ways.map(way => [this.keyOf(way)[0], WAYS[way][2]] as const).filter(([place]) => place)
    )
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
