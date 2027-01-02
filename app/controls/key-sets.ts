/** Keys as a whole: the sets to choose from, and the file of version 1.5. */
import type { Habits, KeyPress, KeySets, Opened } from '../parts.ts'
import { ANY, type OwnActions } from './actions.ts'
import { type FirstFit, firstFit, isHold, PRESS } from './first-fit.ts'
import {
  changedKeys,
  type FileKey,
  firstFile,
  firstKeys,
  keyOf,
  keysOf,
  type KeyFile,
  placeOf,
  putRight,
  readFile,
  renewed,
  setKeys,
  writeFile,
} from './key-file.ts'
import { letterAt, placeOfLetter } from './layout.ts'
import { apart, heldWith, type MoveKeys } from './move-keys.ts'
import type { Setting } from './own-keys.ts'
import { firstOf, isSecond, rowName, rowOf, secondOf } from './second.ts'

/**
 * Where the browser keeps the last file that came in with the keys that it has brought, and the set that the player
 * has chosen.
 */
const [FILE, SET] = ['key file', 'key set']
/** And the keys that the player had made himself before he chose others, as the game has them: see `Kept`. */
const [KEPT, MOST_KEPT] = ['kept keys', 3]
/** In place of the name of a set: a file was opened. */
const OPENED = 'a file'

/** `ShiftFlags` of a file: Shift, Ctrl, Alt, and any. */
const MODIFIERS = [
  ['Ctrl', 2],
  ['Alt', 4],
  ['Shift', 1],
] as const
const [ANY_FLAG, SHIFT] = [0x40, 1]
/** For a file the buttons that click are keys too. Here they only click. */
const CLICKS: Record<number, string> = {
  256: 'left click',
  257: 'right click',
  258: 'middle click',
}

/** Numbers of the actions in the file. Those of the original first, by its own. It has left out some since. */
const ROWS = new Map([
  ...[15, 21, 22, 30, 31, 32, 33, 34, 35, 36, 37, 42, 43, 62, 63, 64, 66].map(
    one => [one, one] as const
  ),
  [93, 85],
  [95, 87],
  [96, 89],
  [97, 90],
  [98, 91],
  [99, 92],
  [123, 117],
  // To store, pick and visit the numbered groups, and more, in the same order
  ...Array.from({ length: 21 }, (_, i) => [132 + i, 126 + i] as const),
  [174, 168],
  [175, 169],
  [180, 174],
  [191, 185],
  [192, 186],
  [193, 187],
  [197, 191],
  [204, 198],
  [205, 199],
  [206, 200],
])
/** Those that the original has no key for: 21 spells from 226 on, then the others. */
const OWN: Record<string, number> = {
  'full screen': 218,
  shaman: 247,
  'building 1': 248,
  'building 4': 249,
  'building 5': 250,
  'building 6': 251,
  'building 7': 252,
  'building 8': 253,
  'building 13': 254,
  'building 15': 255,
  'team chat': 88,
  // In 1.5 it is Alt and a click at first
  'take down': 110,
  beacon: 215,
  'deselect one': 256,
  'deselect several': 257,
  all: 258,
  'all idle': 259,
  'all 2': 260,
  'all 3': 261,
  'all 4': 262,
  'all 6': 263,
  'all 5': 264,
}
for (let spell = 2; spell <= 21; spell++) OWN[`spell ${spell}`] = 225 + spell
/**
 * Actions of the original that nobody can change here, by their numbers in the file. 1.5 can have them on other keys,
 * and looks for its keys among them too.
 */
