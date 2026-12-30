/**
 * A recorded game: how the mission began and everything that reached the engine since, tick by
 * tick. The engine does the rest, so a few kilobytes repeat a whole game.
 *
 * The page writes one (record.ts), tests/original/replay.ts plays it in Node and tests/original/replay.py in the
 * original program.
 */
import type { Game, Image, Pointed } from '../../bridge/game.ts'
import { readImage, writeImage } from '../../bridge/image.ts'
import type { FunctionName, GlobalName } from '../../bridge/names.ts'
import { GAME_OPTIONS, GLOBE, IMPROVED, NO_FOOTSTEPS, NO_HINTS } from '../../bridge/situation.ts'
import { isZip, unzip } from '../zip.ts'

/** Name of the recording in the report of a player. */
export const IN_REPORT = 'recording.gz'

export type Start = 'campaign' | 'single' | 'tutorial'

/**
 * Something that reaches the engine, as a call of `Game`, of a function of the engine, or a value. `set` holds
 * until the next one, `bits` is written once: these bits of `mask`.
 */
export type Step =
  | ['point', Pointed]
  | ['key' | 'mouse', code: number, down: number]
  | ['button', id: number]
  | ['hurry']
  | ['call', name: string, ...given: number[]]
  | ['set', name: string, ...values: number[]]
  | ['bits', name: string, mask: number, value: number]

/** A tick in which something changed. In all others the pointer rests as in the last one. */
export interface Moment {
  tick: number
  /** Before the tick, and where the engine reads its input. */
  before?: Step[]
  during?: Step[]
  /** Way of the camera by the player's hands: x, y and angle. */
  hands?: [x: number, y: number, angle: number]
  /** Where rewards began to fly, and whether the player saw them there. */
  flights?: [x: number, y: number, seen: number][]
}

export interface Recording {
  mission: number
  start: Start
  /** A game of the Rolling Demo, by its number. The game's files say what happens: tests/original/demo.py --confirm. */
  demo?: number
  /** `campaign_record` in hex: what Blue brings from earlier missions. */
  campaign?: string
  /** `game_state.random`, `frame_counter` and the clock of the engine when the mission began. */
  random: number
  frames: number
  milliseconds: number
  /** What the player had chosen, bits `GAME_OPTIONS` of `level_flags`. */
  options?: number
  /**
   * The mission had a past when the recording began: a save, a campaign, or another mission before it.
   * This is a copy of what belongs to it (bridge/copy.ts), from `writeImage`, packed, in base64. It takes
   * the place of the start of a single mission.
   */
  memory?: string
  /** What else can have changed the engine: cheats, and settings that are not the standard. */
  changed?: string[]
  /** Names and versions of the mods that ran. Without them the game goes another way. */
  mods?: string[]
  /** The engine stopped with this error in the last tick. */
  error?: string
  /**
   * While it draws the land the original also changes the state: splashes, dust, the wobble after
   * a blast. True if that is a part of this game.
   */
  land: boolean
  ticks: number
  /** Ticks from one turn to the next, the first counted from the beginning. */
  turns: number[]
  moments: Moment[]
  /** `checksum` after this many ticks. */
  sums: [ticks: number, sum: number][]
  /** The sums are those of the original, which has played this game too: tests/original/replay.py --confirm. */
  confirmed?: boolean
}

/** What the interface and the player's own keys tell the engine by writing it, as i32. */
export const TOLD = [
  ['default_key_bindings', 564],
  ['message_box_places', 12],
  ['help_scroll_end', 1],
  ['tooltip_scroll', 1],
  ['tooltip_scroll_wait', 1],
] as const satisfies [GlobalName, number][]
/**
 * Settings of the player, by their bits. The engine changes them too, for example with Shift+L, and all the
 * others there, so only what has changed between two ticks is told.
 */
export const TOLD_BITS = [
  ['level_flags', GAME_OPTIONS],
  ['session_flags_2', NO_HINTS],
  ['session_flags_2', IMPROVED],
  // Footprints are objects
  ['level_flags_2', NO_FOOTSTEPS],
] as const satisfies [GlobalName, number][]

/** `class` and `model` of a reward. The original's drawing notes there where it is on the screen. */
const [GENERAL, REWARD, REWARD_PLACE] = [6, 2, [0x68, 0x69, 0x6a, 0x6b]]
/** `class` of a free record. It keeps the rest of what it was, until a new object clears it. */
const FREE = 0
/** Places in the state that the original fills from memory it never set. */
const [OBJECTS, ORDERS, ROUTES, FAILED_ROUTES] = [2000, 800, 401, 8]
/** The route that is being built, from the start of the state. */
const NEW_ROUTE = 0xb8654
/** Orders whose `b` is never set: enter a building, attack an object, guard the Shaman. */
const WITHOUT_B = new Set([8, 0x1c, 0x1e])
const MIX = 0x9e3779b1
/** First byte of a packed file. */
const GZIP = 0x1f
/** Letters that `String.fromCharCode` takes at once. */
const MANY = 0x8000

