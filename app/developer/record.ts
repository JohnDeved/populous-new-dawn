import { Copy } from '../../bridge/copy.ts'
import type { Game, Pointed } from '../../bridge/game.ts'
import { filesOf, forgetName, recordOf } from '../../bridge/save.ts'
import {
  GAME_OPTIONS,
  inMission,
  isBookOpen,
  isMenuOpen,
  LEFT,
  NO_CAMPAIGN,
  RUNS,
  TUTORIAL,
} from '../../bridge/situation.ts'
import {
  checksum,
  drawsLand,
  gunzip,
  gzip,
  isPoint,
  type Moment,
  packMemory,
  type Recording,
  type Step,
  TOLD,
  TOLD_BITS,
} from './recording.ts'

/** Turns between two checksums, and while somebody plays. */
export const SUM_EVERY = 24
const SUM_IN_PAGE = 120
/** So many moments are packed at once, about every ten seconds while the pointer moves. */
const PACKED = 400
/** Two hours, in ticks. */
const LONGEST = 2 * 60 * 60 * 40
/** Bit of `session_flags`: the original's cheats are on. */
const CHEATS = 0x8000
const NOTHING: readonly Step[] = []
/** They change nothing, and `Controls` calls them for each click. */
const ASKS = new Set<string>(['window_is_open'])

/** One recording as it grows. */
interface Part {
  recording: Recording
  /** The memory when it began, if it can begin anywhere. */
  copy?: Copy | undefined
  /** Moments before those in `recording`, packed. */
  packed: Promise<Uint8Array<ArrayBuffer>>[]
}

export interface Always {
  /**
   * A recording begins with each mission and each save, wherever the game is then, and hours of it need
   * little memory. Take it with `whole`.
   */
  always: boolean
  /** After so many ticks a new recording begins, and the one before it stays too. */
  longest?: number
}

/**
 * Writes down a game from the start of a mission. It stands between the page and the methods of
 * `Game`, so nobody else has to know of it. Create it after all others that hook the camera and
 * the rewards.
 */
export class Recorder {
  private readonly game: Game
  private readonly land: boolean
  private readonly always: boolean
  private readonly longest: number
  private part: Part | undefined
  /** The one before it, if that had become too long. */
  private earlier: Part | undefined
  /** Another mission has begun. */
  private over = false
  /** A tick runs, and a turn belongs to it. */
  private inTick = false
  private turn = false
  private tick = 0
  /** What reaches the engine before the tick, and while it reads its input. */
  private readonly before: Step[] = []
  private readonly during: Step[] = []
  /** The same in the tick before, as far as it stays: where the pointer was. */
  private readonly restBefore: Step[] = []
  private readonly restDuring: Step[] = []
  private hands: Moment['hands']
  private flights: Moment['flights']
  /** What the memory had in the places of `TOLD`, once that was looked at. */
  private readonly told = TOLD.map(([, count]) => ({ known: false, values: new Int32Array(count) }))
  private readonly places: readonly number[]
  /** `TOLD_BITS` after the last tick. */
  private readonly bits: number[] = []
  private sinceTurn = 0
  private untilSum = SUM_EVERY
  /** Inside of a call that is written down, or nothing is written down. */
  private busy = false
  private cheats = false
  /** The next tick gets a checksum. */
  private marked = false

