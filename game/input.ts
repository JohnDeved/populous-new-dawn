/**
 * What the player's devices do, for the rules: where the pointer is and what is under it, keys and
 * mouse buttons. What a key or click means is decided by the rules (`handle_input` 004aa4e0).
 */
import type { Globals, Records } from './names.ts'
import type { Rules } from './rules.ts'
import type { Views } from './views.ts'

/** What the pointer is on, as the picture and the interface see it. */
export interface Pointed {
  /** Pointer in pixels of a screen of `screen_width` by `screen_height`. */
  screen: { x: number; y: number }
  /** Ground point under the pointer, in units of the map (0x10000 around the world). */
  ground?: { x: number; y: number }
  /** Id of the person under the pointer. */
  person?: number
  /** Id of the building, tree, vehicle or other thing under the pointer. */
  thing?: number
  /**
   * Entry of an info panel: the object that the panel is about, and the number of the entry.
   * -1 takes a building down, -2 empties a vehicle.
   */
  entry?: { object: number; number: number }
  /** Number of the info panel under the pointer, in `info_panels`. It stays open. */
  panel?: number
  /** Number of the text that explains what is pointed at in an info panel. */
  explains?: number
  /** Button of an open window. In the encyclopaedia: back, forward, home, close, up, down, handle. */
  button?: number
  /** Row of an open menu, and whether the pointer is on the handle of its slider. */
  row?: number
  handle?: boolean
  /** Topic of a link in the encyclopaedia, counted from 983, and which of the two texts it is in. */
  link?: { topic: number; contents: boolean }
}

/** `code` of a mouse button for `Input.key`. */
export const MOUSE = { left: 0xf0, right: 0xf1, middle: 0xf2 }

/** Bit of `level_flags_1`: the menu over the game is open. */
export const MENU_OPEN = 0x80000000
/** Bit of `render_state_flags`: there is ground under the pointer. */
const GROUND = 4
/** Bytes of a menu and of a row. */
const [MENU, ROW] = [0x20, 8]
/** Kinds of rows. The others only show something. */
const SLIDER = 13
const CLICKABLE = new Set([4, 5, 8, 9, 10, 11, 12, SLIDER])
/** Bytes of an info panel, and its phase between opening and closing. */
const [INFO_PANEL, OPEN] = [0x9e, 1]
/** American keyboard, see `key_layouts`. */
const AMERICAN = 0x14

export class Input {
  private readonly rules: Rules
  private readonly globals: Globals
  private readonly view: Views
  /** The two texts of the encyclopaedia with their links: the topic, then the contents. */
  private readonly texts: Records['help_text'][]
  private pointed: Pointed = { screen: { x: 0, y: 0 } }

  constructor(rules: Rules, view: Views) {
    this.rules = rules
    this.globals = view('globals', 0)
    this.view = view
    this.texts = ['help_page', 'help_contents'].map(name => view('help_text', rules.address(name)))
  }

  /** Answers for functions that ask Windows or the picture. */
  readonly answers = {
    pointer_position: () => this.globals.mouse_pointer,
    locate_pointer_in_cell: (point: number) => {
      const { x, y } = this.pointed.ground ?? { x: 0, y: 0 }
      this.rules.data.setUint16(point, x, true)
      this.rules.data.setUint16(point + 2, y, true)
    },
    window_in_front: () => 1,
    /** The rules only ask to throw away what waits, when they lock the input. */
    next_input_event: () => {
      this.locked = true
      return 0
    },
  }
  /** The input was locked in this tick, so the keys and clicks that wait for it are lost. */
  private locked = false

  /** A tick begins. */
  open(): void {
    this.locked = false
  }

  /** What the program sets up at its start. */
  start(): void {
    this.globals.key_layout = AMERICAN
    this.globals.window_button = -1
    this.globals.help_topic = 984
    this.rules.call('init_help_history')
  }

  point(pointed: Pointed): void {
    this.pointed = pointed
    const { globals, rules } = this
    const { screen, ground, entry, link } = pointed
    const { data } = rules
    const flags = globals.render_state_flags
    globals.render_state_flags = ground ? flags | GROUND : flags & ~GROUND
    if (ground) {
      globals.pointer_cell_x = ground.x >> 8
      globals.pointer_cell_y = ground.y >> 8
    }
    globals.hovered_person = pointed.person ?? 0
    globals.hovered_model = pointed.thing ?? 0
    data.setInt32(globals.mouse_pointer, screen.x, true)
    data.setInt32(globals.mouse_pointer + 4, screen.y, true)
    globals.entry_pointed = entry ? 1 : 0
    globals.entry_object = entry?.object ?? 0
    globals.entry_number = entry?.number ?? 0
    globals.pointed_status = pointed.explains ?? 0
    if (pointed.panel !== undefined) {
      const panel = this.view('info_panel', globals.info_panels + INFO_PANEL * pointed.panel)
      if (panel.phase === OPEN) panel.frames_left = panel.stay_frames
    }
    globals.window_button = pointed.button ?? -1
    this.texts.forEach((text, i) => {
      text.link = link && link.contents === (i === 1) ? link.topic : -1
      // The click must be on the link. The pointer is, so the whole screen will do
      ;[0, 0, 0x7fffffff, 0x7fffffff].forEach((side, k) =>
        data.setInt32(text.link_place + 4 * k, side, true)
      )
    })
    if (this.menuOpen) this.pointAtRow(pointed)
    rules.call('resolve_pointer_target')
  }

  key(code: number, down: boolean): void {
    if (this.locked) return
    this.rules.call(this.menuOpen ? 'menu_key' : 'handle_key', code, Number(down))
  }

  mouse(button: number, down: boolean): void {
    if (this.locked) return
    const { x, y } = this.pointed.screen
    if (this.menuOpen) this.rules.call('menu_mouse_button', button, Number(down))
    else this.rules.call('handle_mouse_button', button, Number(down), x, y)
  }

  private get menuOpen(): boolean {
    return (this.globals.level_flags_1 & MENU_OPEN) !== 0
  }

  private pointAtRow({ row: pointed, handle }: Pointed): void {
    const { row_count, rows } = this.view('menu', this.globals.menus + MENU * this.globals.menu)
    this.globals.menu_pointer_on_row = Number(pointed !== undefined)
    for (let row = 0; row < row_count; row++) {
      const { kind, item: at } = this.view('menu_row', rows + ROW * row)
      const item = this.view('menu_item', at)
      if (CLICKABLE.has(kind)) item.pointed = Number(row === pointed)
      if (kind === SLIDER) item.handle_pointed = Number(row === pointed && handle)
    }
  }

  /** Press a button of the control panel by its id, the same as with the mouse. */
  pressButton(id: number): void {
    this.globals.button_to_press = id
    this.rules.call('step_hud')
  }
}