/**
 * One number for the whole state of the game. Left out are bytes that the original copies from
 * memory it never set, and its notes about what it has drawn. tests/original/replay.py has the same.
 */
export function checksum(game: Game): number {
  const { engine, state } = game
  const { bytes } = engine
  const start = state.address
  let sum = engine.sumWords(start, game.sizeOf('game_state') >> 2)
  // It is a sum, so what does not count is taken out again. No byte may go twice
  const routes = game.sizeOf('route')
  for (let i = 0; i < ROUTES; i++) {
    const at = state.routes + i * routes
    sum -= share(bytes, start, at + 7) + share(bytes, start, at + 11)
  }
  sum -= share(bytes, start, start + NEW_ROUTE + 7) + share(bytes, start, start + NEW_ROUTE + 11)
  const failed = game.sizeOf('failed_route')
  for (let i = 0; i < FAILED_ROUTES; i++)
    for (const place of [4, 5, 8, 9])
      sum -= share(bytes, start, state.failed_routes + i * failed + place)
  const { fields } = engine.description.records.object!
  const [flags, kind, model] = ['render_flags', 'class', 'model'].map(
    wanted => fields.find(([, , name]) => name === wanted)![0]
  ) as [number, number, number]
  const [objects, size] = [state.objects, game.sizeOf('object')]
  for (let i = 0; i < OBJECTS; i++) {
    const at = objects + i * size
    sum -= share(bytes, start, at + flags, 1)
    const known = bytes[at + kind]
    if ((known === GENERAL || known === FREE) && bytes[at + model] === REWARD)
      for (const place of REWARD_PLACE) sum -= share(bytes, start, at + place)
  }
  const [orders, length] = [state.orders, game.sizeOf('order')]
  for (let i = 0; i < ORDERS; i++) {
    const at = orders + i * length
    const command = bytes[at]!
    if (WITHOUT_B.has(command) || (!command && !bytes[at + 2] && !bytes[at + 3]))
      sum -= share(bytes, start, at + 8) + share(bytes, start, at + 9)
  }
  return sum >>> 0
}

/** The odd number that a word of the state counts with, as in `sum_words` of engine/converted/runtime.c. */
const factorOf = (word: number) => Math.imul(word, MIX) | 1

/** What these bits of a byte add to the sum of the state that begins at `start`. */
function share(bytes: Uint8Array, start: number, at: number, bits = 0xff): number {
  const value = bytes[at]! & bits
  const place = at - start
  return value && Math.imul(value << (8 * (place & 3)), factorOf(place >> 2))
}

/** How a mission is started for a recording. What it brings from a campaign is in its memory. */
export const startOf = ({ start, memory }: Pick<Recording, 'start' | 'memory'>): Start =>
  memory && start === 'campaign' ? 'single' : start

/** Whether this engine does what the drawing of the land changes, see `Recording.land`. */
export function drawsLand({ engine }: Game): boolean {
  const { draw_land: known } = engine.description.functions
  return known !== undefined && !known.outside
}
/** Leave it out. Then a game only follows from the engine and the player. */
export function leaveLandOut(game: Game): void {
  game.landLeftOut = true
  if (drawsLand(game)) game.mod().hook('draw_land' as FunctionName, { replace: () => 0 })
}

/** The pointer rests where it was until the next one of these. */
export const isPoint = ([kind]: Step) => kind === 'point'

/** Plays a recording in a game whose mission has just begun. */
export class Playback {
  /** Ticks played so far. */
  ticks = 0
  private readonly game: Game
  readonly recording: Recording
  private readonly turns = new Set<number>()
  /** Values of `set`, by their address. */
  private readonly told = new Map<number, Uint8Array>()
  private next = 0
  private now: Moment = { tick: 0 }
  /** `now` is over, and only the pointer is left of it. */
  private rests = false

  constructor(game: Game, recording: Recording) {
    this.game = game
    this.recording = recording
    let last = -1
    for (const ticks of recording.turns) this.turns.add((last += ticks))
    if (recording.demo) return // its files have the camera too

    const mod = game.mod()
    const { globals, engine } = game
    mod.hook('reward_flight_start_point', {
      replace: (original, place, reward) => {
        const flight = this.now.flights?.shift()
        if (!flight) return original(place!, reward!)
        engine.data.setInt16(place!, flight[0], true)
        engine.data.setInt16(place! + 2, flight[1], true)
        return flight[2]
      },
    })
    // The way of the camera is known. The engine still sees the keys and drags, see CameraMan
    mod.hook('step_pointer_input', {
      before() {
        const pointer = engine.call('pointer_position')
        globals.camera_drag_x = engine.data.getInt32(pointer, true)
        globals.camera_drag_y = engine.data.getInt32(pointer + 4, true)
      },
    })
    const globe = game.view('tex_struct_1', engine.address('globe_tex_struct'))
    const place = { x: 0, y: 0, angle: 0, globeX: 0, globeY: 0 }
    mod.hook('step_camera_input', {
      before() {
        const { camera_x: x, camera_y: y, camera_angle: angle } = game.player
        Object.assign(place, { x, y, angle, globeX: globe.x, globeY: globe.y })
      },
      after: () => {
        const { player } = game
        const [x, y, angle] = this.now.hands ?? [0, 0, 0]
        player.camera_x = place.x + x
        player.camera_y = place.y + y
        player.camera_angle = (place.angle + angle) & 2047
        const onGlobe = globals.draw_mode === GLOBE
        const [wayX, wayY] = [place.globeX + x - globe.x, place.globeY + y - globe.y]
        if (onGlobe && (wayX | 0 || wayY | 0)) engine.call('pan_globe', wayX, wayY)
      },
    })
  }