  /** `land`: what drawing the land changes is a part of the game, see `Recording`. */
  constructor(
    game: Game,
    land = drawsLand(game),
    { always, longest = LONGEST }: Always = { always: false }
  ) {
    this.game = game
    this.land = land
    this.always = always
    this.longest = longest
    const { engine } = game
    this.places = TOLD.map(([name]) => engine.address(name))
    const { point, key, mouse, pressButton, hurryOrder, order, action, tick, hear, restore } = game
    const { call } = engine
    game.point = pointed => {
      if (this.busy) return point.call(game, pointed)
      this.pointed(pointed)
      this.busy = true
      try {
        point.call(game, pointed)
      } finally {
        this.busy = false
      }
    }
    game.key = (code, down, typed) =>
      this.note(['key', code, Number(down)], () => key.call(game, code, down, typed))
    game.mouse = (button, down) =>
      this.note(['mouse', button, Number(down)], () => mouse.call(game, button, down))
    game.pressButton = id => this.note(['button', id], () => pressButton.call(game, id))
    game.hurryOrder = () => this.note(['hurry'], () => hurryOrder.call(game))
    const noted: typeof call = (name, ...given) =>
      this.busy || ASKS.has(name)
        ? call.call(engine, name, ...given)
        : this.note(['call', name, ...given], () => call.call(engine, name, ...given))
    /** The engine reads its input: what is called now comes from the player. */
    const reading = (act: () => void) => {
      const { call: now } = engine
      engine.call = noted
      try {
        act()
      } finally {
        engine.call = now
      }
    }
    engine.call = call
    // These become calls of the engine, wherever they are made
    game.order = (...given) => reading(() => order.apply(game, given))
    game.action = (...given) => reading(() => action.apply(game, given))

    let controls: (() => void) | undefined
    const asked = () => void (controls && reading(controls))
    game.tick = (given = {}) => {
      if (this.busy) return tick.call(game, given)
      // The menus and the star map are no part of a mission
      if (this.part && !inMission(game)) this.over = true
      this.readTold()
      this.inTick = true
      this.turn = Boolean(given.turn)
      ;({ controls } = given)
      tick.call(game, { ...given, controls: asked })
      this.finish()
    }
    game.hear = given => {
      if (this.busy) return hear.call(game, given)
      this.readTold()
      hear.call(game, () => reading(given))
      this.readBits()
    }
    game.restore = image => {
      // Too late for a checksum: the engine has begun to load it
      this.over ||= this.part !== undefined
      restore.call(game, image)
    }

    const mod = game.mod()
    // A start in either way, Restart Level, and the Rolling Demo
    for (const name of [
      'start_single_level',
      'start_campaign_level',
      'init_level_from_campaign',
      'start_demo',
    ] as const)
      mod.hook(name, { before: () => this.stop() })
    // From pressBoxButton. A click there with the mouse is written down already
    mod.hook('click_message_box', {
      before: ({ args }) => this.note(['call', 'click_message_box', ...args], () => {}),
    })
    const before = { x: 0, y: 0, angle: 0 }
    mod.hook('step_camera_input', {
      before() {
        const { player } = game
        before.x = player.camera_x
        before.y = player.camera_y
        before.angle = player.camera_angle
      },
      after: () => {
        const { player } = game
        const x = short(player.camera_x - before.x)
        const y = short(player.camera_y - before.y)
        const angle = player.camera_angle - before.angle
        if (x || y || angle) this.hands = [x, y, angle]
      },
    })
    mod.hook('reward_flight_start_point', {
      after: ({ args: [place], result }) => {
        const { data } = engine
        const [x, y] = [data.getInt16(place!, true), data.getInt16(place! + 2, true)]
        ;(this.flights ??= []).push([x, y, Number(result)])
      },
    })
  }

  /** A mission stands in memory. */
  start(): void {
    this.earlier = undefined
    this.busy = false
    this.begin()
  }

  /** A match begins, which has a file of its own. Nothing is written down until the next `start`. */
  rest(): void {
    this.part = this.earlier = undefined
    this.busy = true
  }

