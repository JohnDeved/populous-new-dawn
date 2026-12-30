/**
 * What the player's devices do, for the engine: where the pointer is and what is under it, keys and
 * mouse buttons. What a key or click means is decided by the engine (`handle_input` 004aa4e0).
 */
import type { Game } from './game.ts'
import type { Globals, Records } from './names.ts'
import type { Engine } from './engine.ts'
import type { Views } from './views.ts'
import {
  BOX_OPEN,
  LOCKED,
  MENU_OPEN,
  MENUS,
  MOUSE_MODE,
  NO_PANEL,
  STAR_MAP,
  STAR_MAP_MENU,
} from './situation.ts'

/** What the pointer is on, as the picture and the interface see it. */
export interface Pointed {
  /** Pointer in pixels of a screen of `screen_width` by `screen_height`. */
  screen: { x: number; y: number }
  /**
   * Ground point under the pointer, in units of the map (0x10000 around the world). `cell` is the
   * column and 256 * the row of its cell, both doubled: near an edge the original's point can lie
   * a little beside the cell that it has found.
   */
  ground?: { x: number; y: number; cell?: number }
  /**
   * A click on the world. The engine asks for its order before it looks for the control panel, and still
   * has the answer of the last tick there: the button that was pressed then. So the order would be refused.
   */
  onWorld?: boolean
  /** Id of the person under the pointer. */
  person?: number
  /** Id of the building, tree, vehicle or other thing under the pointer. */
  thing?: number
  /**
   * Entry of an info panel: the object that the panel is about, and the number of the entry.
   * -1 takes a building down, -2 empties a vehicle.
   */
  entry?: { object: number; number: number }
  /** It is on an info panel, or on the empty room beside it: the world behind does not light up. */
  panel?: boolean
  /** Numbers of the info panels that stay open for it, in `info_panels`. */
  stays?: number[]
  /** Number of the text that explains what is pointed at in an info panel. */
  explains?: number
  /** Button of an open window. In the encyclopaedia: back, forward, home, close, up, down, handle. */
  button?: number
  /** Row of an open menu. Headings count too: they take a click, and nothing happens. */
  row?: number
  /** On an open list of a menu: the entry, counted from the top one of the box, or an arrow. */
  entryOfList?: number | 'up' | 'down'
  /** Topic of a link in the encyclopaedia, counted from 983, and which of the two texts it is in. */
  link?: { topic: number; contents: boolean }
}

/** `code` of a mouse button for `Input.key`. */
export const MOUSE = { left: 0xf0, right: 0xf1, middle: 0xf2 }

/** Bytes of a row of a menu. */
const ROW = 8
/** Bit of `render_state_flags`: there is ground under the pointer. */
const GROUND = 4
/** Kinds of rows. The others only show something. */
const LIST = 6
const CLICKABLE = new Set([4, 5, 9, 10, 11, 12])
/** `phase` of an info panel between opening and closing. */
const OPEN = 1
/** American keyboard, see `key_layouts`. */
const AMERICAN = 0x14

export class Input {
  private readonly engine: Engine
  private readonly globals: Globals
  private readonly view: Views
  private readonly infoPanels: Records['info_panel'][]
  private readonly menus: Records['menu'][]
  /** The rows of the menu with the number `rowsOf`. */
  private rows: { kind: number; item: Records['menu_item']; list: Records['menu_list'] }[] = []
  private rowsOf = -1
  /** The two texts of the encyclopaedia with their links: the topic, then the contents. */
  private readonly texts: Records['help_text'][]
  private pointed: Pointed = { screen: { x: 0, y: 0 } }
  /** Names of functions by their address. */
  private readonly names = new Map<number, string>()

  constructor(engine: Engine, view: Views, list: Game['list']) {
    this.engine = engine
    this.globals = view('globals', 0)
    this.view = view
    this.texts = ['help_page', 'help_contents'].map(name => view('help_text', engine.address(name)))
    this.infoPanels = list('info_panels', 'info_panel')
    this.menus = list('menus', 'menu')
    for (const [name, { address }] of Object.entries(engine.description.functions))
      this.names.set(address, name)
  }

  /** Answers for functions that ask Windows or the picture. */
  readonly answers = {
    pointer_position: () => this.globals.mouse_pointer,
    locate_pointer_in_cell: (point: number) => {
      const { x, y } = this.pointed.ground ?? { x: 0, y: 0 }
      this.engine.data.setUint16(point, x, true)
      this.engine.data.setUint16(point + 2, y, true)
    },
    window_in_front: () => 1,
    /** The engine only asks to throw away what waits: it locks the input, or a menu closes. */
    next_input_event: () => {
      this.dropped = true
      return 0
    },
    letter_of_key: () => this.letter,
  }
  /** The rest of the keys and clicks of this tick are lost. */
  private dropped = false
  /**
   * Table with the two functions that get the keys and the mouse buttons of this tick. Each screen
   * has its own, and so has an open menu.
   */
  private handlers = 0
  /** What the key that goes down now types, if that is one letter. */
  private letter = 0
  /** A button of the control panel that waits to be pressed. */
  private button = 0
  /** The same for the message box, counted from 0. */
  private boxButton: number | undefined

  /** The game itself hears keys and clicks now, and none are lost until the next tick. */
  get hears(): boolean {
    return !this.dropped && this.handlers === this.engine.address('input_handlers')
  }

  /** A tick begins. */
  open(): void {
    this.dropped = false
  }

