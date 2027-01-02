import type { CheatWindow } from '../parts.ts'
import { showsDemo } from '../../bridge/demo.ts'
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { inMission, RUNS } from '../../bridge/situation.ts'
import type { KeyPress } from '../parts.ts'
import { hasLetter, placeOfLetter } from './layout.ts'
import { heldWith, MoveKeys } from './move-keys.ts'

/** The scan codes from 1 on, by the browser's names for the places of the keys. */
const PLACES =
  `Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal
  Backspace Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Enter
  ControlLeft KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backquote ShiftLeft
  Backslash KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight NumpadMultiply AltLeft
  Space CapsLock F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 NumLock ScrollLock Numpad7 Numpad8 Numpad9
  NumpadSubtract Numpad4 Numpad5 Numpad6 NumpadAdd Numpad1 Numpad2 Numpad3 Numpad0`.split(/\s+/)

/**
 * What the original does not know, and has nothing there: the buttons at the side of a mouse, see app/mouse-keys.ts,
 * the key beside Shift that an American keyboard does not have, and two of the keypad. And Tab, which only a key file
 * brings: in the original it is for cheats.
 */
export const BUTTONS: Record<string, number> = {
  Mouse4: 0xf3,
  Mouse5: 0xf4,
  Tab: 0xf5,
  IntlBackslash: 0xf6,
  NumpadDivide: 0xf7,
  NumpadDecimal: 0xf8,
}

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
  ...BUTTONS,
})) {
  codes.set(place, code)
}
// Tab opens the cheats, and F5 belongs to the browser
for (const place of ['Tab', 'F5']) codes.delete(place)

const codeOf = (place: string) => codes.get(place)!
const codeOfLetter = (letter: string) => codeOf(`Key${letter.toUpperCase()}`)
/** Scan code of no key, for an action whose key was taken away. 0 would end the table. */
export const NO_KEY = 0xff
/** In the menus before a game it goes to a list. */
const TAB = 0x0f
/** The browser reloads the page, or fills the screen as F does. Nobody else hears of them. */
const BROWSERS = new Set(['F5', 'F11'])
/**
 * The key below Escape, for cheats: it is the Tab of the original while it is held, and digits are the
 * F keys there, because Tab, F5 and F11 are the browser's. On a Mac with a key more it has the second name.
 * Elsewhere that is the one beside Shift, which is easily hit.
 */
const isMac = navigator.platform.startsWith('Mac')
const CHEATS = new Set(isMac ? ['Backquote', 'IntlBackslash'] : ['Backquote'])
const CHEAT_WINDOW: CheatWindow = 'Cheats'
const CHEAT_KEYS = new Map([
  ['Digit0', 0x57],
  ...[1, 2, 3, 4, 5].map(one => [`Digit${one}`, codes.get(`F${one}`) ?? 0] as const),
])
/** New letters for what the original has on S and D while these move the camera: statistics and scatter. */
const LETTERS = new Map([
  ['i', 's'],
  ['r', 'd'],
])
const LETTER = /^Key(.)$/
/** What the key of + types with Shift, by its place, where that is not + or =. */
const SHIFTED_PLUS = new Set(['BracketRight*', 'BracketLeft*', 'Minus?'])

const codesOf = (places: string) => places.split(/\s+/).map(codeOf)
/** Keys that only count for the click or the key that comes with them. */
export const MODIFIERS = new Set(
  codesOf('ShiftLeft ShiftRight ControlLeft ControlRight AltLeft AltRight')
)
/** What moves the camera at first. */
const STEERS = new Set(
  codesOf(`ArrowUp ArrowDown ArrowLeft ArrowRight Delete PageDown
    Numpad2 Numpad4 Numpad6 Numpad7 Numpad8 Numpad9`)
)
/** Keys that do nothing when they go down, only while they are held: these, and what moves the camera. */
export const HELD = new Set([...MODIFIERS, ...STEERS])
/** Keys that mean something together with Ctrl or Alt. The browser may use all others itself. */
const WITH_CTRL = new Set([
  ...HELD,
  ...codesOf('Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Enter'),
])

