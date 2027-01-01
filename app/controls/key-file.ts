/**
 * The key file of version 1.5 of the community: `key_def.json` in its folder SAVE. Players give each other theirs, so
 * ours reads and writes the same one. It numbers the actions nearly as the original does, and keys as Windows does.
 * What it has and we do not stays in it. Nothing of the game and no page in here.
 */

/** One key of one action, in the order in which 1.5 writes it. */
export interface Entry {
  Value: number
  /** 1 press, 2 held, 4 release, 8 a key and no letter. */
  ActionFlags: number
  KeyValue: number
  /** As `key_binding.modifiers` of the original: needed, not looked at, and 0x40 for any. */
  ShiftFlags: number
  Function: number
  Flags: number
  /** The same as a choice on its page. */
  KeyModifier: number
}
/** What only we have, behind what 1.5 reads: see `own-keys.ts`. */
export interface Extra {
  modern?: boolean
  keys?: Record<string, string>
}
export interface KeyFile {
  ControlTable: {
    VERSION: number
    Actions: Record<string, Entry[]>
    HoldActions: Entry[]
    keyCount: number
  }
  Stonehead?: Extra
}
/** A key with what has to be held, as in the file. */
export interface FileKey {
  key: number
  flags: number
}

/** The file of build 4752. Another number, and 1.5 throws all keys away. */
const VERSION = 17
/** Lists in `Actions`, one for each key. */
const LISTS = 261
const HELD = 2
/** `Function`: an own building is under the pointer, and one is in hand. */
const HAS_MOMENT = [22, 25]
/** `ShiftFlags`: any, and Ctrl. */
const [ANY, CTRL] = [0x40, 2]
/** `KeyModifier` for what is needed of Shift, Ctrl and Alt, and for any. */
const [CHOICES, CHOICE_ANY] = [[0, 3, 1, 5, 2, 6, 4, 7], 8]
/** How many of Shift, Ctrl and Alt it does not look at. */
const wide = ({ ShiftFlags: flags }: Pick<Entry, 'ShiftFlags'>) =>
  flags & ANY ? 4 : [8, 16, 32].filter(bit => flags & bit).length
const choiceOf = (flags: number) => (flags & ANY ? CHOICE_ANY : CHOICES[flags & 7]!)
/** A file is smaller than this by far, and has fewer entries. */
const [LONGEST, MOST] = [1_000_000, 2000]

/**
 * The first keys of 1.5, in its order: action, key, `ShiftFlags`, `ActionFlags`, `Flags`, `Function`. They are those
 * of the original. Nothing is on key 0.
 */