  get over(): boolean {
    return this.ticks >= this.recording.ticks
  }

  /** Play the next tick. False: the recording is over. */
  step(): boolean {
    if (this.over) return false
    const turn = this.before()
    this.game.tick({ turn, controls: () => this.during() })
    return true
  }

  /** What comes before the next tick. True: a turn belongs to it. */
  before(): boolean {
    const { game, recording } = this
    const moment = recording.moments[this.next]
    if (moment?.tick === this.ticks) {
      this.now = { ...moment, flights: moment.flights?.slice() }
      this.next++
      this.rests = false
      for (const step of moment.before ?? []) this.hear(step)
    } else if (!this.rests) {
      const { tick, before, during } = this.now
      this.now = { tick, before: before?.filter(isPoint), during: during?.filter(isPoint) }
      this.rests = true
    }
    for (const [at, values] of this.told) game.engine.bytes.set(values, at)
    for (const step of this.now.before ?? []) this.take(step)
    return this.turns.has(this.ticks++)
  }

  private hear([kind, name, ...values]: Step): void {
    if (kind === 'set')
      this.told.set(
        this.game.engine.address(name),
        new Uint8Array(new Int32Array(values as number[]).buffer)
      )
  }

  /** Where the engine reads its input. */
  during(): void {
    this.now.during?.forEach(step => this.take(step))
  }

  private take(step: Step): void {
    const { game } = this
    if (step[0] === 'point') game.point(step[1])
    else if (step[0] === 'key') game.key(step[1], step[2] !== 0)
    else if (step[0] === 'mouse') game.mouse(step[1], step[2] !== 0)
    else if (step[0] === 'button') game.pressButton(step[1])
    else if (step[0] === 'hurry') game.hurryOrder()
    else if (step[0] === 'call') game.engine.call(step[1], ...step.slice(2).map(Number))
    else if (step[0] === 'bits') {
      const [, name, mask, value] = step
      const { data } = game.engine
      const at = game.engine.address(name)
      data.setInt32(at, (data.getInt32(at, true) & ~mask) | value, true)
    }
  }
}

/**
 * The state in which the recorded mission began, as far as another start can differ from it. `image` is
 * its `memory`, unpacked.
 */
export function setUp(game: Game, recording: Partial<Recording>, image?: Image): void {
  if (image) game.restore(image)
  const { globals, state } = game
  const { milliseconds, frames, random, options } = recording
  if (milliseconds !== undefined) game.milliseconds = milliseconds
  if (frames !== undefined) globals.frame_counter = frames
  if (random !== undefined) state.random = random
  if (options !== undefined) globals.level_flags = (globals.level_flags & ~GAME_OPTIONS) | options
}

export async function gzip(content: BlobPart): Promise<Uint8Array<ArrayBuffer>> {
  const packed = new Blob([content]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(packed).arrayBuffer())
}
export async function gunzip(content: BlobPart): Promise<Uint8Array<ArrayBuffer>> {
  const unpacked = new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(unpacked).arrayBuffer())
}

/** The recording as a file: JSON, packed. */
export const pack = (recording: Recording): Promise<Uint8Array<ArrayBuffer>> =>
  gzip(JSON.stringify(recording))

/** What is in a file: the report of a player with a recording in it, or only a recording. */
export const readReport = async (
  content: Uint8Array<ArrayBuffer>
): Promise<Map<string, Uint8Array<ArrayBuffer>>> =>
  isZip(content) ? unzip(content) : new Map([[IN_REPORT, content]])

/** The recording in such a file. */
export async function unpack(file: Uint8Array<ArrayBuffer>): Promise<Recording> {
  const content = (await readReport(file)).get(IN_REPORT)
  if (!content) throw new Error('This report has no recorded game')
  // Some hosts unpack it themselves
  const text = content[0] === GZIP ? await gunzip(content) : content
  return JSON.parse(new TextDecoder().decode(text)) as Recording
}

/** For `Recording.memory`. */
export async function packMemory(image: Image, milliseconds: number): Promise<string> {
  const packed = await gzip(writeImage({ image, milliseconds }))
  let letters = ''
  for (let at = 0; at < packed.length; at += MANY)
    letters += String.fromCharCode(...packed.subarray(at, at + MANY))
  return btoa(letters)
}
export async function unpackMemory(memory: string): Promise<Image> {
  const packed = Uint8Array.from(atob(memory), letter => letter.charCodeAt(0))
  return readImage(await gunzip(packed)).image
}
