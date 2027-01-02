/**
 * The connection between the engine of the game and everything else: interface, picture,
 * sound, controls and mods. All of them use this class.
 */
import { stepVehiclePanels } from './drawn-land.ts'
import { boot } from './boot.ts'
import { showsDemo } from './demo.ts'
import { type EventName, Events, ignored, type Listener, shown } from './events.ts'
import { Hooks, type EngineHook } from './hooks.ts'
import { Input, type Pointed } from './input.ts'
import { library, type ReadFile, type WriteFile } from './library.ts'
import type { FunctionName, GlobalName, Globals, RecordName, Records } from './names.ts'
import { type Answer, type Description, Engine } from './engine.ts'
import { type Views, views } from './views.ts'
import {
  BOX_CLOSES,
  BOX_OPENS,
  CREDITS,
  CROWD,
  CHEATS_ON,
  GLOBE,
  isBookOpen,
  LEFT,
  MENU_OPEN,
  MENUS,
  NETWORK,
  NO_CAMPAIGN,
  NO_PANEL,
  PLAYING,
  RUNS,
  SET_UP,
  showsBox,
  STAR_MAP,
} from './situation.ts'

export interface Program {
  /** engine.wasm */
  module: WebAssembly.Module
  /** engine.json */
  description: Description
}

