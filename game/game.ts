/**
 * The connection between the rules of the game and everything else: interface, picture,
 * sound, controls and mods. All of them use this class.
 */
import { stepVehiclePanels } from './drawn-land.ts'
import { boot } from './boot.ts'
import { showsDemo } from './demo.ts'
import { type EventName, Events, ignored, type Listener, shown } from './events.ts'
import { Hooks, type RuleHook } from './hooks.ts'
import { Input, type Pointed } from './input.ts'
import { library, type ReadFile, type WriteFile } from './library.ts'
import type { FunctionName, GlobalName, Globals, RecordName, Records } from './names.ts'
import { type Answer, type Description, Rules } from './rules.ts'
import { type Views, views } from './views.ts'
import {
  BOX_CLOSES,
  BOX_OPENS,
  CREDITS,
  CHEATS_ON,
  GLOBE,
  isBookOpen,
  LEFT,
  MENU_OPEN,
  MENUS,
  NO_CAMPAIGN,
  NO_PANEL,
  PLAYING,
  RUNS,
  SET_UP,
  showsBox,
  STAR_MAP,
} from './situation.ts'

export interface Program {
  /** rules.wasm */
  module: WebAssembly.Module
  /** rules.json */
  description: Description
}

export interface Options {
  /** Where the rules read the files of the game. They have to be in memory already. */
  readFile?: ReadFile
  /** Told of every file that the rules write: saved games. */
  writeFile?: WriteFile
  /** Told about an error in a mod or listener. The game goes on. */
  complain?: (error: unknown, name: string) => void
}

export type { Pointed }

/** Copies of parts of the memory, with their addresses. */
export type Image = { address: number; content: Uint8Array }[]

/** Bit of `frame_limiters` */
const DEMO_LIMIT = 2
/**
 * Ticks per second by the bits of `frame_limiters`: the demo, flying rewards, script flights. The
 * first one that is set counts (0049cfe0).
 */
const SLOW = [
  [DEMO_LIMIT, 14],
  [4, 20],
  [1, 24],
] as const

/** The original's camera code, in its order. */
const CAMERA = [
  'step_opening_camera',
  'step_result_camera',
  'step_world_view',
  'step_view_transition',
  'step_camera_turn',
  'step_camera_motion',
  'step_camera_spin',
  'step_follow_camera',
]

/** Bit of `session_flags`: scripts and computer players rest. */
const NO_SCRIPTS = 0x800000
/** `landscape_mode` with its own texture for each cell, the normal one. */
const TILED_LAND = 3
/** Bit of `load_level_flags`: the ground shakes in this tick. */
const SHAKES = 0x20
/** Bytes of the table of moving tiles, `tile_animations`. */
const TILES_SIZE = 500
/** Cells from the middle of the map to its edge. */
const WHOLE_MAP = 64
const OBJECTS = 2000
/** No `landscape_bank` has this number. */
const NO_LAND = 0xff
/** `change_display_setting`: one of the five views of the land. */
const NEW_VIEW = 12
/** What the line to type into is for: the word that switches the cheats on. */
const CHEAT_WORD = 5
const CHEATS_TEXT = 'Cheats on'
/** Number of the text "Generating Level". */
const GENERATING = 239
/** What takes a step of the other screens, by `interface_state`: menus, star map, credits. */
const SCREENS: Record<number, string> = {
  [MENUS]: 'draw_fe',
  [STAR_MAP]: 'draw_star_map',
  [CREDITS]: 'draw_credits',
}
/** After so many errors a whole mod is switched off. */
const TOO_MANY_ERRORS = 3

export class Game {
  readonly rules: Rules
  readonly hooks: Hooks
  readonly events: Events
  /** The clock of the rules in milliseconds. It only moves with the turns, so games repeat. */
  milliseconds = 0
  /** The screen of the last tick, by `interface_state`. */
  lastScreen = 0
  /**
   * Functions outside the rules that must give an answer. The interface can put its own here,
   * for example `lay_out_message_box`.
   */
  readonly answers: Record<string, Answer>
  /** Every global of the original by its name in names.json. */
  readonly globals: Globals
  /** The state of the mission, a part of the memory. */
  readonly state: Records['game_state']
  readonly complain: (error: unknown, name: string) => void
  private readonly readFile: ReadFile
  /** What is being loaded now, such as a mission. */
  private starting: string | undefined
  private readonly input: Input
  /** The `controls` of this tick. */
  private controls = () => {}

