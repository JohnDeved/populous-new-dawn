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
/** `key_binding.events`: the key is a scan code, or a letter. */
const [BY_CODE, BY_LETTER] = [8, 0x10]
/** `key_binding.modifiers`: the three that it needs, and those that it does not look at. */
const [NEEDED, IGNORED] = [7, 0x78]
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

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

export function ownKeys(game: Game, keys: Keys): void {
  const { globals, rules, view } = game
  const table = game.list('default_key_bindings', 'key_binding')
  const addressOf = (name: 'take_palette_row' | 'take_filtering_row') =>
    rules.description.others[name]!
  const nameOf = ({ action }: Row) =>
    rules.data.getInt32(rules.address('key_action_texts') + 4 * action, true)
  const rows = () => table.filter(row => row.key && nameOf(row) !== FIXED)

  /** As the program has them, by action. */
  const defaults = new Map<number, Setting>()

  // The table is fresh after the start of the program
  game.hooks.add('set_up_menus', {
    before() {
      let saved: Record<string, Setting> = {}
      try {
        saved = JSON.parse(localStorage.getItem(PLACE) ?? '{}') as typeof saved
      } catch {}
      for (const row of rows()) {
        defaults.set(row.action, settingOf(row))
        Object.assign(row, saved[row.action])
      }
      keys.learn()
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
    const names = rules.address('key_names')
    const name = rules.data.getInt16(names + 2 * keys.pressed(keys.codeOf(row)), true)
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
      for (let i = 0; i <= words.length; i++)
        rules.data.setUint16(entryOf(place) + 2 * i, words.charCodeAt(i) || 0, true)
    })
  }

  // While a text is typed the page gives letters, and moves nothing
  function wait(row: Row | undefined, place = 0) {
    waiting = row
    globals.typed_text = row ? entryOf(place) : 0
    fill()
  }

  function change(row: Row, code: number) {
    const letter = rules.data.getInt16(rules.address('key_names') + 2 * code, true)
    const isLetter = letter >= 97 && letter <= 122
    const before = settingOf(row)
    const needed = globals.menu_modifiers & NEEDED
    // Who had this key gets the one that is free now, or it would do two things
    const other = rows().find(
      one => one !== row && keys.codeOf(one) === code && (one.modifiers & NEEDED) === needed
    )
    row.key = isLetter ? letter : code
    row.events = (row.events & ~(BY_CODE | BY_LETTER)) | (isLetter ? BY_LETTER : BY_CODE)
    row.modifiers = (row.modifiers & IGNORED & ~(needed << 3)) | needed
    if (other) Object.assign(other, before)
    keep()
  }

  game.events.on('take_device_row', () => {
    list ??= build()
    list.chosen = list.first = 0
    fill()
    game.list('menus', 'menu')[MENU]!.list = 0
    rules.call('open_menu', MENU)
  })
  game.events.on('take_filtering_row', () => {
    rules.call('open_menu', OPTIONS)
    rules.call('show_direct3d_options')
  })
  game.events.on('take_palette_row', item => {
    if (item !== list!.address) {
      for (const row of rows()) Object.assign(row, defaults.get(row.action))
      keep()
      return fill()
    }
    // The cursor keys only move to another entry
    if (globals.menu_key_pressed || globals.menu_flags & BUTTONS)
      wait(rows()[list!.chosen], list!.chosen)
  })
  game.hooks.add('menu_key', {
    before(call) {
      const [code, down] = call.args as [number, number]
      if (!waiting) return
      call.skip = true
      if (!down || MODIFIER_KEYS.has(code)) return
      const heard = code === ESC ? undefined : keys.heard(code)
      if (heard === undefined && code !== ESC) return
      if (heard) change(waiting, heard)
      wait(undefined)
    },
  })
  game.hooks.add('menu_mouse_button', {
    before(call) {
      if (!waiting || !call.args[1]) return
      call.skip = true
      wait(undefined)
    },
  })
}