export interface Options {
  /** Where the engine reads the files of the game. They have to be in memory already. */
  readFile?: ReadFile
  /** Told of every file that the engine writes: saved games. */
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
/** First byte of `camera_command`: a selection box begins, goes on or ends. */
const [BOX_BEGINS, BOX_ENDS] = [0x6a, 0x6c]
/** Bit of `load_level_flags`: the ground shakes in this tick. */
const SHAKES = 0x20
/** Bit of `level_flags_1`: the objects take their step now, `early_visit`. */
const STEPS = 0x40
/** Bytes of `ghost0_mem`. */
const TABLE = 0x10000
/** Bytes of the table of moving tiles, `tile_animations`. */
const TILES_SIZE = 500
/** Cells from the middle of the map to its edge. */
const WHOLE_MAP = 64
/** Numbers of objects lie below this, in the original and with a crowd: `most_objects`, `most_in_crowd`. */
const [OBJECTS, IN_CROWD] = [2000, 24_576]
/** For tables with a place for each object. */
export const MOST_OBJECTS = IN_CROWD
/** No `landscape_bank` has this number. */
const NO_LAND = 0xff
/** `change_display_setting`: one of the five views of the land. */
const NEW_VIEW = 12
/** What the line to type into is for: the word that switches the cheats on. */
const CHEAT_WORD = 5
const CHEATS_TEXT = 'Cheats on'
/** Bytes for the title of a level. */
const TITLE_SIZE = 512
/**
 * Titles that the program does not know: the maps of the expansion, as its own program `d3dpoptbuw.exe` gives them
 * (004fe7e0), without the `*` before each. Both programs call the map of the demo "Multiple Choice" too.
 */
const TITLES: Record<number, string> = {
  85: 'Barricade',
  86: 'Battlements',
  95: 'Cog',
  96: 'Sliced Beetle',
  97: 'Two-way',
  99: 'Multiple Choice',
  101: 'Angels',
  102: 'Canyon',
  119: 'Three Crabs',
  124: 'Cog',
  134: 'Demo',
  138: 'Clockwise',
  139: 'Walls',
}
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

/** How far from the place in the game somebody is drawn, and how that has changed in the last turn. */
export interface Aside {
  x: number
  y: number
  height: number
  way: { x: number; y: number; height: number }
}

export class Game {
  readonly engine: Engine
  /** The old name of `engine`. Mods that exist use it. */
  get rules(): Engine {
    return this.engine
  }
  readonly hooks: Hooks
  readonly events: Events
  /** The clock of the engine in milliseconds. It only moves with the turns, so games repeat. */
  milliseconds = 0
  /** The screen of the last tick, by `interface_state`. */
  lastScreen = 0
  /**
   * Functions outside the engine that must give an answer. The interface can put its own here,
   * for example `lay_out_message_box`.
   */
  readonly answers: Record<string, Answer>
  /** Every global of the original by its name in names.json. */
  readonly globals: Globals
  /** The state of the mission, a part of the memory. */
  readonly state: Records['game_state']
  readonly complain: (error: unknown, name: string) => void
  private readonly readFile: ReadFile
  /** The records of the tribes before the first level. Each level leaves something in them. */
  unusedTribes = new Uint8Array()
  /**
   * Missions that `start` begins from now on have room for thousands of people. The original has room for 1,999
   * objects, trees and houses too. Such a mission cannot be saved. Matches, demos and loaded games never have it.
   */
  crowd = false
  /** With a crowd: into so many parts a turn is divided, see `goOn`. */
  turnParts = 1
  /** Address of the object that takes the next step in the turn, while only a part of it is played. */
  private next = 0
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
      ...library(() => this.engine, this.readFile, writeFile),
      timeGetTime: () => this.milliseconds,
      deliver_input_events: handlers => {
        this.input.deliver(handlers!)
        this.controls()
      },
      // Between two demos the land changes while the game runs. A mission is set up later
      load_tiled_landscape: () => {
        if (showsDemo(this)) this.openTiles()
      },
      operator_new: size => this.engine.allocate(size!),
      // No texts here: button n is at (n, 0). The interface lays out the real box
      lay_out_message_box: () => {
        const places = this.engine.address('message_box_places')
        for (let i = 0; i < 12; i++)
          this.engine.data.setInt32(places + 4 * i, i % 2 ? 0 : i >> 2, true)
      },
      // The original waits for the word `swirl` here. The other lines are for chat in a match, which has no cheats
      open_text_prompt: (_kind, purpose) => {
        if (purpose !== CHEAT_WORD || this.globals.session_flags & NETWORK) return
        this.globals.session_flags |= CHEATS_ON
        this.cheats ??= this.engine.allocate(2 * CHEATS_TEXT.length + 2)
        this.engine.writeText(this.cheats, CHEATS_TEXT)
        this.engine.call('show_status_text', this.cheats, 16, -1, 0)
      },
      is_resolution_640_480: () => 1,
      change_screen_mode: () => 1,
      // Tables name functions that are not part of the engine, such as what a row of a menu does
      unknown_function: (address, first) => {
        const { others } = program.description
        const name = Object.keys(others).find(one => others[one] === address)
        if (name && name in shown) this.events.tell(name, first!)
        else if (!name || !ignored.has(name))
          complain(new Error(`No function at ${address!.toString(16)}`), 'call_address')
      },
    }
    this.engine = new Engine(program.module, program.description, name => {
      const show = this.events.source(name)
      return (...given) => {
        const answer = this.answers[name]?.(...given)
        show(...given)
        return answer ?? 0
      }
    })
    this.view = views(this.engine)
    this.state = this.view('game_state', this.engine.address('game_state'))
    this.hooks = new Hooks(this.engine, this.view, complain)
    this.globals = this.view('globals', 0)
    this.input = new Input(this.engine, this.view, this.list.bind(this))
    Object.assign(this.answers, this.input.answers)
    this.complain = complain
  }

  /** Start from a copy of the memory: a loaded mission or a saved game. */
  restore(image: Image): void {
    this.engine.reserve(Math.max(...image.map(part => part.address + part.content.length)))
    for (const { address, content } of image) this.engine.bytes.set(content, address)
    // A memory of the original has this table in another place, see MOVED in engine/wasm.py. It never changes
    if (!this.object(1)) this.engine.call('init_object_table')
  }

  /** Set the memory up as the original does when it starts, from its files. */
  boot(): void {
    boot(this, this.readFile)
    const { address } = this.tribe(0)
    this.unusedTribes = this.engine.bytes.slice(address, address + 4 * this.sizeOf('tribe'))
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
      this.setRoom(this.crowd)
      if (how === 'single') {
        this.write('level_number', mission)
        this.run('start_single_level')
      } else if (how === 'tutorial') {
        this.run('start_tutorial_from_menu')
      } else {
        this.engine.call('start_campaign_level', mission)
        this.engine.call('set_interface_state_2_3', PLAYING)
      }
      this.beginCrowd()
      // The menu may still be open, over a mission that ends here
      this.run('leave_pause_menu')
      this.engine.call('release_frame_limit', 0xff)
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
      this.setRoom(false)
      this.engine.call('start_demo', 0)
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
    this.engine.call('release_frame_limit', DEMO_LIMIT)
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
    this.loadColours()
    this.openTiles()
    this.write('landscape_mode', TILED_LAND)
    this.engine.call('update_cell_shading', 0, WHOLE_MAP)
    this.run('apply_view_preset')
    this.engine.call('set_interface_state_3', RUNS)
    this.engine.call('set_draw_mode', this.read('draw_mode'), 0)
    this.run('queue_order_packet', 'clear_staged_packets')
    if (this.read('sound_on')) this.run('turn_sound_on')
  }

  /** One of the tables lies where a crowd has its orders. Nobody needs that one, and the mission may go on already. */
  private loadColours(): void {
    const { engine, isCrowd } = this
    const table = engine.address('ghost0_mem')
    const orders = isCrowd && engine.bytes.slice(table, table + TABLE)
    this.run('load_landscape_colors')
    if (orders) engine.bytes.set(orders, table)
  }

  /**
   * A level has just begun, and its land may have put the table there. Whoever starts a level in another way than `start`
   * and `restart` has to do this too.
   */
  private beginCrowd(): void {
    if (this.isCrowd) this.run('begin_crowd')
  }

  /** The mission that runs has room for a crowd. */
  get isCrowd(): boolean {
    return this.objects === MOST_OBJECTS
  }

  /**
   * From the textures of the land (004bd230, 0042af10) the engine needs only how long tiles and
   * flames move, and the light on all cells.
   */
  private openTiles(): void {
    const address = (name: string) => this.engine.address(name)
    const [file, tiles] = [address('anibl0_filename_template'), address('tile_animations')]
    this.engine.call('read_file_to_mem', file, tiles, TILES_SIZE, 0)
    this.run('reset_animated_tiles')
  }

  /**
   * Restart Level of the menu over the game (004583e0), for the mission that runs. It closes the
   * menu, and there is no opening flight.
   */
  restart(): void {
    const { globals, engine } = this
    this.load(`Mission ${globals.level_number}`, () => {
      const place = engine.call('level_number_to_index', globals.level_number)
      engine.call('init_level_from_campaign', place)
      engine.call('change_display_setting', NEW_VIEW, 0, 1)
      this.run('stop_sounds_at_once')
      const { flags } = this.view('level_header', globals.level_header)
      engine.call('start_level', globals.landscape_bank, globals.current_obj_num, flags)
      this.beginCrowd()
      this.run('clear_pause_text')
      const text = engine.data.getUint32(globals.texts + 4 * GENERATING, true)
      engine.call('show_status_text', text, 16, -1, 0)
      this.run('leave_pause_menu', 'start_level_music')
    })
  }

  /** The engine sets up a mission or a demo. */
  private load(what: string, setUp: () => void): void {
    this.starting = what
    this.next = 0
    // An error in the step of an object has left it
    this.globals.level_flags_1 &= ~STEPS
    this.shake = undefined
    this.withoutPanel = false
    try {
      this.engine.guarded(setUp)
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
    this.engine.guarded(() => {
      this.beginPicture()
      this.run('queue_computer_packets')
      this.playTurn()
      this.run('step_animations')
    })
  }

  /** Length of a tick in milliseconds. The engine makes some ticks longer. */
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
   * Tell the engine with `point` where the pointer is, before the tick. `controls` runs where the
   * original reads its events: call `key` and `mouse` there, and `aim` before a click that was
   * made somewhere else. `camera` moves the camera instead of the original's own code.
   */
  tick({ turn = false, controls = () => {}, camera = () => this.run(...CAMERA) } = {}): void {
    this.lastScreen = this.globals.interface_state
    if (this.lastScreen !== PLAYING) return this.step(controls)
    this.finishTurn()
    this.engine.guarded(() => {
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
   * What the player does between two ticks, in a mission: `controls` as in `tick`, with `aim` before each
   * click. Only while the game `hears`. No time passes, and nothing is counted.
   */
  hear(controls: () => void): void {
    this.engine.guarded(controls)
  }
  get hears(): boolean {
    return this.input.hears
  }

  /**
   * One more click, where the engine hears of clicks: what a tick does for the one that it begins with. The
   * engine finds out what an order means there, and whether the building in hand has room.
   */
  aim(pointed: Pointed): void {
    this.point(pointed)
    this.run('step_click_context', 'update_placement_preview')
  }

  /** The same for the screens without a world. They set themselves up and end by themselves. */
  private step(controls: () => void): void {
    const { interface_state: screen, interface_state_3: phase } = this.globals
    this.engine.guarded(() => {
      this.milliseconds += this.tickLength
      this.beginPicture()
      this.input.open()
      if (phase === SET_UP) this.input.start()
      this.controls = controls
      this.run(SCREENS[screen]!)
    })
    this.events.tell('tick', 0)
  }

  /** The engine has asked for another screen, for example after a result. This mission is over. */
  get left(): boolean {
    return this.globals.interface_state_3 === LEFT
  }

  /** After `left`: the way out of the mission, to the screen that the engine has asked for. */
  leave(): void {
    this.engine.guarded(() => {
      this.engine.call('release_frame_limit', 0xff)
      this.run('set_interface_state_3_1')
      this.engine.call('stop_all_sounds', 1)
      this.run('stop_music')
    })
  }

  /** The screen `interface_state` has not begun yet: its files are needed now. */
  get begins(): boolean {
    return this.globals.interface_state_3 === SET_UP
  }

  /** The spell of a cast that waits for its turn, or 0. Its button shows a shot less. */
  waitingCast = 0
  /** A cast is going to wait. A match shows it at once. In a mission it shows with its turn, as in the original. */
  announceCast(_spell: number): void {}

  /** By their number the people and vehicles that a match draws beside their place, see match-glide.ts. */
  asides: ReadonlyMap<number, Aside> | undefined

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
      this.engine.call('set_land_view', this.engine.address('current_view'))
      // Splashes around boats, dust around what sinks, and the wobble after a blast
      this.run('draw_land')
    }
    if (!this.landLeftOut || onGlobe) stepVehiclePanels(this, onGlobe)
    // Flights that lie behind the panel, and those in front of it
    this.engine.call('step_reward_flights', 1)
    this.withoutPanel = (this.globals.session_flags & NO_PANEL) !== 0
    if (!this.withoutPanel) this.run('draw_hud')
    this.engine.call('step_reward_flights', 0)
    if (isBookOpen(this)) this.run('draw_encyclopaedia')
    this.run('draw_status_text')
  }

  /** The message box grows out of its tab and back. */
  private stepMessageBox(): void {
    const { message_box_state: state } = this.globals
    if (state === BOX_OPENS) this.globals.message_box_step++
    if (state === BOX_CLOSES) this.globals.message_box_step--
  }

  /** Tell the engine what is under the pointer. */
  point(pointed: Pointed): void {
    this.input.point(pointed)
  }

  /**
   * A key goes down or up, by its scan code. The engine decides what it means. `typed` is the letter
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
   * Give an order for the player's tribe. The engine carries it out in the next turn. Like in
   * the original there is room for one order per turn, and the first one wins. See `hurryOrder`.
   */
  order(command: number, first = 0, second = 0): void {
    this.engine.call('set_tribe_command', this.read('player_tribe'), command, first, second)
  }

  /** The player's order that waits for the next turn. `command` 0: there is none. */
  get waitingOrder(): Records['order_packet'] {
    const orders = this.engine.address('temp_tribe_command_buffer')
    const size = this.sizeOf('order_packet')
    return this.view('order_packet', orders + this.globals.player_tribe * size)
  }

  /**
   * Carry out the order that waits, now and not with the turns. Only while the engine reads its input, see
   * `tick`. For people, buildings and tribes it is an order at the start of the next turn.
   */
  hurryOrder(): void {
    const { player, waitingOrder } = this
    if (!player.active || !waitingOrder.command) return
    this.engine.call('process_tribe_cmd', player.address, waitingOrder.address)
    this.run('clear_staged_packets')
    // The engine counts them in a turn, and until then it would let go of those who are selected now
    player.selected_count = this.engine.call('count_selected_people', player.address)
  }

  /**
   * When its button comes up, a selection box only notes a command for the camera, and the order comes from
   * that after the input was read. This makes it now, for who takes the orders there. When the button goes
   * down, the place of the box is only noted there too, and a release in the same tick would overwrite it.
   */
  stepBox(): void {
    const { engine, player } = this
    const command = engine.address('camera_command')
    const kind = engine.bytes[command]!
    if (kind < BOX_BEGINS || kind > BOX_ENDS) return
    engine.call('step_box_drag', player.address, command)
    this.run('clear_rddata_chunk')
  }

  /**
   * One of the about 200 actions of the original's interface (004aab80), for example a key or
   * a click in the world. The engine decides what it means. docs/original/interface.md lists them.
   */
  action(number: number, first = 0, second = 0): void {
    this.engine.guarded(() => this.engine.call('process_cmd', number, first, second))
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
    const address = this.engine.data.getUint32(this.globals.object_by_id + 4 * id, true)
    return address ? this.view(record, address) : undefined
  }

  /** All numbers of objects are smaller. */
  get objects(): number {
    return this.globals.session_flags_2 & CROWD ? IN_CROWD : OBJECTS
  }

  /** Before the engine makes the lists of its objects: whether what comes now has room for a crowd. */
  setRoom(crowd: boolean): void {
    const { globals } = this
    globals.session_flags_2 = (globals.session_flags_2 & ~CROWD) | (crowd ? CROWD : 0)
  }

  /** Visit all objects of a class, or all. */
  each(visit: (object: Records['object']) => void, kind?: number): void {
    const [at] = this.engine.description.records.object!.fields.find(
      ([, , name]) => name === 'class'
    )!
    for (let id = 1, end = this.objects; id < end; id++) {
      // First its class: to make the record of each of thousands takes long
      // And each time anew where the memory is: `visit` may ask for more of it
      const { bytes, data } = this.engine
      const address = data.getUint32(this.globals.object_by_id + 4 * id, true)
      const own = address && bytes[address + at]!
      if (own && (!kind || own === kind)) visit(this.view('object', address))
    }
  }

  /** The entries of a table of records, such as `list('sound_cues', 'sound_cue')`. */
  list<Name extends RecordName>(global: GlobalName, record: Name, count?: number): Records[Name][] {
    const [address, type] = this.engine.description.globals[global]!
    const length = count ?? Number(type.match(/\[(\d+)\]$/)?.[1] ?? 0)
    const start = type.endsWith('*') ? this.engine.data.getUint32(address, true) : address
    return Array.from({ length }, (_, i) => this.view(record, start + i * this.sizeOf(record)))
  }

  /** A text of the language file by its number. */
  text(number: number): string {
    return this.words(this.engine.data.getUint32(this.engine.address('texts') + 4 * number, true))
  }

  /** The title of a level, or nothing. `isMap`: of a map for matches. A mission of a mod can have the same number. */
  levelTitle(level: number, isMap = (this.globals.session_flags & NETWORK) !== 0): string {
    return (
      (isMap ? TITLES[level] : undefined) ??
      this.engine.borrow(TITLE_SIZE, at => {
        this.engine.call('level_title', at, level, 1)
        return this.words(at)
      })
    )
  }

  /** The text at an address, 16 bits for each letter. The same string again while it stays the same. */
  words(address: number): string {
    if (!address) return ''
    const { data } = this.engine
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
    return this.engine.description.records[record]!.size
  }

  /** Read or write a global of the original by its name in names.json. */
  read(name: GlobalName): number {
    return this.globals[name]
  }
  write(name: GlobalName, value: number): void {
    this.globals[name] = value
  }

  private beginPicture(): void {
    const { globals, engine, state } = this
    globals.frame_counter++
    globals.turn_played = 0
    // They turn on and off, each after another number of turns. The second is `hover_blink`
    const blinks = engine.address('hover_blink') - 1
    for (let i = 0; i < 7; i++) engine.bytes[blinks + i] = (state.order_turn / (i + 1)) & 1
  }

  /** The original's main loop (004a5590) for a game on one computer. */
  private playTurn(): void {
    this.milliseconds += Math.floor(1000 / this.read('turns_per_second')) + 1
    this.write('turn_played', 1)
    if (!this.engine.call('collect_orders')) return
    this.run('process_tribes_cmd', 'take_interface_order')
    this.run('queue_order_packet', 'clear_staged_packets')
    for (let steps = this.read('extra_turns') + 1; steps > 0; steps--) {
      if (showsBox(this)) {
        this.run('pause_for_message_box')
        continue
      }
      this.run('step_demo_playback')
      if (!(this.read('session_flags') & NO_SCRIPTS)) this.run('process_tribes')
      this.run('step_countdown')
      this.finishTurn()
      if (this.inParts) this.next = this.engine.call('begin_turn', this.partOfTurn)
      else this.run('main_loop_inner')
    }
  }

  /** Not if a mod has taken over the turn. */
  private get inParts(): boolean {
    const { engine, turnParts } = this
    if (turnParts < 2 || !this.isCrowd) return false
    return engine.occupant('main_loop_inner') === engine.original('main_loop_inner')
  }
  private get partOfTurn(): number {
    return Math.ceil(this.globals.object_count / this.turnParts)
  }

  /**
   * A turn of thousands takes longer than one picture should. So with a crowd a tick plays only the first part of it,
   * and each picture until the next one another part. See `turnParts`.
   */
  goOn(): void {
    if (this.next) this.playPart(this.partOfTurn)
  }

  /** The rest of it, before anything needs the whole turn. */
  finishTurn(): void {
    if (this.next) this.playPart(MOST_OBJECTS)
  }

  private playPart(many: number): void {
    const { engine, next } = this
    // If it fails, it is over, and so it is when the mission has gone
    this.next = 0
    if (this.globals.interface_state !== PLAYING) return
    engine.guarded(() => (this.next = engine.call('go_on_with_turn', next, many)))
  }

  private run(...names: string[]): void {
    for (const name of names) this.engine.call(name)
  }
}

/** Addresses of the fields of a record. For loops that read many of them. */
export function offsets<Name extends RecordName>(game: Game, record: Name) {
  const { fields } = game.engine.description.records[record]!
  return Object.fromEntries(fields.map(([at, , name]) => [name, at])) as Record<
    Exclude<keyof Records[Name], 'address'>,
    number
  >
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
  hook<Name extends FunctionName>(name: Name, hook: EngineHook<Name>): () => void {
    return this.keep(this.game.hooks.add(name, hook, this.complain))
  }

  /** Listen to what the engine shows. See events.ts. */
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
