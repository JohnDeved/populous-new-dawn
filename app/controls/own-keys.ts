/**
 * The keys of the player's own. The original has a page for them too (00488210), a bare list that nothing
 * in the program opens. Ours are the same actions: those that `key_action_texts` has a name for.
 */
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import type { Bound, KeyPress, OwnKeys } from '../parts.ts'
import { nameOf as keyName, type OwnActions } from './actions.ts'
import { BUTTONS, hears, type Keys, NO_KEY } from './keys.ts'
import { keyOf as fileKeyOf, placeOf } from './key-file.ts'
import { groupOfRow, inGroups, TURN } from './groups.ts'
import { createKeySets, isOfMod, pressOf } from './key-sets.ts'
import { onLayout, placeOfLetter } from './layout.ts'
import { firstOf, rowOf, secondOf } from './second.ts'

/** Where the browser keeps them. */
const PLACE = 'own keys'
/** In `key_action_texts`: this key cannot be changed. */
const FIXED = 0x4c
/** `key_binding.gate`: only with cheats. */
const CHEAT = 2
/** `key_binding.events`: the key is a scan code, or a letter. */
const [BY_CODE, BY_LETTER] = [8, 0x10]
/** `key_binding.modifiers`: Shift, Ctrl and Alt, if it does not look at them. */
const IGNORED = 0x38
/** What the original does not change and has no name for, but version 1.5 does. */
const MORE = new Map([
  [193, 'Guard the Shaman'],
  [205, 'Page of the buildings'],
  [204, 'Page of the spells'],
  [206, 'Page of the followers'],
  [197, 'World view at once'],
  [97, 'Follow an Angel'],
  [62, 'Game slower'],
  [63, 'Game faster'],
])
/** And that it looks at none of them. */
const ANY = 0x40
/** All ways to hold them. */
const HELD = [0, 1, 2, 3, 4, 5, 6, 7]
const MODIFIERS = ['Shift', 'Ctrl', 'Alt']

type Row = Records['key_binding']
/** What is held with a key, as in `key_binding.modifiers`. Command is the Ctrl of a Mac. */
const heldWith = ({ shiftKey, ctrlKey, altKey, metaKey }: KeyPress) =>
  Number(shiftKey) + 2 * Number(ctrlKey || metaKey) + 4 * Number(altKey)
export type Setting = Pick<Row, 'key' | 'events' | 'modifiers'>

const isByte = (one: unknown) =>
  Number.isInteger(one) && (one as number) >= 0 && (one as number) < 256
const settingOf = ({ key, events, modifiers }: Setting): Setting => ({ key, events, modifiers })

/** Some of its names take three lines. */
const plain = (name: string) =>
  capital(
    name
      .replace(/people (in|to) /, '')
      .replace('goto map', 'go to')
      .replace('set map', 'set')
  )
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

const isSame = (row: Row, { key, events, modifiers }: Setting) =>
  row.key === key && row.events === events && row.modifiers === modifiers
/** `pointer_tool`: a building. */
const BUILDS = 7
/** An action of the original has its number as its name here. */
const rowNamed = (name: number | string) =>
  typeof name === 'number' ? name : (rowOf(name) ?? name)