  /** Where the words lie that the cheats are on. */
  private cheats?: number
  constructor(
    program: Program,
    { readFile = () => undefined, writeFile = () => {}, complain = console.error }: Options = {}
  ) {
    this.readFile = path => {
      const content = readFile(path)
      // The original goes on without it, and stops much later or shows the wrong colors
      if (!content && this.starting !== undefined)
        throw new Error(`${this.starting}: ${path} is not loaded`)
      return content
    }
    this.events = new Events(complain)
    this.answers = {
      ...library(() => this.rules, this.readFile, writeFile),
      timeGetTime: () => this.milliseconds,
      deliver_input_events: handlers => {
        this.input.deliver(handlers!)
        this.controls()
      },
      // Between two demos the land changes while the game runs. A mission is set up later
      load_tiled_landscape: () => {
        if (showsDemo(this)) this.openTiles()
      },
      operator_new: size => this.rules.allocate(size!),
      // No texts here: button n is at (n, 0). The interface lays out the real box
      lay_out_message_box: () => {
        const places = this.rules.address('message_box_places')
        for (let i = 0; i < 12; i++)
          this.rules.data.setInt32(places + 4 * i, i % 2 ? 0 : i >> 2, true)
      },
      // The original waits for the word `swirl` here. The other lines are for chat in a network
      open_text_prompt: (_kind, purpose) => {
        if (purpose !== CHEAT_WORD) return
        this.globals.session_flags |= CHEATS_ON
        this.cheats ??= this.rules.allocate(2 * CHEATS_TEXT.length + 2)
        this.rules.writeText(this.cheats, CHEATS_TEXT)
        this.rules.call('show_status_text', this.cheats, 16, -1, 0)
      },
      is_resolution_640_480: () => 1,
      change_screen_mode: () => 1,
      // Tables name functions that are not part of the rules, such as what a row of a menu does
      unknown_function: (address, first) => {
        const { others } = program.description
        const name = Object.keys(others).find(one => others[one] === address)
        if (name && name in shown) this.events.tell(name, first!)
        else if (!name || !ignored.has(name))
          complain(new Error(`No function at ${address!.toString(16)}`), 'call_address')
      },
    }
    this.rules = new Rules(program.module, program.description, name => {
      const show = this.events.source(name)
      return (...given) => {
        const answer = this.answers[name]?.(...given)
        show(...given)
        return answer ?? 0
      }
    })
    this.view = views(this.rules)
    this.state = this.view('game_state', this.rules.address('game_state'))
    this.hooks = new Hooks(this.rules, this.view, complain)
    this.globals = this.view('globals', 0)
    this.input = new Input(this.rules, this.view, this.list.bind(this))
    Object.assign(this.answers, this.input.answers)
    this.complain = complain
  }

  /** Start from a copy of the memory: a loaded mission or a saved game. */
  restore(image: Image): void {
    this.hasRead = false
    this.rules.reserve(Math.max(...image.map(part => part.address + part.content.length)))
    for (const { address, content } of image) this.rules.bytes.set(content, address)
  }

  /** Set the memory up as the original does when it starts, from its files. */
  boot(): void {
    boot(this, this.readFile)
  }

  /**
   * Start a mission from the game's files. `campaign` is the way through the star map: Blue
   * knows what he has learned in the campaign, `start_campaign` begins one. `single` is the
   * original's menu for single levels. Throws if a file is missing. Then no mission runs, and
   * it can be called again once the file is there. `restart` is for the mission that runs.
   */
  start(mission: number, how: 'campaign' | 'single' | 'tutorial'): void {
    if (how === 'campaign' && this.state.game_flags & NO_CAMPAIGN)
      throw new Error('No campaign has begun')
    this.load(`Mission ${mission}`, () => {
      this.endDemo()
      this.input.start()
      if (how === 'single') {
        this.write('level_number', mission)
        this.run('start_single_level')
      } else if (how === 'tutorial') {
        this.run('start_tutorial_from_menu')
      } else {
        this.rules.call('start_campaign_level', mission)
        this.rules.call('set_interface_state_2_3', PLAYING)
      }
      // The menu may still be open, over a mission that ends here
      this.run('leave_pause_menu')
      this.rules.call('release_frame_limit', 0xff)
      this.run('set_interface_state_3_1')
      this.setUp()
    })
  }

