/**
 * The connection between the rules of the game and everything else: interface, picture,
 * sound, controls and mods. All of them use this class.
 */
import { boot } from './boot.ts'
import { type EventName, Events, type Listener } from './events.ts'
import { Hooks, type RuleHook } from './hooks.ts'
import { library, type ReadFile } from './library.ts'
import type { FunctionName, GlobalName, Globals, RecordName, Records } from './names.ts'
import { type Answer, type Description, Rules } from './rules.ts'
import { type Views, views } from './views.ts'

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

/** Ticks per second by the bits of `frame_limiters`: script flights, flying rewards, the demo. */
const SLOW = [
  [1, 24],
  [4, 20],
  [2, 14],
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
const OBJECTS = 2000
/** No `landscape_bank` has this number. */
const NO_LAND = 0xff
/** Bit of `game_flags`: single missions. */
const NO_CAMPAIGN = 1
/** `interface_state` for a mission, and `interface_state_3` when it runs. */
const [PLAYING, RUNNING] = [2, 3]
/** After so many errors a whole mod is switched off. */
const TOO_MANY_ERRORS = 3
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
  /** Every global of the original by its name in names.json. */
  readonly globals: Globals
  readonly complain: (error: unknown, name: string) => void
  private readonly readFile: ReadFile
  /** The mission that `start` is loading now. */
  private starting: number | undefined
  private pointed: Pointed = { screen: { x: 0, y: 0 }, onPanel: false }

  constructor(
    program: Program,
    { readFile = () => undefined, complain = console.error }: Options = {}
  ) {
    this.readFile = path => {
      const content = readFile(path)
      // The original goes on without it, and stops much later or shows the wrong colors
      if (!content && this.starting !== undefined)
        throw new Error(`Mission ${this.starting}: ${path} is not loaded`)
      return content
    }
    this.events = new Events(complain)
    this.answers = {
      ...library(() => this.rules, this.readFile),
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
    this.view = views(this.rules)
    this.hooks = new Hooks(this.rules, this.view, complain)
    this.globals = this.view('globals', 0)
    this.complain = complain
  }

  /** Start from a copy of the memory: a loaded mission or a saved game. */
  restore(image: Image): void {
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
   * it can be called again once the file is there.
   */
  start(mission: number, how: 'campaign' | 'single'): void {
    if (how === 'campaign' && this.state.game_flags & NO_CAMPAIGN)
      throw new Error('No campaign has begun')
    const address = (name: string) => this.rules.address(name)
    this.starting = mission
    try {
      this.rules.guarded(() => {
        if (how === 'single') {
          this.write('level_number', mission)
          this.run('start_single_level')
        } else {
          this.rules.call('start_campaign_level', mission)
          this.rules.call('set_interface_state_2_3', PLAYING)
        }
        // The original does the rest in its first picture of the mission (004a4960)
        this.rules.call('release_frame_limit', 0xff)
        this.run('set_interface_state_3_1', 'load_landscape_colors')
        // From the textures of the land (004bd230, 0042af10) the rules need only how long tiles
        // and flames move, and the light on all cells
        const [file, tiles] = [address('anibl0_filename_template'), address('anibl0_mem')]
        this.rules.call('read_file_to_mem', file, tiles, TILES_SIZE, 0)
        this.run('reset_animated_tiles')
        this.write('landscape_mode', TILED_LAND)
        this.rules.call('update_cell_shading', 0, WHOLE_MAP)
        this.run('apply_view_preset')
        this.rules.call('set_interface_state_3', RUNNING)
        this.rules.call('set_draw_mode', this.read('draw_mode'), 0)
        this.run('queue_order_packet', 'clear_staged_packets')
        if (this.read('sound_on')) this.run('turn_sound_on')
      })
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
   * water, effects, message tabs, info panels and the camera move with every tick, people only
   * with a turn. clock.ts says when a tick is due. Faster screens blend between two ticks.
   *
   * `controls` runs where the original reads its input. `camera` moves the camera instead of
   * the original's own code.
   */
  tick({ turn = false, controls = () => {}, camera = () => this.run(...CAMERA) } = {}): void {
    this.rules.guarded(() => {
      this.beginPicture()
      this.write('frames_last_second', Math.round(1000 / this.tickLength))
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
      this.run('step_animations', 'step_animated_tiles')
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
  readonly view: Views

  /** The state of the mission, a part of the memory. */
  get state(): Records['game_state'] {
    return this.view('game_state', this.rules.address('game_state'))
  }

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
    const { data } = this.rules
    let at = data.getUint32(this.globals.texts + 4 * number, true)
    let text = ''
    for (let code; at && (code = data.getUint16(at, true)); at += 2) {
      text += String.fromCharCode(code)
    }
    return text
  }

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
  private errors = 0

  constructor(game: Game) {
    this.game = game
  }

  /** Reports an error of this mod. After a few of them the mod goes. */
  readonly complain = (error: unknown, name: string): void => {
    this.game.complain(error, name)
    if (++this.errors === TOO_MANY_ERRORS) queueMicrotask(() => this.remove())
  }

  /** Run something before, after or instead of a function of the game. See hooks.ts. */
  hook<Name extends FunctionName>(name: Name, hook: RuleHook<Name>): () => void {
    return this.keep(this.game.hooks.add(name, hook, this.complain))
  }

  /** Listen to what the rules show. See events.ts. */
  on<Name extends EventName>(name: Name, listener: Listener<Name>): () => void {
    return this.keep(this.game.events.on(name, listener, this.complain))
  }

  /** Take back everything this mod has added. */
  remove(): void {
    for (const undo of this.undo.splice(0)) undo()
  }

  keep(undo: () => void): () => void {
    this.undo.push(undo)
    return undo
  }
}
