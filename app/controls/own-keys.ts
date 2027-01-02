/**
 * The keys of the player's own. The original has a page for them too (00488210), a bare list that nothing
 * in the program opens. Ours are the same actions: those that `key_action_texts` has a name for.
 */
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { showsBox } from '../../bridge/situation.ts'
import type { KeyPress, KeyRow, OwnKeys } from '../parts.ts'
import { nameOf as keyName, type OwnActions, placeNameOf } from './actions.ts'
import { BUTTONS, hears, type Keys, NO_KEY, ON_FROM_RESULT } from './keys.ts'
import { keyOf as fileKeyOf, placeOf } from './key-file.ts'
import { groupOfRow, inGroups, TURN } from './groups.ts'
import { CLICKS, LET_GO, PRESS } from './first-fit.ts'
import { createKeySets, isInFile, isNumbered, isOfMod, pressOf } from './key-sets.ts'
import { onLayout, placeOfLetter } from './layout.ts'
import { clash, type Moment } from './moments.ts'
import { heldWith } from './move-keys.ts'
import { firstOf, rowName, rowOf, secondOf } from './second.ts'

/** Where the browser keeps them. */
const PLACE = 'own keys'
/** In `key_action_texts`: this key cannot be changed. */
const FIXED = 0x4c
/** `key_binding.gate`: only with cheats. */
const CHEAT = 2
/** `key_binding.events`: when it acts, and whether the key is a scan code or a letter. */
const [ON_PRESS, WHILE_HELD, ON_LET_GO, BY_CODE, BY_LETTER] = [1, 2, 4, 8, 0x10]
/** `session_flags`. */
const CHEATS_ON = 0x8000
/** Codes of the keys that answer, and of the left, the middle and the right button. */
const [ENTER, PAD_ENTER, YES, NO] = [0x1c, 0x9c, 0x15, 0x31]
const MOUSE_CODES = [0xf0, 0xf2, 0xf1]
/** `key_binding.modifiers`: Shift, Ctrl and Alt, if it does not look at them. */
const IGNORED = 0x38
/** And if it needs them. */
const NEEDED = 7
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

const nameInFile = (action: number | string) =>
  typeof action === 'number' ? rowName(action) : action
const nothing = () => {}