  /**
   * Start the Rolling Demo: recorded games, one after the other, until a key or button goes down.
   * The files of the first one must be there, see demo.ts.
   */
  demo(): void {
    this.load('Rolling Demo', () => {
      // A list that runs already would not begin again
      this.endDemo()
      this.input.start()
      this.rules.call('start_demo', 0)
      this.run('stop_music', 'set_interface_state_3_1')
      this.setUp()
    })
  }

  /** Another game takes the place of the Rolling Demo, which the player cannot do in the original. */
  endDemo(): void {
    if (!showsDemo(this)) return
    this.run('stop_demo')
    this.globals.turns_per_second = this.globals.turns_per_second_before
    this.globals.demo_start = 0
    this.rules.call('release_frame_limit', DEMO_LIMIT)
  }

  /**
   * What the original does in its first picture of a mission (004a4960). The mission stands in
   * memory: `start` has made it, a save has brought it, or it was left for a menu.
   */
  open(): void {
    this.load(`Mission ${this.globals.level_number}`, () => {
      this.input.start()
      this.setUp()
    })
  }

  private setUp(): void {
    this.run('load_landscape_colors')
    this.openTiles()
    this.write('landscape_mode', TILED_LAND)
    this.rules.call('update_cell_shading', 0, WHOLE_MAP)
    this.run('apply_view_preset')
    this.rules.call('set_interface_state_3', RUNS)
    this.rules.call('set_draw_mode', this.read('draw_mode'), 0)
    this.run('queue_order_packet', 'clear_staged_packets')
    if (this.read('sound_on')) this.run('turn_sound_on')
  }

  /**
   * From the textures of the land (004bd230, 0042af10) the rules need only how long tiles and
   * flames move, and the light on all cells.
   */
  private openTiles(): void {
    const address = (name: string) => this.rules.address(name)
    const [file, tiles] = [address('anibl0_filename_template'), address('tile_animations')]
    this.rules.call('read_file_to_mem', file, tiles, TILES_SIZE, 0)
    this.run('reset_animated_tiles')
  }

  /**
   * Restart Level of the menu over the game (004583e0), for the mission that runs. It closes the
   * menu, and there is no opening flight.
   */
  restart(): void {
    const { globals, rules } = this
    this.load(`Mission ${globals.level_number}`, () => {
      const place = rules.call('level_number_to_index', globals.level_number)
      rules.call('init_level_from_campaign', place)
      rules.call('change_display_setting', NEW_VIEW, 0, 1)
      this.run('stop_sounds_at_once')
      const { flags } = this.view('level_header', globals.level_header)
      rules.call('start_level', globals.landscape_bank, globals.current_obj_num, flags)
      this.run('clear_pause_text')
      const text = rules.data.getUint32(globals.texts + 4 * GENERATING, true)
      rules.call('show_status_text', text, 16, -1, 0)
      this.run('leave_pause_menu', 'start_level_music')
    })
  }

  /** The rules set up a mission or a demo. */
  private load(what: string, setUp: () => void): void {
    this.starting = what
    this.hasRead = false
    this.shake = undefined
    this.withoutPanel = false
    try {
      this.rules.guarded(setUp)
    } catch (error) {
      // The original notes the land as loaded before it opens the files
      this.write('landscape_bank', NO_LAND)
      throw error
    } finally {
      this.starting = undefined
    }
  }

  /**
   * One turn and the picture after it, without an interface, as the judge plays it.
   * The original has 12 turns per second.
   */
  turn(): void {
    this.rules.guarded(() => {
      this.beginPicture()
      this.run('queue_computer_packets')
      this.playTurn()
      this.run('step_animations')
    })
  }

  /** Length of a tick in milliseconds. The rules make some ticks longer. */
  get tickLength(): number {
    const { frame_limiters: slow } = this.state
    const rate = SLOW.find(([bit]) => slow & bit)?.[1] ?? this.globals.frame_rate_limit
    return Math.floor(1000 / (rate || 40))
  }

