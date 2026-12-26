/**
 * The page Define Keys of the options. The original has one too (00488210), a bare list that nothing
 * in the program opens. Ours is a list as in the other menus, with the same actions: those that
 * `key_action_texts` has a name for. A click or Enter on one waits for its new key.
 */
import type { Game } from '../../game/game.ts'
import type { Records } from '../../game/names.ts'
import type { Keys } from './keys.ts'

/** Where the browser keeps them. */
const PLACE = 'own keys'
/** In `key_action_texts`: this key cannot be changed. */
const FIXED = 0x4c
/** `key_binding.gate`: only with cheats. */
const CHEAT = 2
/** `key_binding.events`: the key is a scan code, or a letter. */
const [BY_CODE, BY_LETTER] = [8, 0x10]
/** `key_binding.modifiers`: the three that it needs, those that it does not look at, and none at all. */
const [NEEDED, IGNORED, ANY] = [7, 0x78, 0x40]
/** All ways to hold them. */
const HELD = [0, 1, 2, 3, 4, 5, 6, 7]
const MODIFIERS = ['Shift', 'Ctrl', 'Alt']
const MODIFIER_KEYS = new Set([0x1d, 0x2a, 0x36, 0x38, 0x9d, 0xb8])
const ESC = 1

/** A menu that only network games open. */
const MENU = 5
const [LOAD_MENU, OPTIONS] = [3, 13]
/** Rows of the menu Load Game, which ours is made of: its title, list, button and Back. */
const PARTS = [
  { row: 0, size: 0x2c },
  { row: 1, size: 0x5c },
  { row: 2, size: 0x40 },
  { row: 3, size: 0x40 },
] as const
const ROW = 8
/** Place of the list among them. */
const LIST = 1
/** Numbers of texts. */
const [DEFINE_KEYS, RESET] = [418, 444]
/** `menu_list.flags`: it can be scrolled. */
const SCROLLS = 0x80
/** Tiles of the box, and entries in it. */
const [ROWS, SHOWN] = [16, 12]
/** Place of the button below the box, in 1/65536 of the screen. */
const BUTTON_Y = 0xe000
/** `menu_flags`: a mouse button is down. */
const BUTTONS = 5

type Row = Records['key_binding']
type Setting = Pick<Row, 'key' | 'events' | 'modifiers'>

const settingOf = ({ key, events, modifiers }: Setting): Setting => ({ key, events, modifiers })

/** Whether an action hears its key while these are held (00489470). */
const hears = ({ modifiers }: Setting, held: number) =>
  (modifiers & ANY) !== 0 || ((modifiers ^ held) & NEEDED & ~(modifiers >> 3)) === 0

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

