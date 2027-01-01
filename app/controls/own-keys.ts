/**
 * The keys of the player's own. The original has a page for them too (00488210), a bare list that nothing
 * in the program opens. Ours are the same actions: those that `key_action_texts` has a name for.
 */
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import type { KeyPress, OwnKeys } from '../parts.ts'
import { nameOf as keyName, type OwnActions } from './actions.ts'
import { BUTTONS, hears, type Keys, NO_KEY } from './keys.ts'

/** Where the browser keeps them. */
const PLACE = 'own keys'
/** In `key_action_texts`: this key cannot be changed. */
const FIXED = 0x4c
/** `key_binding.gate`: only with cheats. */
const CHEAT = 2
/** `key_binding.events`: the key is a scan code, or a letter. */
const [BY_CODE, BY_LETTER] = [8, 0x10]
/** `key_binding.modifiers`: those that it does not look at. */
const IGNORED = 0x78
/** All ways to hold them. */
const HELD = [0, 1, 2, 3, 4, 5, 6, 7]
const MODIFIERS = ['Shift', 'Ctrl', 'Alt']

type Row = Records['key_binding']
type Setting = Pick<Row, 'key' | 'events' | 'modifiers'>

const settingOf = ({ key, events, modifiers }: Setting): Setting => ({ key, events, modifiers })

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** `actions` are those that the original has no key for: ours and those of mods. They come behind its own. */
export function createOwnKeys(game: Game, keys: Keys, actions?: OwnActions): OwnKeys {
  const { engine } = game
  const table = game.list('default_key_bindings', 'key_binding')
  const nameOf = ({ action }: Row) =>
    engine.data.getInt32(engine.address('key_action_texts') + 4 * action, true)
  const rows = () => table.filter(row => row.key && nameOf(row) !== FIXED)

  /** As the program has them, by action. */
  const defaults = new Map<number, Setting>()

  /** Whether an action that nobody can change has this key already. Some share theirs from the start. */
  function isTaken(action: number, wanted: Setting): boolean {
    const code = keys.codeOf(wanted)
    const { modifiers, ...own } = defaults.get(action)!
    if (keys.codeOf(own) === code && modifiers === wanted.modifiers) return false
    return table.some(
      row =>
        row.key &&
        nameOf(row) === FIXED &&
        !(row.gate & CHEAT) &&
        keys.codeOf(row) === code &&
        HELD.some(held => hears(row, held) && hears(wanted, held))
    )
  }

  /** Who else would hear this key. */
  const others = (row: Row, wanted: Setting) =>
    rows().filter(
      one =>
        one !== row &&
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
    return [...needed, capital(word)].join(' ')
  }

  /** False: the key is taken, or another action would get one that is. */
  function change(row: Row, code: number, needed: number): boolean {
    const letter = engine.data.getInt16(engine.address('key_names') + 2 * code, true)
    const isLetter = letter >= 97 && letter <= 122
    const before = settingOf(row)
    const wanted = {
      key: isLetter ? letter : code,
      events: (row.events & ~(BY_CODE | BY_LETTER)) | (isLetter ? BY_LETTER : BY_CODE),
      modifiers: (row.modifiers & IGNORED & ~(needed << 3)) | needed,
    }
    // Who had this key gets the one that is free now, or it would do two things
    const [other, another] = others(row, wanted)
    if (another || isTaken(row.action, wanted) || (other && isTaken(other.action, before)))
      return false
    Object.assign(row, wanted)
    if (other) Object.assign(other, before)
    keep()
    return true
  }

  /** The game listens to this key. */
  const isHeard = (code: number, held: number) =>
    table.some(
      row => row.key && !(row.gate & CHEAT) && keys.codeOf(row) === code && hears(row, held)
    )

  if (actions) {
    actions.moves = place => keys.moves.at(place) !== undefined
    actions.isTaken = key => {
      const words = key.split('+')
      const own = words.pop()!
      const place = own.length > 1 ? own : `${/\d/.test(own) ? 'Digit' : 'Key'}${own}`
      const held = MODIFIERS.reduce((sum, one, i) => sum | (Number(words.includes(one)) << i), 0)
      const code = keys.heard(place, own)
      return keys.isOurs(place) || (code !== undefined && isHeard(code, held))
    }
  }

  /** The camera gets this key, unless something else is on it. */
  function moveWith(action: Parameters<typeof keys.moves.change>[0], event: KeyPress): boolean {
    const uses = (key: string) => actions?.uses(key) ?? false
    // One of the other ways has it, and they change places
    const isSwap = keys.moves.at(event.code) !== undefined
    const isFree = keys.canMove(event, letter => uses(letter.toUpperCase()))
    if (!isSwap && (!isFree || uses(keyName(event)))) return false
    keys.moves.change(action, event)
    putBack()
    return true
  }

  return {
    list: () => [
      ...keys.moves.list(),
      ...rows().map(row => ({
        action: row.action,
        // Most are like TOGGLE_VIEW
        name: capital(game.text(nameOf(row)).replaceAll('_', ' ').toLowerCase()),
        key: keyOf(row),
      })),
      ...(actions?.keys() ?? []),
    ],
    change(action, event) {
      if (keys.moves.has(action)) return moveWith(action, event)
      const { code: place, key, shiftKey, ctrlKey, altKey, metaKey } = event
      const code = keys.heard(place, key)
      if (code === undefined) return false
      // Command is the Ctrl of a Mac
      const needed = [shiftKey, ctrlKey || metaKey, altKey].reduce(
        (sum, held, i) => sum | (Number(held) << i),
        0
      )
      if (typeof action === 'string') {
        if (isHeard(code, needed)) return false
        actions?.change(action, event)
        return true
      }
      const row = rows().find(one => one.action === action)
      return row !== undefined && !actions?.find(event) && change(row, code, needed)
    },
    clear(action) {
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
    reset() {
      keys.moves.reset()
      for (const row of rows()) Object.assign(row, defaults.get(row.action))
      keep()
      actions?.reset()
    },
  }
}