const FIXED = new Map([
  ...[
    [65, 65],
    [67, 67],
    [69, 70],
    [81, 89],
    [82, 90],
    [83, 91],
    [149, 155],
    [150, 156],
    [151, 157],
    [153, 159],
    [170, 176],
    [173, 179],
    [179, 185],
    [180, 186],
  ].map(([value, row]) => [value!, row!] as const),
  // What a click does: to cast, to choose, to send people out, to build, and to give orders
  ...[99, 100, 101, 102, 103, 104, 106, 107, 108, 109].map(value => [value, value + 7] as const),
  ...[111, 112, 113, 114, 115, 116, 118, 120, 121, 125, 147, 148].map(
    value => [value, value + 6] as const
  ),
])
/** Ours that the file has no number for, or not at first. They stand behind it. */
const ONLY_OURS = ['find', 'idle', 'add idle', 'take down', 'building 17']
const NAMES = new Map([
  ...[...FIXED].map(([value, row]) => [value, rowName(row)] as const),
  ...[...ROWS].map(([row, value]) => [value, rowName(row)] as const),
  ...Object.entries(OWN).map(([name, value]) => [value, name] as const),
])
/** Our name for a number of the file, if that is here. */
export const nameOfValue = (value: number): string | undefined => NAMES.get(value)
/** Whether the file knows this action of the original. */
export const isNumbered = (row: number): boolean => NUMBERED.has(row)
const NUMBERED = new Set([...ROWS.keys(), ...FIXED.values()])
/** Whether the file has a number for it. Then it is the file that says which key it has. */
export const isInFile = (name: string): boolean => name in OWN || rowOf(name) !== undefined
/** An action of a mod. Sets and files leave its key alone. */
export const isOfMod = (name: string): boolean => {
  const first = firstOf(name)
  return rowOf(first) === undefined && !(first in OWN) && !ONLY_OURS.includes(first)
}
/** The browser's own, and the one for the menu. The camera cannot have Tab either, which leads through a page. */
const NEVER = ['F5', 'F11']
/** More lines than these tell nobody anything. */
const LINES = 12
/** What only 1.5 has, for who looks for it. All others are named by their number. */
const NOT_HERE: Record<number, string> = {
  19: 'Hide the panel',
  153: 'Go to the pointer',
  216: 'Quit',
  219: 'Look at a thing',
  220: 'Report a bug',
  225: 'Highlight enemies',
  226: 'Picture of the screen',
}
/** What moves the camera: first the number that Ctrl never swaps. */
const WAYS: Record<string, number[]> = {
  'move forward': [1],
  'move back': [2],
  'move left': [193, 3],
  'move right': [194, 4],
  'turn left': [195, 5],
  'turn right': [196, 6],
}

const [WASD, ORIGINAL, LETTERS, AND_MOUSE] = [
  'W A S D',
  'Original and 1.5',
  'Spells on letters',
  'Spells on letters and mouse buttons',
]
/** As a player of 1.5 has it, whose file goes around: W, A, S and D move, and the letters beside them cast. */
const ON_LETTERS: Record<string, string> = {
  'row 192': 'F',
  'spell 2': 'Q',
  'spell 3': 'E',
  'spell 14': 'R',
  'spell 4': 'T',
  'spell 12': 'Z',
  'spell 9': 'X',
  'spell 5': 'C',
  'spell 17': 'V',
  'building 1': 'Ctrl+Q',
  'building 4': 'Ctrl+E',
  'building 8': 'Ctrl+R',
  'building 7': 'Ctrl+F',
}
const ON_MOUSE: Record<string, string> = {
  shaman: 'Mouse4',
  'deselect one': 'Mouse5',
  'deselect several': 'Ctrl+Mouse5',
}
/** They give their letters away: turning, the places of the camera, and what was on T and F. */
const GIVEN_UP = [
  'turn left',
  'turn right',
  ...[30, 31, 32, 33, 34, 35, 36, 37].map(row => `row ${row}`),
  'find',
  'full screen',
]
const SETS: Record<string, { original: boolean; without: string[]; keys: Record<string, string> }> =
  {
    [WASD]: { original: false, without: [], keys: {} },
    [ORIGINAL]: { original: true, without: [], keys: {} },
    [LETTERS]: { original: false, without: GIVEN_UP, keys: ON_LETTERS },
    [AND_MOUSE]: {
      original: false,
      without: GIVEN_UP,
      keys: { ...ON_LETTERS, ...ON_MOUSE },
    },
  }

