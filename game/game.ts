/**
 * The connection between the rules of the game and everything else: interface, picture,
 * sound, controls and mods. All of them use this class.
 */
import { type EventName, Events, type Listener } from './events.ts'
import { type Hook, Hooks } from './hooks.ts'
import { library, type ReadFile } from './library.ts'
import { type Answer, type Description, Rules } from './rules.ts'
import { type View, views } from './views.ts'

export interface Program {
  /** rules.wasm */
  module: WebAssembly.Module
  /** rules.json */
  description: Description
}

export interface Options {
  /** Where the rules read the files of the game. They have to be in memory already. */
  readFile?: ReadFile
  /** Told about an error in a mod or listener. The game goes on. */
  complain?: (error: unknown, name: string) => void
}

/** Copies of parts of the memory, with their addresses. */
export type Image = { address: number; content: Uint8Array }[]

/** What the pointer is on, as the picture sees it. */
export interface Pointed {
  /** Ground point under the pointer, in units of the map (0x10000 around the world). */
  ground?: { x: number; y: number }
  /** Id of the person under the pointer. */
  person?: number
  /** Id of the building, tree, vehicle or other thing under the pointer. */
  thing?: number
  /** Pointer in pixels of a screen of `screen_width` by `screen_height`. */
  screen: { x: number; y: number }
  /** The pointer is on the control panel, so a click does not go to the world. */
  onPanel: boolean
}

/** The original's own limit. Its interface and camera count in pictures. */
export const PICTURES_PER_SECOND = 40
export const TURNS_PER_SECOND = 12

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
/** Bit of `render_state_flags`: there is ground under the pointer. */
const GROUND = 4
/** Bit of `level_flags_1`: a script, the camera or a message box holds the input. */
const INPUT_LOCKED = 0x10000000
/** `message_box_state`. No turn runs while a box opens or is open. */
const [BOX_OPEN, BOX_OPENS, BOX_CLOSES] = [2, 3, 4]
/** `landscape_mode` with its own texture for each cell, the normal one. */
const TILED_LAND = 3
/** Bytes of the table of moving tiles, `anibl0_mem`. */
const TILES_SIZE = 500
/** Cells from the middle of the map to its edge. */
const WHOLE_MAP = 64
/** The original keeps the pointer here, x and y as i32. */
const POINTER = 0xd0597c

export class Game {
  readonly rules: Rules
  readonly hooks: Hooks
  readonly events: Events
  /** The clock of the rules in milliseconds. It only moves with the turns, so games repeat. */
  milliseconds = 0
  /**
   * Functions outside the rules that must give an answer. The interface can put its own here,
   * for example `spell_button`.
   */
  readonly answers: Record<string, Answer>
  private pointed: Pointed = { screen: { x: 0, y: 0 }, onPanel: false }

  constructor(program: Program, { readFile, complain = console.error }: Options = {}) {
    this.events = new Events(complain)
    this.answers = {
      ...library(() => this.rules, readFile ?? (() => undefined)),
      timeGetTime: () => this.milliseconds,
      pointer_position: () => POINTER,
      pointer_on_hud: () => Number(this.pointed.onPanel),
      locate_pointer_in_cell: point => {
        const { x, y } = this.pointed.ground ?? { x: 0, y: 0 }
        this.rules.data.setUint16(point!, x, true)
        this.rules.data.setUint16(point! + 2, y, true)
      },
      // No pixels here: button n is at (n, 0), see pressBoxButton
      lay_out_message_box: () => {
        const places = this.rules.address('message_box_places')
        for (let i = 0; i < 12; i++)
          this.rules.data.setInt32(places + 4 * i, i % 2 ? 0 : i >> 2, true)
      },
      window_in_front: () => 1,
      next_input_event: () => 0,
      is_resolution_640_480: () => 1,
      change_screen_mode: () => 1,
      spell_button: () => 0,
      unknown_function: address =>
        complain(new Error(`No function at ${address!.toString(16)}`), 'call_address'),
    }
    this.rules = new Rules(program.module, program.description, name => {
      const show = this.events.source(name)
      return (...given) => {
        const answer = this.answers[name]?.(...given)
        show(...given)
        return answer ?? 0
      }
    })
    this.hooks = new Hooks(this.rules, complain)
    this.view = views(this.rules)
  }

  /** Start from a copy of the memory: a loaded mission or a saved game. */
  restore(image: Image): void {
    this.rules.reserve(Math.max(...image.map(part => part.address + part.content.length)))
    for (const { address, content } of image) this.rules.bytes.set(content, address)
  }