const FIRST = `
  223 256 64 9 0 43; 222 256 64 10 0 1; 224 257 64 10 0 1; 221 46 64 9 8 43; 216 115 4 9 0 0; 218 13 4 9 1
  42; 215 73 64 9 0 0; 201 67 1 9 5 38; 202 69 2 9 2 0; 1 38 64 10 1 1; 1 104 64 10 1 1; 2 40 64 10 1 1; 2
  98 64 10 1 1; 3 46 64 10 1 1; 193 100 64 10 1 1; 4 34 64 10 1 1; 194 102 64 10 1 1; 5 37 64 10 1 1; 195
  103 64 10 1 1; 6 39 64 10 1 1; 196 105 64 10 1 1; 164 36 0 9 1 2; 165 35 0 9 1 2; 15 80 0 9 0 0; 16 84 0
  9 2 0; 170 13 0 9 0 3; 180 256 0 9 1 4; 179 257 0 12 1 4; 179 27 0 9 5 4; 69 13 0 9 1 5; 69 27 0 9 5 5;
  71 9 0 9 4 0; 72 9 64 12 4 0; 73 122 0 9 4 6; 74 112 0 9 2 6; 76 113 0 9 2 6; 77 114 0 9 2 6; 78 115 0 9
  2 6; 75 116 0 9 2 6; 19 121 0 9 1 7; 20 123 0 9 3 0; 21 13 0 9 1 0; 191 13 1 9 1 0; 191 13 2 9 1 0; 265
  190 0 9 5 45; 266 188 0 9 5 45; 267 79 0 9 5 45; 22 112 0 9 1 0; 23 112 2 9 3 0; 27 113 0 9 3 0; 28 114
  0 9 3 0; 26 115 0 9 7 0; 25 116 1 9 5 8; 29 112 1 9 7 0; 171 117 0 9 5 8; 44 219 0 9 3 0; 45 222 0 9 3
  0; 54 117 2 9 3 0; 55 118 2 9 3 0; 56 117 1 9 3 0; 57 118 1 9 3 0; 58 117 2 9 3 0; 59 118 2 9 3 0; 60
  117 3 9 3 0; 61 118 3 9 3 0; 43 189 0 9 1 0; 42 187 0 9 1 0; 62 189 1 9 0 0; 63 187 1 9 0 0; 64 119 0 9
  2 0; 65 119 1 9 0 0; 66 120 0 9 2 0; 67 120 1 9 0 0; 149 27 0 9 5 9; 150 13 0 9 1 10; 150 13 0 9 1 10;
  150 89 0 9 1 10; 151 78 0 9 1 10; 151 27 0 9 5 10; 211 88 4 9 2 0; 203 81 4 9 2 0; 204 81 64 12 2 40;
  209 90 4 9 2 0; 204 90 64 12 2 40; 210 65 4 9 2 0; 204 65 64 12 2 40; 212 83 4 9 2 0; 204 83 64 12 2 40;
  217 72 4 9 2 0; 204 72 64 12 2 40; 213 90 4 9 4 38; 204 90 64 12 4 40; 214 65 64 9 0 38; 70 87 4 9 2 0;
  204 87 64 12 2 40; 205 38 4 9 2 40; 206 40 4 9 2 40; 207 37 4 9 2 40; 208 39 4 9 2 40; 166 165 64 9 2 0;
  166 164 64 9 2 0; 167 165 64 12 2 0; 167 164 64 12 2 0; 79 55 0 9 7 0; 80 48 0 9 3 0; 87 77 0 9 1 0; 88
  75 0 9 0 0; 185 66 0 9 0 0; 89 222 0 9 1 0; 90 222 1 9 1 0; 186 68 0 9 0 0; 91 78 0 9 0 0; 92 83 0 9 1
  11; 187 71 0 9 0 0; 225 79 0 9 0 0; 85 190 0 9 0 0; 93 223 0 9 2 0; 94 223 64 12 2 0; 177 188 0 9 2 0;
  178 188 64 12 2 0; 98 256 4 9 2 12; 97 257 4 9 2 12; 190 256 24 9 0 14; 188 256 4 9 0 15; 189 257 4 9 0
  15; 99 256 0 12 0 16; 100 256 2 12 0 16; 102 256 64 12 0 17; 101 257 64 12 0 18; 101 27 0 9 4 18; 126 49
  1 9 0 0; 127 50 1 9 0 0; 128 51 1 9 0 0; 129 52 1 9 0 0; 130 53 1 9 0 0; 131 54 1 9 0 0; 132 49 16 9 0
  19; 133 50 16 9 0 19; 134 51 16 9 0 19; 135 52 16 9 0 19; 136 53 16 9 0 19; 137 54 16 9 0 19; 138 49 20
  9 0 19; 139 50 20 9 0 19; 140 51 20 9 0 19; 141 52 20 9 0 19; 142 53 20 9 0 19; 143 54 20 9 0 19; 144 72
  0 9 1 0; 145 76 0 9 0 0; 174 76 1 9 0 0; 152 86 4 9 3 0; 30 90 1 9 1 0; 31 88 1 9 1 0; 32 67 1 9 1 0; 33
  86 1 9 1 0; 34 90 0 9 1 0; 35 88 0 9 1 0; 36 67 0 9 1 0; 37 86 0 9 1 0; 169 8 0 9 0 0; 146 8 1 9 0 19;
  147 258 0 9 1 20; 148 258 0 12 1 21; 109 256 1 9 0 22; 110 256 4 9 0 22; 112 256 0 12 0 36; 103 256 40 9
  1 23; 104 256 42 9 1 23; 106 256 64 12 1 24; 113 256 0 12 0 25; 114 256 2 12 0 25; 114 256 4 12 0 25;
  118 257 64 12 0 25; 117 32 0 9 0 25; 115 257 1 12 0 26; 116 257 1 12 0 27; 118 27 0 9 4 25; 181 161 64 9
  0 0; 182 161 64 12 0 0; 181 160 64 9 0 0; 182 160 64 12 0 0; 183 165 64 9 0 0; 184 165 64 12 0 0; 183
  164 64 9 0 0; 184 164 64 12 0 0; 120 256 40 12 0 28; 121 256 42 12 0 28; 125 257 64 12 0 29; 125 27 40 9
  4 29; 111 256 1 12 0 30; 107 257 0 9 1 35; 108 257 0 12 1 31; 82 32 0 9 0 32; 83 32 64 9 1 33; 81 32 0 9
  0 0; 154 65 0 9 3 0; 156 65 2 9 3 0; 155 65 64 12 3 2; 158 38 0 9 3 2; 159 40 0 9 3 2; 160 37 0 9 3 2;
  161 39 0 9 3 2; 162 37 1 9 3 2; 163 39 1 9 3 2; 164 36 0 9 3 2; 153 258 0 9 1 34; 168 96 0 9 1 0; 173
  257 1 12 0 37; 0 121 1 12 0 41; 192 0 0 12 2 0; 199 45 64 9 0 0; 198 36 64 9 0 0; 200 33 64 9 0 0; 219
  68 1 9 2 0; 220 82 1 9 0 0; 226 67 4 9 0 0; 227 0 64 9 0 0; 228 0 64 9 0 0; 229 0 64 9 0 0; 230 0 64 9 0
  0; 231 0 64 9 0 0; 232 0 64 9 0 0; 233 0 64 9 0 0; 234 0 64 9 0 0; 235 0 64 9 0 0; 236 0 64 9 0 0; 237 0
  64 9 0 0; 238 0 64 9 0 0; 239 0 64 9 0 0; 240 0 64 9 0 0; 241 0 64 9 0 0; 242 0 64 9 0 0; 243 0 64 9 0
  0; 244 0 64 9 0 0; 245 0 64 9 0 0; 246 0 64 9 0 0; 247 0 64 9 0 0; 248 0 64 9 0 0; 249 0 64 9 0 0; 250 0
  64 9 0 0; 251 0 64 9 0 0; 252 0 64 9 0 0; 253 0 64 9 0 0; 254 0 64 9 0 0; 255 0 64 9 0 0; 256 0 64 12 0
  29; 257 0 64 12 0 29; 38 0 64 9 1 0; 39 0 64 9 1 0; 40 0 64 9 1 0; 41 0 64 9 1 0; 66 0 64 9 0 0; 64 0 64
  9 0 0; 258 0 64 9 0 0; 259 0 64 9 0 0; 260 0 64 9 0 0; 261 0 64 9 0 0; 262 0 64 9 0 0; 263 0 64 9 0 0;
  264 0 64 9 0 0`