/** `events` of a row of the key table: the key goes by its letter. `gate`: only with cheats. */
const [BY_LETTER, CHEAT] = [0x10, 2]
/** `modifiers` of a row. */
const CTRL_OR_ALT = 6
/** Actions of the original: a step nearer or higher. */
export const [NEARER, HIGHER] = [0x2a, 0x2b]
/** On from the result of a game: the space bar, whatever is held. In a game it does nothing. */
export const ON_FROM_RESULT = 91
/** Into the world view and back, with a change of the view and at once. */
const LEAPS = [0x15, 0xc5]
/** To pick the first and the last numbered group. */
const GROUPS = [0x8a, 0x8f] as const
/** `key_binding.modifiers`: the three that it needs, and no look at them at all. */
const [NEEDED, ANY] = [7, 0x40]
/** Whether an action hears its key while these are held (00489470). */
export const hears = ({ modifiers }: { modifiers: number }, held: number) =>
  (modifiers & ANY) !== 0 || ((modifiers ^ held) & NEEDED & ~(modifiers >> 3)) === 0
/** `pointer_tool` while a text is typed. */
const TYPES = 4

/** Which key of the original a key of the browser is, and which are down. */
export class Keys {
  private readonly game: Game
  /** Scan codes by the place of the key. */
  private readonly down = new Map<string, number>()
  /** Small letters that do something. */
  private letters = new Set<string>()
  /** Keys that the table wants together with Ctrl or Alt. */
  private combined = new Set<number>()
  /** Those that move the camera. */
  readonly moves = new MoveKeys()
  /** Keys that are down, by place, and for each the codes of the camera that it is for the engine now, mostly none. */
  private readonly steering = new Map<string, readonly number[]>()
  /** Keys for cheats that the player has chosen for something else, by place. */
  private noCheats: readonly string[] = []
  /** Keys of the original for a step nearer or higher, and for the world view. */
  private zooms: { code: number; modifiers: number; action: number }[] = []
  /** Codes of `BUTTONS` with something of the game on them. */
  private ofGame: readonly number[] = []
  /** `originalKeys` has another value. */
  switched?: () => void

  constructor(game: Game) {
    this.game = game
  }

  /** W, A, S, D, Q and E are what they were in the original, and do not move the camera. */
  get originalKeys(): boolean {
    return this.moves.isOriginal
  }
  set originalKeys(wanted: boolean) {
    this.moves.isOriginal = wanted
    this.switched?.()
  }

  private drop(): void {
    this.down.clear()
    this.steering.clear()
  }
  mission(): void {
    this.drop()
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
    this.noCheats = [...CHEATS].filter(place => this.hasRow(codeOf(place)))
    this.ofGame = Object.values(BUTTONS).filter(code => this.hasRow(code))
    this.zooms = rows
      .filter(({ action, key }) => key && [NEARER, HIGHER, ...LEAPS].includes(action))
      .map(row => ({ code: this.codeOf(row), modifiers: row.modifiers, action: row.action }))
    this.combined = new Set(
      rows
        .filter(({ modifiers, gate }) => modifiers & CTRL_OR_ALT && !(gate & CHEAT))
        .map(row => this.codeOf(row))
    )
  }

  /** What this key does with the view: a step nearer or higher, or into the world view. `held` as in `modifiers`. */
  zoomOf(code: number, held: number): 'nearer' | 'higher' | 'leap' | undefined {
    const action = this.zooms.find(one => one.code === code && hears(one, held))?.action
    return action === undefined ? undefined : this.zoomBy(action)
  }
  /** The same by the number of the action. */
  zoomBy(action: number): 'nearer' | 'higher' | 'leap' | undefined {
    if (action === NEARER) return 'nearer'
    return action === HIGHER ? 'higher' : LEAPS.includes(action) ? 'leap' : undefined
  }

  /** The action of the original on this key. */
  actionOf(code: number, held: number): number | undefined {
    const rows = this.game.list('default_key_bindings', 'key_binding')
    return rows.find(
      row => row.key && !(row.gate & CHEAT) && this.codeOf(row) === code && hears(row, held)
    )?.action
  }
  /** The group that an action picks, 1 to 6. */
  groupOf(action: number | undefined): number | undefined {
    const [from, to] = GROUPS
    return action !== undefined && action >= from && action <= to ? action - from + 1 : undefined
  }

  get shift(): boolean {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight')
  }

  /** Scan code of a row of the table. */
  codeOf({ events, key }: Pick<Records['key_binding'], 'events' | 'key'>): number {
    return events & BY_LETTER ? this.game.engine.call('key_layout_scan_code', 0, key) : key
  }