/** `actions` are those that the original has no key for: ours and those of mods. They come behind its own. */
export function createOwnKeys(game: Game, keys: Keys, actions?: OwnActions): OwnKeys {
  const { engine } = game
  const table = game.list('default_key_bindings', 'key_binding')
  const nameOf = ({ action }: Row) =>
    engine.data.getInt32(engine.address('key_action_texts') + 4 * action, true)
  /** One of each. World view at once has another, which stays. */
  const rows = () =>
    table.filter(
      (row, i) =>
        row.key &&
        (nameOf(row) !== FIXED || MORE.has(row.action)) &&
        table.findIndex(({ action }) => action === row.action) === i
    )
  /** Most names are like TOGGLE_VIEW. */
  const labelOf = (row: Row) =>
    MORE.get(row.action) ?? plain(game.text(nameOf(row)).replaceAll('_', ' ').toLowerCase())

  /**
   * Turning has its moment too, see `Bound.when`: the condition of its row in the table. Then it comes before all others
   * on its key, and else the engine goes on to those behind it.
   */
  const turns = () => game.globals.pointer_tool === BUILDS
  /** All others of the original have none. */
  const whenOf = (action: number | string): Bound['when'] =>
    typeof action === 'string' ? actions?.whenOf(action) : action === TURN ? turns : undefined

  /** As the program has them, by action. */
  const defaults = new Map<number, Setting>()

  /** Whether an action that nobody can change has this key already. Some share theirs from the start. */
  function isTaken(action: number, wanted: Setting): boolean {
    const code = keys.codeOf(wanted)
    const { modifiers, ...own } = defaults.get(action)!
    if (action === TURN || (keys.codeOf(own) === code && modifiers === wanted.modifiers))
      return false
    const free = rows()
    return table.some(
      row =>
        row.key &&
        !free.includes(row) &&
        !(row.gate & CHEAT) &&
        keys.codeOf(row) === code &&
        HELD.some(held => hears(row, held) && hears(wanted, held))
    )
  }

  /** Who else would hear this key, at the same time. */
  const others = (row: Row, wanted: Setting) =>
    rows().filter(
      one =>
        one !== row &&
        whenOf(one.action) === whenOf(row.action) &&
        keys.codeOf(one) === keys.codeOf(wanted) &&
        HELD.some(held => hears(one, held) && hears(wanted, held))
    )

  /**
   * Two want the same key. But one that is for any Shift, Ctrl and Alt can stand behind one that wants them: the first
   * row that fits wins.
   */
  function clashes(row: Row, wanted: Setting): boolean {
    const wide = (one: Setting) => HELD.filter(held => hears(one, held)).length
    return others(row, wanted).some(one => {
      const isBehind = table.indexOf(row) > table.indexOf(one)
      return wide(wanted) === wide(one) || wide(wanted) > wide(one) !== isBehind
    })
  }

  /** Other keys move the camera now, so what was on them gets back what it had at first. */
  function putBack() {
    for (const row of rows()) {
      const first = defaults.get(row.action)!
      if (!keys.reaches(keys.codeOf(row)) && !others(row, first).length) Object.assign(row, first)
    }
    keep()
    actions?.gameHasOtherKeys()
  }

  // The table is fresh after the start of the program
  game.mod().hook('set_up_menus', {
    before() {
      let saved: Record<string, Setting> = {}
      try {
        saved = { ...JSON.parse(localStorage.getItem(PLACE) ?? '{}') }
      } catch {}
      for (const row of rows()) {
        defaults.set(row.action, settingOf(row))
        Object.assign(row, saved[row.action])
      }
      for (const row of rows()) {
        const { modifiers } = defaults.get(row.action)!
        const loose = MODIFIERS.filter((_, i) => modifiers & ANY || (modifiers >> (i + 3)) & 1)
        const when = whenOf(row.action)
        actions?.bindSecond(
          row.action,
          { label: labelOf(row), key: '', ...(when && { when }) },
          loose
        )
      }
      keys.learn()
      keys.switched = putBack
      // The first time that the keys of the game are known
      actions?.gameHasOtherKeys()
    },
  })

  function keep() {
    keys.learn()
    const own = rows().filter(row => {
      const { key, events, modifiers } = defaults.get(row.action)!
      return row.key !== key || row.events !== events || row.modifiers !== modifiers
    })
    const saved = Object.fromEntries(own.map(row => [row.action, settingOf(row)]))
    try {
      if (own.length) localStorage.setItem(PLACE, JSON.stringify(saved))
      else localStorage.removeItem(PLACE)
    } catch {
      // The browser refuses: they last until the page closes
    }
  }

  function keyOf(row: Row): string {
    const code = keys.codeOf(row)
    if (code === NO_KEY || !keys.reaches(code)) return ''
    const button = Object.keys(BUTTONS).find(one => BUTTONS[one] === code)
    const names = engine.address('key_names')
    const name = engine.data.getInt16(names + 2 * keys.pressed(code), true)
    const needed = MODIFIERS.filter((_, i) => (row.modifiers >> i) & 1)
    const word = button ?? (name < 0 ? game.text(-name) : String.fromCharCode(name))
    return [...needed, capital(word)].join('+')
  }

  /** False: the key is taken, or another action would get one that is. */
  function change(row: Row, code: number, needed: number): boolean {
    const before = settingOf(row)
    const wanted = {
      ...keyAt(code, row.events),
      modifiers: (row.modifiers & IGNORED & ~(needed << 3)) | needed,
    }
    // Who had this key gets the one that is free now, or it would do two things
    const [other, another] = others(row, wanted)
    if (another || isTaken(row.action, wanted) || (other && isTaken(other.action, before)))
      return false
    const theirs = other && settingOf(other)
    const taken = actions?.taken ?? 0
    Object.assign(row, wanted)
    if (other) Object.assign(other, before)
    // Some do not look at Ctrl. So they hear the key of an own action with it, and that would be gone after a reload
    if (actions && actions.taken > taken) {
      Object.assign(row, before)
      if (other) Object.assign(other, theirs)
      return false
    }
    keep()
    return true
  }

  /** The game listens to this key in the same moment, or both have none. */
  const isHeard = (code: number, held: number, when?: Bound['when']) =>
    table.some(
      row =>
        row.key &&
        !(row.gate & CHEAT) &&
        whenOf(row.action) === when &&
        keys.codeOf(row) === code &&
        hears(row, held)
    )

  if (actions) {
    actions.moves = place => keys.moves.at(place) !== undefined
    actions.isTaken = (key, when) => {
      const words = key.split('+')
      const own = words.pop()!
      const place = own.length > 1 ? own : /\d/.test(own) ? `Digit${own}` : placeOfLetter(own)
      const held = MODIFIERS.reduce((sum, one, i) => sum | (Number(words.includes(one)) << i), 0)
      const code = keys.heard(place, own)
      return keys.isOurs(place) || (code !== undefined && isHeard(code, held, when))
    }
    actions.rowNow = event => {
      if (!turns()) return undefined
      const [code, held] = [keys.heard(event.code, event.key), heldWith(event)]
      if (code === undefined || !isHeard(code, held, turns)) return undefined
      // Alone it is for the engine
      const isShared = actions.heard(event).length > 0 || keys.actionOf(code, held) !== TURN
      return isShared ? TURN : undefined
    }
  }

  // A letter that lay under the camera may be free now, and the player's choice counts again
  onLayout(() => actions?.gameHasOtherKeys())

  /** The camera gets this key, unless something else is on it. */
  function moveWith(action: string, event: KeyPress): boolean {
    const uses = (key: string) => actions?.uses(key) ?? false
    // One of the other ways has it, and they change places
    const isSwap = keys.moves.at(event.code) !== undefined
    const isFree = keys.canMove(event, letter => uses(letter.toUpperCase()))
    if (!isSwap && (!isFree || uses(keyName(event)))) return false
    keys.moves.change(action, event)
    putBack()
    return true
  }

  /** `stays`: actions that keep their keys. */
  function reset(stays?: (name: string) => boolean) {
    keys.moves.reset()
    for (const row of rows()) Object.assign(row, defaults.get(row.action))
    keep()
    actions?.reset(stays)
  }

  /** The letter or the key of this code, as the table has it. */
  function keyAt(code: number, events: number): Pick<Setting, 'key' | 'events'> {
    const letter = engine.data.getInt16(engine.address('key_names') + 2 * code, true)
    const isLetter = letter >= 97 && letter <= 122
    const kind = isLetter ? BY_LETTER : BY_CODE
    return { key: isLetter ? letter : code, events: (events & ~(BY_CODE | BY_LETTER)) | kind }
  }

  const own: OwnKeys = {
    list: () =>
      inGroups([
        ...keys.moves.list(),
        // Those of players against others first, and the rows of the original behind them
        ...(actions?.keys() ?? []),
        ...rows().map(row => ({
          action: row.action,
          name: labelOf(row),
          key: keyOf(row),
          second: actions?.second(row.action) ?? '',
          group: groupOfRow(row.action),
        })),
      ]),
    change(first, event, isSecond) {
      const action = isSecond ? secondOf(first) : first
      if (keys.moves.has(action)) return moveWith(action, event)
      const code = keys.heard(event.code, event.key)
      if (code === undefined) return false
      const needed = heldWith(event)
      const when = whenOf(action)
      if (typeof action === 'string')
        return !isHeard(code, needed, when) && (actions?.change(action, event) ?? true)
      const row = rows().find(one => one.action === action)
      return row !== undefined && !actions?.find(event, when) && change(row, code, needed)
    },
    userOf(event, asks) {
      const { code: place, key } = event
      const held = heldWith(event)
      const code = keys.heard(place, key)
      const when = whenOf(asks)
      const name = actions?.find(event, when)
      // Some that nobody can change share a key with one of the list
      const row = rows().find(
        one => keys.codeOf(one) === code && hears(one, held) && whenOf(one.action) === when
      )
      const action = name === undefined ? row?.action : rowNamed(name)
      const all = own.list()
      const way = keys.moves.list().find(one => keys.moves.placesOf(one.action).includes(place))
      return (way ?? all.find(one => one.action === action))?.name
    },
    othersOn(event, asks) {
      const [code, held] = [keys.heard(event.code, event.key), heldWith(event)]
      const names = (actions?.heard(event) ?? []).map(one => rowNamed(firstOf(one)))
      const numbers = rows()
        .filter(one => code !== undefined && keys.codeOf(one) === code && hears(one, held))
        .map(one => one.action)
      const all = new Set<number | string>([...names, ...numbers])
      return own
        .list()
        .filter(({ action }) => action !== asks && all.has(action))
        .map(({ name }) => name)
    },
    clear(first, isSecond) {
      const action = isSecond ? secondOf(first) : first
      if (keys.moves.has(action)) {
        keys.moves.clear(action)
        return putBack()
      }
      if (typeof action === 'string') return actions?.clear(action)
      const row = rows().find(one => one.action === action)
      if (!row) return
      Object.assign(row, { key: NO_KEY, events: (row.events & ~BY_LETTER) | BY_CODE })
      keep()
    },
    reset: () => reset(),
  }
  if (!actions) return own

  const byAction = (action: number) => rows().find(row => row.action === action)
  const sets = createKeySets(
    {
      keyOf(action) {
        const row = byAction(action)
        const code = row && keys.codeOf(row)
        const place = code === undefined || code === NO_KEY ? undefined : keys.placeOf(code)
        const key = place === undefined ? undefined : fileKeyOf(place)
        return key === undefined ? undefined : { key, flags: row!.modifiers }
      },
      set(wanted) {
        const failed: number[] = []
        for (const row of rows())
          Object.assign(row, { key: NO_KEY, events: (row.events & ~BY_LETTER) | BY_CODE })
        keys.learn()
        for (const [action, { key, flags: modifiers }] of wanted) {
          const row = byAction(action)
          const { code: place, key: typed } = pressOf(placeOf(key)!)
          const code = keys.heard(place, typed)
          if (!row) continue
          const first = defaults.get(action)!
          const setting = code !== undefined && { ...keyAt(code, row.events), modifiers }
          const isFirst =
            code !== undefined && keys.codeOf(first) === code && first.modifiers === modifiers
          // Some of the original share a key from the start
          if (isFirst) Object.assign(row, first)
          else if (!setting || isTaken(action, setting) || clashes(row, setting))
            failed.push(action)
          else Object.assign(row, setting)
          keys.learn()
        }
        keep()
        return failed
      },
      get kept() {
        return Object.fromEntries(rows().map(row => [row.action, settingOf(row)]))
      },
      set kept(all) {
        for (const row of rows()) {
          const { key, events, modifiers } = { ...settingOf(row), ...all[row.action] }
          if ([key, events, modifiers].every(one => isByte(one)))
            Object.assign(row, { key, events, modifiers })
        }
        keep()
      },
      labelOf(name) {
        const action = rowNamed(name)
        return own.list().find(one => one.action === action)?.name ?? name
      },
      get isFirst() {
        return (
          rows().every(row => isSame(row, defaults.get(row.action) ?? row)) &&
          keys.moves.isFirst &&
          actions.isAllFirst(isOfMod)
        )
      },
      get original() {
        return keys.originalKeys
      },
      set original(wanted) {
        keys.originalKeys = wanted
      },
      reset: () => reset(isOfMod),
      change: (name, key) => own.change(rowNamed(name), key),
      clear: name => own.clear(rowNamed(name)),
    },
    keys.moves,
    actions
  )
  return { ...own, sets }
}