/** 'Ctrl+B' in the words of the file, and back. */
function inFile(key: string): FileKey | undefined {
  const words = key.replace(ANY, '').split('+')
  const code = keyOf(words.pop()!)
  const flags = MODIFIERS.reduce((sum, [name, bit]) => sum + (words.includes(name) ? bit : 0), 0)
  return code === undefined
    ? undefined
    : { key: code, flags: key.startsWith(ANY) ? ANY_FLAG : flags }
}
/** In the order of `OwnActions`. Nothing if it is no key. */
function inOrder(key: string): string | undefined {
  const words = key.replace(ANY, '').split('+')
  const own = words.pop()!
  const isKnown = words.every(word => MODIFIERS.some(([name]) => name === word))
  const known = isKnown && !NEVER.includes(own) ? inFile(key) : undefined
  return known && inWords(known)
}
function inWords({ key, flags }: FileKey): string | undefined {
  const place = placeOf(key)
  if (place === undefined) return undefined
  if (flags & ANY_FLAG) return ANY + place
  return [...MODIFIERS.filter(([, bit]) => flags & bit).map(([name]) => name), place].join('+')
}
/** Any is any, and what is needed is looked at. A file that somebody has written can say both. */
const sensible = (flags: number) =>
  flags & ANY_FLAG ? ANY_FLAG : flags & 0x3f & ~((flags & 7) << 3)
const isLike = (a: FileKey, b: FileKey) => a.key === b.key && a.flags === b.flags
/** One press would be for both. */
const isClash = (a: FileKey, b: FileKey) =>
  a.key === b.key && ((a.flags | b.flags) & ANY_FLAG ? true : (a.flags & 7) === (b.flags & 7))
/** World view at once is also on Ctrl+Enter, in the original too, and that one stays. */
const isTwin = (values: readonly number[], { key, flags }: FileKey) =>
  values[0] === 191 && key === 13 && flags === 2
/** Of the camera: the one with Shift goes, if the same is there without, see `holdOf`. */
const merged = (keys: readonly FileKey[]): FileKey[] =>
  keys.filter(({ key, flags }) => {
    const slower = { key, flags: flags & ~SHIFT }
    return flags & ANY_FLAG || !(flags & SHIFT) || !keys.some(one => isLike(one, slower))
  })
/** Of the camera: the page shows both alike. */
const isSameHold = (a: FileKey, b: FileKey) => a.key === b.key && (a.flags & 7) === (b.flags & 7)
/** Also for a button that clicks. */
const wordOf = ({ key, flags }: FileKey): string | undefined =>
  inWords({ key, flags: sensible(flags) }) ?? CLICKS[key]
const isKey = <T>(one: T | undefined): one is T => one !== undefined
const flagged = (key: string, name: string) => key.split('+').slice(0, -1).includes(name)
/** As if the player pressed it. */
export function pressOf(key: string): KeyPress {
  const own = key.split('+').at(-1)!
  const isLetter = /^[A-Z]$/.test(own)
  const place = isLetter ? `Key${own}` : /^\d$/.test(own) ? `Digit${own}` : own
  const types: Record<string, string> = { Minus: '-', Equal: '=' }
  return {
    code: place,
    key: types[own] ?? (own.length === 1 ? own.toLowerCase() : own),
    shiftKey: flagged(key, 'Shift'),
    ctrlKey: flagged(key, 'Ctrl'),
    altKey: flagged(key, 'Alt'),
    metaKey: false,
  }
}

/** A key of a set, by its place: they lie around W, A, S and D, whatever letters a keyboard has there. */
function besideCamera(key: string): KeyPress {
  const press = pressOf(key)
  return { ...press, key: letterAt(press.code)?.toLowerCase() ?? press.key }
}

/** As the game begins. */
const FIRST_HABITS: Habits = { camera: false, wheel: true }

/** A file does not know all keys, such as CapsLock, and nothing of mods and the camera. */
interface Kept extends Habits {
  original: boolean
  moves: string
  rows: Record<string, Setting>
  actions: Record<string, string>
  /** What the browser had of the last file then, see `FILE`. */
  file: string | null
  /** They came from a file and nobody has changed them, so the player has them there too. */
  isFile: boolean
}

const isMap = (one: unknown, isGood: (value: unknown) => boolean) =>
  typeof one === 'object' && one !== null && Object.values(one).every(isGood)
