import { showsDemo } from '../../game/demo.ts'
import type { Game } from '../../game/game.ts'
import type { Records } from '../../game/names.ts'
import { inMission, RUNS } from '../../game/situation.ts'

/** The scan codes from 1 on, by the browser's names for the places of the keys. */
const PLACES =
  `Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal
  Backspace Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Enter
  ControlLeft KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backquote ShiftLeft
  Backslash KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight NumpadMultiply AltLeft
  Space CapsLock F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 NumLock ScrollLock Numpad7 Numpad8 Numpad9
  NumpadSubtract Numpad4 Numpad5 Numpad6 NumpadAdd Numpad1 Numpad2 Numpad3 Numpad0`.split(/\s+/)

const codes = new Map(PLACES.map((place, i) => [place, i + 1]))
for (const [place, code] of Object.entries({
  NumpadEnter: 0x9c,
  ControlRight: 0x9d,
  AltRight: 0xb8,
  Home: 0xc7,
  ArrowUp: 0xc8,
  PageUp: 0xc9,
  ArrowLeft: 0xcb,
  ArrowRight: 0xcd,
  End: 0xcf,
  ArrowDown: 0xd0,
  PageDown: 0xd1,
  Insert: 0xd2,
  Delete: 0xd3,
  // Command is the Ctrl of a Mac
  MetaLeft: 0x1d,
  MetaRight: 0x9d,
  // Every layout has + and - here. The original knows them only in the row of the digits
  NumpadAdd: 0x0d,
  NumpadSubtract: 0x0c,
})) {
  codes.set(place, code)
}
// Tab opens the cheats, and F5 belongs to the browser
for (const place of ['Tab', 'F5']) codes.delete(place)

const codeOf = (place: string) => codes.get(place)!
/** In the menus before a game it goes to a list. */
const TAB = 0x0f
/** The browser reloads the page, or fills the screen as F does. Nobody else hears of them. */
const BROWSERS = new Set(['F5', 'F11'])
/** Flies to the first selected person. The original only has a cheat on it. */
export const FIND = codeOf('KeyT')
/** The full screen. The original has nothing on it. */
const FULL = codeOf('KeyF')

/**
 * Keys that move the camera besides the arrows, by their place: forward, left, back, right, and
 * turning. For the rules they are the keypad, which Ctrl and the option Rotation never swap.
 */
const MOVING = new Map([
  ['KeyW', codeOf('Numpad8')],
  ['KeyA', codeOf('Numpad4')],
  ['KeyS', codeOf('Numpad2')],
  ['KeyD', codeOf('Numpad6')],
  ['KeyQ', codeOf('Numpad7')],
  ['KeyE', codeOf('Numpad9')],
])
/** New letters for what the original has on such a key: statistics and scatter. */
const LETTERS = new Map([
  ['i', 's'],
  ['r', 'd'],
])
/** Keys that do something that the original has no key for: full screen, find, and spells. */
const EXTRA = new Set(['KeyF', 'KeyT', 'Digit7', 'Digit8', 'Digit9', 'Digit0'])
const LETTER = /^Key(.)$/
/** What the key of + types with Shift, by its place, where that is not + or =. */
const SHIFTED_PLUS = new Set(['BracketRight*', 'BracketLeft*', 'Minus?'])

/** Keys that mean something together with Ctrl or Alt. The browser may use all others itself. */
const WITH_CTRL = new Set(
  `Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Enter ControlLeft ControlRight ShiftLeft
   ShiftRight AltLeft AltRight ArrowUp ArrowDown ArrowLeft ArrowRight Delete PageDown Numpad2 Numpad4
   Numpad6 Numpad7 Numpad8 Numpad9`
    .split(/\s+/)
    .map(codeOf)
)

/** `events` of a row of the key table: the key goes by its letter. `gate`: only with cheats. */
const [BY_LETTER, CHEAT] = [0x10, 2]
/** `modifiers` of a row. */
const CTRL_OR_ALT = 6
/** `pointer_tool` while a text is typed. */
const TYPES = 4
/** Where the browser keeps the player's wish. If it refuses, the wish lasts until the page closes. */
const SETTING = 'original keys'

/** Which key of the original a key of the browser is, and which are down. */
export class Keys {
  private readonly game: Game
  /** Scan codes by the place of the key. */
  private readonly down = new Map<string, number>()
  /** Small letters that do something. */
  private letters = new Set<string>()
  /** Keys that the table wants together with Ctrl or Alt. */
  private combined = new Set<number>()
  private originals = false
  /** The switch `originalKeys` has another value. */
  switched?: () => void

  constructor(game: Game) {
    this.game = game
    try {
      this.originals = localStorage.getItem(SETTING) !== null
    } catch {}
  }

  /** W, A, S, D, Q and E are what they were in the original, and do not move the camera. */
  get originalKeys(): boolean {
    return this.originals
  }
  set originalKeys(wanted: boolean) {
    this.originals = wanted
    try {
      if (wanted) localStorage.setItem(SETTING, 'yes')
      else localStorage.removeItem(SETTING)
    } catch {}
    this.switched?.()
  }