const firstEntries = (): Entry[] =>
  FIRST.trim()
    .split(/;\s*/)
    .map(row => {
      const [Value, KeyValue, ShiftFlags, ActionFlags, Flags, Function] = row
        .split(/\s+/)
        .map(Number) as [number, number, number, number, number, number]
      const KeyModifier = choiceOf(ShiftFlags)
      return { Value, ActionFlags, KeyValue, ShiftFlags, Function, Flags, KeyModifier }
    })

/** As 1.5 writes it when nobody has changed anything. */
export function firstFile(): KeyFile {
  const file: KeyFile = {
    ControlTable: { VERSION, Actions: {}, HoldActions: [], keyCount: 0 },
  }
  for (let i = 0; i < LISTS; i++) file.ControlTable.Actions[`value${i}`] = []
  for (const entry of firstEntries()) append(file, entry)
  count(file)
  return file
}

const append = ({ ControlTable: { Actions, HoldActions } }: KeyFile, entry: Entry): void =>
  void (entry.ActionFlags & HELD ? HoldActions : (Actions[`value${entry.KeyValue}`] ??= [])).push(
    entry
  )
function add({ ControlTable: { Actions, HoldActions } }: KeyFile, entry: Entry): void {
  if (entry.ActionFlags & HELD) HoldActions.push(entry)
  else {
    const list = (Actions[`value${entry.KeyValue}`] ??= [])
    // Behind what always fits it would never get the key. So what has its moment comes before that, and what wants
    // just these of Shift, Ctrl and Alt before what does not look at them
    const at = list.findIndex(
      one => !one.Function && (HAS_MOMENT.includes(entry.Function) || wide(one) > wide(entry))
    )
    list.splice(at < 0 ? list.length : at, 0, entry)
  }
}
const all = ({ ControlTable: { Actions, HoldActions } }: KeyFile): Entry[] => [
  ...Object.values(Actions).flat(),
  ...HoldActions,
]
function count(file: KeyFile): void {
  file.ControlTable.keyCount = all(file).length
}