  /**
   * Everything the original does for one of its pictures (004a4960), besides drawing. Trees,
   * water, effects, message tabs, the control panel and the camera move with every tick, people
   * only with a turn. clock.ts says when a tick is due. Faster screens blend between two ticks.
   *
   * Tell the rules with `point` where the pointer is, before the tick. `controls` runs where the
   * original reads its events: call `key` and `mouse` there, and `point` before a click that was
   * made somewhere else. `camera` moves the camera instead of the original's own code.
   */
  tick({ turn = false, controls = () => {}, camera = () => this.run(...CAMERA) } = {}): void {
    const { hasRead } = this
    this.hasRead = false
    this.lastScreen = this.globals.interface_state
    if (this.lastScreen !== PLAYING) return this.step(controls)
    this.rules.guarded(() => {
      if (!hasRead) this.beginTick(controls)
      if (this.left) return
      this.run('process_video_commands')
      this.shake = this.shakeCamera()
      this.run('set_player_transform_matrix', 'update_placement_preview', 'queue_computer_packets')
      if (turn) this.playTurn()
      this.run('clear_queued_flags')
      camera()
      this.run('step_info_panels')
      this.run('cheer_for_winner', 'announce_combat_marches', 'step_group_number_timers')
      this.stepPictures()
      this.run('step_animations')
      this.run('remove_camera_shake', 'step_animated_tiles')
    })
    this.events.tell('tick', Number(turn))
  }

  /**
   * The first part of the next tick of a mission, up to where the rules have read their input. `tick` then goes
   * on from there. So the rules do the same in the same order, and what the player does happens sooner.
   */
  readInput(controls = () => {}): void {
    this.rules.guarded(() => this.beginTick(controls))
    this.hasRead = true
  }
  /** `readInput` has begun the next tick. Without it that one begins anew. */
  hasRead = false

  private beginTick(controls: () => void): void {
    this.beginPicture()
    this.input.open()
    // The interface has shown the last tick by now
    this.write('tooltip_shown', 0)
    this.run('draw_message_tabs')
    this.stepMessageBox()
    this.write('frames_last_second', Math.round(1000 / this.tickLength))
    this.run('update_hud_width', 'step_tutorial', 'step_messages', 'step_flyby')
    this.run('step_message_box')
    this.run('step_pointer_mark')
    this.controls = controls
    if (this.globals.level_flags_1 & MENU_OPEN) this.run('handle_menu_input', 'step_pause_menu')
    else this.run('handle_input')
  }

  /** The same for the screens without a world. They set themselves up and end by themselves. */
  private step(controls: () => void): void {
    const { interface_state: screen, interface_state_3: phase } = this.globals
    this.rules.guarded(() => {
      this.milliseconds += this.tickLength
      this.beginPicture()
      this.input.open()
      if (phase === SET_UP) this.input.start()
      this.controls = controls
      this.run(SCREENS[screen]!)
    })
    this.events.tell('tick', 0)
  }

  /** The rules have asked for another screen, for example after a result. This mission is over. */
  get left(): boolean {
    return this.globals.interface_state_3 === LEFT
  }

  /** After `left`: the way out of the mission, to the screen that the rules have asked for. */
  leave(): void {
    this.rules.guarded(() => {
      this.rules.call('release_frame_limit', 0xff)
      this.run('set_interface_state_3_1')
      this.rules.call('stop_all_sounds', 1)
      this.run('stop_music')
    })
  }

  /** The screen `interface_state` has not begun yet: its files are needed now. */
  get begins(): boolean {
    return this.globals.interface_state_3 === SET_UP
  }

  /** What an earthquake has added to the camera in this tick, in units of the camera. */
  shake: { x: number; y: number; angle: number } | undefined

  private shakeCamera(): Game['shake'] {
    const { globals } = this
    const shakes = globals.load_level_flags & SHAKES && globals.camera_shake
    this.run('apply_camera_shake')
    if (!shakes || globals.draw_mode === GLOBE) return undefined
    const { camera_shake_x: x, camera_shake_y: y, camera_shake_heading: angle } = globals
    return { x, y, angle }
  }

  /** The picture of this tick was drawn without the control panel. */
  private withoutPanel = false

  /** A flight can bring the panel back, but only after the picture. So it shows one tick later. */
  get showsPanel(): boolean {
    return !this.withoutPanel && !(this.globals.session_flags & NO_PANEL)
  }

  /** Without what the drawing of the land changes, see `Recording.land`. The world view is drawn all the same. */
  landLeftOut = false

  /** Steps that the original takes while it draws. */
  private stepPictures(): void {
    // On the way out draw_globe already changes the mode, but still draws the globe
    const onGlobe = this.globals.draw_mode === GLOBE
    if (onGlobe) this.run('draw_globe')
    else {
      this.rules.call('set_land_view', this.rules.address('current_view'))
      // Splashes around boats, dust around what sinks, and the wobble after a blast
      this.run('draw_land')
    }
    if (!this.landLeftOut || onGlobe) stepVehiclePanels(this, onGlobe)
    // Flights that lie behind the panel, and those in front of it
    this.rules.call('step_reward_flights', 1)
    this.withoutPanel = (this.globals.session_flags & NO_PANEL) !== 0
    if (!this.withoutPanel) this.run('draw_hud')
    this.rules.call('step_reward_flights', 0)
    if (isBookOpen(this)) this.run('draw_encyclopaedia')
    this.run('draw_status_text')
  }