  mission(): void {
    this.down.clear()
    this.learn()
  }

  /** The table of keys has changed, or lies in memory now. */
  learn(): void {
    const rows = this.game.list('default_key_bindings', 'key_binding')
    this.letters = new Set(
      rows
        .filter(({ events, gate }) => events & BY_LETTER && !(gate & CHEAT))
        .map(({ key }) => String.fromCharCode(key).toLowerCase())
        .filter(key => key >= 'a' && key <= 'z')
    )
    for (const own of ['f', 't']) this.letters.add(own)
    this.combined = new Set(
      rows
        .filter(({ modifiers, gate }) => modifiers & CTRL_OR_ALT && !(gate & CHEAT))
        .map(row => this.codeOf(row))
    )
  }

  /** Scan code of a row of the table. */
  codeOf({ events, key }: Pick<Records['key_binding'], 'events' | 'key'>): number {
    return events & BY_LETTER ? this.game.rules.call('key_layout_scan_code', 0, key) : key
  }

  /**
   * What the rules hear in a mission when this key goes down, for the player who chooses a key.
   * Nothing if it moves the camera, or does something that the original does not know.
   */
  heard(code: number): number | undefined {
    const place = PLACES[code - 1] ?? ''
    if (EXTRA.has(place) || (!this.originalKeys && MOVING.has(place))) return undefined
    return this.exchanged(code, LETTERS)
  }

  /** The key that the player presses for this code. */
  pressed(code: number): number {
    return this.exchanged(code, new Map([...LETTERS].map(([own, theirs]) => [theirs, own])))
  }

  /** Whether the player has a key for this code. */
  reaches(code: number): boolean {
    return this.heard(this.pressed(code)) === code
  }

  private exchanged(code: number, letters: ReadonlyMap<string, string>): number {
    const letter = LETTER.exec(PLACES[code - 1] ?? '')?.[1]!.toLowerCase()
    const other = this.originalKeys || !letter ? undefined : letters.get(letter)
    return other ? codeOf(`Key${other.toUpperCase()}`) : code
  }

  /** A text is typed. */
  get types(): boolean {
    const { pointer_tool, typed_text } = this.game.globals
    return pointer_tool === TYPES || typed_text !== 0
  }

  get anyDown(): boolean {
    return this.down.size > 0
  }

  /**
   * Scan code of a key that goes down. Nothing if the original does not know it. But any key ends the
   * Rolling Demo, so there it counts as one that does nothing else.
   */
  press(place: string, typed: string): number | undefined {
    const ends = showsDemo(this.game) && !BROWSERS.has(place)
    const code = this.find(place, typed.toLowerCase()) ?? (ends ? TAB : undefined)
    if (code !== undefined) this.down.set(place, code)
    return code
  }

  /** The player wants the full screen, or no longer. With Ctrl or Command the browser searches. */
  asksForFull({ code: place, key: typed, ctrlKey, altKey, metaKey }: KeyboardEvent): boolean {
    if (ctrlKey || altKey || metaKey || this.types) return false
    return this.find(place, typed.toLowerCase()) === FULL
  }

  /** Whether the browser must not use this key. */
  takes({ code: place, ctrlKey, altKey }: KeyboardEvent): boolean {
    // Tab would leave the page. Without a mission it goes through the buttons there
    if (place === 'Tab') return this.game.globals.interface_state_3 === RUNS
    const code = this.down.get(place)
    return (
      code !== undefined &&
      codes.has(place) &&
      (!(ctrlKey || altKey) || WITH_CTRL.has(code) || this.combined.has(code))
    )
  }

  /** Scan code of a key that comes up, unless another key with the same meaning is still down. */
  release(place: string): number | undefined {
    const code = this.down.get(place)
    this.down.delete(place)
    return [...this.down.values()].includes(code!) ? undefined : code
  }

  /** No key comes up any more. Gives the scan codes of those that were down. */
  forget(): number[] {
    const held = [...this.down.values()]
    this.down.clear()
    return held
  }

  /**
   * Movement goes by the place of the key, everything else by the letter that it types. If that
   * does nothing, as on a Russian keyboard, the key counts as the letter that an American one has
   * there. So a French keyboard reaches Z too, which lies on the place of W.
   */
  private find(place: string, typed: string): number | undefined {
    const { types } = this
    if (place === 'Tab') return inMission(this.game) ? undefined : TAB
    const moves = !types && !this.originalKeys
    if (moves && MOVING.has(place)) return MOVING.get(place)
    if (place.startsWith('Digit')) return codes.get(place)
    if (typed === '+' || typed === '=' || SHIFTED_PLUS.has(place + typed)) return codeOf('Equal')
    if (typed === '-' || typed === '_') return codeOf('Minus')
    if (types) return codes.get(/^[a-z]$/.test(typed) ? `Key${typed.toUpperCase()}` : place)
    const letter = [typed, place.replace('Key', '').toLowerCase()]
      .map(one => (moves && LETTERS.get(one)) || one)
      .find(one => this.letters.has(one))
    return codes.get(letter ? `Key${letter.toUpperCase()}` : place)
  }
}
