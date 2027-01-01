/** Keys as a whole: the sets to choose from, and the file of version 1.5. */
import type { KeyPress, KeySets, Opened } from '../parts.ts'
import { ANY, type OwnActions } from './actions.ts'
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
import type { MoveKeys } from './move-keys.ts'
import type { Setting } from './own-keys.ts'
import { firstOf, isSecond, rowOf, secondOf } from './second.ts'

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
const ANY_FLAG = 0x40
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
/** Ours that the file has no number for, or not at first. They stand behind it. */
const ONLY_OURS = ['find', 'idle', 'add idle', 'take down', 'building 17']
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

/** A file does not know all keys, such as CapsLock, and nothing of mods and the camera. */
interface Kept {
  original: boolean
  camera: boolean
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
  const { original, camera, moves, rows, actions } = one as Kept
  const isBoth = typeof original === 'boolean' && typeof camera === 'boolean'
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
  /** They get these, and all others none. Gives those that did not get theirs. */
  set(keys: ReadonlyMap<number, FileKey>): number[]
  /** All of them as they are in the table, by action, and back. */
  kept: Record<string, Setting>
  /** The name on the page. */
  labelOf(name: string): string
  /** Everything has the key that it had at first. */
  readonly isFirst: boolean
  original: boolean
  reset(): void
  change(name: string, key: KeyPress): boolean
  clear(name: string): void
}