  /** The message box grows out of its tab and back. */
  private stepMessageBox(): void {
    const { message_box_state: state } = this.globals
    if (state === BOX_OPENS) this.globals.message_box_step++
    if (state === BOX_CLOSES) this.globals.message_box_step--
  }

  /** Tell the rules what is under the pointer. */
  point(pointed: Pointed): void {
    this.input.point(pointed)
  }

  /**
   * A key goes down or up, by its scan code. The rules decide what it means. `typed` is the letter
   * that it types, for names.
   */
  key(code: number, down: boolean, typed?: string): void {
    this.input.key(code, down, typed)
  }

  /** A mouse button goes down or up where the pointer is, see `MOUSE` in input.ts. */
  mouse(button: number, down: boolean): void {
    this.input.mouse(button, down)
  }

  /**
   * Press a button of the control panel by its id, for example 38, 39 and 40 for the tabs. It
   * happens in the next tick, and is lost while the input is locked, the menu is open or the panel
   * is hidden. A click that asks for help or closes the statistics needs `point` and `mouse`.
   */
  pressButton(id: number): void {
    this.input.pressButton(id)
  }

  /**
   * Press a button of the open message box in the next tick, 0 for the first. `message_box_buttons`
   * counts them.
   */
  pressBoxButton(place: number): void {
    this.input.pressBoxButton(place)
  }

  /**
   * Give an order for the player's tribe. The rules carry it out in the next turn. Like in
   * the original there is room for one order per turn, and the first one wins. See `hurryOrder`.
   */
  order(command: number, first = 0, second = 0): void {
    this.rules.call('set_tribe_command', this.read('player_tribe'), command, first, second)
  }

  /** The player's order that waits for the next turn. `command` 0: there is none. */
  get waitingOrder(): Records['order_packet'] {
    const orders = this.rules.address('temp_tribe_command_buffer')
    const size = this.sizeOf('order_packet')
    return this.view('order_packet', orders + this.globals.player_tribe * size)
  }

  /**
   * Carry out the order that waits, now and not with the turns. Only while the rules read their input, see
   * `tick`. For people, buildings and tribes it is an order at the start of the next turn.
   */
  hurryOrder(): void {
    const { player, waitingOrder } = this
    if (!player.active || !waitingOrder.command) return
    this.rules.call('process_tribe_cmd', player.address, waitingOrder.address)
    this.run('clear_staged_packets')
    // The rules count them in a turn, and until then they would let go of those who are selected now
    player.selected_count = this.rules.call('count_selected_people', player.address)
  }

  /**
   * One of the about 200 actions of the original's interface (004aab80), for example a key or
   * a click in the world. The rules decide what it means. original/docs/interface.md lists them.
   */
  action(number: number, first = 0, second = 0): void {
    this.rules.guarded(() => this.rules.call('process_cmd', number, first, second))
  }

  /**
   * A mod's own access: `remove` takes back everything it has added. `name` stands before its errors,
   * and `failed` hears of the last one when it had too many and is gone.
   */
  mod(name = '', failed = (_error: unknown) => {}): Mod {
    return new Mod(this, name, failed)
  }

  /** A record in memory as an object with named fields, such as `view('person', address).life`. */
  readonly view: Views

  /** A tribe by its number, 0 to 3. */
  tribe(number: number): Records['tribe'] {
    return this.view('tribe', this.state.tribes + number * this.sizeOf('tribe'))
  }

  /** The tribe of the player. */
  get player(): Records['tribe'] {
    return this.tribe(this.globals.player_tribe)
  }

  /** The object with this id, or nothing. */
  object<Name extends RecordName = 'object'>(
    id: number,
    record = 'object' as Name
  ): Records[Name] | undefined {
    const address = this.rules.data.getUint32(this.globals.object_by_id + 4 * id, true)
    return address ? this.view(record, address) : undefined
  }

  /** Visit all objects of a class, or all. */
  each(visit: (object: Records['object']) => void, kind?: number): void {
    for (let id = 1; id < OBJECTS; id++) {
      const object = this.object(id)
      if (object?.class && (!kind || object.class === kind)) visit(object)
    }
  }