const isObject = (one: unknown) => isMap(one, () => true)
const isText = (one: unknown) => typeof one === 'string'
/** Somebody may have written anything there, and nothing may change before that is known. */
function isWhole(one: unknown): one is Kept {
  if (!isObject(one)) return false
  const { original, camera, wheel = true, moves, rows, actions } = one as Kept
  const isBoth = [original, camera, wheel].every(given => typeof given === 'boolean')
  if (!isBoth || !isText(moves) || !isMap(rows, isObject) || !isMap(actions, isText)) return false
  try {
    return isObject(JSON.parse(moves))
  } catch {
    return false
  }
}

/** What own-keys.ts does with the keys of the original. */
interface Rows {
  /** Its key in the words of the file. */
  keyOf(action: number): FileKey | undefined
  /** They get these, and all others none. */
  set(keys: ReadonlyMap<number, FileKey>): void
  /** All of them as they are in the table, by action, and back. */
  kept: Record<string, Setting>
  /** The name on the page. */
  labelOf(name: string): string
  /** Everything has the key that it had at first. */
  readonly isFirst: boolean
  original: boolean
  reset(): void
  /** When its key counts, for our name or `row` and a number. Nothing: always. */
  conditionOf(name: string): (() => boolean) | undefined
  change(name: string, key: KeyPress): boolean
  clear(name: string): void
}

/** The keys of each action, to see later which ones have changed. */
const hadOf = (all: readonly [name: string, values: number[], keys: FileKey[]][]) =>
  Object.fromEntries(all.map(([name, , keys]) => [name, JSON.stringify(keys)]))