const isWhole = (value: unknown, most: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most
const NUMBERS: [name: keyof Entry, most: number][] = [
  ['Value', 9999],
  ['ActionFlags', 255],
  ['KeyValue', 9999],
  ['ShiftFlags', 255],
  ['Function', 9999],
  ['Flags', 255],
  ['KeyModifier', 255],
]
const isEntry = (one: unknown): one is Entry =>
  typeof one === 'object' &&
  one !== null &&
  NUMBERS.every(([name, most]) => isWhole((one as Entry)[name], most))
const isList = (list: unknown): list is Entry[] => Array.isArray(list) && list.every(isEntry)

/** Nothing if this is no such file. Anybody can have written it. */
export function readFile(text: string): KeyFile | undefined {
  if (text.length > LONGEST) return undefined
  try {
    const { ControlTable: table, Stonehead } = JSON.parse(text) as KeyFile
    const { VERSION: version, Actions, HoldActions, keyCount } = table
    if (!isWhole(version, 9999) || !isWhole(keyCount, 99999) || !isList(HoldActions)) return
    if (typeof Actions !== 'object' || Array.isArray(Actions)) return
    for (const [name, list] of Object.entries(Actions))
      if (!/^value\d+$/.test(name) || !isList(list)) return
    if (Object.values(Actions).flat().length + HoldActions.length > MOST) return
    const extra = readExtra(Stonehead)
    return { ControlTable: table, ...(extra && { Stonehead: extra }) }
  } catch {
    return undefined
  }
}
const isText = ([, key]: [string, unknown]) => typeof key === 'string' && key.length < 40
function readExtra(said: unknown): Extra | undefined {
  if (typeof said !== 'object' || said === null) return undefined
  const { modern, keys } = said as Extra
  return {
    modern: modern === true,
    keys: Object.fromEntries(Object.entries({ ...keys }).filter(isText)),
  }
}

/** Puts each entry into the list of its key, and gives those that stood elsewhere: 1.5 looks for them only there. */
export function putRight(file: KeyFile): Entry[] {
  const { Actions } = file.ControlTable
  const wrong: Entry[] = []
  for (const [name, list] of Object.entries(Actions)) {
    const isHere = (one: Entry) => name === `value${one.KeyValue}`
    wrong.push(...list.filter(one => !isHere(one)))
    remove(list, one => !isHere(one))
  }
  for (const entry of wrong) append(file, entry)
  return wrong
}

/** With four spaces, as 1.5 does it: what nobody has changed comes out as it came in. */
export const writeFile = (file: KeyFile): string => JSON.stringify(file, undefined, 4)

/** An older file as 1.5 would read it today. It has the same keys, other flags and fewer actions. */
export function renewed(file: KeyFile): KeyFile {
  const copy = structuredClone(file)
  if (copy.ControlTable.VERSION >= VERSION) return copy
  const first = firstEntries()
  const known = new Set<number>()
  for (const entry of all(copy)) {
    known.add(entry.Value)
    const same = first.find(
      one =>
        one.Value === entry.Value &&
        one.ActionFlags === entry.ActionFlags &&
        one.Function === entry.Function
    )
    if (same) entry.Flags = same.Flags
  }
  for (const entry of first) if (!known.has(entry.Value)) append(copy, entry)
  copy.ControlTable.VERSION = VERSION
  count(copy)
  return copy
}

/** `Flags`: nobody is to change it. */
const INTERNAL = 4
/** The lists as 1.5 has them once it has read the file: it puts its internal entries behind all others, as at first. */
export function asLoaded(file: KeyFile): Record<string, Entry[]> {
  const lists = Object.fromEntries(
    Object.entries(file.ControlTable.Actions).map(([name, list]) => [
      name,
      list.filter(one => !(one.Flags & INTERNAL)),
    ])
  )
  for (const one of firstEntries())
    if (one.Flags & INTERNAL && !(one.ActionFlags & HELD))
      (lists[`value${one.KeyValue}`] ??= []).push(one)
  return lists
}

/** Its first keys in 1.5. */
export const firstKeys = (values: readonly number[]): FileKey[] => keysOf(firstFile(), values)

/** The keys of an action, or of one of several numbers for the same. Without those that stay, such as the arrows. */
export const keysOf = (file: KeyFile, values: readonly number[]): FileKey[] =>
  all(file)
    .filter(one => values.includes(one.Value) && one.KeyValue !== 0 && !stays(one))
    .map(({ KeyValue: key, ShiftFlags: flags }) => ({ key, flags }))

const nameOf = ({ Value, KeyValue, ShiftFlags }: Entry) => `${Value} ${KeyValue} ${ShiftFlags}`
/** Keys that are not those of the start. `isFixed`: for the camera, on one that always moves it. */
export function changedKeys(file: KeyFile): (FileKey & { value: number; isFixed: boolean })[] {
  const first = new Set(firstEntries().map(nameOf))
  return all(file)
    .filter(one => one.KeyValue !== 0 && !first.has(nameOf(one)))
    .map(one => ({
      value: one.Value,
      key: one.KeyValue,
      flags: one.ShiftFlags,
      isFixed: stays(one),
    }))
}

/** Arrows, the keypad, Delete and Page Down always move the camera. */
const ALWAYS = new Set([37, 38, 39, 40, 46, 34, 98, 100, 102, 103, 104, 105])
const stays = ({ ActionFlags, KeyValue }: Entry) =>
  (ActionFlags & HELD) !== 0 && ALWAYS.has(KeyValue)

const isSame = (one: FileKey, key: number, flags: number) => one.key === key && one.flags === flags
/**
 * Gives an action these keys. What it has already stays as it is, and so does a key that is not for us to change.
 * An action has as many places as before, and those without a key stand on key 0.
 */
export function setKeys(
  file: KeyFile,
  values: readonly number[],
  wanted: readonly FileKey[],
  isOurs: (key: FileKey) => boolean = () => true
): void {
  const { Actions, HoldActions } = file.ControlTable
  const counts = (one: Entry) =>
    values.includes(one.Value) &&
    !stays(one) &&
    (one.KeyValue === 0 || isOurs({ key: one.KeyValue, flags: one.ShiftFlags }))
  const places = all(file).filter(counts)
  const has = places.filter(one => one.KeyValue !== 0)
  const isWanted = (one: Entry) =>
    wanted.some(({ key, flags }) => isSame({ key, flags }, one.KeyValue, one.ShiftFlags))
  const fresh = wanted.filter(({ key, flags }) =>
    has.every(one => !isSame({ key, flags }, one.KeyValue, one.ShiftFlags))
  )
  if (!fresh.length && has.every(isWanted)) return
  const like =
    places[0] ??
    all(file).find(one => values.includes(one.Value) && !stays(one)) ??
    firstEntries().find(one => one.Value === values[0])!
  const goes = (one: Entry) => counts(one) && !(one.KeyValue !== 0 && isWanted(one))
  for (const list of Object.values(Actions)) remove(list, goes)
  remove(HoldActions, goes)
  // Some move and some turn while Ctrl is held. The first number never does
  const valueOf = (flags: number) =>
    like.ActionFlags & HELD && flags & CTRL ? values[0]! : like.Value
  for (const { key, flags } of fresh) {
    const Value = valueOf(flags)
    add(file, { ...like, Value, KeyValue: key, ShiftFlags: flags, KeyModifier: choiceOf(flags) })
  }
  const free = like.ActionFlags & HELD ? 0 : places.length - wanted.length
  for (let i = 0; i < free; i++)
    add(file, { ...like, KeyValue: 0, ShiftFlags: ANY, KeyModifier: CHOICE_ANY })
  count(file)
}
function remove(list: Entry[], goes: (one: Entry) => boolean): void {
  for (let i = list.length; i > 0;) if (goes(list[--i]!)) list.splice(i, 1)
}

/** Keys of Windows by the browser's names for the places of an American keyboard. Letters and digits are not in here. */
const PLACES: Record<string, number> = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Space: 32,
  PageUp: 33,
  PageDown: 34,
  End: 35,
  Home: 36,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Insert: 45,
  Delete: 46,
  Pause: 19,
  CapsLock: 20,
  ContextMenu: 93,
  NumpadMultiply: 106,
  NumpadAdd: 107,
  NumpadSubtract: 109,
  NumpadDecimal: 110,
  NumpadDivide: 111,
  NumLock: 144,
  ScrollLock: 145,
  ShiftLeft: 160,
  ShiftRight: 161,
  ControlLeft: 162,
  ControlRight: 163,
  AltLeft: 164,
  AltRight: 165,
  IntlBackslash: 226,
  Semicolon: 186,
  Equal: 187,
  Comma: 188,
  Minus: 189,
  Period: 190,
  Slash: 191,
  Backquote: 192,
  BracketLeft: 219,
  Backslash: 220,
  BracketRight: 221,
  Quote: 222,
  // For 1.5 mouse buttons are keys behind all others. 256 to 258 are those that click
  Mouse4: 259,
  Mouse5: 260,
}
for (let i = 0; i < 10; i++) PLACES[`Numpad${i}`] = 96 + i
for (let i = 1; i <= 24; i++) PLACES[`F${i}`] = 111 + i
const byKey = new Map(Object.entries(PLACES).map(([place, key]) => [key, place]))

/** The place of a key, or the letter or digit alone. */
export function placeOf(key: number): string | undefined {
  const isLetter = (key >= 65 && key <= 90) || (key >= 48 && key <= 57)
  return isLetter ? String.fromCharCode(key) : byKey.get(key)
}
/** The same the other way around. Nothing for a key that Windows has no number for. */
export const keyOf = (place: string): number | undefined =>
  /^[A-Z\d]$/.test(place) ? place.charCodeAt(0) : PLACES[place]