  /** The engine reads what the player did, and says who gets it. */
  deliver(handlers: number): void {
    const { button, boxButton, globals, engine } = this
    this.button = 0
    this.boxButton = undefined
    this.handlers = handlers
    if (this.dropped || handlers !== engine.address('input_handlers')) return
    const locked = globals.level_flags_1 & LOCKED || globals.session_flags & NO_PANEL
    if (button && !locked) {
      globals.button_to_press = button
      engine.call('step_hud')
    }
    if (boxButton !== undefined && globals.message_box_state === BOX_OPEN) {
      const corner = engine.address('message_box_places') + 16 * boxButton
      const [x, y] = [engine.data.getInt32(corner, true), engine.data.getInt32(corner + 4, true)]
      engine.call('click_message_box', x, y)
    }
  }

  /** What the program sets up once, at its start. */
  start(): void {
    if (this.view('help_history', this.engine.address('help_history')).topics) return
    this.globals.key_layout = AMERICAN
    this.globals.window_button = -1
    this.globals.help_topic = 984
    this.engine.call('init_help_history')
  }

  point(pointed: Pointed): void {
    this.pointed = pointed
    const { globals, engine } = this
    const { screen, ground, entry, link } = pointed
    const { data } = engine
    const flags = globals.render_state_flags
    globals.render_state_flags = ground ? flags | GROUND : flags & ~GROUND
    if (ground) {
      const cell = ground.cell ?? (ground.y & 0xff00) | (ground.x >> 8)
      globals.pointer_cell_x = cell & 255
      globals.pointer_cell_y = cell >> 8
    }
    if (pointed.onWorld) globals.pointer_on_panel = 0
    globals.hovered_person = pointed.person ?? 0
    globals.hovered_model = pointed.thing ?? 0
    data.setInt32(globals.mouse_pointer, screen.x, true)
    data.setInt32(globals.mouse_pointer + 4, screen.y, true)
    globals.entry_pointed = entry ? 1 : 0
    globals.entry_object = entry?.object ?? 0
    globals.entry_number = entry?.number ?? 0
    globals.pointed_status = pointed.explains ?? 0
    globals.info_panel_pointed = pointed.panel ? 2 : 0
    for (const number of pointed.stays ?? []) {
      const panel = this.infoPanels[number]!
      if (panel.phase === OPEN) panel.frames_left = panel.stay_frames
    }
    globals.window_button = pointed.button ?? -1
    for (const text of this.texts) text.link = -1
    if (link) {
      const text = this.texts[link.contents ? 1 : 0]!
      const place = text.link_place
      text.link = link.topic
      // The click must be on the link. The pointer is, so the whole screen will do
      data.setInt32(place, 0, true)
      data.setInt32(place + 4, 0, true)
      data.setInt32(place + 8, 0x7fffffff, true)
      data.setInt32(place + 12, 0x7fffffff, true)
    }
    if (this.menuShown) this.pointAtRow(pointed)
    engine.call('resolve_pointer_target')
  }

  key(code: number, down: boolean, typed = ''): void {
    // The fonts end there
    this.letter = typed.length === 1 && typed <= 'ÿ' ? typed.charCodeAt(0) : 0
    this.give(0, code, Number(down))
  }

  mouse(button: number, down: boolean): void {
    const { x, y } = this.pointed.screen
    this.give(1, button, Number(down), x, y)
  }

  private give(handler: 0 | 1, ...given: number[]): void {
    if (this.dropped) return
    const { engine } = this
    engine.call(this.names.get(engine.data.getUint32(this.handlers + 4 * handler, true))!, ...given)
  }

  /** Over the game, over the star map, or before a game. */
  private get menuShown(): boolean {
    const { interface_state, level_flags_1, star_map_flags } = this.globals
    return (
      interface_state === MENUS ||
      (level_flags_1 & MENU_OPEN) !== 0 ||
      (interface_state === STAR_MAP && (star_map_flags & STAR_MAP_MENU) !== 0)
    )
  }

  private pointAtRow({ row: under, entryOfList }: Pointed): void {
    const { menu, menu_flags } = this.globals
    // While the keys count, the original looks for nothing under the pointer (004fe4b0)
    const pointed = menu_flags & MOUSE_MODE ? under : undefined
    if (menu !== this.rowsOf) this.readRows(menu)
    this.globals.menu_pointer_on_row = Number(pointed !== undefined)
    for (let row = 0; row < this.rows.length; row++) {
      const { kind, item, list } = this.rows[row]!
      if (CLICKABLE.has(kind)) item.pointed = Number(row === pointed)
      if (kind === LIST) this.pointAtEntry(list, row === pointed ? entryOfList : undefined)
    }
  }

  private pointAtEntry(list: Records['menu_list'], pointed: Pointed['entryOfList']): void {
    list.up_pointed = Number(pointed === 'up')
    list.down_pointed = Number(pointed === 'down')
    const { entries, count } = list
    const size = this.engine.description.records.menu_entry!.size
    for (let i = 0; i < count; i++)
      this.view('menu_entry', entries + size * i).pointed = Number(i - list.first === pointed)
  }

  private readRows(menu: number): void {
    const { row_count: count, rows } = this.menus[menu]!
    this.rowsOf = menu
    this.rows = Array.from({ length: count }, (_, i) => {
      const { kind, item } = this.view('menu_row', rows + ROW * i)
      return { kind, item: this.view('menu_item', item), list: this.view('menu_list', item) }
    })
  }

  /**
   * Press a button of the control panel by its id: the engine reads it with the other input. The
   * press is lost while the input is locked, the menu is open or the panel is hidden. Only a real
   * click there also asks for help or closes the statistics.
   */
  pressButton(id: number): void {
    this.button = id
  }

  /** Press a button of the message box, also with the other input: the box moves in every tick. */
  pressBoxButton(place: number): void {
    this.boxButton = place
  }
}