  private begin(): void {
    const { game } = this
    const { state, globals } = game
    this.over = this.inTick = this.cheats = false
    this.tick = this.sinceTurn = 0
    this.untilSum = this.sumEvery
    this.forget()
    this.restBefore.length = this.restDuring.length = this.bits.length = 0
    for (const one of this.told) one.known = false
    const copy = this.always ? new Copy(game) : undefined
    copy?.take()
    if (copy) forgetName(filesOf(copy).record)
    const recording: Recording = {
      mission: globals.level_number,
      start:
        globals.load_level_flags & TUTORIAL
          ? 'tutorial'
          : state.game_flags & NO_CAMPAIGN
            ? 'single'
            : 'campaign',
      random: state.random,
      frames: globals.frame_counter,
      milliseconds: game.milliseconds,
      options: globals.level_flags & GAME_OPTIONS,
      land: this.land,
      ticks: 0,
      turns: [],
      moments: [],
      sums: [[0, checksum(game)]],
    }
    this.part = { recording, copy, packed: [] }
    if (copy || recording.start === 'single') return
    const record = recordOf(game)
    forgetName(record)
    recording.campaign = Array.from(record, byte => byte.toString(16).padStart(2, '0')).join('')
  }
  private get sumEvery(): number {
    return this.always ? SUM_IN_PAGE : SUM_EVERY
  }

  /** The recorded game ends here. */
  private stop(): void {
    if (this.over || !this.part) return
    this.part.recording = this.result!
    this.over = true
  }

  /** A checksum after the next tick, wherever the game is then. */
  mark(): void {
    this.marked = true
  }

  /**
   * The engine has stopped with an error. The tick in which it came is the last one. False: no mission is
   * being recorded.
   */
  fail(error: string): boolean {
    const { part, over } = this
    if (!part || over) return false
    if (this.inTick || this.before.length) {
      this.finish(true)
      part.recording.error = error
    }
    return (this.over = true)
  }

  /**
   * The game so far. If something has reached the engine since the last tick, the sum at the end is
   * missing: the recording ends with that tick. In the page the interface can have, so there `mark` is the
   * way to a sum.
   */
  get result(): Recording | undefined {
    const { part, game, inTick, over, always, before } = this
    // In the middle of a tick, for example when a won mission makes the engine start a level, there is no sum
    if (!part || over || always || inTick || before.some(step => !isPoint(step)))
      return part?.recording
    const { recording } = part
    const sums = recording.sums.filter(([ticks]) => ticks < recording.ticks)
    return { ...recording, sums: [...sums, [recording.ticks, checksum(game)]] }
  }

  /**
   * With `always`: this recording, and the one before it if there is one. `changed` and `mods`: see
   * `Recording`.
   */
  async whole(changed: readonly string[] = [], mods: readonly string[] = []): Promise<Recording[]> {
    const { result, part, earlier } = this
    const all = part ? [{ ...part, recording: result! }] : []
    if (earlier) all.push(earlier)
    return Promise.all(
      all.map(async ({ recording, copy, packed }) => {
        const more = [...changed, ...(this.cheats ? ['cheats'] : [])]
        // All of one moment: the game can go on while the others are unpacked
        const now = { ...recording, turns: recording.turns.slice(), sums: recording.sums.slice() }
        const last = recording.moments.slice()
        const parts = await Promise.all(packed.slice())
        const texts = await Promise.all(parts.map(gunzip))
        const words = new TextDecoder()
        const first = texts.flatMap(text => JSON.parse(words.decode(text)) as Moment[])
        return {
          ...now,
          moments: [...first, ...last],
          ...(more.length && { changed: more }),
          ...(mods.length && { mods: [...mods] }),
          ...(copy && { memory: await packMemory(copy.image, recording.milliseconds) }),
        }
      })
    )
  }

  /** The pointer is told in every tick, and mostly rests. */
  private pointed(pointed: Pointed): void {
    const [now, rest] = this.inTick
      ? [this.during, this.restDuring]
      : [this.before, this.restBefore]
    const last = rest[now.length]
    if (last && isPoint(last) && same(last[1], pointed)) now.push(last)
    else now.push(['point', JSON.parse(JSON.stringify(pointed)) as Pointed])
  }
  private note<Result>(step: Step, action: () => Result): Result {
    // What is silent leaves nothing behind, see `comesSoon`
    if (this.busy || this.game.events.silent) return action()
    ;(this.inTick ? this.during : this.before).push(step)
    this.busy = true
    try {
      return action()
    } finally {
      this.busy = false
    }
  }