  /** The entries of a table of records, such as `list('sound_cues', 'sound_cue')`. */
  list<Name extends RecordName>(global: GlobalName, record: Name, count?: number): Records[Name][] {
    const [address, type] = this.rules.description.globals[global]!
    const length = count ?? Number(type.match(/\[(\d+)\]$/)?.[1] ?? 0)
    const start = type.endsWith('*') ? this.rules.data.getUint32(address, true) : address
    return Array.from({ length }, (_, i) => this.view(record, start + i * this.sizeOf(record)))
  }

  /** A text of the language file by its number. */
  text(number: number): string {
    return this.words(this.rules.data.getUint32(this.rules.address('texts') + 4 * number, true))
  }

  /** The text at an address, 16 bits for each letter. The same string again while it stays the same. */
  words(address: number): string {
    if (!address) return ''
    const { data } = this.rules
    const before = this.known.get(address) ?? ''
    let length = 0
    let same = true
    for (let code; (code = data.getUint16(address + 2 * length, true)); length++)
      same &&= code === before.charCodeAt(length)
    if (same && length === before.length) return before
    let words = ''
    for (let i = 0; i < length; i++)
      words += String.fromCharCode(data.getUint16(address + 2 * i, true))
    this.known.set(address, words)
    return words
  }
  /** What `words` has read last, by address. */
  private readonly known = new Map<number, string>()

  sizeOf(record: RecordName): number {
    return this.rules.description.records[record]!.size
  }

  /** Read or write a global of the original by its name in names.json. */
  read(name: GlobalName): number {
    return this.globals[name]
  }
  write(name: GlobalName, value: number): void {
    this.globals[name] = value
  }

  private beginPicture(): void {
    const { globals, rules, state } = this
    globals.frame_counter++
    globals.turn_played = 0
    // They turn on and off, each after another number of turns. The second is `hover_blink`
    const blinks = rules.address('hover_blink') - 1
    for (let i = 0; i < 7; i++) rules.bytes[blinks + i] = (state.order_turn / (i + 1)) & 1
  }

  /** The original's main loop (004a5590) for a game on one computer. */
  private playTurn(): void {
    this.milliseconds += Math.floor(1000 / this.read('turns_per_second')) + 1
    this.write('turn_played', 1)
    if (!this.rules.call('collect_orders')) return
    this.run('process_tribes_cmd', 'take_interface_order')
    this.run('queue_order_packet', 'clear_staged_packets')
    for (let steps = this.read('extra_turns') + 1; steps > 0; steps--) {
      if (showsBox(this)) {
        this.run('pause_for_message_box')
        continue
      }
      this.run('step_demo_playback')
      if (!(this.read('session_flags') & NO_SCRIPTS)) this.run('process_tribes')
      this.run('step_countdown', 'main_loop_inner')
    }
  }

  private run(...names: string[]): void {
    for (const name of names) this.rules.call(name)
  }
}

export class Mod {
  private readonly game: Game
  private readonly name: string
  private readonly failed: (error: unknown) => void
  private readonly undo: (() => void)[] = []
  private errors = 0
  private gone = false

  constructor(game: Game, name: string, failed: (error: unknown) => void) {
    this.game = game
    this.name = name
    this.failed = failed
  }

  /** Reports an error of this mod. After a few of them the mod goes. */
  readonly complain = (error: unknown, name: string): void => {
    this.game.complain(error, this.name ? `${this.name}: ${name}` : name)
    // Not now: the function that has failed may still run
    if (++this.errors === TOO_MANY_ERRORS && !this.gone)
      queueMicrotask(() => {
        this.remove()
        this.failed(error)
      })
  }

  /** Run something before, after or instead of a function of the game. See hooks.ts. */
  hook<Name extends FunctionName>(name: Name, hook: RuleHook<Name>): () => void {
    return this.keep(this.game.hooks.add(name, hook, this.complain))
  }

  /** Listen to what the rules show. See events.ts. */
  on<Name extends EventName>(name: Name, listener: Listener<Name>): () => void {
    return this.keep(this.game.events.on(name, listener, this.complain))
  }

  /** Take back everything this mod has added, the last thing first. */
  remove(): void {
    this.gone = true
    for (const undo of this.undo.splice(0).toReversed()) undo()
  }

  /** Takes this back with the mod. At once if the mod is gone already, but still at work. */
  keep(undo: () => void): () => void {
    if (this.gone) undo()
    else this.undo.push(undo)
    return undo
  }
}