  /**
   * What the engine hears in a mission when this key goes down, for the player who chooses a key.
   * Nothing if it moves the camera, or does something that the original does not know.
   */
  heard(key: string, typed: string): number | undefined {
    if (this.moves.at(key)) return undefined
    const code = key === 'Tab' ? BUTTONS.Tab : this.find(key, typed.toLowerCase())
    return code === codeOf('Escape') ? undefined : code
  }

  /** Whether this key moves the camera, whatever else is on it. */
  movesCamera(place: string, held: number): boolean {
    const way = this.moves.at(place, held)
    return way === undefined ? STEERS.has(codes.get(place)!) : way !== ''
  }

  /** It is a code of the camera. */
  steers = (code: number): boolean => STEERS.has(code)
  /**
   * A key has gone down or come up: what the engine has to hear of the keys that the player has given the camera. Some
   * count only with Shift, Ctrl or Alt. As in version 1.5 it does not matter which of the two goes down first.
   */
  steer(held: number, { down, up }: { down?: string; up?: string } = {}) {
    const before = this.steered
    if (down !== undefined && !this.types) this.steering.set(down, [])
    if (up !== undefined) this.steering.delete(up)
    for (const place of this.steering.keys()) {
      const ways = [this.moves.at(place, held), ...this.moves.more(place, held)]
      this.steering.set(
        place,
        ways.flatMap(way => (way ? codes.get(way)! : []))
      )
    }
    const now = this.steered
    const fresh = (down !== undefined && this.steering.get(down)) || []
    // The arrows and the keypad say the same by themselves
    const isHeld = (code: number) => [...this.down.values()].includes(code)
    return {
      down: now.filter(code => fresh.includes(code) || !before.includes(code)),
      up: before.filter(code => !now.includes(code) && !isHeld(code)),
    }
  }
  private get steered(): number[] {
    return [...new Set([...this.steering.values()].flat())]
  }

  /** Whether this key moves the camera, or opens the menu. */
  isOurs = (place: string, held: number): boolean =>
    place === 'Escape' || this.moves.at(place) !== undefined || this.moves.isOn(place, held)

  /**
   * Whether the camera can have this key. Not if something else of the game is on it, with Shift or without, unless
   * that has another letter then, and the letter is free. `isUsed` says it for a letter that the game does not know.
   */
  canMove(event: KeyPress, isUsed: (letter: string) => boolean): boolean {
    const { code: place, key: typed } = event
    const [code, held] = [this.heard(place, typed), heldWith(event)]
    // With Ctrl it can have what it has alone anyway
    if (held && this.moves.at(place)) return true
    if (code === undefined || HELD.has(code) || CHEATS.has(place)) return false
    // And what nothing else hears while this is held
    if (held) return !this.hasRow(code, held)
    const isTaken = this.hasRow(code)
    const other = [...LETTERS].find(([, theirs]) => code === codeOfLetter(theirs))?.[0]
    // The other letter itself stands for it already
    if (!other || this.originalKeys || this.pressed(code) !== code) return !isTaken
    if (this.hasRow(codeOfLetter(other))) return false
    return !isTaken || !(isUsed(other) || this.moves.at(`Key${other.toUpperCase()}`))
  }
  /** The game does something with it. */
  private hasRow(code: number, held?: number): boolean {
    const rows = this.game.list('default_key_bindings', 'key_binding')
    return rows.some(
      row =>
        row.key &&
        !(row.gate & CHEAT) &&
        this.codeOf(row) === code &&
        (held === undefined || (hears(row, held) && !(held && row.action === ON_FROM_RESULT)))
    )
  }

  /** What this letter stands for, while the camera has the key that was it. */
  private meant(letter: string): string {
    const theirs = LETTERS.get(letter)
    const isNeeded = theirs && !this.originalKeys && this.moves.at(`Key${theirs.toUpperCase()}`)
    return isNeeded ? theirs : letter
  }

  /** The key that the player presses for this code. */
  pressed(code: number): number {
    const letter = LETTER.exec(PLACES[code - 1] ?? '')?.[1]!.toLowerCase()
    const own = [...LETTERS.keys()].find(one => one !== letter && this.meant(one) === letter)
    return own ? codeOfLetter(own) : code
  }

  /** The place of the key for this code, or the letter or digit alone. */
  placeOf(code: number): string | undefined {
    const all = [...codes, ...Object.entries(BUTTONS)]
    const place = all.find(([, one]) => one === this.pressed(code))?.[0]
    return place?.replace(/^(Key|Digit)/, '')
  }