type Row = Records['key_binding']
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
  const turning: Moment = { when: () => game.globals.pointer_tool === BUILDS }
  /** All others of the original have none. */
  const momentOf = (action: number | string): Moment | undefined =>
    typeof action === 'string' ? actions?.momentOf(action) : action === TURN ? turning : undefined

  /** As the program has them, by action. */
  const defaults = new Map<number, Setting>()

  /** Whether an action that nobody can change has this key already. Some share theirs from the start. */
  function isTaken(action: number, wanted: Setting): boolean {
    const code = keys.codeOf(wanted)
    const { modifiers, ...own } = defaults.get(action)!
    if (keys.codeOf(own) === code && modifiers === wanted.modifiers) return false
    const free = rows()
    return table.some(
      row =>
        row.key &&
        !free.includes(row) &&
        !(row.gate & CHEAT) &&
        // Turning is for a moment, and lets these have the key else
        (action !== TURN || row.events & WHILE_HELD) &&
        !(wanted.modifiers & NEEDED && row.action === ON_FROM_RESULT) &&
        keys.codeOf(row) === code &&
        HELD.some(held => hears(row, held) && hears(wanted, held))
    )
  }

  /** Who else would hear this key, at the same time. */
  const others = (row: Row, wanted: Setting) =>
    rows().filter(
      one =>
        one !== row &&
        clash(momentOf(one.action), momentOf(row.action)) &&
        keys.codeOf(one) === keys.codeOf(wanted) &&
        HELD.some(held => hears(one, held) && hears(wanted, held))
    )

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
        actions?.bindSecond(
          row.action,
          { label: labelOf(row), key: '', ...momentOf(row.action) },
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
    tellSets()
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

  const isHere = (row: Row, code: number, held: number) =>
    row.key !== 0 && !(row.gate & CHEAT) && keys.codeOf(row) === code && hears(row, held)
  /** The game listens to this key, and an action with this moment cannot share it. What moves the camera is alone. */
  const isHeard = (code: number, held: number, moment?: Moment) =>
    table.some(
      row =>
        isHere(row, code, held) &&
        !(held && row.action === ON_FROM_RESULT) &&
        (row.events & WHILE_HELD || clash(momentOf(row.action), moment))
    )
  /** By the address of the condition of a row. */
  const conditions = new Map(
    Object.entries(engine.description?.functions ?? {}).map(([name, one]) => [one.address, name])
  )
  const conditionOf = (action: number): (() => boolean) | undefined => {
    const row = table.find(one => one.key && one.action === action)
    const name = conditions.get(row?.condition ?? 0)
    return name === undefined || !row?.condition ? undefined : () => Boolean(engine.call(name))
  }
  /** A key of the original is another one. The sets come last. */
  let tellSets = nothing
  /** What the engine itself does with this key now. */
  const rowNow = (code: number | undefined, held: number, event: number) =>
    table.find(
      row =>
        (row.events & (ON_PRESS | ON_LET_GO)) === event &&
        row.key !== 0 &&
        (!(row.gate & CHEAT) || game.globals.session_flags & CHEATS_ON) &&
        keys.codeOf(row) === code &&
        hears(row, held) &&
        (!row.condition || engine.call(conditions.get(row.condition)!))
    )?.action

  if (actions) {
    actions.moves = place => keys.moves.at(place) !== undefined
    actions.isTaken = (key, moment) => {
      const words = key.split('+')
      const own = words.pop()!
      const place = own.length > 1 ? own : /\d/.test(own) ? `Digit${own}` : placeOfLetter(own)
      const held = MODIFIERS.reduce((sum, one, i) => sum | (Number(words.includes(one)) << i), 0)
      const code = keys.heard(place, own)
      return keys.isOurs(place, held) || (code !== undefined && isHeard(code, held, moment))
    }
    actions.rowNow = event => {
      if (!turning.when!()) return undefined
      const [code, held] = [keys.heard(event.code, event.key), heldWith(event)]
      const row = table.find(one => one.action === TURN)
      if (code === undefined || !row || !isHere(row, code, held)) return undefined
      // Alone it is for the engine
      const isShared = actions.heard(event).length > 0 || rowNow(code, held, ON_PRESS) !== TURN
      return isShared ? TURN : undefined
    }
  }

  // A letter that lay under the camera may be free now, and the player's choice counts again
  onLayout(() => actions?.gameHasOtherKeys())

  /** The camera gets this key, unless something else is on it. */
  function moveWith(action: string, event: KeyPress): boolean {
    const uses = (key: string) => actions?.uses(key) ?? false
    const held = heldWith(event)
    // One of the other ways has it, and they change places
    const isSwap =
      keys.moves.isOn(event.code, held) || (!held && keys.moves.at(event.code) !== undefined)
    const isFree = keys.canMove(event, letter => uses(letter.toUpperCase()))
    // With Ctrl it does not matter what the key does alone
    const isUsed = held ? (actions?.heard(event).length ?? 0) > 0 : uses(keyName(event))
    if (!isSwap && (!isFree || isUsed)) return false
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

  /** The names of all others on this key, also if they only listen to it. */
  function allOn(
    event: KeyPress,
    asks: number | string,
    isWanted: (action: number | string) => boolean = () => true
  ): string[] {
    const [code, held] = [keys.heard(event.code, event.key), heldWith(event)]
    const names = (actions?.heard(event) ?? []).map(one => rowNamed(firstOf(one)))
    const numbers = rows()
      .filter(one => code !== undefined && keys.codeOf(one) === code && hears(one, held))
      .map(one => one.action)
    const all = new Set<number | string>([...names, ...numbers])
    // With Shift a key can be for something else, and then they do not share it
    return own
      .list()
      .filter(({ action }) => action !== asks && all.has(action) && isWanted(action))
      .map(({ name }) => name)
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
      const needed = heldWith(event)
      if (code === undefined || keys.moves.isOn(event.code, needed)) return false
      const moment = momentOf(action)
      if (typeof action === 'string')
        return !isHeard(code, needed, moment) && (actions?.change(action, event) ?? true)
      const row = rows().find(one => one.action === action)
      return row !== undefined && !actions?.find(event, moment) && change(row, code, needed)
    },
    userOf(event, asks) {
      const { code: place, key } = event
      const held = heldWith(event)
      const code = keys.heard(place, key)
      const moment = momentOf(asks)
      const name = actions?.find(event, moment)
      // Some that nobody can change share a key with one of the list
      const row = rows().find(
        one => keys.codeOf(one) === code && hears(one, held) && clash(momentOf(one.action), moment)
      )
      const action = name === undefined ? row?.action : rowNamed(name)
      const all = own.list()
      const moving = keys.moves.userOf(event)
      // With Ctrl too the key belongs to the camera, unless that is what asks
      const alone = keys.moves.has(asks)
        ? undefined
        : keys.moves.userOf({
            ...event,
            shiftKey: false,
            ctrlKey: false,
            altKey: false,
            metaKey: false,
          })
      const way = keys.moves.list().find(one => one.action === (moving ?? alone))
      const found = way ?? all.find(one => one.action === action)
      // Else one that listens to it with Shift too, or at another moment
      const isSteering = code !== undefined && keys.steers(code)
      return found?.name ?? allOn(event, asks)[0] ?? (isSteering ? 'The camera' : undefined)
    },
    othersOn: (event, asks) =>
      allOn(event, asks, action => !clash(momentOf(action), momentOf(asks))),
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
    press: event => (isAsked(event) ? undefined : actions?.press(event)),
    letGo: () => undefined,
    click: () => undefined,
    forget() {},
  }
  if (!actions) return own

  /** A box or a question waits for this key. Nothing else gets it. */
  function isAsked({ code: place, key }: KeyPress): boolean {
    const code = keys.heard(place, key)
    if (code === ENTER || code === PAD_ENTER)
      return showsBox(game) || Boolean(engine.call('question_open'))
    return (code === YES || code === NO) && Boolean(engine.call('question_open'))
  }
  /**
   * What the engine would do with it anyway is for the engine. And what the file has taken away from this key, or from
   * this moment, the engine is not to do.
   */
  function unlessEngine(
    found: string | undefined,
    code: number | undefined,
    held: number,
    event: number
  ): string | undefined {
    const now = rowNow(code, held, event)
    if (found === undefined) return now !== undefined && isNumbered(now) ? '' : undefined
    return now !== undefined && rowOf(found) === now ? undefined : found
  }
  /** Keys that went down for one action, and may do something else when they come up. */
  const pressed = new Set<string>()
  /**
   * The numbers that this key may have in a file. Windows goes by what it types for + and -, wherever they lie. Those
   * of the number pad have numbers of their own, and without anything there they are the same here.
   */
  function numbersOf(event: KeyPress): number[] {
    const code = keys.heard(event.code, event.key)
    const typed = code === undefined ? undefined : keys.placeOf(code)
    const byType = typed === 'Equal' || typed === 'Minus' ? fileKeyOf(typed) : undefined
    const byPlace = fileKeyOf(placeNameOf(event))
    const both = event.code.startsWith('Numpad') ? [byPlace, byType] : [byType, byPlace]
    return [...new Set(both)].filter(one => one !== undefined)
  }
  function findInFile(event: KeyPress, type: number): string | undefined {
    for (const key of numbersOf(event)) {
      const found = sets.lists()?.find(key, heldWith(event), type)
      if (found !== undefined) return found
    }
    return undefined
  }
  function pressInFile(event: KeyPress): string | undefined {
    const [code, held] = [keys.heard(event.code, event.key), heldWith(event)]
    const now = findInFile(event, PRESS)
    if (now !== undefined) return unlessEngine(now, code, held, ON_PRESS)
    const ours = () =>
      actions!
        .heard(event)
        .map(firstOf)
        .find(name => !isInFile(name))
    // Alone it need not wait until the key comes up
    const later = findInFile(event, LET_GO) ?? ours()
    return later ?? unlessEngine(undefined, code, held, ON_PRESS)
  }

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
        for (const row of rows())
          Object.assign(row, { key: NO_KEY, events: (row.events & ~BY_LETTER) | BY_CODE })
        keys.learn()
        for (const [action, { key, flags: modifiers }] of wanted) {
          const row = byAction(action)
          const { code: place, key: typed } = pressOf(placeOf(key)!)
          const code = keys.heard(place, typed)
          if (!row) continue
          // A few keys of a file have no code of the original. They work by the file alone
          // And what stands on a key of the camera: for the engine all others of the camera are that key too
          if (code === undefined || keys.steers(code)) continue
          const first = defaults.get(action)!
          const isFirst = keys.codeOf(first) === code && first.modifiers === modifiers
          Object.assign(row, isFirst ? first : { ...keyAt(code, row.events), modifiers })
          keys.learn()
        }
        keep()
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
      conditionOf(name) {
        const action = rowOf(name)
        return action === undefined ? momentOf(name)?.when : conditionOf(action)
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
  tellSets = sets.changed
  /** Both keys as the page shows them. Those that only the file has stand where there is room. */
  function withHidden({ action, key, second }: Pick<KeyRow, 'action' | 'key' | 'second'>) {
    const more = sets.hidden(nameInFile(action)).filter(one => one !== key && one !== second)
    const first = key || more.shift() || ''
    return { key: first, second: second || (first && more.shift()) || '' }
  }
  /** What the page shows in the other place of this action, if only the file has it. It stays there. */
  function otherKey(action: number | string, isSecond?: boolean) {
    const row = own.list().find(one => one.action === action)
    if (!row || (isSecond ? row.key : row.second)) return undefined
    const { key, second } = withHidden(row)
    return sets.hiddenKey(nameInFile(action), isSecond ? key : second)
  }
  /** From whom this action would take the key. */
  function conflict(event: KeyPress, action: number | string): string | undefined {
    const [code, held, moment] = [
      keys.heard(event.code, event.key),
      heldWith(event),
      momentOf(action),
    ]
    const row = rows().find(
      one =>
        one.action !== action &&
        keys.codeOf(one) === code &&
        hears(one, held) &&
        clash(momentOf(one.action), moment)
    )
    return actions!.find(event, moment) ?? (row && rowName(row.action))
  }
  return {
    ...own,
    sets,
    // What a file has and the page has no place for stands there too, if there is room
    list: () => own.list().map(row => ({ ...row, ...withHidden(row) })),
    change(action, event, isSecond) {
      const name = nameInFile(action)
      const code = keys.heard(event.code, event.key)
      const place =
        typeof action === 'number' && code !== undefined ? keys.placeOf(code) : undefined
      const key = fileKeyOf(place ?? placeNameOf(event))
      if (key !== undefined && !keys.moves.has(action)) {
        const wanted = { key, flags: heldWith(event) }
        if (!sets.wouldWork(name, wanted, conflict(event, action), isSecond)) return false
      }
      // Alone the camera can have a key that does something with Ctrl. That does not go without a word
      const held = heldWith(event)
      if (
        keys.moves.has(action) &&
        held &&
        numbersOf(event).some(one => sets.isUsed({ key: one, flags: held }))
      )
        return false
      const stays = otherKey(action, isSecond)
      const done = own.change(action, event, isSecond)
      if (done) sets.keepChange(name, stays)
      return done
    },
    userOf(event, asks) {
      const now = own.userOf(event, asks)
      const other = now === undefined ? sets.lists() && pressInFile(event) : undefined
      return now ?? own.list().find(one => nameInFile(one.action) === other)?.name
    },
    clear(action, isSecond) {
      const stays = otherKey(action, isSecond)
      own.clear(action, isSecond)
      sets.keepChange(nameInFile(action), stays)
    },
    reset() {
      sets.restFile()
      own.reset()
    },
    forget: () => pressed.clear(),
    press(event) {
      if (isAsked(event)) return undefined
      if (!sets.lists()) return actions.press(event)
      if (findInFile(event, PRESS) !== undefined) pressed.add(event.code)
      return pressInFile(event)
    },
    letGo(event) {
      if (!pressed.delete(event.code)) return undefined
      const code = keys.heard(event.code, event.key)
      return unlessEngine(findInFile(event, LET_GO), code, heldWith(event), ON_LET_GO)
    },
    click(button, held, down) {
      const [lists, key] = [sets.lists(), CLICKS[button]]
      if (!lists || key === undefined || !lists.isChanged(key)) return undefined
      const found = lists.find(key, held, down ? PRESS : LET_GO)
      return unlessEngine(found, MOUSE_CODES[button], held, down ? ON_PRESS : ON_LET_GO)
    },
  }
}