  /**
   * Load a mission from the game's files, like the original's menu for single levels. The
   * memory must hold what the program sets up when it starts, see README.md.
   */
  load(mission: number): void {
    const address = (name: string) => this.rules.address(name)
    this.rules.guarded(() => {
      this.write('level_number', mission)
      this.run('start_single_level')
      this.run('load_landscape_colors')
      // The rest happens in the original while it loads the textures of the land
      // (004bd230, 0042af10): how long tiles and flames move, and the light on all cells
      const [file, tiles] = [address('anibl0_filename_template'), address('anibl0_mem')]
      this.rules.call('read_file_to_mem', file, tiles, TILES_SIZE, 0)
      this.run('reset_animated_tiles')
      this.write('landscape_mode', TILED_LAND)
      this.rules.call('update_cell_shading', 0, WHOLE_MAP)
    })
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

  /**
   * Everything the original does for one picture (004a4960), besides drawing. Trees, water,
   * effects, message tabs, info panels and the camera move once per picture, people only with
   * a turn. So call this PICTURES_PER_SECOND times per second, and blend for faster screens.
   *
   * `controls` runs where the original reads its input. `camera` moves the camera instead of
   * the original's own code.
   */
  picture({ turn = false, controls = () => {}, camera = () => this.run(...CAMERA) } = {}): void {
    this.rules.guarded(() => {
      this.beginPicture()
      this.write('frames_last_second', PICTURES_PER_SECOND)
      this.run('update_hud_width', 'step_messages', 'step_flyby', 'step_message_box')
      this.run('step_pointer_mark', 'step_click_context')
      controls()
      if (!(this.read('level_flags_1') & INPUT_LOCKED)) this.run('step_pointer_input')
      this.run('process_video_commands', 'set_player_transform_matrix')
      this.run('update_placement_preview', 'queue_computer_packets')
      if (turn) this.playTurn()
      this.run('clear_queued_flags')
      camera()
      this.run('step_info_panels', 'announce_combat_marches', 'step_group_number_timers')
      this.run('step_animations')
      // The message box grows out of its tab and back, a step per picture
      const box = this.read('message_box_state')
      if (box === BOX_OPENS) this.write('message_box_step', this.read('message_box_step') + 1)
      if (box === BOX_CLOSES) this.write('message_box_step', this.read('message_box_step') - 1)
    })
  }

  /** Press a button of the open message box, 0 for the first. `message_box_buttons` counts them. */
  pressBoxButton(place: number): void {
    this.rules.guarded(() => this.rules.call('click_message_box', place, 0))
  }

  /**
   * Give an order for the player's tribe. The rules carry it out in the next turn. Like in
   * the original there is room for one order per turn, and the first one wins.
   */
  order(command: number, first = 0, second = 0): void {
    this.rules.call('set_tribe_command', this.read('player_tribe'), command, first, second)
  }

  /**
   * One of the about 200 actions of the original's interface (004aab80), for example a key or
   * a click in the world. The rules decide what it means. original/docs/interface.md lists them.
   */
  action(number: number, first = 0, second = 0): void {
    this.rules.guarded(() => this.rules.call('process_cmd', number, first, second))
  }

  /** Tell the rules what is under the pointer. They find the target of a click. */
  point(pointed: Pointed): void {
    this.pointed = pointed
    const { ground, person = 0, thing = 0, screen } = pointed
    const flags = this.read('render_state_flags')
    this.write('render_state_flags', ground ? flags | GROUND : flags & ~GROUND)
    if (ground) {
      this.write('pointer_cell_x', ground.x >> 8)
      this.write('pointer_cell_y', ground.y >> 8)
    }
    this.write('hovered_person', person)
    this.write('hovered_model', thing)
    this.rules.data.setInt32(POINTER, screen.x, true)
    this.rules.data.setInt32(POINTER + 4, screen.y, true)
    this.rules.call('resolve_pointer_target')
  }

  /** A mod's own access: `remove` takes back everything it has added. */
  mod(): Mod {
    return new Mod(this)
  }

  /** A record in memory as an object with named fields, such as `view('person', address).life`. */
  readonly view: (record: string, address: number) => View

  /** The object with this id, or nothing. */
  object(id: number, record = 'object'): View | undefined {
    const address = this.rules.data.getUint32(this.rules.address('object_by_id') + 4 * id, true)
    return address ? this.view(record, address) : undefined
  }

  /** Read or write a global of the original by its name in names.json. */
  read(name: string): number {
    return this.globals[name] as number
  }
  write(name: string, value: number): void {
    this.globals[name] = value
  }

  private get globals(): View {
    return this.view('globals', 0)
  }

  private beginPicture(): void {
    this.write('frame_counter', this.read('frame_counter') + 1)
    this.write('turn_played', 0)
  }

  /** The original's main loop (004a5590) for a game on one computer. */
  private playTurn(): void {
    this.milliseconds += Math.floor(1000 / this.read('turns_per_second')) + 1
    this.write('turn_played', 1)
    if (!this.rules.call('collect_orders')) return
    this.run('process_tribes_cmd', 'take_interface_order')
    this.run('queue_order_packet', 'clear_staged_packets')
    for (let steps = this.read('extra_turns') + 1; steps > 0; steps--) {
      if ([BOX_OPEN, BOX_OPENS].includes(this.read('message_box_state'))) {
        this.run('pause_for_message_box')
        continue
      }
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
  private readonly undo: (() => void)[] = []

  constructor(game: Game) {
    this.game = game
  }

  /** Run something before, after or instead of a function of the game. See hooks.ts. */
  hook(name: string, hook: Hook): () => void {
    return this.keep(this.game.hooks.add(name, hook))
  }

  /** Listen to what the rules show. See events.ts. */
  on<Name extends EventName>(name: Name, listener: Listener<Name>): () => void {
    return this.keep(this.game.events.on(name, listener))
  }

  /** Take back everything this mod has added. */
  remove(): void {
    for (const undo of this.undo.splice(0)) undo()
  }

  private keep(undo: () => void): () => void {
    this.undo.push(undo)
    return undo
  }
}