  /** What the interface has written since the last tick. */
  private readTold(): void {
    const { engine, globals } = this.game
    const { data } = engine
    let steps: Step[] | undefined
    for (let i = 0; i < TOLD.length; i++) {
      const [{ known, values }, at] = [this.told[i]!, this.places[i]!]
      let changed = !known
      for (let j = 0; j < values.length; j++) {
        const value = data.getInt32(at + 4 * j, true)
        if (value === values[j]) continue
        values[j] = value
        changed = true
      }
      if (changed) (steps ??= []).push(['set', TOLD[i]![0], ...values])
      this.told[i]!.known = true
    }
    for (let i = 0; i < TOLD_BITS.length; i++) {
      const [name, mask] = TOLD_BITS[i]!
      const value = globals[name] & mask
      if (value !== this.bits[i]) (steps ??= []).push(['bits', name, mask, value])
    }
    if (steps) this.before.push(...steps)
  }
  /** What the engine itself has changed there needs no word. */
  private readBits(): void {
    const { globals } = this.game
    for (let i = 0; i < TOLD_BITS.length; i++)
      this.bits[i] = globals[TOLD_BITS[i]![0]] & TOLD_BITS[i]![1]
  }

  private forget(): void {
    this.before.length = this.during.length = 0
    this.hands = this.flights = undefined
  }

  /** `failed`: the engine has not come to the end of this tick. */
  private finish(failed = false): void {
    const { part, before, during, restBefore, restDuring, hands, flights, tick } = this
    this.inTick = false
    const { globals } = this.game
    this.readBits()
    this.tick++
    if (part && !this.over) {
      const { recording } = part
      recording.ticks++
      this.sinceTurn++
      if (hands || flights || !rests(before, restBefore) || !rests(during, restDuring))
        recording.moments.push({
          tick,
          ...(before.length && { before: before.slice() }),
          ...(during.length && { during: during.slice() }),
          ...(hands && { hands }),
          ...(flights && { flights }),
        })
      this.cheats ||= (globals.session_flags & CHEATS) !== 0
    }
    stay(before, restBefore)
    stay(during, restDuring)
    this.forget()
    if (!part || this.over) return
    const { recording } = part
    if (this.turn) {
      recording.turns.push(this.sinceTurn)
      this.sinceTurn = 0
      this.untilSum--
    }
    if (failed) return
    const left = this.always && globals.interface_state_3 === LEFT
    if (this.untilSum && !this.marked && !left) return this.tidy(part)
    this.untilSum ||= this.sumEvery
    this.marked = false
    recording.sums.push([recording.ticks, checksum(this.game)])
    if (left) this.over = true
    else this.tidy(part)
  }

  /** So that the memory does not fill in many hours. */
  private tidy(part: Part): void {
    if (!this.always) return
    const { recording, packed } = part
    if (recording.moments.length >= PACKED) {
      packed.push(gzip(JSON.stringify(recording.moments)))
      recording.moments = []
    }
    if (recording.ticks < this.longest || !canBegin(this.game)) return
    this.earlier = part
    this.begin()
  }
}

/** Nothing is open that a copy does not hold. */
const canBegin = (game: Game) =>
  game.globals.interface_state_3 === RUNS && !isMenuOpen(game) && !isBookOpen(game)

/** The very same steps as in the tick before: only the pointer, at rest. */
function rests(now: readonly Step[], rest: readonly Step[]): boolean {
  if (now.length !== rest.length) return false
  for (let i = 0; i < now.length; i++) if (now[i] !== rest[i]) return false
  return true
}
/** The pointer stays until the next tick, all else is done. */
function stay(now: readonly Step[], rest: Step[]): void {
  rest.length = 0
  for (const step of now.length ? now : NOTHING) if (isPoint(step)) rest.push(step)
}

/** The same content. What is undefined is not there. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  const [one, other] = [a, b] as Record<string, unknown>[]
  for (const name in one) if (!same(one[name], other![name])) return false
  for (const name in other) if (other[name] !== undefined && one![name] === undefined) return false
  return true
}

/** The short way around the map. */
const short = (way: number) => (way << 16) >> 16