  /** Whether the player has a key for this code. */
  reaches(code: number): boolean {
    const place = PLACES[this.pressed(code) - 1]
    return !place || this.heard(place, LETTER.exec(place)?.[1] ?? '') === code
  }

  /** A text is typed. */
  get types(): boolean {
    const { pointer_tool, typed_text } = this.game.globals
    return pointer_tool === TYPES || typed_text !== 0
  }

  get anyDown(): boolean {
    return this.down.size > 0 || this.steered.length > 0
  }

  /**
   * Scan code of a key that goes down. Nothing if the original does not know it. But any key ends the
   * Rolling Demo, so there it counts as one that does nothing else.
   */
  press(place: string, typed: string, held = 0): number | undefined {
    const ends = showsDemo(this.game) && !BROWSERS.has(place)
    // What is the camera's alone is for nobody else with Ctrl either
    const way = this.moves.at(place, held) ?? this.moves.at(place)
    const moves = !this.types && way !== undefined
    const found = moves ? undefined : this.find(place, typed.toLowerCase())
    // The engine hears of a key that it does not know only if something is on it. A button closes the statistics
    const isButton = place.startsWith('Mouse')
    const isUnused = found !== TAB && place in BUTTONS && !isButton && !this.ofGame.includes(found!)
    const known = this.cheat(place) ?? (isUnused ? undefined : found)
    const code = known ?? (ends ? TAB : undefined)
    if (code !== undefined) this.down.set(place, code)
    return code
  }

  /** The key for cheats is held. */
  get cheats(): boolean {
    return [CHEAT_WINDOW, ...CHEATS].some(place => this.isCheat(place) && this.down.has(place))
  }
  private isCheat(place: string): boolean {
    return place === CHEAT_WINDOW || (CHEATS.has(place) && !this.noCheats.includes(place))
  }
  private cheat(place: string): number | undefined {
    if (!inMission(this.game) || this.types) return undefined
    if (this.isCheat(place)) return TAB
    return this.cheats ? CHEAT_KEYS.get(place) : undefined
  }

  /** Whether the browser must not use this key. */
  takes({ code: place, ctrlKey, altKey }: Pick<KeyPress, 'code' | 'ctrlKey' | 'altKey'>): boolean {
    // Tab would leave the page. Without a mission it goes through the buttons there
    if (place === 'Tab') return this.game.globals.interface_state_3 === RUNS
    if (this.steering.get(place)?.length) return true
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
    const others = [...this.down.values(), ...this.steered]
    return code === undefined || others.includes(code) ? undefined : code
  }

  /** No key comes up any more. Gives the scan codes of those that were down. */
  forget(): number[] {
    const held = [...new Set([...this.down.values(), ...this.steered])]
    this.drop()
    return held
  }

  /**
   * Movement goes by the place of the key, everything else by the letter that it types. If that
   * does nothing, as on a Russian keyboard, the key counts as the letter that an American one has
   * there. So a French keyboard reaches Z too, which lies on the place of W. Not if that letter is somewhere else on
   * this keyboard, and free.
   */
  private find(place: string, typed: string): number | undefined {
    const { types } = this
    if (place === 'Tab' && !inMission(this.game)) return TAB
    const moves = types ? undefined : this.moves.at(place)
    if (place === 'Tab' && !moves)
      return this.ofGame.includes(BUTTONS.Tab!) && !types ? BUTTONS.Tab : undefined
    if (moves !== undefined) return codes.get(moves)
    if (place.startsWith('Digit')) return codes.get(place)
    if (typed === '+' || typed === '=' || SHIFTED_PLUS.has(place + typed)) return codeOf('Equal')
    if (typed === '-' || typed === '_') return codeOf('Minus')
    if (types) return codes.get(/^[a-z]$/.test(typed) ? `Key${typed.toUpperCase()}` : place)
    const there = place.replace('Key', '').toLowerCase()
    // A German Z is no Y, because that one has a key of its own. But the French W is for Z, where the camera is
    const isOwn =
      typed !== there &&
      /^[a-z]$/.test(typed) &&
      hasLetter(there) &&
      !this.moves.at(placeOfLetter(there))
    if (isOwn) return codeOfLetter(this.meant(typed))
    const letter = [typed, there].map(one => this.meant(one)).find(one => this.letters.has(one))
    return codes.get(letter ? `Key${letter.toUpperCase()}` : place)
  }
}