export function createKeySets(rows: Rows, moves: MoveKeys, actions: OwnActions): KeySets {
  /** What the keys are, to see whether the player has changed one since. */
  const state = () =>
    JSON.stringify([
      rows.original,
      // Those of the camera by their places: which letters these are is known only later
      ...entries().map(([name, , keys]) => (name in WAYS ? moves.placesOf(name) : keys)),
      extra(),
    ])

  /** All actions that the file knows: our name, its numbers, and their keys. */
  function entries(): [name: string, values: number[], keys: FileKey[]][] {
    const second = (name: string) => inFile(actions.keyOf(name))
    return [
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
      ...Object.entries(WAYS).map(([name, values]): [string, number[], FileKey[]] => [
        name,
        values,
        moves
          .placesOf(name)
          .map(place => keyOf(letterAt(place) ?? place.replace(/^Digit/, '')))
          .filter(isKey)
          .map(key => ({ key, flags: ANY_FLAG })),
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
  function lastFile(): { file: KeyFile; had: Record<string, string> } | undefined {
    try {
      const { text, had } = JSON.parse(read(FILE) ?? '') as { text: string; had: object }
      const file = readFile(text)
      if (file) putRight(file)
      return file && { file: renewed(file), had: { ...had } as Record<string, string> }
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
  function save(): string {
    const { file, had } = lastFile() ?? { file: firstFile(), had: {} }
    // What nobody has changed since stays as it is, also what could not be taken
    for (const [name, values, keys] of entries())
      if (had[name] !== JSON.stringify(keys))
        setKeys(file, values, keys, key => placeOf(key.key) !== undefined && !isTwin(values, key))
    dropLost(file, had)
    const more = extra()
    delete file.Stonehead
    return writeFile(more ? { ...file, Stonehead: more } : file)
  }

  /** Keys that the player has given to something that is not here. They stay in the file. */
  function notHere(file: KeyFile): string[] {
    const known = new Set([...ROWS.values(), ...Object.values(OWN), ...Object.values(WAYS).flat()])
    return changedKeys(file)
      .filter(({ value, isFixed }) => isFixed || !known.has(value))
      .map(({ value, ...key }) => {
        const way = Object.keys(WAYS).find(name => WAYS[name]!.includes(value))
        const name = way ? rows.labelOf(way) : (NOT_HERE[value] ?? `Action ${value}`)
        return `${name}: ${(inWords(key) ?? CLICKS[key.key] ?? `key ${key.key}`).replace(ANY, '')}`
      })
  }

  function open(text: string, hasCamera = false): Opened | undefined {
    const file = readFile(text)
    if (!file) return undefined
    keep(hasCamera)
    const moved = putRight(file)
    const { modern = false, keys: ours = {} } = file.Stonehead ?? {}
    const left: string[] = []
    const fails = (name: string, key: FileKey | string) => {
      const word =
        typeof key === 'string' ? key : (inWords(key) ?? CLICKS[key.key] ?? `key ${key.key}`)
      left.push(`${rows.labelOf(name)}: ${word.replace(ANY, '')}`)
    }
    const camera = new Map<string, KeyPress>()
    const own = new Map<string, string>()
    const game = new Map<number, FileKey>()
    /** The first two keys of an action. We have no more. */
    const both = (
      name: string,
      values: number[],
      take: (name: string, key: FileKey) => unknown
    ) => {
      // The file goes by the keys. So the one that it has from the start comes first
      const first = firstKeys(values)
      const isFirst = (key: FileKey) => first.some(one => isLike(one, key))
      // A click that it has from the start works here without it
      const isClick = (key: FileKey) => placeOf(key.key) === undefined && isFirst(key)
      const keys = keysOf(file, values)
        .map(({ key, flags }) => ({ key, flags: sensible(flags) }))
        .filter(key => !isTwin(values, key) && !isClick(key))
      const sorted = [...keys.filter(isFirst), ...keys.filter(key => !isFirst(key))]
      for (const [i, key] of sorted.entries()) {
        const slot = i ? secondOf(rowOf(name) ?? name) : name
        const place = placeOf(key.key)
        const mayBe = i < 2 && place !== undefined && !NEVER.includes(place)
        if (!mayBe || !take(slot, key)) fails(name, key)
      }
    }
    for (const [name, values] of Object.entries(WAYS))
      both(name, values, (slot, key) => {
        const word = placeOf(key.key)!
        const isLetter = /^[A-Z]$/.test(word)
        const press = { ...pressOf(word), ...(isLetter && { code: placeOfLetter(word) }) }
        const isFree =
          press.code !== 'Tab' && ![...camera.values()].some(one => one.code === press.code)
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
    for (const row of rows.set(game)) fails(`row ${row}`, game.get(row)!)
    const others = (name: string) =>
      isOfMod(name) ? 'stays' : ONLY_OURS.includes(name) ? 'first' : 'none'
    const before = new Map(
      actions
        .keys()
        .flatMap(({ action }) => [action, secondOf(action)])
        .map(name => [name, actions.keyOf(name)])
    )
    for (const name of actions.set(own, others))
      fails(firstOf(name), own.get(name) ?? before.get(name) ?? '')
    const had = Object.fromEntries(entries().map(([name, , keys]) => [name, JSON.stringify(keys)]))
    write(FILE, JSON.stringify({ text, had }))
    write(SET, JSON.stringify([OPENED, state()]))
    const lines = [...new Set([...left, ...notHere(renewed(file))])]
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
  function keep(camera: boolean) {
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
      return Array.isArray(all) ? all.filter(isWhole) : []
    } catch {
      return []
    }
  }
  function bringOwn(place: number, camera = false) {
    const all = keptOnes()
    const kept = all[place]
    if (!kept) return { gone: [], camera }
    write(KEPT, JSON.stringify(all.filter(one => one !== kept)))
    keep(camera)
    rows.original = kept.original
    moves.kept = kept.moves
    rows.kept = kept.rows
    const keys = new Map(Object.entries(kept.actions))
    const before = actions.all
    // A mod that has come since keeps its key, if that is free. And so does an action of ours that is new
    const gone = actions.set(keys, name => (isOfMod(name) ? 'stays' : 'first'))
    write(FILE, kept.file ?? undefined)
    write(SET, kept.isFile ? JSON.stringify([OPENED, state()]) : undefined)
    return {
      gone: gone.map(
        name => `${rows.labelOf(firstOf(name))}: ${keys.get(name) ?? before[name] ?? ''}`
      ),
      camera: kept.camera,
    }
  }
  function choose(name: string, camera = false): string[] {
    const set = SETS[name]
    if (!set) return []
    keep(camera)
    const away = actions.putAway(isOfMod)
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