export function ownKeys(game: Game, keys: Keys): void {
  const { globals, rules, view } = game
  const mod = game.mod()
  const table = game.list('default_key_bindings', 'key_binding')
  const addressOf = (name: 'take_palette_row' | 'take_filtering_row') =>
    rules.description.others[name]!
  const nameOf = ({ action }: Row) =>
    rules.data.getInt32(rules.address('key_action_texts') + 4 * action, true)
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

  /** W, A, S and D move the camera again, so what was on them gets back what it had at first. */
  function putBack() {
    for (const row of rows()) {
      const first = defaults.get(row.action)!
      if (!keys.reaches(keys.codeOf(row)) && !others(row, first).length) Object.assign(row, first)
    }
    keep()
  }

  // The table is fresh after the start of the program
  mod.hook('set_up_menus', {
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

  // The menu

  let list: Records['menu_list'] | undefined
  /** The page waits for a key for this one. */
  let waiting: Row | undefined

  function build(): Records['menu_list'] {
    const count = rows().length
    const entrySize = game.sizeOf('menu_entry')
    const items = PARTS.reduce((sum, { size }) => sum + size, 0)
    const rowsAt = rules.allocate(ROW * PARTS.length + 4 + items + count * entrySize)
    const { bytes } = rules
    const theirs = game.list('menus', 'menu')[LOAD_MENU]!.rows
    let to = rowsAt + ROW * PARTS.length + 4
    const [heading, box, button] = PARTS.map(({ row, size }, i) => {
      const { kind, item } = view('menu_row', theirs + ROW * row)
      bytes.copyWithin(to, item, item + size)
      Object.assign(view('menu_row', rowsAt + ROW * i), { kind, item: to })
      to += size
      return to - size
    }) as [number, number, number]
    view('menu_heading', heading).text = DEFINE_KEYS
    Object.assign(view('menu_item', button), {
      text: RESET,
      value: addressOf('take_palette_row'),
      y: BUTTON_Y,
    })
    Object.assign(game.list('menus', 'menu')[MENU]!, {
      row_count: PARTS.length,
      rows: rowsAt,
      back: addressOf('take_filtering_row'),
      chosen: PARTS.length - 1,
      list_count: 1,
      lists: rowsAt + ROW * PARTS.length,
    })
    rules.data.setInt32(rowsAt + ROW * PARTS.length, LIST, true)
    return Object.assign(view('menu_list', box), {
      flags: SCROLLS,
      count,
      entries: to,
      open: 0,
      pick: addressOf('take_palette_row'),
      rows: ROWS,
      shown: SHOWN,
    })
  }

  const entryOf = (place: number) => list!.entries + place * game.sizeOf('menu_entry')

  function keyOf(row: Row): string {
    const code = keys.codeOf(row)
    if (!keys.reaches(code)) return ''
    const names = rules.address('key_names')
    const name = rules.data.getInt16(names + 2 * keys.pressed(code), true)
    const needed = MODIFIERS.filter((_, i) => (row.modifiers >> i) & 1)
    const word = name < 0 ? game.text(-name) : String.fromCharCode(name)
    return [...needed, capital(word)].join(' ')
  }

  /** What each key does, a tab, and the key. */
  function fill() {
    rows().forEach((row, place) => {
      // Most are like TOGGLE_VIEW
      const name = game.text(nameOf(row)).replaceAll('_', ' ').toLowerCase()
      const words = `${capital(name)}\t${row === waiting ? '' : keyOf(row)}`
      rules.writeText(entryOf(place), words)
    })
  }

  // While a text is typed the page gives letters, and moves nothing
  function wait(row: Row | undefined, place = 0) {
    waiting = row
    globals.typed_text = row ? entryOf(place) : 0
    fill()
  }

  /** False: the key is taken, or another action would get one that is. */
  function change(row: Row, code: number): boolean {
    const letter = rules.data.getInt16(rules.address('key_names') + 2 * code, true)
    const isLetter = letter >= 97 && letter <= 122
    const before = settingOf(row)
    const needed = globals.menu_modifiers & NEEDED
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

  mod.on('take_device_row', () => {
    list ??= build()
    list.chosen = list.first = 0
    fill()
    game.list('menus', 'menu')[MENU]!.list = 0
    rules.call('open_menu', MENU)
  })
  mod.on('take_filtering_row', () => {
    rules.call('open_menu', OPTIONS)
    rules.call('show_direct3d_options')
  })
  mod.on('take_palette_row', item => {
    if (item !== list!.address) {
      for (const row of rows()) Object.assign(row, defaults.get(row.action))
      keep()
      return fill()
    }
    // The cursor keys only move to another entry
    if (globals.menu_key_pressed || globals.menu_flags & BUTTONS)
      wait(rows()[list!.chosen], list!.chosen)
  })
  mod.hook('menu_key', {
    before(call) {
      const [code, down] = call.args as [number, number]
      if (!waiting) return
      call.skip = true
      if (!down || MODIFIER_KEYS.has(code)) return
      const heard = keys.heard(code)
      if (code === ESC || (heard !== undefined && change(waiting, heard))) wait(undefined)
    },
  })
  mod.hook('menu_mouse_button', {
    before(call) {
      if (!waiting || !call.args[1]) return
      call.skip = true
      wait(undefined)
    },
  })
}