export function createKeySets(
  rows: Rows,
  moves: MoveKeys,
  actions: OwnActions
): KeySets & {
  lists(): FirstFit | undefined
  /** A key of the original is another one. */
  changed(): void
  hidden(name: string): string[]
  /** `stays`: a key that only the file has, and the page shows. */
  keepChange(name: string, stays?: FileKey): void
  hiddenKey(name: string, shown?: string): FileKey | undefined
  wouldWork(name: string, key: FileKey, from?: string, isSecond?: boolean): boolean
  /** Something else than the camera has this key in the file. */
  isUsed(key: FileKey): boolean
  restFile(): void
} {
  /** What the keys are, to see whether the player has changed one since. */
  const state = () =>
    JSON.stringify([
      rows.original,
      // Those of the camera by their places: which letters these are is known only later
      ...entries().map(([name, , keys]) => (name in WAYS ? moves.placesOf(name) : keys)),
      extra(),
    ])

  /**
   * A key of the camera in the words of the file. It counts whatever is held. But if the camera has it with Ctrl too,
   * 1.5 would do both then. So each is there just as it is and with Shift, which makes it faster. Not if something else
   * has that. And as on the page, only a key that the camera has alone is its own with Shift too.
   */
  function holdOf(place: string, others: readonly FileKey[]): FileKey[] {
    const { own, held } = apart(place)
    const key = keyOf(letterAt(own) ?? own.replace(/^Digit/, ''))
    if (key === undefined) return []
    const isOn = (flags: number) => moves.isOn(own, flags)
    if (!held && ![1, 2, 3, 4, 5, 6, 7].some(isOn)) return [{ key, flags: ANY_FLAG }]
    const faster = held | SHIFT
    const isFree = !isOn(faster) && !others.some(one => isClash(one, { key, flags: faster }))
    return [held, ...(isOn(0) && isFree ? [faster] : [])].map(flags => ({ key, flags }))
  }
  /** All actions that the file knows: our name, its numbers, and their keys. */
  function entries(): [name: string, values: number[], keys: FileKey[]][] {
    const second = (name: string) => inFile(actions.keyOf(name))
    const others = [
      ...[...ROWS].map(([row, value]): [string, number[], FileKey[]] => [
        `row ${row}`,
        [value],
        [rows.keyOf(row), second(secondOf(row))].filter(isKey),
      ]),
      ...Object.entries(OWN).map(([name, value]): [string, number[], FileKey[]] => [
        name,
        [value],
        [inFile(actions.keyOf(name)), second(secondOf(name))].filter(isKey),
      ]),
    ]
    const taken = others.flatMap(([, , keys]) => keys)
    return [
      ...others,
      ...Object.entries(WAYS).map(([name, values]): [string, number[], FileKey[]] => [
        name,
        values,
        moves.placesOf(name).flatMap(place => holdOf(place, taken)),
      ]),
    ]
  }
  /** What the file has no place for, if it is not as at first. */
  function extra(): KeyFile['Stonehead'] {
    // That one is in the file as long as it has a key
    const isThere = (name: string) => firstOf(name) in OWN && actions.keyOf(name) !== ''
    const names = [...ONLY_OURS, ...ONLY_OURS.map(secondOf)].filter(
      name => !actions.isUntouched(name) && !isThere(name)
    )
    const keys = Object.fromEntries(names.map(name => [name, actions.keyOf(name)]))
    return rows.original && !names.length ? undefined : { modern: !rows.original, keys }
  }

  /** The last file, and what each action had from it. */
  function lastFile(): { file: KeyFile; had: Record<string, string>; counts: boolean } | undefined {
    try {
      const last = JSON.parse(read(FILE) ?? '') as { text: string; had: object; counts?: boolean }
      const { text, had, counts = true } = last
      const file = readFile(text)
      if (file) putRight(file)
      return file && { file: renewed(file), had: { ...had } as Record<string, string>, counts }
    } catch {
      return undefined
    }
  }
  /**
   * A key that could not be taken stays only while it belongs to whom it belonged to then. Else the file would give it
   * to somebody else than the player has.
   */
  function dropLost(file: KeyFile, had: Record<string, string>) {
    const now = entries()
    const owners = (key: FileKey, but: string, keysNow: boolean) =>
      now
        .filter(([name, , keys]) => {
          const all = keysNow ? keys : (JSON.parse(had[name] ?? '[]') as FileKey[])
          return name !== but && all.some(one => isClash(one, key))
        })
        .map(([name]) => name)
        .join()
    for (const [name, values, keys] of now) {
      if (had[name] !== JSON.stringify(keys)) continue
      const before = keysOf(file, values)
      const isLost = (key: FileKey) =>
        placeOf(key.key) !== undefined &&
        !isTwin(values, key) &&
        !keys.some(one => isLike(one, key)) &&
        owners(key, name, true) !== owners(key, name, false)
      const stays = before.filter(key => !isLost(key))
      if (stays.length < before.length) setKeys(file, values, stays, isLost)
    }
  }
  /** The file as it would be saved now. */
  function current(): KeyFile {
    const none: Record<string, string> = {}
    const { file, had } = lastFile() ?? { file: firstFile(), had: none }
    // What nobody has changed since stays as it is, also what could not be taken
    for (const [name, values, keys] of entries())
      if (had[name] !== JSON.stringify(keys))
        setKeys(file, values, keys, key => placeOf(key.key) !== undefined && !isTwin(values, key))
    dropLost(file, had)
    const more = extra()
    delete file.Stonehead
    return more ? { ...file, Stonehead: more } : file
  }
  const save = () => writeFile(current())

  /** What the last file says, until a key changes. */
  let known: { lists?: FirstFit; hidden: Map<string, FileKey[]> } | undefined
  let isLooking = false
  /** How the last file gives the keys, with what the player has changed since. Nothing if none counts. */
  function lists(): FirstFit | undefined {
    if (known || isLooking) return known?.lists
    isLooking = true
    try {
      known = { hidden: new Map() }
      if (!lastFile()?.counts) return undefined
      const file = current()
      known = {
        lists: firstFit(file, firstFile(), nameOfValue, rows.conditionOf),
        hidden: new Map(
          entries().map(([name, values, keys]) => [
            name,
            (name in WAYS ? merged(keysOf(file, values)) : keysOf(file, values)).filter(
              ({ key, flags }) => {
                const own = { key, flags: sensible(flags) }
                const isIt = name in WAYS ? isSameHold : isLike
                return placeOf(key) && !isTwin(values, own) && !keys.some(one => isIt(one, own))
              }
            ),
          ])
        ),
      }
    } finally {
      isLooking = false
    }
    return known.lists
  }
  const changed = () => void (known = undefined)
  actions.changed = moves.changed = changed
  moves.given = () => lists()?.holds

  /** Keys of a file that the page has no place for, such as a third one, or one of the camera's for something else. */
  function hidden(name: string): string[] {
    lists()
    return (known?.hidden.get(name) ?? []).map(key => inWords(key)!.replace(ANY, ''))
  }
  /** The player has changed this one on the page: it has only what the page shows, and the file knows it from now on. */
  function keepChange(name: string, stays?: FileKey): void {
    if (!lists()) return
    const file = current()
    const now = entries()
    const [, values, keys] = now.find(([one]) => one === name) ?? []
    if (values && keys)
      setKeys(
        file,
        values,
        [...keys, ...(stays ? [stays] : [])],
        key => placeOf(key.key) !== undefined && !isTwin(values, key)
      )
    putFile({ text: writeFile(file), had: hadOf(now), counts: true })
  }
  /** The one of these that the page shows so. */
  function hiddenKey(name: string, shown?: string): FileKey | undefined {
    lists()
    return known?.hidden.get(name)?.find(key => wordOf(key)?.replace(ANY, '') === shown)
  }
  /**
   * Whether this action would get this key from the player, when what he takes it from has gone. Nothing may stand
   * before it that always has the key.
   */
  function wouldWork(name: string, key: FileKey, from?: string, second = false): boolean {
    if (!lists()) return true
    const row = rowOf(name)
    const slot = second ? secondOf(row ?? name) : name
    const old = row !== undefined && !second ? rows.keyOf(row) : inFile(actions.keyOf(slot))
    // And who had it has to have something from the one that is free then
    return hasIt(name, key, from) && (!from || !old || hasIt(from, old, name))
  }
  function isUsed(key: FileKey): boolean {
    if (!lists()) return false
    return entries().some(
      ([name, , keys]) =>
        !(name in WAYS) &&
        [...keys, ...(known?.hidden.get(name) ?? [])].some(one => isClash(one, key))
    )
  }
  function hasIt(name: string, key: FileKey, from?: string): boolean {
    const file = structuredClone(current())
    const valuesOf = (one: string) => entries().find(([other]) => other === one)?.[1] ?? []
    const isIt = (one: FileKey) => one.key === key.key && sensible(one.flags) === key.flags
    if (from)
      setKeys(
        file,
        valuesOf(from),
        keysOf(file, valuesOf(from)).filter(one => !isIt(one))
      )
    const values = valuesOf(name)
    // One that only we have, or a mod: the file does not know it
    if (!values.length) return lists()!.find(key.key, key.flags & 7, PRESS) === undefined
    setKeys(file, values, [key])
    const entry = file.ControlTable.Actions[`value${key.key}`]?.find(
      one => values.includes(one.Value) && isIt({ key: one.KeyValue, flags: one.ShiftFlags })
    )
    const fit = firstFit(file, firstFile(), nameOfValue, rows.conditionOf)
    return entry !== undefined && !fit.isDead(entry)
  }
  function putFile(one: { text: string; had: Record<string, string>; counts: boolean } | null) {
    write(FILE, one ? JSON.stringify(one) : undefined)
    told = undefined
    changed()
  }
  /** It is still there for what only it has, but the keys are others now. */
  function restFile() {
    const last = read(FILE)
    if (last === null) return
    try {
      putFile({ ...JSON.parse(last), counts: false })
    } catch {
      putFile(null)
    }
  }

  /** What works in this file, as an action and its key. So nothing can refuse it, whatever else is on that key. */
  function worksIn(file: KeyFile): Set<string> {
    const fit = firstFit(file, firstFile(), nameOfValue, rows.conditionOf)
    const all = [
      ...Object.values(file.ControlTable.Actions).flat(),
      ...file.ControlTable.HoldActions,
    ]
    return new Set(
      all
        .filter(one => (NAMES.has(one.Value) || isHold(one.Value)) && !fit.isDead(one))
        .map(
          one =>
            `${nameOfValue(one.Value) ?? one.Value} ${wordOf({ key: one.KeyValue, flags: one.ShiftFlags })}`
        )
    )
  }
  let told: Set<string> | undefined
  actions.isGiven = (name, key) => {
    if (!told) {
      const last = lastFile()
      told = last?.counts ? worksIn(last.file) : new Set()
    }
    return told.has(`${firstOf(name)} ${key}`)
  }

  /** What the player has changed and does nothing here, or never gets its key in 1.5 either. It stays in the file. */
  function notHere(file: KeyFile): string[] {
    const works = worksIn(file)
    return changedKeys(file)
      .filter(({ value, key, flags }) => {
        const word = wordOf({ key, flags })
        return word === undefined || !works.has(`${nameOfValue(value) ?? value} ${word}`)
      })
      .map(({ value, ...key }) => {
        const way = Object.keys(WAYS).find(name => WAYS[name]!.includes(value))
        const own = NAMES.get(value)
        const name = way ? rows.labelOf(way) : (NOT_HERE[value] ?? (own && rows.labelOf(own)))
        const isKnown = name !== undefined && rowOf(name) === undefined
        const word = (wordOf(key) ?? `key ${key.key}`).replace(ANY, '')
        return `${isKnown ? name : `Action ${value}`}: ${word}`
      })
  }

  function open(text: string, habits: Habits = FIRST_HABITS): Opened | undefined {
    const file = readFile(text)
    if (!file) return undefined
    keep(habits)
    const moved = putRight(file)
    const works = worksIn(renewed(file))
    const { modern = false, keys: ours = {} } = file.Stonehead ?? {}
    const camera = new Map<string, KeyPress>()
    const own = new Map<string, string>()
    const game = new Map<number, FileKey>()
    /** The page shows two keys of an action. The others work too, see `lists`. */
    const both = (
      name: string,
      values: number[],
      take: (name: string, key: FileKey) => unknown
    ) => {
      // The file goes by the keys. So the one that it has from the start comes first
      const first = firstKeys(values)
      const isFirst = (key: FileKey) => first.some(one => isLike(one, key))
      const keys = keysOf(file, values)
        .map(({ key, flags }) => ({ key, flags: sensible(flags) }))
        .filter(key => !isTwin(values, key) && placeOf(key.key) !== undefined)
        .filter(key => name in WAYS || works.has(`${name} ${inWords(key)}`))
      const inTurn = [...keys.filter(isFirst), ...keys.filter(key => !isFirst(key))]
      const sorted = name in WAYS ? merged(inTurn) : inTurn
      for (const [i, key] of sorted.slice(0, 2).entries())
        take(i ? secondOf(rowOf(name) ?? name) : name, key)
    }
    for (const [name, values] of Object.entries(WAYS))
      both(name, values, (slot, key) => {
        const word = placeOf(key.key)!
        const isLetter = /^[A-Z]$/.test(word)
        const press = {
          ...pressOf(inWords(key)!.replace(ANY, '')),
          ...(isLetter && { code: placeOfLetter(word) }),
        }
        const isFree = ![...camera.values()].some(
          one => one.code === press.code && heldWith(one) === heldWith(press)
        )
        return isFree && camera.set(slot, press)
      })
    for (const [row, value] of ROWS)
      both(`row ${row}`, [value], (slot, key) =>
        isSecond(slot) ? own.set(slot, inWords(key)!) : game.set(row, key)
      )
    for (const [name, value] of Object.entries(OWN))
      both(name, [value], (slot, key) => own.set(slot, inWords(key)!))
    for (const [name, key] of Object.entries(ours)) {
      const wanted = key && inOrder(key)
      if (ONLY_OURS.includes(firstOf(name)) && wanted !== undefined) own.set(name, wanted)
    }

    rows.original = !modern
    moves.give(camera)
    // From here on the file says what may be on one key
    putFile({ text, had: {}, counts: true })
    rows.set(game)
    const others = (name: string) =>
      isOfMod(name) ? 'stays' : ONLY_OURS.includes(name) ? 'first' : 'none'
    const before = new Map(
      actions
        .keys()
        .flatMap(({ action }) => [action, secondOf(action)])
        .map(name => [name, actions.keyOf(name)])
    )
    const gone = actions
      .set(own, others)
      .filter(isOfMod)
      .map(name => `${rows.labelOf(firstOf(name))}: ${before.get(name) ?? ''}`)
    putFile({ text, had: hadOf(entries()), counts: true })
    write(SET, JSON.stringify([OPENED, state()]))
    const lines = [...new Set([...notHere(renewed(file)), ...gone])]
    const more = lines.length - LINES
    return {
      left: more > 0 ? [...lines.slice(0, LINES), `And ${more} more`] : lines,
      wrong: moved.length,
    }
  }

  /** What the player has chosen last, and the keys right after that. */
  function lastSet(): string[] {
    try {
      const last = JSON.parse(read(SET) ?? '[]') as unknown
      return Array.isArray(last) ? last : []
    } catch {
      return []
    }
  }
  function nowOf(): string | undefined {
    if (rows.isFirst) return rows.original ? ORIGINAL : WASD
    const [name, was] = lastSet()
    return name && name in SETS && was === state() ? name : undefined
  }
  /** The keys that the player has made himself, if he has. The last ones come first. */
  function keep({ camera, wheel }: Habits) {
    if (nowOf()) return
    const { original, kept: rowsNow } = rows
    const [from, was] = lastSet()
    const now: Kept = {
      original,
      camera,
      moves: moves.kept,
      rows: rowsNow,
      actions: actions.all,
      file: read(FILE),
      isFile: from === OPENED && was === state(),
      wheel,
    }
    const isNew = (one: Kept) => JSON.stringify(one) !== JSON.stringify(now)
    const all = [now, ...keptOnes().filter(isNew)]
    // First those of files, which the player has anyway
    while (all.length > MOST_KEPT)
      all.splice(
        all.findLastIndex(one => one.isFile),
        1
      )
    write(KEPT, JSON.stringify(all))
  }
  function keptOnes(): Kept[] {
    try {
      const all = JSON.parse(read(KEPT) ?? '[]') as unknown
      // Before there was a switch for it the wheel always zoomed
      return Array.isArray(all)
        ? all.filter(isWhole).map(one => ({ ...one, wheel: one.wheel ?? true }))
        : []
    } catch {
      return []
    }
  }
  function bringOwn(place: number, habits: Habits = FIRST_HABITS) {
    const all = keptOnes()
    const kept = all[place]
    if (!kept) return { gone: [], habits }
    write(KEPT, JSON.stringify(all.filter(one => one !== kept)))
    keep(habits)
    write(FILE, kept.file ?? undefined)
    told = undefined
    rows.original = kept.original
    moves.kept = kept.moves
    rows.kept = kept.rows
    const keys = new Map(Object.entries(kept.actions))
    const before = actions.all
    // A mod that has come since keeps its key, if that is free. And so does an action of ours that is new
    const gone = actions.set(keys, name => (isOfMod(name) ? 'stays' : 'first'))
    changed()
    write(SET, kept.isFile ? JSON.stringify([OPENED, state()]) : undefined)
    return {
      gone: gone.map(
        name => `${rows.labelOf(firstOf(name))}: ${keys.get(name) ?? before[name] ?? ''}`
      ),
      habits: { camera: kept.camera, wheel: kept.wheel },
    }
  }
  function choose(name: string, habits: Habits = FIRST_HABITS): string[] {
    const set = SETS[name]
    if (!set) return []
    keep(habits)
    const away = actions.putAway(isOfMod)
    restFile()
    rows.original = set.original
    rows.reset()
    for (const one of set.without) rows.clear(one)
    const refused = Object.entries(set.keys)
      .map(([one, key]) => [one, besideCamera(key)] as const)
      .filter(([one, key]) => !rows.change(one, key))
      .map(([one, { key }]) => `${rows.labelOf(one)}: ${key.toUpperCase()}`)
    const gone = actions.giveBack(away)
    write(SET, JSON.stringify([name, state()]))
    return [
      ...refused,
      ...gone.map(one => `${rows.labelOf(firstOf(one))}: ${away.get(one)!.replace(ANY, '')}`),
    ]
  }

  return {
    names: Object.keys(SETS),
    get now() {
      return nowOf()
    },
    get kept() {
      return keptOnes().length
    },
    keep,
    bringOwn,
    get isOriginal() {
      return rows.original
    },
    choose,
    save,
    open,
    lists,
    changed,
    hidden,
    keepChange,
    hiddenKey,
    wouldWork,
    isUsed,
    restFile,
  }
}

function read(place: string): string | null {
  try {
    return localStorage.getItem(place)
  } catch {
    return null
  }
}
function write(place: string, text: string | undefined): void {
  try {
    if (text === undefined) localStorage.removeItem(place)
    else localStorage.setItem(place, text)
  } catch {
    // The browser refuses: then it is not known after the page closes
  }
}
